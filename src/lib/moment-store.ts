import { TacticalMomentSchema, type TacticalMoment } from "@/types/moment";

const KEY = "tiki:moments:v1";
const MAX = 20;

function parseMomentList(value: unknown): TacticalMoment[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const parsed = TacticalMomentSchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}

export function loadMoments(): TacticalMoment[] {
  if (typeof globalThis.localStorage === "undefined") return [];
  try {
    const raw = globalThis.localStorage.getItem(KEY);
    if (!raw) return [];
    return parseMomentList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveMoments(moments: TacticalMoment[]): void {
  if (typeof globalThis.localStorage === "undefined") return;
  try {
    const trimmed = parseMomentList(moments).slice(-MAX);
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
