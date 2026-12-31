import {
  PROMPT_IMAGE_LIMITS,
  PromptImagesSchema,
} from "@practice-lab/protocol";
import { t } from "../../i18n";

/** Used when the only thing pasted is a picture. */
export const PICTURE_ONLY_PROMPT =
  "Build a practice tool like the attached picture.";

const readError = () =>
  t("Couldn't read that picture. Try a JPEG or PNG screenshot.");
const tooBig = () => t("That picture is too large. Try a smaller one.");
const tooMany = () =>
  t("You can attach up to 3 pictures. Remove one to add another.");

/** A picture by its type, or an iPhone HEIC photo, which some browsers give no type at all. */
const isPicture = (file: Blob) =>
  file.type.startsWith("image/") ||
  (!file.type && file instanceof File && /\.hei[cf]$/i.test(file.name));

interface TransferLike {
  items?: ArrayLike<{
    kind: string;
    type: string;
    getAsFile?: () => File | null;
  }>;
  files?: ArrayLike<File>;
  types?: ArrayLike<string>;
}

/** The request text: what was typed, or a line that points at the attached picture. */
export function promptWithPictures(text: string, imageCount: number): string {
  const trimmed = text.trim();
  if (trimmed) return trimmed;
  return imageCount > 0 ? PICTURE_ONLY_PROMPT : "";
}

/** Pictures already checked against the generate schema. Anything else is dropped. */
export function usablePromptImages(images: string[] | undefined): string[] {
  const parsed = PromptImagesSchema.safeParse(images ?? []);
  return parsed.success ? parsed.data : [];
}

export function transferHasFiles(data: TransferLike | null): boolean {
  return Boolean(data?.types && Array.from(data.types).includes("Files"));
}

/** Image files on a clipboard or a drop. Text and other files are left out. */
export function imageFilesFromTransfer(data: TransferLike | null): File[] {
  if (!data) return [];
  const fromItems: File[] = [];
  if (data.items) {
    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];
      if (!item || item.kind !== "file") continue;
      if (item.type && !item.type.startsWith("image/")) continue;
      const file = item.getAsFile?.();
      if (file && isPicture(file)) fromItems.push(file);
    }
  }
  if (fromItems.length) return fromItems;
  return Array.from(data.files ?? []).filter(isPicture);
}

/**
 * Shrink until the data URL fits PROMPT_IMAGE_LIMITS. `render` draws at the given long edge
 * and JPEG quality and returns a data URL.
 */
export async function shrinkDataUrl(
  render: (edge: number, quality: number) => Promise<string>,
): Promise<string> {
  let edge = 1280;
  let quality = 0.72;
  for (let attempt = 0; attempt < 6; attempt++) {
    const url = await render(edge, quality);
    if (url.length <= PROMPT_IMAGE_LIMITS.maxDataUrlChars) return url;
    edge = Math.max(480, Math.round(edge * 0.72));
    quality = Math.max(0.45, Math.round((quality - 0.1) * 100) / 100);
  }
  throw new Error(tooBig());
}

/** Decode a pasted picture and return a JPEG data URL small enough to send. */
export async function preparePromptImage(file: Blob): Promise<string> {
  if (!isPicture(file)) throw new Error(t("That isn't a picture."));
  const source = await decodeImage(file);
  try {
    const width =
      source instanceof HTMLImageElement ? source.naturalWidth : source.width;
    const height =
      source instanceof HTMLImageElement ? source.naturalHeight : source.height;
    if (!width || !height) throw new Error(readError());
    return await shrinkDataUrl((edge, quality) =>
      drawJpeg(source, width, height, edge, quality),
    );
  } finally {
    if ("close" in source) source.close();
  }
}

export async function addPromptImages(
  current: readonly string[],
  files: readonly File[],
  encode: (file: Blob) => Promise<string> = preparePromptImage,
): Promise<{ images: string[]; error?: string }> {
  const room = PROMPT_IMAGE_LIMITS.maxCount - current.length;
  if (room <= 0) return { images: [...current], error: tooMany() };
  const pictures = files.filter(isPicture);
  if (!pictures.length)
    return { images: [...current], error: t("That isn't a picture.") };
  const next = [...current];
  let error: string | undefined;
  for (const file of pictures.slice(0, room)) {
    try {
      next.push(await encode(file));
    } catch (caught) {
      error = caught instanceof Error ? caught.message : readError();
    }
  }
  if (!error && pictures.length > room) error = tooMany();
  return error ? { images: next, error } : { images: next };
}

async function decodeImage(
  file: Blob,
): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      // Some browsers reject HEIC and odd formats here; the element path is the second try.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } catch {
    throw new Error(readError());
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawJpeg(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  edge: number,
  quality: number,
): Promise<string> {
  const scale = Math.min(1, edge / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return Promise.reject(new Error(readError()));
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(source, 0, 0, width, height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(readError()));
          return;
        }
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error(readError()));
        reader.readAsDataURL(blob);
      },
      "image/jpeg",
      quality,
    );
  });
}
