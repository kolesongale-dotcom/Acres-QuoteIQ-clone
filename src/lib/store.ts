import { useSyncExternalStore } from "react";
import { addInterval, uid, ymd } from "./format";
import { DEFAULT_TEAM, defaultSettings, makeSeed } from "./seed";
import type { DB } from "./types";

const KEY = "acres-iq-db-v1";
const VERSION = 2;

function migrate(raw: DB): DB {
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
  return d;
}

/** Creates invoices for subscriptions and copies of recurring expenses whose next date has arrived. */
function runSchedules(d: DB) {
  const today = ymd(new Date());
  for (const sub of [...d.invoices]) {
    const s = sub.subscription;
    if (!s || s.active === false) continue;
    let guard = 0;
    while (s.nextDate <= today && guard++ < 36) {
      const number = d.counters.invoice++;
      d.invoices.unshift({
        ...structuredClone(sub),
        id: "i" + uid(),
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
      s.nextDate = addInterval(s.nextDate, s.interval);
    }
  }
  for (const x of [...d.expenses]) {
    if (!x.recurring || x.fromRecurring) continue;
    x.nextDate ??= addInterval(x.date, x.recurring);
    let guard = 0;
    while (x.nextDate <= today && guard++ < 36) {
      d.expenses.unshift({ ...x, id: "x" + uid(), date: x.nextDate, recurring: undefined, nextDate: undefined, fromRecurring: x.id });
      x.nextDate = addInterval(x.nextDate, x.recurring);
    }
  }
}

function load(): DB {
  let db: DB | null = null;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) db = migrate(JSON.parse(raw) as DB);
  } catch {
    db = null;
  }
  if (!db || db.version !== VERSION) db = makeSeed();
  runSchedules(db);
  return db;
}

let state: DB = load();
const listeners = new Set<() => void>();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable: keep in memory */
  }
}
persist();

export function getDB() {
  return state;
}

export function update(fn: (draft: DB) => void) {
  const draft = structuredClone(state);
  fn(draft);
  state = draft;
  persist();
  listeners.forEach((l) => l());
}

export function resetDB() {
  state = makeSeed();
  runSchedules(state);
  persist();
  listeners.forEach((l) => l());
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
