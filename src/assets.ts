export const BASE_URL = import.meta.env.BASE_URL;

export function assetUrl(path: string): string {
  const cleaned = path.replace(/^\.\//, "").replace(/^\//, "");
  return `${BASE_URL}${cleaned}`;
}

export function illustrationUrl(imagePath: string): string {
  return assetUrl(imagePath.replace(/\.png$/i, ".webp"));
}

export function storyUrl(): string {
  return assetUrl("story.json");
}
