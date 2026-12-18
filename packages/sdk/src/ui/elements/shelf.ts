import type { Memory, MemoryItem } from "../../memory";
import { LabElement, emit, escapeHtml } from "./shared";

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
export function shelfDetails(item: MemoryItem, now = Date.now()): string {
  const parts = [shelfDate(item.updatedAt, now)];
  if (item.file)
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
 * One press does it (rule 9 of the interaction standard): Delete deletes at once, with Undo in the
 * item's place for SHELF_UNDO_MS. The item is removed from the shelf when that time is up (or the shelf
 * leaves the page), and "delete" fires then.
 */
/** How long Undo stays in a deleted item's place. */
export const SHELF_UNDO_MS = 8_000;

export function shelf(deps: { memory: Memory }) {
  // ---------- <lab-shelf shelf="riffs" empty="…" current="mem-…" no-rename no-delete> ----------
  class ShelfElement extends LabElement {
    static observedAttributes = ["shelf", "current"];
    #items: MemoryItem[] = [];
    #loaded = false;
    #editing: string | null = null;
    /** Deleted, with Undo showing: the id and its timer. */
    #deleted = new Map<string, ReturnType<typeof setTimeout>>();
    #error = "";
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
        if (
          event.key === "Enter" &&
          (event.target as HTMLElement).matches("input[name=name]")
        ) {
          event.preventDefault();
          void this.#rename();
        }
        if (event.key === "Escape" && this.#editing) {
          const id = this.#editing;
          this.#editing = null;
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
      // Leaving the page ends Undo: what was deleted goes now.
      for (const id of [...this.#deleted.keys()]) void this.#remove(id);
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
      for (const [id, timer] of this.#deleted)
        if (!this.#item(id)) {
          clearTimeout(timer);
          this.#deleted.delete(id);
        }
      // A name being typed survives the list being read again.
      const typing = this.querySelector<HTMLInputElement>("input[name=name]");
      const typed = typing
        ? {
            value: typing.value,
            focused: document.activeElement === typing,
            start: typing.selectionStart,
            end: typing.selectionEnd,
          }
        : null;
      this.#render();
      const input = this.querySelector<HTMLInputElement>("input[name=name]");
      if (input && typed) {
        input.value = typed.value;
        if (typed.focused) {
          input.focus();
          input.setSelectionRange(typed.start, typed.end);
        }
      }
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
      if (!item) return;
      if (act === "open") {
        this.current = item.id;
        emit(this, "open", { item: { ...item } });
        return;
      }
      if (act === "rename") {
        this.#editing = item.id;
        this.#render();
        this.querySelector<HTMLInputElement>("input")?.select();
        return;
      }
      if (act === "save") {
        void this.#rename();
        return;
      }
      if (act === "cancel") {
        this.#editing = null;
        this.#render();
        this.#focus(item.id);
        return;
      }
      if (act === "delete") {
        this.#editing = null;
        this.#deleted.set(
          item.id,
          setTimeout(() => void this.#remove(item.id), SHELF_UNDO_MS),
        );
        this.#render();
        this.querySelector<HTMLButtonElement>(
          `[data-id="${CSS.escape(item.id)}"] [data-act="undo"]`,
        )?.focus();
        return;
      }
      if (act === "undo") {
        clearTimeout(this.#deleted.get(item.id));
        this.#deleted.delete(item.id);
        this.#render();
        this.#focus(item.id);
      }
    }

    /** Undo's time is up: remove the item from the shelf. */
    async #remove(id: string) {
      clearTimeout(this.#deleted.get(id));
      if (!this.#deleted.delete(id)) return;
      const item = this.#item(id);
      if (!item) return;
      try {
        await deps.memory(this.shelfName).remove(item.id);
        if (this.current === item.id) this.current = "";
        emit(this, "delete", { item: { ...item } });
      } catch (error) {
        this.#error =
          error instanceof Error ? error.message : "Couldn't delete it.";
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

    #render() {
      if (!this.built) return;
      const error = this.#error
        ? `<p class="lab-shelf-error" role="alert">${escapeHtml(this.#error)}</p>`
        : "";
      if (!this.#loaded) {
        this.innerHTML = error;
        return;
      }
      if (!this.#items.length) {
        this.innerHTML = `<p class="lab-muted lab-shelf-empty">${escapeHtml(this.getAttribute("empty") ?? "Nothing kept yet.")}</p>${error}`;
        return;
      }
      const rename = !this.hasAttribute("no-rename");
      const remove = !this.hasAttribute("no-delete");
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
          if (this.#deleted.has(item.id)) {
            return (
              `<li class="lab-shelf-item deleted" data-id="${item.id}"><span class="lab-shelf-ask" role="status">Deleted “${name}”.</span>` +
              `<span class="lab-shelf-actions"><button type="button" class="lab-shelf-small" data-act="undo" aria-label="Undo deleting ${name}">Undo</button></span></li>`
            );
          }
          return (
            `<li class="lab-shelf-item" data-id="${item.id}"${current}>` +
            `<button type="button" class="lab-shelf-open" data-act="open"><span class="lab-shelf-name">${name}</span>` +
            `<span class="lab-shelf-details lab-muted">${escapeHtml(shelfDetails(item, now))}</span></button>` +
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
      this.innerHTML = `<ul class="lab-shelf-list">${rows}</ul>${error}`;
    }
  }
  return ShelfElement;
}
