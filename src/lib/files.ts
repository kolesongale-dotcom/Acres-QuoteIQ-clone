import { uid } from "./format";
import type { FileMeta } from "./types";

// File contents live in IndexedDB (localStorage is too small for photos); metadata lives on the record.
const DB_NAME = "acres-iq-files";
const STORE = "files";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveFile(file: File): Promise<FileMeta> {
  const meta: FileMeta = { id: "f" + uid(), name: file.name, type: file.type, size: file.size, addedAt: new Date().toISOString() };
  await tx("readwrite", (s) => s.put(file, meta.id));
  return meta;
}

export const getFile = (id: string) => tx<Blob | undefined>("readonly", (s) => s.get(id));
export const deleteFile = (id: string) => tx("readwrite", (s) => s.delete(id));

export async function openFile(id: string) {
  const blob = await getFile(id);
  if (blob) window.open(URL.createObjectURL(blob), "_blank");
}

export const fileSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1048576).toFixed(1)} MB`);
