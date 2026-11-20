import { useSyncExternalStore } from "react";
import { makeSeed } from "./seed";
import type { DB } from "./types";

const KEY = "acres-iq-db-v1";

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DB;
      if (parsed.version === 1) return parsed;
    }
  } catch {
    /* fall through to seed */
  }
  return makeSeed();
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
