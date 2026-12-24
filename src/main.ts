import "./style.css";
import { illustrationUrl, storyUrl } from "./assets";
import { SoundEngine } from "./audio";
import { BUBBLES_16, DRAGS, LAYOUTS, hit } from "./layout";
import type { RectPct, StoryBook, StoryPage } from "./types";

const LADYBUG_KEY = "mimi-ladybugs-v1";
const MUTE_KEY = "mimi-muted-v1";
const HINT_KEY = "mimi-portrait-hint-dismissed";

const sounds = new SoundEngine();

const appRoot = document.querySelector<HTMLDivElement>("#app");
if (!appRoot) {
  throw new Error("Missing #app");
}
const app: HTMLDivElement = appRoot;

interface AppState {
  book: StoryBook | null;
  index: number;
  muted: boolean;
  found: Set<string>;
  dragging: boolean;
  drawerOpen: boolean;
  nightlightOn: boolean;
  transitioning: boolean;
}

const state: AppState = {
  book: null,
  index: 0,
  muted: localStorage.getItem(MUTE_KEY) === "1",
  found: new Set(JSON.parse(localStorage.getItem(LADYBUG_KEY) || "[]") as string[]),
  dragging: false,
  drawerOpen: false,
  nightlightOn: false,
  transitioning: false,
};

sounds.setMuted(state.muted);

function pages(): StoryPage[] {
  return state.book?.pages ?? [];
}

function current(): StoryPage {
  return pages()[state.index]!;
}

function persistFound(): void {
  localStorage.setItem(LADYBUG_KEY, JSON.stringify([...state.found]));
}

function pageFromHash(): number {
  const id = decodeURIComponent(location.hash.replace(/^#/, ""));
  if (!id || !state.book) return 0;
  const idx = state.book.pages.findIndex((page) => page.id === id);
  return idx >= 0 ? idx : 0;
}

function setHash(id: string): void {
  const next = `#${id}`;
  if (location.hash !== next) {
    history.replaceState(null, "", next);
  }
}

async function loadBook(): Promise<StoryBook> {
  const response = await fetch(storyUrl());
  if (!response.ok) {
    throw new Error(`story.json ${response.status}`);
  }
  return (await response.json()) as StoryBook;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function pct(n: number): string {
  return `${n}%`;
}

function applyRect(node: HTMLElement, rect: RectPct): void {
  node.style.left = pct(rect.x);
  node.style.top = pct(rect.y);
  node.style.width = pct(rect.w);
  node.style.height = pct(rect.h);
}

function stagePoint(stage: HTMLElement, clientX: number, clientY: number): { x: number; y: number } {
  const box = stage.getBoundingClientRect();
  return {
    x: ((clientX - box.left) / box.width) * 100,
    y: ((clientY - box.top) / box.height) * 100,
  };
}

function burst(stage: HTMLElement, x: number, y: number, count = 10, color?: string): void {
  for (let i = 0; i < count; i += 1) {
    const spark = el("span", "fx spark");
    spark.style.left = pct(x);
    spark.style.top = pct(y);
    spark.style.setProperty("--dx", `${(Math.random() - 0.5) * 90}px`);
    spark.style.setProperty("--dy", `${(Math.random() - 0.5) * 90}px`);
    if (color) spark.style.background = color;
    stage.append(spark);
    window.setTimeout(() => spark.remove(), 850);
  }
}

const SPARK_COLORS = [
  "radial-gradient(circle, #fff6c2, #f0c14b 60%, transparent 70%)",
  "radial-gradient(circle, #ffd6e6, #f48fb1 65%, transparent 72%)",
  "radial-gradient(circle, #d9f2ff, #7cc4ee 65%, transparent 72%)",
  "radial-gradient(circle, #e6ffd9, #9ad27a 65%, transparent 72%)",
  "radial-gradient(circle, #efe0ff, #b794e8 65%, transparent 72%)",
];

/** Colorful sparkles plus tiny hearts bursting from (x, y). */
function burstHearts(stage: HTMLElement, x: number, y: number): void {
  for (let i = 0; i < 16; i += 1) {
    const spark = el("span", "fx spark spark-color");
    spark.style.left = pct(x);
    spark.style.top = pct(y);
    const angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
    const dist = 40 + Math.random() * 50;
    spark.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    spark.style.setProperty("--dy", `${Math.sin(angle) * dist - 14}px`);
    spark.style.background = SPARK_COLORS[i % SPARK_COLORS.length]!;
    stage.append(spark);
    window.setTimeout(() => spark.remove(), 900);
  }
  for (let i = 0; i < 5; i += 1) {
    const heart = el("span", "fx heart", i % 2 ? "💗" : "❤️");
    heart.style.left = pct(x);
    heart.style.top = pct(y);
    heart.style.setProperty("--dx", `${(i - 2) * 22 + (Math.random() - 0.5) * 12}px`);
    heart.style.setProperty("--dy", `${-46 - Math.random() * 36}px`);
    heart.style.animationDelay = `${i * 0.05}s`;
    stage.append(heart);
    window.setTimeout(() => heart.remove(), 1200);
  }
}

const LADYBUG_OVERRIDES: Record<string, { x: number; y: number }> = {
  "spread-03": { x: 55.2, y: 89.7 },
  "spread-11": { x: 53.5, y: 83.8 },
  "spread-15": { x: 61.0, y: 83.3 },
  "spread-18": { x: 50.8, y: 87.5 },
  "spread-20": { x: 68.0, y: 85.0 },
};

function ladybugPos(page: StoryPage): { x: number; y: number } {
  return LADYBUG_OVERRIDES[page.id] ?? { x: page.ladybug.xPercent, y: page.ladybug.yPercent };
}

/** Scene-matched sound for every page (falls back to story.json sfx). */
const SCENE_SOUNDS: Record<string, string> = {
  cover: "wind-breeze",
  "spread-01": "forest",
  "spread-02": "forest-birds",
  "spread-03": "home-cozy",
  "spread-04": "ear-boing",
  "spread-05": "tiny-chirp",
  "spread-06": "forest-birds",
  "spread-07": "stream-water",
  "spread-08": "stream-water",
  "spread-09": "classroom-chatter-soft",
  "spread-10": "leaf-rustle",
  "spread-11": "leaf-rustle",
  "spread-12": "crayon-scratch",
  "spread-13": "playground-soft",
  "spread-14": "trampoline-boing",
  "spread-15": "bubble-pop",
  "spread-16": "bubble-pop",
  "spread-17": "playground-soft",
  "spread-18": "wind-breeze",
  "spread-19": "wind-breeze",
  "spread-20": "dad-snore-gentle",
  "spread-21": "lullaby",
};

function sceneSound(page: StoryPage): string {
  return SCENE_SOUNDS[page.id] ?? page.sfx ?? "chime";
}

function rings(stage: HTMLElement, x: number, y: number): void {
  for (let i = 0; i < 3; i += 1) {
    const ring = el("span", "ring");
    ring.style.left = pct(x);
    ring.style.top = pct(y);
    ring.style.width = `${48 + i * 18}px`;
    ring.style.height = `${48 + i * 18}px`;
    ring.style.animationDelay = `${i * 0.08}s`;
    stage.append(ring);
    window.setTimeout(() => ring.remove(), 1100);
  }
}

function ladybugSvg(): string {
  return `<svg class="lb-svg" viewBox="0 0 48 40" aria-hidden="true">
  <g class="lb-wings">
    <ellipse cx="24" cy="24" rx="17" ry="13" fill="#e8453c" stroke="#7a1f1a" stroke-width="1.4"/>
    <ellipse cx="17" cy="19" rx="5" ry="3" fill="#ff8a7a" opacity="0.7" transform="rotate(-25 17 19)"/>
    <circle cx="15" cy="24" r="2.6" fill="#2b1a14"/>
    <circle cx="33" cy="24" r="2.6" fill="#2b1a14"/>
    <circle cx="19" cy="31" r="2.2" fill="#2b1a14"/>
    <circle cx="29" cy="31" r="2.2" fill="#2b1a14"/>
    <circle cx="24" cy="17" r="2" fill="#2b1a14"/>
    <path d="M24 12.5V37" stroke="#2b1a14" stroke-width="1.6" stroke-linecap="round"/>
  </g>
  <g stroke="#2b1a14" stroke-width="1.5" stroke-linecap="round">
    <path d="M9 20 L4 17"/><path d="M8 27 L3 28"/><path d="M11 33 L7 37"/>
    <path d="M39 20 L44 17"/><path d="M40 27 L45 28"/><path d="M37 33 L41 37"/>
    <path d="M20 6 L17 2"/><path d="M28 6 L31 2"/>
  </g>
  <circle cx="24" cy="9.5" r="6.2" fill="#2b1a14"/>
  <circle cx="21.6" cy="8.6" r="1.7" fill="#fff"/>
  <circle cx="26.4" cy="8.6" r="1.7" fill="#fff"/>
  <circle cx="21.9" cy="8.9" r="0.9" fill="#2b1a14"/>
  <circle cx="26.1" cy="8.9" r="0.9" fill="#2b1a14"/>
  <circle cx="19.4" cy="11.4" r="1.3" fill="#ff9aa8" opacity="0.85"/>
  <circle cx="28.6" cy="11.4" r="1.3" fill="#ff9aa8" opacity="0.85"/>
</svg>`;
}

function dragSvg(kind: "leaf" | "cloud" | "dandelion"): string {
  if (kind === "leaf") {
    return `<svg class="sway" viewBox="0 0 80 80"><path d="M40 72 C18 58 12 30 40 10 C68 30 62 58 40 72Z" fill="#9dcf86"/><path d="M40 16 C40 40 40 58 40 70" stroke="#6aa85c" stroke-width="3" fill="none"/><path d="M40 34 C30 32 24 28 22 24" stroke="#6aa85c" stroke-width="2" fill="none"/><path d="M40 46 C50 44 58 40 60 34" stroke="#6aa85c" stroke-width="2" fill="none"/></svg>`;
  }
  if (kind === "cloud") {
    return `<svg class="sway" viewBox="0 0 90 60"><ellipse cx="30" cy="36" rx="20" ry="14" fill="#fffaf4"/><ellipse cx="50" cy="28" rx="22" ry="16" fill="#ffffff"/><ellipse cx="66" cy="38" rx="16" ry="12" fill="#f7f1ea"/></svg>`;
  }
  return `<svg class="sway" viewBox="0 0 80 80"><circle cx="40" cy="34" r="18" fill="#fffdf8"/><circle cx="40" cy="34" r="8" fill="#f3e2b8"/><path d="M40 42 V74" stroke="#c9b48a" stroke-width="3"/><g stroke="#efe6d2" stroke-width="1.4"><path d="M40 34 L22 18"/><path d="M40 34 L58 18"/><path d="M40 34 L18 34"/><path d="M40 34 L62 34"/><path d="M40 34 L26 50"/><path d="M40 34 L54 50"/></g></svg>`;
}

function renderLoading(message: string): void {
  app.replaceChildren();
  const shell = el("div", "shell");
  shell.append(el("div", "loading", message));
  app.append(shell);
}

function updateHud(root: HTMLElement): void {
  const chip = root.querySelector<HTMLButtonElement>("[data-page-chip]");
  const counter = root.querySelector<HTMLElement>("[data-ladybug-count]");
  const mute = root.querySelector<HTMLButtonElement>("[data-mute]");
  const prev = root.querySelector<HTMLButtonElement>("[data-prev]");
  const next = root.querySelector<HTMLButtonElement>("[data-next]");
  if (chip) chip.textContent = `${state.index + 1} / ${pages().length}`;
  if (counter) counter.textContent = `🐞 ${state.found.size}/22`;
  if (mute) mute.textContent = state.muted ? "🔇" : "🔊";
  if (prev) prev.disabled = state.index <= 0;
  if (next) next.disabled = state.index >= pages().length - 1;
}

function goTo(index: number, playSound = true): void {
  if (!state.book) return;
  const clamped = Math.max(0, Math.min(pages().length - 1, index));
  if (clamped === state.index && app.querySelector(".stage")) {
    render();
    return;
  }
  state.index = clamped;
  state.drawerOpen = false;
  state.nightlightOn = false;
  state.transitioning = false;
  setHash(current().id);
  if (playSound) sounds.play("page");
  render();
}

function nextPage(): void {
  if (state.index < pages().length - 1) goTo(state.index + 1);
}

function prevPage(): void {
  if (state.index > 0) goTo(state.index - 1);
}

function collectLadybug(page: StoryPage, stage: HTMLElement, button?: HTMLElement): void {
  state.found.add(page.id);
  persistFound();
  const pos = ladybugPos(page);
  sounds.play("ladybug-hop");

  // hop / arc jump + happy wiggle + wing-flutter glow
  const bug = button ?? stage.querySelector<HTMLElement>(".ladybug-hit");
  if (bug) {
    bug.classList.remove("ladybug-hop");
    void bug.offsetWidth;
    bug.classList.add("ladybug-hop", "found");
    window.setTimeout(() => bug.classList.remove("ladybug-hop"), 900);
  }
  const glow = el("span", "ladybug-glow");
  glow.style.left = pct(pos.x);
  glow.style.top = pct(pos.y);
  stage.append(glow);
  window.setTimeout(() => glow.remove(), 950);

  burstHearts(stage, pos.x, pos.y);

  stage.querySelectorAll(".ladybug-toast").forEach((n) => n.remove());
  const toast = el("div", "ladybug-toast", `找到小瓢蟲！🐞 ${state.found.size}/22`);
  toast.setAttribute("role", "status");
  stage.append(toast);
  window.setTimeout(() => toast.remove(), 1900);

  const counter = app.querySelector<HTMLElement>("[data-ladybug-count]");
  if (counter) {
    counter.textContent = `🐞 ${state.found.size}/22`;
    counter.classList.remove("count-pulse");
    void counter.offsetWidth;
    counter.classList.add("count-pulse");
  }
  if (pages().every((entry) => state.found.has(entry.id))) {
    window.setTimeout(() => {
      if (stage.isConnected) showCelebration(stage);
    }, 900);
  }
}

function showCelebration(stage: HTMLElement): void {
  const banner = el("div", "celebrate", "找到全部 22 隻小瓢蟲了！");
  stage.append(banner);
  sounds.play("lullaby");
  burst(stage, 50, 40, 24);
}

function tapMimi(page: StoryPage, stage: HTMLElement): void {
  const layout = LAYOUTS[page.id];
  const box = layout?.mimi;
  const x = box ? box.x + box.w / 2 : 50;
  const y = box ? box.y + box.h / 3 : 40;
  sounds.play("happy");
  rings(stage, x, y);
  burst(stage, x, y, 8, "radial-gradient(circle, #ffd6e0, #f7b7c6)");
  const art = stage.querySelector(".page-art");
  art?.classList.remove("bounce");
  void (art as HTMLElement | null)?.offsetWidth;
  art?.classList.add("bounce");
}

function amb(layer: HTMLElement, cls: string, html: string, style: Record<string, string>): void {
  const node = el("div", `amb ${cls}`);
  node.innerHTML = html;
  for (const [k, v] of Object.entries(style)) node.style.setProperty(k, v);
  layer.append(node);
}

const SVG_CLOUD = `<svg viewBox="0 0 120 60"><g fill="#ffffff"><ellipse cx="38" cy="38" rx="26" ry="16"/><ellipse cx="64" cy="28" rx="28" ry="20"/><ellipse cx="90" cy="40" rx="22" ry="14"/><rect x="16" y="36" width="90" height="18" rx="9"/></g></svg>`;
const fishSvg = (body: string, fin: string): string =>
  `<svg viewBox="0 0 60 32"><g class="fish-tail"><path d="M14 16 L2 6 L5 16 L2 26 Z" fill="${fin}"/></g><ellipse cx="32" cy="16" rx="20" ry="10" fill="${body}"/><path d="M28 7 Q34 0 40 7 Z" fill="${fin}"/><circle cx="44" cy="13" r="2.4" fill="#3b2a1e"/><circle cx="44.8" cy="12.3" r="0.8" fill="#fff"/><path d="M42 19 Q45 21.5 48 19" stroke="#3b2a1e" stroke-width="1" fill="none" stroke-linecap="round"/></svg>`;
const leafSvg = (fill: string): string =>
  `<svg viewBox="0 0 40 40"><path d="M6 34 C6 14 18 4 36 4 C36 24 24 34 6 34Z" fill="${fill}"/><path d="M8 32 C16 24 24 16 34 6" stroke="rgba(80,110,50,.55)" stroke-width="1.4" fill="none"/></svg>`;
const SVG_SEED = `<svg viewBox="0 0 30 40"><g stroke="rgba(255,255,255,.95)" stroke-width="1.1"><path d="M15 22 L15 4"/><path d="M15 22 L5 8"/><path d="M15 22 L25 8"/><path d="M15 22 L2 18"/><path d="M15 22 L28 18"/></g><g fill="#fffdf6"><circle cx="15" cy="4" r="1.6"/><circle cx="5" cy="8" r="1.6"/><circle cx="25" cy="8" r="1.6"/><circle cx="2" cy="18" r="1.6"/><circle cx="28" cy="18" r="1.6"/></g><path d="M15 22 Q16 30 14 39" stroke="#d8c9a4" stroke-width="1.2" fill="none"/><ellipse cx="14" cy="38" rx="1.6" ry="2.4" fill="#e8d9b0"/></svg>`;
const SVG_WIND = `<svg viewBox="0 0 160 30" preserveAspectRatio="none"><path d="M2 20 C30 4 60 26 90 14 S140 6 158 16" stroke="rgba(255,255,255,.8)" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;

function spawnAmbient(page: StoryPage, stage: HTMLElement): void {
  const layer = el("div", "ambient-layer");
  layer.setAttribute("aria-hidden", "true");
  const id = page.id;
  const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

  const clouds = ["cover", "spread-04", "spread-05", "spread-13", "spread-14", "spread-18", "spread-19"];
  const river = ["spread-07", "spread-08"];
  const leaves = ["spread-01", "spread-02", "spread-10", "spread-11"];
  const bubbles = ["spread-15", "spread-16"];
  const seeds = ["spread-17", "spread-18", "spread-19"];
  const motes = ["spread-03", "spread-09", "spread-12"];

  if (clouds.includes(id)) {
    const n = id === "cover" || id === "spread-13" || id === "spread-18" ? 3 : 2;
    for (let i = 0; i < n; i += 1) {
      amb(layer, "amb-cloud", SVG_CLOUD, {
        top: `${4 + i * 9 + rnd(0, 4)}%`,
        width: `${12 + rnd(0, 7)}%`,
        "--dur": `${34 + i * 9}s`,
        "--delay": `${-rnd(0, 30)}s`,
        opacity: `${0.55 + rnd(0, 0.25)}`,
      });
    }
  }
  if (river.includes(id)) {
    const palette: Array<[string, string]> = [
      ["#ffc6a8", "#f29a78"],
      ["#bfe3f7", "#8fc4e6"],
      ["#ffe39a", "#f2c65a"],
      ["#f7c6de", "#e79bc0"],
    ];
    for (let i = 0; i < 4; i += 1) {
      const [body, fin] = palette[i]!;
      const ltr = i % 2 === 0;
      amb(layer, `amb-fish ${ltr ? "ltr" : "rtl"}`, fishSvg(body, fin), {
        top: `${58 + i * 8 + rnd(-2, 2)}%`,
        width: `${5 + rnd(0, 2.5)}%`,
        "--dur": `${14 + i * 3}s`,
        "--delay": `${-rnd(0, 14)}s`,
      });
    }
    for (let i = 0; i < 5; i += 1) {
      amb(layer, "amb-ripple", "", {
        left: `${rnd(30, 92)}%`,
        top: `${rnd(62, 92)}%`,
        "--delay": `${-rnd(0, 4)}s`,
        "--dur": `${3 + rnd(0, 2)}s`,
      });
    }
    for (let i = 0; i < 6; i += 1) {
      amb(layer, "amb-glint", "", { left: `${rnd(30, 95)}%`, top: `${rnd(60, 94)}%`, "--delay": `${-rnd(0, 3)}s` });
    }
  }
  if (leaves.includes(id)) {
    const fills = ["#b7dc95", "#f3d27a", "#e9b07a", "#cfe6a8"];
    for (let i = 0; i < 6; i += 1) {
      amb(layer, "amb-leaf", leafSvg(fills[i % fills.length]!), {
        left: `${rnd(-5, 95)}%`,
        width: `${2.2 + rnd(0, 1.6)}%`,
        "--dur": `${11 + rnd(0, 7)}s`,
        "--delay": `${-rnd(0, 14)}s`,
        "--sway": `${rnd(3, 7)}vw`,
      });
    }
    for (let i = 0; i < 2; i += 1) {
      amb(layer, "amb-beam", "", { left: `${12 + i * 38}%`, "--delay": `${-i * 2.5}s` });
    }
    for (let i = 0; i < 8; i += 1) {
      amb(layer, "amb-mote", "", { left: `${rnd(5, 95)}%`, top: `${rnd(10, 85)}%`, "--delay": `${-rnd(0, 6)}s`, "--dur": `${5 + rnd(0, 4)}s` });
    }
  }
  if (bubbles.includes(id)) {
    const tint = id === "spread-15" ? "gb" : "rainbow";
    for (let i = 0; i < 8; i += 1) {
      const size = rnd(3, 7);
      amb(layer, `amb-bubble ${tint} ${i % 2 === 0 ? "green" : "blue"}`, "", {
        left: `${rnd(42, 94)}%`,
        width: `${size}%`,
        "--dur": `${7 + rnd(0, 5)}s`,
        "--delay": `${-rnd(0, 10)}s`,
        "--drift": `${rnd(-4, 4)}%`,
      });
    }
  }
  if (seeds.includes(id)) {
    for (let i = 0; i < 7; i += 1) {
      amb(layer, "amb-seed", SVG_SEED, {
        left: `${rnd(-5, 90)}%`,
        top: `${rnd(15, 80)}%`,
        width: `${2.2 + rnd(0, 1.4)}%`,
        "--dur": `${10 + rnd(0, 6)}s`,
        "--delay": `${-rnd(0, 12)}s`,
      });
    }
    for (let i = 0; i < 3; i += 1) {
      amb(layer, "amb-wind", SVG_WIND, {
        top: `${18 + i * 22 + rnd(-4, 4)}%`,
        width: `${18 + rnd(0, 8)}%`,
        "--dur": `${6 + i * 1.5}s`,
        "--delay": `${-rnd(0, 6)}s`,
      });
    }
  }
  if (motes.includes(id)) {
    for (let i = 0; i < 14; i += 1) {
      amb(layer, "amb-mote gold", "", {
        left: `${rnd(3, 97)}%`,
        top: `${rnd(8, 90)}%`,
        "--delay": `${-rnd(0, 7)}s`,
        "--dur": `${6 + rnd(0, 5)}s`,
      });
    }
  }
  if (id === "spread-20") {
    for (let i = 0; i < 10; i += 1) {
      amb(layer, "amb-firefly", "", { left: `${rnd(4, 96)}%`, top: `${rnd(8, 85)}%`, "--delay": `${-rnd(0, 4)}s`, "--dur": `${6 + rnd(0, 4)}s` });
    }
    for (let i = 0; i < 8; i += 1) {
      const left = i < 4 ? rnd(1, 9) : rnd(72, 93);
      amb(layer, "amb-star", "✦", { left: `${left}%`, top: `${rnd(3, 30)}%`, "--delay": `${-rnd(0, 3)}s` });
    }
    for (let i = 0; i < 3; i += 1) {
      amb(layer, "amb-snore", "～", { left: `${20 + i * 3}%`, top: `${16 - i * 2}%`, "--delay": `${i * 1.1}s` });
    }
  }
  if (id === "spread-21") {
    for (let i = 0; i < 12; i += 1) {
      amb(layer, "amb-star", i % 3 ? "✦" : "✧", { left: `${rnd(2, 98)}%`, top: `${rnd(2, 45)}%`, "--delay": `${-rnd(0, 3)}s` });
    }
    for (let i = 0; i < 6; i += 1) {
      amb(layer, "amb-firefly", "", { left: `${rnd(10, 95)}%`, top: `${rnd(20, 85)}%`, "--delay": `${-rnd(0, 4)}s`, "--dur": `${6 + rnd(0, 4)}s` });
    }
    amb(layer, "amb-halo", "", { left: "49%", top: "52%" });
  }
  stage.append(layer);
}

function renderStoryText(page: StoryPage, stage: HTMLElement): void {
  if (page.id === "cover" || !page.textPlacement) return;
  const place = page.textPlacement;
  const box = el("p", "story-text");
  box.dataset.storyText = "true";
  if (place.top) box.style.top = place.top;
  if (place.bottom) box.style.bottom = place.bottom;
  if (place.left) box.style.left = place.left;
  if (place.right) box.style.right = place.right;
  if (place.maxWidth) box.style.maxWidth = place.maxWidth;
  const lines = place.lines?.length ? place.lines : page.text.split("\n");
  for (const line of lines) {
    box.append(el("span", undefined, line));
  }
  stage.append(box);
}

function addHotspot(
  stage: HTMLElement,
  rect: RectPct,
  className: string,
  label: string,
  onTap: () => void,
): HTMLButtonElement {
  const btn = el("button", `hotspot ${className}`);
  btn.type = "button";
  btn.setAttribute("aria-label", label);
  applyRect(btn, rect);
  btn.addEventListener("pointerup", (event) => {
    event.stopPropagation();
    onTap();
  });
  stage.append(btn);
  return btn;
}

function setupDrag(page: StoryPage, stage: HTMLElement): void {
  const spec = DRAGS[page.id];
  if (!spec) return;
  const hint = el("div", "drag-hint", spec.hint);
  stage.append(hint);

  const item = el("div", "drag-item spring");
  item.dataset.drag = spec.kind;
  item.innerHTML = dragSvg(spec.kind);
  item.style.left = pct(spec.start.x);
  item.style.top = pct(spec.start.y);
  stage.append(item);

  let pointerId: number | null = null;
  let originX = spec.start.x;
  let originY = spec.start.y;

  const onMove = (event: PointerEvent) => {
    if (pointerId !== event.pointerId) return;
    const point = stagePoint(stage, event.clientX, event.clientY);
    item.style.left = pct(point.x);
    item.style.top = pct(point.y);
  };

  const finish = (event: PointerEvent) => {
    if (pointerId !== event.pointerId) return;
    item.releasePointerCapture(event.pointerId);
    pointerId = null;
    state.dragging = false;
    item.classList.remove("dragging");
    item.classList.add("spring");
    const point = stagePoint(stage, event.clientX, event.clientY);
    if (hit(spec.drop, point.x, point.y)) {
      state.transitioning = true;
      item.style.left = pct(spec.drop.x + spec.drop.w / 2);
      item.style.top = pct(spec.drop.y + spec.drop.h / 2);
      if (spec.kind === "leaf") sounds.play("leaf-rustle");
      if (spec.kind === "cloud") sounds.play("cloud");
      if (spec.kind === "dandelion") {
        sounds.play("wind-breeze");
        sounds.play("chime");
      }
      burst(stage, point.x, point.y, 16);
      if (spec.kind === "cloud") {
        const puff = el("span", "puff");
        puff.style.left = pct(point.x);
        puff.style.top = pct(point.y);
        stage.append(puff);
      }
      if (spec.kind === "dandelion") {
        for (let i = 0; i < 10; i += 1) {
          const seed = el("span", "seed");
          seed.style.left = pct(point.x);
          seed.style.top = pct(point.y);
          stage.append(seed);
        }
      }
      window.setTimeout(() => nextPage(), 780);
    } else {
      item.style.left = pct(originX);
      item.style.top = pct(originY);
    }
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", finish);
  };

  item.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    void sounds.unlock();
    pointerId = event.pointerId;
    state.dragging = true;
    originX = spec.start.x;
    originY = spec.start.y;
    item.classList.add("dragging");
    item.classList.remove("spring");
    item.setPointerCapture(event.pointerId);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  });
}

function setupBubbles(stage: HTMLElement): void {
  for (const bubble of BUBBLES_16) {
    const node = el("button", "bubble");
    node.type = "button";
    node.setAttribute("aria-label", "彩虹泡泡");
    node.style.left = pct(bubble.x);
    node.style.top = pct(bubble.y);
    node.style.width = pct(bubble.s);
    node.style.height = pct(bubble.s * 1.15);
    node.addEventListener("pointerup", (event) => {
      event.stopPropagation();
      if (node.classList.contains("popped")) return;
      node.classList.add("popped");
      sounds.play("bubble-pop");
      burst(stage, bubble.x + bubble.s / 2, bubble.y + bubble.s / 2, 10, "radial-gradient(circle, #fff, #ffd1ea)");
      window.setTimeout(() => node.remove(), 280);
    });
    stage.append(node);
  }
}

function setupGuess(page: StoryPage, stage: HTMLElement): void {
  if (page.id !== "spread-05" && page.id !== "spread-07") return;
  const pill = el("button", `pill guess-pill ${page.id === "spread-05" ? "low" : "high"}`, "猜猜看，米米聽見了什麼？");
  pill.style.zIndex = "18";
  pill.type = "button";
  pill.dataset.guess = page.id;
  pill.addEventListener("pointerup", (event) => {
    event.stopPropagation();
    const colors = ["#f3a6b8", "#8fd0ea", "#f0d36a", "#b7e0a3", "#d2b4f0"];
    colors.forEach((color, i) => {
      const shape = el("span", "shape");
      shape.style.background = color;
      shape.style.left = `${42 + i * 4}%`;
      shape.style.top = page.id === "spread-05" ? "28%" : "36%";
      shape.style.borderRadius = i % 2 === 0 ? "50%" : "6px";
      stage.append(shape);
      window.setTimeout(() => shape.remove(), 1600);
    });
    sounds.play(page.id === "spread-05" ? "tiny-chirp" : "stream-water");
  });
  stage.append(pill);
}

function render(): void {
  if (!state.book) return;
  const page = current();
  app.replaceChildren();

  const shell = el("div", "shell");
  const stage = el("div", "stage");
  stage.dataset.page = page.id;

  const art = el("img", "page-art");
  art.src = illustrationUrl(page.image);
  art.alt = page.title;
  art.draggable = false;
  stage.append(art);

  spawnAmbient(page, stage);
  renderStoryText(page, stage);

  const layout = LAYOUTS[page.id];
  if (layout?.mimi) {
    addHotspot(stage, layout.mimi, "mimi-hit", "米米", () => {
      if (page.id === "cover") {
        sounds.play("happy");
        nextPage();
        return;
      }
      if (page.interaction.type === "tap-trampoline") {
        sounds.play("trampoline-boing");
        rings(stage, layout.mimi!.x + layout.mimi!.w / 2, layout.mimi!.y + 20);
        const puff = el("span", "puff");
        puff.style.left = "48%";
        puff.style.top = "58%";
        stage.append(puff);
        art.classList.remove("bounce");
        void art.offsetWidth;
        art.classList.add("bounce");
        return;
      }
      tapMimi(page, stage);
    });
  }

  if (page.interaction.type === "tap-trampoline" && layout?.extras?.trampoline) {
    addHotspot(stage, layout.extras.trampoline, "mimi-hit", "跳跳床", () => {
      sounds.play("trampoline-boing");
      art.classList.remove("bounce");
      void art.offsetWidth;
      art.classList.add("bounce");
      burst(stage, 50, 72, 10);
    });
  }

  if (page.id === "spread-02" && layout?.extras?.lantern) {
    addHotspot(stage, layout.extras.lantern, "mimi-hit", "橡果燈", () => {
      sounds.play("chime");
      burst(stage, 50, 42, 12);
    });
  }

  if (page.interaction.type === "tap-bubbles") setupBubbles(stage);

  if (page.interaction.type === "tap-snore" && layout?.extras) {
    addHotspot(stage, layout.extras.dad!, "mimi-hit", "兔爸爸", () => {
      sounds.play("dad-snore-gentle");
      const zzz = el("div", "zzz", "呼——嚕——");
      zzz.style.left = "18%";
      zzz.style.top = "18%";
      stage.append(zzz);
      window.setTimeout(() => zzz.remove(), 1800);
    });
    addHotspot(stage, layout.extras.leaf!, "mimi-hit", "桌上的葉子", () => {
      sounds.play("leaf-rustle");
      burst(stage, 56, 78, 8);
    });
    addHotspot(stage, layout.extras.dandelion!, "mimi-hit", "桌上的蒲公英", () => {
      sounds.play("wind-breeze");
      burst(stage, 66, 74, 8);
    });
  }

  if (page.interaction.type === "tap-nightlight" && layout?.extras?.nightlight) {
    const glow = el("div", `glow-night${state.nightlightOn ? " on" : ""}`);
    glow.style.left = "38%";
    glow.style.top = "36%";
    stage.append(glow);
    addHotspot(stage, layout.extras.nightlight, "mimi-hit", "橡果小夜燈", () => {
      state.nightlightOn = !state.nightlightOn;
      glow.classList.toggle("on", state.nightlightOn);
      sounds.play(state.nightlightOn ? "lullaby" : "nightlight-glow");
    });
    const reread = el("button", "pill reread", "再讀一次");
    reread.type = "button";
    reread.dataset.reread = "true";
    reread.addEventListener("pointerup", (event) => {
      event.stopPropagation();
      state.found = new Set();
      persistFound();
      goTo(0);
    });
    stage.append(reread);
    if (state.found.size === 22) showCelebration(stage);
  }

  const lbPos = ladybugPos(page);
  const ladybug = el("button", `hotspot ladybug-hit${state.found.has(page.id) ? " found" : ""}`);
  ladybug.type = "button";
  ladybug.dataset.ladybug = page.id;
  ladybug.setAttribute("aria-label", "小瓢蟲");
  ladybug.style.left = pct(lbPos.x);
  ladybug.style.top = pct(lbPos.y);
  const lbInner = el("span", "ladybug-body");
  lbInner.innerHTML = ladybugSvg();
  ladybug.append(lbInner);
  ladybug.addEventListener("pointerup", (event) => {
    event.stopPropagation();
    collectLadybug(page, stage, ladybug);
  });
  stage.append(ladybug);

  // Scene-sound button: plays this page's story-matched sound.
  const scene = el("button", "hud-btn scene-btn", "🎵");
  scene.type = "button";
  scene.dataset.sceneSound = page.id;
  scene.setAttribute("aria-label", "聽這一頁的聲音");
  scene.addEventListener("pointerup", (event) => {
    event.stopPropagation();
    sounds.play(sceneSound(page));
    scene.classList.remove("scene-playing");
    void scene.offsetWidth;
    scene.classList.add("scene-playing");
  });
  stage.append(scene);

  setupGuess(page, stage);
  setupDrag(page, stage);

  if (page.id === "cover") {
    const cta = el("button", "pill cover-cta", "翻開故事書");
    cta.type = "button";
    cta.dataset.start = "true";
    cta.addEventListener("pointerup", (event) => {
      event.stopPropagation();
      sounds.unlockSync();
      sounds.play("wind-breeze");
      nextPage();
    });
    stage.append(cta);
  }

  const prev = el("button", "nav-btn nav-prev", "‹");
  prev.type = "button";
  prev.dataset.prev = "true";
  prev.setAttribute("aria-label", "上一頁");
  prev.addEventListener("click", () => prevPage());

  const next = el("button", "nav-btn nav-next", "›");
  next.type = "button";
  next.dataset.next = "true";
  next.setAttribute("aria-label", "下一頁");
  next.addEventListener("click", () => nextPage());

  const topLeft = el("div", "hud hud-top-left");
  const counter = el("div", "page-chip", `🐞 ${state.found.size}/22`);
  counter.dataset.ladybugCount = "true";
  topLeft.append(counter);

  const topRight = el("div", "hud hud-top-right");
  const mute = el("button", "hud-btn", state.muted ? "🔇" : "🔊");
  mute.type = "button";
  mute.dataset.mute = "true";
  mute.setAttribute("aria-label", "聲音開關");
  mute.addEventListener("click", () => {
    state.muted = !state.muted;
    localStorage.setItem(MUTE_KEY, state.muted ? "1" : "0");
    sounds.setMuted(state.muted);
    mute.textContent = state.muted ? "🔇" : "🔊";
  });
  const full = el("button", "hud-btn", "⛶");
  full.type = "button";
  full.dataset.fullscreen = "true";
  full.setAttribute("aria-label", "全螢幕");
  if (!document.documentElement.requestFullscreen) {
    full.hidden = true;
  }
  full.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      /* iPad Safari may reject fullscreen */
    }
  });
  topRight.append(mute, full);

  const bottom = el("div", "hud hud-bottom");
  const chip = el("button", "page-chip", `${state.index + 1} / ${pages().length}`);
  chip.type = "button";
  chip.dataset.pageChip = "true";
  chip.addEventListener("click", () => {
    state.drawerOpen = !state.drawerOpen;
    drawer.classList.toggle("open", state.drawerOpen);
  });
  bottom.append(chip);

  const drawer = el("div", `drawer${state.drawerOpen ? " open" : ""}`);
  pages().forEach((entry, idx) => {
    const btn = el("button", idx === state.index ? "current" : "", entry.pageNumber === 0 ? "封面" : String(entry.pageNumber));
    btn.type = "button";
    btn.addEventListener("click", () => goTo(idx));
    drawer.append(btn);
  });

  const hint = el("div", "portrait-hint");
  hint.append(el("span", undefined, "橫放 iPad 觀看效果最棒！"));
  const dismiss = el("button", undefined, "×");
  dismiss.type = "button";
  dismiss.addEventListener("click", () => {
    sessionStorage.setItem(HINT_KEY, "1");
    hint.classList.remove("show");
  });
  hint.append(dismiss);
  if (window.innerHeight > window.innerWidth && sessionStorage.getItem(HINT_KEY) !== "1") {
    hint.classList.add("show");
  }

  let swipeX = 0;
  let swipeY = 0;
  let swiping = false;
  stage.addEventListener("pointerdown", (event) => {
    sounds.unlockSync();
    swipeX = event.clientX;
    swipeY = event.clientY;
    swiping = true;
  });
  stage.addEventListener("pointerup", (event) => {
    if (!swiping || state.dragging || state.transitioning) {
      swiping = false;
      return;
    }
    swiping = false;
    const dx = event.clientX - swipeX;
    const dy = event.clientY - swipeY;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) nextPage();
      else prevPage();
      return;
    }
    if (page.id === "spread-20" || page.id === "spread-21") {
      sounds.play("firefly-twinkle");
      const fly = el("span", "firefly");
      const point = stagePoint(stage, event.clientX, event.clientY);
      fly.style.left = pct(point.x);
      fly.style.top = pct(point.y);
      stage.append(fly);
    }
  });

  shell.append(stage, prev, next, topLeft, topRight, bottom, drawer, hint);
  app.append(shell);
  updateHud(shell);
  if (sounds.unlocked && !state.muted) sounds.play(sceneSound(page));

  const nextImg = pages()[state.index + 1];
  if (nextImg) {
    const preload = new Image();
    preload.src = illustrationUrl(nextImg.image);
  }
}

function bindGlobal(): void {
  const unlockAudio = (): void => sounds.unlockSync();
  window.addEventListener("pointerdown", unlockAudio, { capture: true, passive: true });
  window.addEventListener("touchstart", unlockAudio, { capture: true, passive: true });
  window.addEventListener("touchend", unlockAudio, { capture: true, passive: true });
  window.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight" || event.key === " ") nextPage();
    if (event.key === "ArrowLeft") prevPage();
  });
  window.addEventListener("hashchange", () => {
    const idx = pageFromHash();
    if (idx !== state.index) goTo(idx, false);
  });
  window.addEventListener("resize", () => {
    const hint = app.querySelector(".portrait-hint");
    if (!hint) return;
    const portrait = window.innerHeight > window.innerWidth && sessionStorage.getItem(HINT_KEY) !== "1";
    hint.classList.toggle("show", portrait);
  });
}

declare global {
  interface Window {
    __MIMI__?: {
      goTo: (id: string) => void;
      next: () => void;
      prev: () => void;
      state: () => { id: string; index: number; found: number; dragging: boolean };
    };
  }
}

async function boot(): Promise<void> {
  renderLoading("正在打開故事書…");
  try {
    state.book = await loadBook();
    state.index = pageFromHash();
    bindGlobal();
    render();
    window.__MIMI__ = {
      goTo: (id: string) => {
        const idx = pages().findIndex((page) => page.id === id);
        if (idx >= 0) goTo(idx, false);
      },
      next: nextPage,
      prev: prevPage,
      state: () => ({
        id: current().id,
        index: state.index,
        found: state.found.size,
        dragging: state.dragging,
      }),
    };
  } catch (error) {
    renderLoading("故事書打開失敗，請重新整理頁面。");
    console.error(error);
  }
}

void boot();
