import { Note } from "tonal";
import type { Clef } from "../../notation";
import { announce } from "../announce";
import {
  LENGTHS, describeSignature, describeToken, formatStaffValue, lengthName, letterNear, moveByStep, parseSignatureValue, parseStaffValue, pitchAtStep, readSignature,
  signatureAbc, speakPitch, staffInputAbc, staffStep, topLine, withAccidental,
  type SignatureAccidental, type StaffToken,
} from "../staff-input-model";
import { LabElement, numberAttr, type Deps } from "./shared";

/** Number keys for lengths, as in MuseScore: 6 whole, 5 half, 4 quarter, 3 eighth, 2 sixteenth. */
const LENGTH_KEYS: Record<string, number> = { "6": 4, "5": 2, "4": 1, "3": 0.5, "2": 0.25 };
const LENGTH_LABELS: Record<string, string> = { whole: "Whole", half: "Half", quarter: "Quarter", eighth: "8th", sixteenth: "16th" };
let count = 0;

/** The <lab-staff-input> element, given the SDK services it uses. */
export function staffInput({ notation }: Pick<Deps, "notation">) {
  // ---------- <lab-staff-input value="E4 G4:2" clef="treble" key="G" meter="4/4" rhythm> ----------
  // ---------- <lab-staff-input key-signature value="F# C#" clef="bass"> ----------
  class StaffInput extends LabElement {
    static observedAttributes = ["value", "clef", "key", "meter", "rhythm", "scale", "key-signature"];
    #tokens: StaffToken[] = [];
    /** In key-signature mode: the signs written, in order. */
    #signature: SignatureAccidental[] = [];
    /** In key-signature mode: what a tap or a letter adds. */
    #sign: "#" | "b" = "#";
    /** The selected token; -1 is the start of the staff. New notes go after it. */
    #selected = -1;
    #beats = 1;
    #dotted = false;
    #chord = false;
    /** True when the musician picked the selected note (arrows or a tap), not just wrote it: a length then changes it. */
    #picked = false;
    #renderId = 0;
    #lastWidth = 0;

    protected build() {
      const id = `lab-staff-input-${++count}`;
      this.innerHTML = `
        <div class="lab-staff-input-tools" role="toolbar" aria-label="Note entry">
          ${LENGTHS.map(({ beats, name }) => `<button type="button" data-beats="${beats}" aria-pressed="false" title="${name} (key ${Object.keys(LENGTH_KEYS).find((k) => LENGTH_KEYS[k] === beats)})">${LENGTH_LABELS[name]}</button>`).join("")}
          <button type="button" data-action="dot" aria-pressed="false" title="Dotted (key .)" aria-label="Dotted">Dot</button>
          <button type="button" data-action="rest" title="Rest (key 0)">Rest</button>
          <button type="button" data-action="#" class="lab-staff-input-pitched" title="Sharp (key #)" aria-label="Sharp">♯</button>
          <button type="button" data-action="b" class="lab-staff-input-pitched" title="Flat (key -)" aria-label="Flat">♭</button>
          <button type="button" data-action="n" class="lab-staff-input-pitched" title="Natural (key =)" aria-label="Natural">♮</button>
          <button type="button" data-action="chord" class="lab-staff-input-pitched" aria-pressed="false" title="Add notes to the selected one (or hold Shift)">Chord</button>
          <button type="button" data-action="bar" title="Bar line (key |)" aria-label="Bar line">|</button>
          <button type="button" data-action="sign#" class="lab-staff-input-signature" aria-pressed="true" title="Add sharps (key #)">♯ Sharps</button>
          <button type="button" data-action="signb" class="lab-staff-input-signature" aria-pressed="false" title="Add flats (key -)">♭ Flats</button>
          <button type="button" data-action="delete" title="Delete (Backspace)">Delete</button>
        </div>
        <div class="lab-staff-input-staff" tabindex="0" role="application" aria-roledescription="staff" aria-label="Staff" aria-describedby="${id}-help"></div>
        <p class="lab-staff-input-help" id="${id}-help"></p>`;
      this.#read(this.getAttribute("value"));

      const staff = this.#staff();
      staff.addEventListener("keydown", (event) => this.#keydown(event));
      staff.addEventListener("pointerdown", (event) => {
        if (event.button !== 0 || !staff.querySelector("svg")) return;
        event.preventDefault();
        staff.focus();
        this.#tap(event.clientX, event.clientY, event.shiftKey);
      });
      this.querySelector(".lab-staff-input-tools")!.addEventListener("click", (event) => {
        const button = (event.target as Element).closest("button");
        if (!button) return;
        if (button.dataset.beats) this.#setLength(Number(button.dataset.beats), this.#dotted);
        else this.#action(button.dataset.action ?? "");
      });
      const observer = new ResizeObserver(() => {
        if (staff.clientWidth > 0 && Math.abs(staff.clientWidth - this.#lastWidth) > 24) void this.#render();
      });
      observer.observe(staff);
      this.cleanups.push(() => observer.disconnect());
    }

    attributeChangedCallback(name: string) {
      if (!this.built) return;
      if (name === "value" || name === "key-signature") this.#read(this.getAttribute("value"));
      void this.#render();
    }

    #read(text: string | null) {
      this.#tokens = this.#keyMode ? [] : parseStaffValue(text);
      this.#signature = this.#keyMode ? parseSignatureValue(text) : [];
      if (this.#signature.length) this.#sign = this.#signature.at(-1)![1] as "#" | "b";
      this.#selected = this.#tokens.length - 1;
      this.#picked = false;
    }

    /**
     * What's written, as text <lab-staff notes> and <lab-score notes> take: "E4 F#4:2 z | C4+E4".
     * In key-signature mode, the signs in the order written: "F# C# G#".
     */
    get value() {
      return this.#keyMode ? this.#signature.join(" ") : formatStaffValue(this.#tokens);
    }
    set value(text: string) {
      this.#read(text);
      if (this.built) void this.#render();
    }
    /**
     * In key-signature mode, what was written: { accidentals, sharps, flats, inOrder, key, minor }.
     * key ("A") and minor ("F#m") are null unless the signs are one kind, in the usual order.
     */
    get signature() {
      return readSignature(this.#signature);
    }
    /** Notes and rests in order (bar lines left out): { pitches, midi, beats, rest }. */
    get notes() {
      return this.#tokens
        .filter((token) => token.kind !== "bar")
        .map((token) => {
          const pitches = token.kind === "note" ? (this.#rhythm ? [] : [...token.pitches]) : [];
          return { pitches, midi: pitches.map((p) => Note.midi(p)!), beats: token.beats, rest: token.kind === "rest" };
        });
    }
    clear() {
      this.#tokens = [];
      this.#signature = [];
      this.#selected = -1;
      void this.#render();
      this.#changed();
    }

    get #rhythm() {
      return this.hasAttribute("rhythm") && !this.#keyMode;
    }
    get #keyMode() {
      return this.hasAttribute("key-signature");
    }
    get #clef() {
      return (this.getAttribute("clef") ?? "treble") as Clef;
    }
    get #key() {
      return this.#rhythm || this.#keyMode ? "C" : this.getAttribute("key") ?? "C";
    }
    #staff() {
      return this.querySelector<HTMLElement>(".lab-staff-input-staff")!;
    }
    #length() {
      return this.#dotted ? this.#beats * 1.5 : this.#beats;
    }
    #current() {
      return this.#tokens[this.#selected];
    }

    // ---------- editing ----------
    #insert(token: StaffToken) {
      this.#tokens.splice(this.#selected + 1, 0, token);
      this.#selected++;
      this.#picked = false;
      this.#edited(`Added ${describeToken(token, this.#rhythm)}`);
    }
    /** A note by pitch: a new one, or one more in the selected chord. */
    #addPitch(pitch: string, toChord: boolean) {
      const current = this.#current();
      if (this.#rhythm) return this.#insert({ kind: "note", pitches: ["B4"], beats: this.#length() });
      if (toChord && current?.kind === "note") {
        if (!current.pitches.some((p) => Note.midi(p) === Note.midi(pitch))) current.pitches.push(pitch);
        return this.#edited(`Added ${speakPitch(pitch)}: ${describeToken(current)}`);
      }
      this.#insert({ kind: "note", pitches: [pitch], beats: this.#length() });
    }
    /** Change the note being edited: the selected note, or the last note added to its chord. */
    #editPitch(change: (pitch: string) => string) {
      const current = this.#current();
      if (current?.kind !== "note" || this.#rhythm) return;
      current.pitches[current.pitches.length - 1] = change(current.pitches.at(-1)!);
      this.#edited(describeToken(current));
    }
    #remove() {
      const current = this.#current();
      if (!current) return;
      // Like Backspace in text: the one before is selected next (or the start of the staff).
      this.#tokens.splice(this.#selected, 1);
      this.#selected--;
      this.#picked = false;
      this.#edited(`Deleted ${describeToken(current, this.#rhythm)}`);
    }
    /** The length of the notes that follow; and of the selected one, if the musician picked it. */
    #setLength(beats: number, dotted: boolean) {
      this.#beats = beats;
      this.#dotted = dotted;
      const current = this.#current();
      if (this.#picked && current && current.kind !== "bar") {
        current.beats = this.#length();
        this.#edited(describeToken(current, this.#rhythm));
      } else {
        this.#paint();
        announce(`${lengthName(this.#length())} notes`);
      }
    }
    #select(index: number) {
      this.#selected = Math.max(-1, Math.min(this.#tokens.length - 1, index));
      this.#picked = true;
      this.#paint();
      announce(describeToken(this.#current(), this.#rhythm));
    }
    /** Key-signature mode: a sign on a letter, after the others (or changing the one already there). */
    #addSign(letter: string) {
      const sign = `${letter.toUpperCase()}${this.#sign}` as SignatureAccidental;
      const at = this.#signature.findIndex((a) => a[0] === sign[0]);
      if (at >= 0) {
        if (this.#signature[at] === sign) return announce(`${describeSignature([sign])} is already there: ${describeSignature(this.#signature)}`);
        this.#signature[at] = sign;
        return this.#edited(`Changed to ${describeSignature([sign])}: ${describeSignature(this.#signature)}`);
      }
      this.#signature.push(sign);
      this.#edited(`Added ${describeSignature([sign])}: ${describeSignature(this.#signature)}`);
    }
    #setSign(sign: "#" | "b") {
      this.#sign = sign;
      this.#paint();
      announce(sign === "#" ? "Adding sharps" : "Adding flats");
    }
    #action(action: string) {
      if (this.#keyMode) {
        switch (action) {
          case "sign#": return this.#setSign("#");
          case "signb": return this.#setSign("b");
          case "delete": {
            const removed = this.#signature.pop();
            if (removed) this.#edited(`Deleted ${describeSignature([removed])}: ${describeSignature(this.#signature)}`);
            return;
          }
        }
        return;
      }
      switch (action) {
        case "dot": return this.#setLength(this.#beats, !this.#dotted);
        case "rest": return this.#insert({ kind: "rest", beats: this.#length() });
        case "bar": return this.#insert({ kind: "bar" });
        case "delete": return this.#remove();
        case "chord":
          this.#chord = !this.#chord;
          this.#paint();
          return announce(this.#chord ? "Chord: new notes join the selected one" : "Chord off");
        case "#": case "b": case "n": return this.#editPitch((pitch) => withAccidental(pitch, action));
      }
    }
    /** The pitch a typed letter should land near: the note being edited, or the one before. */
    #nearPitch() {
      for (let i = this.#selected; i >= 0; i--) {
        const token = this.#tokens[i];
        if (token?.kind === "note") return token.pitches.at(-1)!;
      }
      return null;
    }
    #edited(message: string) {
      void this.#render();
      announce(message);
      this.#changed();
    }
    #changed() {
      const detail = this.#keyMode ? { value: this.value, signature: this.signature } : { value: this.value, notes: this.notes };
      this.dispatchEvent(new CustomEvent("change", { detail }));
    }

    // ---------- keyboard ----------
    #keydown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key;
      const handled = () => event.preventDefault();
      if (this.#keyMode) {
        if (/^[a-g]$/i.test(key)) { handled(); return this.#addSign(key); }
        if (key === "#") { handled(); return this.#setSign("#"); }
        if (key === "-") { handled(); return this.#setSign("b"); }
        if (key === "Backspace" || key === "Delete") { handled(); return this.#action("delete"); }
        return;
      }
      if (/^[a-g]$/i.test(key) && !this.#rhythm) {
        handled();
        return this.#addPitch(letterNear(key, this.#nearPitch(), this.#clef, this.#key), event.shiftKey || this.#chord);
      }
      if (this.#rhythm && (key === " " || key === "Enter" || /^[a-gnx]$/i.test(key))) {
        handled();
        return this.#addPitch("B4", false);
      }
      if (key in LENGTH_KEYS) {
        handled();
        return this.#setLength(LENGTH_KEYS[key]!, this.#dotted);
      }
      switch (key) {
        case "ArrowUp": case "ArrowDown":
          handled();
          return this.#editPitch((pitch) => moveByStep(pitch, (key === "ArrowUp" ? 1 : -1) * (event.shiftKey ? 7 : 1), this.#key));
        case "ArrowLeft": handled(); return this.#select(this.#selected - 1);
        case "ArrowRight": handled(); return this.#select(this.#selected + 1);
        case "Home": handled(); return this.#select(-1);
        case "End": handled(); return this.#select(this.#tokens.length - 1);
        case ".": handled(); return this.#action("dot");
        case "0": case "r": case "R": handled(); return this.#action("rest");
        case "|": handled(); return this.#action("bar");
        case "#": handled(); return this.#action("#");
        case "-": handled(); return this.#action("b");
        case "=": handled(); return this.#action("n");
        case "Backspace": case "Delete": handled(); return this.#remove();
      }
    }

    // ---------- tapping the staff ----------
    /** Each token's drawing, left to right; null if the drawing doesn't match the tokens. */
    #drawn(): Element[] | null {
      const svg = this.#staff().querySelector("svg");
      if (!svg || !this.#tokens.length) return this.#tokens.length ? null : [];
      const drawn = [...svg.querySelectorAll(".abcjs-note, .abcjs-rest, .abcjs-bar")]
        .map((element) => ({ element, left: element.getBoundingClientRect().left }))
        .sort((a, b) => a.left - b.left)
        .map(({ element }) => element);
      return drawn.length === this.#tokens.length ? drawn : null;
    }
    /** Where the staff lines are on screen: the top line and the distance of one letter step. */
    #lines() {
      // abcjs draws each staff line as a path inside the .abcjs-staff group.
      const ys = [...this.#staff().querySelectorAll("svg .abcjs-staff > path")]
        .map((line) => line.getBoundingClientRect())
        .filter((box) => box.height < 4 && box.width > 20)
        .map((box) => Math.round(box.top + box.height / 2));
      const unique = [...new Set(ys)].sort((a, b) => a - b);
      if (unique.length < 2) return unique.length ? { top: unique[0]!, step: 0 } : null;
      return { top: unique[0]!, step: (unique.at(-1)! - unique[0]!) / ((unique.length - 1) * 2) };
    }
    #tap(x: number, y: number, shift: boolean) {
      const lines = this.#lines();
      if (!lines) return;
      const below = lines.step ? Math.max(-6, Math.min(14, Math.round((y - lines.top) / lines.step))) : 4;
      if (this.#keyMode) return this.#addSign(pitchAtStep(staffStep(topLine(this.#clef)) - below, "C")[0]!);
      const pitch = this.#rhythm ? "B4" : pitchAtStep(staffStep(topLine(this.#clef)) - below, this.#key);
      const drawn = this.#drawn();
      if (!drawn) {
        this.#selected = this.#tokens.length - 1;
        return this.#addPitch(pitch, false);
      }
      // On a note: tapping its head selects it; above or below it changes it (or adds to the chord).
      const hit = drawn.findIndex((element) => {
        const box = element.getBoundingClientRect();
        return x >= box.left - 4 && x <= box.right + 4;
      });
      const token = this.#tokens[hit];
      if (token && token.kind !== "bar") {
        const box = drawn[hit]!.getBoundingClientRect();
        this.#selected = hit;
        if (y >= box.top && y <= box.bottom && (token.kind === "rest" || !(shift || this.#chord))) return this.#select(hit);
        if (this.#rhythm) return this.#select(hit);
        if (token.kind === "note" && (shift || this.#chord)) return this.#addPitch(pitch, true);
        this.#tokens[hit] = { kind: "note", pitches: [pitch], beats: token.beats };
        return this.#edited(describeToken(this.#tokens[hit]));
      }
      // Between notes: a new note there.
      this.#selected = drawn.filter((element) => {
        const box = element.getBoundingClientRect();
        return box.left + box.width / 2 < x;
      }).length - 1;
      this.#addPitch(pitch, false);
    }

    // ---------- drawing ----------
    #paint() {
      for (const button of this.querySelectorAll<HTMLButtonElement>("[data-beats]")) button.setAttribute("aria-pressed", String(Number(button.dataset.beats) === this.#beats));
      this.querySelector('[data-action="dot"]')!.setAttribute("aria-pressed", String(this.#dotted));
      this.querySelector('[data-action="chord"]')!.setAttribute("aria-pressed", String(this.#chord));
      this.querySelector('[data-action="sign#"]')!.setAttribute("aria-pressed", String(this.#sign === "#"));
      this.querySelector('[data-action="signb"]')!.setAttribute("aria-pressed", String(this.#sign === "b"));
      if (this.#keyMode) {
        this.#staff().setAttribute("aria-label", `Key signature: ${describeSignature(this.#signature)}`);
        return;
      }
      const drawn = this.#drawn() ?? [];
      drawn.forEach((element, i) => element.classList.toggle("lab-staff-input-selected", i === this.#selected));
      this.#staff().setAttribute("aria-label", `Staff, ${this.notes.length} ${this.notes.length === 1 ? "note" : "notes"}. At: ${describeToken(this.#current(), this.#rhythm)}`);
    }
    async #render() {
      const id = ++this.#renderId;
      const staff = this.#staff();
      this.querySelector(".lab-staff-input-help")!.textContent = this.#keyMode
        ? "Tap a line or space to put a sharp or flat there, in the order you would write them. Letters A to G add one; # adds sharps, - flats; Backspace deletes the last."
        : this.#rhythm
        ? "Tap the line or press Space to add a note. Left and right arrows select; 2 to 6 set the length, . dots it; 0 adds a rest, | a bar line; Backspace deletes."
        : "Tap the staff to add a note. Letters A to G add one; up and down arrows move it (Shift: an octave); left and right select; 2 to 6 set the length, . dots it; # - = sharp, flat, natural; Shift and a letter adds to the chord; 0 rest; | bar line; Backspace deletes.";
      const scale = numberAttr(this, "scale", 1.4);
      const abc = this.#keyMode ? signatureAbc(this.#signature, this.#clef) : staffInputAbc(this.#tokens, { clef: this.#clef, key: this.#key, meter: this.getAttribute("meter") ?? undefined, rhythm: this.#rhythm });
      const target = document.createElement("div");
      staff.append(target);
      const width = staff.clientWidth || 300;
      this.#lastWidth = width;
      try {
        // Room past the last note to tap the next one in.
        await notation.render(target, abc, { scale, staffwidth: Math.max(80, Math.round(width / scale) - 20), paddingright: 40 });
      } catch (error) {
        target.remove();
        throw error;
      }
      if (id !== this.#renderId) {
        target.remove();
        return;
      }
      for (const child of [...staff.children]) if (child !== target) child.remove();
      this.#paint();
    }
  }
  return StaffInput;
}
