import type { Catalog } from "../translate";

/**
 * German: du. Keys are the English text in the code (t, tn, msg); see docs/plans/i18n.md for the
 * glossary and style. Written by scripts/i18n.ts apply, grouped by the file that first uses each text.
 */
const catalog: Catalog = {
  // app/App.tsx
  "On the website | Practice Lab": "Auf der Website | Practice Lab",
  "On the website": "Auf der Website",
  "Building and editing tools isn't part of the app. Your tools and the templates are all here to practise with. [Back to the library](/).": "Tools erstellen und bearbeiten gehört nicht zur App. Deine Tools und die Vorlagen sind alle hier zum Üben da. [Zurück zur Bibliothek](/).",
  "Live lessons are on the website, practicelabmusic.com. [Back to the library](/).": "Live-Unterricht gibt es auf der Website, practicelabmusic.com. [Zurück zur Bibliothek](/).",
  "About": "Über uns",
  "Guides": "Anleitungen",
  "Terms of use": "Nutzungsbedingungen",
  "Privacy policy": "Datenschutzerklärung",
  "Send feedback": "Feedback senden",
  "Not found | Practice Lab": "Nicht gefunden | Practice Lab",
  "Not found": "Seite nicht gefunden",
  "That page doesn't exist. [Back to the library](/).": "Diese Seite gibt es nicht. [Zurück zur Bibliothek](/).",
  "Skip to content": "Zum Inhalt springen",
  "Skip to the tool": "Zum Tool springen",

  // app/PageBack.tsx
  "Back": "Zurück",
  "Back to the previous page": "Zurück zur vorherigen Seite",

  // app/Sidebar.tsx
  "Close menu": "Menü schließen",
  "Open menu": "Menü öffnen",
  "Main": "Hauptmenü",
  "More": "Mehr",
  "More beta features": "Weitere Beta-Funktionen",
  "Turn on Calendar, Lessons and more": "Kalender, Unterricht und mehr einschalten",
  "Feedback": "Feedback",
  "Switch between light, dark and your system's setting": "Zwischen hell, dunkel und deiner Systemeinstellung wechseln",
  "Theme: Auto": "Design: automatisch",
  "Theme: Dark": "Design: dunkel",
  "Theme: Light": "Design: hell",
  "Settings": "Einstellungen",
  "Admin": "Verwaltung",

  // app/TabBar.tsx
  "Tabs": "Tabs",

  // app/nav.ts
  "Library": "Bibliothek",
  "Community": "Community",
  "Templates": "Vorlagen",
  "Calendar": "Kalender",
  "Lessons": "Unterricht",
  "YouTube library": "YouTube-Bibliothek",
  "Live lessons": "Live-Unterricht",
  "Your audio": "Deine Audiodateien",
  "Discover": "Entdecken",
};

export default catalog;
