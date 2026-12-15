import type { Catalog } from "../translate";

/**
 * French: vous. Keys are the English text in the code (t, tn, msg); see docs/plans/i18n.md for the
 * glossary and style. Written by scripts/i18n.ts apply, grouped by the file that first uses each text.
 */
const catalog: Catalog = {
  // app/App.tsx
  "On the website | Practice Lab": "Sur le site web | Practice Lab",
  "On the website": "Sur le site web",
  "Building and editing tools isn't part of the app. Your tools and the templates are all here to practise with. [Back to the library](/).": "La création et la modification d'outils ne font pas partie de l'app. Vos outils et les modèles sont tous là pour vous exercer. [Retour à la bibliothèque](/).",
  "Live lessons are on the website, practicelabmusic.com. [Back to the library](/).": "Les cours en direct sont sur le site web, practicelabmusic.com. [Retour à la bibliothèque](/).",
  "About": "À propos",
  "Guides": "Guides",
  "Terms of use": "Conditions d'utilisation",
  "Privacy policy": "Politique de confidentialité",
  "Send feedback": "Envoyer un commentaire",
  "Not found | Practice Lab": "Page introuvable | Practice Lab",
  "Not found": "Page introuvable",
  "That page doesn't exist. [Back to the library](/).": "Cette page n'existe pas. [Retour à la bibliothèque](/).",
  "Skip to content": "Aller au contenu",
  "Skip to the tool": "Aller à l'outil",

  // app/PageBack.tsx
  "Back": "Retour",
  "Back to the previous page": "Retour à la page précédente",

  // app/Sidebar.tsx
  "Close menu": "Fermer le menu",
  "Open menu": "Ouvrir le menu",
  "Main": "Principal",
  "More": "Plus",
  "More beta features": "Plus de fonctionnalités bêta",
  "Turn on Calendar, Lessons and more": "Activer Calendrier, Cours et plus",
  "Feedback": "Commentaires",
  "Switch between light, dark and your system's setting": "Basculer entre clair, sombre et le réglage de votre système",
  "Theme: Auto": "Thème\u00a0: auto",
  "Theme: Dark": "Thème\u00a0: sombre",
  "Theme: Light": "Thème\u00a0: clair",
  "Settings": "Réglages",
  "Admin": "Administration",

  // app/TabBar.tsx
  "Tabs": "Onglets",

  // app/nav.ts
  "Library": "Bibliothèque",
  "Community": "Communauté",
  "Templates": "Modèles",
  "Calendar": "Calendrier",
  "Lessons": "Cours",
  "YouTube library": "Bibliothèque YouTube",
  "Live lessons": "Cours en direct",
  "Your audio": "Vos fichiers audio",
  "Discover": "Découvrir",
};

export default catalog;
