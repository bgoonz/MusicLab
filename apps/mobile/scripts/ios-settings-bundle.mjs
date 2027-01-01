/**
 * Writes the iPhone app's page in the Settings app (Settings › Practice Lab) and its localizations:
 *
 * - `ios/App/App/<lang>.lproj/InfoPlist.strings`: the app's name, permission prompts and Home Screen
 *   quick actions in each language. Real .lproj folders are what make iOS list the app's languages and show
 *   a "Language" row on its Settings page (CFBundleLocalizations alone doesn't).
 * - `ios/App/App/Settings.bundle`: Root.plist (the rows) and `<lang>.lproj/Root.strings` (their words).
 *
 * The rows' keys are the UserDefaults keys that `NativeSettingsPlugin.swift` reads and writes and
 * `apps/web/src/native/ios-settings.ts` syncs with Settings in the app (docs/features/app/ios-settings.md).
 * Words come from the website's catalogs (apps/web/src/i18n/locales), so the two read the same; the few
 * texts the website doesn't have are translated in NEW_TEXT below.
 *
 * Run after changing a row, a catalog text it uses, or an English string in Info.plist:
 *   node apps/mobile/scripts/ios-settings-bundle.mjs
 * ios-project.test.ts fails when the files on disk differ from what this writes.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import de from "../../web/src/i18n/locales/de.ts";
import es from "../../web/src/i18n/locales/es.ts";
import fr from "../../web/src/i18n/locales/fr.ts";
import ja from "../../web/src/i18n/locales/ja.ts";
import pt from "../../web/src/i18n/locales/pt.ts";

const here = dirname(fileURLToPath(import.meta.url));
export const APP_DIR = join(here, "../ios/App/App");

/** The website's language → the .lproj folder (Info.plist CFBundleLocalizations): Brazilian Portuguese. */
export const LPROJ = {
  en: "en",
  es: "es",
  pt: "pt-BR",
  fr: "fr",
  de: "de",
  ja: "ja",
};
const CATALOGS = { es, pt, fr, de, ja };

/**
 * Texts the website's catalogs don't have. The English is the key, as in the catalogs. Register as in
 * docs/plans/product/i18n.md: tú, você, vous, du.
 */
const NEW_TEXT = {
  // Settings.bundle
  "Tempo in BPM; leave it empty for each tool's own.": {
    es: "Tempo en BPM; déjalo vacío para usar el de cada herramienta.",
    pt: "Tempo em BPM; deixe vazio para usar o de cada ferramenta.",
    fr: "Tempo en BPM ; laissez vide pour garder celui de chaque outil.",
    de: "Tempo in BPM; leer lassen, damit jedes Tool sein eigenes nutzt.",
    ja: "テンポ（BPM）。空欄にすると各ツールの設定を使います。",
  },
  Version: {
    es: "Versión",
    pt: "Versão",
    fr: "Version",
    de: "Version",
    ja: "バージョン",
  },
  // Info.plist: the Home Screen quick actions (the Metronome one is in the catalogs).
  Tuner: {
    es: "Afinador",
    pt: "Afinador",
    fr: "Accordeur",
    de: "Stimmgerät",
    ja: "チューナー",
  },
  // Info.plist: the permission prompts. Keep their meaning exactly (App Review 5.1.1).
  "Practice Lab listens to you while a practice tool is open (for example to tune, hear the notes you play, or time your claps). The sound is processed on your device and is not recorded or sent anywhere unless you choose to record a take.":
    {
      es: "Practice Lab te escucha mientras tienes abierta una herramienta de práctica (por ejemplo, para afinar, oír las notas que tocas o medir tus palmadas). El sonido se procesa en tu dispositivo y no se graba ni se envía a ningún sitio, salvo que elijas grabar una toma.",
      pt: "O Practice Lab ouve você enquanto uma ferramenta de prática está aberta (por exemplo, para afinar, ouvir as notas que você toca ou medir suas palmas). O som é processado no seu dispositivo e não é gravado nem enviado para lugar nenhum, a menos que você escolha gravar um take.",
      fr: "Practice Lab vous écoute pendant qu'un outil d'entraînement est ouvert (par exemple pour accorder, entendre les notes que vous jouez ou mesurer vos frappes de mains). Le son est traité sur votre appareil et n'est ni enregistré ni envoyé nulle part, sauf si vous choisissez d'enregistrer une prise.",
      de: "Practice Lab hört dir zu, während ein Übe-Tool geöffnet ist (zum Beispiel zum Stimmen, um die Töne zu hören, die du spielst, oder um dein Klatschen zu messen). Der Ton wird auf deinem Gerät verarbeitet und weder aufgenommen noch irgendwohin gesendet, außer du nimmst selbst einen Take auf.",
      ja: "練習ツールを開いている間、Practice Labはあなたの演奏を聞きます（チューニング、弾いた音の判定、手拍子のタイミング計測など）。音はデバイス上で処理され、テイクの録音を選んだ場合を除き、録音も送信もされません。",
    },
  "Practice Lab uses the camera only when you choose Take Video while opening a video for a practice tool. The video stays on your device.":
    {
      es: "Practice Lab usa la cámara solo cuando eliges grabar un video al abrir un video para una herramienta de práctica. El video se queda en tu dispositivo.",
      pt: "O Practice Lab usa a câmera só quando você escolhe gravar um vídeo ao abrir um vídeo para uma ferramenta de prática. O vídeo fica no seu dispositivo.",
      fr: "Practice Lab utilise l'appareil photo uniquement lorsque vous choisissez de filmer une vidéo en ouvrant une vidéo pour un outil d'entraînement. La vidéo reste sur votre appareil.",
      de: "Practice Lab nutzt die Kamera nur, wenn du beim Öffnen eines Videos für ein Übe-Tool ein Video aufnehmen willst. Das Video bleibt auf deinem Gerät.",
      ja: "Practice Labがカメラを使うのは、練習ツール用に動画を開くときに動画の撮影を選んだ場合だけです。動画はデバイスに残ります。",
    },
  "Practice Lab saves a recording or video you export to your photo library only when you choose Save in the share sheet.":
    {
      es: "Practice Lab guarda en tu fototeca una grabación o un video que exportes solo cuando eliges Guardar en la hoja de compartir.",
      pt: "O Practice Lab salva na sua fototeca uma gravação ou um vídeo que você exportar só quando você escolhe Salvar na janela de compartilhamento.",
      fr: "Practice Lab enregistre dans votre photothèque un enregistrement ou une vidéo que vous exportez uniquement lorsque vous choisissez Enregistrer dans la feuille de partage.",
      de: "Practice Lab sichert eine exportierte Aufnahme oder ein Video nur dann in deiner Fotomediathek, wenn du im Teilen-Menü „Sichern“ wählst.",
      ja: "Practice Labは、共有シートで「保存」を選んだときだけ、書き出した録音や動画を写真ライブラリに保存します。",
    },
};

/** `english` in `lang`: the website's catalog, else NEW_TEXT. Throws when neither has it. */
export function translated(lang, english) {
  if (lang === "en") return english;
  const value = CATALOGS[lang][english] ?? NEW_TEXT[english]?.[lang];
  if (!value) throw new Error(`No ${lang} text for "${english}"`);
  return value;
}

/** The short form of a catalog text with a note in brackets: "Page tips (a short note…)" → "Page tips". */
function shortForm(lang, english) {
  return translated(lang, english)
    .split(/\s*[(（]/)[0]
    .trim();
}

/** A row title that is the start of a longer catalog text (the toggles' full texts are too long for a row). */
const SHORT = {
  "Compact templates": "Compact templates (a list instead of cards)",
  "Page tips":
    "Page tips (the ? in the page's corner: what the page is for and what it works with)",
};

function word(lang, english) {
  return SHORT[english]
    ? shortForm(lang, SHORT[english])
    : translated(lang, english);
}

const TOOLS_OWN = "Each tool's own";

/**
 * The rows. Keys are UserDefaults keys (NativeSettingsPlugin.swift's SETTINGS_KEYS, ios-settings.ts's
 * FIELDS). "" in a multi-value means "each tool's own" (null in the web settings). Nothing here needs a
 * screen of its own, an account or the network: account, billing, AI and delete stay in the app.
 */
export const ROWS = [
  {
    Type: "PSGroupSpecifier",
    Title: "Practice",
    FooterText: "Tempo in BPM; leave it empty for each tool's own.",
  },
  {
    Type: "PSTextFieldSpecifier",
    Title: "Usual tempo",
    Key: "defaultTempo",
    DefaultValue: "",
    KeyboardType: "NumberPad",
    AutocapitalizationType: "None",
    AutocorrectionType: "No",
  },
  { Type: "PSGroupSpecifier" },
  {
    Type: "PSMultiValueSpecifier",
    Title: "Clef",
    Key: "clef",
    DefaultValue: "",
    Titles: [TOOLS_OWN, "Treble", "Bass"],
    Values: ["", "treble", "bass"],
  },
  {
    Type: "PSMultiValueSpecifier",
    Title: "Sound",
    Key: "sound",
    DefaultValue: "",
    Titles: [
      TOOLS_OWN,
      "Piano",
      "Electric piano",
      "Organ",
      "Nylon guitar",
      "Strings",
      "Violin",
      "Flute",
      "Alto sax",
    ],
    Values: [
      "",
      "piano",
      "electric-piano",
      "organ",
      "nylon-guitar",
      "strings",
      "violin",
      "flute",
      "alto-sax",
    ],
  },
  {
    Type: "PSMultiValueSpecifier",
    Title: "Routine timer",
    Key: "timerMode",
    DefaultValue: "count-down",
    Titles: ["Counts down to zero", "Counts up"],
    Values: ["count-down", "count-up"],
  },
  { Type: "PSGroupSpecifier", Title: "Appearance" },
  {
    Type: "PSMultiValueSpecifier",
    Title: "Theme",
    Key: "theme",
    DefaultValue: "system",
    Titles: ["Same as my device", "Light", "Dark"],
    Values: ["system", "light", "dark"],
  },
  {
    Type: "PSToggleSwitchSpecifier",
    Title: "Compact templates",
    Key: "compactLibrary",
    DefaultValue: false,
  },
  {
    Type: "PSToggleSwitchSpecifier",
    Title: "Page tips",
    Key: "pageTips",
    DefaultValue: true,
  },
  // The app's beta features (Live lessons is website-only, WEB_ONLY_BETA).
  { Type: "PSGroupSpecifier", Title: "Beta features" },
  {
    Type: "PSToggleSwitchSpecifier",
    Title: "Lessons",
    Key: "betaLessons",
    DefaultValue: false,
  },
  {
    Type: "PSToggleSwitchSpecifier",
    Title: "YouTube library",
    Key: "betaVideos",
    DefaultValue: false,
  },
  {
    Type: "PSToggleSwitchSpecifier",
    Title: "Calendar",
    Key: "betaCalendar",
    DefaultValue: false,
  },
  // Written by NativeSettingsPlugin on every launch: "1.0 (39)".
  { Type: "PSGroupSpecifier" },
  {
    Type: "PSTitleValueSpecifier",
    Title: "Version",
    Key: "appVersion",
    DefaultValue: "",
  },
];

const xml = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

function plistValue(value, indent) {
  const pad = "\t".repeat(indent);
  if (typeof value === "boolean") return `${pad}<${value}/>`;
  if (Array.isArray(value))
    return [
      `${pad}<array>`,
      ...value.map((item) => plistValue(item, indent + 1)),
      `${pad}</array>`,
    ].join("\n");
  if (value && typeof value === "object")
    return [
      `${pad}<dict>`,
      ...Object.entries(value).flatMap(([key, item]) => [
        `${pad}\t<key>${xml(key)}</key>`,
        plistValue(item, indent + 1),
      ]),
      `${pad}</dict>`,
    ].join("\n");
  return `${pad}<string>${xml(value)}</string>`;
}

function plist(value) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    plistValue(value, 0),
    "</plist>",
    "",
  ].join("\n");
}

const quote = (text) =>
  `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;

function stringsFile(comment, pairs) {
  return [
    `/* ${comment} Written by apps/mobile/scripts/ios-settings-bundle.mjs; don't edit. */`,
    "",
  ]
    .concat(pairs.map(([key, value]) => `${quote(key)} = ${quote(value)};`))
    .concat("")
    .join("\n");
}

/** Every text the rows show. */
export function rowTexts() {
  const texts = new Set();
  for (const row of ROWS) {
    if (row.Title) texts.add(row.Title);
    if (row.FooterText) texts.add(row.FooterText);
    for (const title of row.Titles ?? []) texts.add(title);
  }
  return [...texts];
}

/** The English Info.plist strings that each language's InfoPlist.strings translates. */
export function infoPlistTexts() {
  const plistText = readFileSync(join(APP_DIR, "Info.plist"), "utf8");
  const value = (key) => {
    const match = new RegExp(
      `<key>${key}</key>\\s*<string>([^<]*)</string>`,
    ).exec(plistText);
    if (!match) throw new Error(`Info.plist has no ${key}`);
    return match[1];
  };
  const shortcuts = [
    ...plistText.matchAll(
      /<key>UIApplicationShortcutItemTitle<\/key>\s*<string>([^<]*)<\/string>/g,
    ),
  ].map((match) => match[1]);
  return {
    keys: [
      ["CFBundleDisplayName", value("CFBundleDisplayName")],
      ["CFBundleName", value("CFBundleName")],
      ["NSMicrophoneUsageDescription", value("NSMicrophoneUsageDescription")],
      ["NSCameraUsageDescription", value("NSCameraUsageDescription")],
      [
        "NSPhotoLibraryAddUsageDescription",
        value("NSPhotoLibraryAddUsageDescription"),
      ],
    ],
    // A quick action's title is looked up in InfoPlist.strings by its English text.
    shortcuts,
  };
}

/** Every file this writes, by path under ios/App/App, with its contents. */
export function settingsFiles() {
  const files = {};
  const { keys, shortcuts } = infoPlistTexts();
  for (const [lang, folder] of Object.entries(LPROJ)) {
    const name = (english) =>
      english === "Practice Lab" ? english : translated(lang, english);
    files[`${folder}.lproj/InfoPlist.strings`] = stringsFile(
      "The app's name, permission prompts and quick actions in this language.",
      [
        ...keys.map(([key, english]) => [key, name(english)]),
        ...shortcuts.map((english) => [english, translated(lang, english)]),
      ],
    );
    files[`Settings.bundle/${folder}.lproj/Root.strings`] = stringsFile(
      "Settings › Practice Lab in this language.",
      rowTexts().map((english) => [english, word(lang, english)]),
    );
  }
  files["Settings.bundle/Root.plist"] = plist({
    StringsTable: "Root",
    PreferenceSpecifiers: ROWS,
  });
  return files;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const [path, contents] of Object.entries(settingsFiles())) {
    const target = join(APP_DIR, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, contents);
    console.log(`wrote ${path}`);
  }
}
