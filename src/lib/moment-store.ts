import type { TacticalMoment } from "@/types/moment";

const KEY = "tiki:moments:v1";
const MAX = 20;

export function loadMoments(): TacticalMoment[] {
  if (typeof globalThis.localStorage === "undefined") return [];
  try {
    const raw = globalThis.localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as TacticalMoment[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveMoments(moments: TacticalMoment[]): void {
  if (typeof globalThis.localStorage === "undefined") return;
  try {
    const trimmed = moments.slice(-MAX);
    globalThis.localStorage.setItem(KEY, JSON.stringify(trimmed));
  } catch {
    // quota / private mode — ignore
  }
}

export function clearMoments(): void {
  if (typeof globalThis.localStorage === "undefined") return;
  try {
    globalThis.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
