import { composing } from "@practice-lab/protocol";
import type { Memory, MemoryItem } from "../../../saving/memory";
import { LabElement, emit, escapeHtml } from "../shared";

/** "12 Dec", or "12 Dec 2025" outside this year; "Today" and "Yesterday" for the last two days. */
export function shelfDate(at: number, now = Date.now()): string {
  const day = (time: number) => {
    const d = new Date(time);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  };
  const days = Math.round((day(now) - day(at)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  const date = new Date(at);
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

/** "820 KB", "3.4 MB". */
export function shelfSize(bytes: number): string {
  if (bytes < 1_000) return `${bytes} bytes`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1_000)} KB`;
  return `${Math.round(bytes / 100_000) / 10} MB`;
}

/** The small line under an item's name. */
export function shelfDetails(
  item: MemoryItem,
  now = Date.now(),
  size = true,
): string {
  const parts = [shelfDate(item.updatedAt, now)];
  if (item.file && (size || !item.file.here))
    parts.push(
      item.file.here ? shelfSize(item.file.size) : "file on another device",
    );
  return parts.join(" · ");
}

/**
 * <lab-shelf shelf="riffs">: the items a tool keeps on one lab.memory shelf, newest first, with
 * Open, Rename and Delete. Fires "open" with { item } when one is chosen; the tool loads it with
 * lab.memory(shelf).get(item). Updates itself when the tool adds, changes or removes items.
 *
 * One press does it (rule 9 of the interaction standard): Delete deletes at once and fires "delete";
 * for SHELF_UNDO_MS an Undo line puts it back (its name, data and file, as a new item). Only an item
 * whose file is on another device, which Undo couldn't bring back, asks first (rule 5).
 */
/** How long Undo stays in a deleted item's place. */
export const SHELF_UNDO_MS = 8_000;
/** After a delete the next item moves up under the finger: a second press this soon isn't meant for it. */
const DOUBLE_PRESS_MS = 400;

export function shelf(deps: { memory: Memory }) {
  // ---------- <lab-shelf shelf="riffs" empty="…" current="mem-…" no-rename no-delete no-size> ----------
  class ShelfElement extends LabElement {
    static observedAttributes = ["shelf", "current"];
    #items: MemoryItem[] = [];
    #loaded = false;
    #editing: string | null = null;
    /** The item deleted last, kept for Undo until its timer runs out. */
    #undo: {
      item: MemoryItem;
      data: unknown;
      file: File | null;
      wasCurrent: boolean;
      timer: ReturnType<typeof setTimeout>;
    } | null = null;
    /** An item whose file is on another device: asked about before it goes (it can't come back). */
    #asking: string | null = null;
    #error = "";
    /** A delete is running, or has only just redrawn the list. */
    #deleting = false;
    #stop: (() => void) | null = null;

    get shelfName() {
      return this.getAttribute("shelf") || "items";
    }
    /** The items shown, newest first. */
    get items() {
      return this.#items.map((item) => ({ ...item }));
    }
    /** The highlighted item's id (the one open in the tool), or "". */
    get current() {
      return this.getAttribute("current") ?? "";
    }
    set current(id: string) {
      if (id) this.setAttribute("current", id);
      else this.removeAttribute("current");
    }

    protected build() {
      this.addEventListener("click", (event) => this.#click(event));
      // Not a form submit: tool frames are sandboxed without forms.
      this.addEventListener("keydown", (event) => {
        // Enter and Escape for a word being composed (Japanese, Chinese…) don't end the name.
        if (composing(event)) return;
        if (
          event.key === "Enter" &&
          (event.target as HTMLElement).matches("input[name=name]")
        ) {
          event.preventDefault();
          void this.#rename();
        }
        if (event.key === "Escape" && (this.#editing || this.#asking)) {
          event.preventDefault(); // used here: it doesn't leave full page too
          const id = (this.#editing ?? this.#asking)!;
          this.#editing = this.#asking = null;
          this.#render();
          this.#focus(id);
        }
      });
      this.#render();
    }

    protected subscribe() {
      this.#listen();
      void this.refresh();
    }

    attributeChangedCallback(
      name: string,
      before: string | null,
      after: string | null,
    ) {
      if (!this.built || before === after) return;
      if (name === "shelf") {
        this.#listen();
        void this.refresh();
      } else this.#render();
    }

    disconnectedCallback() {
      super.disconnectedCallback();
      if (this.#undo) clearTimeout(this.#undo.timer);
      this.#undo = null;
      this.#stop?.();
      this.#stop = null;
    }

    /** Read the shelf again. */
    async refresh() {
      try {
        this.#show(await deps.memory(this.shelfName).list());
      } catch (error) {
        this.#error =
          error instanceof Error
            ? error.message
            : "Couldn't read what was kept.";
        this.#loaded = true;
        this.#render();
      }
    }

    #listen() {
      this.#stop?.();
      this.#stop = deps
        .memory(this.shelfName)
        .onChange((items) => this.#show(items));
    }

    #show(items: MemoryItem[]) {
      this.#items = items;
      this.#loaded = true;
      this.#error = "";
      if (this.#editing && !this.#item(this.#editing)) this.#editing = null;
      if (this.#asking && !this.#item(this.#asking)) this.#asking = null;
      this.#render();
      emit(this, "change", { items: this.items });
    }

    #item(id: string | undefined) {
      return this.#items.find((item) => item.id === id);
    }

    async #click(event: Event) {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
        "button[data-act]",
      );
      if (!button || !this.contains(button)) return;
      const id = button.closest<HTMLElement>("[data-id]")?.dataset.id;
      const item = this.#item(id);
      const act = button.dataset.act;
      if (act === "undo") {
        void this.#putBack();
        return;
      }
      if (!item) return;
      if (act === "open") {
        this.current = item.id;
        emit(this, "open", { item: { ...item } });
        return;
      }
      if (act === "rename") {
        this.#editing = item.id;
        this.#asking = null;
        this.#render();
        this.querySelector<HTMLInputElement>("input")?.select();
        return;
      }
      if (act === "save") {
        void this.#rename();
        return;
      }
      if (act === "cancel") {
        this.#editing = this.#asking = null;
        this.#render();
        this.#focus(item.id);
        return;
      }
      if (act === "delete" && this.#deleting) return;
      if (act === "delete" && item.file && !item.file.here) {
        this.#asking = item.id;
        this.#editing = null;
        this.#render();
        this.querySelector<HTMLButtonElement>(
          '[data-act="delete-for-good"]',
        )?.focus();
        return;
      }
      if (act === "delete" || act === "delete-for-good") {
        this.#asking = this.#editing = null;
        await this.#delete(item);
      }
    }

    /** Undo goes after a while, but not from under the keyboard, nor while a new name is being typed. */
    #undoEnds(): ReturnType<typeof setTimeout> {
      return setTimeout(() => {
        const undo = this.#undo;
        if (!undo) return;
        const button = this.querySelector('[data-act="undo"]');
        if (
          this.isConnected &&
          (this.#editing ||
            (button?.matches(":focus-visible") && document.hasFocus()))
        ) {
          undo.timer = this.#undoEnds();
          return;
        }
        this.#undo = null;
        this.#render();
      }, SHELF_UNDO_MS);
    }

    /** Delete at once, keeping what Undo needs to put it back. */
    async #delete(item: MemoryItem) {
      const shelf = deps.memory(this.shelfName);
      this.#deleting = true;
      try {
        const kept = item.file?.here
          ? await Promise.all([shelf.get(item.id), shelf.file(item.id)])
          : ([await shelf.get(item.id), null] as const);
        if (!kept[0]) {
          // Already gone (deleted in another tab): nothing to keep for Undo.
          await this.refresh();
          return;
        }
        await shelf.remove(item.id);
        const wasCurrent = this.current === item.id;
        if (wasCurrent) this.current = "";
        if (this.#undo) clearTimeout(this.#undo.timer);
        this.#undo = {
          item,
          data: kept[0].data,
          file: kept[1],
          wasCurrent,
          timer: this.#undoEnds(),
        };
        emit(this, "delete", { item: { ...item } });
        this.#render();
        this.querySelector<HTMLButtonElement>('[data-act="undo"]')?.focus();
      } catch (error) {
        this.#error =
          error instanceof Error ? error.message : "Couldn't delete it.";
        this.#render();
      } finally {
        setTimeout(() => {
          this.#deleting = false;
        }, DOUBLE_PRESS_MS);
      }
    }

    /** Undo: the deleted item back on the shelf, as a new item with its name, data and file. */
    async #putBack() {
      const undo = this.#undo;
      if (!undo) return;
      clearTimeout(undo.timer);
      this.#undo = null;
      // The item is back in its place: the next Delete is meant.
      this.#deleting = false;
      let back = false;
      try {
        const added = await deps.memory(this.shelfName).add({
          name: undo.item.name,
          ...(undo.data === undefined ? {} : { data: undo.data }),
          ...(undo.file ? { file: undo.file } : {}),
        });
        back = true;
        if (undo.wasCurrent) this.current = added.id;
        await this.refresh();
        this.#focus(added.id);
      } catch (error) {
        this.#error =
          error instanceof Error ? error.message : "Couldn't put it back.";
        // Still not on the shelf: Undo stays, to be pressed again.
        if (!back && !this.#undo)
          this.#undo = { ...undo, timer: this.#undoEnds() };
        this.#render();
      }
    }

    async #rename() {
      const id = this.#editing;
      const input = this.querySelector<HTMLInputElement>("input[name=name]");
      if (!id || !input) return;
      const name = input.value.trim();
      this.#editing = null;
      if (!name || name === this.#item(id)?.name) {
        this.#render();
        this.#focus(id);
        return;
      }
      try {
        await deps.memory(this.shelfName).update(id, { name });
      } catch (error) {
        this.#error =
          error instanceof Error ? error.message : "Couldn't rename it.";
        this.#render();
      }
      this.#focus(id);
    }

    #focus(id: string) {
      this.querySelector<HTMLButtonElement>(
        `[data-id="${CSS.escape(id)}"] [data-act="open"]`,
      )?.focus();
    }

    /** Draws it again, with the keyboard still on the button it was on. */
    #render() {
      if (!this.built) return;
      const focused = globalThis.document?.activeElement as
        | HTMLElement
        | null
        | undefined;
      const on = focused && this.contains(focused) ? focused : null;
      const act = on?.dataset.act;
      const rowOf = (el: Element | null) =>
        el?.closest<HTMLElement>("[data-id]")?.dataset.id;
      const id = rowOf(on);
      // A name being typed survives the list being drawn again.
      const typing = this.querySelector<HTMLInputElement>("input[name=name]");
      const typed = typing && {
        id: rowOf(typing),
        value: typing.value,
        focused: focused === typing,
        start: typing.selectionStart,
        end: typing.selectionEnd,
      };
      this.#draw();
      const input = this.querySelector<HTMLInputElement>("input[name=name]");
      if (input && typed && rowOf(input) === typed.id) {
        input.value = typed.value;
        if (typed.focused) {
          input.focus();
          input.setSelectionRange(typed.start, typed.end);
        }
      }
      if (!act) return;
      const row = id
        ? [...this.querySelectorAll<HTMLElement>("[data-id]")].find(
            (item) => item.dataset.id === id,
          )
        : this;
      row?.querySelector<HTMLElement>(`[data-act="${act}"]`)?.focus();
    }

    #draw() {
      const error = this.#error
        ? `<p class="lab-shelf-error" role="alert">${escapeHtml(this.#error)}</p>`
        : "";
      if (!this.#loaded) {
        this.innerHTML = error;
        return;
      }
      const deleted = this.#undo ? escapeHtml(this.#undo.item.name) : "";
      const undo = this.#undo
        ? `<p class="lab-shelf-undo" role="status"><span>Deleted “${deleted}”.</span> ` +
          `<button type="button" class="lab-shelf-small" data-act="undo" aria-label="Undo deleting ${deleted}">Undo</button></p>`
        : "";
      if (!this.#items.length) {
        this.innerHTML = `<p class="lab-muted lab-shelf-empty">${escapeHtml(this.getAttribute("empty") ?? "Nothing kept yet.")}</p>${undo}${error}`;
        return;
      }
      const rename = !this.hasAttribute("no-rename");
      const remove = !this.hasAttribute("no-delete");
      const size = !this.hasAttribute("no-size");
      const now = Date.now();
      const rows = this.#items
        .map((item) => {
          const name = escapeHtml(item.name);
          const current =
            item.id === this.current ? ' aria-current="true"' : "";
          if (item.id === this.#editing) {
            return (
              `<li class="lab-shelf-item editing" data-id="${item.id}"><span class="lab-shelf-rename">` +
              `<input type="text" name="name" maxlength="120" value="${name}" aria-label="New name for ${name}" required>` +
              `<button type="button" class="lab-shelf-small" data-act="save">Save</button><button type="button" class="lab-shelf-small" data-act="cancel">Cancel</button></span></li>`
            );
          }
          if (item.id === this.#asking) {
            return (
              `<li class="lab-shelf-item asking" data-id="${item.id}"><span class="lab-shelf-ask">“${name}”'s file is on another device, so it can't be brought back.</span>` +
              `<span class="lab-shelf-actions"><button type="button" class="lab-shelf-small lab-shelf-danger" data-act="delete-for-good">Delete for good</button>` +
              `<button type="button" class="lab-shelf-small" data-act="cancel">Keep</button></span></li>`
            );
          }
          return (
            `<li class="lab-shelf-item" data-id="${item.id}"${current}>` +
            `<button type="button" class="lab-shelf-open" data-act="open"><span class="lab-shelf-name">${name}</span>` +
            `<span class="lab-shelf-details lab-muted">${escapeHtml(shelfDetails(item, now, size))}</span></button>` +
            `<span class="lab-shelf-actions">` +
            (rename
              ? `<button type="button" class="lab-shelf-small" data-act="rename" aria-label="Rename ${name}">Rename</button>`
              : "") +
            (remove
              ? `<button type="button" class="lab-shelf-small" data-act="delete" aria-label="Delete ${name}">Delete</button>`
              : "") +
            `</span></li>`
          );
        })
        .join("");
      this.innerHTML = `<ul class="lab-shelf-list">${rows}</ul>${undo}${error}`;
    }
  }
  return ShelfElement;
}
