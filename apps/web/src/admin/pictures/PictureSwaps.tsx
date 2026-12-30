import { useRef, useState } from "react";
import { Button } from "../../ui";
import {
  readPictureFile,
  swapPictures,
  swapReport,
  type PictureSwap,
  type SwapDeps,
  type SwapDirection,
} from "./picture-swap";

/**
 * Replaces the drawings of picked Community tools with those in a pictures file, or puts the originals back from the
 * same file (admin/pictures/picture-swap.ts). Spends nothing: the pictures are already drawn.
 */
export function PictureSwaps({
  deps,
  onChanged,
}: {
  deps: SwapDeps;
  /** Some cards changed: the titles of those that did. */
  onChanged: (titles: string[], direction: SwapDirection) => void;
}) {
  const [pictures, setPictures] = useState<PictureSwap[]>([]);
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [note, setNote] = useState("");
  const [report, setReport] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const picked = pictures.filter(({ id }) => !left.has(id));

  async function open(file: File | undefined) {
    if (!file) return;
    const read = readPictureFile(await file.text().catch(() => ""));
    setPictures(read ?? []);
    setLeft(new Set());
    setReport([]);
    setNote(read ? "" : "That isn't a pictures file.");
  }

  async function swap(direction: SwapDirection) {
    setBusy(true);
    setReport([]);
    setNote(`0 of ${picked.length}`);
    const results = await swapPictures(deps, picked, direction, (done) =>
      setNote(`${done} of ${picked.length}`),
    );
    setNote("Finished.");
    setReport(swapReport(results));
    setBusy(false);
    const changed = results.filter((r) => r.card === "done");
    if (changed.length)
      onChanged(
        changed.map((r) => r.title),
        direction,
      );
  }

  return (
    <div data-testid="picture-swaps">
      <p className="row wrap">
        <Button disabled={busy} onClick={() => input.current?.click()}>
          Open a pictures file
        </Button>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          hidden
          data-testid="picture-swaps-file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void open(file);
          }}
        />
        {pictures.length > 0 && (
          <>
            <Button
              disabled={busy || !picked.length}
              onClick={() => void swap("replace")}
            >
              Replace {picked.length}
            </Button>
            <Button
              disabled={busy || !picked.length}
              onClick={() => void swap("putBack")}
            >
              Put {picked.length} back
            </Button>
          </>
        )}
        <span role="status">{note}</span>
      </p>
      {report.length > 0 && (
        <ul>
          {report.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {pictures.map(({ id, title }, i) => (
        <label key={id} className="row small">
          <input
            type="checkbox"
            checked={!left.has(id)}
            disabled={busy}
            onChange={(event) => {
              const next = new Set(left);
              if (event.target.checked) next.delete(id);
              else next.add(id);
              setLeft(next);
            }}
          />
          {i + 1}. {title}
        </label>
      ))}
    </div>
  );
}
