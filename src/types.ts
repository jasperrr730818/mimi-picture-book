export type InteractionType =
  | "none"
  | "drag-leaf"
  | "drag-cloud"
  | "drag-dandelion"
  | "tap-trampoline"
  | "tap-bubbles"
  | "tap-reveal"
  | "tap-snore"
  | "tap-nightlight";

export interface TextPlacement {
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  maxWidth?: string;
  align?: "left" | "center" | "right";
  lines?: string[];
  zone?: string;
}

export interface LadybugSpot {
  xPercent: number;
  yPercent: number;
}

export interface PageInteraction {
  type: InteractionType | string;
  target?: string;
  prompt?: string;
}

export interface StoryPage {
  id: string;
  pageNumber: number;
  image: string;
  title: string;
  text: string;
  interaction: PageInteraction;
  animations: string[];
  sfx: string;
  ladybug: LadybugSpot;
  textLong?: string;
  textPlacement?: TextPlacement;
  scene?: string;
}

export interface StoryBook {
  title: string;
  subtitle: string;
  targetAge: string;
  language: string;
  pages: StoryPage[];
}

export interface RectPct {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DragSpec {
  kind: "leaf" | "cloud" | "dandelion";
  hint: string;
  start: { x: number; y: number };
  drop: RectPct;
}

export interface PageLayout {
  mimi?: RectPct;
  extras?: Record<string, RectPct>;
}
