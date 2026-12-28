import { useSyncExternalStore } from "react";
import { addInterval, ymd } from "./format";
import { DEFAULT_TEAM, defaultSettings, makeSeed, rollDemoDates, SEED_ANCHOR } from "./seed";
import type { DB } from "./types";

// The whole app reads data through useDB()/getDB() and changes it through
// update(). Underneath there are two modes:
//  • demo  – data lives in this browser's localStorage (the original app)
//  • cloud – data is loaded from Supabase and every change is saved back
//            (see cloud.ts, which plugs in through attachBackend()).

const KEY = "acres-iq-db-v1";
const VERSION = 2;

export function migrate(raw: DB): DB {
  const d = raw as DB & Record<string, unknown>;
  if (d.version < 2) {
    d.team ??= structuredClone(DEFAULT_TEAM);
    d.crews ??= [];
    d.packages ??= [];
    d.categories ??= [...new Set(d.services.map((s) => s.category))];
    d.settings ??= defaultSettings(d.company.name);
    const terms = localStorage.getItem("acres-terms");
    const footer = localStorage.getItem("acres-footer");
    if (terms) d.settings.terms = terms;
    if (footer) d.settings.pdfFooter = footer;
    d.jobs.forEach((j) => (j.crew = j.crew.map((name) => d.team.find((t) => t.name === name || t.id === name)?.id).filter((x): x is string => !!x)));
    d.version = 2;
  }
  // Sample data saved before demo dates started following today: it was written as of SEED_ANCHOR.
  if (!d.demoAnchor && d.company.name === "KG Painting" && d.contacts.some((c) => c.id === "c-sarah")) d.demoAnchor = SEED_ANCHOR;
  return d;
}

/**
 * Creates invoices for subscriptions and copies of recurring expenses whose
 * next date has arrived. Ids are derived from the source record and date, so
 * two devices running this at the same time produce the same records instead
 * of duplicates.
 */
export function runSchedules(d: DB) {
  const today = ymd(new Date());
  for (const sub of [...d.invoices]) {
    const s = sub.subscription;
    if (!s || s.active === false) continue;
    let guard = 0;
    while (s.nextDate <= today && guard++ < 36) {
      const id = `i-${sub.id}-${s.nextDate}`;
      if (!d.invoices.some((x) => x.id === id)) {
        const number = d.counters.invoice++;
        d.invoices.unshift({
          ...structuredClone(sub),
          id,
          number,
          date: s.nextDate,
          created: s.nextDate,
          dueDate: s.nextDate,
          subscription: undefined,
          fromSubscription: sub.id,
          payments: [],
          tip: 0,
          sent: {},
          comments: [],
          log: [{ at: new Date().toISOString(), text: `Created automatically from ${s.interval.toLowerCase()} subscription (invoice ${sub.number})` }],
        });
      }
      s.nextDate = addInterval(s.nextDate, s.interval);
    }
  }
  for (const x of [...d.expenses]) {
    if (!x.recurring || x.fromRecurring) continue;
    x.nextDate ??= addInterval(x.date, x.recurring);
    let guard = 0;
    while (x.nextDate <= today && guard++ < 36) {
      const id = `x-${x.id}-${x.nextDate}`;
      if (!d.expenses.some((e) => e.id === id)) d.expenses.unshift({ ...x, id, date: x.nextDate, recurring: undefined, nextDate: undefined, fromRecurring: x.id });
      x.nextDate = addInterval(x.nextDate, x.recurring);
    }
  }
}

/** The data saved in this browser (demo mode), upgraded and with schedules applied; null if there is none. */
export function readLocalData(): DB | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const db = migrate(JSON.parse(raw) as DB);
    return db.version === VERSION ? rollDemoDates(db) : null;
  } catch {
    return null;
  }
}

function loadLocal(): DB {
  const db = readLocalData() ?? makeSeed();
  runSchedules(db);
  return db;
}

function persistLocal() {
  if (!state) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable: keep in memory */
  }
}

/** What cloud mode plugs in: told about every change so it can save it. */
export interface Backend {
  save(prev: DB, next: DB): void;
}

let state: DB | null = null;
let backend: Backend | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function getDB(): DB {
  if (!state) {
    state = loadLocal();
    persistLocal();
  }
  return state;
}

export function update(fn: (draft: DB) => void) {
  const prev = getDB();
  const draft = structuredClone(prev);
  fn(draft);
  state = draft;
  if (backend) backend.save(prev, draft);
  else persistLocal();
  emit();
}

/** Cloud mode: show a company's data loaded from the server and save changes through `b`. */
export function attachBackend(db: DB, b: Backend) {
  state = db;
  backend = b;
  emit();
}

/** Applies a change that came from the server (another device) without saving it back. */
export function applyRemote(fn: (draft: DB) => void) {
  if (!state) return;
  const draft = structuredClone(state);
  fn(draft);
  state = draft;
  emit();
}

export const isCloud = () => backend !== null;

/** Demo mode only: replaces this browser's data with the sample data. */
export function resetDB() {
  if (backend) throw new Error("Sample data can only be restored in demo mode");
  state = makeSeed();
  runSchedules(state);
  persistLocal();
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useDB(): DB {
  return useSyncExternalStore(subscribe, getDB);
}

export function nextNumber(kind: "job" | "estimate" | "invoice"): number {
  let num = 0;
  update((d) => {
    num = d.counters[kind];
    d.counters[kind] += 1;
  });
  return num;
}
