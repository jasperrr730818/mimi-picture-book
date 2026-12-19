import type { DragSpec, PageLayout, RectPct } from "./types";

export const DRAGS: Record<string, DragSpec> = {
  "spread-10": {
    kind: "leaf",
    hint: "把小葉子輕輕拉到米米身邊！",
    start: { x: 84, y: 62 },
    drop: { x: 26, y: 28, w: 42, h: 62 },
  },
  "spread-13": {
    kind: "cloud",
    hint: "把白雲輕輕拉到米米身邊！",
    start: { x: 83, y: 58 },
    drop: { x: 20, y: 18, w: 28, h: 58 },
  },
  "spread-17": {
    kind: "dandelion",
    hint: "把蒲公英輕輕拉到米米身邊！",
    start: { x: 83, y: 64 },
    drop: { x: 40, y: 18, w: 24, h: 64 },
  },
};

export const LAYOUTS: Record<string, PageLayout> = {
  cover: { mimi: { x: 58, y: 28, w: 34, h: 58 } },
  "spread-01": { mimi: { x: 38, y: 34, w: 16, h: 32 } },
  "spread-02": { extras: { lantern: { x: 38, y: 28, w: 28, h: 42 } } },
  "spread-03": { mimi: { x: 62, y: 28, w: 18, h: 52 } },
  "spread-04": { mimi: { x: 46, y: 18, w: 26, h: 68 } },
  "spread-05": { mimi: { x: 38, y: 18, w: 26, h: 68 } },
  "spread-06": { mimi: { x: 20, y: 28, w: 22, h: 58 } },
  "spread-07": { mimi: { x: 28, y: 12, w: 26, h: 72 } },
  "spread-08": { mimi: { x: 26, y: 22, w: 24, h: 52 } },
  "spread-09": { mimi: { x: 30, y: 22, w: 18, h: 52 } },
  "spread-10": { mimi: { x: 28, y: 28, w: 26, h: 52 } },
  "spread-11": { mimi: { x: 18, y: 16, w: 36, h: 62 } },
  "spread-12": { mimi: { x: 42, y: 16, w: 28, h: 62 } },
  "spread-13": { mimi: { x: 22, y: 22, w: 22, h: 52 } },
  "spread-14": {
    mimi: { x: 38, y: 8, w: 26, h: 52 },
    extras: { trampoline: { x: 28, y: 62, w: 46, h: 28 } },
  },
  "spread-16": { mimi: { x: 18, y: 16, w: 28, h: 70 } },
  "spread-17": { mimi: { x: 42, y: 18, w: 20, h: 64 } },
  "spread-18": { mimi: { x: 52, y: 18, w: 22, h: 64 } },
  "spread-19": { mimi: { x: 36, y: 16, w: 28, h: 62 } },
  "spread-20": {
    mimi: { x: 60, y: 38, w: 16, h: 42 },
    extras: {
      dad: { x: 4, y: 22, w: 34, h: 70 },
      leaf: { x: 48, y: 70, w: 16, h: 18 },
      dandelion: { x: 60, y: 64, w: 9, h: 13 },
    },
  },
  "spread-21": {
    mimi: { x: 58, y: 36, w: 24, h: 36 },
    extras: { nightlight: { x: 42, y: 40, w: 14, h: 24 } },
  },
};

export function hit(rect: RectPct, xPct: number, yPct: number): boolean {
  return xPct >= rect.x && xPct <= rect.x + rect.w && yPct >= rect.y && yPct <= rect.y + rect.h;
}

export const BUBBLES_16: Array<{ x: number; y: number; s: number }> = [
  { x: 52, y: 22, s: 11 },
  { x: 64, y: 16, s: 8 },
  { x: 72, y: 28, s: 10 },
  { x: 58, y: 34, s: 7 },
  { x: 78, y: 20, s: 6 },
  { x: 48, y: 30, s: 6.5 },
  { x: 68, y: 40, s: 8 },
  { x: 84, y: 34, s: 7 },
];
