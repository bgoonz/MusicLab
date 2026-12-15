import type { Catalog } from "../translate";

/**
 * Spanish: neutral Latin American, tú. Keys are the English text in the code (t, tn, msg); see docs/plans/i18n.md for the
 * glossary and style. Written by scripts/i18n.ts apply, grouped by the file that first uses each text.
 */
const catalog: Catalog = {
  // app/App.tsx
  "On the website | Practice Lab": "En el sitio web | Practice Lab",
  "On the website": "En el sitio web",
  "Building and editing tools isn't part of the app. Your tools and the templates are all here to practise with. [Back to the library](/).": "Crear y editar herramientas no forma parte de la app. Tus herramientas y las plantillas están aquí para practicar. [Volver a la biblioteca](/).",
  "Live lessons are on the website, practicelabmusic.com. [Back to the library](/).": "Las clases en vivo están en el sitio web, practicelabmusic.com. [Volver a la biblioteca](/).",
  "About": "Acerca de",
  "Guides": "Guías",
  "Terms of use": "Términos de uso",
  "Privacy policy": "Política de privacidad",
  "Send feedback": "Enviar comentarios",
  "Not found | Practice Lab": "No encontrada | Practice Lab",
  "Not found": "Página no encontrada",
  "That page doesn't exist. [Back to the library](/).": "Esa página no existe. [Volver a la biblioteca](/).",
  "Skip to content": "Ir al contenido",
  "Skip to the tool": "Ir a la herramienta",

  // app/PageBack.tsx
  "Back": "Atrás",
  "Back to the previous page": "Volver a la página anterior",

  // app/Sidebar.tsx
  "Close menu": "Cerrar menú",
  "Open menu": "Abrir menú",
  "Main": "Principal",
  "More": "Más",
  "More beta features": "Más funciones beta",
  "Turn on Calendar, Lessons and more": "Activa Calendario, Clases y más",
  "Feedback": "Comentarios",
  "Switch between light, dark and your system's setting": "Cambiar entre claro, oscuro y el ajuste de tu sistema",
  "Theme: Auto": "Tema: automático",
  "Theme: Dark": "Tema: oscuro",
  "Theme: Light": "Tema: claro",
  "Settings": "Ajustes",
  "Admin": "Administración",

  // app/TabBar.tsx
  "Tabs": "Pestañas",

  // app/nav.ts
  "Library": "Biblioteca",
  "Community": "Comunidad",
  "Templates": "Plantillas",
  "Calendar": "Calendario",
  "Lessons": "Clases",
  "YouTube library": "Biblioteca de YouTube",
  "Live lessons": "Clases en vivo",
  "Your audio": "Tu audio",
  "Discover": "Descubrir",
};

export default catalog;
