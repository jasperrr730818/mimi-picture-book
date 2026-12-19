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
  return `<svg viewBox="0 0 40 32" aria-hidden="true"><ellipse cx="20" cy="18" rx="14" ry="11" fill="#e25b4a"/><circle cx="20" cy="10" r="6" fill="#3b2a1e"/><circle cx="14" cy="16" r="2" fill="#3b2a1e"/><circle cx="24" cy="20" r="2" fill="#3b2a1e"/><circle cx="18" cy="22" r="1.6" fill="#3b2a1e"/><path d="M20 8v20" stroke="#3b2a1e" stroke-width="1.4"/></svg>`;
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

function collectLadybug(page: StoryPage, stage: HTMLElement): void {
  const first = !state.found.has(page.id);
  state.found.add(page.id);
  persistFound();
  sounds.play("ladybug-hop");
  burst(stage, page.ladybug.xPercent, page.ladybug.yPercent, 12);
  const hop = el("div", "ladybug-hop");
  hop.innerHTML = ladybugSvg();
  hop.style.left = pct(page.ladybug.xPercent);
  hop.style.top = pct(page.ladybug.yPercent);
  stage.append(hop);
  window.setTimeout(() => hop.remove(), 600);
  const counter = app.querySelector<HTMLElement>("[data-ladybug-count]");
  if (counter) counter.textContent = `🐞 ${state.found.size}/22`;
  if (first && state.found.size === 22 && page.id === "spread-21") {
    showCelebration(stage);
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

function spawnAmbient(page: StoryPage, stage: HTMLElement): void {
  const anims = new Set(page.animations);
  if (anims.has("dandelion-drift") || anims.has("dandelion-seeds-drift") || page.id === "cover") {
    for (let i = 0; i < 7; i += 1) {
      const seed = el("span", "seed");
      seed.style.left = `${10 + Math.random() * 80}%`;
      seed.style.top = `${12 + Math.random() * 50}%`;
      seed.style.animationDelay = `${Math.random() * 4}s`;
      stage.append(seed);
    }
  }
  if (anims.has("floating-notes") || page.sfx === "tiny-chirp") {
    ["♪", "♫", "♩"].forEach((glyph, i) => {
      const note = el("span", "note", glyph);
      note.style.left = `${58 + i * 6}%`;
      note.style.top = `${18 + i * 5}%`;
      note.style.color = ["#e7a0b0", "#8ec5e8", "#e2c36b"][i]!;
      stage.append(note);
    });
  }
  if (page.id === "spread-20" || page.id === "spread-21" || anims.has("fireflies-twinkle")) {
    for (let i = 0; i < 12; i += 1) {
      const fly = el("span", "firefly");
      fly.style.left = `${8 + Math.random() * 84}%`;
      fly.style.top = `${10 + Math.random() * 70}%`;
      fly.style.animationDelay = `${Math.random() * 2}s`;
      stage.append(fly);
    }
  }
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
      if (spec.kind === "cloud") sounds.play("whoosh");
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

  renderStoryText(page, stage);
  spawnAmbient(page, stage);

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

  const ladybug = el("button", "hotspot ladybug-hit");
  ladybug.type = "button";
  ladybug.dataset.ladybug = page.id;
  ladybug.setAttribute("aria-label", "小瓢蟲");
  ladybug.style.left = pct(page.ladybug.xPercent);
  ladybug.style.top = pct(page.ladybug.yPercent);
  ladybug.addEventListener("pointerup", (event) => {
    event.stopPropagation();
    collectLadybug(page, stage);
  });
  stage.append(ladybug);

  setupGuess(page, stage);
  setupDrag(page, stage);

  if (page.id === "cover") {
    const cta = el("button", "pill cover-cta", "翻開故事書");
    cta.type = "button";
    cta.dataset.start = "true";
    cta.addEventListener("pointerup", (event) => {
      event.stopPropagation();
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
    void sounds.unlock();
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
  if (sounds.unlocked && page.sfx) sounds.play(page.sfx);

  const nextImg = pages()[state.index + 1];
  if (nextImg) {
    const preload = new Image();
    preload.src = illustrationUrl(nextImg.image);
  }
}

function bindGlobal(): void {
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
