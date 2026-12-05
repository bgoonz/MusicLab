import { templateImageSrc } from "./practice-routes";

/**
 * The small WebP copy of a practice page's picture, for the templates list's cards (`npm run card-thumbs`).
 * Search, link previews and the practice page keep the full 1200×630 jpg.
 */
export const cardImageSrc = (file: string) => {
  const full = templateImageSrc(file);
  return full ? full.replace(/^\/social\/(.+)\.jpg$/, "/social/thumbs/$1.webp") : null;
};
/** Thumbnail size, the same 1200×630 shape. */
export const CARD_IMAGE_WIDTH = 640;
export const CARD_IMAGE_HEIGHT = 336;
