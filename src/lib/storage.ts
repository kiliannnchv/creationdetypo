import { COMPONENT_KEYS, type ComponentKey, type Components, decode, encode } from "./glyphs";

export interface Typo {
  id: string;
  name: string;
  comps: Record<ComponentKey, string>;
  spacing: number;
  step: number; // dernière étape atteinte (STEPS.length = spécimen)
  createdAt: number;
  updatedAt: number;
}

const KEY = "typo-modulaire:fonts";

export function loadAll(): Typo[] {
  if (typeof window === "undefined") return [];
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Typo[];
    return Array.isArray(list) ? list.sort((a, b) => b.updatedAt - a.updatedAt) : [];
  } catch {
    return [];
  }
}

function saveAll(list: Typo[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
}

export function loadOne(id: string): Typo | undefined {
  return loadAll().find((t) => t.id === id);
}

export function upsert(typo: Typo) {
  const list = loadAll().filter((t) => t.id !== typo.id);
  list.push({ ...typo, updatedAt: Date.now() });
  saveAll(list);
}

export function remove(id: string) {
  saveAll(loadAll().filter((t) => t.id !== id));
}

export function createTypo(comps: Components, name: string): Typo {
  const now = Date.now();
  return {
    id: Math.random().toString(36).slice(2, 10),
    name,
    comps: encodeComps(comps),
    spacing: 5,
    step: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export function encodeComps(c: Components): Record<ComponentKey, string> {
  return Object.fromEntries(COMPONENT_KEYS.map((k) => [k, encode(c[k])])) as Record<ComponentKey, string>;
}

export function decodeComps(c: Record<ComponentKey, string>): Components {
  return Object.fromEntries(COMPONENT_KEYS.map((k) => [k, decode(c[k])])) as Components;
}

export function nextDefaultName(): string {
  const n = loadAll().length + 1;
  return `Typo ${String(n).padStart(2, "0")}`;
}
