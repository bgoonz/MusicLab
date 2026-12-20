import { beamed, note, play, rays, staff } from "./parts";
import { HILL, laptop, metronome, scene } from "./scenes";

/** One drawing for each page that loads on its own, apart from scenes.ts so the first page stays light. */

const GROUND = '<path class="l" d="M22 182h276"/>';

export const filesScene = scene(
  `${HILL}<path class="g" d="M72 66c0-7 4-11 11-11h42l15 15h92c8 0 12 4 12 12v88H72z"/><g transform="rotate(-5 160 90)"><rect class="p" x="98" y="36" width="112" height="100" rx="6"/>${staff(110, 56, 88, "s", 6)}${note(130, 76, "i")}${note(158, 68, "y")}${note(184, 74, "i")}</g><path class="p" d="M62 104h196l-14 70c-1 5-4 8-9 8H85c-5 0-8-3-9-8z"/><path class="t" d="M140 144h40"/>${rays(272, 52, 40, 1.3)}`,
);
export const toolsScene = scene(
  `${HILL}<g transform="translate(96 66) scale(1.5)"><rect class="p" x="-23" y="-21" width="46" height="42" rx="8"/>${play(-1, 0, 8, "i")}</g><g transform="translate(176 66) scale(1.5)"><rect class="g" x="-23" y="-21" width="46" height="42" rx="8"/>${beamed(-10, 9, "i", "l", 0.8)}</g><g transform="translate(96 140) scale(1.5)"><rect class="k" x="-23" y="-21" width="46" height="42" rx="8"/><path class="t" style="stroke-width:3" d="M-13 2h6l5-11 7 20 5-9h5"/></g><g transform="translate(176 140) scale(1.5)"><rect class="p" x="-23" y="-21" width="46" height="42" rx="8"/><path class="l" d="M-10-9V9M0-9V9M10-9V9"/><circle class="y" cx="-10" cy="3" r="4"/><circle class="y" cy="-4" r="4"/><circle class="y" cx="10" cy="4" r="4"/></g><circle class="p" cx="258" cy="104" r="23"/><path class="t" d="M247 104h22M258 93v22"/>${rays(288, 66, 40, 1.1)}`,
);
export const calendarScene = scene(
  `${HILL}<rect class="p" x="86" y="40" width="148" height="140" rx="14"/><path class="g" d="M100 40h120c9 0 14 5 14 14v22H86V54c0-9 5-14 14-14z"/><path class="l" style="stroke-width:5" d="M122 28v24M198 28v24"/><path class="s" style="stroke-width:7" d="M112 98h1M144 98h1M176 98h1M208 98h1M112 126h1M208 126h1M112 154h1M144 154h1"/><circle class="y" cx="160" cy="126" r="17"/><path class="l" d="M152 126l6 6 11-12"/>${note(204, 160, "i", "l", 0.9)}${rays(264, 56, 40, 1.3)}`,
);
export const audioScene = scene(
  `${HILL}<rect class="p" x="52" y="64" width="216" height="92" rx="14"/><path class="l" style="stroke-width:6" d="M74 106v8M88 96v28M102 86v48M208 92v36M222 100v20M236 88v44M250 104v12"/><rect class="g" x="114" y="64" width="82" height="92"/><path class="d" d="M124 100h6v20h-6zM138 88h6v44h-6zM152 80h6v60h-6zM166 92h6v36h-6zM180 100h6v20h-6z"/><path class="l" d="M114 54v112M196 54v112"/><circle class="k" cx="114" cy="50" r="7"/><circle class="k" cx="196" cy="50" r="7"/>${rays(282, 46, 40, 1.2)}`,
);
export const accuracyScene = scene(
  `${HILL}${GROUND}<path class="p" d="M70 182v-12a90 90 0 0 1 180 0v12z"/><path class="t" style="stroke-width:12" d="M142 106a68 68 0 0 1 36 0"/><path class="s" style="stroke-width:5" d="M94 160l11 2M100 136l10 5M114 117l8 8M226 160l-11 2M220 136l-10 5M206 117l-8 8"/><path class="l" style="stroke-width:5" d="M160 168l7-54"/><circle class="k" cx="160" cy="168" r="10"/>${rays(264, 78, 46, 1.3)}`,
);
export const feedbackScene = scene(
  `${HILL}<path class="p" d="M62 46h122c10 0 16 6 16 16v50c0 10-6 16-16 16h-74l-28 24v-24H62c-10 0-16-6-16-16V62c0-10 6-16 16-16z"/><path class="s" style="stroke-width:5" d="M70 74h96M70 96h62"/><path class="g" d="M168 88h86c10 0 16 6 16 16v42c0 10-6 16-16 16h-6v22l-26-22h-54c-10 0-16-6-16-16v-42c0-10 6-16 16-16z"/>${beamed(196, 140, "d", "l", 1.3)}${rays(252, 54, 34, 1.3)}`,
);
export const liveScene = scene(
  `${HILL}${laptop(142, 98, 1.4, `<circle class="g" cx="-28" cy="-14" r="11"/><path class="g" d="M-48 24c0-26 40-26 40 0z"/><path class="s" d="M0-36v68"/><circle class="p" cx="30" cy="-14" r="11"/><path class="p" d="M10 24c0-26 40-26 40 0z"/>`)}<circle class="k" cx="262" cy="64" r="24"/><path class="w" d="M249 55h16v18h-16zM267 62l9-6v16l-9-6z"/>`,
);
export const peopleScene = scene(
  `${HILL}${GROUND}<circle class="p" cx="92" cy="92" r="23"/><path class="p" d="M50 182c0-76 84-76 84 0z"/><circle class="p" cx="228" cy="92" r="23"/><path class="p" d="M186 182c0-76 84-76 84 0z"/><circle class="g" cx="160" cy="70" r="27"/><path class="g" d="M108 182c0-98 104-98 104 0z"/>${beamed(148, 152, "d", "l", 1.2)}${rays(270, 44, 40, 1.3)}`,
);
export const profileScene = scene(
  `${HILL}<rect class="p" style="stroke-width:4" x="56" y="50" width="208" height="122" rx="14"/><rect class="g" x="74" y="70" width="72" height="82" rx="8"/><circle class="p" cx="110" cy="98" r="14"/><path class="p" d="M84 151c0-42 52-42 52 0z"/><path class="l" style="stroke-width:5" d="M166 82h70"/><path class="s" style="stroke-width:5" d="M166 102h52M166 120h64"/>${note(176, 150, "y", "l", 0.8)}${note(202, 150, "i", "l", 0.8)}${rays(276, 42, 40, 1.2)}`,
);
export const writeScene = scene(
  `${HILL}${GROUND}<g transform="rotate(-5 140 110)"><rect class="p" style="stroke-width:4" x="80" y="34" width="122" height="146" rx="9"/><path class="l" style="stroke-width:5" d="M100 62h52"/><path class="s" style="stroke-width:4" d="M100 86h82M100 102h82M100 118h60"/>${staff(100, 138, 82, "s", 5)}${note(124, 154, "i", "l", 0.7)}${note(154, 150, "y", "l", 0.7)}</g><g transform="translate(206 144) rotate(38)"><path class="g" d="M-9-92H9V0H-9z"/><path class="p" d="M-9 0H9L0 22z"/><path class="i" d="M-3.500 13h7L0 22z"/><path class="k" d="M-9-104H9v12H-9z"/></g>`,
);
export const aboutScene = scene(
  `${HILL}${GROUND}${metronome(118, 182, 1.2)}<g transform="translate(220 122)"><rect class="k" x="-40" y="-40" width="80" height="80" rx="18"/><path class="t" style="stroke-width:6" d="M-19 25L-8-26H8l11 51zM-3 12L13-15"/></g><path class="p" d="M184 162h72v20h-72z"/>${rays(276, 62, 46, 1.2)}`,
);
export const legalScene = scene(
  `${HILL}<rect class="p" style="stroke-width:4" x="96" y="28" width="120" height="152" rx="10"/><path class="l" style="stroke-width:5" d="M118 56h58"/><path class="s" style="stroke-width:4" d="M118 80h76M118 96h76M118 112h76M118 128h44"/><path class="p" d="M196 154v34l14-8 14 8v-34z"/><circle class="g" cx="210" cy="140" r="23"/><path class="l" d="M200 140l7 8 13-15"/>${rays(254, 62, 40, 1.2)}`,
);
export const routineScene = scene(
  `${HILL}<rect class="p" style="stroke-width:4" x="64" y="34" width="132" height="146" rx="12"/><path class="l" style="stroke-width:5" d="M110 64h62"/><path class="s" style="stroke-width:5" d="M110 102h54M110 140h62"/><circle class="g" cx="88" cy="64" r="10"/><circle class="g" cx="88" cy="102" r="10"/><circle class="p" cx="88" cy="140" r="10"/><path class="l" d="M83 64l4 4 7-8M83 102l4 4 7-8"/><rect class="i" x="215" y="74" width="20" height="10" rx="3"/><circle class="p" style="stroke-width:5" cx="225" cy="130" r="43"/><path class="y" d="M225 130V96a34 34 0 0 1 34 34z"/><path class="l" style="stroke-width:4" d="M225 130V98M225 130h16"/>`,
);
export const settingsScene = scene(
  `${HILL}<rect class="p" style="stroke-width:4" x="66" y="38" width="188" height="140" rx="16"/><path class="s" style="stroke-width:7" d="M92 74h136M92 108h136M92 142h136"/><path class="t" style="stroke-width:7" d="M92 74h84M92 108h36M92 142h104"/><circle class="p" cx="176" cy="74" r="12"/><circle class="p" cx="128" cy="108" r="12"/><circle class="p" cx="196" cy="142" r="12"/>${rays(268, 40, 40, 1.2)}`,
);
