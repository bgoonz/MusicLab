import type { Catalog } from "../translate";

/**
 * Brazilian Portuguese: você. Keys are the English text in the code (t, tn, msg); see docs/plans/i18n.md for the
 * glossary and style. Written by scripts/i18n.ts apply, grouped by the file that first uses each text.
 */
const catalog: Catalog = {
  // app/App.tsx
  "On the website | Practice Lab": "No site | Practice Lab",
  "On the website": "No site",
  "Building and editing tools isn't part of the app. Your tools and the templates are all here to practise with. [Back to the library](/).": "Criar e editar ferramentas não faz parte do app. Suas ferramentas e os modelos estão todos aqui para você praticar. [Voltar à biblioteca](/).",
  "Live lessons are on the website, practicelabmusic.com. [Back to the library](/).": "As aulas ao vivo ficam no site, practicelabmusic.com. [Voltar à biblioteca](/).",
  "About": "Sobre",
  "Guides": "Guias",
  "Terms of use": "Termos de uso",
  "Privacy policy": "Política de privacidade",
  "Send feedback": "Enviar feedback",
  "Not found | Practice Lab": "Não encontrada | Practice Lab",
  "Not found": "Página não encontrada",
  "That page doesn't exist. [Back to the library](/).": "Essa página não existe. [Voltar à biblioteca](/).",
  "Skip to content": "Pular para o conteúdo",
  "Skip to the tool": "Pular para a ferramenta",

  // app/PageBack.tsx
  "Back": "Voltar",
  "Back to the previous page": "Voltar à página anterior",

  // app/Sidebar.tsx
  "Close menu": "Fechar menu",
  "Open menu": "Abrir menu",
  "Main": "Principal",
  "More": "Mais",
  "More beta features": "Mais recursos beta",
  "Turn on Calendar, Lessons and more": "Ative Calendário, Aulas e mais",
  "Feedback": "Feedback",
  "Switch between light, dark and your system's setting": "Alternar entre claro, escuro e a configuração do seu sistema",
  "Theme: Auto": "Tema: automático",
  "Theme: Dark": "Tema: escuro",
  "Theme: Light": "Tema: claro",
  "Settings": "Configurações",
  "Admin": "Administração",

  // app/TabBar.tsx
  "Tabs": "Abas",

  // app/nav.ts
  "Library": "Biblioteca",
  "Community": "Comunidade",
  "Templates": "Modelos",
  "Calendar": "Calendário",
  "Lessons": "Aulas",
  "YouTube library": "Biblioteca do YouTube",
  "Live lessons": "Aulas ao vivo",
  "Your audio": "Seu áudio",
  "Discover": "Descobrir",
};

export default catalog;
