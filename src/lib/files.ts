import { uid } from "./format";
import { supabase } from "./supabase";
import type { FileMeta } from "./types";

// Photos and attachments. The record keeps the file's metadata (FileMeta);
// the file itself lives in:
//  • cloud mode – Supabase Storage, bucket "files", at "<company id>/<file id>"
//  • demo mode  – this browser's IndexedDB (localStorage is too small for photos)

const DB_NAME = "acres-iq-files";
const STORE = "files";
const BUCKET = "files";

let cloudCompany: string | null = null;
/** Called by cloud mode when a company is opened (null when signed out). */
export function setFilesCompany(id: string | null) {
  cloudCompany = id;
}
const cloudPath = (id: string) => `${cloudCompany}/${id}`;
function bucket() {
  if (!supabase) throw new Error("Supabase is not configured");
  return supabase.storage.from(BUCKET);
}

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

/** Files saved in this browser (demo mode), for copying them to the cloud. */
export const listLocalFiles = () => tx<IDBValidKey[]>("readonly", (s) => s.getAllKeys()).then((keys) => keys.map(String));
export const getLocalFile = (id: string) => tx<Blob | undefined>("readonly", (s) => s.get(id));

export async function saveFile(file: File): Promise<FileMeta> {
  const meta: FileMeta = { id: "f" + uid(), name: file.name, type: file.type, size: file.size, addedAt: new Date().toISOString() };
  if (cloudCompany) {
    const { error } = await bucket().upload(cloudPath(meta.id), file, { contentType: file.type || undefined });
    if (error) throw error;
  } else {
    await tx("readwrite", (s) => s.put(file, meta.id));
  }
  return meta;
}

const cache = new Map<string, Blob>();

export async function getFile(id: string): Promise<Blob | undefined> {
  if (!cloudCompany) return getLocalFile(id);
  const hit = cache.get(id);
  if (hit) return hit;
  const { data, error } = await bucket().download(cloudPath(id));
  if (error || !data) return undefined;
  cache.set(id, data);
  return data;
}

export async function deleteFile(id: string) {
  cache.delete(id);
  if (cloudCompany) {
    const { error } = await bucket().remove([cloudPath(id)]);
    if (error) throw error;
  } else {
    await tx("readwrite", (s) => s.delete(id));
  }
}

export async function openFile(id: string) {
  // Open the tab right away (a tab opened after waiting gets blocked as a pop-up), then point it at the file.
  const win = window.open("", "_blank");
  const blob = await getFile(id);
  if (!blob) {
    win?.close();
    return;
  }
  const url = URL.createObjectURL(blob);
  if (win) win.location.href = url;
  else window.open(url, "_blank");
}

export const fileSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1048576).toFixed(1)} MB`);
