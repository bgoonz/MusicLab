import { PROMPT_IMAGE_LIMITS } from "@practice-lab/protocol";
import {
  useCallback,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type RefObject,
} from "react";
import { Icon } from "../../app/frame/icons";
import { t } from "../../i18n";
import { classes } from "../../app/interaction/classes";
import { focusIfLost } from "../../app/interaction/motion";
import {
  addPromptImages,
  imageFilesFromTransfer,
  transferHasFiles,
  usablePromptImages,
} from "./prompt-images";
import styles from "./PromptPictures.module.css";

const c = classes(styles);

export interface PromptImageControls {
  images: string[];
  error: string;
  busy: boolean;
  add: (files: File[]) => void;
  remove: (index: number) => void;
  /** Forgets every picture, or just the ones in `sent`, once they are sent. */
  clear: (sent?: readonly string[]) => void;
  onPaste: (event: ClipboardEvent) => void;
  onDragOver: (event: DragEvent) => void;
  onDrop: (event: DragEvent) => void;
}

/** Pictures attached to the build box. `initial` is checked; anything the schema rejects is dropped. */
export function usePromptImages(initial?: string[]): PromptImageControls {
  const [images, setImages] = useState(() => usablePromptImages(initial));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const imagesRef = useRef(images);
  const chain = useRef(Promise.resolve());
  const pending = useRef(0);

  const add = useCallback((files: File[]) => {
    if (!files.length) return;
    pending.current += 1;
    setBusy(true);
    setError("");
    chain.current = chain.current.then(async () => {
      try {
        const before = imagesRef.current;
        const result = await addPromptImages(before, files);
        // Added to the list as it is now: a picture may have been removed or sent meanwhile.
        const next = [
          ...imagesRef.current,
          ...result.images.slice(before.length),
        ];
        imagesRef.current = next;
        setImages(next);
        setError(result.error ?? "");
      } finally {
        pending.current -= 1;
        if (pending.current === 0) setBusy(false);
      }
    });
  }, []);

  const remove = useCallback((index: number) => {
    imagesRef.current = imagesRef.current.filter((_, i) => i !== index);
    setImages(imagesRef.current);
    setError("");
  }, []);

  const clear = useCallback((sent?: readonly string[]) => {
    imagesRef.current = sent
      ? imagesRef.current.filter((image) => !sent.includes(image))
      : [];
    setImages(imagesRef.current);
    setError("");
  }, []);

  const onPaste = useCallback(
    (event: ClipboardEvent) => {
      const files = imageFilesFromTransfer(event.clipboardData);
      if (!files.length) return;
      if (!event.clipboardData.getData("text/plain")) event.preventDefault();
      add(files);
    },
    [add],
  );

  const onDragOver = useCallback((event: DragEvent) => {
    if (transferHasFiles(event.dataTransfer)) event.preventDefault();
  }, []);

  const onDrop = useCallback(
    (event: DragEvent) => {
      if (!transferHasFiles(event.dataTransfer)) return;
      event.preventDefault();
      const files = imageFilesFromTransfer(event.dataTransfer);
      if (!files.length) {
        setError(t("That isn't a picture."));
        return;
      }
      add(files);
    },
    [add],
  );

  return {
    images,
    error,
    busy,
    add,
    remove,
    clear,
    onPaste,
    onDragOver,
    onDrop,
  };
}

/** The pictures' file picker, for people who can't paste or drag. */
function PictureInput({
  input,
  add,
}: {
  input: RefObject<HTMLInputElement | null>;
  add: (files: File[]) => void;
}) {
  return (
    <input
      ref={input}
      type="file"
      accept="image/jpeg,image/png,image/webp,image/gif"
      multiple
      hidden
      data-testid="picture-file"
      onChange={(event) => {
        const files = [...(event.target.files ?? [])];
        event.target.value = "";
        if (files.length) add(files);
      }}
    />
  );
}

/** Where the keyboard goes once picture `index` is gone: the picture now in its place, else the button that adds one. */
export function afterRemoving(
  pressed: Pick<Element, "closest">,
  index: number,
): () => HTMLElement | null {
  const list = pressed.closest("ul");
  const add = '[data-testid="add-picture"]';
  let near = list?.parentElement;
  while (near && !near.querySelector(add)) near = near.parentElement;
  return () => {
    const left = list?.isConnected ? [...list.querySelectorAll("button")] : [];
    return (
      left[Math.min(index, left.length - 1)] ??
      near?.querySelector<HTMLElement>(add) ??
      null
    );
  };
}

/** Thumbnails for the pictures the build will send, and why a picture was refused. */
function PictureList(
  props: Pick<PromptImageControls, "images" | "error" | "remove"> & {
    /** What a screen reader calls a picture; the AI's by default. */
    describe?: (number: number) => string;
  },
) {
  const describe =
    props.describe ??
    ((number: number) => t("Picture {number} for the AI", { number }));
  return (
    <>
      {props.images.length > 0 && (
        <ul className={c("picture-list")}>
          {props.images.map((src, index) => (
            <li key={`${index}-${src.length}`}>
              <img src={src} alt={describe(index + 1)} />
              <button
                type="button"
                className="icon-button icon-sm"
                aria-label={t("Remove picture {number}", { number: index + 1 })}
                onClick={(event) => {
                  const next = afterRemoving(event.currentTarget, index);
                  props.remove(index);
                  focusIfLost(next);
                }}
              >
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {props.error && (
        <p className="small error" role="alert">
          {props.error}
        </p>
      )}
    </>
  );
}

/**
 * The home builder's camera: a small button in the box's bottom-right corner (Bryan, 19 December:
 * no "Add a picture" row or paste hint). Pasting and dropping still work on the box itself.
 */
export function PictureCamera(
  props: Pick<PromptImageControls, "images" | "busy" | "add">,
) {
  const input = useRef<HTMLInputElement>(null);
  const full = props.images.length >= PROMPT_IMAGE_LIMITS.maxCount;
  const label = props.busy
    ? t("Reading picture…")
    : props.images.length
      ? t("Add another picture")
      : t("Add a picture");
  return (
    <>
      <button
        type="button"
        className={`icon-button ${c("camera")}`}
        data-testid="add-picture"
        aria-label={label}
        title={label}
        disabled={props.busy || full}
        onClick={() => input.current?.click()}
      >
        <Icon name="camera" size={20} />
      </button>
      <PictureInput input={input} add={props.add} />
    </>
  );
}

/** The pictures under the home builder's box: thumbnails and errors, no button (that is PictureCamera). */
export function PromptPictureList(props: Parameters<typeof PictureList>[0]) {
  if (!props.images.length && !props.error) return null;
  return (
    <div className={c("pictures")}>
      <PictureList {...props} />
    </div>
  );
}

/** Thumbnails for pictures the build will send, plus a button for people who can't paste. */
export function PromptPictures(
  props: Pick<
    PromptImageControls,
    "images" | "error" | "busy" | "add" | "remove"
  >,
) {
  const input = useRef<HTMLInputElement>(null);
  const full = props.images.length >= PROMPT_IMAGE_LIMITS.maxCount;
  return (
    <div className={c("pictures")}>
      <PictureList images={props.images} error="" remove={props.remove} />
      <div className={c("picture-row")}>
        <button
          type="button"
          className="link"
          data-testid="add-picture"
          disabled={props.busy || full}
          onClick={() => input.current?.click()}
        >
          {props.busy
            ? t("Reading picture…")
            : props.images.length
              ? t("Add another picture")
              : t("Add a picture")}
        </button>
        <span className="muted small">
          {t("Paste a picture of a tool into the box. The AI can see it.")}
        </span>
      </div>
      <PictureList images={[]} error={props.error} remove={props.remove} />
      <PictureInput input={input} add={props.add} />
    </div>
  );
}
