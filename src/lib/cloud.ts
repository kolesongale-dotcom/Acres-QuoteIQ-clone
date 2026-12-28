import type { RealtimeChannel } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { getLocalFile, listLocalFiles, setFilesCompany } from "./files";
import { DEFAULT_TEAM, defaultSettings, makeSeed } from "./seed";
import { applyRemote, attachBackend, runSchedules, update } from "./store";
import { supabase } from "./supabase";
import type { DB } from "./types";

// Cloud mode: loads one company's data from Supabase into the app's store and
// saves every change back. Pages keep using useDB()/update() unchanged.
//
// Saving: update() hands us the data before and after each change. We work out
// which records changed or disappeared, queue them, and send them in batches a
// moment later. If the network fails, the queue is kept and retried.
//
// Live updates: changes made on other devices arrive over Supabase Realtime and
// are merged in. Records with unsaved local changes are left alone, and echoes
// of our own saves are recognised and ignored.

export const TABLES = {
  contacts: "contacts",
  services: "services",
  packages: "packages",
  jobs: "jobs",
  estimates: "estimates",
  invoices: "invoices",
  expenses: "expenses",
  events: "events",
  notifications: "notifications",
  team: "team_members",
  crews: "crews",
} as const;
type Coll = keyof typeof TABLES;
const COLLS = Object.keys(TABLES) as Coll[];
/** Lists the app keeps newest-first (new records are added with unshift). */
const NEWEST_FIRST = new Set<Coll>(["contacts", "estimates", "invoices", "expenses", "notifications"]);

type Rec = { id: string };
type CompanyCols = {
  name: string;
  profile: DB["company"];
  plan: DB["plan"];
  settings: DB["settings"];
  setup: DB["setup"];
  lists: { leadSources: string[]; expenseTypes: string[]; categories: string[] };
  counters: DB["counters"];
};
type CompanyRow = CompanyCols & { id: string };
export type AppUser = DB["user"];

function sb() {
  if (!supabase) throw new Error("Supabase is not configured");
  return supabase;
}
const recs = (d: DB, k: Coll) => d[k] as unknown as Rec[];
const setRecs = (d: DB, k: Coll, v: Rec[]) => ((d as unknown as Record<Coll, Rec[]>)[k] = v);
const chunks = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

/** JSON with object keys sorted, so a record compares equal after a round trip through Postgres jsonb. */
function stable(v: unknown): string {
  return JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
}

function companyCols(d: DB): CompanyCols {
  return {
    name: d.company.name,
    profile: d.company,
    plan: d.plan,
    settings: d.settings,
    setup: d.setup,
    lists: { leadSources: d.leadSources, expenseTypes: d.expenseTypes, categories: d.categories },
    counters: d.counters,
  };
}

// ───────────────────────────── save status ─────────────────────────────

export type SyncStatus = "saved" | "saving" | "error";
let status: SyncStatus = "saved";
const statusListeners = new Set<() => void>();
function setStatus(s: SyncStatus) {
  if (s === status) return;
  status = s;
  statusListeners.forEach((l) => l());
}
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      statusListeners.add(l);
      return () => statusListeners.delete(l);
    },
    () => status,
  );
}

// ───────────────────────────── session ─────────────────────────────

type Pending = { upserts: Map<string, Rec>; deletes: Set<string> };
interface Session {
  companyId: string;
  pending: Record<Coll, Pending>;
  companyPatch: Partial<CompanyCols>;
  userPatch: { first_name: string; last_name: string } | null;
  /** Versions we sent recently, so their echoes from Realtime can be ignored. */
  sent: Map<string, number>;
  timer: number | undefined;
  flushing: boolean;
  retryMs: number;
  channel: RealtimeChannel | null;
}
let session: Session | null = null;

export const cloudCompanyId = () => session?.companyId ?? null;

const hasPending = (s: Session) => COLLS.some((k) => s.pending[k].upserts.size || s.pending[k].deletes.size) || Object.keys(s.companyPatch).length > 0 || !!s.userPatch;

function remember(s: Session, key: string) {
  const now = Date.now();
  s.sent.set(key, now);
  if (s.sent.size > 2000) for (const [k, t] of s.sent) if (now - t > 60_000) s.sent.delete(k);
}
/** True (once) when `key` is an echo of something this device saved. */
function isOwnEcho(s: Session, key: string) {
  const t = s.sent.get(key);
  if (t === undefined || Date.now() - t > 60_000) return false;
  s.sent.delete(key);
  return true;
}

function save(prev: DB, next: DB) {
  const s = session;
  if (!s) return;
  for (const k of COLLS) {
    const before = new Map(recs(prev, k).map((r) => [r.id, JSON.stringify(r)]));
    const p = s.pending[k];
    for (const r of recs(next, k)) {
      if (before.get(r.id) !== JSON.stringify(r)) {
        p.upserts.set(r.id, r);
        p.deletes.delete(r.id);
      }
      before.delete(r.id);
    }
    for (const id of before.keys()) {
      p.upserts.delete(id);
      p.deletes.add(id);
    }
  }
  const a = companyCols(prev) as Record<string, unknown>;
  const b = companyCols(next) as Record<string, unknown>;
  for (const key of Object.keys(b)) if (JSON.stringify(a[key]) !== JSON.stringify(b[key])) (s.companyPatch as Record<string, unknown>)[key] = b[key];
  if (prev.user.firstName !== next.user.firstName || prev.user.lastName !== next.user.lastName) s.userPatch = { first_name: next.user.firstName, last_name: next.user.lastName };
  if (hasPending(s)) {
    setStatus("saving");
    schedule(s, 350);
  }
}

function schedule(s: Session, ms: number) {
  window.clearTimeout(s.timer);
  s.timer = window.setTimeout(() => void flush(s), ms);
}

async function flush(s: Session) {
  if (s.flushing || session !== s) return;
  s.flushing = true;
  try {
    const patch = s.companyPatch;
    if (Object.keys(patch).length) {
      s.companyPatch = {};
      const { error } = await sb().from("companies").update(patch).eq("id", s.companyId);
      if (error) {
        s.companyPatch = { ...patch, ...s.companyPatch };
        throw error;
      }
      for (const [col, v] of Object.entries(patch)) remember(s, `companies:${col}:${stable(v)}`);
    }

    for (const k of COLLS) {
      const p = s.pending[k];
      const table = TABLES[k];
      if (p.upserts.size) {
        const batches = chunks([...p.upserts.values()], 400);
        p.upserts.clear();
        for (let i = 0; i < batches.length; i++) {
          const rows = batches[i].map((r) => ({ company_id: s.companyId, id: r.id, data: r }));
          batches[i].forEach((r) => remember(s, `${table}:${stable(r)}`));
          const { data, error } = await sb().from(table).upsert(rows, { onConflict: "company_id,id" }).select("id,data");
          if (error) {
            // Put this batch and the ones after it back, unless they were changed again meanwhile.
            for (const r of batches.slice(i).flat()) if (!p.upserts.has(r.id) && !p.deletes.has(r.id)) p.upserts.set(r.id, r);
            throw error;
          }
          adoptServerChanges(k, batches[i], (data ?? []) as { id: string; data: Rec }[]);
        }
      }
      if (p.deletes.size) {
        const ids = [...p.deletes];
        p.deletes.clear();
        for (const part of chunks(ids, 200)) {
          const { error } = await sb().from(table).delete().eq("company_id", s.companyId).in("id", part);
          if (error) {
            ids.forEach((id) => p.upserts.has(id) || p.deletes.add(id));
            throw error;
          }
        }
      }
    }

    if (s.userPatch) {
      const data = s.userPatch;
      s.userPatch = null;
      const { error } = await sb().auth.updateUser({ data });
      if (error) {
        s.userPatch ??= data;
        throw error;
      }
    }
    s.retryMs = 1000;
    setStatus(hasPending(s) ? "saving" : "saved");
  } catch (e) {
    console.error("Saving to the cloud failed; will retry", e);
    setStatus("error");
    s.retryMs = Math.min(s.retryMs * 2, 30_000);
    schedule(s, s.retryMs);
  } finally {
    s.flushing = false;
    if (session === s && hasPending(s) && status !== "error") schedule(s, 50);
  }
}

/** The server may change a record as it saves it (e.g. a duplicate invoice number gets the next free one). */
function adoptServerChanges(k: Coll, sentRecs: Rec[], returned: { id: string; data: Rec }[]) {
  const sentById = new Map(sentRecs.map((r) => [r.id, stable(r)]));
  const changed = returned.filter((r) => sentById.has(r.id) && stable(r.data) !== sentById.get(r.id));
  if (!changed.length) return;
  const s = session!;
  changed.forEach((r) => remember(s, `${TABLES[k]}:${stable(r.data)}`));
  applyRemote((d) => {
    const list = recs(d, k);
    for (const r of changed) {
      const i = list.findIndex((x) => x.id === r.id);
      // Only the fields the server set; keep any edits made since sending.
      if (i >= 0) list[i] = { ...list[i], ...pickChanged(sentRecs.find((x) => x.id === r.id)!, r.data) };
    }
  });
}
function pickChanged(sent: Rec, server: Rec): Partial<Rec> {
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(server)) if (stable(v) !== stable((sent as unknown as Record<string, unknown>)[key])) out[key] = v;
  return out as Partial<Rec>;
}

// ───────────────────────────── live updates ─────────────────────────────

function onRemoteUpsert(k: Coll, rec: Rec) {
  const s = session;
  if (!s || !rec?.id) return;
  if (s.pending[k].upserts.has(rec.id) || s.pending[k].deletes.has(rec.id)) return;
  if (isOwnEcho(s, `${TABLES[k]}:${stable(rec)}`)) return;
  applyRemote((d) => {
    const list = recs(d, k);
    const i = list.findIndex((x) => x.id === rec.id);
    if (i >= 0) {
      if (stable(list[i]) !== stable(rec)) list[i] = rec;
    } else if (NEWEST_FIRST.has(k)) list.unshift(rec);
    else list.push(rec);
  });
}

function onRemoteDelete(k: Coll, id: string) {
  const s = session;
  if (!s || s.pending[k].upserts.has(id)) return;
  applyRemote((d) => setRecs(d, k, recs(d, k).filter((x) => x.id !== id)));
}

function onRemoteCompany(row: CompanyRow) {
  const s = session;
  if (!s) return;
  const incoming: Partial<CompanyCols> = {};
  for (const col of ["name", "profile", "plan", "settings", "setup", "lists", "counters"] as const) {
    if (col in s.companyPatch) continue;
    if (isOwnEcho(s, `companies:${col}:${stable(row[col])}`)) continue;
    (incoming as Record<string, unknown>)[col] = row[col];
  }
  if (!Object.keys(incoming).length) return;
  applyRemote((d) => {
    if (incoming.profile) d.company = { ...incoming.profile, name: row.name };
    else if (incoming.name) d.company.name = incoming.name;
    if (incoming.plan) d.plan = incoming.plan;
    if (incoming.settings) d.settings = incoming.settings;
    if (incoming.setup) d.setup = incoming.setup;
    if (incoming.lists) {
      d.leadSources = incoming.lists.leadSources ?? d.leadSources;
      d.expenseTypes = incoming.lists.expenseTypes ?? d.expenseTypes;
      d.categories = incoming.lists.categories ?? d.categories;
    }
    // Counters only ever move forward.
    if (incoming.counters) for (const key of ["job", "estimate", "invoice"] as const) d.counters[key] = Math.max(d.counters[key], incoming.counters[key] ?? 0);
  });
}

function listen(s: Session) {
  const ch = sb().channel(`company-${s.companyId}`);
  for (const k of COLLS) {
    const table = TABLES[k];
    const filter = `company_id=eq.${s.companyId}`;
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table, filter }, (p) => onRemoteUpsert(k, (p.new as { data: Rec }).data));
    ch.on("postgres_changes", { event: "UPDATE", schema: "public", table, filter }, (p) => onRemoteUpsert(k, (p.new as { data: Rec }).data));
    // Postgres can't filter deletes, so check the company ourselves.
    ch.on("postgres_changes", { event: "DELETE", schema: "public", table }, (p) => {
      const old = p.old as { company_id?: string; id?: string };
      if (old.company_id === s.companyId && old.id) onRemoteDelete(k, old.id);
    });
  }
  ch.on("postgres_changes", { event: "UPDATE", schema: "public", table: "companies", filter: `id=eq.${s.companyId}` }, (p) => onRemoteCompany(p.new as CompanyRow));
  ch.subscribe();
  s.channel = ch;
}

// ───────────────────────────── loading ─────────────────────────────

async function fetchAll(table: string, companyId: string, newestFirst: boolean): Promise<Rec[]> {
  const out: Rec[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await sb()
      .from(table)
      .select("data")
      .eq("company_id", companyId)
      .order("created_at", { ascending: !newestFirst })
      .order("id")
      .range(from, from + page - 1);
    if (error) throw error;
    out.push(...(data as { data: Rec }[]).map((r) => r.data));
    if (data.length < page) break;
  }
  return out;
}

/** An empty company: your price book and settings from the template, no customers or jobs yet. */
export function blankCompany(name: string, user: AppUser): DB {
  const d = makeSeed();
  delete d.demoAnchor; // real company data: dates never move
  d.company = { name, email: user.email, phone: "", street: "", city: "", state: "", zip: "", website: "", taxRate: 0 };
  d.user = user;
  d.settings = defaultSettings(name);
  d.setup = { companySetup: false, services: false, payments: false, reviewMultiplier: false, contract: false, llc: false, insurance: false, website: false, dismissed: false };
  d.plan = { ...d.plan, renews: "" };
  d.counters = { job: 1001, estimate: 1001, invoice: 1001 };
  d.contacts = [];
  d.jobs = [];
  d.estimates = [];
  d.invoices = [];
  d.expenses = [];
  d.events = [];
  d.notifications = [];
  d.crews = [];
  const owner = DEFAULT_TEAM.find((t) => t.role === "Owner")!;
  d.team = [{ ...owner, id: "t-owner", name: `${user.firstName} ${user.lastName}`.trim() || user.email, email: user.email, phone: "" }];
  return d;
}

/** Loads a company from the server and switches the app into cloud mode. */
export async function openCompany(companyId: string, user: AppUser) {
  const { data: row, error } = await sb().from("companies").select("*").eq("id", companyId).single();
  if (error) throw error;
  const co = row as CompanyRow;
  const lists = await Promise.all(COLLS.map((k) => fetchAll(TABLES[k], companyId, NEWEST_FIRST.has(k))));

  // Start from a blank company so any setting the server doesn't have yet gets its default.
  const base = blankCompany(co.name, user);
  const d: DB = {
    ...base,
    company: { ...base.company, ...co.profile, name: co.name },
    plan: { ...base.plan, ...co.plan },
    settings: { ...base.settings, ...co.settings },
    setup: { ...base.setup, ...co.setup },
    leadSources: co.lists?.leadSources ?? base.leadSources,
    expenseTypes: co.lists?.expenseTypes ?? base.expenseTypes,
    categories: co.lists?.categories ?? base.categories,
    counters: { ...base.counters, ...co.counters },
    user,
  };
  COLLS.forEach((k, i) => setRecs(d, k, lists[i]));

  if (session) closeCompany();
  const s: Session = {
    companyId,
    pending: Object.fromEntries(COLLS.map((k) => [k, { upserts: new Map(), deletes: new Set() }])) as Record<Coll, Pending>,
    companyPatch: {},
    userPatch: null,
    sent: new Map(),
    timer: undefined,
    flushing: false,
    retryMs: 1000,
    channel: null,
  };
  session = s;
  setFilesCompany(companyId);
  setStatus("saved");
  attachBackend(d, { save });
  listen(s);
  // Subscription invoices and recurring expenses that came due while nobody was signed in.
  update(runSchedules);
}

export function closeCompany() {
  const s = session;
  if (!s) return;
  window.clearTimeout(s.timer);
  if (s.channel) void sb().removeChannel(s.channel);
  session = null;
  setFilesCompany(null);
}

/** Sends anything still queued right away (used before signing out). */
export async function flushNow() {
  const s = session;
  if (!s) return;
  window.clearTimeout(s.timer);
  for (let i = 0; i < 20 && (s.flushing || hasPending(s)); i++) {
    if (!s.flushing) await flush(s);
    else await new Promise((r) => setTimeout(r, 100));
    if (status === "error") break;
  }
}

export const hasUnsavedChanges = () => !!session && (session.flushing || hasPending(session));

window.addEventListener("beforeunload", (e) => {
  if (hasUnsavedChanges()) e.preventDefault();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && session && hasPending(session)) void flush(session);
});

// ───────────────────────────── first upload ─────────────────────────────

/**
 * Copies a whole company (from this browser, the sample data, or a blank
 * template) into a freshly created company on the server, including the
 * photos and attachments saved in this browser.
 */
export async function uploadCompany(companyId: string, d: DB, onProgress: (msg: string) => void) {
  onProgress("Saving company settings…");
  const { error } = await sb().from("companies").update(companyCols(d)).eq("id", companyId);
  if (error) throw error;

  const now = Date.now();
  for (const k of COLLS) {
    const list = recs(d, k);
    if (!list.length) continue;
    onProgress(`Uploading ${k === "team" ? "team" : k} (${list.length})…`);
    // created_at keeps each list in the same order it had in this browser.
    const rows = list.map((r, i) => ({
      company_id: companyId,
      id: r.id,
      data: r,
      created_at: new Date(NEWEST_FIRST.has(k) ? now - i - 1 : now - list.length + i).toISOString(),
    }));
    for (const part of chunks(rows, 400)) {
      const { error: e } = await sb().from(TABLES[k]).upsert(part, { onConflict: "company_id,id" });
      if (e) throw e;
    }
  }

  const ids = await listLocalFiles();
  for (let i = 0; i < ids.length; i++) {
    onProgress(`Uploading photos and files (${i + 1} of ${ids.length})…`);
    const blob = await getLocalFile(ids[i]);
    if (!blob) continue;
    const { error: e } = await sb().storage.from("files").upload(`${companyId}/${ids[i]}`, blob, { upsert: true, contentType: blob.type || undefined });
    if (e) throw e;
  }
}
