import type { Catalog } from "../translate";

/**
 * Spanish: neutral Latin American, tú. Keys are the English text in the code (t, tn, msg); see docs/plans/i18n.md for the
 * glossary and style. Written by scripts/i18n.ts apply, grouped by the file that first uses each text.
 */
const catalog: Catalog = {
  // accuracy/AccuracyLink.tsx
  "How accurate is this?": "¿Qué tan preciso es?",

  // app/AboutPage.tsx
  "About Practice Lab": "Acerca de Practice Lab",
  "Practice Lab Music turns lessons and ideas into custom music practice tools. Try a free ear trainer and learn how your data is handled.":
    "Practice Lab Music convierte clases e ideas en herramientas de práctica musical a tu medida. Prueba un entrenador auditivo gratis y descubre cómo se tratan tus datos.",
  "About {site}": "Acerca de {site}",
  "Practice Lab Music is a set of free music practice tools: metronomes, ear trainers, tuners and rhythm drills, with no account needed.":
    "Practice Lab Music es un conjunto de herramientas gratuitas para practicar música: metrónomos, entrenadores auditivos, afinadores y ejercicios de ritmo, sin necesidad de cuenta.",
  "Practice Lab Music is a set of free music practice tools that run in your browser: metronomes, ear trainers, tuners and rhythm drills, with no account needed.":
    "Practice Lab Music es un conjunto de herramientas gratuitas para practicar música que funcionan en tu navegador: metrónomos, entrenadores auditivos, afinadores y ejercicios de ritmo, sin necesidad de cuenta.",
  "Keep the ones you like, put them in a routine, and plan it on your calendar.":
    "Guarda las que te gusten, ponlas en una rutina y planifícala en tu calendario.",
  "When you need something more specific, describe it and AI builds a practice tool made for you.":
    "Cuando necesites algo más concreto, descríbelo y la IA creará una herramienta de práctica hecha para ti.",
  "Try a two-minute drill": "Prueba un ejercicio de dos minutos",
  "Browse {count} free tools": "Explora {count} herramientas gratis",
  "Build your own tool": "Crea tu propia herramienta",
  "Start practicing": "Empieza a practicar",
  "Each tool opens straight away, free and without signing in. Your progress is saved on this device.":
    "Cada herramienta se abre al instante, gratis y sin iniciar sesión. Tu progreso se guarda en este dispositivo.",
  "Each tool opens straight away, free and without signing in. Your progress is saved in this browser.":
    "Cada herramienta se abre al instante, gratis y sin iniciar sesión. Tu progreso se guarda en este navegador.",
  "Wondering how far to trust the tuner and the timing tools? See {accuracy}, with the measured figures and what they leave out.":
    "¿Te preguntas cuánto puedes fiarte del afinador y de las herramientas de ritmo? Consulta {accuracy}, con las cifras medidas y lo que no cubren.",
  "how accurate Practice Lab is": "qué tan preciso es Practice Lab",
  "Try one right here": "Prueba una aquí mismo",
  "This is a real Practice Lab tool, running on this page: the Ear Trainer, on intervals. Press Start, listen, and pick the interval. No account needed.":
    "Esta es una herramienta real de Practice Lab, funcionando en esta página: el entrenador auditivo, con intervalos. Pulsa «Start», escucha y elige el intervalo. No necesitas cuenta.",
  "Every tool works like this. Keep the ones you like, put them in a routine with a few minutes each, and plan the routine on your calendar. [How it all fits together](/guides) · [Open it full size](/practice/interval-ear-training)":
    "Todas las herramientas funcionan así. Guarda las que te gusten, ponlas en una rutina con unos minutos para cada una y planifica la rutina en tu calendario. [Cómo encaja todo](/guides) · [Abrirla a tamaño completo](/practice/interval-ear-training)",
  "What you can do": "Lo que puedes hacer",
  "**Practice with ready-made tools** from the [templates](/templates).":
    "**Practica con herramientas listas** de las [plantillas](/templates).",
  "**Find tools other musicians made** in the [community library](/community).":
    "**Encuentra herramientas creadas por otros músicos** en la [biblioteca de la comunidad](/community).",
  "**Make your own** on practicelabmusic.com: sign in with the same account and it shows up in your library here.":
    "**Crea las tuyas** en practicelabmusic.com: inicia sesión con la misma cuenta y aparecerán aquí en tu biblioteca.",
  "New here? The [guides](/guides) walk through [practicing with routines](/guides/practice-routines) and [saving and sharing](/guides/save-and-share).":
    "¿Eres nuevo? Las [guías](/guides) explican cómo [practicar con rutinas](/guides/practice-routines) y cómo [guardar y compartir](/guides/save-and-share).",
  "**Build a tool** from a sentence, or start from one of the [ready-made templates](/templates).":
    "**Crea una herramienta** a partir de una frase, o empieza con una de las [plantillas listas](/templates).",
  "**Turn a lesson into a plan.** [Paste your notes or a transcript](/lessons/new) to get clean notes and drills.":
    "**Convierte una clase en un plan.** [Pega tus notas o una transcripción](/lessons/new) para obtener notas ordenadas y ejercicios.",
  "**Practice on a schedule** with routines and the [practice calendar](/calendar).":
    "**Practica con un horario** gracias a las rutinas y el [calendario de práctica](/calendar).",
  "**Share and find tools** in the [community library](/community).":
    "**Comparte y encuentra herramientas** en la [biblioteca de la comunidad](/community).",
  "New here? The [guides](/guides) walk through [building a tool](/guides/build-a-tool), [practicing with routines](/guides/practice-routines), [turning a lesson into a routine](/guides/lessons-to-routines) and [saving and sharing](/guides/save-and-share). Developers: see the [developer guide](/guides/developers).":
    "¿Eres nuevo? Las [guías](/guides) explican cómo [crear una herramienta](/guides/build-a-tool), [practicar con rutinas](/guides/practice-routines), [convertir una clase en una rutina](/guides/lessons-to-routines) y [guardar y compartir](/guides/save-and-share). Si desarrollas: consulta la [guía para desarrolladores](/guides/developers).",
  "See pricing": "Ver precios",
  "Browse the free practice tools":
    "Explora las herramientas de práctica gratuitas",
  "Your data": "Tus datos",
  "If you use your own OpenRouter key, it is encrypted in your browser.":
    "Si usas tu propia clave de OpenRouter, se cifra en tu navegador.",
  "Every tool runs in a locked-down sandbox on a separate site. It can't read your key, your account or your other tools. If a tool uses the microphone, it gets pitch and timing from the app, never the raw audio.":
    "Cada herramienta funciona en un entorno aislado en un sitio aparte. No puede leer tu clave, tu cuenta ni tus otras herramientas. Si una herramienta usa el micrófono, recibe de la app la altura y el ritmo, nunca el audio en bruto.",
  "You can export or delete everything from [Settings](/settings). [Where your data goes](/guides/your-data) explains each place it's kept, and the [privacy policy](/privacy) has the details.":
    "Puedes exportar o borrar todo desde [Ajustes](/settings). [Adónde van tus datos](/guides/your-data) explica cada lugar donde se guardan, y la [política de privacidad](/privacy) tiene los detalles.",
  "Sound credits": "Créditos de sonido",
  "All are recorded samples, trimmed and re-encoded to load quickly.":
    "Todas son muestras grabadas, recortadas y recodificadas para que carguen rápido.",
  "Score credits": "Créditos de partituras",
  "The scores and tabs in the library (Library… beside a tool's music, and in tools that open scores) are public domain or free to share with credit:":
    "Las partituras y tablaturas de la biblioteca (Biblioteca… junto a la música de una herramienta, y en las herramientas que abren partituras) son de dominio público o se pueden compartir libremente citando la fuente:",
  "Every file, with its source and licence: [the full list]({url}).":
    "Cada archivo, con su fuente y licencia: [la lista completa]({url}).",
  "Get in touch": "Contacto",
  "Questions, ideas, bugs, or a tool you wish existed: it goes straight to the person who builds Practice Lab.":
    "Preguntas, ideas, errores o una herramienta que te gustaría que existiera: llega directamente a quien crea Practice Lab.",
  "This form is also the private place to report a security problem. It is emailed and is not posted on GitHub. Don't include a live key or password.":
    "Este formulario es también el lugar privado para informar de un problema de seguridad. Se envía por correo y no se publica en GitHub. No incluyas una clave activa ni una contraseña.",
  "Thanks! Your message was sent. You can send another below.":
    "¡Gracias! Tu mensaje se envió. Puedes enviar otro abajo.",

  // app/Account.tsx
  "Sign in": "Iniciar sesión",
  "Saved on this device": "Guardado en este dispositivo",
  "Account: {name}": "Cuenta: {name}",
  "Your tools are saved to your account.":
    "Tus herramientas se guardan en tu cuenta.",
  Settings: "Ajustes",
  "Send feedback": "Enviar comentarios",
  Admin: "Administración",
  "Sign out": "Cerrar sesión",

  // app/AiOptions.tsx
  "Your key": "Tu clave",
  Free: "Gratis",
  Credits: "Créditos",
  "{count} builds left, once. It does not reset.":
    "Quedan {count} creaciones, una sola vez. No se renueva.",
  "Once per account. It does not reset.": "Una vez por cuenta. No se renueva.",
  "{count} requests left, once. It does not reset.":
    "Quedan {count} solicitudes, una sola vez. No se renueva.",
  "Practice Lab's model": "el modelo de Practice Lab",
  Effort: "Esfuerzo",
  "AI options": "Opciones de IA",
  Options: "Opciones",
  "How this request runs": "Cómo se ejecuta esta solicitud",
  "Who pays": "Quién paga",
  "Your OpenRouter key": "Tu clave de OpenRouter",
  "Saved on this device.": "Guardada en este dispositivo.",
  "This computer's key.": "La clave de este equipo.",
  "Not added yet.": "Aún no se ha añadido.",
  "Free allowance": "Cupo gratuito",
  "Then your credits are used.": "Después se usan tus créditos.",
  "Paid credits": "Créditos de pago",
  "Enough for a request.": "Alcanza para una solicitud.",
  "Not enough for a request.": "No alcanza para una solicitud.",
  "Plan & billing": "Plan y facturación",
  "Server key": "Clave del servidor",
  "Add API key": "Añadir clave de API",
  "Free builds use {model}. The allowance is once per account. Model and effort apply when you use your key or credits.":
    "Las creaciones gratis usan {model}. El cupo es una vez por cuenta. El modelo y el esfuerzo se aplican cuando usas tu clave o tus créditos.",
  "Free AI uses Auto: it picks the model for each request, or uses {model} if it can't. The allowance is once per account. Model and effort apply when you use your key or credits.":
    "La IA gratis usa Auto: elige el modelo para cada solicitud, o usa {model} si no puede. El cupo es una vez por cuenta. El modelo y el esfuerzo se aplican cuando usas tu clave o tus créditos.",
  Plan: "Plan",
  "Skipped. You can turn it back on under More.":
    "Omitido. Puedes volver a activarlo en Más.",
  "A short plan before each new tool. Auto uses Claude Sonnet 5.5.":
    "Un breve plan antes de cada herramienta nueva. Auto usa Claude Sonnet 5.5.",
  "The plan has 8 seconds. A slower model, such as Opus or Fable, may miss that, and then your tool is built without a plan.":
    "El plan tiene 8 segundos. Un modelo más lento, como Opus o Fable, puede no llegar a tiempo, y entonces tu herramienta se crea sin plan.",
  Build: "Crear",
  "Planner model": "Modelo del planificador",
  Model: "Modelo",
  "Auto uses Claude Sonnet 5.5, or Claude Opus 5.5 for harder requests.":
    "Auto usa Claude Sonnet 5.5, o Claude Opus 5.5 para solicitudes más difíciles.",
  "Plan step": "Paso del plan",
  "Plan first": "Primero un plan",
  "Skip the plan": "Omitir el plan",
  "Skipping it is quicker and costs a little less, but the tool may miss what you meant.":
    "Omitirlo es más rápido y cuesta un poco menos, pero la herramienta puede no captar lo que querías.",
  "Example tools": "Herramientas de ejemplo",
  "Auto, up to 3": "Auto, hasta 3",
  None: "Ninguna",
  "Finished tools the AI learns from when it writes a new one. Fewer cost less; more give it more to go by.":
    "Herramientas terminadas de las que la IA aprende al escribir una nueva. Menos cuestan menos; más le dan más en qué basarse.",
  Instructions: "Instrucciones",
  Standard: "Estándar",
  Shorter: "Más cortas",
  "What the AI reads about building tools. Shorter costs a little less, but the tool may need more fixing or fit a phone less well.":
    "Lo que la IA lee sobre cómo crear herramientas. Más cortas cuestan un poco menos, pero la herramienta puede necesitar más arreglos o adaptarse peor al teléfono.",
  "Back to the defaults": "Volver a los valores predeterminados",
  "This version was made with: {choices}":
    "Esta versión se hizo con: {choices}",
  "Auto asks Claude Opus 5.5 (low effort) which model suits each request, weighing quality, speed and cost. That short check is paid like the request.":
    "Auto le pregunta a Claude Opus 5.5 (esfuerzo bajo) qué modelo conviene para cada solicitud, según la calidad, la velocidad y el costo. Esa breve consulta se paga igual que la solicitud.",
  "Credits can use the recommended models.":
    "Los créditos pueden usar los modelos recomendados.",
  "{choice} (default)": "{choice} (predeterminado)",
  More: "Más",
  Skipped: "Omitido",

  // app/AiProgress.tsx
  "Working…": "Trabajando…",
  "Choose a model": "Elegir un modelo",

  // app/AnnouncementBanner.tsx
  "Dismiss announcement": "Cerrar aviso",

  // app/App.tsx
  "On the website | Practice Lab": "En el sitio web | Practice Lab",
  "On the website": "En el sitio web",
  "Building and editing tools isn't part of the app. Your tools and the templates are all here to practise with. [Back to the library](/).":
    "Crear y editar herramientas no forma parte de la app. Tus herramientas y las plantillas están aquí para practicar. [Volver a la biblioteca](/).",
  "Live lessons are on the website, practicelabmusic.com. [Back to the library](/).":
    "Las clases en vivo están en el sitio web, practicelabmusic.com. [Volver a la biblioteca](/).",
  About: "Acerca de",
  Guides: "Guías",
  Templates: "Plantillas",
  Pricing: "Precios",
  "Terms of use": "Términos de uso",
  "Privacy policy": "Política de privacidad",
  "Not found | Practice Lab": "No encontrada | Practice Lab",
  "Skip to content": "Ir al contenido",
  "Skip to the tool": "Ir a la herramienta",

  // app/BannerText.tsx
  Less: "Menos",

  // app/BuildingElsewhereNotice.tsx
  "Your tool is still being built. A note will show here when it's ready, and it will be in [Your tools](/tools).":
    "Tu herramienta aún se está creando. Aparecerá un aviso aquí cuando esté lista, y estará en [Tus herramientas](/tools).",

  // app/BuyCredits.tsx
  "Buy credits": "Comprar créditos",
  "Checkout didn't open (the server answered {status}).":
    "No se abrió el pago (el servidor respondió {status}).",
  "Opening checkout…": "Abriendo el pago…",
  "{label}: {credits} for {price}": "{label}: {credits} por {price}",
  "Buy {credits} credits, {price}": "Comprar {credits} créditos, {price}",
  "About {count} more builds. [Other packs](/settings#billing)":
    "Unas {count} creaciones más. [Otros paquetes](/settings#billing)",

  // app/ConfirmDialog.tsx
  "Type {word} to confirm": "Escribe {word} para confirmar",
  Cancel: "Cancelar",

  // app/ContactForm.tsx
  "Speak your message": "Di tu mensaje",
  Message: "Mensaje",
  Send: "Enviar",
  "The contact form isn't set up on this copy of Practice Lab.":
    "El formulario de contacto no está configurado en esta copia de Practice Lab.",
  "Also filed as public GitHub issue #{number}.":
    "También se registró como el issue público de GitHub n.º {number}.",
  "The public issue wasn't filed: {error} Your message was still delivered.":
    "No se registró el issue público: {error} Tu mensaje sí llegó.",
  "Filed as public GitHub issue #{number}. The email didn't send: {error}":
    "Se registró como el issue público de GitHub n.º {number}. El correo no se envió: {error}",
  "Sending…": "Enviando…",
  "Send the pictures again": "Volver a enviar las imágenes",
  "Your message was sent, but not the pictures.":
    "Tu mensaje se envió, pero las imágenes no.",
  "The pictures were sent.": "Las imágenes se enviaron.",
  "Picture {number}": "Imagen {number}",
  "Reading picture…": "Leyendo imagen…",
  "Add up to 3 pictures, such as screenshots: press the camera, or paste or drop them here.":
    "Añade hasta 3 imágenes, como capturas de pantalla: pulsa la cámara, o pégalas o suéltalas aquí.",
  "Your email": "Tu correo",
  "(optional, if you'd like a reply)": "(opcional, si quieres una respuesta)",
  "Couldn't send: {error}": "No se pudo enviar: {error}",
  "This looks like a key or token. It will be emailed privately and will not be posted on GitHub. Take it out if you didn't mean to include it.":
    "Esto parece una clave o un token. Se enviará por correo de forma privada y no se publicará en GitHub. Quítalo si no querías incluirlo.",
  "Sent with Formspree. Your message and email (if you give one) are only used to read and answer it.":
    "Se envía con Formspree. Tu mensaje y tu correo (si lo das) solo se usan para leerlo y responderte.",
  "The same message, without your email, is also posted as an issue on Practice Lab's public GitHub page. The email and the issue are sent separately, so one can succeed if the other doesn't. Leave out anything private, including keys.":
    "El mismo mensaje, sin tu correo, también se publica como issue en la página pública de Practice Lab en GitHub. El correo y el issue se envían por separado, así que uno puede llegar aunque el otro falle. No incluyas nada privado, como claves.",
  "Pictures are never posted. They are emailed privately to the person who builds Practice Lab, and only they see them.":
    "Las imágenes nunca se publican. Se envían por correo de forma privada a quien crea Practice Lab, y nadie más las ve.",

  // app/CopyButton.tsx
  Copied: "Copiado",
  "Couldn't copy": "No se pudo copiar",
  Copy: "Copiar",

  // app/Credits.messages.ts
  "What you have, what's left, and what you can buy. Questions about a payment? [Contact us](/feedback).":
    "Lo que tienes, lo que te queda y lo que puedes comprar. ¿Dudas sobre un pago? [Escríbenos](/feedback).",
  "Your plan and credits belong to your account.":
    "Tu plan y tus créditos pertenecen a tu cuenta.",
  "Sign in with Google": "Iniciar sesión con Google",
  "Thanks for your purchase. Your credits appear below as soon as Stripe confirms the payment, usually within a few seconds. Reload if they don't.":
    "Gracias por tu compra. Tus créditos aparecerán abajo en cuanto Stripe confirme el pago, normalmente en unos segundos. Recarga si no aparecen.",
  "Checkout was cancelled. You weren't charged.":
    "Se canceló el pago. No se te cobró nada.",
  "Your plan": "Tu plan",
  "You've added your own OpenRouter key, so AI requests use it and OpenRouter bills you directly. Your free allowance and credits aren't used.":
    "Añadiste tu propia clave de OpenRouter, así que las solicitudes de IA la usan y OpenRouter te cobra directamente. No se usan tu cupo gratuito ni tus créditos.",
  "Tool builds": "Creaciones de herramientas",
  "Lesson notes and planner requests":
    "Solicitudes de notas de clase y del planificador",
  "Includes free tool builds and AI requests to get you started.":
    "Incluye creaciones de herramientas y solicitudes de IA gratis para empezar.",
  "What the free plan includes": "Qué incluye el plan gratuito",
  "{left} of {total} left": "Quedan {left} de {total}",
  "About {builds} tool builds on Claude Opus 5.5 at medium effort. Credits never expire.":
    "Unas {builds} creaciones de herramientas con Claude Opus 5.5 con esfuerzo medio. Los créditos no caducan.",
  "About 1 tool build on Claude Opus 5.5 at medium effort. Credits never expire.":
    "Una creación de herramienta, más o menos, con Claude Opus 5.5 con esfuerzo medio. Los créditos no caducan.",
  "Too few to start a request: {needed} are set aside while one runs. They pay for page help, and never expire.":
    "Muy pocos para empezar una solicitud: se reservan {needed} mientras se procesa. Sirven para la ayuda de la página y no caducan.",
  "Credits pay for AI once your free allowance is used. They never expire.":
    "Los créditos pagan la IA cuando se agota tu cupo gratuito. No caducan.",
  "You're out of credits.": "Te quedaste sin créditos.",
  Buy: "Comprar",
  "{credits} credits": "{credits} créditos",
  "About {builds} tool builds": "Unas {builds} creaciones de herramientas",
  "Credit packs": "Paquetes de créditos",
  "Buying credits isn't open yet.": "Aún no se pueden comprar créditos.",
  "Includes applicable tax": "Impuestos incluidos",
  "Plus applicable tax": "Más los impuestos aplicables",
  "Review your total in Stripe before paying. Stripe handles your card details.":
    "Revisa el total en Stripe antes de pagar. Stripe gestiona los datos de tu tarjeta.",
  "The server answered {status}": "El servidor respondió {status}",
  "How credits are used": "Cómo se usan los créditos",
  "**Your own OpenRouter key comes first.** With one added, AI uses it and OpenRouter bills you; credits aren't touched.":
    "**Primero va tu propia clave de OpenRouter.** Si la añadiste, la IA la usa y OpenRouter te cobra; los créditos no se tocan.",
  "**Then your plan's free allowance.**":
    "**Después, el cupo gratuito de tu plan.**",
  "**Then credits**, for building and changing tools and drawing their pictures, lesson notes and the planner, page help (also with your own key), and the live-lesson relay when a direct call can't connect. Each request uses credits according to the model and how much work it does, and a request that fails uses none. If your credits run out part-way through a build, you pay for the part that was done, and can add credits to carry on.":
    "**Después, los créditos**, para crear y cambiar herramientas y dibujar sus imágenes, las notas de clase y el planificador, la ayuda de la página (también con tu propia clave) y el repetidor de las clases en vivo cuando una llamada directa no logra conectarse. Cada solicitud usa créditos según el modelo y el trabajo que hace, y una solicitud que falla no usa ninguno. Si tus créditos se agotan a mitad de una creación, pagas la parte ya hecha y puedes añadir créditos para continuar.",
  Activity: "Actividad",
  Date: "Fecha",
  What: "Concepto",
  "Nothing yet. Purchases and the credits each request uses appear here.":
    "Nada todavía. Aquí aparecen las compras y los créditos que usa cada solicitud.",
  "Loading…": "Cargando…",
  "Credit pack": "Paquete de créditos",
  "AI request": "Solicitud de IA",
  "Live-lesson relay, 1 hour": "Repetidor de clase en vivo, 1 hora",
  "Page help question": "Pregunta de ayuda de la página",
  "Refund didn't go through; credits restored":
    "El reembolso no se completó; créditos restituidos",
  "Refunded to your card": "Reembolsado a tu tarjeta",
  "Added by Practice Lab": "Añadidos por Practice Lab",
  Adjustment: "Ajuste",
  "Refunds and cancellations": "Reembolsos y cancelaciones",
  "**Credits:** refund the credits you haven't used whenever you like. It happens straight away, with nothing to approve: the money (including the sales tax you paid on it) goes back to the card you paid with, and banks usually show it within 5–10 business days. Credits you've used, and credits Practice Lab added for you, aren't refundable.":
    "**Créditos:** reembolsa los créditos que no hayas usado cuando quieras. Ocurre al instante, sin nada que aprobar: el dinero (incluidos los impuestos que pagaste) vuelve a la tarjeta con la que pagaste, y los bancos suelen mostrarlo en 5–10 días hábiles. Los créditos que ya usaste y los que Practice Lab te añadió no son reembolsables.",
  "**Deleting your account** refunds your unused credits automatically.":
    "**Borrar tu cuenta** reembolsa automáticamente tus créditos sin usar.",
  "{credits} unused credits": "{credits} créditos sin usar",
  "About {money}, based on what you originally paid":
    "Unos {money}, según lo que pagaste originalmente",
  "Refund unused credits": "Reembolsar créditos sin usar",
  "Refunding…": "Reembolsando…",
  "Refunded {money} to your card. Banks usually show it within 5–10 business days. ":
    "Se reembolsaron {money} a tu tarjeta. Los bancos suelen mostrarlo en 5–10 días hábiles. ",
  "We couldn't refund {credits} credits automatically, so we'll refund them to your card by hand within 10 days.":
    "No pudimos reembolsar {credits} créditos automáticamente, así que los reembolsaremos a tu tarjeta a mano en un plazo de 10 días.",
  "Couldn't refund your credits. Try again, or use the contact form on the About page.":
    "No se pudieron reembolsar tus créditos. Vuelve a intentarlo, o usa el formulario de contacto de la página Acerca de.",
  "Refund {credits} unused credits?":
    "¿Reembolsar {credits} créditos sin usar?",
  "Your {credits} unused credits are removed from your balance, and about {money} goes back to the card you paid with. The refund is based on your original charge, including any sales tax you paid.":
    "Tus {credits} créditos sin usar se quitan de tu saldo y unos {money} vuelven a la tarjeta con la que pagaste. El reembolso se basa en el cargo original, incluidos los impuestos que pagaste.",
  "Credits you've already used, and credits Practice Lab added for you, can't be refunded. You can buy credits again any time.":
    "Los créditos que ya usaste y los que Practice Lab te añadió no se pueden reembolsar. Puedes volver a comprar créditos cuando quieras.",
  "Refund now": "Reembolsar ahora",

  // app/Credits.tsx
  "The credits you bought and haven't used are removed from your balance, and what you paid for them goes back to the card you paid with, including any sales tax.":
    "Los créditos que compraste y no has usado se quitan de tu saldo, y lo que pagaste por ellos vuelve a la tarjeta con la que pagaste, incluidos los impuestos.",
  "Your credits didn't load.": "No se cargaron tus créditos.",
  "You don't have any unused purchased credits to refund.":
    "No tienes créditos comprados sin usar para reembolsar.",
  "Only the credits you bought are refunded.":
    "Solo se reembolsan los créditos que compraste.",

  // app/FeedbackPage.tsx
  "Feedback | Practice Lab": "Comentarios | Practice Lab",
  "Send feedback about Practice Lab.": "Envía comentarios sobre Practice Lab.",
  "Report the AI limit": "Informar del límite de IA",
  "Paid AI stopped with a spending limit.\nWhat I was doing: ":
    "La IA de pago se detuvo por un límite de gasto.\nLo que estaba haciendo: ",
  "Send report": "Enviar informe",
  "Practice Lab is still in testing, so its AI spending has set limits. Tell us what you were doing when it stopped. Once we've read it, we'll add **$5 of credits (500)** to your account, usually within a day or two.":
    "Practice Lab aún está en pruebas, así que su gasto en IA tiene límites fijos. Cuéntanos qué estabas haciendo cuando se detuvo. Cuando lo leamos, añadiremos **$5 en créditos (500)** a tu cuenta, normalmente en uno o dos días.",
  "Thanks for the report! We'll add your $5 of credits once we've read it.":
    "¡Gracias por el informe! Añadiremos tus $5 en créditos cuando lo leamos.",
  "Back to practicing": "Volver a practicar",
  "Share your feedback": "Comparte tu opinión",
  "Tell us what's confusing, broken, slow or missing, and what you'd change. Specifics help most: which page, what you tried, what you expected.":
    "Cuéntanos qué resulta confuso, no funciona, va lento o falta, y qué cambiarías. Lo que más ayuda son los detalles: qué página, qué intentaste y qué esperabas.",
  "If we use your feedback, we'll add **500 free credits** to your account for paid AI.":
    "Si usamos tus comentarios, añadiremos **500 créditos gratis** a tu cuenta para la IA de pago.",
  "Thanks! We read every message. If we use yours, the credits will show up in your account. Got more? Write it below.":
    "¡Gracias! Leemos todos los mensajes. Si usamos el tuyo, los créditos aparecerán en tu cuenta. ¿Tienes más? Escríbelo abajo.",
  "Ideas, bugs, a tool you wish existed: it all goes straight to the person who builds Practice Lab.":
    "Ideas, errores, una herramienta que te gustaría que existiera: todo llega directamente a quien crea Practice Lab.",
  "Reporting a security problem? Use the [About page form](/about#contact) instead. That message is emailed privately and is not posted on GitHub.":
    "¿Vas a informar de un problema de seguridad? Usa mejor el [formulario de la página Acerca de](/about#contact). Ese mensaje se envía por correo de forma privada y no se publica en GitHub.",
  "Thanks! Your message was sent. Got another? Write it below.":
    "¡Gracias! Tu mensaje se envió. ¿Tienes otro? Escríbelo abajo.",

  // app/GetAppBanner.tsx
  "Practice Lab for {device}": "Practice Lab para {device}",
  "Get the app": "Descargar la app",
  "Close the app banner": "Cerrar el aviso de la app",

  // app/InstrumentSounds.tsx
  "Couldn't play that sound.": "No se pudo reproducir ese sonido.",

  // app/KeySettings.tsx
  "Checking with OpenRouter…": "Comprobando con OpenRouter…",
  "That doesn't look like an OpenRouter key. OpenRouter keys start with sk-or-v1-.":
    "Eso no parece una clave de OpenRouter. Las claves de OpenRouter empiezan por sk-or-v1-.",
  "Couldn't save the key.": "No se pudo guardar la clave.",
  "Saved. AI requests still use your paid credits. To use your key, choose it in Options.":
    "Guardada. Las solicitudes de IA siguen usando tus créditos de pago. Para usar tu clave, elígela en Opciones.",
  "Saved. Your free AI is used first, then your key. To use only your key, choose it in Options.":
    "Guardada. Primero se usa tu IA gratuita y después tu clave. Para usar solo tu clave, elígela en Opciones.",
  "Saved. Tools are now generated with your key.":
    "Guardada. Ahora las herramientas se generan con tu clave.",
  "Key removed from this browser.": "Se quitó la clave de este navegador.",
  "Couldn't remove the key.": "No se pudo quitar la clave.",
  "Using your key": "Usando tu clave",
  Test: "Probar",
  Remove: "Quitar",
  "This server has its own key, so you can generate without one. Add yours to use your own OpenRouter account.":
    "Este servidor tiene su propia clave, así que puedes generar sin una. Añade la tuya para usar tu propia cuenta de OpenRouter.",
  "Add a key to generate tools. You pay OpenRouter directly for what you use.":
    "Añade una clave para generar herramientas. Pagas directamente a OpenRouter por lo que uses.",
  "How to get a key": "Cómo conseguir una clave",
  "Practice Lab uses OpenRouter, a service that gives one account access to many AI models. You pay OpenRouter for what you use, and you decide the limit.":
    "Practice Lab usa OpenRouter, un servicio que da acceso a muchos modelos de IA con una sola cuenta. Pagas a OpenRouter por lo que uses y tú decides el límite.",
  "**Create an account** at [openrouter.ai](https://openrouter.ai) with *Sign up*.":
    "**Crea una cuenta** en [openrouter.ai](https://openrouter.ai) con *Sign up*.",
  "**Add credits** on the [Credits page](https://openrouter.ai/settings/credits). A few dollars is plenty to start. OpenRouter adds a small fee to each purchase.":
    "**Añade créditos** en la [página de créditos](https://openrouter.ai/settings/credits). Con unos pocos dólares basta para empezar. OpenRouter cobra una pequeña comisión en cada compra.",
  '**Create a key** on the [Keys page](https://openrouter.ai/keys). Name it "Practice Lab" and set a **credit limit** (for example $5), so the key can never spend more than that.':
    '**Crea una clave** en la [página de claves](https://openrouter.ai/keys). Llámala "Practice Lab" y fija un **límite de crédito** (por ejemplo, $5), para que la clave nunca pueda gastar más.',
  "**Copy the key** (it starts with `sk-or-v1-`), paste it below and press *Save*. Practice Lab checks it with OpenRouter before saving.":
    "**Copia la clave** (empieza por `sk-or-v1-`), pégala abajo y pulsa *Guardar*. Practice Lab la comprueba con OpenRouter antes de guardarla.",
  "Each build shows what it cost under the prompt box. Auto, the default, picks a model for each request; cheaper models in the model picker cost less per build.":
    "Cada creación muestra lo que costó debajo del cuadro de texto. Auto, la opción predeterminada, elige un modelo para cada solicitud; los modelos más baratos del selector cuestan menos por creación.",
  "Replace with a new key": "Reemplazar por una clave nueva",
  Save: "Guardar",
  "If a key leaks, delete it on the [Keys page](https://openrouter.ai/keys) and make a new one.":
    "Si una clave se filtra, bórrala en la [página de claves](https://openrouter.ai/keys) y crea una nueva.",
  "The key is encrypted in this browser with a key that can't be exported, and is only ever sent to openrouter.ai.":
    "La clave se cifra en este navegador con una clave que no se puede exportar, y solo se envía a openrouter.ai.",
  "Tools can't read it: they run on a separate, sandboxed origin.":
    "Las herramientas no pueden leerla: funcionan en un origen aislado y separado.",
  "Anyone using this browser profile can still use it. Remove it on shared computers.":
    "Cualquiera que use este perfil del navegador puede usarla. Quítala en computadoras compartidas.",
  "OpenRouter API key": "Clave de API de OpenRouter",
  Close: "Cerrar",

  // app/MissingItem.tsx
  "Still on this device": "Sigue en este dispositivo",
  "You saved this before you signed in, so it isn't in your account yet. Nothing is lost: press Move to my account.":
    "Lo guardaste antes de iniciar sesión, así que todavía no está en tu cuenta. No se ha perdido nada: pulsa Mover a mi cuenta.",

  // app/NativeVersionGate.tsx
  "the App Store": "App Store",
  "Google Play": "Google Play",
  "Update Practice Lab": "Actualiza Practice Lab",
  "This version of Practice Lab Music is too old to keep working. Update it to the newest version to carry on practicing. Your tools, routines and progress are kept.":
    "Esta versión de Practice Lab Music es demasiado antigua para seguir funcionando. Actualízala a la versión más reciente para seguir practicando. Tus herramientas, rutinas y progreso se conservan.",
  "Open {store}": "Abrir {store}",
  "Open {store} on this phone, find Practice Lab Music and tap Update.":
    "Abre {store} en este teléfono, busca Practice Lab Music y toca Actualizar.",
  "Practice Lab Music {version} is out. Update it from {store} when you can.":
    "Ya salió Practice Lab Music {version}. Actualízala desde {store} cuando puedas.",
  Update: "Actualizar",
  Dismiss: "Cerrar",

  // app/PageBack.tsx
  Back: "Atrás",
  "Back to the previous page": "Volver a la página anterior",

  // app/PageErrorBoundary.tsx
  "Something went wrong": "Algo salió mal",
  "This page couldn't be shown. {reload} or go [back to the library](/).":
    "No se pudo mostrar esta página. {reload} o [vuelve a la biblioteca](/).",
  Reload: "Recargar",
  "Practice Lab was just updated": "Practice Lab se acaba de actualizar",
  "Loading the new version…": "Cargando la nueva versión…",
  "This page needs the new version. {reload} to get it; anything you were building carries on.":
    "Esta página necesita la nueva versión. {reload} para obtenerla; lo que estabas creando sigue en marcha.",

  // app/PagePlaceholder.tsx
  "Loading page…": "Cargando página…",

  // app/PageShare.tsx
  "Link copied": "Enlace copiado",
  "Couldn’t copy automatically": "No se pudo copiar automáticamente",
  "Share on {site}": "Compartir en {site}",
  "Text message": "Mensaje de texto",
  Email: "Correo",
  Share: "Compartir",
  "Share this page": "Compartir esta página",
  "Copy link": "Copiar enlace",
  "More sharing options": "Más opciones para compartir",
  "Page link": "Enlace de la página",

  // app/PageTip.tsx
  "Tip for this page": "Consejo para esta página",
  "Ask about this page": "Pregunta sobre esta página",
  "About this page: {title}": "Sobre esta página: {title}",
  "Works well with": "Combina bien con",
  "Ask about this page…": "Pregunta sobre esta página…",
  "Speak your question": "Di tu pregunta en voz alta",
  Ask: "Preguntar",
  "How everything fits together →": "Cómo encaja todo →",
  "Hide on this page": "Ocultar en esta página",
  "Turn tips off in [Settings](/settings#appearance).":
    "Desactiva los consejos en [Ajustes](/settings#appearance).",

  // app/PaidLimitNotice.tsx
  "Couldn't refund right now. Try again from Settings › Plan & billing, or report it below.":
    "No se pudo hacer el reembolso ahora. Vuelve a intentarlo desde Ajustes › Plan y facturación, o infórmalo abajo.",
  "Refunded {amount} to your card. Banks usually show it within 5–10 business days.":
    "Se reembolsaron {amount} a tu tarjeta. Los bancos suelen mostrarlo en 5–10 días hábiles.",
  "Your refund is on its way; we'll finish it by hand within 10 days.":
    "Tu reembolso está en camino; lo terminaremos a mano en un plazo de 10 días.",
  "We'll refund the rest by hand within 10 days.":
    "Reembolsaremos el resto a mano en un plazo de 10 días.",
  "Paid AI reached a limit": "La IA de pago llegó a un límite",
  "**Get a refund:** your unused purchased credits go straight back to your card, sales tax included.":
    "**Pide un reembolso:** tus créditos comprados sin usar vuelven directamente a tu tarjeta, impuestos incluidos.",
  "**Or report it:** tell us what you were doing, and we'll add **$5 of credits** (500) to your account once we've read it.":
    "**O infórmalo:** cuéntanos qué estabas haciendo y, cuando lo leamos, añadiremos **$5 en créditos** (500) a tu cuenta.",
  "Report it, get $5 of credits": "Infórmalo y recibe $5 en créditos",

  // app/PricingPage.tsx
  "Practicing on Practice Lab Music is free. An account adds free AI tool builds, and optional credit packs pay for more. Your own OpenRouter key is free and unlimited.":
    "Practicar en Practice Lab Music es gratis. Una cuenta añade creaciones gratis de herramientas con IA, y los paquetes de créditos opcionales pagan más. Tu propia clave de OpenRouter es gratis e ilimitada.",
  "{page} · Practice Lab Music": "{page} · Practice Lab Music",
  "Practicing is free. You only pay if you want more AI tool builds than your account's free ones, and you pay once, for credits that never expire.":
    "Practicar es gratis. Solo pagas si quieres más creaciones de herramientas con IA que las gratuitas de tu cuenta, y pagas una sola vez, por créditos que no caducan.",
  "Free, no account": "Gratis, sin cuenta",
  "Every built-in practice tool and template":
    "Todas las herramientas de práctica y plantillas incluidas",
  "The community library": "La biblioteca de la comunidad",
  "Routines, the practice calendar and recaps":
    "Rutinas, el calendario de práctica y los resúmenes",
  "Saved in this browser": "Guardado en este navegador",
  "AI tool builds with your own OpenRouter key (free AI needs an account)":
    "Creaciones de herramientas con IA con tu propia clave de OpenRouter (la IA gratis necesita una cuenta)",
  "Free account": "Cuenta gratuita",
  "Everything free, synced across your devices":
    "Todo lo gratuito, sincronizado entre tus dispositivos",
  "Free AI tool builds": "Creaciones gratis de herramientas con IA",
  "{count} free AI requests for lesson notes and the practice planner":
    "{count} solicitudes gratis de IA para notas de clase y el planificador de práctica",
  "Free AI requests for lesson notes and the practice planner":
    "Solicitudes gratis de IA para notas de clase y el planificador de práctica",
  "Free AI needs an account: once per account, while the shared free budget lasts":
    "La IA gratis necesita una cuenta: una vez por cuenta, mientras dure el presupuesto gratuito compartido",
  "Build a tool": "Crear una herramienta",
  "From {price}": "Desde {price}",
  "Pay once": "Pago único",
  "**{price}**: {credits} credits, about {builds} tool builds on {model}":
    "**{price}**: {credits} créditos, unas {builds} creaciones de herramientas con {model}",
  "Buy a pack of credits when your free builds run out":
    "Compra un paquete de créditos cuando se agoten tus creaciones gratis",
  "Any recommended model, at the effort you choose":
    "Cualquier modelo recomendado, con el esfuerzo que elijas",
  "Credits never expire": "Los créditos no caducan",
  "Good to know": "Conviene saber",
  "**Prices include sales tax** where it applies.":
    "**Los precios incluyen impuestos** cuando corresponde.",
  "**Credits take over from free AI.** When your free AI is used up or paused, AI requests use the credits you have. Your own OpenRouter key, if you added one, comes first.":
    "**Los créditos siguen a la IA gratis.** Cuando tu IA gratis se agota o está en pausa, las solicitudes de IA usan los créditos que tengas. Tu propia clave de OpenRouter, si añadiste una, va primero.",
  "**A build that fails costs nothing.** Automatic fixes are part of the same build. If your credits run out part-way, you pay for the part that was done, and can add credits to carry on.":
    "**Una creación que falla no cuesta nada.** Las correcciones automáticas forman parte de la misma creación. Si tus créditos se agotan a mitad, pagas la parte ya hecha y puedes añadir créditos para continuar.",
  "**Unused credits are refundable.** Ask in Settings and the unused part goes back to your card straight away. Deleting your account refunds them too.":
    "**Los créditos sin usar son reembolsables.** Pídelo en Ajustes y la parte sin usar vuelve a tu tarjeta al instante. Borrar tu cuenta también los reembolsa.",
  "**Your own OpenRouter key is free and unlimited.** Add it in Settings and you pay OpenRouter directly; Practice Lab charges nothing.":
    "**Tu propia clave de OpenRouter es gratis e ilimitada.** Añádela en Ajustes y pagas directamente a OpenRouter; Practice Lab no cobra nada.",
  "**No subscriptions.** Nothing renews.":
    "**Sin suscripciones.** Nada se renueva.",
  "**Credit packs are sold in the United States only for now.** Everything free works everywhere.":
    "**Por ahora, los paquetes de créditos solo se venden en Estados Unidos.** Todo lo gratuito funciona en cualquier lugar.",
  "Questions? [Get in touch](/about#contact), or read [how building a tool works](/guides/build-a-tool).":
    "¿Preguntas? [Escríbenos](/about#contact), o lee [cómo funciona crear una herramienta](/guides/build-a-tool).",

  // app/PromotionBanner.tsx
  "Give feedback": "Dar tu opinión",
  "Dismiss promotion": "Cerrar promoción",

  // app/RequestError.tsx
  "Abort and start": "Cancelar y empezar",

  // app/RetryNotice.tsx
  "Some of this page didn't load.": "Parte de esta página no se cargó.",
  "Try again": "Reintentar",

  // app/RewardFeedbackForm.tsx
  "Waiting to be read": "Pendiente de leer",
  "Used: credits added": "Usado: créditos añadidos",
  "Read, not used this time": "Leído, no usado esta vez",
  "Feedback rewards aren't set up on this copy of Practice Lab.":
    "Las recompensas por comentarios no están configuradas en esta copia de Practice Lab.",
  "Sign in first, so the credits reach your account.":
    "Inicia sesión primero para que los créditos lleguen a tu cuenta.",
  "Sign in again, then send.": "Vuelve a iniciar sesión y luego envía.",
  "Your feedback": "Tus comentarios",
  "Your account is attached so the credits reach you. Only the people who run Practice Lab read it; it isn't posted anywhere.":
    "Tu cuenta va adjunta para que los créditos te lleguen. Solo lo leen las personas que gestionan Practice Lab; no se publica en ningún sitio.",
  "Used: {count} credits added": "Usado: {count} créditos añadidos",
  "Credits you're given show in [Settings › Plan & billing](/settings#billing).":
    "Los créditos que recibes aparecen en [Ajustes › Plan y facturación](/settings#billing).",

  // app/SettingsPage.messages.ts
  "Settings | Practice Lab": "Ajustes | Practice Lab",
  "Your Practice Lab preferences.": "Tus preferencias de Practice Lab.",
  "Saved in this browser.": "Guardado en este navegador.",
  "Saved to your account, so they follow you to any device.":
    "Guardado en tu cuenta, así te acompaña en cualquier dispositivo.",
  "Changes save as you make them.": "Los cambios se guardan al hacerlos.",
  "← All settings": "← Todos los ajustes",
  "Want something else here? [Send feedback](/feedback).":
    "¿Quieres algo más aquí? [Envía tus comentarios](/feedback).",
  "Settings sections": "Secciones de ajustes",
  Account: "Cuenta",
  Practice: "Práctica",
  Appearance: "Apariencia",
  AI: "IA",
  "Instrument sounds": "Sonidos de instrumentos",
  Timing: "Tempo y pulso",
  "Beta features": "Funciones beta",
  Delete: "Borrar",
  "Blocked in the Community": "Bloqueados en la comunidad",
  "You don't see their tools, posts, ratings, reviews or comments. They aren't told.":
    "No ves sus herramientas, publicaciones, valoraciones, reseñas ni comentarios. No se les avisa.",
  Unblock: "Desbloquear",
  "Pages that are still being finished. Turn one on and it appears in the sidebar under More.":
    "Páginas que todavía se están terminando. Activa una y aparecerá en la barra lateral, en Más.",
  "Pages that are still being finished. Turn one on, then open it from here.":
    "Páginas que todavía se están terminando. Activa una y ábrela desde aquí.",
  "Open {page}": "Abrir {page}",
  Lessons: "Clases",
  "Notes and a practice plan from a lesson transcript.":
    "Notas y un plan de práctica a partir de la transcripción de una clase.",
  "Live lessons": "Clases en vivo",
  "Teach or take a lesson live, with video and a shared metronome.":
    "Da o toma una clase en vivo, con video y un metrónomo compartido.",
  "YouTube library": "Biblioteca de YouTube",
  "Save YouTube videos to loop, slow down and attach to lessons.":
    "Guarda videos de YouTube para repetirlos, ralentizarlos y adjuntarlos a clases.",
  Calendar: "Calendario",
  "Plan practice by the day and see what's due.":
    "Planifica la práctica por días y ve qué toca.",
  "You're using Practice Lab without an account.":
    "Estás usando Practice Lab sin cuenta.",
  "to keep your tools, lessons, routines and settings in your account and publish to the community.":
    "para guardar tus herramientas, clases, rutinas y ajustes en tu cuenta y publicar en la comunidad.",
  "Accounts aren't set up on this copy of Practice Lab, so everything stays in this browser.":
    "Las cuentas no están configuradas en esta copia de Practice Lab, así que todo se queda en este navegador.",
  "Your name and photo come from Apple or Google. Practice Lab doesn't keep a separate profile.":
    "Tu nombre y tu foto vienen de Apple o Google. Practice Lab no guarda un perfil aparte.",
  "Your name and photo come from Google. Practice Lab doesn't keep a separate profile.":
    "Tu nombre y tu foto vienen de Google. Practice Lab no guarda un perfil aparte.",
  "Delete your account…": "Borrar tu cuenta…",
  "Applies the next time a tool opens (reload a tool that's already open). A routine's own presets take precedence.":
    "Se aplica la próxima vez que se abra una herramienta (recarga una que ya esté abierta). Los ajustes propios de una rutina tienen prioridad.",
  "Each tool's own": "Según cada herramienta",
  "Usual tempo": "Tempo habitual",
  "Start at…": "Empezar en…",
  "Tempo in BPM": "Tempo en BPM",
  Clef: "Clave",
  Treble: "Sol",
  Bass: "Fa",
  Sound: "Sonido",
  Piano: "Piano",
  "Electric piano": "Piano eléctrico",
  Organ: "Órgano",
  "Nylon guitar": "Guitarra de nailon",
  Strings: "Cuerdas",
  Violin: "Violín",
  Flute: "Flauta",
  "Alto sax": "Saxo alto",
  "Routine timer": "Temporizador de rutinas",
  "Counts down to zero": "Cuenta atrás hasta cero",
  "Counts up": "Cuenta hacia arriba",
  "**No AI.** Hide every AI feature: building and changing tools with AI, lesson cleanup and the practice planner. Templates, your tools, routines, the calendar, lessons and the community all keep working, and you can still edit a tool's code by hand. Nothing is sent to an AI provider while this is on.":
    "**Sin IA.** Oculta todas las funciones de IA: crear y cambiar herramientas con IA, ordenar clases y el planificador de práctica. Las plantillas, tus herramientas, rutinas, el calendario, las clases y la comunidad siguen funcionando, y aún puedes editar a mano el código de una herramienta. Mientras esté activado, no se envía nada a ningún proveedor de IA.",
  "Applies to your next build, change or AI request. Nothing already built changes.":
    "Se aplica a tu próxima creación, cambio o solicitud de IA. Nada de lo ya creado cambia.",
  "Free AI is once per account and uses its own models. It does not reset each month: once it is used up, your credits are used if you have any. The model, planner model and effort below apply when your key or credits pay.":
    "La IA gratis es una vez por cuenta y usa sus propios modelos. No se renueva cada mes: cuando se agota, se usan tus créditos, si tienes. El modelo, el modelo del planificador y el esfuerzo de abajo se aplican cuando pagan tu clave o tus créditos.",
  "Your instrument": "Tu instrumento",
  "e.g. guitar, alto sax, voice": "p. ej., guitarra, saxo alto, voz",
  "Tell the AI about yourself": "Cuéntale a la IA sobre ti",
  "e.g. Intermediate player working on jazz standards. I read treble clef and prefer tab for guitar parts.":
    "p. ej., Nivel intermedio, trabajando estándares de jazz. Leo clave de sol y prefiero tablatura para las partes de guitarra.",
  "Added to every tool you build and every lesson you clean up. {left} characters left.":
    "Se añade a cada herramienta que creas y a cada clase que ordenas. Quedan {left} caracteres.",
  "OpenRouter key": "Clave de OpenRouter",
  "Your own AI key": "Tu propia clave de IA",
  Language: "Idioma",
  "Same as my device ({language})": "Igual que mi dispositivo ({language})",
  Theme: "Tema",
  Light: "Claro",
  Dark: "Oscuro",
  "Same as my device": "Igual que mi dispositivo",
  "Compact templates (a list instead of cards)":
    "Plantillas compactas (una lista en lugar de tarjetas)",
  "Page tips (the ? in the page's corner: what the page is for and what it works with)":
    "Consejos de página (el ? en la esquina de la página: para qué sirve y con qué funciona)",
  "Show the {count} you hid again":
    "Volver a mostrar los {count} que ocultaste",
  "[How Practice Lab fits together](/guides)":
    "[Cómo encaja todo en Practice Lab](/guides)",
  "Which recording each instrument plays in every tool. Only the one you pick is downloaded, the first time a tool plays that instrument.":
    "Qué grabación toca cada instrumento en todas las herramientas. Solo se descarga la que elijas, la primera vez que una herramienta toca ese instrumento.",
  "Choose the sounds": "Elegir los sonidos",
  "Loading the sounds…": "Cargando los sonidos…",
  "The list of sounds couldn't be loaded. Check your connection, then close and open this list again.":
    "No se pudo cargar la lista de sonidos. Revisa tu conexión y luego cierra y vuelve a abrir esta lista.",
  "{label} (default)": "{label} (predeterminado)",
  "Hear the {name}": "Escuchar: {name}",
  "Timing measurements": "Mediciones de latencia",
  "How late each of your speakers and headphones plays. Practice Lab measures it by itself, with a few chirps. Kept on this device only.":
    "Con cuánto retraso suena cada uno de tus altavoces y auriculares. Practice Lab lo mide por sí solo, con unos pitidos cortos. Se guarda solo en este dispositivo.",
  "Nothing measured yet. It happens the first time a rhythm tool listens to you on headphones.":
    "Aún no se ha medido nada. Ocurre la primera vez que una herramienta de ritmo te escucha con auriculares.",
  Forget: "Olvidar",
  "Forget the timing for {name}": "Olvidar la medición de {name}",
  "If a Looper recording or its count-in sounds wrong, copy this report and send it to us. It has timings and which microphone was used, never sound or names.":
    "Si una grabación del Looper o su cuenta de entrada suena mal, copia este informe y envíanoslo. Contiene tiempos y qué micrófono se usó, nunca sonido ni nombres.",
  "Copy the Looper sound report": "Copiar el informe de sonido del Looper",
  "Report copied. Paste it into a message.":
    "Informe copiado. Pégalo en un mensaje.",
  "The report couldn't be copied. Try again.":
    "No se pudo copiar el informe. Inténtalo de nuevo.",
  "My files": "Mis archivos",
  "Everything you save, sorted into folders: takes, tool files, MIDI and score files, and backups. They're also in the Files app.":
    "Todo lo que guardas, ordenado en carpetas: tomas, archivos de herramientas, archivos MIDI y de partituras, y copias de seguridad. También están en la app Archivos.",
  "Choose a folder on this device, and everything you save goes into it, sorted into folders: takes, tool files, MIDI and score files, and backups.":
    "Elige una carpeta en este dispositivo y todo lo que guardes irá ahí, ordenado en carpetas: tomas, archivos de herramientas, archivos MIDI y de partituras, y copias de seguridad.",
  "Connect your own cloud storage, such as {cloud}, and everything you save goes there, sorted into folders.":
    "Conecta tu propio almacenamiento en la nube, como {cloud}, y todo lo que guardes irá allí, ordenado en carpetas.",
  "Open My files": "Abrir Mis archivos",
  "Export everything": "Exportar todo",
  "One JSON file with every tool and version, saved progress, lessons and their scores, YouTube videos and playlists, routines, practice history and settings.":
    "Un archivo JSON con cada herramienta y versión, el progreso guardado, las clases y sus partituras, los videos y listas de YouTube, las rutinas, el historial de práctica y los ajustes.",
  Export: "Exportar",
  "Exporting…": "Exportando…",
  "Your export is downloading.": "Tu exportación se está descargando.",
  "Your export is in My files, in Backups.":
    "Tu exportación está en Mis archivos, en Copias de seguridad.",
  "Download your files": "Descarga tus archivos",
  "The {count} files Practice Lab keeps in this browser, which the export can't hold ({size}): files tools kept, takes and lesson recordings, as one zip. Import doesn't read the zip back; keep it as a copy.":
    {
      one: "El archivo que Practice Lab guarda en este navegador y que la exportación no puede incluir ({size}): archivos que guardaron las herramientas, tomas y grabaciones de clases, en un zip. Importar no lee el zip; guárdalo como copia.",
      other:
        "Los {count} archivos que Practice Lab guarda en este navegador y que la exportación no puede incluir ({size}): archivos que guardaron las herramientas, tomas y grabaciones de clases, en un zip. Importar no lee el zip; guárdalo como copia.",
    },
  "Download files (.zip)": "Descargar archivos (.zip)",
  "Gathering your files…": "Reuniendo tus archivos…",
  "Your files are downloading.": "Tus archivos se están descargando.",
  "Your files are in My files, in Backups.":
    "Tus archivos están en Mis archivos, en Copias de seguridad.",
  "Import an export": "Importar una exportación",
  "Adds what's in the file, except its settings. Tools whose id you already use come in as copies; lessons and routines you already have are skipped.":
    "Añade lo que hay en el archivo, menos los ajustes. Las herramientas cuyo id ya usas entran como copias; las clases y rutinas que ya tienes se omiten.",
  "Import file": "Importar archivo",
  "Reading the file…": "Leyendo el archivo…",
  "Imported {tools} tools, {lessons} lessons, {routines} routines, {sessions} sessions, {weeks} planned weeks, {videos} YouTube videos and {playlists} playlists ({skipped} already here, skipped).":
    "Se importaron {tools} herramientas, {lessons} clases, {routines} rutinas, {sessions} sesiones, {weeks} semanas planificadas, {videos} videos de YouTube y {playlists} listas ({skipped} ya estaban, omitidos).",
  "Imported {tools} tools, {lessons} lessons, {routines} routines, {sessions} sessions, {weeks} planned weeks, {videos} YouTube videos and {playlists} playlists.":
    "Se importaron {tools} herramientas, {lessons} clases, {routines} rutinas, {sessions} sesiones, {weeks} semanas planificadas, {videos} videos de YouTube y {playlists} listas.",
  "Clear this device": "Limpiar este dispositivo",
  "Removes what this browser kept from before you signed in (after moving it into your account, you won't need it).":
    "Quita lo que este navegador guardaba de antes de que iniciaras sesión (después de pasarlo a tu cuenta, ya no lo necesitas).",
  "Clear device data": "Limpiar datos del dispositivo",
  "Clear this device's guest data?":
    "¿Limpiar los datos de invitado de este dispositivo?",
  "This removes {tools} tools, {lessons} lessons, {routines} routines, {passages} saved passages, {videos} YouTube videos and {playlists} playlists that this browser kept before you signed in. The practice history, calendar, saved scores, and your tools' setups and progress from then go too. It can't be undone.":
    "Esto quita {tools} herramientas, {lessons} clases, {routines} rutinas, {passages} pasajes guardados, {videos} videos de YouTube y {playlists} listas que este navegador guardaba antes de que iniciaras sesión. También se borran el historial de práctica, el calendario, las partituras guardadas y las configuraciones y el progreso de tus herramientas de entonces. No se puede deshacer.",
  "Clearing…": "Limpiando…",
  "Cleared this device's guest data.":
    "Se limpiaron los datos de invitado de este dispositivo.",
  "These can't be undone. Each one asks first and says exactly what goes.":
    "Esto no se puede deshacer. Cada opción pregunta antes y dice exactamente qué se borra.",
  "Delete in bulk": "Borrar en bloque",
  "Clear one area and keep the rest.": "Limpia un área y conserva el resto.",
  "all your tools and their saved progress":
    "todas tus herramientas y su progreso guardado",
  "Delete all tools": "Borrar todas las herramientas",
  "all your lessons": "todas tus clases",
  "Delete all lessons": "Borrar todas las clases",
  "all your routines, practice history and calendar":
    "todas tus rutinas, tu historial de práctica y tu calendario",
  "Delete all routines": "Borrar todas las rutinas",
  "This deletes {what} from this browser. It can't be undone. Export first if you might want it back.":
    "Esto borra {what} de este navegador. No se puede deshacer. Exporta antes si quizá lo quieras recuperar.",
  "This deletes {what} from your account on every device. It can't be undone. Export first if you might want it back.":
    "Esto borra {what} de tu cuenta en todos los dispositivos. No se puede deshacer. Exporta antes si quizá lo quieras recuperar.",
  "Deleting…": "Borrando…",
  "Deleted {what}.": "Se borraron {what}.",
  "Delete your account": "Borrar tu cuenta",
  "Removes the account and everything in it. Tools you published to the Community stay up, without your name.":
    "Elimina la cuenta y todo lo que contiene. Las herramientas que publicaste en la comunidad siguen disponibles, sin tu nombre.",
  "Delete account…": "Borrar cuenta…",
  "Delete your account?": "¿Borrar tu cuenta?",
  "This deletes your account and everything in it:":
    "Esto borra tu cuenta y todo lo que contiene:",
  "{tools} tools with all their versions and saved progress":
    "{tools} herramientas con todas sus versiones y su progreso guardado",
  "{lessons} lessons, {routines} routines and {sessions} practice sessions":
    "{lessons} clases, {routines} rutinas y {sessions} sesiones de práctica",
  "{videos} saved YouTube videos and {playlists} playlists":
    "{videos} videos de YouTube guardados y {playlists} listas",
  "Your settings, and the ratings and reviews you wrote in the Community":
    "Tus ajustes, y las valoraciones y reseñas que escribiste en la comunidad",
  "Routines you shared with students (their links stop working) and the recaps sent back":
    "Las rutinas que compartiste con alumnos (sus enlaces dejan de funcionar) y los resúmenes que te enviaron",
  "Recaps you sent to a teacher, and live lessons you hosted":
    "Los resúmenes que enviaste a un profesor y las clases en vivo que organizaste",
  "Your public profile and posts, with the comments on them":
    "Tu perfil público y tus publicaciones, con sus comentarios",
  "Tools you published to the Community stay up, shown as by a “Former member”: your name and account are taken off them. To take a tool down, unpublish it before you delete your account.":
    "Las herramientas que publicaste en la comunidad siguen disponibles, como de un «Antiguo miembro»: se les quitan tu nombre y tu cuenta. Para retirar una herramienta, despublícala antes de borrar tu cuenta.",
  "Comments you wrote on other people's posts stay, shown as by a “Deleted user”.":
    "Los comentarios que escribiste en publicaciones de otras personas se quedan, como de un «Usuario eliminado».",
  "Google may ask you to sign in again first. Nothing is deleted until you do.":
    "Puede que Google te pida volver a iniciar sesión primero. No se borra nada hasta que lo hagas.",
  "It can't be undone. Your OpenRouter key stays in this browser until you remove it.":
    "No se puede deshacer. Tu clave de OpenRouter se queda en este navegador hasta que la quites.",
  "Any unused credits you bought are refunded to the card you paid with.":
    "Los créditos que compraste y no usaste se reembolsan a la tarjeta con la que pagaste.",
  "You'll be asked to sign in again first. Nothing is deleted until you do.":
    "Primero se te pedirá volver a iniciar sesión. No se borra nada hasta que lo hagas.",
  "It can't be undone.": "No se puede deshacer.",
  "Delete my account": "Borrar mi cuenta",
  DELETE: "BORRAR",
  "Deleting your account…": "Borrando tu cuenta…",
  "Your account was deleted.": "Se borró tu cuenta.",
  "Your plan, credits, purchases and refunds":
    "Tu plan, créditos, compras y reembolsos",
  "Something went wrong: {message}": "Algo salió mal: {message}",
  "Build {commit}, {date}": "Compilación {commit}, {date}",
  "Build {commit}": "Compilación {commit}",

  // app/SettingsPage.tsx
  Someone: "Alguien",

  // app/Sidebar.tsx
  "Close menu": "Cerrar menú",
  "Open menu": "Abrir menú",
  Main: "Principal",
  "More beta features": "Más funciones beta",
  "Turn on Calendar, Lessons and more": "Activa Calendario, Clases y más",
  Feedback: "Comentarios",
  "Switch between light, dark and your system's setting":
    "Cambiar entre claro, oscuro y el ajuste de tu sistema",
  "Theme: Auto": "Tema: automático",
  "Theme: Dark": "Tema: oscuro",
  "Theme: Light": "Tema: claro",

  // app/SignInCard.tsx
  "Build your first tool": "Crea tu primera herramienta",
  "Free AI needs an account. Sign in to get {count} free AI tool builds. What you've already saved on this device comes with you once you press Move to my account on the home page. Or build without signing in, using your own OpenRouter key.":
    {
      one: "La IA gratis necesita una cuenta. Inicia sesión para obtener {count} creación gratis de herramientas con IA. Lo que ya guardaste en este dispositivo viene contigo cuando pulses «Mover a mi cuenta» en la página de inicio. O crea sin iniciar sesión, con tu propia clave de OpenRouter.",
      other:
        "La IA gratis necesita una cuenta. Inicia sesión para obtener {count} creaciones gratis de herramientas con IA. Lo que ya guardaste en este dispositivo viene contigo cuando pulses «Mover a mi cuenta» en la página de inicio. O crea sin iniciar sesión, con tu propia clave de OpenRouter.",
    },
  "Free AI needs an account. Sign in to get free AI tool builds. What you've already saved on this device comes with you once you press Move to my account on the home page. Or build without signing in, using your own OpenRouter key.":
    "La IA gratis necesita una cuenta. Inicia sesión para obtener creaciones gratis de herramientas con IA. Lo que ya guardaste en este dispositivo viene contigo cuando pulses «Mover a mi cuenta» en la página de inicio. O crea sin iniciar sesión, con tu propia clave de OpenRouter.",
  "Use my own OpenRouter key": "Usar mi propia clave de OpenRouter",

  // app/SignInChooser.tsx
  "Your tools, lessons and routines follow you to your other devices. Already use Practice Lab on the website? Sign in the same way you did there.":
    "Tus herramientas, clases y rutinas te siguen a tus otros dispositivos. ¿Ya usas Practice Lab en el sitio web? Inicia sesión del mismo modo que allí.",
  "Sign in with Apple": "Iniciar sesión con Apple",
  "Not now": "Ahora no",

  // app/SignInNudge.tsx
  "Keep this on all your devices:": "Tenlo en todos tus dispositivos:",

  // app/StartPage.tsx
  "Pick tools": "Elige herramientas",
  "Ready to play": "Listas para tocar",
  "Make a routine": "Crea una rutina",
  "Minutes for each tool": "Minutos para cada herramienta",
  "Plan your week": "Planifica tu semana",
  "Routines on your days": "Rutinas en tus días",
  Play: "Practicar",
  "Timed and logged": "Con temporizador y registro",
  "Add more": "Añade más",
  "From the community": "De la comunidad",
  "Build your own": "Crea la tuya",
  "Describe it, AI makes it": "Descríbela y la IA la crea",
  "With a timer": "Con temporizador",
  "How it fits together": "Cómo encaja todo",
  "Beta features are on": "Las funciones beta están activadas",
  "There's more in beta": "Hay más en beta",
  "Calendar, lessons and a YouTube library.":
    "Calendario, clases y una biblioteca de YouTube.",
  "Calendar, lessons, live lessons and a YouTube library.":
    "Calendario, clases, clases en vivo y una biblioteca de YouTube.",
  "Change in Settings": "Cambiar en Ajustes",
  "Test beta features": "Probar funciones beta",
  "Where should I start?": "¿Por dónde empiezo?",
  "Sign in to use this: it shares things with other people.":
    "Inicia sesión para usar esto: comparte cosas con otras personas.",
  "Needs an account.": "Necesita una cuenta.",
  "Without an account everything is kept in this browser. **Sign in** (in the menu) to keep it in your account, use it on other devices, publish to the community and have live lessons.":
    "Sin cuenta, todo se guarda en este navegador. **Inicia sesión** (en el menú) para guardarlo en tu cuenta, usarlo en otros dispositivos, publicar en la comunidad y tener clases en vivo.",
  "[Settings](/settings) apply everywhere: default tempo, sound and clef for tools, the routine timer and the theme.":
    "Los [Ajustes](/settings) se aplican en todas partes: tempo, sonido y clave predeterminados para las herramientas, el temporizador de rutinas y el tema.",
  "[Settings](/settings) apply everywhere: default tempo, sound and clef for tools, the routine timer, your instrument for AI and the theme.":
    "Los [Ajustes](/settings) se aplican en todas partes: tempo, sonido y clave predeterminados para las herramientas, el temporizador de rutinas, tu instrumento para la IA y el tema.",
  "AI is off. Everything here works without it; turn it back on in [Settings](/settings#ai) any time.":
    "La IA está desactivada. Todo funciona sin ella; puedes volver a activarla en [Ajustes](/settings#ai) cuando quieras.",
  "Rather not use AI? Turn on [No AI](/settings#ai) and the site works without any AI features.":
    "¿Prefieres no usar IA? Activa [Sin IA](/settings#ai) y el sitio funcionará sin ninguna función de IA.",
  "The **?** in the top-right corner of each page says what it's for and what it works with. You can turn these off in Settings.":
    "El **?** en la esquina superior derecha de cada página explica para qué sirve y con qué funciona. Puedes desactivarlos en Ajustes.",

  // app/TabBar.tsx
  Tabs: "Pestañas",

  // app/ToolMemory.tsx
  "{count} items": { one: "{count} elemento", other: "{count} elementos" },
  "{size} of files on this device": "{size} de archivos en este dispositivo",
  "A community tool": "Una herramienta de la comunidad",
  "Delete what {name} keeps?": "¿Borrar lo que guarda {name}?",
  "{summary}. This can't be undone.": "{summary}. Esto no se puede deshacer.",
  'Couldn\'t delete "{title}".': "No se pudo eliminar «{title}».",
  "Kept by tools": "Guardado por las herramientas",
  "Things tools keep for you between visits, like saved riffs and scores you opened.":
    "Lo que las herramientas guardan para ti entre visitas, como riffs guardados y partituras que abriste.",
  "They're on this device; sign in to keep the names and notes with your account.":
    "Está en este dispositivo; inicia sesión para guardar los nombres y notas en tu cuenta.",
  "Names and notes follow your account; files stay on the device you added them on.":
    "Los nombres y notas siguen a tu cuenta; los archivos se quedan en el dispositivo donde los añadiste.",
  "Nothing yet.": "Nada todavía.",
  "Delete what {name} keeps": "Borrar lo que guarda {name}",

  // app/UndoMessage.tsx
  "Couldn't bring it back.": "No se pudo recuperar.",
  Undo: "Deshacer",

  // app/UpdateBanner.tsx
  "Practice Lab was just updated. Reload to get the new version; anything you were building carries on.":
    "Practice Lab se acaba de actualizar. Recarga para obtener la nueva versión; lo que estabas creando sigue en marcha.",
  "A new version of Practice Lab is available.":
    "Hay una nueva versión de Practice Lab.",

  // app/action.tsx
  "Couldn't sign out.": "No se pudo cerrar la sesión.",

  // app/ai-progress.ts
  Low: "Bajo",
  Medium: "Medio",
  High: "Alto",
  "Low effort": "Esfuerzo bajo",
  "Medium effort": "Esfuerzo medio",
  "High effort": "Esfuerzo alto",
  "{model} at low effort": "{model} con esfuerzo bajo",
  "{model} at medium effort": "{model} con esfuerzo medio",
  "{model} at high effort": "{model} con esfuerzo alto",
  "Starting…": "Empezando…",
  "{count} seconds": { one: "{count} segundo", other: "{count} segundos" },
  "{count} minutes": { one: "{count} minuto", other: "{count} minutos" },
  "{thousands}k characters written": "{thousands} mil caracteres escritos",
  "Thinking before writing": "Pensando antes de escribir",
  "Nothing new from the AI for {time}. Long requests can go quiet while the model thinks. You can keep waiting, or cancel and try again.":
    "Nada nuevo de la IA desde hace {time}. Las solicitudes largas pueden quedarse en silencio mientras el modelo piensa. Puedes seguir esperando, o cancelar y volver a intentarlo.",
  "Auto couldn't choose this time, so {model} is used.":
    "Auto no pudo elegir esta vez, así que se usa {model}.",
  "Auto chose {model}: {reason}": "Auto eligió {model}: {reason}",

  // app/ai.tsx
  "Free AI is paused for your account because several of your free requests ended without a result. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep going. If something's wrong, send feedback.":
    "La IA gratis está en pausa en tu cuenta porque varias de tus solicitudes gratuitas terminaron sin resultado. Compra créditos en Ajustes › Plan y facturación, o añade tu propia clave de OpenRouter para continuar. Si algo va mal, envía comentarios.",
  "Free AI is paused for your account because several of your free requests ended without a result. Add your own OpenRouter key to keep going, or send feedback if something's wrong.":
    "La IA gratis está en pausa en tu cuenta porque varias de tus solicitudes gratuitas terminaron sin resultado. Añade tu propia clave de OpenRouter para continuar, o envía comentarios si algo va mal.",
  "Add your OpenRouter key in Options.":
    "Añade tu clave de OpenRouter en Opciones.",
  "Paid credits can't cover a request right now. Buy credits in Settings › Plan & billing, or add your own OpenRouter key.":
    "Los créditos de pago no alcanzan para una solicitud ahora mismo. Compra créditos en Ajustes › Plan y facturación, o añade tu propia clave de OpenRouter.",
  "Paid credits can't cover a request right now. Add your own OpenRouter key.":
    "Los créditos de pago no alcanzan para una solicitud ahora mismo. Añade tu propia clave de OpenRouter.",
  "Your free AI allowance couldn't be checked. {reason}":
    "No se pudo comprobar tu IA gratuita. {reason}",
  "Other people have used up this month's shared free-AI budget. It comes back on {date}. Your own free allowance does not reset. Until then, use your key or paid credits.":
    "Otras personas ya agotaron el presupuesto compartido de IA gratis de este mes. Vuelve el {date}. Tu propio cupo gratuito no se renueva. Hasta entonces, usa tu clave o créditos de pago.",
  "You've used your {count} free tool builds and their fixes. They're once per account and don't come back. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep building.":
    "Ya usaste tus {count} creaciones gratis de herramientas y sus correcciones. Son una vez por cuenta y no vuelven. Compra créditos en Ajustes › Plan y facturación, o añade tu propia clave de OpenRouter para seguir creando.",
  "You've used your {count} free tool builds and their fixes. They're once per account and don't come back. Add your own OpenRouter key to keep building.":
    "Ya usaste tus {count} creaciones gratis de herramientas y sus correcciones. Son una vez por cuenta y no vuelven. Añade tu propia clave de OpenRouter para seguir creando.",
  "Free AI needs an account. Sign in to get {count} free AI tool builds, or add your own OpenRouter key (no sign-in needed).":
    "La IA gratis necesita una cuenta. Inicia sesión para obtener {count} creaciones gratis de herramientas con IA, o añade tu propia clave de OpenRouter (sin iniciar sesión).",
  "You've used your {count} free AI requests for lesson notes and the planner. They're once per account and don't come back. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep using them.":
    "Ya usaste tus {count} solicitudes gratis de IA para notas de clase y el planificador. Son una vez por cuenta y no vuelven. Compra créditos en Ajustes › Plan y facturación, o añade tu propia clave de OpenRouter para seguir usándolos.",
  "You've used your {count} free AI requests for lesson notes and the planner. They're once per account and don't come back. Add your own OpenRouter key to keep using them.":
    "Ya usaste tus {count} solicitudes gratis de IA para notas de clase y el planificador. Son una vez por cuenta y no vuelven. Añade tu propia clave de OpenRouter para seguir usándolos.",
  "Free AI needs an account. Sign in to get {count} free AI requests for lesson notes and the planner, or add your own OpenRouter key (no sign-in needed).":
    "La IA gratis necesita una cuenta. Inicia sesión para obtener {count} solicitudes gratis de IA para notas de clase y el planificador, o añade tu propia clave de OpenRouter (sin iniciar sesión).",

  // app/free-ai.tsx
  "the first {count} on {model}": "las primeras {count} con {model}",
  "then {count} on {model}": "luego {count} con {model}",
  "{count} free AI tool builds on {model}": {
    one: "{count} creación gratis de herramienta con IA en {model}",
    other: "{count} creaciones gratis de herramientas con IA en {model}",
  },
  "{count} free AI tool builds: {models}": {
    one: "{count} creación gratis de herramienta con IA: {models}",
    other: "{count} creaciones gratis de herramientas con IA: {models}",
  },
  "Every account gets {count} free AI tool builds on {model}. Building or changing a tool counts as one.":
    {
      one: "Cada cuenta recibe {count} creación gratis de herramienta con IA en {model}. Crear o cambiar una herramienta cuenta como una.",
      other:
        "Cada cuenta recibe {count} creaciones gratis de herramientas con IA en {model}. Crear o cambiar una herramienta cuenta como una.",
    },
  "Every account gets {count} free AI tool builds: {models}. Building or changing a tool counts as one.":
    {
      one: "Cada cuenta recibe {count} creación gratis de herramienta con IA: {models}. Crear o cambiar una herramienta cuenta como una.",
      other:
        "Cada cuenta recibe {count} creaciones gratis de herramientas con IA: {models}. Crear o cambiar una herramienta cuenta como una.",
    },
  "Free AI needs an account: sign in with Google to use it. Without signing in, you can still build with your own OpenRouter key.":
    "La IA gratis necesita una cuenta: inicia sesión con Google para usarla. Sin iniciar sesión, puedes crear con tu propia clave de OpenRouter.",
  "Fixing errors in a tool the free AI made for you is free: {count} fixes per build, on the model that built it. Fixing any other tool (a template, or one you've edited) counts as a build.":
    "Corregir errores en una herramienta que te hizo la IA gratis es gratis: {count} correcciones por creación, con el modelo que la creó. Corregir cualquier otra herramienta (una plantilla, o una que hayas editado) cuenta como una creación.",
  "You also get {count} free AI requests for lesson notes and the practice planner, where AI picks the model for each one. They don't cover building: after your free builds, build with paid credits (packs from $5) or your own OpenRouter key.":
    "También recibes {count} solicitudes gratis de IA para notas de clase y el planificador de práctica, en las que la IA elige el modelo cada vez. No sirven para crear: después de tus creaciones gratis, crea con créditos de pago (paquetes desde $5) o con tu propia clave de OpenRouter.",
  "Requests that fail don't use up anything, but after several, free AI pauses for your account.":
    "Las solicitudes que fallan no gastan nada, pero después de varias, la IA gratis se pausa en tu cuenta.",
  "Your free builds and requests are once per account. They do not come back next month, or ever.":
    "Tus creaciones y solicitudes gratis son una vez por cuenta. No vuelven el mes que viene ni nunca.",
  "Free AI chooses the model, whatever you pick. Practice Lab pays for it from a monthly budget shared by everyone. That shared budget can come back next month for people who still have their own allowance. To choose the model yourself, use Options and pick your key or paid credits.":
    "La IA gratis elige el modelo, elijas lo que elijas. Practice Lab la paga con un presupuesto mensual compartido por todos. Ese presupuesto compartido puede volver el mes siguiente para quienes aún tengan su propio cupo. Para elegir tú el modelo, ve a Opciones y elige tu clave o créditos de pago.",
  "You have {count} free AI tool builds left,": {
    one: "Te queda {count} creación gratis de herramienta con IA",
    other: "Te quedan {count} creaciones gratis de herramientas con IA",
  },
  "and {count} free AI requests for lessons and the planner.": {
    one: "y {count} solicitud gratis de IA para clases y el planificador.",
    other: "y {count} solicitudes gratis de IA para clases y el planificador.",
  },
  "How free AI works": "Cómo funciona la IA gratis",
  "Building tools": "Crear herramientas",
  "Lesson notes and the planner": "Las notas de clase y el planificador",
  "Uses your OpenRouter key: you pay OpenRouter for each request, at the model you choose.":
    "Usa tu clave de OpenRouter: pagas a OpenRouter cada solicitud, según el modelo que elijas.",
  "Uses this server's OpenRouter key.":
    "Usa la clave de OpenRouter de este servidor.",
  "Uses your paid credits, at the model and effort in Options. [Plan & billing](/settings#billing) shows what's left.":
    "Usa tus créditos de pago, con el modelo y el esfuerzo de Opciones. [Plan y facturación](/settings#billing) muestra lo que te queda.",
  "Your free AI is used up, so this uses your credits. [Plan & billing](/settings#billing) shows what's left.":
    "Ya agotaste tu IA gratis, así que esto usa tus créditos. [Plan y facturación](/settings#billing) muestra lo que te queda.",
  "Free build: {left} of {limit} left. Fixing a tool the free AI made is free ({fixes} per build).":
    "Creación gratis: quedan {left} de {limit}. Corregir una herramienta hecha por la IA gratis es gratis ({fixes} por creación).",
  "Your {limit} free tool builds are used. Fixing errors in them stays free ({left} left); for a new build or a change, buy credits or {addKey}.":
    "Ya usaste tus {limit} creaciones gratis. Corregir sus errores sigue siendo gratis (quedan {left}); para crear o cambiar algo, compra créditos o {addKey}.",
  "add your own key": "añade tu propia clave",
  "Free AI request: {left} of {limit} left for lesson notes and the planner.":
    "Solicitud gratis de IA: quedan {left} de {limit} para notas de clase y el planificador.",
  "{what} needs an OpenRouter API key.":
    "{what} necesita una clave de API de OpenRouter.",
  "Add a key": "Añadir una clave",
  "Uses your paid credits": "Usa tus créditos de pago",
  "{left} of {limit} free tool builds left":
    "Quedan {left} de {limit} creaciones gratis",
  "Your {limit} free tool builds are used":
    "Ya usaste tus {limit} creaciones gratis",
  "[Buy credits](/settings#billing) to keep building":
    "[Compra créditos](/settings#billing) para seguir creando",
  "{left} of {limit} free AI requests left":
    "Quedan {left} de {limit} solicitudes gratis de IA",
  "Your free AI is used up, so building uses your credits":
    "Ya agotaste tu IA gratis, así que crear usa tus créditos",
  "{signIn} to get {count} free AI tool builds, or {addKey}.": {
    one: "{signIn} para obtener {count} creación gratis de herramienta con IA, o {addKey}.",
    other:
      "{signIn} para obtener {count} creaciones gratis de herramientas con IA, o {addKey}.",
  },
  "{signIn} to get free AI tool builds, or {addKey}.":
    "{signIn} para obtener creaciones gratis de herramientas con IA, o {addKey}.",
  "Building tools needs an OpenRouter key.":
    "Crear herramientas necesita una clave de OpenRouter.",
  "You've used all your free AI. Buy credits in {billing}, or {addKey}.":
    "Ya usaste toda tu IA gratis. Compra créditos en {billing}, o {addKey}.",
  "You've used all your free AI. {addKey} to keep building.":
    "Ya usaste toda tu IA gratis. {addKey} para seguir creando.",
  "Add your own key": "Añade tu propia clave",

  // app/leave-warning.tsx
  "Leave without saving?": "¿Salir sin guardar?",
  "You have changes that aren't saved. If you leave now, you'll lose them.":
    "Tienes cambios sin guardar. Si sales ahora, los perderás.",
  Leave: "Salir",

  // app/load-state.ts
  "You're offline. Connect to the internet, then try again.":
    "No tienes conexión. Conéctate a internet y vuelve a intentarlo.",
  "Practice Lab couldn't be reached. Check your connection, then try again.":
    "No se pudo conectar con Practice Lab. Revisa tu conexión y vuelve a intentarlo.",
  "You don't have access to this. It may be private, or you may need to sign in.":
    "No tienes acceso a esto. Puede que sea privado o que tengas que iniciar sesión.",
  "Practice Lab is busy right now. Wait a minute, then try again.":
    "Practice Lab está muy ocupado ahora. Espera un minuto y vuelve a intentarlo.",
  "This device's storage didn't answer. Try again; if it keeps happening, reload the page.":
    "El almacenamiento de este dispositivo no respondió. Vuelve a intentarlo; si sigue pasando, recarga la página.",
  "Something went wrong on our side. Try again; if it keeps happening, reload the page.":
    "Algo falló de nuestro lado. Vuelve a intentarlo; si sigue pasando, recarga la página.",

  // app/load.tsx
  "This is taking longer than it should.":
    "Esto está tardando más de lo normal.",
  "Check your connection, then press Try again.":
    "Revisa tu conexión y pulsa Reintentar.",
  "This page didn't load": "Esta página no se cargó",
  "Back to the library": "Volver a la biblioteca",
  "Not found": "Página no encontrada",
  "That page doesn't exist.": "Esa página no existe.",

  // app/move-to-account.tsx
  "Moving…": "Moviendo…",
  "Moving tool {done} of {total}…":
    "Moviendo la herramienta {done} de {total}…",
  "Couldn't move everything: {error}": "No se pudo mover todo: {error}",
  "Move to my account": "Mover a mi cuenta",
  "{count} items are saved only on this device from before you signed in.": {
    one: "{count} elemento está guardado solo en este dispositivo, de antes de que iniciaras sesión.",
    other:
      "{count} elementos están guardados solo en este dispositivo, de antes de que iniciaras sesión.",
  },

  // app/nav.ts
  "tab\u0004My files": "Archivos",
  Library: "Biblioteca",
  Community: "Comunidad",
  "Your tools": "Tus herramientas",
  Discover: "Descubrir",

  // app/offline.ts
  "Offline. Templates and your saved tools still work.":
    "Sin conexión. Las plantillas y tus herramientas guardadas siguen funcionando.",
  "{feature} needs a connection. Templates and your saved tools still work offline.":
    "{feature} necesita conexión. Las plantillas y tus herramientas guardadas funcionan sin conexión.",
  "This page needs a connection. It opens by itself when you're back online.":
    "Esta página necesita conexión. Se abre sola cuando vuelvas a tener internet.",
  "This part needs a connection. Reload when you're back online to open it.":
    "Esta parte necesita conexión. Recarga cuando vuelvas a tener internet para abrirla.",
  "Signing in needs a connection. You can keep practising without an account.":
    "Iniciar sesión necesita conexión. Puedes seguir practicando sin cuenta.",

  // app/public-feedback.ts
  "The form service answered {status}.":
    "El servicio del formulario respondió {status}.",
  "The email couldn't be sent.": "No se pudo enviar el correo.",
  "The public issue couldn't be filed.":
    "No se pudo registrar el issue público.",

  // app/sign-in-error.ts
  "Google can't sign you in inside another app. Open this page in Safari or Chrome, then press Sign in there.":
    "Google no permite iniciar sesión dentro de otra app. Abre esta página en Safari o Chrome e inicia sesión allí.",
  "Your browser blocked the sign-in window. Allow pop-ups for this site, then press Sign in again.":
    "Tu navegador bloqueó la ventana de inicio de sesión. Permite las ventanas emergentes para este sitio y vuelve a pulsar Iniciar sesión.",
  "Couldn't reach Google to sign in. Check your connection and try again.":
    "No se pudo conectar con Google para iniciar sesión. Revisa tu conexión y vuelve a intentarlo.",
  "Google sign-in isn't enabled for this project yet.":
    "El inicio de sesión con Google aún no está activado en este proyecto.",
  "Signing in isn't available in this version of the app yet.":
    "Iniciar sesión aún no está disponible en esta versión de la app.",
  "This address isn't allowed to sign in. Add it under Authentication → Settings → Authorized domains.":
    "Esta dirección no tiene permiso para iniciar sesión. Añádela en Authentication → Settings → Authorized domains.",
  "Sign-in didn't work. Please try again.":
    "No se pudo iniciar sesión. Vuelve a intentarlo.",

  // calendar/CalendarPage.tsx
  'Removed "{title}" from {day}.': 'Se quitó "{title}" del {day}.',

  // calendar/DayCard.tsx
  "Routine no longer available": "Rutina ya no disponible",

  // community/CommunityPage.tsx
  "Community tools | Practice Lab":
    "Herramientas de la comunidad | Practice Lab",
  "Free practice tools built and shared by other musicians. Filter by instrument and level, play one in your browser, or copy it and change it.":
    "Herramientas de práctica gratuitas creadas y compartidas por otros músicos. Filtra por instrumento y nivel, usa una en tu navegador o cópiala y cámbiala.",
  'Take "{title}" out of the community?': "¿Retirar «{title}» de la comunidad?",
  "Ratings stay attached in case you publish it again.":
    "Las valoraciones se conservan por si la vuelves a publicar.",
  Unpublish: "Retirar de la comunidad",
  'Couldn\'t unpublish "{title}".':
    "No se pudo retirar «{title}» de la comunidad.",
  "Couldn't add it to your library.": "No se pudo añadir a tu biblioteca.",
  "Practice tools other musicians built and shared.":
    "Herramientas de práctica que otros músicos crearon y compartieron.",
  "Open one and practice, or add a copy to your library.":
    "Abre una y practica, o añade una copia a tu biblioteca.",
  "Accounts aren't set up here, so this catalog lives on this device.":
    "Aquí no hay cuentas configuradas, así que este catálogo vive en este dispositivo.",
  "Publish one of your tools": "Publica una de tus herramientas",
  "Search community tools": "Buscar herramientas de la comunidad",
  "Search: intervals, swing, bass clef…":
    "Buscar: intervalos, swing, clave de fa…",
  Category: "Categoría",
  "All categories": "Todas las categorías",
  "More filters": "Más filtros",
  Instrument: "Instrumento",
  "Any instrument": "Cualquier instrumento",
  Level: "Nivel",
  "Any level": "Cualquier nivel",
  Sort: "Ordenar",
  Newest: "Más recientes",
  "Top rated": "Mejor valoradas",
  "The community didn't load.": "La comunidad no se cargó.",
  "No tools here yet. Check back soon.":
    "Todavía no hay herramientas aquí. Vuelve pronto.",
  "Nobody has published a tool yet. Open one of [your tools](/tools) and choose **Publish to community** to be the first.":
    "Nadie ha publicado una herramienta todavía. Abre una de [tus herramientas](/tools) y elige **Publicar en la comunidad** para ser el primero.",
  "No tools match.": "Ninguna herramienta coincide.",
  "{count} tools match · {order}": {
    one: "{count} herramienta coincide · {order}",
    other: "{count} herramientas coinciden · {order}",
  },
  "top rated first": "mejor valoradas primero",
  "newest first": "más recientes primero",
  "{count} tools · {order}": {
    one: "{count} herramienta · {order}",
    other: "{count} herramientas · {order}",
  },
  '"{title}" isn\'t published any more.': "«{title}» ya no está publicada.",
  "Show more ({count} more)": "Mostrar más ({count} más)",
  Yours: "Tuya",
  "by {name} · v{version} · {time}": "de {name} · v{version} · {time}",
  you: "ti",
  "Manage {title}": "Gestionar {title}",
  "Edit your original": "Editar tu original",
  "Unpublishing…": "Retirando…",
  "Add {title} to my library": "Añadir {title} a mi biblioteca",
  "Open {title}": "Abrir {title}",
  "Rated {rating} out of {max} by {count} people": {
    one: "Valorada con {rating} de {max} por {count} persona",
    other: "Valorada con {rating} de {max} por {count} personas",
  },
  "{count} ratings": {
    one: "{count} valoración",
    other: "{count} valoraciones",
  },
  "Couldn't copy the link. Open the tool and copy its address instead.":
    "No se pudo copiar el enlace. Abre la herramienta y copia su dirección.",
  "Your published tools": "Tus herramientas publicadas",
  "Sign in to publish a version of a tool you built.":
    "Inicia sesión para publicar una versión de una herramienta que creaste.",
  "Version {version}": "Versión {version}",
  Published: "Publicada",
  "Your library has a newer version, v{version}.":
    "Tu biblioteca tiene una versión más nueva, la v{version}.",
  "Publish v{version} from its page": "Publica la v{version} desde su página",
  "View in community": "Ver en la comunidad",
  "Publish a tool": "Publicar una herramienta",
  "Your tools couldn't be read.": "No se pudieron leer tus herramientas.",
  "Loading your tools…": "Cargando tus herramientas…",
  "Build or customize a tool in your [library](/) first, then publish it here.":
    "Primero crea o personaliza una herramienta en tu [biblioteca](/) y luego publícala aquí.",
  "Every tool of yours is published.":
    "Todas tus herramientas están publicadas.",
  Tool: "Herramienta",
  "Choose one of your tools…": "Elige una de tus herramientas…",
  Preview: "Vista previa",
  "· version {version}, as others will see it":
    "· versión {version}, tal como la verán los demás",

  // community/CommunityToolPage.tsx
  "A copy is yours to change. The published original stays as its creator made it.":
    "Una copia es tuya para cambiarla. El original publicado se queda como lo hizo su creador.",
  "{title} | Practice Lab community": "{title} | Comunidad de Practice Lab",
  "Practice Lab community": "Comunidad de Practice Lab",
  "It stays in your library. Ratings stay attached in case you publish it again.":
    "Se queda en tu biblioteca. Las valoraciones se conservan por si la vuelves a publicar.",
  "Couldn't unpublish it.": "No se pudo retirar de la comunidad.",
  "This tool isn't published any more.":
    "Esta herramienta ya no está publicada.",
  "Back to the community": "Volver a la comunidad",
  "this creator": "esta persona",
  "You blocked this creator": "Bloqueaste a esta persona",
  "You blocked {name}, so their tools, posts and reviews are hidden from you. [Back to the community](/community).":
    "Bloqueaste a {name}, así que no ves sus herramientas, publicaciones ni reseñas. [Volver a la comunidad](/community).",
  "Unblock {name}": "Desbloquear a {name}",
  "Thanks. The report went to the people who run Practice Lab; they'll review the tool.":
    "Gracias. El reporte llegó al equipo de Practice Lab; revisarán la herramienta.",
  Customize: "Personalizar",
  "Open in your tools": "Abrir en tus herramientas",
  "Open your copy": "Abrir tu copia",
  "Add another copy": "Añadir otra copia",
  "Add to your tools": "Añadir a tus herramientas",
  Report: "Denunciar",
  "Block {name}": "Bloquear a {name}",
  "Reports come from an account, so we can follow up and stop misuse. Sign in and the report form opens. To stop seeing this creator's tools now, use Block {name}.":
    "Los reportes se hacen desde una cuenta, para poder hacer seguimiento y frenar los abusos. Inicia sesión y se abrirá el formulario de reporte. Para dejar de ver las herramientas de esta persona ahora, usa «Bloquear a {name}».",
  "by {name} · version {version} · updated {date}":
    "de {name} · versión {version} · actualizada el {date}",
  "Rated 13+": "Para mayores de 13",
  "You published this. Edit your original, then choose which version is public from its page.":
    "La publicaste tú. Edita tu original y luego elige desde su página qué versión es pública.",
  "You published this, but its original isn't in your library any more (it was deleted). Unpublish takes it out of the community.":
    "La publicaste tú, pero su original ya no está en tu biblioteca (se borró). «Retirar de la comunidad» la quita de la comunidad.",
  "This tool didn't load.": "Esta herramienta no se cargó.",
  "Loading the tool…": "Cargando la herramienta…",

  // community/PublishPanel.tsx
  "Your account can't publish to the community.":
    "Tu cuenta no puede publicar en la comunidad.",
  "{signIn} to share this tool with the community.":
    "{signIn} para compartir esta herramienta con la comunidad.",
  "Couldn't check whether this tool is published.":
    "No se pudo comprobar si esta herramienta está publicada.",
  "The admins have warned your account about something you published.":
    "Los administradores han advertido a tu cuenta por algo que publicaste.",
  "This tool can't be published: {reason} Change it and try again, or use the feedback page if you think this is wrong.":
    "Esta herramienta no se puede publicar: {reason} Cámbiala y vuelve a intentarlo, o usa la página de comentarios si crees que es un error.",
  "the automatic check found a problem.":
    "la comprobación automática encontró un problema.",
  "Couldn't publish it.": "No se pudo publicar.",
  "Take this tool out of the community?":
    "¿Retirar esta herramienta de la comunidad?",
  "Note from the admins: {warning}": "Nota de los administradores: {warning}",
  "{published} (version {version}) as {name}":
    "{published} (versión {version}) como {name}",
  "Publish version {version} instead":
    "Publicar la versión {version} en su lugar",
  "Anyone will be able to open, use and copy version {version} of {title}: its title, description and code. Your saved progress and other versions stay private.":
    "Cualquiera podrá abrir, usar y copiar la versión {version} de {title}: su título, su descripción y su código. Tu progreso guardado y las demás versiones siguen siendo privados.",
  "Show my name as": "Mostrar mi nombre como",
  "For (optional)": "Para (opcional)",
  "Level (optional)": "Nivel (opcional)",
  Publish: "Publicar",
  "Publish to community": "Publicar en la comunidad",
  "Not published. Share it in the Community so other musicians can use it.":
    "Sin publicar. Compártela en la comunidad para que otros músicos puedan usarla.",

  // community/Ratings.tsx
  "Your rating out of {max}": "Tu valoración sobre {max}",
  "{rating} out of {max}": "{rating} de {max}",
  "Couldn't save your review.": "No se pudo guardar tu reseña.",
  "Couldn't delete your review.": "No se pudo borrar tu reseña.",
  "Your review was deleted.": "Se borró tu reseña.",
  "Ratings and reviews": "Valoraciones y reseñas",
  "No ratings yet": "Aún sin valoraciones",
  "The ratings couldn't be loaded.": "No se pudieron cargar las valoraciones.",
  "You wrote this post, so you can't rate it.":
    "Escribiste esta publicación, así que no puedes valorarla.",
  "You published this tool, so you can't rate it.":
    "Publicaste esta herramienta, así que no puedes valorarla.",
  "Your rating": "Tu valoración",
  "Rate this post from 1 to {max}": "Valora esta publicación del 1 al {max}",
  "Rate this tool from 1 to {max}": "Valora esta herramienta del 1 al {max}",
  "Short review": "Reseña breve",
  "What did it help you practice? (optional)":
    "¿Qué te ayudó a practicar? (opcional)",
  "Sign in to post": "Inicia sesión para publicar",
  "Update review": "Actualizar reseña",
  "Post review": "Publicar reseña",
  "Ratings are posted under your first name.":
    "Las valoraciones se publican con tu nombre de pila.",
  "Delete my review": "Borrar mi reseña",
  "Thanks! Your review is posted as {name}.":
    "¡Gracias! Tu reseña se publicó como {name}.",
  Block: "Bloquear",

  // community/ReportForm.tsx
  "Doesn't work or is broken": "No funciona o está rota",
  "Harmful, offensive or inappropriate": "Dañina, ofensiva o inapropiada",
  "Spam or misleading": "Spam o engañosa",
  "Copies someone else's work": "Copia el trabajo de otra persona",
  "Something else": "Otra cosa",
  "Couldn't send the report: {message}":
    "No se pudo enviar el reporte: {message}",
  "Report this tool": "Reportar esta herramienta",
  "What's wrong?": "¿Qué pasa?",
  "Details (optional)": "Detalles (opcional)",
  "Reports go privately to the people who run Practice Lab, not to the publisher. If the tool breaks the rules it is taken down; the publisher isn't told who reported it.":
    "Los reportes llegan en privado al equipo de Practice Lab, no a quien publicó la herramienta. Si la herramienta incumple las normas, se retira; a quien la publicó no se le dice quién la reportó.",

  // community/blocking.tsx
  "Blocked {who}. You won't see their tools, posts, ratings, reviews or comments; they aren't told. Unblock them any time in Settings.":
    "Bloqueaste a {who}. No verás sus herramientas, publicaciones, valoraciones, reseñas ni comentarios; no se le avisa. Puedes desbloquearlo cuando quieras en Ajustes.",
  "this person": "esta persona",

  // files/ChooseFolder.tsx
  "Choose {folder} again": "Elegir {folder} de nuevo",
  "Use a folder on this device": "Usar una carpeta de este dispositivo",

  // files/ConnectDrive.tsx
  "Your browser blocked the new tab, and this page stays as it is. Allow pop-ups for Practice Lab and try again, or connect {cloud} in My files.":
    "Tu navegador bloqueó la pestaña nueva, y esta página sigue como está. Permite las ventanas emergentes de Practice Lab e inténtalo de nuevo, o conecta {cloud} en Mis archivos.",
  "{cloud} couldn't be opened. Try again.":
    "No se pudo abrir {cloud}. Inténtalo de nuevo.",
  "Connect again": "Volver a conectar",
  "Connect {cloud}": "Conectar {cloud}",

  // files/ConnectPage.tsx
  "My files | Practice Lab": "Mis archivos | Practice Lab",
  "Open the app": "Abrir la app",
  "Going back to the Practice Lab app…": "Volviendo a la app Practice Lab…",
  "You're signed out here. Sign in to Practice Lab, then connect {cloud} in My files.":
    "Aquí no has iniciado sesión. Inicia sesión en Practice Lab y luego conecta {cloud} en Mis archivos.",
  "You can close this tab and go on in the other one.":
    "Puedes cerrar esta pestaña y seguir en la otra.",
  "Connecting {cloud}…": "Conectando {cloud}…",

  // files/DriveBar.tsx
  "Uploading {count} files": {
    one: "Subiendo {count} archivo",
    other: "Subiendo {count} archivos",
  },
  "Syncing…": "Sincronizando…",
  "Offline: {count} files wait to go up": {
    one: "Sin conexión: {count} archivo espera para subirse",
    other: "Sin conexión: {count} archivos esperan para subirse",
  },
  Offline: "Sin conexión",
  "Not connected any more": "Ya no está conectado",
  "Couldn't sync. It tries again by itself.":
    "No se pudo sincronizar. Se volverá a intentar automáticamente.",
  "Not started": "Sin empezar",
  "{count} files wait to go up": {
    one: "{count} archivo espera para subirse",
    other: "{count} archivos esperan para subirse",
  },
  "Up to date": "Al día",
  "These files are only in this browser. Download the ones you want to keep: clearing browsing data deletes them. New saves go to your Downloads folder.":
    "Estos archivos están solo en este navegador. Descarga los que quieras conservar: al borrar los datos de navegación se eliminan. Lo nuevo que guardes va a tu carpeta Descargas.",
  "Connect your own cloud storage to have these files on every device you sign in on.":
    "Conecta tu propio almacenamiento en la nube para tener estos archivos en todos los dispositivos donde inicies sesión.",
  "That didn't work. Try again.": "No funcionó. Inténtalo de nuevo.",
  "{cloud} is disconnected. Your files stay there, and the ones on this device stay here.":
    "{cloud} está desconectado. Tus archivos siguen allí, y los de este dispositivo siguen aquí.",
  "{cloud} is disconnected, and your files stay in both places. {cloud} may still list Practice Lab among your connected apps. You can remove it there.":
    "{cloud} está desconectado y tus archivos siguen en los dos sitios. Puede que {cloud} aún muestre Practice Lab entre tus apps conectadas. Puedes quitarlo allí.",
  Disconnect: "Desconectar",
  "Not everything is in {cloud} yet. Keep this page open until it is.":
    "Aún no está todo en {cloud}. Deja esta página abierta hasta que lo esté.",
  "{cloud} is full. New files stay on this device until there is room.":
    "{cloud} está lleno. Los archivos nuevos se quedan en este dispositivo hasta que haya espacio.",
  "Keep Practice Lab open while this uploads.":
    "Deja Practice Lab abierto mientras se sube.",
  "Send now": "Enviar ahora",
  "{count} big files wait for Wi-Fi.": {
    one: "{count} archivo grande espera al Wi-Fi.",
    other: "{count} archivos grandes esperan al Wi-Fi.",
  },
  "Upload again": "Volver a subir",
  "{count} files went from {cloud} and were kept here.": {
    one: "{count} archivo desapareció de {cloud} y se conservó aquí.",
    other: "{count} archivos desaparecieron de {cloud} y se conservaron aquí.",
  },
  "Add them here": "Añadirlos aquí",
  "{count} files in this browser are from another account you connected before. They stay apart. If you add them here, they go to {cloud} too, whenever that is connected.":
    {
      one: "{count} archivo de este navegador es de otra cuenta que conectaste antes. Se mantiene aparte. Si lo añades aquí, también irá a {cloud} siempre que esté conectado.",
      other:
        "{count} archivos de este navegador son de otra cuenta que conectaste antes. Se mantienen aparte. Si los añades aquí, también irán a {cloud} siempre que esté conectado.",
    },
  "Sync them too": "Sincronizarlos también",
  "Sync this folder too": "Sincronizar también esta carpeta",
  "My files here was synced with another account before.":
    "Mis archivos se sincronizó aquí antes con otra cuenta.",
  "This folder was synced with another account before.":
    "Esta carpeta se sincronizó antes con otra cuenta.",
  "{count} files on this device go to {cloud}.": {
    one: "{count} archivo de este dispositivo irá a {cloud}.",
    other: "{count} archivos de este dispositivo irán a {cloud}.",
  },
  "{count} files in this folder go to {cloud}.": {
    one: "{count} archivo de esta carpeta irá a {cloud}.",
    other: "{count} archivos de esta carpeta irán a {cloud}.",
  },

  // files/FileList.tsx
  "{count} bytes": { one: "{count} byte", other: "{count} bytes" },
  "{count} KB": "{count} KB",
  "{count} MB": "{count} MB",
  "Uploading, {count}%": "Subiendo, {count} %",
  "in {cloud}": "en {cloud}",
  "“{name}” couldn't be opened. It may have been moved.":
    "No se pudo abrir «{name}». Puede que se haya movido.",
  "Opening…": "Abriendo…",
  "That isn't a valid tool file. {error}":
    "Ese no es un archivo de herramienta válido. {error}",
  "This file is too big to open in a tool (over {count} MB).":
    "Este archivo es demasiado grande para abrirlo en una herramienta (más de {count} MB).",
  "Delete {name}?": "¿Borrar {name}?",
  "It goes from My files on all your devices. It isn't in {cloud} as it is here, so this can't be undone.":
    "Se elimina de Mis archivos en todos tus dispositivos. No está en {cloud} tal como está aquí, así que no se puede deshacer.",
  "It goes from My files on all your devices and from {cloud}, where you can still get it back for 30 days.":
    "Se elimina de Mis archivos en todos tus dispositivos y de {cloud}, donde aún puedes recuperarlo durante 30 días.",
  "It goes from My files and from the Files app. This can't be undone.":
    "Se borra de Mis archivos y de la app Archivos. No se puede deshacer.",
  "It goes from this browser. This can't be undone.":
    "Se elimina de este navegador. Esto no se puede deshacer.",
  "It goes from the folder on this computer. This can't be undone.":
    "Se borra de la carpeta de esta computadora. No se puede deshacer.",
  "Open in Library": "Abrir en la Biblioteca",
  "Open in {tool}": "Abrir en {tool}",
  "Open in a new tab": "Abrir en una pestaña nueva",
  "Download a copy": "Descargar una copia",
  Rename: "Cambiar nombre",
  Move: "Mover",
  "New name": "Nombre nuevo",
  "Move {name}": "Mover {name}",

  // files/MyFilesPage.tsx
  "Everything you save from Practice Lab, sorted into folders.":
    "Todo lo que guardas desde Practice Lab, ordenado en carpetas.",
  "This browser isn't letting Practice Lab keep files, so cloud storage such as Google Drive doesn't work here. That is usual in a private window: open Practice Lab in an ordinary one.":
    "Este navegador no deja que Practice Lab guarde archivos, así que el almacenamiento en la nube, como Google Drive, no funciona aquí. Es lo habitual en una ventana privada: abre Practice Lab en una normal.",
  "your cloud storage": "tu almacenamiento en la nube",
  "Opening your files…": "Abriendo tus archivos…",
  "Everything you save from Practice Lab, sorted into folders. They're also in the Files app, under Practice Lab.":
    "Todo lo que guardas desde Practice Lab, ordenado en carpetas. También están en la app Archivos, en Practice Lab.",
  "The folders Practice Lab makes": "Las carpetas que crea Practice Lab",
  "Keep everything you save in Google Drive or Dropbox":
    "Conserva todo lo que guardas en Google Drive o Dropbox",
  "Keep everything you save in {cloud}":
    "Conserva todo lo que guardas en {cloud}",
  "Connect it once. Every take, tool file, MIDI file and backup you save is then sorted into folders here and in a Practice Lab folder there, on every device you sign in on.":
    "Conéctalo una vez. Cada toma, archivo de herramienta, archivo MIDI y copia de seguridad que guardes se ordena en carpetas aquí y en una carpeta Practice Lab allí, en todos los dispositivos donde inicies sesión.",
  "You're asked to allow it once. Practice Lab can't see anything else you keep there.":
    "Se te pide permiso una vez. Practice Lab no puede ver nada más de lo que guardas allí.",
  "You saved to {folder} before": "Antes guardabas en {folder}",
  "This browser has forgotten the folder, for example after clearing browsing data or on another computer. Browsers don't let a website keep a folder for you, so choose it again: pick {folder} in the window that opens, and Practice Lab carries on saving into the same Practice Lab folder.":
    "Este navegador ha olvidado la carpeta, por ejemplo tras borrar los datos de navegación o en otro ordenador. Los navegadores no permiten que un sitio web guarde una carpeta por ti, así que elígela de nuevo: selecciona {folder} en la ventana que se abre y Practice Lab seguirá guardando en la misma carpeta Practice Lab.",
  "Until you choose it, saves go to your Downloads folder.":
    "Hasta que la elijas, lo que guardes irá a tu carpeta Descargas.",
  "Use a different folder": "Usar otra carpeta",
  "Keep everything you save in a folder on this computer":
    "Guarda todo en una carpeta de esta computadora",
  "Pick a folder once: Documents works well. Practice Lab makes a Practice Lab folder inside it and sorts every take, tool file, MIDI file and backup you save into folders you can open any time in Finder or File Explorer.":
    "Elige una carpeta una sola vez: Documentos funciona bien. Practice Lab crea dentro una carpeta Practice Lab y ordena cada toma, archivo de herramienta, archivo MIDI y copia de seguridad que guardes en carpetas que puedes abrir cuando quieras en el Finder o el Explorador de archivos.",
  "Until you pick one, saves go to your Downloads folder as before.":
    "Hasta que elijas una, lo que guardes irá a Descargas como siempre.",
  "Choose a folder": "Elegir una carpeta",
  "Allow access to {folder}": "Permitir el acceso a {folder}",
  "Your browser asks again after it restarts before Practice Lab can save to {folder}. Until then, saves go to your Downloads folder.":
    "Después de reiniciarse, tu navegador vuelve a preguntar antes de que Practice Lab pueda guardar en {folder}. Mientras tanto, lo que guardes irá a Descargas.",
  "Allow access": "Permitir acceso",
  "Choose another folder": "Elegir otra carpeta",
  "The browser didn't allow it. Try again, or choose another folder.":
    "El navegador no lo permitió. Inténtalo de nuevo o elige otra carpeta.",
  "This browser saves each file to Downloads":
    "Este navegador guarda cada archivo en Descargas",
  "Sign in to connect {cloud}": "Iniciar sesión para conectar {cloud}",
  "Until then, each file you save is a download.":
    "Hasta entonces, cada archivo que guardes se descarga.",
  "To connect {cloud}, update your browser. It takes Safari 26 (on an iPhone or iPad, iOS 26), Chrome or Edge 109, Firefox 111, or a later version.":
    "Para conectar {cloud}, actualiza tu navegador. Hace falta Safari 26 (en un iPhone o iPad, iOS 26), Chrome o Edge 109, Firefox 111 o una versión posterior.",
  "To keep everything you save organized in a folder you choose, open Practice Lab in Chrome or Edge on a computer. Everything else works the same here.":
    "Para guardar todo ordenado en una carpeta que elijas, abre Practice Lab en Chrome o Edge en una computadora. Todo lo demás funciona igual aquí.",
  "My files is coming to this app": "Mis archivos llegará pronto a esta app",
  "For now, files you save open in the share sheet, as before.":
    "Por ahora, los archivos que guardas se abren en el menú para compartir, como antes.",
  "Folder:": "Carpeta:",
  "Change folder": "Cambiar carpeta",
  "The files stay in {folder} on this computer. New saves go to My files in this browser and to {cloud}.":
    "Los archivos se quedan en {folder} en esta computadora. Lo nuevo que guardes irá a Mis archivos en este navegador y a {cloud}.",
  "The files stay in {folder} on this computer. New saves go to your Downloads folder until you choose a folder again.":
    "Los archivos se quedan en {folder} en esta computadora. Lo nuevo que guardes irá a Descargas hasta que vuelvas a elegir una carpeta.",
  "Stop using": "Dejar de usar",
  "Practice Lab can't open {folder} any more. It may have been moved or deleted.":
    "Practice Lab ya no puede abrir {folder}. Puede que se haya movido o borrado.",
  "Your files couldn't be listed.":
    "No se pudo mostrar la lista de tus archivos.",
  "That folder couldn't be made. Try again.":
    "No se pudo crear esa carpeta. Inténtalo de nuevo.",
  "Adding…": "Añadiendo…",
  "Add files": "Añadir archivos",
  "New folder": "Nueva carpeta",
  "Folder name": "Nombre de la carpeta",
  "Folder name, inside {folder}": "Nombre de la carpeta, dentro de {folder}",
  "Make folder": "Crear carpeta",
  "or drop files here: each goes in the folder for its kind.":
    "o suelta archivos aquí: cada uno va a la carpeta de su tipo.",
  "or drop files here, into {folder}.": "o suelta archivos aquí, en {folder}.",
  "Search your files": "Buscar en tus archivos",
  Name: "Nombre",
  "{count} files found": {
    one: "{count} archivo encontrado",
    other: "{count} archivos encontrados",
  },
  "No file matches that.": "Ningún archivo coincide.",
  "Nothing saved yet": "Aún no hay nada guardado",
  "When you save a take, a tool file, a MIDI file or a backup, it comes here, sorted into folders.":
    "Cuando guardes una toma, un archivo de herramienta, un archivo MIDI o una copia de seguridad, llegará aquí, ordenado en carpetas.",
  "When you save a take, a tool file, a MIDI file or a backup, it goes into this folder, sorted into folders.":
    "Cuando guardes una toma, un archivo de herramienta, un archivo MIDI o una copia de seguridad, irá a esta carpeta, ordenado en carpetas.",
  Folders: "Carpetas",
  Empty: "Vacía",
  "{count} files": { one: "{count} archivo", other: "{count} archivos" },
  Recent: "Recientes",
  Files: "Archivos",
  "This folder is empty.": "Esta carpeta está vacía.",
  Folder: "Carpeta",
  "Added {name} to {folder}.": "{name} se añadió a {folder}.",
  "Added {count} files.": {
    one: "Se añadió {count} archivo.",
    other: "Se añadieron {count} archivos.",
  },
  "{names} couldn't be added.": "No se pudo añadir {names}.",

  // files/MyFilesRow.tsx
  "Takes, tool files and backups you save":
    "Tomas, archivos de herramientas y copias de seguridad que guardas",

  // files/SavedToast.tsx
  "Saved to My files": "Guardado en Mis archivos",
  "Saved to {folder}": "Guardado en {folder}",
  Show: "Mostrar",
  "{name} couldn't be saved in My files":
    "No se pudo guardar {name} en Mis archivos",
  "The share sheet opened instead.":
    "En su lugar se abrió el menú para compartir.",
  "It was downloaded instead.": "En su lugar se descargó.",
  "Keep what you save in your Google Drive?":
    "¿Conservar lo que guardas en tu Google Drive?",
  "Your files are then on every device you sign in on. Google asks you once; Practice Lab sees only the files it saves there.":
    "Así tus archivos están en todos los dispositivos donde inicies sesión. Google te lo pregunta una vez; Practice Lab solo ve los archivos que guarda allí.",
  "Downloaded {name}": "Se descargó {name}",
  "It's in your Downloads folder. Connect your own cloud storage, and it goes there too, with what you save from now on.":
    "Está en tu carpeta Descargas. Conecta tu propio almacenamiento en la nube y también irá allí, junto con lo que guardes a partir de ahora.",
  "{count} files were removed from this browser.": {
    one: "Se quitó {count} archivo de este navegador.",
    other: "Se quitaron {count} archivos de este navegador.",
  },
  "Nothing was removed.": "No se quitó nada.",
  "The files couldn't all be removed.":
    "No se pudieron quitar todos los archivos.",
  "Remove from this browser": "Quitar de este navegador",
  Keep: "Conservar",
  "Keep everything you save in one organized folder on this computer.":
    "Guarda todo en una carpeta ordenada de esta computadora.",

  // files/account-files.ts
  "Your account wasn't deleted: we couldn't check for files that are only in this browser. Reload the page and try again.":
    "Tu cuenta no se ha eliminado: no pudimos comprobar si hay archivos que solo están en este navegador. Recarga la página e inténtalo de nuevo.",
  "{count} files are only in this browser, not in your cloud storage. Download or delete them in My files first, then delete your account.":
    {
      one: "{count} archivo está solo en este navegador, no en tu almacenamiento en la nube. Descárgalo o elimínalo primero en Mis archivos y luego elimina tu cuenta.",
      other:
        "{count} archivos están solo en este navegador, no en tu almacenamiento en la nube. Descárgalos o elimínalos primero en Mis archivos y luego elimina tu cuenta.",
    },

  // files/cloud-name.ts
  "Google Drive": "Google Drive",

  // files/directory-store.ts
  "That folder isn't there any more.": "Esa carpeta ya no existe.",

  // files/layout.ts
  Recordings: "Grabaciones",
  "Sheet music & MIDI": "Partituras y MIDI",
  "Notes & data": "Notas y datos",
  Tools: "Herramientas",
  Backups: "Copias de seguridad",
  Other: "Otros",
  "Your audio": "Tu audio",

  // files/native-store.ts
  "That file is too big to save from the app (over 512 MB).":
    "Ese archivo es demasiado grande para guardarlo desde la app (más de 512 MB).",
  "That file couldn't be read.": "No se pudo leer ese archivo.",

  // files/pick.tsx
  "audio files": "archivos de audio",
  "video files": "archivos de vídeo",
  "image files": "archivos de imagen",
  "text files": "archivos de texto",
  "Open a file": "Abrir un archivo",
  "Opens {types}": "Abre {types}",
  "From this device…": "Desde este dispositivo…",
  "From My files": "Desde Mis archivos",
  "Your browser wants your OK again before Practice Lab opens {folder}.":
    "Tu navegador vuelve a pedir tu permiso antes de que Practice Lab abra {folder}.",
  "The browser didn't allow it. Try again.":
    "El navegador no lo permitió. Inténtalo de nuevo.",
  "My files isn't set up in this browser.":
    "Mis archivos no está configurado en este navegador.",
  "Your files couldn't be listed. Try again.":
    "No se pudieron mostrar tus archivos. Inténtalo de nuevo.",
  "No files this can open yet": "Todavía no hay archivos que pueda abrir",
  "Nothing in My files is a kind this opens ({types}). Add one on the My files page, or open one from this device.":
    "Nada en Mis archivos es de un tipo que esto abra ({types}). Añade uno en la página Mis archivos o abre uno desde este dispositivo.",
  "Nothing in My files is a kind this opens. Add one on the My files page, or open one from this device.":
    "Nada en Mis archivos es de un tipo que esto abra. Añade uno en la página Mis archivos o abre uno desde este dispositivo.",
  "My files is empty. Add files on the My files page.":
    "Mis archivos está vacío. Añade archivos en la página Mis archivos.",
  "Files you can open": "Archivos que puedes abrir",

  // files/store.ts
  "“{name}” can't be used as a name.": "«{name}» no se puede usar como nombre.",

  // files/sync/drive-files.ts
  "{cloud} is connected. What you save now goes there too, on every device you sign in on.":
    "{cloud} está conectado. Lo que guardes ahora también va allí, en todos los dispositivos donde inicies sesión.",
  "{cloud} wasn't connected. Nothing changed.":
    "{cloud} no se conectó. Nada ha cambiado.",
  "{cloud} didn't get your OK for Practice Lab's files, so nothing was connected. Try again, and press Allow or Continue there.":
    "{cloud} no recibió tu permiso para los archivos de Practice Lab, así que no se conectó nada. Inténtalo de nuevo y pulsa Permitir o Continuar allí.",
  "That took too long, or it was started with another account. Try again.":
    "Tardó demasiado o se empezó con otra cuenta. Inténtalo de nuevo.",
  "{cloud} couldn't be connected. Try again.":
    "No se pudo conectar {cloud}. Inténtalo de nuevo.",
  "{count} files stay in this browser": {
    one: "{count} archivo se queda en este navegador",
    other: "{count} archivos se quedan en este navegador",
  },
  "They aren't in {cloud} yet. Sign in here again to add them. Removing them can't be undone.":
    {
      one: "Aún no está en {cloud}. Vuelve a iniciar sesión aquí para agregarlo. Si lo quitas, no se puede deshacer.",
      other:
        "Aún no están en {cloud}. Vuelve a iniciar sesión aquí para agregarlos. Si los quitas, no se puede deshacer.",
    },
  "{cloud} couldn't be reached, so some may not be there yet. Sign in here again to bring them up to date. Removing them can't be undone.":
    {
      one: "No se pudo conectar con {cloud}, así que puede que aún no esté allí. Vuelve a iniciar sesión aquí para ponerlo al día. Si lo quitas, no se puede deshacer.",
      other:
        "No se pudo conectar con {cloud}, así que puede que algunos aún no estén allí. Vuelve a iniciar sesión aquí para ponerlos al día. Si los quitas, no se puede deshacer.",
    },
  "They're from another account you connected before, so these may be the only copies. They're in My files when you sign in here again. Removing them can't be undone.":
    {
      one: "Es de otra cuenta que conectaste antes, así que esta puede ser la única copia. La encontrarás en Mis archivos cuando vuelvas a iniciar sesión aquí. Si la quitas, no se puede deshacer.",
      other:
        "Son de otra cuenta que conectaste antes, así que estas pueden ser las únicas copias. Las encontrarás en Mis archivos cuando vuelvas a iniciar sesión aquí. Si las quitas, no se puede deshacer.",
    },
  "{cloud} isn't connected, so these may be the only copies. They're in My files when you sign in here again. Removing them can't be undone.":
    {
      one: "{cloud} no está conectado, así que esta puede ser la única copia. La encontrarás en Mis archivos cuando vuelvas a iniciar sesión aquí. Si la quitas, no se puede deshacer.",
      other:
        "{cloud} no está conectado, así que estas pueden ser las únicas copias. Las encontrarás en Mis archivos cuando vuelvas a iniciar sesión aquí. Si las quitas, no se puede deshacer.",
    },
  "{cloud} is connected. Open My files to choose whether the files you already have go there too.":
    "{cloud} está conectado. Abre Mis archivos para elegir si los archivos que ya tienes también van allí.",
  "{name} was changed in two places. Both are in My files; the one from here is now {kept}.":
    "{name} se cambió en dos lugares. Ambos están en Mis archivos; el de aquí ahora se llama {kept}.",
  "{count} files went from {cloud} at once. The copies here were kept.": {
    one: "{count} archivo desapareció de golpe de {cloud}. La copia de aquí se conservó.",
    other:
      "{count} archivos desaparecieron de golpe de {cloud}. Las copias de aquí se conservaron.",
  },

  // files/usePick.ts
  "That folder couldn't be used. Try another one.":
    "No se pudo usar esa carpeta. Prueba con otra.",

  // guides/GuidesPage.tsx
  "By {site}. Updated {date}.": "Por {site}. Actualizado el {date}.",

  // guides/messages.ts
  "Learn how to build a custom practice tool, turn lesson notes into timed drills, and schedule your music practice with routines and the calendar.":
    "Aprende a crear una herramienta de práctica a tu medida, convertir tus notas de clase en ejercicios cronometrados y organizar tu práctica musical con rutinas y el calendario.",
  "How Practice Lab fits together": "Cómo encaja todo en Practice Lab",
  "Tools, then routines, then practice.":
    "Herramientas, luego rutinas, luego práctica.",
  "How do I use the practice tools?": "¿Cómo uso las herramientas de práctica?",
  "Words we use": "Palabras que usamos",
  "For developers": "Para desarrolladores",
  "More guides": "Más guías",
  "Guide not found | Practice Lab": "Guía no encontrada | Practice Lab",
  "Guide not found": "Guía no encontrada",
  "All guides": "Todas las guías",
  "Build a practice tool": "Crea una herramienta de práctica",
  "Describe what you want to work on and get a working tool in about a minute.":
    "Describe en qué quieres trabajar y obtén una herramienta que funciona en un minuto, más o menos.",
  'On the [Library](/), describe it in a sentence under *Build your own music tool*: "a metronome that drops out every fourth bar", "flashcards for notes on the bass clef up to two ledger lines", "trade fours with me over a blues in F".':
    'En la [Biblioteca](/), descríbela en una frase en *Crea tu propia herramienta musical*: "un metrónomo que se calla un compás de cada cuatro", "tarjetas de notas en clave de fa hasta dos líneas adicionales", "intercambia cuatros conmigo sobre un blues en F".',
  "Press **Build tool**. Free AI tool builds need an account: sign in to use the free hosted AI allowance when available. Without signing in, add your own OpenRouter key. You can buy credits in [Plan & billing](/settings#billing) or add your own OpenRouter key in [AI settings](/settings#ai). Under *Options* you can pick the model and how hard it thinks, when you pay with your own key or credits.":
    "Pulsa **Crear herramienta**. Crear herramientas con IA gratis requiere una cuenta: inicia sesión para usar la asignación gratuita de IA cuando esté disponible. Sin iniciar sesión, añade tu propia clave de OpenRouter. Puedes comprar créditos en [Plan y facturación](/settings#billing) o añadir tu propia clave de OpenRouter en los [ajustes de IA](/settings#ai). En *Opciones* puedes elegir el modelo y cuánto piensa, cuando pagas con tu propia clave o con créditos.",
  'The tool opens in the Workshop. Try it. If it isn\'t right, describe the change ("make the clicks louder, add a tempo slider") and press **Change this tool**. Then press **Keep change**, or **Undo** to go back.':
    'La herramienta se abre en el Workshop. Pruébala. Si no está bien, describe el cambio ("sube el volumen de los clics, añade un control de tempo") y pulsa **Change this tool**. Luego pulsa **Keep change**, o **Deshacer** para volver atrás.',
  "If a tool shows an error, it goes back to the AI for up to two automatic fixes, or press **Fix with AI** in its console.":
    "Si una herramienta muestra un error, vuelve a la IA para hasta dos arreglos automáticos, o pulsa **Fix with AI** en su consola.",
  "Not sure what to ask for? Start from one of the ready-made templates (metronomes, ear training, rhythm, sight-reading, theory, play-along) and press **Customize with AI**.":
    "¿No sabes qué pedir? Parte de una de las plantillas ya hechas (metrónomos, entrenamiento auditivo, ritmo, lectura a primera vista, teoría, tocar con acompañamiento) y pulsa **Personalizar con IA**.",
  "Practice with routines and the calendar":
    "Practica con rutinas y el calendario",
  "Put drills in order with timers and goals, plan them on days, and see what you did.":
    "Ordena ejercicios con temporizadores y metas, planifícalos por días y mira lo que hiciste.",
  "A **routine** is a list of drills. Each drill is a tool opened for a set number of minutes, with a goal and, when the tool has them, preset settings (tempo, level, which intervals).":
    "Una **rutina** es una lista de ejercicios. Cada ejercicio es una herramienta abierta durante unos minutos fijos, con una meta y, cuando la herramienta los tiene, ajustes predefinidos (tempo, nivel, qué intervalos).",
  "On the [Calendar](/calendar), start the 10-minute warm-up, make a routine from scratch, or turn a lesson's plan into one.":
    "En el [Calendario](/calendar), empieza el calentamiento de 10 minutos, crea una rutina desde cero o convierte el plan de una clase en una.",
  "**Start** walks through the drills with a timer. A chime says time's up; you decide when to move on.":
    "**Empezar** recorre los ejercicios con un temporizador. Una campanilla avisa cuando se acaba el tiempo; tú decides cuándo pasar al siguiente.",
  "The **recap** shows time spent and what each tool reported, and asks where to pick up next time. The calendar shows that note next time.":
    "El **resumen** muestra el tiempo dedicado y lo que informó cada herramienta, y te pregunta por dónde seguir la próxima vez. El calendario te muestra esa nota la próxima vez.",
  'Drag routines onto days to plan a week, or ask the practice planner ("I have a recital in three weeks"). Nothing changes until you accept its suggestions.':
    'Arrastra rutinas a los días para planificar una semana, o pregúntale al planificador de práctica ("tengo un recital en tres semanas"). Nada cambia hasta que aceptes sus sugerencias.',
  "Quizzes remember what you missed and bring those items back in later sessions about half the time. Each drill can turn this off.":
    "Los cuestionarios recuerdan lo que fallaste y vuelven a sacar esos elementos en sesiones posteriores aproximadamente la mitad de las veces. Cada ejercicio puede desactivarlo.",
  "How to practice with a metronome that drops out":
    "Cómo practicar con un metrónomo que se silencia",
  "Use silent bars to check whether you keep a steady beat, then make the gaps longer as your timing improves.":
    "Usa compases en silencio para comprobar si mantienes un pulso estable, y alarga los silencios a medida que mejora tu tiempo.",
  "How do I set up a gap click?": "¿Cómo configuro un clic con silencios?",
  "Open the [metronome](/practice/online-metronome) and set **Go silent** to 2 bars in 4. If the gap feels too long, choose 1 bar in 4. Pick a comfortable tempo and repeat a short phrase or clap quarter notes through the silence.":
    "Abre el [metrónomo](/practice/online-metronome) y pon **Go silent** en 2 compases de cada 4. Si el silencio se te hace demasiado largo, elige 1 compás de cada 4. Elige un tempo cómodo y repite una frase corta o aplaude negras durante el silencio.",
  "How can I tell if I rushed or slowed down?":
    "¿Cómo sé si me adelanté o me atrasé?",
  "Listen for the first click after the gap. If you expected the downbeat before it sounded, you rushed. If it sounded before you expected it, you slowed down. Keep counting through the gap and try again with the same settings.":
    "Escucha el primer clic después del silencio. Si esperabas el primer tiempo antes de que sonara, te adelantaste. Si sonó antes de lo que esperabas, te atrasaste. Sigue contando durante el silencio y vuelve a intentarlo con los mismos ajustes.",
  "Can I do this in two minutes?": "¿Puedo hacerlo en dos minutos?",
  "Set **80 BPM** and **Go silent** to 2 bars in 4, then press Play. Clap or play quarter notes for the two bars of clicks and keep going through the two silent bars. Check where you land when the click returns. Repeat three times, then try the same drill with a short phrase from a song you're learning.":
    "Pon **80 BPM** y **Go silent** en 2 compases de cada 4, y luego pulsa Play. Aplaude o toca negras durante los dos compases de clics y sigue durante los dos compases en silencio. Fíjate en dónde caes cuando vuelve el clic. Repite tres veces y luego prueba el mismo ejercicio con una frase corta de una canción que estés aprendiendo.",
  "To see how early or late you are in milliseconds, use [Groove Pads](/practice/online-drum-machine): let the band drop out, and keep pressing **Tap the beat** until it comes back.":
    "Para ver en milisegundos cuánto te adelantas o te atrasas, usa [Groove Pads](/practice/online-drum-machine): deja que la banda calle y sigue pulsando **Tap the beat** hasta que vuelva.",
  "Can the metronome drop beats at random?":
    "¿Puede el metrónomo callar pulsos al azar?",
  "Yes. Under **Go silent**, choose 1 beat in 10, 1 beat in 4 or half the beats. The first beat of every bar always stays; any of the others can go missing, so you can't lean on the next click. Start with 1 beat in 10 at a tempo that feels easy, or [open it with 1 beat in 4 missing](/practice/online-metronome?settings=eyJzaWxlbnRCZWF0cyI6IjAuMjUifQ).":
    "Sí. En **Go silent**, elige 1 pulso de cada 10, 1 pulso de cada 4 o la mitad de los pulsos. El primer pulso de cada compás siempre suena; cualquiera de los demás puede faltar, así que no puedes apoyarte en el siguiente clic. Empieza con 1 pulso de cada 10 a un tempo que te resulte fácil, o [ábrelo con 1 pulso de cada 4 en silencio](/practice/online-metronome?settings=eyJzaWxlbnRCZWF0cyI6IjAuMjUifQ).",
  "When should I make it harder?": "¿Cuándo debería hacerlo más difícil?",
  "Once you land with the click three times in a row, choose a longer gap, up to 4 bars in 8. When you can hold the pulse through it, turn on **Speed up** to build up to your target tempo.":
    "Cuando caigas con el clic tres veces seguidas, elige un silencio más largo, hasta 4 compases de cada 8. Cuando puedas mantener el pulso durante él, activa **Speed up** para ir subiendo hasta tu tempo objetivo.",
  "Send a student an exercise that is already set up":
    "Envía a un estudiante un ejercicio ya preparado",
  "Choose the tempo and settings, copy one link, and your student opens exactly that. No account needed.":
    "Elige el tempo y los ajustes, copia un enlace y tu estudiante abre exactamente eso. Sin cuenta.",
  "Every ready-made tool with settings can open the way you set it. Your student opens the link on a phone, tablet or computer and starts. Neither of you needs an account.":
    "Cualquier herramienta lista para usar que tenga ajustes puede abrirse tal como la preparaste. Tu estudiante abre el enlace en un teléfono, una tableta o una computadora y empieza. Ninguno de los dos necesita una cuenta.",
  "How do I make the link?": "¿Cómo creo el enlace?",
  "Open a tool, such as the [metronome](/practice/online-metronome), and press **Share**.":
    "Abre una herramienta, como el [metrónomo](/practice/online-metronome), y pulsa **Compartir**.",
  "Turn on **Choose settings for the link** and set the exercise there: the tempo, for example, or how many bars go silent. The link carries only the settings listed there, as you choose them there, not what is set in the tool at that moment.":
    "Activa **Elegir los ajustes del enlace** y prepara ahí el ejercicio: el tempo, por ejemplo, o cuántos compases quedan en silencio. El enlace lleva solo los ajustes que aparecen ahí, tal como los eliges ahí, no lo que la herramienta tiene puesto en ese momento.",
  "Press **Copy link** and send it in a message, an email or your lesson notes.":
    "Pulsa **Copiar enlace** y envíalo en un mensaje, un correo o tus notas de clase.",
  "Which exercises can I send right now?":
    "¿Qué ejercicios puedo enviar ahora mismo?",
  "Open one of these, try it, then copy its address.":
    "Abre uno de estos, pruébalo y copia su dirección.",
  "[Keep the beat through two silent bars](/practice/online-metronome?settings=eyJzaWxlbnRCYXJzIjoiMi0yIn0): two bars of clicks, two bars of nothing.":
    "[Mantén el pulso durante dos compases en silencio](/practice/online-metronome?settings=eyJzaWxlbnRCYXJzIjoiMi0yIn0): dos compases de clics, dos compases de nada.",
  "[Read and tap quarters and eighths](/practice/rhythm-reading-practice?settings=eyJicG0iOjYwfQ) at 60 BPM, with each tap marked early, late or on time.":
    "[Lee y marca negras y corcheas](/practice/rhythm-reading-practice?settings=eyJicG0iOjYwfQ) a 60 BPM; cada toque aparece como adelantado, atrasado o a tiempo.",
  "[Name notes on the bass clef](/practice/note-reading-practice?settings=eyJjbGVmIjoiYmFzcyJ9), one at a time.":
    "[Nombra notas en clave de fa](/practice/note-reading-practice?settings=eyJjbGVmIjoiYmFzcyJ9), una por una.",
  "[Hear seconds and thirds](/practice/interval-ear-training?settings=eyJmb2N1cyI6InNtYWxsIn0), each going up from a different starting note.":
    "[Reconoce de oído segundas y terceras](/practice/interval-ear-training?settings=eyJmb2N1cyI6InNtYWxsIn0), ascendentes, cada vez desde una nota distinta.",
  "[Play Ode to Joy from the bass clef](/practice/sight-reading-practice?settings=eyJ0dW5lIjoib2RlLWJhc3MiLCJ0aW1pbmciOiJmcmVlIn0) at any pace, while the microphone checks the notes.":
    "[Toca el Himno a la alegría en clave de fa](/practice/sight-reading-practice?settings=eyJ0dW5lIjoib2RlLWJhc3MiLCJ0aW1pbmciOiJmcmVlIn0) a tu ritmo, mientras el micrófono comprueba las notas.",
  "What does my student see?": "¿Qué ve mi estudiante?",
  "The tool, with a line that says it was opened with shared settings. The same link works every day, and **Use my own settings** goes back to theirs.":
    "La herramienta, con una línea que dice que se abrió con ajustes compartidos. El mismo enlace sirve todos los días, y **Usar mis propios ajustes** vuelve a los suyos.",
  "Will I know if they did it?": "¿Sabré si lo hizo?",
  "No, the link doesn't report back to you. Ask for something you can check at the next lesson: the fastest tempo that stayed steady, or the bar where the beat slipped.":
    "No, el enlace no te informa de nada. Pide algo que puedas comprobar en la próxima clase: el tempo más rápido que pudo mantener estable, o el compás donde se movió el pulso.",
  "How to play 3 against 2 with both hands":
    "Cómo tocar 3 contra 2 con las dos manos",
  "Learn it as one rhythm, count six, then put your hands together slowly. The same way works for 4 against 3.":
    "Apréndelo como un solo ritmo, cuenta hasta seis y luego junta las manos despacio. Así también se aprende 4 contra 3.",
  "In 3 against 2, one hand plays three even notes in the time the other plays two. It feels hard while you try to hear two rhythms at once. Learn it first as a single rhythm shared between your hands.":
    "En 3 contra 2, una mano toca tres notas parejas en el tiempo en que la otra toca dos. Se siente difícil mientras intentas oír dos ritmos a la vez. Apréndelo primero como un solo ritmo repartido entre las manos.",
  "How do I count 3 against 2?": "¿Cómo cuento 3 contra 2?",
  "Count a slow, even **1 2 3 4 5 6**. The hand with three notes plays on 1, 3 and 5. The hand with two plays on 1 and 4. So you play both hands together, then three, two, three: long, short, short, long.":
    "Cuenta despacio y parejo **1 2 3 4 5 6**. La mano de tres notas toca en 1, 3 y 5. La mano de dos toca en 1 y 4. Entonces tocas las dos manos juntas y luego tres, dos, tres: largo, corto, corto, largo.",
  "How do I practice it with both hands?":
    "¿Cómo lo practico con las dos manos?",
  "Open the [polyrhythm trainer with both voices on](/practice/polyrhythm-trainer?settings=eyJicG0iOjUwLCJwbGF5IjoiYm90aCJ9) at 50 BPM and press Play. Listen to the first cycle.":
    "Abre el [entrenador de polirritmos con las dos voces](/practice/polyrhythm-trainer?settings=eyJicG0iOjUwLCJwbGF5IjoiYm90aCJ9) a 50 BPM y pulsa Play. Escucha el primer ciclo.",
  "Tap the high voice, which has three, with your left hand (**F** on a computer) and the low voice, which has two, with your right (**J**). Each tap tells you if it was early or late.":
    "Marca la voz aguda, que tiene tres notas, con la mano izquierda (**F** en una computadora) y la grave, que tiene dos, con la derecha (**J**). Cada toque te dice si llegó adelantado o atrasado.",
  "If it falls apart, choose one voice under **You play** and let the tool play the other. Do that for each hand, then go back to both.":
    "Si se desarma, elige una sola voz en **You play** y deja que la herramienta toque la otra. Hazlo con cada mano y luego vuelve a las dos.",
  "When a few cycles in a row score 90 or more, raise the tempo a little.":
    "Cuando varios ciclos seguidos lleguen a 90 puntos o más, sube un poco el tempo.",
  "Choose **2 against 3** to swap, so that your other hand has the three.":
    "Elige **2 against 3** para cambiar, de modo que la otra mano tenga las tres notas.",
  "How do I play 4 against 3?": "¿Cómo toco 4 contra 3?",
  "The same way, counting twelve. The hand with four notes plays on 1, 4, 7 and 10, and the hand with three on 1, 5 and 9. [Open 4 against 3](/practice/polyrhythm-trainer?settings=eyJyYXRpbyI6IjQ6MyIsImJwbSI6NDAsInBsYXkiOiJib3RoIn0) at 40 BPM and learn it one hand at a time.":
    "Igual, pero contando hasta doce. La mano de cuatro notas toca en 1, 4, 7 y 10, y la de tres en 1, 5 y 9. [Abre 4 contra 3](/practice/polyrhythm-trainer?settings=eyJyYXRpbyI6IjQ6MyIsImJwbSI6NDAsInBsYXkiOiJib3RoIn0) a 40 BPM y apréndelo una mano a la vez.",
  "Where will I use it?": "¿Dónde lo voy a usar?",
  "In piano music such as Debussy's Arabesque No. 1, where triplets in the right hand run over eighth notes in the left, and anywhere you want a triplet feel over a straight beat.":
    "En música para piano como el Arabesque n.º 1 de Debussy, donde los tresillos de la mano derecha corren sobre las corcheas de la izquierda, y siempre que quieras una sensación de tresillo sobre un pulso recto.",
  "How to solo over your own chord changes":
    "Cómo improvisar sobre tus propios acordes",
  "Type the chords you're working on, let a band play them at your tempo, and practice landing on the right notes.":
    "Escribe los acordes en los que estás trabajando, deja que una banda los toque a tu tempo y practica caer en las notas correctas.",
  "A backing track helps most when it has your chords in it. Enter the changes you're working on, and bass, drums and chords play them slowly.":
    "Una pista de acompañamiento ayuda más cuando tiene tus acordes. Escribe la progresión en la que estás trabajando, y el bajo, la batería y los acordes la tocan despacio.",
  "Open [Chord Play-Along](/practice/chord-progression-play-along) and press **Clear**. For Dm7 G7 Cmaj7, press **D**, **Minor**, **Dm7** and **Next chord**, then **G**, **G7** and **Next chord**, then **C** and **Cmaj7**. Or press **Type** and write them: `Dm7 G7 Cmaj7`.":
    "Abre el [acompañamiento de acordes](/practice/chord-progression-play-along) y pulsa **Clear**. Para Dm7 G7 Cmaj7, pulsa **D**, **Minor**, **Dm7** y **Next chord**; luego **G**, **G7** y **Next chord**; y luego **C** y **Cmaj7**. O pulsa **Type** y escríbelos: `Dm7 G7 Cmaj7`.",
  "Choose a groove under **Band**, and a tempo slow enough to say each chord's name before it arrives. Press Play.":
    "Elige un ritmo en **Band** y un tempo lo bastante lento para decir el nombre de cada acorde antes de que llegue. Pulsa Play.",
  "Under **Show**, choose the scale on piano or guitar to see the notes that fit each chord.":
    "En **Show**, elige la escala en piano o guitarra para ver las notas que van con cada acorde.",
  "What should I practice first?": "¿Qué practico primero?",
  "**Landing notes.** Play only the third of each chord, on beat one: F on Dm7, B on G7, E on Cmaj7. Your line should tell a listener which chord it is, even without the band.":
    "**Notas de llegada.** Toca solo la tercera de cada acorde, en el primer pulso: F en Dm7, B en G7, E en Cmaj7. Tu línea debería dejarle claro a quien escucha qué acorde es, incluso sin la banda.",
  "**One rhythm.** Keep one short rhythm and change only the notes as the chords move.":
    "**Un solo ritmo.** Mantén un ritmo corto y cambia solo las notas cuando cambian los acordes.",
  "**The hard spot.** Press **Loop bars**, then the first and last bar of the change that trips you up.":
    "**La parte difícil.** Pulsa **Loop bars** y luego el primer y el último compás del cambio en el que te trabas.",
  "How do I take it through all 12 keys?":
    "¿Cómo lo practico en las 12 tonalidades?",
  "In the tool's settings, under **Each time through**, set **Change key** to go up a 4th each time. [Open a ii–V–I that does this](/practice/chord-progression-play-along?settings=eyJwcm9ncmVzc2lvbiI6IkRtNyBHNyBDbWFqNyBDbWFqNyIsImRydW1zIjoic3dpbmciLCJrZXlzIjoiNSIsImJhc3MiOiJ3YWxraW5nIn0).":
    "En los ajustes de la herramienta, en **Each time through**, pon **Change key** para subir una cuarta cada vez. [Abre un ii–V–I que hace esto](/practice/chord-progression-play-along?settings=eyJwcm9ncmVzc2lvbiI6IkRtNyBHNyBDbWFqNyBDbWFqNyIsImRydW1zIjoic3dpbmciLCJrZXlzIjoiNSIsImJhc3MiOiJ3YWxraW5nIn0).",
  "How to slow down and loop part of a song":
    "Cómo ralentizar y repetir una parte de una canción",
  "Open a recording in your browser, loop the hard bars, slow them down without changing the pitch, and work back up to full speed.":
    "Abre una grabación en tu navegador, repite en bucle los compases difíciles, ralentízalos sin cambiar el tono y vuelve poco a poco a la velocidad original.",
  "Learning a part from a recording goes faster when you hear a few bars again and again, slowly. [Song Studio](/practice/song-chords-tempo-key-score) does that with an audio file you have, and finds the bars for you.":
    "Aprender una parte de una grabación es más rápido cuando oyes unos pocos compases una y otra vez, despacio. [Song Studio](/practice/song-chords-tempo-key-score) lo hace con un archivo de audio que tengas, y encuentra los compases por ti.",
  "How do I loop the hard part?": "¿Cómo repito la parte difícil?",
  "Press **Open a song** and choose a file. It listens for a few seconds and writes the chords bar by bar.":
    "Pulsa **Open a song** y elige un archivo. La herramienta escucha unos segundos y escribe los acordes compás por compás.",
  "Press **Chords**. On that page Play plays your recording. On the lead sheet and the full score, choose **The recording** to hear it instead of the written notes.":
    "Pulsa **Chords**. En esa página, Play reproduce tu grabación. En la hoja guía y en la partitura completa, elige **The recording** para oírla en lugar de las notas escritas.",
  "Under **Loop**, choose 1, 2, 4 or 8 bars, or this section. Then press the bar where the loop should start.":
    "En **Loop**, elige 1, 2, 4 u 8 compases, o esta sección. Luego pulsa el compás donde debe empezar la repetición.",
  "Under **Speed**, start at 50% or 60%. The pitch stays the same, so you can play along in tune.":
    "En **Speed**, empieza al 50\u00a0% o al 60\u00a0%. El tono no cambia, así que puedes tocar encima sin desafinar.",
  "How slow should I start?": "¿Qué tan despacio empiezo?",
  "Slow enough to play the loop three times in a row without a mistake. Then go up one step: 60%, 70%, 75%, 80%, 90%, 100%. If a step falls apart, go back one and make the loop shorter.":
    "Lo bastante despacio para tocar el fragmento tres veces seguidas sin errores. Luego sube un paso: 60\u00a0%, 70\u00a0%, 75\u00a0%, 80\u00a0%, 90\u00a0%, 100\u00a0%. Si en un paso te trabas, vuelve al anterior y acorta el fragmento.",
  "What if the bars are in the wrong place?":
    "¿Y si los compases están en el lugar equivocado?",
  "A computer can't always tell 60 beats a minute from 120, or where a bar starts. Press **Fix timing** and choose half or double tempo, or move the bar line. The fix is kept for that song.":
    "Una computadora no siempre distingue 60 pulsos por minuto de 120, ni sabe siempre dónde empieza un compás. Pulsa **Fix timing** y elige la mitad o el doble del tempo, o mueve la barra de compás. La corrección se guarda para esa canción.",
  "Can I change the key?": "¿Puedo cambiar la tonalidad?",
  "Yes. **Key** moves the recording up or down by as many as 6 semitones, so you can play it where it suits your voice or instrument. The chords on the page are estimates: check them by ear.":
    "Sí. **Key** sube o baja la grabación hasta 6 semitonos, para tocarla donde le convenga a tu voz o instrumento. Los acordes de la página son estimaciones: compruébalos de oído.",
  "Save, export and share your tools":
    "Guarda, exporta y comparte tus herramientas",
  "Keep a practice tool as a file, publish it to the Community, or send someone a copy that runs in any browser.":
    "Guarda una herramienta de práctica como archivo, publícala en la Comunidad o envía a alguien una copia que funciona en cualquier navegador.",
  "**Saved automatically.** Every tool is saved in this browser, or in your account when you're signed in, so it's on every device.":
    "**Se guarda solo.** Cada herramienta se guarda en este navegador, o en tu cuenta si has iniciado sesión, así que está en todos tus dispositivos.",
  "**Export** a tool as one `.html` file to keep or send it. If you import a different version of a tool you already have, you choose: keep both, or replace yours.":
    "**Exporta** una herramienta como un único archivo `.html` para guardarla o enviarla. Si importas una versión distinta de una herramienta que ya tienes, tú eliges: conservar ambas o reemplazar la tuya.",
  "**Publish** a tool to the [community](/community) under a name you choose. Anyone can use it, rate it out of 10, or add a copy to their own library to change. Your saved progress stays private. After you change the tool you can publish it again, or unpublish at any time.":
    "**Publica** una herramienta en la [comunidad](/community) con el nombre que elijas. Cualquiera puede usarla, valorarla sobre 10 o añadir una copia a su propia biblioteca para modificarla. Tu progreso guardado sigue siendo privado. Después de cambiar la herramienta puedes volver a publicarla, o retirarla cuando quieras.",
  "**Everything at once:** Settings → Your data exports every tool, lesson, routine and setting as one file you can import later. Importing brings back everything in it except the settings.":
    "**Todo a la vez:** Ajustes → Tus datos exporta todas las herramientas, clases, rutinas y ajustes en un solo archivo que puedes importar más tarde. Al importarlo vuelve todo lo que contiene, menos los ajustes.",
  "Turn a lesson into a routine": "Convierte una clase en una rutina",
  "Paste a transcript or notes; get organized notes, a practice plan, tools and a routine.":
    "Pega una transcripción o tus notas; obtén notas ordenadas, un plan de práctica, herramientas y una rutina.",
  "**From lesson notes to a daily routine, in minutes.** Paste what your teacher told you, or describe one drill. Practice Lab builds the tools, times them into a routine and puts it on your practice calendar, then recaps how it went. Lessons and the calendar are in [Settings → Beta features](/settings#beta).":
    "**De las notas de clase a una rutina diaria, en minutos.** Pega lo que te dijo tu profesor o describe un ejercicio. Practice Lab crea las herramientas, las cronometra en una rutina y la pone en tu calendario de práctica, y luego resume cómo te fue. Las clases y el calendario están en [Ajustes → Funciones beta](/settings#beta).",
  "Open [Lessons → Add a lesson](/lessons/new). Paste a transcript (from Zoom, a voice recorder or a transcription app), open a `.txt`, `.vtt` or `.srt` file, or type your own notes.":
    "Abre [Clases → Add a lesson](/lessons/new). Pega una transcripción (de Zoom, una grabadora de voz o una app de transcripción), abre un archivo `.txt`, `.vtt` o `.srt`, o escribe tus propias notas.",
  '**Clean up with AI** fixes speech-to-text mistakes ("be flat" → B♭), drops small talk, and writes notes plus a practice plan of a few items with minutes and how to practice them.':
    '**Clean up with AI** corrige los errores del dictado por voz ("be flat" → B♭), quita la charla y escribe notas más un plan de práctica de unos pocos puntos, con minutos y cómo practicar cada uno.',
  "Each plan item links to a template that fits, or offers **Build a tool** with the lesson's context already filled in.":
    "Cada punto del plan enlaza a una plantilla adecuada, u ofrece **Crear una herramienta** con el contexto de la clase ya rellenado.",
  "Press **Make a practice routine** to turn the plan into a routine, then plan it on the calendar.":
    "Pulsa **Make a practice routine** para convertir el plan en una rutina y luego planifícala en el calendario.",
  "The original transcript stays with the lesson, so you can redo the notes later. **Redo with AI** keeps plan items you checked off or built tools for, and replaces the notes and the rest of the plan.":
    "La transcripción original se queda con la clase, así que puedes rehacer las notas más tarde. **Redo with AI** conserva los puntos del plan que marcaste como hechos o para los que creaste herramientas, y reemplaza las notas y el resto del plan.",
  "Where your data goes": "Adónde van tus datos",
  "What stays on your device, what syncs to your account, what goes to an AI provider, and how to remove it.":
    "Qué se queda en tu dispositivo, qué se sincroniza con tu cuenta, qué va a un proveedor de IA y cómo borrarlo.",
  "On this device": "En este dispositivo",
  "Without an account, your tools, versions, saved progress, lessons, routines and settings are stored in this browser (IndexedDB and local storage). Your OpenRouter key is always stored here only, encrypted, and is never sent to Practice Lab. Microphone timing (measured from the bar above tools that listen) is kept per device.":
    "Sin cuenta, tus herramientas, versiones, progreso guardado, clases, rutinas y ajustes se guardan en este navegador (IndexedDB y almacenamiento local). Tu clave de OpenRouter siempre se guarda solo aquí, cifrada, y nunca se envía a Practice Lab. El retardo del micrófono (medido desde la barra sobre las herramientas que escuchan) se guarda por dispositivo.",
  "In your account": "En tu cuenta",
  "Sign in with Google and press Move to my account on the home page, and that data goes into your account (Google Firestore), so it follows you to other devices. Other musicians can't read it unless you share it. The person who runs Practice Lab can, to run the service. Your account record holds your name and when you were last active, for the admin dashboard; no email.":
    "Inicia sesión con Google y pulsa «Mover a mi cuenta» en la página de inicio, y esos datos pasan a tu cuenta (Google Firestore), para que te sigan a otros dispositivos. Otros músicos no pueden leerlos, salvo que los compartas. La persona que gestiona Practice Lab sí puede, para mantener el servicio. El registro de tu cuenta guarda tu nombre y cuándo estuviste activo por última vez, para el panel de administración; sin correo electrónico.",
  "In your Google Drive, if you connect it":
    "En tu Google Drive, si lo conectas",
  "[My files](/files) can keep a copy, in your own Google Drive, of what you save. The files go directly between your device and Google: we don't receive or store them, and Practice Lab can see only the files it puts there.":
    "[Mis archivos](/files) puede guardar en tu propio Google Drive una copia de lo que guardas. Los archivos van directamente entre tu dispositivo y Google: nosotros no los recibimos ni los almacenamos, y Practice Lab solo puede ver los archivos que pone ahí.",
  "So you don't have to connect again each time, our server keeps an encrypted key for the connection. With it we keep your account ID, scrambled codes that stand for the connection and your Google account, when you connected, and when and how often it was last used, but not your Google email address or your files' names. A note of each time you press Connect is deleted within two days.":
    "Para que no tengas que volver a conectar tu Drive cada vez, nuestro servidor guarda una clave cifrada de la conexión. Junto con ella guardamos el identificador de tu cuenta, códigos ilegibles que representan tanto la conexión como tu cuenta de Google, cuándo lo conectaste, y cuándo y con qué frecuencia se ha usado últimamente, pero no tu dirección de correo de Google ni los nombres de tus archivos. Cada vez que pulsas Conectar queda una nota, que se borra en un plazo de dos días.",
  "If you haven't picked a folder on your computer, your browser keeps a copy of the files too; signing out removes the ones that are safely in your Drive. You can disconnect at any time in My files: we delete the key and ask Google to cancel it, and your files stay where they are. Deleting your account also deletes the key and leaves the files in your Drive. A key nobody has used for six months is deleted too.":
    "Si no has elegido una carpeta en tu equipo, tu navegador también guarda una copia de los archivos; al cerrar sesión se borran del navegador los que ya están a salvo en tu Drive. Puedes desconectarlo cuando quieras en Mis archivos: borramos la clave y le pedimos a Google que la cancele, y tus archivos se quedan donde están. Si eliminas tu cuenta, también se borra la clave y los archivos se quedan en tu Drive. Una clave que nadie haya usado en seis meses también se borra.",
  "Sent to an AI provider": "Enviado a un proveedor de IA",
  "When you build or change a tool, clean up a lesson, or use the planner, what you typed (and the tool or lesson involved) goes to OpenRouter and the model you chose. With your own key it goes straight from your browser; with free hosted AI it goes through Practice Lab's server, which keeps the cost, whether it worked, and the new tool's title, not what you typed.":
    "Cuando creas o cambias una herramienta, ordenas una clase o usas el planificador, lo que escribiste (y la herramienta o la clase en cuestión) va a OpenRouter y al modelo que elegiste. Con tu propia clave va directamente desde tu navegador; con la IA gratuita alojada pasa por el servidor de Practice Lab, que guarda el coste, si funcionó y el título de la nueva herramienta, no lo que escribiste.",
  "Sent from Song Studio": "Lo que se envía desde Song Studio",
  "A song you open in [Song Studio](/practice/song-chords-tempo-key-score) is played and analysed on your device. If you ask it to separate the instruments, or to write each instrument apart, that recording is sent to our processing service (Modal) for that one job. The service keeps no copy: the recording is deleted when the job is done.":
    "Una canción que abres en [Song Studio](/practice/song-chords-tempo-key-score) se reproduce y se analiza en tu dispositivo. Si le pides que separe los instrumentos o que escriba cada uno por separado, esa grabación se envía a nuestro servicio de procesamiento (Modal) solo para esa tarea. El servicio no guarda ninguna copia: la grabación se borra cuando termina la tarea.",
  Public: "Público",
  "Only what you publish to the community, and ratings and reviews you write, are public.":
    "Solo es público lo que publicas en la comunidad y las valoraciones y reseñas que escribes.",
  "Inside tools": "Dentro de las herramientas",
  "Tools run in a locked-down sandbox on a separate site. They can't reach the network, your account, your key or your other tools. A tool that listens gets pitch, timing and level from the app, never raw audio; MIDI notes stay on this device.":
    "Las herramientas se ejecutan en un entorno aislado y cerrado, en otro sitio. No pueden acceder a la red, a tu cuenta, a tu clave ni a tus otras herramientas. Una herramienta que escucha recibe de la app la altura, el tiempo y el nivel, nunca el audio en bruto; las notas MIDI se quedan en este dispositivo.",
  "Removing it": "Cómo borrarlo",
  "[Settings → Your data](/settings) exports everything, deletes tools, lessons or routines in bulk, clears what this browser kept from before you signed in, and deletes your account with everything in it; tools you published to the Community stay up, without your name. The [privacy policy](/privacy) has the details.":
    "[Ajustes → Tus datos](/settings) lo exporta todo, borra herramientas, clases o rutinas en bloque, limpia lo que este navegador guardó antes de que iniciaras sesión y elimina tu cuenta con todo lo que contiene; las herramientas que publicaste en la comunidad siguen disponibles, sin tu nombre. La [política de privacidad](/privacy) tiene los detalles.",
  "Developer guide": "Guía para desarrolladores",
  "How the app, the sandbox, the SDK, storage, Firebase and OpenRouter fit together.":
    "Cómo encajan la app, el sandbox, el SDK, el almacenamiento, Firebase y OpenRouter.",

  // history/BuildHistory.tsx
  "Your tool {title} is ready.": "Tu herramienta {title} está lista.",
  "Your tool is ready.": "Tu herramienta está lista.",
  Open: "Abrir",
  "A build failed: {error}": "Falló una creación: {error}",
  "A build failed.": "Falló una creación.",

  // legal/LegalPages.tsx
  "This page is in English. The English text is legally binding.":
    "Esta página está en inglés. El texto en inglés es el que obliga.",

  // lessons/LessonPage.tsx
  "Couldn't save the lesson.": "No se pudo guardar la clase.",
  "Back to your lessons": "Volver a tus clases",
  "This lesson may have been deleted.":
    "Puede que esta clase se haya eliminado.",
  "Couldn't delete the lesson.": "No se pudo eliminar la clase.",

  // library/BuildOnWebsite.tsx
  "**Want a tool made just for you?** Describe a drill on practicelabmusic.com and Practice Lab builds it. Sign in with the same account and it shows up here under Your tools.":
    "**¿Quieres una herramienta hecha solo para ti?** Describe un ejercicio en practicelabmusic.com y Practice Lab la crea. Inicia sesión con la misma cuenta y aparecerá aquí en Tus herramientas.",
  "Build your own on the website": "Crea la tuya en el sitio web",

  // library/HomeIntro.tsx
  "What is {site}?": "¿Qué es {site}?",
  "{site} is a free, browser-based practice lab for musicians: metronomes, ear trainers, tuners, rhythm and reading drills you can open with no account, plus routines that give each drill a few minutes and a calendar to plan your week.":
    "{site} es un laboratorio de práctica gratuito para músicos, en el navegador: metrónomos, entrenadores auditivos, afinadores y ejercicios de ritmo y lectura que puedes abrir sin cuenta, además de rutinas que dan a cada ejercicio unos minutos y un calendario para planificar tu semana.",
  "When no ready-made tool fits, describe the drill and AI builds one for you.":
    "Cuando ninguna herramienta lista te sirve, describe el ejercicio y la IA crea una para ti.",
  "More about Practice Lab": "Más sobre Practice Lab",
  "All {count} free tools": "Las {count} herramientas gratis",

  // library/LibraryPage.tsx
  "{site}: start practicing": "{site}: empieza a practicar",
  "Build your own music tool": "Crea tu propia herramienta musical",
  "e.g. Practice switching between G, C and D chords with a countdown":
    "p. ej., Practicar cambios entre los acordes de G, C y D con cuenta atrás",
  "Speak your idea": "Di tu idea en voz alta",
  "Build tool": "Crear herramienta",
  "Paste lesson notes": "Pegar notas de clase",
  "{title} already does this.": "{title} ya hace esto.",
  "Open it": "Abrirla",
  "free, no sign-in": "gratis, sin iniciar sesión",
  "Build my own anyway": "Crear la mía de todos modos",
  "Already in the community:": "Ya en la comunidad:",
  "Try one, or build your own.": "Prueba una, o crea la tuya.",

  // library/PracticePage.tsx
  "That practice page doesn't exist.": "Esa página de práctica no existe.",
  "See all tools": "Ver todas las herramientas",
  "Couldn't add it to your tools.": "No se pudo añadir a tus herramientas.",
  "Customize on the website": "Personalizar en el sitio web",
  "What it trains": "Qué entrena",
  "Related practice": "Práctica relacionada",
  "The tool didn't load.": "La herramienta no se cargó.",

  // library/RecentlyDeleted.tsx
  'Couldn\'t restore "{title}".': "No se pudo restaurar «{title}».",
  'Delete "{title}" for good?': '¿Borrar "{title}" para siempre?',
  "It and what it saved are deleted now, not in {count} days. This can't be undone.":
    "Se borran ahora, junto con lo que guardó, no dentro de {count} días. No se puede deshacer.",
  "Delete for good": "Borrar para siempre",
  "Recently deleted didn't load.":
    "No se cargó la lista de borradas recientemente.",
  "Recently deleted": "Borradas recientemente",
  "Tools you delete wait here for {count} days, then they're gone for good. Restoring a tool doesn't publish it to the community again, even if it was published before.":
    "Las herramientas que borras esperan aquí {count} días y después desaparecen para siempre. Restaurar una herramienta no la vuelve a publicar en la comunidad, aunque estuviera publicada.",
  "Restored {tool}. It's back in your tools. If it was published, publish it again from its page to share it.":
    "Se restauró {tool}. Volvió a tus herramientas. Si estaba publicada, vuelve a publicarla desde su página para compartirla.",
  "Deleted {when}": "Borrada {when}",
  "Last day": "Último día",
  "{count} days left": {
    one: "Queda {count} día",
    other: "Quedan {count} días",
  },
  Restore: "Restaurar",
  "Delete now": "Borrar ahora",

  // library/RelatedPractice.tsx
  "Free tools for the same practice":
    "Herramientas gratis para la misma práctica",

  // library/TemplatesPage.tsx
  "Ready-made practice tools. Open one and press Start.":
    "Herramientas de práctica listas. Abre una y pulsa Empezar.",
  "Search templates": "Buscar plantillas",
  "Search: metronome, ear training, theory…":
    "Buscar: metrónomo, entrenamiento auditivo, teoría…",
  Categories: "Categorías",
  "Recently opened": "Abiertas recientemente",
  "No templates match “{query}”.": "Ninguna plantilla coincide con «{query}».",
  New: "Nueva",
  "Practiced {when}": "Practicada {when}",
  "Opened {when}": "Abierta {when}",

  // library/ToolCard.tsx
  "Template copy": "Copia de plantilla",
  "From Community": "De la comunidad",
  TIME: "TIEM",
  PLAY: "TOCA",
  RHY: "RIT",
  EAR: "OÍDO",
  TECH: "TÉC",
  READ: "LEER",
  THRY: "TEOR",
  "Pictures aren't available right now.":
    "Las imágenes no están disponibles en este momento.",
  "No more pictures for now. Try again later.":
    "No hay más imágenes por ahora. Inténtalo más tarde.",
  "Can't draw a picture for this tool.":
    "No se puede dibujar una imagen para esta herramienta.",
  "Couldn't draw a picture. Try again.":
    "No se pudo dibujar la imagen. Inténtalo de nuevo.",
  "Drawing a picture…": "Dibujando una imagen…",
  "Couldn't remove the picture. Try again.":
    "No se pudo quitar la imagen. Inténtalo de nuevo.",
  "The export didn't finish.": "La exportación no terminó.",
  "Made {date} · changed {when}": "Creada el {date} · cambiada {when}",
  "Made {date}": "Creada el {date}",
  "Not practiced on this device yet": "Aún no practicada en este dispositivo",
  "More actions for {title}": "Más acciones para {title}",
  "Publish to the community…": "Publicar en la comunidad…",
  "Open in the community": "Abrir en la comunidad",
  "Draw a different picture": "Dibujar otra imagen",
  "Draw a picture": "Dibujar una imagen",
  "Remove the picture": "Quitar la imagen",
  "Export tool file": "Exportar archivo de herramienta",
  "Delete…": "Borrar…",
  "Open it in the community": "Ábrela en la comunidad",

  // library/YouTubeLibraryPage.tsx
  "YouTube library | Practice Lab": "Biblioteca de YouTube | Practice Lab",
  "Save YouTube videos and organize them for your lessons.":
    "Guarda videos de YouTube y organízalos para tus clases.",
  "Couldn't load your video library.":
    "No se pudo cargar tu biblioteca de videos.",
  "This video is already in your library.":
    "Este video ya está en tu biblioteca.",
  "Remove saved video?": "¿Quitar el video guardado?",
  "Remove {title} from your library. Playlists, lessons and routines keep their copies of the link.":
    "Quita {title} de tu biblioteca. Las listas, clases y rutinas conservan sus copias del enlace.",
  "Remove video": "Quitar video",
  "Couldn't remove the video. Try again.":
    "No se pudo quitar el video. Inténtalo de nuevo.",
  "Loading your videos…": "Cargando tus videos…",
  "Save a video to get started": "Guarda un video para empezar",
  "Save a video": "Guardar un video",
  "Saved videos": "Videos guardados",
  "Filter by category": "Filtrar por categoría",
  "Find a saved video": "Buscar un video guardado",
  "No saved videos match.": "Ningún video guardado coincide.",
  Uncategorized: "Sin categoría",
  Edit: "Editar",
  "Add to lesson or routine": "Añadir a una clase o rutina",
  "Couldn't load your lessons.": "No se pudieron cargar tus clases.",
  "Couldn't load your routines.": "No se pudieron cargar tus rutinas.",
  "This lesson is no longer available.": "Esta clase ya no está disponible.",
  "Couldn't attach the video.": "No se pudo añadir el video.",
  Destination: "Destino",
  Lesson: "Clase",
  "Practice routine": "Rutina de práctica",
  "Choose a lesson": "Elige una clase",
  "Choose a practice routine": "Elige una rutina de práctica",
  "Choose…": "Elige…",
  "No saved lessons": "No hay clases guardadas",
  "No saved routines": "No hay rutinas guardadas",
  "Add video": "Añadir video",
  "Video added to the lesson.": "Video añadido a la clase.",
  "Video added to the routine.": "Video añadido a la rutina.",
  "Paste a valid YouTube video link.":
    "Pega un enlace válido de un video de YouTube.",
  "Enter a title for the video.": "Escribe un título para el video.",
  "Couldn't save the video.": "No se pudo guardar el video.",
  "YouTube link": "Enlace de YouTube",
  Title: "Título",
  "Category (optional)": "Categoría (opcional)",
  "Saving…": "Guardando…",
  "Save changes": "Guardar cambios",
  "Save video": "Guardar video",

  // library/YourToolsPage.tsx
  "Your tools | Practice Lab": "Tus herramientas | Practice Lab",
  "Every practice tool in your account.":
    "Todas las herramientas de práctica de tu cuenta.",
  "Every practice tool you've built, customized or imported.":
    "Todas las herramientas de práctica que has creado, personalizado o importado.",
  "{shown} of {total}": "{shown} de {total}",
  "{count} tools": {
    one: "{count} herramienta",
    other: "{count} herramientas",
  },
  "Search your tools": "Buscar en tus herramientas",
  "Open a tool file (.html) someone shared, or one you exported":
    "Abre un archivo de herramienta (.html) que alguien compartió, o uno que exportaste",
  "Import tool file": "Importar archivo de herramienta",
  "Start from code you wrote or pasted":
    "Empieza con código que escribiste o pegaste",
  "Paste code": "Pegar código",
  "One zip of every tool. Each file opens on its own in a browser.":
    "Un zip con todas las herramientas. Cada archivo se abre por sí solo en un navegador.",
  "One zip of every tool. Each file opens on its own, and you can import it again.":
    "Un zip con todas las herramientas. Cada archivo se abre por sí solo y puedes volver a importarlo.",
  "Export all": "Exportar todo",
  "Your tools didn't load.": "Tus herramientas no se cargaron.",
  "No tools yet": "Aún no hay herramientas",
  "Open a template": "Abrir una plantilla",
  "Tools you save are kept here.":
    "Las herramientas que guardes se quedan aquí.",
  "No matches": "Sin resultados",
  "None of your tools match “{query}”. {action}":
    "Ninguna de tus herramientas coincide con «{query}». {action}",
  "Clear the search": "Borrar la búsqueda",

  // library/files.ts
  "The tool player didn't load. Try the export again.":
    "No se cargó el reproductor de la herramienta. Vuelve a intentar la exportación.",
  "There are no tools to export.": "No hay herramientas para exportar.",
  "You already have {title}": "Ya tienes {title}",
  "This file is a version of one of your tools. Keep both adds it as a new tool; Replace puts it in place of yours.":
    "Este archivo es una versión de una de tus herramientas. Conservar ambas la añade como herramienta nueva; Reemplazar la pone en lugar de la tuya.",
  "Keep both": "Conservar ambas",
  Replace: "Reemplazar",
  "That file is too large to be a tool file.":
    "Ese archivo es demasiado grande para ser un archivo de herramienta.",
  "Imported {name}": "Importado: {name}",
  "Imported from {name}": "Importado desde {name}",
  "Replaced {title} with the file.": "{title} se reemplazó con el archivo.",
  "just now": "justo ahora",
  "{count} min ago": "hace {count} min",
  "{count} h ago": "hace {count} h",
  "{count} days ago": { one: "hace {count} día", other: "hace {count} días" },

  // library/home/AppHome.tsx
  "Go to the rest of your tools": "Ver el resto de tus herramientas",
  "Recently deleted ({count}): restore a tool":
    "Borradas recientemente ({count}): restaura una herramienta",

  // library/home/HomeSections.tsx
  Continue: "Continuar",
  "All tools": "Todas las herramientas",
  "Couldn't save the routine. Try again.":
    "No se pudo guardar la rutina. Inténtalo de nuevo.",
  "Your routines": "Tus rutinas",
  "New routine": "Nueva rutina",
  "Your routines didn't load.": "Tus rutinas no se cargaron.",
  "A routine plays a few tools in a row, with minutes for each.":
    "Una rutina abre varias herramientas seguidas, con minutos para cada una.",
  "Try the 10-minute warm-up": "Prueba el calentamiento de 10 minutos",
  "{minutes} min": "{minutes} min",
  "{count} steps": { one: "{count} paso", other: "{count} pasos" },
  "Start {routine}": "Empezar {routine}",
  Start: "Empezar",
  "New routine: pick its tools": "Nueva rutina: elige sus herramientas",
  "Create routine": "Crear rutina",

  // library/home/YourSetups.tsx
  "Your setups didn't load.": "Tus configuraciones no se cargaron.",
  'Removed "{name}".': "Se quitó «{name}».",
  "Couldn't remove the setup. Try again.":
    "No se pudo quitar la configuración. Inténtalo de nuevo.",
  "Your setups": "Tus configuraciones",
  "{count} setups": {
    one: "{count} configuración",
    other: "{count} configuraciones",
  },
  "{tool} · saved {when}": "{tool} · guardada {when}",
  'Remove "{name}"': "Quitar «{name}»",

  // library/home/daily-five.ts
  "Any tempo and time signature, with accents.":
    "Cualquier tempo y compás, con acentos.",
  "Tune any instrument, or play long tones on a drone.":
    "Afina cualquier instrumento o toca notas largas sobre un bordón.",
  "Choose the chords; a band plays them with you.":
    "Elige los acordes y una banda los toca contigo.",
  "Name intervals, chords, scales and progressions.":
    "Nombra intervalos, acordes, escalas y progresiones.",
  "Record a loop and play over it.": "Graba un bucle y toca encima.",

  // library/template-update.ts
  "{title} (old copy)": "{title} (copia anterior)",
  "Kept before updating to the latest {title}":
    "Conservada antes de actualizar a la última {title}",
  "Updated to the latest {title}": "Actualizada a la última {title}",

  // live/EchoNotice.tsx
  "Turn music mode off": "Desactivar el modo música",
  "{name} hears an echo of themselves.":
    "{name} oye el eco de su propio sonido.",
  "The other person hears an echo of themselves.":
    "La otra persona oye el eco de su propio sonido.",
  "Your microphone is picking up your speakers. Headphones fix it. Turning music mode off helps most with talking, but can cut off long notes.":
    "Tu micrófono está captando tus altavoces. Con auriculares se soluciona. Desactivar el modo música ayuda sobre todo al hablar, pero puede cortar las notas largas.",

  // live/LiveRoomPage.tsx
  "Lost the connection to the lesson.": "Se perdió la conexión con la clase.",
  "What was said after you saved the lesson isn't in it, because you changed its transcript. Copy it from here.":
    "Lo que se dijo después de guardar la clase no está en ella, porque cambiaste su transcripción. Cópialo desde aquí.",
  "Couldn't end the lesson.": "No se pudo terminar la clase.",
  "Back to live lessons": "Volver a las clases en directo",
  "This live lesson doesn't exist. Check the link.":
    "Esta clase en directo no existe. Revisa el enlace.",

  // live/PreCallCheck.tsx
  "The test sound came out of your speakers and into your microphone, so the other person would hear themselves back. Put headphones on and play it again, or turn music mode off.":
    "El sonido de prueba salió por tus altavoces y entró en tu micrófono, así que la otra persona se oiría a sí misma. Ponte auriculares y reprodúcelo otra vez, o desactiva el modo música.",
  "Your microphone didn't pick up the test sound, so the other person won't hear themselves back. If you didn't hear it either, turn your volume up.":
    "Tu micrófono no captó el sonido de prueba, así que la otra persona no se oirá a sí misma. Si tú tampoco lo oíste, sube el volumen.",
  "Couldn't tell whether your microphone heard it. Play it again while nothing else is sounding.":
    "No se pudo saber si tu micrófono lo captó. Reprodúcelo otra vez cuando no suene nada más.",

  // practice/PlayRoutinePage.tsx
  "This device's storage is full, so this practice can't be picked up again after a reload. Save it when you finish.":
    "El almacenamiento de este dispositivo está lleno, así que esta práctica no se podrá retomar si recargas la página. Guárdala cuando termines.",
  "Back to the calendar": "Volver al calendario",
  "This routine may have been deleted.":
    "Puede que esta rutina se haya eliminado.",
  "Couldn't save this practice.": "No se pudo guardar esta práctica.",
  "Picked up where you left off.": "Seguimos donde lo dejaste.",
  "Start over": "Empezar de nuevo",
  "Discard this session?": "¿Descartar esta sesión?",
  "What you just practiced won't be saved, and it won't count toward your history or your streak.":
    "Lo que acabas de practicar no se guardará y no contará en tu historial ni en tu racha.",
  Discard: "Descartar",
  "Finish without sending": "Terminar sin enviar",
  "Couldn't load this drill's tool.":
    "No se pudo cargar la herramienta de este ejercicio.",

  // practice/RoutinePage.tsx
  'Removed "{title}" from the routine.': 'Se quitó "{title}" de la rutina.',
  "A routine holds {count} steps. Take one out before bringing this one back.":
    "Una rutina admite {count} pasos. Quita uno antes de recuperar este.",
  "Couldn't delete the routine.": "No se pudo eliminar la rutina.",
  "Add steps": "Añadir pasos",
  "Add to the routine": "Añadir a la rutina",

  // practice/RoutinesSection.tsx
  "Couldn't save the routine.": "No se pudo guardar la rutina.",

  // practice/SharePanel.tsx
  "Couldn't share the routine.": "No se pudo compartir la rutina.",
  "Couldn't stop sharing.": "No se pudo dejar de compartir.",
  "Just “{title}” (has its own link)":
    "Solo “{title}” (tiene su propio enlace)",

  // practice/SharedRoutinePage.tsx
  "Couldn't load the recaps.": "No se pudieron cargar los resúmenes.",
  "This link doesn't lead to a shared routine. Ask whoever sent it for a new one.":
    "Este enlace no lleva a una rutina compartida. Pide uno nuevo a quien te lo envió.",
  "Left out, because its tool isn't published any more: {titles}":
    "Omitido porque su herramienta ya no está publicada: {titles}",
  "Couldn't add it.": "No se pudo añadir.",

  // practice/StepPicker.tsx
  "Everyday tools": "Herramientas de cada día",
  "More built-in tools": "Más herramientas incluidas",
  "Tick the tools to practice, in the order you want them.":
    "Marca las herramientas que quieres practicar, en el orden que prefieras.",
  "Find a tool": "Buscar una herramienta",
  "Find a tool…": "Buscar una herramienta…",
  "No tool called “{query}”.": "Ninguna herramienta se llama «{query}».",
  "{count} tools ticked": {
    one: "{count} herramienta marcada",
    other: "{count} herramientas marcadas",
  },
  "Nothing ticked yet": "Nada marcado todavía",

  // practice/deliver-recap.ts
  "Your practice is saved, but the recap didn't reach {teacher}.":
    "Tu práctica está guardada, pero el resumen no le llegó a {teacher}.",
  "Your recap hasn't reached {teacher} yet. It will be sent when this device is back online.":
    "Tu resumen aún no le ha llegado a {teacher}. Se enviará cuando este dispositivo vuelva a tener conexión.",

  // profiles/PostPages.tsx
  "Discover musicians": "Descubrir músicos",
  "This post may have been deleted, or it isn't public.":
    "Puede que esta publicación se haya eliminado o que no sea pública.",
  "Couldn't delete the comment.": "No se pudo eliminar el comentario.",
  "Couldn't delete the post.": "No se pudo eliminar la publicación.",
  "[Make a public profile](/profile) to comment: its name goes on your comments.":
    "[Crea un perfil público](/profile) para comentar: su nombre aparece en tus comentarios.",
  "Couldn't send the comment.": "No se pudo enviar el comentario.",
  "Deleted user": "Usuario eliminado",
  "Couldn't save the post.": "No se pudo guardar la publicación.",

  // profiles/ProfilePages.tsx
  "No one has the name @{username}.": "Nadie tiene el nombre @{username}.",
  "Couldn't save your profile.": "No se pudo guardar tu perfil.",
  "The musicians didn't load.": "Los músicos no se cargaron.",

  // sandbox/LooperPanel.tsx
  "Looper checking the input": "Looper comprobando la entrada",
  Stop: "Detener",
  "Looper records in a moment": "El looper graba en un momento",
  "Looper recording": "Looper grabando",
  "Looper overdubbing layer {layer}": "Looper grabando la capa {layer} encima",
  empty: "vacío",
  waiting: "esperando",
  recording: "grabando",
  overdubbing: "grabando encima",
  playing: "sonando",
  stopped: "detenido",
  Loop: "Loop",
  "{count} layers": { one: "{count} capa", other: "{count} capas" },
  "half speed": "media velocidad",
  reversed: "al revés",
  "first layer in a moment": "primera capa en un momento",
  "recording the first layer": "grabando la primera capa",
  "Stop loop": "Detener loop",
  "Clear loop": "Borrar loop",
  "Got it": "Entendido",

  // sandbox/MarkerList.tsx
  Markers: "Marcadores",
  "Add marker": "Añadir marcador",
  "Mark the intro, verse or solo to jump and loop between them.":
    "Marca la intro, la estrofa o el solo para saltar entre ellos y repetirlos en loop.",
  "New name for {name}": "Nuevo nombre para {name}",
  "Jump to {name} at {time}": "Saltar a {name} en {time}",
  "Loop {name} to {next}": "Repetir de {name} a {next}",
  "Loop {name} to the end": "Repetir de {name} hasta el final",
  "Loop to {next}": "Repetir hasta {next}",
  "Loop to the end": "Repetir hasta el final",
  "Rename {name}": "Renombrar {name}",
  "Remove {name}": "Quitar {name}",

  // sandbox/MediaPanel.tsx
  "Full mix": "Mezcla completa",
  "band\u0004Bass": "Graves",
  Middle: "Medios",
  "band\u0004Treble": "Agudos",
  Vocals: "Voz",
  Drums: "Batería",
  "instrument\u0004Bass": "Bajo",
  "Other instruments": "Otros instrumentos",
  "Nothing was recorded. Check the microphone and try again.":
    "No se grabó nada. Revisa el micrófono y vuelve a intentarlo.",
  "This tool plays audio files. Try an MP3, M4A, WAV or OGG.":
    "Esta herramienta reproduce archivos de audio. Prueba con un MP3, M4A, WAV u OGG.",
  "Videos can't be separated yet: open the song as audio.":
    "Los videos aún no se pueden separar: abre la canción como audio.",
  "Songs up to six and a half minutes can be separated.":
    "Se pueden separar canciones de hasta seis minutos y medio.",
  "The song couldn't be separated.": "No se pudo separar la canción.",
  "This browser couldn't mix the separated parts.":
    "Este navegador no pudo mezclar las partes separadas.",
  "Press Play to hear the change.": "Pulsa Play para oír el cambio.",
  "This browser can't transpose or filter this file.":
    "Este navegador no puede transponer ni filtrar este archivo.",
  "Press Play to start; the browser needs a click first.":
    "Pulsa Play para empezar; el navegador necesita un clic primero.",
  "This part couldn't be saved. Try again.":
    "No se pudo guardar esta parte. Inténtalo de nuevo.",
  "The tool didn't give a video link.":
    "La herramienta no dio un enlace de video.",
  "Audio player for this tool": "Reproductor de audio de esta herramienta",
  "Media player for this tool": "Reproductor multimedia de esta herramienta",
  "Open a recording to practice with": "Abre una grabación para practicar",
  "Open a song or video to practice with":
    "Abre una canción o un video para practicar",
  "The file stays on this device and plays here, unless you ask to separate its instruments or to write each one apart: then it is sent to Practice Lab's service for that. The tool only sees where it's playing.":
    "El archivo se queda en este dispositivo y se reproduce aquí, a menos que pidas separar sus instrumentos o escribir cada uno por separado: entonces se envía al servicio de Practice Lab que lo hace. La herramienta solo ve por dónde va.",
  "The file stays on this device and plays here; the tool only sees where it's playing.":
    "El archivo se queda en este dispositivo y se reproduce aquí; la herramienta solo ve por dónde va.",
  Recording: "Grabación",
  "This browser can't record a video's sound: that works in Chrome or Edge on a computer. Play the video on another device or speaker and record it with the microphone instead.":
    "Este navegador no puede grabar el sonido de un video: eso funciona en Chrome o Edge en una computadora. Reproduce el video en otro dispositivo o altavoz y grábalo con el micrófono.",
  "Record with the microphone": "Grabar con el micrófono",
  "Open another file": "Abrir otro archivo",
  "Open an audio file": "Abrir un archivo de audio",
  "Open a video": "Abrir un video",
  "Open audio or video": "Abrir audio o video",
  "Saved recordings": "Grabaciones guardadas",
  "Record again": "Grabar de nuevo",
  "Record yourself": "Grábate",
  "or drop a file here. MP3, M4A, WAV, OGG, FLAC.":
    "o suelta un archivo aquí. MP3, M4A, WAV, OGG, FLAC.",
  "or drop a file here. MP3, M4A, WAV, OGG, FLAC, MP4, MOV or WebM.":
    "o suelta un archivo aquí. MP3, M4A, WAV, OGG, FLAC, MP4, MOV o WebM.",
  "player\u0004Pause": "Pausa",
  "player\u0004Play": "Reproducir",
  "{count} passes": { one: "{count} pasada", other: "{count} pasadas" },
  "This browser can't play that file. Try an MP3, M4A, WAV or OGG.":
    "Este navegador no puede reproducir ese archivo. Prueba con un MP3, M4A, WAV u OGG.",
  "This browser can't play that file. Try an MP3, M4A, WAV, MP4 or WebM.":
    "Este navegador no puede reproducir ese archivo. Prueba con un MP3, M4A, WAV, MP4 o WebM.",
  Position: "Posición",
  "{time} of {total}": "{time} de {total}",
  Speed: "Velocidad",
  Transpose: "Transponer",
  "Original key": "Tonalidad original",
  "{sign}{count} semitones": {
    one: "{sign}{count} semitono",
    other: "{sign}{count} semitonos",
  },
  Hear: "Escuchar",
  Mirror: "Espejo",
  "Mark A": "Marcar A",
  "Mark B": "Marcar B",
  Gap: "Pausa",
  "{seconds} s": "{seconds} s",
  "Whole file": "Archivo completo",
  "Speed trainer: {from}% → {to}%, +{step}% a pass":
    "Entrenador de velocidad: {from} % → {to} %, +{step} % por pasada",
  "Stop training": "Detener entrenamiento",
  Instruments: "Instrumentos",
  "All at full": "Todo al máximo",
  "Separating the song. This takes about a minute, up to two for a long song; keep this page open.":
    "Separando la canción. Tarda alrededor de un minuto, hasta dos si es larga; deja esta página abierta.",
  "Separate this song into vocals, drums, bass and the other instruments, to hear or silence each one. For this the song is sent to Practice Lab's separation service, which deletes it as soon as the parts come back. The parts are kept on this device.":
    "Separa esta canción en voz, batería, bajo y los demás instrumentos para escuchar o silenciar cada uno. Para ello, la canción se envía al servicio de separación de Practice Lab, que la borra en cuanto devuelve las partes. Las partes se guardan en este dispositivo.",
  "Separate the instruments": "Separar los instrumentos",
  "Marker {number}": "Marcador {number}",
  'Removed the marker "{name}".': 'Se quitó el marcador "{name}".',
  "To send the song, press {button} in the player's Instruments.":
    "Para enviar la canción, pulsa «{button}» en «Instrumentos» del reproductor.",
  "{left} of {of} free separations left today.":
    "Te quedan {left} de {of} separaciones gratis hoy.",
  "{left} of {of} free separations left today without an account.":
    "Te quedan {left} de {of} separaciones gratis hoy sin cuenta.",

  // sandbox/MicBlocked.tsx
  "Open Settings": "Abrir Ajustes",

  // sandbox/RecordInputPicker.tsx
  "That input isn't connected. Choose another one (or the built-in microphone) and try again.":
    "Esa entrada no está conectada. Elige otra (o el micrófono integrado) y vuelve a intentarlo.",
  "Default microphone": "Micrófono predeterminado",
  "input {number}": "entrada {number}",
  "Recording from {input}": "Grabando desde {input}",
  "Takes are recorded from this input. For a guitar, choose your audio interface and the input it's plugged into.":
    "Las tomas se graban desde esta entrada. Para una guitarra, elige tu interfaz de audio y la entrada a la que está conectada.",
  "Input device": "Dispositivo de entrada",
  "Show inputs": "Mostrar entradas",
  "Input channel": "Canal de entrada",
  "All inputs, mixed": "Todas las entradas, mezcladas",
  "Input {number}": "Entrada {number}",
  "Stop checking": "Dejar de comprobar",
  "Check input": "Comprobar entrada",
  "Input level": "Nivel de entrada",
  "This input has {count} channels, so input {input} isn't there: all inputs are mixed instead.":
    {
      one: "Esta entrada tiene {count} canal, así que la entrada {input} no existe: se mezclan todas las entradas.",
      other:
        "Esta entrada tiene {count} canales, así que la entrada {input} no existe: se mezclan todas las entradas.",
    },
  "Too loud: turn down the gain on the interface.":
    "Demasiado fuerte: baja la ganancia en la interfaz.",
  "Play a few notes: set the gain so the bar moves well but doesn't reach the end.":
    "Toca unas notas: ajusta la ganancia para que la barra se mueva bien sin llegar al final.",

  // sandbox/RecordingNow.tsx
  "{time} recorded, at most {limit}": "{time} grabados, como máximo {limit}",

  // sandbox/SoundCheck.tsx
  "All set": "Todo listo",
  "Hold one side to the microphone": "Acerca un lado al micrófono",
  "Checking your sound": "Comprobando tu sonido",
  "Put your headphones back on.": "Vuelve a ponerte los auriculares.",
  "Your timing will be judged by what you really hear.":
    "Tu ritmo se juzgará por lo que oyes de verdad.",
  "On headphones, hold one side right against this device's microphone until this goes away. On speakers, turn the volume up.":
    "Con auriculares, pega un lado al micrófono de este dispositivo hasta que esto desaparezca. Con altavoces, sube el volumen.",
  "You'll hear a few chirps. Stay quiet for a few seconds: nothing to tap.":
    "Oirás unos pitidos cortos. Guarda silencio unos segundos: no hay que tocar nada.",
  Skip: "Omitir",
  "Timing uses this device's own figures, which can be a little off.":
    "El ritmo usa los datos propios de este dispositivo, que pueden fallar un poco.",
  Details: "Detalles",
  "Timing is set for these speakers or headphones.":
    "El ritmo está ajustado para estos altavoces o auriculares.",
  "Timing hasn't been checked on these speakers or headphones.":
    "El ritmo no se ha comprobado con estos altavoces o auriculares.",
  "Check again": "Comprobar de nuevo",
  "Check now": "Comprobar ahora",
  "Bluetooth headphones play late, often by a quarter of a second. Check them once so your taps are judged fairly.":
    "Los auriculares Bluetooth suenan tarde, a menudo un cuarto de segundo. Compruébalos una vez para que tus toques se juzguen bien.",
  "New speakers or headphones? Check them once so your taps are judged fairly.":
    "¿Altavoces o auriculares nuevos? Compruébalos una vez para que tus toques se juzguen bien.",

  // sandbox/TakesPanel.tsx
  "That didn't work.": "No funcionó.",
  "Your takes": "Tus tomas",
  "({count}, kept on this device)": "({count}, guardadas en este dispositivo)",
  "Name for {name}": "Nombre para {name}",
  "{bpm} BPM": "{bpm} BPM",
  "Play {name}": "Reproducir {name}",
  "Save {name}": "Guardar {name}",
  "Delete {name}": "Eliminar {name}",
  "Recording starts in a moment": "La grabación empieza en un momento",
  "Listening (not kept)": "Escuchando (no se guarda)",
  "Recording a take": "Grabando una toma",

  // sandbox/ToolFrame.tsx
  "This tool stopped responding": "Esta herramienta dejó de responder",
  "This tool tried to leave the sandbox":
    "Esta herramienta intentó salir del entorno aislado",
  "This tool couldn't start": "Esta herramienta no pudo iniciarse",
  "Practice Lab is asking to use the microphone. Choose Allow so this tool can hear the notes and beats you play. The sound stays on this device: the tool gets only the notes and beats, never the recording.":
    "Practice Lab está pidiendo usar el micrófono. Elige Permitir para que esta herramienta oiga las notas y los pulsos que tocas. El sonido se queda en este dispositivo: la herramienta solo recibe las notas y los pulsos, nunca la grabación.",
  "Your browser is asking to use the microphone. Choose Allow so this tool can hear the notes and beats you play. The sound stays on this device: the tool gets only the notes and beats, never the recording.":
    "Tu navegador está pidiendo usar el micrófono. Elige Permitir para que esta herramienta oiga las notas y los pulsos que tocas. El sonido se queda en este dispositivo: la herramienta solo recibe las notas y los pulsos, nunca la grabación.",
  "Open a file in {tool}": "Abrir un archivo en {tool}",
  "Reset {title}?": "¿Restablecer {title}?",
  "The tool starts over and forgets everything it saved: scores and streaks, the settings you chose, and what was due for review. Signed in, that clears it on all your devices, not just this one. Recorded takes, loops and what it keeps for you (like saved riffs or scores) stay; delete those in Settings.":
    "La herramienta empieza de cero y olvida todo lo que guardó: puntuaciones y rachas, los ajustes que elegiste y lo que tocaba repasar. Con la sesión iniciada, esto se borra en todos tus dispositivos, no solo en este. Las tomas grabadas, los bucles y lo que guarda para ti (como riffs o partituras guardados) se conservan; bórralos en Ajustes.",
  Reset: "Restablecer",
  "Listening to the microphone and MIDI": "Escuchando el micrófono y MIDI",
  "Listening to the microphone": "Escuchando el micrófono",
  "Listening to MIDI": "Escuchando MIDI",
  "Stop mic": "Detener micrófono",
  "Stop MIDI": "Detener MIDI",
  "How to use": "Cómo se usa",
  "Open tuner": "Abrir afinador",
  "Allow the microphone to record this loop. The sound stays on this device. Choose an audio interface if your guitar is plugged into one.":
    "Permite el micrófono para grabar este bucle. El sonido se queda en este dispositivo. Elige una interfaz de audio si tu guitarra está conectada a una.",
  "The loop was cleared.": "Se borró el bucle.",
  "Delete “{name}”?": "¿Eliminar «{name}»?",
  "This take will be removed from this device. This can't be undone.":
    "Esta toma se eliminará de este dispositivo. No se puede deshacer.",
  "Restart tool": "Reiniciar herramienta",

  // sandbox/ToolTrouble.tsx
  "This tool hit a problem while starting":
    "Esta herramienta tuvo un problema al iniciarse",
  "Part of it may be missing or not work. Press Restart tool to start it again.":
    "Puede que falte una parte o que no funcione. Pulsa Reiniciar herramienta para iniciarla de nuevo.",
  "Some instrument sounds didn't load, so a simpler sound is playing instead. Check your internet connection, then press Restart tool.":
    "Algunos sonidos de instrumentos no se cargaron, así que suena uno más sencillo en su lugar. Revisa tu conexión a internet y pulsa Reiniciar herramienta.",

  // sandbox/TunerDialog.tsx
  Tuner: "Afinador",
  "The tuner couldn't be opened.": "No se pudo abrir el afinador.",

  // sandbox/VideoPanel.tsx
  "{name} practice video": "Video de práctica de {name}",
  "Exit full page": "Salir de pantalla completa",
  "Loading this player connects to {name}.":
    "Cargar este reproductor conecta con {name}.",
  "Load {name} video": "Cargar video de {name}",
  "Player size": "Tamaño del reproductor",
  "Show the video across the whole window, with its practice controls under it":
    "Mostrar el video en toda la ventana, con sus controles de práctica debajo",
  "Full page": "Pantalla completa",
  "Dismiss video": "Cerrar video",

  // sandbox/full-page.tsx
  "Exit full screen": "Salir de pantalla completa",

  // sandbox/looper-tip.ts
  "Use headphones for clean overdubs: the speaker's sound gets into the microphone.":
    "Usa auriculares para grabar capas limpias: el sonido del altavoz se mete en el micrófono.",
  "Use headphones for clean layers: the microphone hears the speaker.":
    "Usa auriculares para capas limpias: el micrófono oye el altavoz.",

  // sandbox/looper-undo.ts
  "Layer {number} was deleted.": "Se borró la capa {number}.",

  // sandbox/media-recorder.ts
  "The microphone is blocked here. Allow it in the browser's (or phone's) settings, or open a recording instead.":
    "El micrófono está bloqueado aquí. Permítelo en los ajustes del navegador (o del teléfono), o abre una grabación.",
  "No microphone found. Plug one in, or open a recording instead.":
    "No se encontró ningún micrófono. Conecta uno o abre una grabación.",
  "Couldn't start recording on this device. Open a recording instead.":
    "No se pudo empezar a grabar en este dispositivo. Abre una grabación.",

  // sandbox/open-handed.ts
  "{tool} didn't open {name}. Press “{button}” there and choose it.":
    "{tool} no abrió {name}. Pulsa “{button}” allí y elígelo.",

  // sandbox/sound-check.ts
  "The microphone was disconnected.": "El micrófono se desconectó.",
  "The microphone couldn't hear the test sound, so nothing was measured.":
    "El micrófono no pudo oír el sonido de prueba, así que no se midió nada.",

  // sandbox/stems.ts
  "The separation service is busy right now, so your song wasn't separated. This didn't use one of today's songs. Try again in a few minutes.":
    "El servicio de separación está muy ocupado ahora, así que tu canción no se separó. No cuenta como una de las canciones de hoy. Vuelve a intentarlo en unos minutos.",

  // sandbox/tool-bar.tsx
  "Full screen": "Pantalla completa",

  // services/community.ts
  "piano and keys": "piano y teclados",
  guitar: "guitarra",
  bass: "bajo",
  voice: "voz",
  strings: "cuerdas",
  "winds and brass": "vientos y metales",
  "drums and percussion": "batería y percusión",
  beginner: "principiante",
  intermediate: "intermedio",
  advanced: "avanzado",
  "This tool can't be published: its file isn't valid or is too big. Open it in the workshop, fix it and try again.":
    "Esta herramienta no se puede publicar: su archivo no es válido o es demasiado grande. Ábrela en el taller, corrígela e inténtalo de nuevo.",

  // services/delete-account.ts
  "Nothing was deleted. Google needs you to sign in again before your account can be deleted. Try again and finish signing in; if no sign-in window opened, allow pop-ups for this site.":
    "No se borró nada. Google necesita que vuelvas a iniciar sesión antes de borrar tu cuenta. Inténtalo de nuevo y termina de iniciar sesión; si no se abrió ninguna ventana, permite las ventanas emergentes en este sitio.",
  "Your account isn't deleted yet: what was in it is gone, but we couldn't refund any unused credit, so the account was kept. Delete your account again to finish. If it keeps failing, use the contact form on the About page.":
    "Tu cuenta aún no se ha eliminado: su contenido ya se borró, pero no se pudieron reembolsar los créditos sin usar, así que la cuenta se ha conservado. Vuelve a eliminar la cuenta para terminar. Si sigue fallando, usa el formulario de contacto de la página Acerca de.",
  "Your account isn't deleted yet: it took so long that you need to sign in again. Delete your account again to finish.":
    "Tu cuenta aún no se ha eliminado: ha tardado tanto que tienes que volver a iniciar sesión. Vuelve a eliminar la cuenta para terminar.",
  "Your account isn't deleted yet: some of what's in it couldn't be removed. Check your connection and delete your account again to finish.":
    "Tu cuenta aún no se ha eliminado: parte de su contenido no se pudo borrar. Comprueba tu conexión y vuelve a eliminar la cuenta para terminar.",

  // services/download.ts
  "{name} couldn't be saved.": "No se pudo guardar {name}.",

  // services/keep-data.ts
  "Safari may clear recordings and progress kept on this device after seven days without a visit. To keep them, add Practice Lab to your Home Screen, or sign in so your progress is kept in your account.":
    "Safari puede borrar las grabaciones y el progreso guardados en este dispositivo tras siete días sin visitas. Para conservarlos, añade Practice Lab a tu pantalla de inicio o inicia sesión para que tu progreso se guarde en tu cuenta.",
  "This wasn't saved: this device's storage is full or blocked (a private window can block it). Free some space, or sign in to keep your progress in your account.":
    "No se guardó: el almacenamiento de este dispositivo está lleno o bloqueado (una ventana privada puede bloquearlo). Libera espacio o inicia sesión para guardar tu progreso en tu cuenta.",

  // services/mic-access.ts
  "Settings › Practice Lab › Microphone": "Ajustes › Practice Lab › Micrófono",
  "Practice Lab doesn't have permission to use the microphone. Turn it on in {setting}, then try again.":
    "Practice Lab no tiene permiso para usar el micrófono. Actívalo en {setting} y vuelve a intentarlo.",
  "Microphone access was blocked. To turn it back on, open the site settings (the icon left of the address) and allow the microphone, then try again.":
    "Se bloqueó el acceso al micrófono. Para volver a activarlo, abre los ajustes del sitio (el icono a la izquierda de la dirección), permite el micrófono y vuelve a intentarlo.",

  // services/output-device.ts
  "this device's speaker": "el altavoz de este dispositivo",
  "wired headphones": "auriculares con cable",
  "Bluetooth headphones": "auriculares Bluetooth",
  "these speakers or headphones": "estos altavoces o auriculares",

  // services/phone-sound.ts
  "Stopped because the phone needed the sound (a call, Siri or an alarm). Start again when you're ready.":
    "Se detuvo porque el teléfono necesitó el sonido (una llamada, Siri o una alarma). Vuelve a empezar cuando estés listo.",
  "Stopped when Practice Lab left the screen: it doesn't listen in the background. Start again when you're ready.":
    "Se detuvo cuando Practice Lab salió de la pantalla: no escucha en segundo plano. Vuelve a empezar cuando estés listo.",

  // services/sign-in-handoff.ts
  "You're signed in here as {name}. Switch to the account you use in the Practice Lab app?":
    "Aquí tienes la sesión iniciada como {name}. ¿Cambiar a la cuenta que usas en la app de Practice Lab?",

  // tool/KeepScore.tsx
  "**Sign in to keep your score.** Signed out, it stays only in this browser.":
    "**Inicia sesión para guardar tu puntuación.** Sin sesión, solo se queda en este navegador.",

  // tool/PermissionBadges.tsx
  "Uses the microphone": "Usa el micrófono",
  "Uses MIDI keyboards": "Usa teclados MIDI",
  "Offers YouTube videos": "Ofrece videos de YouTube",
  "Plays your recordings": "Reproduce tus grabaciones",
  "Offers online videos": "Ofrece videos en línea",
  "Plays your audio and video": "Reproduce tu audio y video",
  "Offers files to save": "Ofrece archivos para guardar",
  "Records takes": "Graba tomas",
  "The player connects to YouTube when you choose to load it.":
    "El reproductor se conecta a YouTube cuando eliges cargarlo.",
  "The player connects to YouTube, TikTok, Facebook or Instagram when you choose to load it.":
    "El reproductor se conecta a YouTube, TikTok, Facebook o Instagram cuando eliges cargarlo.",
  "You open a file on this device; it plays in the app and is never uploaded.":
    "Abres un archivo de este dispositivo; se reproduce en la app y nunca se sube.",
  "You open a file on this device; it plays in the app. It stays on this device unless you ask to separate a song's instruments or to write each one apart: then the song is sent to Practice Lab's service for that.":
    "Abres un archivo de este dispositivo; se reproduce en la app. Se queda en este dispositivo a menos que pidas separar los instrumentos de una canción o escribir cada uno por separado: entonces la canción se envía al servicio de Practice Lab que lo hace.",
  "A file is saved only when you press Save. For a tool that isn't Practice Lab's own, the app asks first and names the file and its kind.":
    "Un archivo solo se guarda cuando pulsas Guardar. Si la herramienta no es de Practice Lab, la app pregunta antes e indica el nombre y el tipo del archivo.",
  "The app records and shows a red indicator while it does; takes stay on this device.":
    "La app graba y muestra un indicador rojo mientras lo hace; las tomas se quedan en este dispositivo.",
  "The app listens for the tool and sends it only musical events, never audio.":
    "La app escucha por la herramienta y solo le envía eventos musicales, nunca audio.",

  // tool/SaveSetup.tsx
  'Saved "{name}" in your Library.': "«{name}» se guardó en tu biblioteca.",
  "Couldn't save the setup: {why}":
    "No se pudo guardar la configuración: {why}",
  "Save setup": "Guardar configuración",
  "Open the tool without it": "Abrir la herramienta sin ella",
  "That setup isn't in your Library any more, so the tool opened as you last left it.":
    "Esa configuración ya no está en tu biblioteca, así que la herramienta se abrió como la dejaste.",
  "Couldn't rename the setup: {why}":
    "No se pudo cambiar el nombre de la configuración: {why}",
  Setup: "Configuración",
  "Setup name": "Nombre de la configuración",

  // tool/SettingsLink.tsx
  "Use my own settings": "Usar mis propios ajustes",
  "Opened with shared settings": "Abierta con ajustes compartidos",
  Link: "Enlace",
  "Choose settings for the link": "Elegir los ajustes del enlace",
  "These start from the tool's usual settings, not what you have set in it now.":
    "Parten de los ajustes habituales de la herramienta, no de los que tienes puestos ahora.",
  "Whoever opens the link starts the tool with these settings, and can switch back to their own.":
    "Quien abra el enlace empieza la herramienta con estos ajustes y puede volver a los suyos.",
  "Share…": "Compartir…",
  "Couldn't copy. Select the link above and copy it.":
    "No se pudo copiar. Selecciona el enlace de arriba y cópialo.",

  // tool/TemplateUpdateBar.tsx
  "Updated to the latest {title}. Your copy as it was is kept as {copy}.":
    "Se actualizó a la última versión de {title}. Tu copia como estaba se guarda como {copy}.",
  "**Your copy may have your own changes.** Updating swaps them for the latest {title}. Your settings and saved progress stay.":
    "**Tu copia puede tener cambios tuyos.** Al actualizar se sustituyen por la última versión de {title}. Tus ajustes y tu progreso guardado se mantienen.",
  "Update and keep my old copy": "Actualizar y conservar mi copia anterior",
  "Update without keeping it": "Actualizar sin conservarla",
  "Update to the latest version": "Actualizar a la última versión",
  "The update didn't work. Check your connection and try again.":
    "La actualización no funcionó. Revisa tu conexión y vuelve a intentarlo.",
  "{title} has improved since you saved this copy.":
    "{title} ha mejorado desde que guardaste esta copia.",

  // tool/ToolAbout.tsx
  "About this tool": "Sobre esta herramienta",

  // tool/ToolIntro.tsx
  "Microphone: the app listens on this device and passes the tool only pitch, note timing and level, never audio. Nothing is recorded or uploaded, and your browser asks first.":
    "Micrófono: la app escucha en este dispositivo y solo le pasa a la herramienta la altura, el momento de cada nota y el volumen, nunca el audio. No se graba ni se sube nada, y tu navegador pregunta antes.",
  "MIDI: notes from a connected keyboard or controller go to the tool. They stay on this device, and your browser asks first.":
    "MIDI: las notas de un teclado o controlador conectado van a la herramienta. Se quedan en este dispositivo, y tu navegador pregunta antes.",
  "YouTube: nothing loads until you choose a video. Then the player connects to YouTube, which sees that request like any embedded video.":
    "YouTube: no se carga nada hasta que eliges un video. Entonces el reproductor se conecta a YouTube, que ve esa solicitud como la de cualquier video incrustado.",
  "Your audio: you choose a recording on this device; the app plays it and the tool sees only where it's playing and a rough waveform, never the file.":
    "Tu audio: eliges una grabación de este dispositivo; la app la reproduce y la herramienta solo ve en qué punto va y una forma de onda aproximada, nunca el archivo.",
  "Online video: nothing loads until you choose to. Then the player connects to the video's site (YouTube, TikTok, Facebook or Instagram), which sees that request like any embedded video. Nothing is downloaded.":
    "Video en línea: no se carga nada hasta que lo eliges. Entonces el reproductor se conecta al sitio del video (YouTube, TikTok, Facebook o Instagram), que ve esa solicitud como la de cualquier video incrustado. No se descarga nada.",
  "Your audio and video: you open a file on this device; the app plays it and the tool sees only where it's playing and a rough waveform, never the file. It stays on this device unless you ask to separate a song's instruments or to write each one apart: then the song is sent to Practice Lab's service for that.":
    "Tu audio y video: abres un archivo de este dispositivo; la app lo reproduce y la herramienta solo ve en qué punto va y una forma de onda aproximada, nunca el archivo. Se queda en este dispositivo a menos que pidas separar los instrumentos de una canción o escribir cada uno por separado: entonces la canción se envía al servicio de Practice Lab que lo hace.",
  "Saving files: the tool can offer a file it made (a MIDI file, a recording of its sound, a chart or a log). It is saved to this device only when you press Save: in Practice Lab's own tools that press is enough, and for any other tool the app asks you first. Nothing is uploaded.":
    "Guardar archivos: la herramienta puede ofrecer un archivo que creó (un archivo MIDI, una grabación de su sonido, una tabla o un registro). Solo se guarda en este dispositivo cuando pulsas Guardar: en las herramientas propias de Practice Lab basta con eso, y en cualquier otra la app te pregunta antes. No se sube nada.",
  "Recording takes: when you press record, the app records you and shows a red Recording sign with Stop. Takes stay on this device, listed under the tool, where you can play, rename, save or delete them; the tool never gets the sound and nothing is uploaded.":
    "Grabar tomas: cuando pulsas grabar, la app te graba y muestra un aviso rojo de Grabando con Detener. Las tomas se quedan en este dispositivo, en una lista bajo la herramienta, donde puedes reproducirlas, renombrarlas, guardarlas o borrarlas; la herramienta nunca recibe el sonido y no se sube nada.",
  "How to practice": "Cómo practicar",
  "What this tool uses": "Qué usa esta herramienta",

  // tool/ToolMenu.tsx
  "More actions": "Más acciones",

  // tool/ToolPage.tsx
  "Tool | Practice Lab": "Herramienta | Practice Lab",
  "A practice tool in your library.":
    "Una herramienta de práctica de tu biblioteca.",
  "This tool is in your library, so the link opens it only for you. To share it, publish it to the community.":
    "Esta herramienta está en tu biblioteca, así que el enlace solo la abre para ti. Para compartirla, publícala en la comunidad.",
  '"{title}" is in Recently deleted':
    '"{title}" está en Borradas recientemente',
  "You deleted it {when}. Restore it to use it again, or find it under [Recently deleted](/tools#recently-deleted) in your library.":
    "La borraste {when}. Restáurala para volver a usarla, o búscala en [Borradas recientemente](/tools#recently-deleted) en tu biblioteca.",
  "Couldn't restore it.": "No se pudo restaurar.",
  "Restoring…": "Restaurando…",
  "This tool may have been deleted.":
    "Puede que esta herramienta se haya eliminado.",
  "{category} · Template": "{category} · Plantilla",
  "{category} · saved {when}": "{category} · guardada {when}",

  // tool/ToolPageLayout.tsx
  "Customize with AI": "Personalizar con IA",
  "Previous tool": "Herramienta anterior",
  "Next tool": "Siguiente herramienta",

  // tool/add-template.ts
  "Added from Templates": "Añadida desde Plantillas",

  // tool/useDeleteTool.tsx
  "Couldn't delete it": "No se pudo borrar",
  OK: "Aceptar",
  'Delete "{title}"?': '¿Borrar "{title}"?',
  "It moves to **Recently deleted** in your library, with its saved progress. You can restore it there for {count} days; after that it's gone for good.":
    "Pasa a **Borradas recientemente** en tu biblioteca, con su progreso guardado. Puedes restaurarla allí durante {count} días; después desaparece para siempre.",
  "**It's published to the community.** Deleting it takes it out of the community now. Restoring it later won't publish it again; ratings stay attached in case you do. Copies other people added stay theirs.":
    "**Está publicada en la comunidad.** Al borrarla, sale de la comunidad ahora mismo. Restaurarla después no la vuelve a publicar; las valoraciones se conservan por si lo haces. Las copias que otras personas añadieron siguen siendo suyas.",
  "Delete and unpublish": "Borrar y despublicar",
  'Deleted "{title}". It\'s in Recently deleted.':
    'Se borró "{title}". Está en Borradas recientemente.',

  // ui/DataGrid.tsx
  "Loading table…": "Cargando tabla…",

  // ui/DataGridImpl.tsx
  "Search {what}": "Buscar {what}",

  // ui/Dictation.tsx
  "Allow the microphone for this site to speak instead of typing.":
    "Permite el micrófono para este sitio para hablar en lugar de escribir.",
  "No microphone was found.": "No se encontró ningún micrófono.",
  "Speech needs an internet connection in this browser.":
    "En este navegador, la voz necesita conexión a internet.",
  "Couldn't hear that. Try again.": "No se pudo oír. Inténtalo de nuevo.",
  "Couldn't start the microphone. Try again.":
    "No se pudo iniciar el micrófono. Inténtalo de nuevo.",
  "Stop listening": "Dejar de escuchar",
  "Speak instead of typing": "Hablar en lugar de escribir",

  // ui/PageHeader.tsx
  Breadcrumb: "Ruta de navegación",

  // videos/PlaylistLibrary.tsx
  "Couldn't update the playlist.": "No se pudo actualizar la lista.",
  "Delete this playlist?": "¿Borrar esta lista?",
  "Delete {title} everywhere it’s linked. Videos saved individually will stay available.":
    "Borra {title} en todos los lugares donde está enlazada. Los videos guardados por separado seguirán disponibles.",
  "Delete playlist": "Borrar lista",
  Playlists: "Listas de reproducción",
  "New playlist": "Nueva lista",
  "Couldn't load your playlists.": "No se pudieron cargar tus listas.",
  "Loading playlists…": "Cargando listas…",
  "Playlist name": "Nombre de la lista",
  "Create playlist": "Crear lista",
  "No playlists yet.": "Aún no hay listas.",
  "{count} videos": { one: "{count} video", other: "{count} videos" },
  "Done editing": "Terminar de editar",
  "Edit playlist": "Editar lista",
  "Rename playlist": "Cambiar nombre de la lista",
  "Save name": "Guardar nombre",
  "Add to playlist": "Añadir a la lista",
  "Paste a YouTube link": "Pegar un enlace de YouTube",
  "This playlist holds the maximum of {count} videos.":
    "Esta lista ya tiene el máximo de {count} videos.",
  "Play playlist": "Reproducir lista",
  "Playlist videos": "Videos de la lista",
  "Move {title} up": "Subir {title}",
  "Move {title} down": "Bajar {title}",
  "Remove {title} from playlist": "Quitar {title} de la lista",

  // videos/VideoForms.tsx
  "Video title (optional)": "Título del video (opcional)",
  "Save to": "Guardar en",
  "Save video link": "Guardar enlace del video",
  "No other saved videos to add.": "No hay otros videos guardados para añadir.",
  "Saved video": "Video guardado",
  "Choose a video": "Elige un video",

  // videos/VideoResources.tsx
  "Couldn't update the lesson. Try again.":
    "No se pudo actualizar la clase. Inténtalo de nuevo.",
  "Couldn't update the routine. Try again.":
    "No se pudo actualizar la rutina. Inténtalo de nuevo.",
  "Video saved to the playlist.": "Video guardado en la lista.",
  "This lesson can hold up to {count} videos.":
    "Esta clase admite hasta {count} videos.",
  "This routine can hold up to {count} videos.":
    "Esta rutina admite hasta {count} videos.",
  "This video is already on the lesson.": "Este video ya está en la clase.",
  "This video is already on the routine.": "Este video ya está en la rutina.",
  "YouTube videos": "Videos de YouTube",
  "Add a saved video": "Añadir un video guardado",
  "Link a playlist": "Enlazar una lista",
  "This lesson": "Esta clase",
  "This routine": "Esta rutina",
  "Couldn't load your saved videos.":
    "No se pudieron cargar tus videos guardados.",
  "Add to lesson": "Añadir a la clase",
  "Add to routine": "Añadir a la rutina",
  "All your playlists are linked here.":
    "Todas tus listas ya están enlazadas aquí.",
  "Create a playlist in the YouTube library first.":
    "Primero crea una lista en la biblioteca de YouTube.",
  "The playlist limit has been reached.": "Se alcanzó el límite de listas.",
  "Playlist linked to the lesson.": "Lista enlazada a la clase.",
  "Playlist linked to the routine.": "Lista enlazada a la rutina.",
  Playlist: "Lista",
  "Choose a playlist": "Elige una lista",
  "Link to lesson": "Enlazar a la clase",
  "Link to routine": "Enlazar a la rutina",
  "No videos attached.": "No hay videos añadidos.",
  "Individual videos": "Videos sueltos",
  "Video removed from the lesson.": "Video quitado de la clase.",
  "Video removed from the routine.": "Video quitado de la rutina.",
  "Remove from lesson": "Quitar de la clase",
  "Remove from routine": "Quitar de la rutina",
  "Linked playlists": "Listas enlazadas",
  "Playlist unavailable": "Lista no disponible",
  "Playlist unlinked from the lesson.": "Lista desenlazada de la clase.",
  "Playlist unlinked from the routine.": "Lista desenlazada de la rutina.",
  "Unlink playlist": "Desenlazar lista",
  "This playlist is empty.": "Esta lista está vacía.",

  // videos/YouTubePlayer.tsx
  "{index} of {total}": "{index} de {total}",
  "Going to the next video…": "Pasando al siguiente video…",
  "Previous video": "Video anterior",
  "Next video": "Siguiente video",
  "Auto-advance": "Avance automático",
  "Watch on YouTube": "Ver en YouTube",

  // workshop/AiBar.tsx
  "Request and plan": "Petición y plan",

  // workshop/ModelPicker.tsx
  "Search models": "Buscar modelos",
  "Use {id}": "Usar {id}",
  "No model matches.": "Ningún modelo coincide.",

  // workshop/PromptPictures.tsx
  "That isn't a picture.": "Eso no es una imagen.",
  "Picture {number} for the AI": "Imagen {number} para la IA",
  "Remove picture {number}": "Quitar imagen {number}",
  "Add another picture": "Añadir otra imagen",
  "Add a picture": "Añadir una imagen",
  "Paste a picture of a tool into the box. The AI can see it.":
    "Pega una imagen de una herramienta en el cuadro. La IA puede verla.",

  // workshop/WorkshopPage.tsx
  "Describe a change": "Describe un cambio",

  // workshop/model-choices.ts
  "Auto: picks a model for each request":
    "Auto: elige un modelo para cada petición",

  // workshop/model-guide.ts
  "Best quality": "Mejor calidad",
  Fastest: "El más rápido",
  "Strong all-rounder": "Versátil y potente",
  Cheapest: "El más barato",
  Balanced: "Equilibrado",
  "Small and cheap": "Pequeño y barato",
  "Newest Opus": "El Opus más nuevo",
  Premium: "Premium",
  Alternative: "Alternativa",
  "New · open weights": "Nuevo · pesos abiertos",
  "Strong, cheap input": "Potente, entrada barata",
  "Lower cost": "Menor costo",

  // workshop/prompt-images.ts
  "Couldn't read that picture. Try a JPEG or PNG screenshot.":
    "No se pudo leer esa imagen. Prueba con una captura en JPEG o PNG.",
  "That picture is too large. Try a smaller one.":
    "Esa imagen es demasiado grande. Prueba con una más pequeña.",
  "You can attach up to 3 pictures. Remove one to add another.":
    "Puedes adjuntar hasta 3 imágenes. Quita una para añadir otra.",

  // workshop/useGeneration.ts
  "“{title}” is ready. It's in Your tools.":
    "«{title}» está lista. La encuentras en Tus herramientas.",

  // library/site-meta.ts
  "Practice Lab Music · Metronome, Tuner and Practice Tools":
    "Practice Lab Music · Metrónomo, afinador y herramientas de práctica",
  "Start practicing in one press: a free metronome, tuner, chord play-along and looper, with no account. When nothing fits, describe a tool and AI builds it.":
    "Empieza a practicar con un toque: metrónomo, afinador, acompañamiento de acordes y looper gratis, sin cuenta. Si nada encaja, describe una herramienta y la IA la crea.",
  "Practice Lab Music · Music Practice Tools":
    "Practice Lab Music · Herramientas de práctica musical",
  "Free metronomes, ear trainers, rhythm and reading drills, plus practice tools shared by the community.":
    "Metrónomos, entrenadores auditivos y ejercicios de ritmo y lectura gratis, además de herramientas de práctica compartidas por la comunidad.",
  "Free Music Practice Templates · Practice Lab Music":
    "Plantillas gratis de práctica musical · Practice Lab Music",
  "Browse free metronomes, ear trainers, rhythm and sight-reading drills, tuners and play-alongs. Open any tool in your browser without an account.":
    "Explora metrónomos, entrenadores auditivos, ejercicios de ritmo y de lectura a primera vista, afinadores y acompañamientos gratis. Abre cualquier herramienta en tu navegador sin cuenta.",

  // library/seo.ts
  Metronome: "Metrónomo",
  "Play-along": "Tocar con acompañamiento",
  Rhythm: "Ritmo",
  "Ear training": "Entrenamiento auditivo",
  Technique: "Técnica",
  "Sight-reading": "Lectura a primera vista",
  Theory: "Teoría",
  Pitch: "Afinación",
  "Chords and harmony": "Acordes y armonía",
  "Reading music": "Lectura musical",
  Guitar: "Guitarra",
  "Piano and keyboard": "Piano y teclado",
  Intonation: "Entonación",
  "Practice habits": "Hábitos de práctica",
  "Loop a Video Lick or Transcribe by Ear":
    "Repite un fragmento de video o transcribe de oído",
  "Play it, get the chords: record yourself or open a song for a chord chart with key and tempo. Or loop a lick from a YouTube, TikTok or Facebook video.":
    "Tócalo y obtén los acordes: grábate o abre una canción para tener una tabla de acordes con tonalidad y tempo. O repite en bucle un fragmento de un video de YouTube, TikTok o Facebook.",
  "Learning a lick or groove you found online. Repeating one short passage until it's clean builds accuracy faster than playing the whole clip. With your own recording it's ear training with real music: transcribing builds your ear, vocabulary and feel faster than drills alone.":
    "Aprender un fragmento o un groove que encontraste en internet. Repetir un pasaje corto hasta que salga limpio da precisión más rápido que tocar todo el clip. Con tu propia grabación es entrenamiento auditivo con música real: transcribir desarrolla tu oído, tu vocabulario y tu sensación rítmica más rápido que los ejercicios solos.",
  "Pick a short YouTube phrase. Use Mark start just before the first note and Mark end just after the last. Play along, counting a clean rep only when you get both the notes and the timing right.":
    "Elige una frase corta de YouTube. Usa «Mark start» justo antes de la primera nota y «Mark end» justo después de la última. Toca encima y cuenta una repetición limpia solo cuando aciertes las notas y el ritmo.",
  "Paste a video link or choose My recording to open a file.":
    "Pega un enlace de video o elige «My recording» para abrir un archivo.",
  "Loop a Video or Transcribe by Ear": "Repite un video o transcribe de oído",
  "Online Metronome – Any Time Signature, Free":
    "Metrónomo en línea – cualquier compás, gratis",
  "A free online metronome that can go silent for whole bars or drop beats at random, with tap tempo, 1/4 to 12/8, groove patterns and a speed trainer.":
    "Un metrónomo en línea gratis que puede callar compases enteros o pulsos al azar, con tap tempo, de 1/4 a 12/8, patrones rítmicos y entrenador de velocidad.",
  "Steady time at any tempo and in any meter. Hear the beat you count, with the subdivisions between, and silence beats or whole bars to practise feeling the time rather than hearing every click.":
    "Pulso estable a cualquier tempo y en cualquier compás. Escucha el pulso que cuentas, con las subdivisiones entre medio, y silencia tiempos o compases enteros para practicar sentir el pulso en lugar de oír cada clic.",
  "Set 4/4 at 70 BPM. Count “one, two, three, four” and clap on two and four. Once that feels steady, keep clapping and say the numbers silently.":
    "Pon 4/4 a 70 BPM. Cuenta «uno, dos, tres, cuatro» y aplaude en el dos y el cuatro. Cuando se sienta estable, sigue aplaudiendo y di los números en silencio.",
  "Press Play and count one beat per click.":
    "Pulsa «Play» y cuenta un tiempo por clic.",
  "Online Metronome with Silent Bars":
    "Metrónomo en línea con compases en silencio",
  "Metronome with Silent Bars – Timing Trainer":
    "Metrónomo con compases en silencio – entrenador de pulso",
  "Keep time through two bars of silence and see where you land when the click comes back. Offbeat and three-tempo drills too. Free, no account needed.":
    "Mantén el pulso durante dos compases de silencio y mira dónde caes cuando vuelve el clic. También tiene ejercicios a contratiempo y a tres tempos. Gratis, sin cuenta.",
  "Steady internal time. When the click drops out, keep playing and listen for whether you arrive early, late or in time when it returns. An optional tempo ramp helps you work up to a target speed. Two more drills: hold the beat while the click moves to the offbeats, and play one phrase at three shuffled tempos.":
    "Un pulso interno estable. Cuando el clic desaparece, sigue tocando y escucha si llegas antes, tarde o a tiempo cuando vuelve. Una subida de tempo opcional te ayuda a llegar a una velocidad objetivo. Dos ejercicios más: mantener el pulso mientras el clic pasa a los contratiempos, y tocar una frase a tres tempos mezclados.",
  "Try two bars with the click and two without at 70 BPM. Tap the pad on every beat after the count-in. If you come back early, give each beat a little more space on the next pass.":
    "Prueba dos compases con clic y dos sin él a 70 BPM. Toca el pad en cada tiempo después de la cuenta inicial. Si vuelves antes de tiempo, da a cada tiempo un poco más de espacio en la siguiente pasada.",
  "In Silent bars, press Play and keep tapping when the clicks stop.":
    "En «Silent bars», pulsa «Play» y sigue tocando cuando paren los clics.",
  "Metronome with Silent Bars": "Metrónomo con compases en silencio",
  "Chord Progression Play-Along with Bass and Drums":
    "Acompañamiento de progresiones de acordes con bajo y batería",
  "Build any chord progression by pressing notes and play along with a band, see each chord's shape on guitar, ukulele or piano, or improvise in all 12 keys.":
    "Crea cualquier progresión de acordes pulsando notas y toca con una banda, mira la forma de cada acorde en guitarra, ukelele o piano, o improvisa en las 12 tonalidades.",
  "Clean chord changes in time, and improvising in every key. Seeing the next chord ahead and hearing a band keeps you changing on the downbeat; the chord shapes, chosen so your fingers move as little as possible, show a playable voicing for each chord, and the scale for each chord shows which notes to solo with.":
    "Cambios de acorde limpios y a tiempo, e improvisación en todas las tonalidades. Ver el siguiente acorde con antelación y oír una banda te ayuda a cambiar en el primer tiempo; las formas de los acordes, elegidas para que tus dedos se muevan lo menos posible, muestran una posición tocable para cada acorde, y la escala de cada acorde indica qué notas usar al improvisar.",
  "Under Ready-made, choose Pop I–V–vi–IV in C. Play C, G, Am and F once each, counting four beats per chord. Press Loop bars, then the G bar and the Am bar, to repeat just that change.":
    "En «Ready-made», elige «Pop I–V–vi–IV in C». Toca C, G, Am y F una vez cada uno, contando cuatro tiempos por acorde. Pulsa «Loop bars» y luego el compás de G y el de Am para repetir solo ese cambio.",
  "Press Play and change chords as each new bar lights up.":
    "Pulsa «Play» y cambia de acorde cuando se ilumine cada compás nuevo.",
  "Chord Progression Play-Along": "Acompañamiento de progresiones de acordes",
  "Online Drum Machine for Practice – 16-Step Grooves":
    "Caja de ritmos en línea para practicar – grooves de 16 pasos",
  "A free 16-step drum machine to practice along with. Start from a preset groove, make it up to four bars long, edit the steps, add swing and accents.":
    "Una caja de ritmos gratis de 16 pasos para practicar con ella. Empieza con un groove predefinido, alárgalo hasta cuatro compases, edita los pasos y añade swing y acentos.",
  "Playing in the pocket with a groove instead of a bare click, and hearing how kick, snare and hi-hat patterns shape a feel.":
    "Tocar en el pocket con un groove en lugar de un clic pelado, y oír cómo los patrones de bombo, caja y hi-hat dan forma a la sensación rítmica.",
  "Start with the rock groove. Listen for the snare on beats two and four. Add a kick just before beat three and listen for how it changes the feel. Tap the same step again to accent it or turn it off.":
    "Empieza con el groove de rock. Escucha la caja en los tiempos dos y cuatro. Añade un bombo justo antes del tiempo tres y escucha cómo cambia la sensación. Vuelve a tocar el mismo paso para acentuarlo o quitarlo.",
  "Press Play, then tap a square to change the beat.":
    "Pulsa «Play» y luego toca un cuadro para cambiar el ritmo.",
  "Online Drum Machine for Practice": "Caja de ritmos en línea para practicar",
  "Rhythm Reading Practice with Timing Feedback":
    "Práctica de lectura rítmica con valoración del pulso",
  "Read a one-bar rhythm, hear it once, then tap, clap or play it with the click. Every note is scored in milliseconds, early or late.":
    "Lee un ritmo de un compás, escúchalo una vez y luego tócalo, aplaúdelo o tócalo con tu instrumento junto al clic. Cada nota se puntúa en milisegundos, adelantada o atrasada.",
  "Reading rhythms and placing every note accurately. The millisecond feedback shows whether you rush or drag, and on which notes.":
    "Leer ritmos y colocar cada nota con precisión. La valoración en milisegundos muestra si te aceleras o te atrasas, y en qué notas.",
  "Choose Eighths from the music menu. Count “one and two and three and four and” and tap only on the written notes. In bar two, tap twice on beat two. Choose Hear your timing to compare your taps with the score.":
    "Elige «Eighths» en el menú de música. Cuenta «uno y dos y tres y cuatro y» y toca solo en las notas escritas. En el segundo compás, toca dos veces en el tiempo dos. Elige «Hear your timing» para comparar tus toques con la partitura.",
  "Press Play and tap along with the warm-up bar. Keep going for four more bars.":
    "Pulsa «Play» y toca junto con el compás de calentamiento. Sigue durante cuatro compases más.",
  "Press Start, read ahead, then tap the notes after the count-in.":
    "Pulsa «Start», lee por adelantado y toca las notas después de la cuenta inicial.",
  "Rhythm Reading with Timing Feedback":
    "Lectura rítmica con valoración del pulso",
  "Ear Training: Intervals, Chords, Scales and Progressions":
    "Entrenamiento auditivo: intervalos, acordes, escalas y progresiones",
  "Free ear training: name intervals, chord qualities, scales and modes, or a chord progression a band loops. Each tracks your accuracy.":
    "Entrenamiento auditivo gratis: identifica intervalos, tipos de acorde, escalas y modos, o una progresión de acordes que una banda repite. Cada ejercicio registra tu precisión.",
  "Hearing intervals, chord qualities, scales and progressions, the foundation for playing by ear, transcribing and singing in tune.":
    "Reconocer de oído intervalos, tipos de acorde, escalas y progresiones: la base para tocar de oído, transcribir y cantar afinado.",
  "Sing the two notes back before answering. Try singing from C up to F for a fourth, C up to G for a fifth, or C to the next C for an octave. Press Replay to check the jump.":
    "Canta las dos notas antes de responder. Prueba a cantar de C a F hacia arriba para una cuarta, de C a G para una quinta, o de C al C siguiente para una octava. Pulsa «Replay» para comprobar el salto.",
  "In Intervals, press Start and name the distance between the notes.":
    "En «Intervals», pulsa «Start» e identifica la distancia entre las notas.",
  "Interval and Chord Ear Training":
    "Entrenamiento auditivo de intervalos y acordes",
  "Vocal Warm-Ups in Your Range – Sirens, Scales, Lip Trills":
    "Calentamientos vocales en tu registro – sirenas, escalas y trinos de labios",
  "Sirens, five-note scales and lip trills played in your comfortable range, a half step higher each time up to the top and back down. Find your range by singing.":
    "Sirenas, escalas de cinco notas y trinos de labios en tu registro cómodo, un semitono más alto cada vez hasta arriba y de vuelta. Encuentra tu registro cantando.",
  "A voice that's warm and free before you sing: smooth register changes, an easy top, and patterns that stay where your voice is comfortable.":
    "Una voz cálida y libre antes de cantar: cambios de registro suaves, un agudo fácil y patrones que se quedan donde tu voz está cómoda.",
  "Try the lip trill. Listen to the five notes, then follow the piano up and back down with a steady stream of air. Stop or lower the top note if it feels strained.":
    "Prueba el trino de labios. Escucha las cinco notas y sigue al piano hacia arriba y hacia abajo con un flujo de aire constante. Para o baja la nota más aguda si se siente forzada.",
  "Set a comfortable range, choose an exercise and press Start.":
    "Elige un registro cómodo, escoge un ejercicio y pulsa «Start».",
  "Vocal Warm-Ups in Your Range": "Calentamientos vocales en tu registro",
  "Chromatic Tuner and Tuning Drone":
    "Afinador cromático y bordón de afinación",
  "Tune guitar, bass, ukulele, strings or winds in cents with a steady needle, or play long tones against a drone tuned pure. Concert pitch from 415 to 466 Hz.":
    "Afina guitarra, bajo, ukelele, cuerdas o vientos en cents con una aguja estable, o toca notas largas contra un bordón afinado puro. La afinación de concierto va de 415 a 466 Hz.",
  "Landing on the pitch, whether that's an open string or any note: a steady needle shows the last little turn of the peg. The Drone trains playing in tune by listening, not looking: against it you hear the slow beating when you're slightly off, and adjust until it disappears.":
    "Caer en la afinación, sea una cuerda al aire o cualquier nota: una aguja estable muestra el último giro de la clavija. El bordón entrena tocar afinado escuchando, no mirando: contra él oyes el batido lento cuando estás un poco fuera, y ajustas hasta que desaparece.",
  "Pluck one string and let the needle settle. Left of center means flat, right means sharp. Adjust a little, pluck again and aim for zero. Mute the other strings if the note name jumps.":
    "Pulsa una cuerda y deja que la aguja se estabilice. A la izquierda del centro está baja; a la derecha, alta. Ajusta un poco, pulsa otra vez y apunta al cero. Silencia las otras cuerdas si el nombre de la nota salta.",
  "In Tuner, press Start listening and play one steady note.":
    "En «Tuner», pulsa «Start listening» y toca una nota estable.",
  "Chromatic Tuner and Drone": "Afinador cromático y bordón",
  "Staff Reader – Notes, Intervals, Scales and Chords":
    "Lectura en el pentagrama – notas, intervalos, escalas y acordes",
  "Read the staff four ways: find a note on the keyboard, name an interval, name a written scale, or name a chord and its inversion. Any clef.":
    "Lee el pentagrama de cuatro maneras: encuentra una nota en el teclado, nombra un intervalo, nombra una escala escrita, o nombra un acorde y su inversión. En cualquier clave.",
  "Reading notes, intervals, scales and chords on the staff quickly, the base of sight-reading and of harmony on the page.":
    "Leer notas, intervalos, escalas y acordes en el pentagrama con rapidez: la base de la lectura a primera vista y de la armonía en la página.",
  "In treble clef, the spaces from bottom to top spell F, A, C, E. Use the nearest space to work out a line note. For example, the line between F and A is G.":
    "En clave de sol, los espacios de abajo arriba se leen F, A, C, E. Usa el espacio más cercano para sacar una nota de línea. Por ejemplo, la línea entre F y A es G.",
  "In Notes, tap the piano key that matches the note on the staff.":
    "En «Notes», toca la tecla del piano que corresponde a la nota del pentagrama.",
  "Note, Interval, Scale and Chord Reading":
    "Lectura de notas, intervalos, escalas y acordes",
  "Guitar and Bass Tab Riff Trainer":
    "Entrenador de riffs en tablatura de guitarra y bajo",
  "Learn a riff from tab: each note falls onto its string and fret as it loops. Pick one, open a file, or write your own by pressing the neck.":
    "Aprende un riff desde la tablatura: cada nota cae en su cuerda y traste mientras se repite. Elige uno, abre un archivo o escribe el tuyo pulsando el mástil.",
  "Reading tab and getting a riff under your fingers. Seeing the next note land on the neck, at a tempo you can play cleanly, builds accuracy before speed.":
    "Leer tablatura y meter un riff en los dedos. Ver la siguiente nota caer en el mástil, a un tempo que puedes tocar limpio, construye precisión antes que velocidad.",
  "Choose Low E from the music menu and listen to the first loop. The bottom line is the thickest string. Play it open for 0, then use your index and ring fingers for frets 3 and 5. Aim for three even loops.":
    "Elige «Low E» en el menú de música y escucha el primer bucle. La línea de abajo es la cuerda más gruesa. Tócala al aire para el 0 y usa los dedos índice y anular para los trastes 3 y 5. Apunta a tres bucles parejos.",
  "Press Start and play each fret on the string shown.":
    "Pulsa «Start» y toca cada traste en la cuerda indicada.",
  "Trade Fours – Rhythm Call and Response Trainer":
    "Trade fours – entrenador de llamada y respuesta rítmica",
  "Trade phrases with a virtual bandmate over a backing band. Echo its rhythm or its notes, or answer with your own, and see how each trade lines up.":
    "Intercambia frases con un compañero virtual sobre una banda de acompañamiento. Repite su ritmo o sus notas, o responde con lo tuyo, y mira cómo encaja cada intercambio.",
  "Hearing a rhythm and playing it straight back, and keeping your own ideas on the grid while the band keeps going, as in a jam or jazz solo trades.":
    "Oír un ritmo y devolverlo tal cual, y mantener tus ideas en la rejilla mientras la banda sigue, como en una jam o en los trades de un solo de jazz.",
  "Choose Echo the rhythm and 1 bar. Count four beats while you listen, then keep counting as you tap. Leave the same gaps you heard. Move to two bars when you can echo three phrases cleanly.":
    "Elige «Echo the rhythm» y 1 compás. Cuenta cuatro tiempos mientras escuchas y sigue contando al tocar. Deja los mismos huecos que oíste. Pasa a dos compases cuando puedas devolver tres frases limpias.",
  "In Echo the rhythm, press Start, listen to the bandmate, then tap it back.":
    "En «Echo the rhythm», pulsa «Start», escucha al compañero y devuélvelo con toques.",
  "Trade Fours Rhythm Trainer": "Entrenador rítmico Trade fours",
  "Polyrhythm Trainer – 3 Against 2, 4 Against 3":
    "Entrenador de polirritmos – 3 contra 2, 4 contra 3",
  "Hear two voices play 3 against 2, 4 against 3 or 5 against 4, then play one voice or both hands yourself. Every note is scored early or late.":
    "Oye dos voces tocar 3 contra 2, 4 contra 3 o 5 contra 4, y luego toca una voz o las dos manos tú. Cada nota se puntúa adelantada o atrasada.",
  "Feeling two pulses at once and keeping each hand independent. Seeing where both voices land on the shared grid makes the pattern easy to learn, and the scoring shows which voice drifts.":
    "Sentir dos pulsos a la vez y mantener cada mano independiente. Ver dónde caen las dos voces en la rejilla común hace fácil aprender el patrón, y la puntuación muestra qué voz se desvía.",
  "For 3 against 2, count six equal pulses. Tap the low part on 1 and 4 while the high part plays on 1, 3 and 5. Listen for both parts landing together on 1.":
    "Para 3 contra 2, cuenta seis pulsos iguales. Toca la parte grave en 1 y 4 mientras la aguda suena en 1, 3 y 5. Escucha cómo las dos caen juntas en el 1.",
  "Press Play, listen for one cycle, then play the low part.":
    "Pulsa «Play», escucha un ciclo y luego toca la parte grave.",
  "Polyrhythm Trainer: 3:2, 4:3, 5:4":
    "Entrenador de polirritmos: 3:2, 4:3, 5:4",
  "One-Minute Chord Changes – Count Your Switches":
    "Cambios de acorde en un minuto – cuenta tus cambios",
  "Count how many clean changes you make between two chords in a minute, with the shapes shown for guitar, ukulele or keyboard. Your best for each pair is kept.":
    "Cuenta cuántos cambios limpios haces entre dos acordes en un minuto, con las formas para guitarra, ukelele o teclado. Se guarda tu mejor marca de cada par.",
  "Fast, clean chord changes. A daily minute on the pairs that slow you down builds the finger memory that keeps songs flowing.":
    "Cambios de acorde rápidos y limpios. Un minuto al día en los pares que te frenan construye la memoria de los dedos que mantiene las canciones fluyendo.",
  "Start with C and G. When G appears, switch and strum. If every string you need rings clearly, tap the pad once. Do the same on the way back to C. Count changes in both directions.":
    "Empieza con C y G. Cuando aparezca G, cambia y rasguea. Si cada cuerda que necesitas suena clara, toca el pad una vez. Haz lo mismo al volver a C. Cuenta los cambios en las dos direcciones.",
  "Hold the first chord during the count-in. Tap after each clean switch.":
    "Mantén el primer acorde durante la cuenta inicial. Toca después de cada cambio limpio.",
  "One-Minute Chord Changes Trainer":
    "Entrenador de cambios de acorde en un minuto",
  "Sight-Reading Practice That Listens to You":
    "Práctica de lectura a primera vista que te escucha",
  "Play a tune from the music on any instrument or your voice. It listens, marks each note right or wrong, and plays the passage for you after a miss.":
    "Toca una melodía desde la partitura con cualquier instrumento o con la voz. Te escucha, marca cada nota bien o mal y te toca el pasaje después de un fallo.",
  "Turning written notes into the right sounds on your own instrument, with feedback on every note and the music played back when you slip. Wait for me holds each note until you find it, one hand or both, before you play it in time.":
    "Convertir las notas escritas en los sonidos correctos en tu instrumento, con valoración de cada nota y la música reproducida cuando fallas. «Wait for me» sostiene cada nota hasta que la encuentras, con una mano o las dos, antes de tocarla a tiempo.",
  "Choose C steps from the music menu. Read the first bar as C, D, E, G. Play the four bars through without stopping, holding the final C for the whole bar. Try again at a slower speed if you miss the same note twice.":
    "Elige «C steps» en el menú de música. Lee el primer compás como C, D, E, G. Toca los cuatro compases seguidos, sin parar, y mantén el C final todo el compás. Si fallas la misma nota dos veces, inténtalo más despacio.",
  "In Tunes, choose Hear it to listen or Start to play after the count-in.":
    "En «Tunes», elige «Hear it» para escuchar o «Start» para tocar después de la cuenta.",
  "Play It as Written: Sight-Reading":
    "Tócalo como está escrito: lectura a primera vista",
  "Sing-Back Ear Training – Intervals and Melodies":
    "Entrenamiento auditivo de cantar de vuelta – intervalos y melodías",
  "Hear one note, an interval or a short melody and sing or play it back. The microphone checks every note in cents, and the level moves up or down with you.":
    "Oye una nota, un intervalo o una melodía corta y cántala o tócala de vuelta. El micrófono comprueba cada nota en cents, y el nivel sube o baja contigo.",
  "Hearing a melody in your head and singing it in tune: the link between ear and voice behind sight-singing, harmony singing and playing by ear.":
    "Oír una melodía en la cabeza y cantarla afinada: el vínculo entre oído y voz detrás del canto a primera vista, el canto armónico y tocar de oído.",
  "Try One note with headphones. Hum the pitch and hold it steady for half a second. If the result is sharp, sing a little lower. If it’s flat, sing a little higher.":
    "Prueba «One note» con auriculares. Tararea la afinación y mantenla estable medio segundo. Si la nota te sale alta, canta un poco más grave. Si te sale baja, canta un poco más agudo.",
  "Press Start, listen, then sing the note back in a comfortable octave.":
    "Pulsa «Start», escucha y canta la nota de vuelta en una octava cómoda.",
  "Sing-Back Intervals and Melodies": "Cantar de vuelta intervalos y melodías",
  "Online Looper Pedal – Record and Overdub Loops":
    "Pedal de looper en línea – graba y sobregraba bucles",
  "A looper pedal in the browser: record from a microphone or audio interface, a MIDI keyboard, or an audio file. Stack overdubs, undo layers, and save a WAV.":
    "Un pedal de looper en el navegador: graba desde un micrófono o una interfaz de audio, un teclado MIDI o un archivo de audio. Apila sobregrabaciones, deshaz capas y guarda un WAV.",
  "Keeping time with yourself: a loop never drifts, so every rushed or dragged bar is heard on the next pass, and building parts over it trains steady rhythm and listening.":
    "Llevar el tiempo contigo mismo: un bucle no se desplaza, así que cada compás acelerado o atrasado se oye en la siguiente vuelta, y construir partes encima entrena un ritmo estable y la escucha.",
  "Choose With a click and two bars. Clap on beats two and four of each bar. When recording stops, press Play and listen across the join. Put on headphones and use Overdub to add a low note on each downbeat.":
    "Elige «With a click» y dos compases. Aplaude en los tiempos dos y cuatro de cada compás. Cuando pare la grabación, pulsa «Play» y escucha el empalme. Ponte auriculares y usa «Overdub» para añadir una nota grave en cada primer tiempo.",
  "Press Record, play after the count-in, then press Play to hear the loop.":
    "Pulsa «Record», toca después de la cuenta inicial y pulsa «Play» para oír el bucle.",
  "Online Looper Pedal": "Pedal de looper en línea",
  "MusicXML Score Player – Loop, Slow Down and Play Along":
    "Reproductor de partituras MusicXML – repite, ralentiza y toca encima",
  "Open a MusicXML score from MuseScore, Sibelius, Finale or Dorico. The notes light up as it plays: loop bars, slow down, mute a part, or let it wait for you.":
    "Abre una partitura MusicXML de MuseScore, Sibelius, Finale o Dorico. Las notas se iluminan al sonar: repite compases, ralentiza, silencia una parte o deja que te espere.",
  "Learning a real piece from its score: hearing it, looping the hard bars slowly, and playing your part while the others sound.":
    "Aprender una pieza real desde su partitura: oírla, repetir despacio los compases difíciles y tocar tu parte mientras suenan las demás.",
  "In Ode to Joy, press Loop bars, then tap bar 1 and bar 2. Slow the music to 75% and play the melody along with it. Then switch off Melody under Hear and play it with just the bass.":
    "En «Ode to Joy», pulsa «Loop bars» y luego pulsa el compás 1 y el 2. Baja la música al 75 % y toca la melodía encima. Luego apaga «Melody» en «Hear» y tócala solo con el bajo.",
  "Press Try a sample, pick one, then press Play: the notes light up as they sound.":
    "Pulsa «Try a sample», elige una y pulsa «Play»: las notas se iluminan al sonar.",
  "MusicXML Score Player": "Reproductor de partituras MusicXML",
  "Song Studio – Chords, Key, Tempo and a Score from a Recording":
    "Song Studio – acordes, tonalidad, tempo y partitura a partir de una grabación",
  "Open a song you have or record one. Get its key, tempo, sections and chord progression, loop any section, and write the melody and bass as a score.":
    "Abre una canción que tengas o graba una. Obtén su tonalidad, tempo, secciones y progresión de acordes, repite cualquier sección y escribe la melodía y el bajo en una partitura.",
  "Learning a song from a recording: hearing its form, playing the chords in time, and working out the tune and the bass line.":
    "Aprender una canción a partir de una grabación: oír su forma, tocar los acordes a tiempo y sacar la melodía y la línea de bajo.",
  "Open a song you are learning. Press Chorus to loop it and slow the player to 75%. Play the chords along with the loop, then press Lead sheet and compare the melody with what you hear.":
    "Abre una canción que estés aprendiendo. Pulsa «Chorus» para repetirlo y baja la velocidad del reproductor al 75 %. Toca los acordes sobre el bucle, luego pulsa «Lead sheet» y compara la melodía con lo que oyes.",
  "Select “Open a song”, choose a file from your device, and wait a few seconds while it listens.":
    "Elige «Open a song», selecciona un archivo de tu dispositivo y espera unos segundos mientras escucha.",
  "Song Chords, Key and Tempo Finder":
    "Buscador de acordes, tonalidad y tempo de canciones",
  "Random Chord Progression and Rhythm":
    "Progresión de acordes y ritmo al azar",
  "Roll a chord progression that moves like a song, a rhythm to play it with, and a short lick in the key. Lock a chord and roll the rest.":
    "Saca una progresión de acordes que se mueve como una canción, un ritmo para tocarla y un fragmento corto en la tonalidad. Fija un acorde y vuelve a sacar el resto.",
  "Playing changes you didn't choose. The numerals show each chord's job, and the rhythm gives you a specific pattern to strum, clap or comp instead of the same four chords.":
    "Tocar cambios que no elegiste. Los números romanos muestran la función de cada acorde, y el ritmo te da un patrón concreto para rasguear, aplaudir o acompañar, en lugar de los mismos cuatro acordes.",
  "Clap the rhythm for one pass, then play it on a single note. Keep that rhythm and choose New chords. Lock a chord you like before changing the others again.":
    "Aplaude el ritmo una vuelta y luego tócalo en una sola nota. Conserva ese ritmo y elige «New chords». Fija un acorde que te guste antes de cambiar los demás otra vez.",
  "Press Play, then strum on the filled squares and hold through the pale ones.":
    "Pulsa «Play» y rasguea en los cuadros rellenos; sostén durante los pálidos.",
  "Key Signature Practice – Read and Write Them":
    "Práctica de armaduras – léelas y escríbelas",
  "Name the key a signature stands for, or write the signature for a key: sharps and flats in order, in treble, bass, alto, tenor or the grand staff.":
    "Di la tonalidad que representa una armadura, o escribe la armadura de una tonalidad: sostenidos y bemoles en orden, en clave de sol, de fa, de do en tercera, de do en cuarta o en el gran pentagrama.",
  "Knowing every key signature both ways: which major key and relative minor it means, and which sharps or flats to write, in what order.":
    "Conocer cada armadura en los dos sentidos: qué tonalidad mayor y qué relativo menor significa, y qué sostenidos o bemoles escribir, y en qué orden.",
  "For major keys, no sharps or flats means C. One sharp means G and one flat means F. For two or more flats, read the second-to-last flat to find the key.":
    "En las tonalidades mayores, ningún sostenido ni bemol significa C. Un sostenido significa G y un bemol significa F. Con dos o más bemoles, el penúltimo bemol indica la tonalidad.",
  "In Name the key, count the sharps or flats and pick the key.":
    "En «Name the key», cuenta los sostenidos o bemoles y elige la tonalidad.",
  "Key Signature Reading and Writing": "Lectura y escritura de armaduras",
  "Piano Intervals, Chords and Scales – Name the Shape":
    "Intervalos, acordes y escalas en el piano – nombra la forma",
  "Name the interval, chord or scale lit on the piano keys, or build a named one on the keys or a MIDI keyboard. Spelled correctly from the root.":
    "Nombra el intervalo, acorde o escala iluminado en las teclas, o construye uno con nombre en las teclas o en un teclado MIDI. Escrito bien desde la fundamental.",
  "Seeing intervals, chords and scales as shapes on the keys, and naming them with the right spelling, so the shapes under your hands have names.":
    "Ver intervalos, acordes y escalas como formas en las teclas, y nombrarlos con la escritura correcta, para que las formas bajo tus manos tengan nombre.",
  "Try root-position triads. Count the half steps from the lowest lit key to the middle one, including black keys. C to E is four, a major third. C to E♭ is three, a minor third.":
    "Prueba tríadas en estado fundamental. Cuenta los semitonos desde la tecla iluminada más grave hasta la del medio, incluidas las negras. De C a E hay cuatro, una tercera mayor. De C a E♭ hay tres, una tercera menor.",
  "For chords in Name it, choose the root first, then the chord type.":
    "Para acordes en «Name it», elige primero la fundamental y luego el tipo de acorde.",
  "Name Piano Chords and Intervals": "Nombra acordes e intervalos en el piano",
  "Learn the Guitar Fretboard – Notes, Intervals, Chords":
    "Aprende el diapasón de la guitarra – notas, intervalos, acordes",
  "Name the note, interval or chord marked on a guitar, bass, ukulele or banjo neck, or find a named note string by string. Misses come back.":
    "Nombra la nota, el intervalo o el acorde marcado en un mástil de guitarra, bajo, ukelele o banjo, o encuentra una nota dada cuerda por cuerda. Los fallos vuelven.",
  "Knowing the notes on every string and fret, and turning the shapes under your fingers into intervals and chords you can name.":
    "Conocer las notas de cada cuerda y traste, y convertir las formas bajo tus dedos en intervalos y acordes que puedes nombrar.",
  "Choose intervals along one string. Count the frets between the two positions, starting at zero on the lower note. Three steps make a minor third and four make a major third.":
    "Elige intervalos a lo largo de una cuerda. Cuenta los trastes entre las dos posiciones, empezando en cero en la nota más grave. Tres pasos son una tercera menor y cuatro una tercera mayor.",
  "In Shapes, press Play to hear the marked notes, then name the shape.":
    "En «Shapes», pulsa «Play» para oír las notas marcadas y luego nombra la forma.",
  "Guitar Fretboard Notes and Shapes":
    "Notas y formas en el diapasón de la guitarra",
  "Printable Staff Paper – Blank Sheet Music PDF":
    "Papel pautado para imprimir – PDF de partitura en blanco",
  "Make blank manuscript paper to print: treble, bass or grand staves, guitar staff with tab, tab alone, or drum staves. Choose staff size, spacing and page.":
    "Haz papel de manuscrito en blanco para imprimir: pentagramas en clave de sol, de fa o gran pentagrama, pentagrama de guitarra con tablatura, solo tablatura o pentagramas de batería. Elige tamaño, separación y página.",
  "Writing music out by hand: dictation, transcription, theory homework and composing, on paper laid out for your instrument.":
    "Escribir música a mano: dictado, transcripción, tareas de teoría y composición, en un papel preparado para tu instrumento.",
  "For a short melody, choose treble clef and set Bar lines to 4 bars a line. Two lines now hold an eight-bar phrase. Print at 100% to keep the staff size you chose.":
    "Para una melodía corta, elige clave de sol y pon «Bar lines» en 4 compases por línea. Dos líneas caben entonces una frase de ocho compases. Imprime al 100 % para conservar el tamaño de pentagrama que elegiste.",
  "Choose a paper style, check the preview and press Save PDF.":
    "Elige un estilo de papel, revisa la vista previa y pulsa «Save PDF».",
  "Printable Staff Paper PDF": "PDF de papel pautado para imprimir",
  "Write Intervals, Scales and Chords on the Staff":
    "Escribe intervalos, escalas y acordes en el pentagrama",
  "Write the asked-for note, interval, scale or chord on the staff, in any clef or the grand staff. Checked note by note, spelling included.":
    "Escribe la nota, el intervalo, la escala o el acorde que se pide en el pentagrama, en cualquier clave o en el gran pentagrama. Se comprueba nota por nota, incluida la escritura.",
  "Building intervals, scales and chords by letter name first, so D sharp and E flat stop being interchangeable and the spelling comes out right.":
    "Construir intervalos, escalas y acordes por el nombre de la letra primero, para que D sharp y E flat dejen de ser intercambiables y la escritura salga bien.",
  "Try Note in treble clef. Use the second line from the bottom as G4 and count up or down by letter. If you get stuck, choose Show me and compare the position with yours.":
    "Prueba «Note» en clave de sol. Usa la segunda línea desde abajo como G4 y cuenta hacia arriba o hacia abajo por letras. Si te atascas, elige «Show me» y compara la posición con la tuya.",
  "Tap the requested note onto the staff, then press Check.":
    "Pon en el pentagrama la nota pedida y pulsa «Check».",
  "Write Intervals and Chords on the Staff":
    "Escribe intervalos y acordes en el pentagrama",
  "Music Theory Calculator – Intervals, Chords, Numerals":
    "Calculadora de teoría musical – intervalos, acordes, números",
  "Press notes on a keyboard, guitar, bass or staff and see the chord, interval or scale and its keys. Or find any chord or scale on your instrument.":
    "Pulsa notas en un teclado, una guitarra, un bajo o un pentagrama y mira el acorde, el intervalo o la escala y sus tonalidades. O busca cualquier acorde o escala en tu instrumento.",
  "Knowing what you play: what a set of notes is called, which keys it belongs to, its job in each, and where a chord or scale lies on your instrument.":
    "Saber qué tocas: cómo se llama un grupo de notas, a qué tonalidades pertenece, su función en cada una y dónde está un acorde o una escala en tu instrumento.",
  "Press C, E and G: C major. Press E again to take it off, then press E♭. Lowering just the middle note turns the major chord into C minor. Press Play to hear it.":
    "Pulsa C, E y G: C mayor. Pulsa E otra vez para quitarla y luego pulsa E♭. Bajar solo la nota del medio convierte el acorde mayor en C menor. Pulsa «Play» para oírlo.",
  "Press a key to start your own chord, and read its name as you add notes.":
    "Pulsa una tecla para empezar tu propio acorde y lee su nombre a medida que añades notas.",
  "Music Theory Calculator": "Calculadora de teoría musical",

  // app/public-faq.ts
  "Is Practice Lab Music free?": "¿Practice Lab Music es gratis?",
  "The built-in practice tools are free to play without an account. Free AI tool builds need an account: sign in with Google to get them, while the shared free budget lasts. Without an account you can still build with your own OpenRouter key. Signed-in musicians can buy optional credits for more hosted AI.":
    "Las herramientas de práctica incluidas se usan gratis y sin cuenta. Las creaciones gratis con IA necesitan una cuenta: inicia sesión con Google para obtenerlas, mientras dure el presupuesto gratuito compartido. Sin cuenta, igualmente puedes crear con tu propia clave de OpenRouter. Con sesión iniciada, puedes comprar créditos opcionales para usar más IA.",
  "Where is my practice data kept?": "¿Dónde se guardan mis datos de práctica?",
  "As a guest, your saved tools, lessons and routines stay in this browser. Sign in with Google to sync your practice data across devices. Prompts and lesson text you choose to send to AI go to OpenRouter and the selected model. If you ask Song Studio to separate the instruments or write each one apart, that recording is sent to our processing service for that one job and deleted when it's done.":
    "Como invitado, tus herramientas, clases y rutinas guardadas se quedan en este navegador. Inicia sesión con Google para sincronizar tus datos de práctica entre dispositivos. Las instrucciones y el texto de clases que elijas enviar a la IA van a OpenRouter y al modelo seleccionado. Si le pides a Song Studio que separe los instrumentos o que escriba cada uno por separado, esa grabación se envía a nuestro servicio de procesamiento solo para esa tarea y se borra al terminar.",
  "How do I turn lesson notes into a practice routine?":
    "¿Cómo convierto mis notas de clase en una rutina de práctica?",
  "Add a lesson, paste your notes or transcript, and select Clean up with AI to create a practice plan. Select Make a practice routine to turn the plan into timed drills you can schedule on the calendar.":
    "Añade una clase, pega tus notas o la transcripción y elige Clean up with AI para crear un plan de práctica. Elige Make a practice routine para convertir el plan en ejercicios cronometrados que puedes programar en el calendario.",
  "Can AI build a custom metronome drill?":
    "¿Puede la IA crear un ejercicio de metrónomo a medida?",
  "Yes. Describe the drill in the Library, such as a metronome at 80 BPM that plays for two bars and goes silent for two bars. Select Build tool, then try it in the Workshop and ask for any changes you need.":
    "Sí. Describe el ejercicio en la Biblioteca, por ejemplo un metrónomo a 80 BPM que suena dos compases y se calla otros dos. Elige Crear herramienta, pruébala en el Workshop y pide los cambios que necesites.",

  // guides/glossary.ts
  "A small practice exercise that runs in the page: a metronome, an ear trainer, a play-along.":
    "Un pequeño ejercicio de práctica que funciona en la página: un metrónomo, un entrenador auditivo, un acompañamiento.",
  Template: "Plantilla",
  "A ready-made tool. Use it as it is, or press Customize to make your own copy.":
    "Una herramienta ya hecha. Úsala tal cual, o pulsa Personalizar para hacer tu propia copia.",
  Routine: "Rutina",
  "A list of tools to practice in order, with minutes for each. Plan it on the calendar.":
    "Una lista de herramientas para practicar en orden, con minutos para cada una. Planifícala en el calendario.",
  Drill: "Ejercicio",
  "One step of a routine: a tool, how long to practice it and, if you like, a goal and preset settings.":
    "Un paso de una rutina: una herramienta, cuánto tiempo practicarla y, si quieres, una meta y ajustes predefinidos.",
  Session: "Sesión",
  "One time through a routine. It's logged on the calendar with how long each drill took.":
    "Una pasada por una rutina. Queda registrada en el calendario con lo que duró cada ejercicio.",
  Recap: "Resumen",
  "The summary at the end of a session: time per drill, results, and a note on where to pick up next time.":
    "El resumen al final de una sesión: tiempo por ejercicio, resultados y una nota sobre por dónde seguir la próxima vez.",

  // templates/chord-change-minute.html
  "Count how many times you can switch cleanly between two chords in one minute. The shapes are shown on the neck or keyboard, and your best for each pair is kept so you can watch it climb.":
    "Cuenta cuántas veces puedes cambiar limpiamente entre dos acordes en un minuto. Las posiciones se muestran en el mástil o el teclado, y se guarda tu mejor marca de cada par para que la veas subir.",
  "Start with C and G: press Start, hold C through the count-in, then change to the chord shown and tap the pad (or Space) each time it rings cleanly. Only clean changes count, so don't rush; do one minute a day on each hard pair and beat yesterday's number. Not sure a shape is right? Press Check my chord under it and strum.":
    "Empieza con C y G: pulsa «Start», mantén C durante la cuenta inicial, luego cambia al acorde que aparece y toca el pad (o la barra espaciadora) cada vez que suene limpio. Solo cuentan los cambios limpios, así que no te apresures; haz un minuto al día con cada par difícil y supera la cifra de ayer. ¿No estás seguro de una forma? Pulsa «Check my chord» debajo de ella y rasguea.",

  // templates/chord-play-along.html
  "Build a chord progression by pressing notes: root, kind and extension. A band plays it with you. Loop the hard bars, take it through the keys, see each chord's shape on guitar, ukulele or keyboard, or see the scale to improvise with.":
    "Crea una progresión de acordes pulsando notas: fundamental, tipo y extensión. Una banda la toca contigo. Repite en bucle los compases difíciles, llévala por todas las tonalidades, mira la forma de cada acorde en guitarra, ukelele o teclado, o mira la escala para improvisar.",
  "Press a note to add the next chord, then choose its kind, an extension such as 7 or 9, and another bass note if you want one. Press a chord in the chart to change it. Or pick a ready-made progression. Then press Play: the band counts you in, and you see each chord and the one after it. Press Loop bars, then the first and last bar of a hard spot, to repeat just that. Show puts each chord's shape, or the scale to improvise with, on an instrument. Type takes chords as text, and full charts with bars, sections and repeats (| Dm7 | G7 | Cmaj7 |). Settings has the bass line, the key changes, a tempo that climbs each time through a loop, and reading for a B♭, E♭ or F instrument.":
    "Pulsa una nota para añadir el siguiente acorde y luego elige su tipo, una extensión como 7 o 9 y, si quieres, otra nota en el bajo. Pulsa un acorde del cifrado para cambiarlo. O elige una progresión ya hecha. Después pulsa «Play»: la banda te da la entrada y ves cada acorde y el que viene después. Pulsa «Loop bars» y luego el primer y el último compás de un pasaje difícil para repetir solo eso. «Show» pone la forma de cada acorde, o la escala para improvisar, en un instrumento. «Type» admite acordes como texto y cifrados completos con compases, secciones y repeticiones (| Dm7 | G7 | Cmaj7 |). «Settings» tiene la línea de bajo, los cambios de tonalidad, un tempo que sube cada vez que pasas por el bucle y la lectura para un instrumento en B♭, E♭ o F.",

  // templates/chromatic-tuner.html
  "Tune any instrument, from guitar to horn in F, and read each note in cents, or play long tones against a steady drone with a fifth, third or chord tuned pure. Time a long tone in tune, or map how sharp or flat and how steady you hold each note.":
    "Afina cualquier instrumento, de la guitarra a la trompa en fa, y lee cada nota en cents, o toca notas largas sobre un bordón fijo con una quinta, una tercera o un acorde afinados puros. Cronometra cuánto mantienes afinada una nota larga, o mira cuán alta o baja y cuán estable sostienes cada nota.",
  "Pick Tuner or Drone at the top. Tuner: press Start listening and play one note; pick your instrument so the tuner locks to the nearest string, or leave it on Chromatic. Green means in tune. Turn on Hold a note to time a long tone and beat your best hold. Drone: start the drone and play long notes against it. When you're slightly out of tune you hear a slow pulsing (beating); adjust until it disappears. Added notes are tuned pure, so match your thirds to the drone. Turn on the long-tone timer to pace long tones, or Measure my notes (with headphones) to see, note by note, whether you sit sharp or flat and how steady you are. The A4 reference is shared; each keeps its own other settings.":
    "Elige «Tuner» o «Drone» arriba. «Tuner»: pulsa «Start listening» y toca una nota; elige tu instrumento para que el afinador se fije en la cuerda más cercana, o déjalo en «Chromatic». El verde significa afinado. Activa «Hold a note» para cronometrar una nota larga y superar tu mejor marca. «Drone»: inicia el bordón y toca notas largas sobre él. Si estás ligeramente desafinado, oirás un pulso lento (batimiento); ajusta hasta que desaparezca. Las notas añadidas se afinan puras, así que ajusta tus terceras al bordón. Activa el temporizador de notas largas para marcar su ritmo, o «Measure my notes» (con auriculares) para ver, nota por nota, si tiendes a subir o bajar y qué tan estable eres. La referencia de A4 es común; cada uno guarda sus demás ajustes.",

  // templates/fretboard-shapes.html
  "Learn the guitar, bass, ukulele or banjo neck: name the note, interval or chord the marked frets make, or find a named note string by string by tapping it or playing it on your instrument.":
    "Aprende el mástil de la guitarra, el bajo, el ukelele o el banjo: nombra la nota, el intervalo o el acorde que forman los trastes marcados, o encuentra una nota dada cuerda por cuerda tocándola en la pantalla o en tu instrumento.",
  "Pick Shapes or Find notes at the top. Shapes: look at the marked frets (press Play to hear them) and name the note, the interval from the lower note to the higher, or the chord's root and then its kind. Tick the ones you want to practise; a shape you miss comes back soon, and there's a 60-second challenge. Find notes: Name it asks for the marked fret's name; Find it asks you to tap a named note on a string, or press Listen and play it. Choose the strings under Settings; the strings you miss come up more often.":
    "Elige «Shapes» o «Find notes» arriba. «Shapes»: mira los trastes marcados (pulsa «Play» para oírlos) y nombra la nota, el intervalo de la nota más grave a la más aguda, o la fundamental del acorde y luego su tipo. Marca las que quieras practicar; una forma que fallas vuelve pronto, y hay un desafío de 60 segundos. «Find notes»: «Name it» te pide el nombre del traste marcado; «Find it» te pide tocar una nota en una cuerda, o pulsar «Listen» y tocarla. Elige las cuerdas en «Settings»; las cuerdas que fallas salen más a menudo.",

  // templates/gap-click-ramp.html
  "Three timing drills: a click that drops out for a few bars, a click that moves to the offbeats, and one phrase at three shuffled tempos. Tap or play along and see whether you rushed or dragged.":
    "Tres ejercicios de tiempo: un clic que desaparece durante unos compases, un clic que pasa a los contratiempos y una frase a tres tempos mezclados. Toca encima o marca con toques y mira si te adelantaste o te atrasaste.",
  "Pick Silent bars, Offbeats or Tempo switch at the top. Silent bars: press Play and tap the beat (or press Space) through the clicks and the silent bars; after each cycle you see whether you rushed or dragged and how far off you were when the click came back. Tap a beat dot to accent or silence it; more is under Settings, including silent bars at random. Offbeats: play quarter notes while the click moves to the &, e and a; a quiet wood click marks the beat in the first bar of each. Tempo switch: each attempt picks one of three tempos around your target and counts you in for a bar; play your phrase, then mark it Clean or Needs work. Each drill keeps its own tempo and settings.":
    "Elige «Silent bars», «Offbeats» o «Tempo switch» arriba. «Silent bars»: pulsa «Play» y marca el pulso (o pulsa la barra espaciadora) durante los clics y los compases en silencio; después de cada ciclo ves si te adelantaste o te atrasaste y cuánto te desviaste cuando volvió el clic. Toca un punto de pulso para acentuarlo o silenciarlo; hay más en «Settings», incluidos compases en silencio al azar. «Offbeats»: toca negras mientras el clic se mueve al «y», al «e» y al «a»; un clic suave de madera marca el pulso en el primer compás de cada uno. «Tempo switch»: cada intento elige uno de tres tempos alrededor de tu objetivo y te da un compás de cuenta inicial; toca tu frase y márcala como «Clean» o «Needs work». Cada ejercicio guarda su propio tempo y sus ajustes.",

  // templates/groove-pads.html
  "A drum machine to practice along with. Start from one of 14 grooves (rock, funk, disco, reggae, samba, Motown and more), make it 1, 2 or 4 bars long, edit it, add swing, and let the band drop out for a few bars to check your inner time.":
    "Una caja de ritmos para practicar encima. Empieza con uno de los 14 grooves (rock, funk, disco, reggae, samba, Motown y más), hazlo de 1, 2 o 4 compases, edítalo, añade swing y deja que la banda calle unos compases para comprobar tu pulso interno.",
  "Press Play and play along. Press a step to turn it on, accent it, or turn it off; your pattern saves itself. Choose 2 or 4 bars to make the pattern longer: the new bars start as copies, so change the ones you like. Pick a bar to see its steps, or tick Follow to see the bar that is playing. You can undo a groove load until you change a step. To test your time, let the band drop out for a few bars: keep pressing Tap the beat, and when it comes back you see how far you drifted. Settings copies one bar to all the others, and saves four bars as MIDI or audio.":
    "Pulsa «Play» y toca con el ritmo. Pulsa un paso para activarlo, acentuarlo o apagarlo; tu patrón se guarda solo. Elige 2 o 4 compases para alargarlo: los nuevos empiezan como copias, así que cambia los que quieras. Elige un compás para ver sus pasos, o marca «Follow» para ver el que suena. Puedes deshacer la carga de un ritmo hasta que cambies un paso. Para probar tu pulso, deja que la banda calle unos compases: sigue pulsando «Tap the beat» y, cuando vuelva, verás cuánto te desviaste. «Settings» copia un compás en todos los demás y guarda cuatro compases como MIDI o audio.",

  // templates/interval-ear.html
  "Train your ear four ways: name an interval, a chord's quality, a scale or mode, or a chord progression a band loops. Each keeps your accuracy and asks the ones you miss more often.":
    "Entrena el oído de cuatro maneras: nombra un intervalo, el tipo de un acorde, una escala o un modo, o una progresión de acordes que una banda repite en bucle. Cada una guarda tu precisión y te pregunta más a menudo lo que fallas.",
  "Pick Intervals, Chords, Scales or Progressions at the top. Press Start (Play for Progressions), listen, and name what you hear; keys 1–9 work too, and Replay plays it again. After you answer, tap any other answer to hear it and compare. Intervals: start with the perfect ones, going up. Chords: begin with major and minor, broken then block, then add the rest. Scales: begin with major, Dorian and Mixolydian over the drone and listen for the note that changes. Progressions: stay on one style until you name ten in a row, and listen to the bass first. Each mode keeps its own scores; the ones you miss come up more often.":
    "Elige «Intervals», «Chords», «Scales» o «Progressions» arriba. Pulsa «Start» («Play» en «Progressions»), escucha y nombra lo que oyes; las teclas 1–9 también funcionan, y «Replay» lo vuelve a tocar. Después de responder, toca cualquier otra respuesta para oírla y comparar. «Intervals»: empieza por los justos, ascendentes. «Chords»: comienza con mayor y menor, arpegiados y luego en bloque, y después añade el resto. «Scales»: comienza con mayor, dórica y mixolidia sobre el bordón y escucha la nota que cambia. «Progressions»: quédate en un estilo hasta que nombres diez seguidas, y escucha primero el bajo. Cada modo guarda sus propias puntuaciones; las que fallas salen más a menudo.",

  // templates/key-signature-reader.html
  "Name the key a signature on the staff stands for, or write the signature for a key with sharps and flats in the right order and place. Major, minor or both, any clef, untimed or as a challenge.":
    "Nombra la tonalidad que indica una armadura en el pentagrama, o escribe la armadura de una tonalidad con los sostenidos y bemoles en el orden y el lugar correctos. Mayor, menor o ambas, cualquier clave, sin tiempo o como desafío.",
  "Choose the clef and which keys to practice. Name the key: with sharps, the major key is a half step above the last sharp; with flats, it's the second-to-last flat (one flat is F major). The relative minor is a minor 3rd below the major. You can type the letter, then # or - for a sharp or flat. Challenge is as many as you can name in 60 seconds. Write the signature: tap the staff to place each sharp or flat in the order you'd write it, then press Check. Keys you miss come back until you know them.":
    "Elige la clave y qué tonalidades practicar. «Name the key»: con sostenidos, la tonalidad mayor está medio tono por encima del último sostenido; con bemoles, es el penúltimo bemol (un bemol es F mayor). La relativa menor está una tercera menor por debajo de la mayor. Puedes escribir la letra y luego # o - para sostenido o bemol. «Challenge»: todas las que puedas nombrar en 60 segundos. «Write the signature»: toca el pentagrama para colocar cada sostenido o bemol en el orden en que lo escribirías y pulsa «Check». Las tonalidades que fallas vuelven hasta que te las sepas.",

  // templates/keyboard-shapes.html
  "Keys light up on the piano and you name what they make: an interval, a scale or a chord. Or turn it round and build the interval or chord on the keys yourself, by tapping or on a MIDI keyboard.":
    "Se iluminan teclas del piano y nombras lo que forman: un intervalo, una escala o un acorde. O al revés: construye tú el intervalo o el acorde en las teclas, tocando la pantalla o con un teclado MIDI.",
  "Name it: look at the lit keys (press Play to hear them), pick the root, then the kind of interval, scale or chord. Build it: press the keys for what's asked, then Check (held on a MIDI keyboard or the computer keys, a chord is checked as soon as you hold enough notes). Start with a few shapes and widen the list as they get easy; the ones you miss come back more often. Try the 60-second challenge and beat your best.":
    "«Name it»: mira las teclas iluminadas (pulsa «Play» para oírlas), elige la fundamental y luego el tipo de intervalo, escala o acorde. «Build it»: pulsa las teclas de lo que se pide y luego «Check» (si lo mantienes en un teclado MIDI o en las teclas del ordenador, un acorde se comprueba en cuanto mantienes suficientes notas). Empieza con pocas formas y amplía la lista a medida que te resulten fáciles; las que fallas vuelven más a menudo. Prueba el desafío de 60 segundos y supera tu mejor marca.",

  // templates/looper.html
  "A looper like a pedal on the floor: loop to a click, or just start playing and it starts with you. Record a microphone, an audio interface, a MIDI keyboard or an audio file, stack overdubs, and save the mix as a WAV.":
    "Un looper como un pedal en el suelo: graba en bucle con un clic, o simplemente empieza a tocar y arranca contigo. Graba un micrófono, una interfaz de audio, un teclado MIDI o un archivo de audio, apila overdubs y guarda la mezcla como WAV.",
  "Press Record, play after the count-in, and the loop closes by itself and stops: press Play to hear it. Press Overdub to add a layer: it counts you in with the click alone, then plays the loop from the top while you record one pass, and carries on playing every layer. Or choose Free to loop from your first note (it stops by itself after 3 seconds of quiet, or press again). Wear headphones so overdubs don't record the loop again, and say so under Settings to keep the click on while you record. An audio interface, MIDI keyboard or audio file goes under Input.":
    "Pulsa «Record», toca después de la cuenta inicial y el loop se cierra y se detiene solo: pulsa «Play» para oírlo. Pulsa «Overdub» para añadir una capa: te da la cuenta inicial solo con el clic, luego toca el loop desde el principio mientras grabas una pasada, y sigue tocando todas las capas. O elige «Free» para hacer el loop desde tu primera nota (se detiene solo tras 3 segundos de silencio, o pulsa otra vez). Usa auriculares para que los overdubs no vuelvan a grabar el loop, e indícalo en «Settings» para mantener el clic mientras grabas. Una interfaz de audio, un teclado MIDI o un archivo de audio se eligen en «Input».",

  // templates/note-reader.html
  "Read the staff four ways: find single notes on the keyboard, a MIDI keyboard or your instrument; name an interval; name a written scale's tonic and type; or name a chord's root, quality and inversion. Any clef, untimed or against the clock.":
    "Lee el pentagrama de cuatro maneras: encuentra notas sueltas en el teclado, en un teclado MIDI o en tu instrumento; nombra un intervalo; nombra la tónica y el tipo de una escala escrita; o nombra la fundamental, el tipo y la inversión de un acorde. Cualquier clave, sin tiempo o contra reloj.",
  "Pick Notes, Intervals, Scales or Chords at the top, then the clef and what to read. Notes: play the key that matches the note; any octave counts. Intervals: count the letter names for the number, then the half steps for the quality. Scales: the first note is the tonic; where the half steps fall gives the type. Chords: stack the notes in thirds to find the root. Keys 1–9 answer too. Race and Challenge time 20 questions and keep your best. Settings has the rest: in Notes, a MIDI keyboard or the microphone.":
    "Elige «Notes», «Intervals», «Scales» o «Chords» arriba, y luego la clave y qué leer. «Notes»: toca la tecla que corresponde a la nota; cualquier octava vale. «Intervals»: cuenta los nombres de las notas para el número y luego los semitonos para la calidad. «Scales»: la primera nota es la tónica; dónde caen los semitonos indica el tipo. «Chords»: apila las notas en terceras para encontrar la fundamental. Las teclas 1–9 también responden. «Race» y «Challenge» cronometran 20 preguntas y guardan tu mejor marca. «Settings» tiene lo demás: en «Notes», un teclado MIDI o el micrófono.",

  // templates/polyrhythm-trainer.html
  "Two voices play a polyrhythm such as 3 against 2 or 4 against 3. Mute one and play it yourself, or play both with two hands, tapping or clapping into the microphone, and every note is scored early or late.":
    "Dos voces tocan una polirritmia como 3 contra 2 o 4 contra 3. Silencia una y tócala tú, o toca las dos con ambas manos, con toques o palmas al micrófono, y cada nota se puntúa como adelantada o atrasada.",
  "Press play and listen to one cycle of 3 against 2, then play the low voice yourself while the tool plays the high one. On a phone, clap or play into the microphone; on a computer, tap the pad or Space. Switch to the high voice, or both (F with your left hand for high, J with your right for low). The choices at the top say which voice you play and how. Each clap counts for the nearest note, the tool's own notes coming back through the speaker are ignored, and headphones make it surest. Score 90 or more for a few cycles, then raise the tempo.":
    "Pulsa play y escucha un ciclo de 3 contra 2; luego toca tú la voz grave mientras la herramienta toca la aguda. En el teléfono, aplaude o toca hacia el micrófono; en el ordenador, toca el pad o la barra espaciadora. Cambia a la voz aguda, o a las dos (F con la mano izquierda para la aguda, J con la derecha para la grave). Las opciones de arriba dicen qué voz tocas y cómo. Cada palmada cuenta para la nota más cercana, las notas de la propia herramienta que vuelven por el altavoz se ignoran, y con auriculares es más seguro. Consigue 90 o más durante unos ciclos y luego sube el tempo.",

  // templates/practice-randomizer.html
  "Roll a chord progression that moves like a song, a one-bar rhythm to play it with, and a short lick in the key. Lock any chord and roll the rest.":
    "Genera al azar una progresión de acordes que suena como una canción, un ritmo de un compás para tocarla y un lick corto en la tonalidad. Fija el acorde que quieras y vuelve a sortear el resto.",
  "Press Play (or Space) and strum, clap or comp the rhythm while the chords go by; press Roll (or R) for a new progression, rhythm and lick. Tap Lock on a chord to keep it when you roll. For more of a stretch, change Chords to sevenths or a few from outside the key.":
    "Pulsa «Play» (o la barra espaciadora) y rasguea, aplaude o acompaña el ritmo mientras pasan los acordes; pulsa «Roll» (o R) para una nueva progresión, un nuevo ritmo y un nuevo lick. Toca «Lock» en un acorde para mantenerlo al tirar de nuevo. Para un reto mayor, cambia «Chords» a cuatriadas o a algunos acordes de fuera de la tonalidad.",

  // templates/rhythm-reading.html
  "Read rhythms and tap, clap or play them with the click: practice one bar until it's clean, or sight-read a fresh four-bar passage in one take. Every note is scored early or late in milliseconds, and you can hear your timing back.":
    "Lee ritmos y márcalos con toques, palmas o tu instrumento junto al clic: practica un compás hasta que salga limpio, o lee a primera vista un pasaje nuevo de cuatro compases en una sola toma. Cada nota se puntúa como adelantada o atrasada en milisegundos, y puedes volver a escuchar tu tiempo.",
  "Press Play: after a bar of count-in the rhythm plays once as a warm-up. Tap along with it, then keep tapping for four bars, which are scored; tap the pad, or Space, F or J on a computer (two hands, if you like). A green circle around a written note means you got it; a dot shows a note that landed early (left) or late (right). When the circles come easily, raise the tempo. Your latest take stays on screen, and Earlier takes keeps the ones before it. The choices at the top set a harder level, the microphone instead of taps, and sight-reading: four new bars in one take, or a passage you import from MusicXML above the tool.":
    "Pulsa «Play»: después de un compás de cuenta inicial, el ritmo suena una vez como calentamiento. Tócalo junto con él y luego sigue tocando durante cuatro compases, que se puntúan; toca en el pad, o con la barra espaciadora, F o J en un ordenador (con las dos manos, si quieres). Un círculo verde alrededor de una nota escrita significa que la clavaste; un punto muestra una nota que cayó antes (a la izquierda) o después (a la derecha). Cuando los círculos salgan con facilidad, sube el tempo. Tu última toma se queda en pantalla y las tomas anteriores se guardan en «Earlier takes». Las opciones de arriba ajustan un nivel más difícil, el micrófono en lugar de toques y la lectura a primera vista: cuatro compases nuevos en una sola toma, o un pasaje que importes de MusicXML encima de la herramienta.",

  // templates/score-player.html
  "Open a MusicXML score from MuseScore, Sibelius, Finale or Dorico and play along: the notes light up as they sound, and you can slow it down, loop the bars you tap, and silence a part or a hand to play it yourself.":
    "Abre una partitura MusicXML de MuseScore, Sibelius, Finale o Dorico y toca encima: las notas se iluminan al sonar, y puedes ralentizarla, repetir los compases que toques en la pantalla y silenciar una parte o una mano para tocarla tú.",
  "Press Open a score and choose a .musicxml or .mxl file (in MuseScore: File, Export, MusicXML), or press Try a sample and pick one. Play, Stop and the speed are under the music; drag the slider to start from another bar, or press Pick start bar and tap that bar on the music. Press Loop bars, then tap the first and the last bar of the passage; Play once plays it a single time. Scroll the music to look ahead while it plays, and press Back to playing to follow it again. Under Hear, switch off the part or hand you want to play yourself. Tap a stave to see it on its own while everything still plays. Settings has the count-in, a click, a little faster each loop, the note size, and Wait for me, which holds the music until you play each note on a MIDI keyboard; after a run with wrong notes it offers to loop the bars you slipped on. Every score you open is kept under Your scores with its own speed and loop.":
    "Pulsa «Open a score» y elige un archivo .musicxml o .mxl (en MuseScore: File, Export, MusicXML), o pulsa «Try a sample» y elige una pieza. «Play», «Stop» y la velocidad están debajo de la música; arrastra el control para empezar en otro compás, o pulsa «Pick start bar» y toca ese compás en la partitura. Pulsa «Loop bars» y luego toca el primer y el último compás del pasaje; «Play once» lo toca una sola vez. Desplaza la partitura para mirar lo que viene mientras suena y pulsa «Back to playing» para volver a seguirla. En «Hear», apaga la parte o la mano que quieras tocar tú. Toca un pentagrama para verlo solo mientras todo sigue sonando. En «Settings» están la cuenta previa, el clic, un poco más rápido en cada vuelta, el tamaño de las notas y «Wait for me», que espera a que toques cada nota en un teclado MIDI; tras una pasada con notas falsas, ofrece repetir los compases donde fallaste. Cada partitura que abres se guarda en «Your scores» con su propia velocidad y su bucle.",

  // templates/sight-reading-listen.html
  "Play from the music on your instrument or voice. Tunes: a short tune with a metronome, each note turning green as you play it right. Wait for me: the music waits until you play the right note, one hand or both.":
    "Toca la partitura con tu instrumento o tu voz. Tunes: una melodía corta con metrónomo, y cada nota se pone verde cuando la tocas bien. Wait for me: la música espera hasta que tocas la nota correcta, con una mano o las dos.",
  "Tunes: pick a tune and read it through, then press Start and play it with the metronome after a bar of count-in. Each note turns green when right, amber when early, late or in another octave, red when wrong or missed. If it needs work you hear how it goes, then try again, or loop the bars you slipped on slower. No microphone or MIDI keyboard? Set Play with to Keys on screen and play it at your own pace: only the notes count. Wait for me: press Start and play each lit note, on your instrument or the keys on screen; the music waits for the right one while the other hand plays itself. The microphone hears one note at a time, and headphones help. An excerpt from a score you imported can be the music.":
    "«Tunes»: elige una melodía y léela entera; luego pulsa «Start» y tócala con el metrónomo tras un compás de entrada. Cada nota se pone verde si es correcta, ámbar si llega antes, tarde o en otra octava, y roja si es incorrecta o falta. Si hace falta trabajarla, oyes cómo suena y lo intentas de nuevo, o repites más despacio los compases que fallaste. ¿Sin micrófono ni teclado MIDI? Pon «Play with» en «Keys on screen» y toca a tu ritmo: solo cuentan las notas. «Wait for me»: pulsa «Start» y toca cada nota iluminada, en tu instrumento o en las teclas en pantalla; la música espera a la correcta mientras la otra mano suena sola. El micrófono oye una nota a la vez, y los auriculares ayudan. Un fragmento de una partitura importada también puede ser la música.",

  // templates/sing-back.html
  "Hear one note, an interval or a short melody, then sing or play it back. The microphone checks every note within the tolerance you choose, shows how many cents off each one was, and the level moves up or down with you.":
    "Escucha una nota, un intervalo o una melodía corta y luego cántala o tócala. El micrófono revisa cada nota dentro de la tolerancia que elijas, muestra cuántos cents se desvió cada una, y el nivel sube o baja contigo.",
  "Pick what to sing back (start with One note) and press Start. Listen, then sing or play it back, holding each note for about half a second; any octave counts. Headphones help, so the microphone hears only you.":
    "Elige qué cantar (empieza con «One note») y pulsa «Start». Escucha y luego cántalo o tócalo, manteniendo cada nota medio segundo más o menos; cualquier octava vale. Los auriculares ayudan, para que el micrófono solo te oiga a ti.",

  // templates/song-studio.html
  "Open a song you have, or record one, and get it written down: its chords bar by bar, a lead sheet and a full score, with its key, tempo and sections. Separate the instruments to hear any part alone. Slow it down, loop any bars, change the key, and save as PDF, MusicXML or MIDI.":
    "Abre una canción que tengas, o graba una, y obtenla escrita: sus acordes compás a compás, una partitura de melodía y acordes y una partitura completa, con su tonalidad, tempo y secciones. Separa los instrumentos para oír cualquier parte sola. Ralentízala, repite en bucle los compases que quieras, cambia la tonalidad y guárdala como PDF, MusicXML o MIDI.",
  "Press Open a song and choose a file, press Record yourself, or pick a saved recording. Song Studio listens and writes the song down: the chords first, then the notes, and the full score opens when it is ready. Chords follows the song bar by bar: press a bar to jump there or scroll to read ahead. Lead sheet is the melody with the chords above. For a full score with every instrument on its own staff, drums too, press Separate the instruments; in Stems each instrument has its own track to Solo, Mute or Save. Speed slows the song without changing its pitch, Key moves it to another key, and Loop repeats the bars from the one you press. A computer can't always tell 60 beats a minute from 120, or where a bar starts: Fix timing corrects that in one press, and the fix is kept for that song. Save gives a PDF, MusicXML or MIDI. Settings has the title, simpler chord names, a capo, the paper size and every player control. Chords and notes are estimates: check them by ear.":
    "Pulsa «Open a song» y elige un archivo, pulsa «Record yourself» o elige una grabación guardada. Song Studio escucha y escribe la canción: primero los acordes, luego las notas, y la partitura completa se abre cuando está lista. «Chords» sigue la canción compás a compás: toca un compás para saltar ahí, o desplázate para leer lo que viene. «Lead sheet» es la melodía con los acordes encima. Para una partitura completa con cada instrumento en su propio pentagrama, también la batería, pulsa «Separate the instruments»; en «Stems» cada instrumento tiene su propia pista para «Solo», «Mute» o «Save». «Speed» ralentiza la canción sin cambiar su altura, «Key» la pasa a otra tonalidad y «Loop» repite los compases desde el que tocas. Un ordenador no siempre distingue 60 pulsos por minuto de 120, ni dónde empieza un compás: «Fix timing» lo corrige con un toque, y el arreglo se guarda para esa canción. «Save» da un PDF, MusicXML o MIDI. «Settings» tiene el título, nombres de acordes más simples, una cejilla, el tamaño del papel y todos los controles del reproductor. Los acordes y las notas son estimaciones: compruébalos de oído.",

  // templates/staff-paper.html
  "Make printable manuscript paper and save it as a PDF: plain staves or staves with a clef, piano grand staves, guitar staff with tab, tab alone, or drum and percussion staves, in the page size, staff size and spacing you want.":
    "Crea papel pautado para imprimir y guárdalo como PDF: pentagramas simples o con clave, sistemas de piano, pentagrama de guitarra con tablatura, solo tablatura, o pentagramas de batería y percusión, con el tamaño de página, el tamaño de pentagrama y el espaciado que quieras.",
  'Pick the paper, how many staves and how big; the preview shows the page as it will print. Add a title, name and date lines or bar lines if you like, then press Save PDF and print it at actual size (100%), not "fit to page".':
    "Elige el papel, cuántos pentagramas y de qué tamaño; la vista previa muestra la página tal como se imprimirá. Añade un título, líneas para nombre y fecha o líneas divisorias si quieres, luego pulsa «Save PDF» e imprímelo a tamaño real (100 %), no «ajustar a la página».",

  // templates/staff-writer.html
  "Write notes, intervals, scales and chords on the staff, spelled the way they're written: D♯ is not E♭. A wrong answer shows the right one beside yours, and you can hear both.":
    "Escribe notas, intervalos, escalas y acordes en el pentagrama, con la ortografía correcta: D♯ no es E♭. Una respuesta equivocada muestra la correcta junto a la tuya, y puedes escuchar las dos.",
  "Pick Note, Interval, Scale or Chord, read what to write, tap it onto the staff (or type letters, # and - for sharps and flats) and press Check or Enter. Spelling counts: a note that sounds right but is spelled another way is wrong. The ones you miss come back more often; Challenge times a set of questions and keeps your best.":
    "Elige «Note», «Interval», «Scale» o «Chord», lee qué escribir, tócalo en el pentagrama (o escribe letras, # y - para sostenidos y bemoles) y pulsa «Check» o Intro. La ortografía cuenta: una nota que suena bien pero está escrita de otra forma es incorrecta. Las que fallas vuelven más a menudo; «Challenge» cronometra una serie de preguntas y guarda tu mejor marca.",

  // templates/standard-metronome.html
  "An everyday metronome with everything in view: any tempo, time signatures from 1/4 to 12/8, eighths, triplets or sixteenths, and a tap on any beat to accent or silence it. Let it go silent for a few bars to test your time, speed up as you play, or click a groove.":
    "Un metrónomo de todos los días con todo a la vista: cualquier tempo, compases de 1/4 a 12/8, corcheas, tresillos o semicorcheas, y un toque en cualquier pulso para acentuarlo o silenciarlo. Deja que se silencie unos compases para poner a prueba tu pulso, déjalo acelerar mientras tocas, o usa un groove como clic.",
  "Set the tempo with − / +, the slider, the number or Tap tempo, then press Play. Tap a dot to make that beat an accent, silent or normal. Go silent drops the click for whole bars, or for beats at random: keep playing, and hear whether you are still together when it comes back. Speed up raises the tempo every few bars until it reaches yours, and puts it back when you stop. Pattern clicks a groove in place of plain beats; to make your own, open Settings. In 2/2 the tempo counts half notes; in 6/8, 9/8 and 12/8 it counts dotted quarters; in 3/8, 5/8 and 7/8 it counts eighths.":
    "Fija el tempo con − / +, el control deslizante, el número o «Tap tempo», y luego pulsa «Play». Toca un punto para que ese pulso sea acentuado, silencioso o normal. «Go silent» quita el clic durante compases enteros, o durante pulsos al azar: sigue tocando y escucha si siguen juntos cuando vuelve. «Speed up» sube el tempo cada pocos compases hasta llegar al tuyo, y lo devuelve cuando paras. «Pattern» hace sonar un groove en lugar de pulsos simples; para crear el tuyo, abre «Settings». En 2/2 el tempo cuenta blancas; en 6/8, 9/8 y 12/8 cuenta negras con puntillo; en 3/8, 5/8 y 7/8 cuenta corcheas.",

  // templates/tab-riff-trainer.html
  "Learn a guitar or bass riff from tab: pick one, open your own file, or write one by pressing the notes on the neck. Loop the bars you need and let it speed up as you get it clean.":
    "Aprende un riff de guitarra o bajo con tablatura: elige uno, abre tu propio archivo o escríbelo pulsando las notas en el mástil. Repite los compases que necesites y deja que se acelere cuando te salga limpio.",
  "Pick a riff and press Start: after a one-bar count-in each note falls onto its string and fret while the tab lights up. Tap a bar to loop it, tap another to loop the bars between, and choose a Speed up to raise the tempo as it loops. To write a riff, press Write my own, choose a note length and press the notes on the neck: each press adds the next note. Press a note in the tab to change its length, its fret or how it's played, or to delete it. Open a file takes Guitar Pro, MusicXML and text tab.":
    "Elige un riff y pulsa «Start»: tras un compás de entrada, cada nota cae en su cuerda y su traste mientras se ilumina la tablatura. Toca un compás para repetirlo, toca otro para repetir los que hay entre ambos y elige un ajuste de «Speed up» para que el tempo suba al repetir. Para escribir un riff, pulsa «Write my own», elige una duración y pulsa las notas en el mástil: cada pulsación añade la siguiente nota. Pulsa una nota de la tablatura para cambiar su duración, su traste o cómo se toca, o para borrarla. «Open a file» admite Guitar Pro, MusicXML y tablatura de texto.",

  // templates/theory-calculator.html
  "Press the notes you're playing on a keyboard, guitar, bass or staff and see what they are: the chord, interval or scale, and the keys they belong to. Or pick a chord, scale, interval or Roman numeral and see where its notes lie on your instrument. Play it to hear it.":
    "Pulsa las notas que tocas en un teclado, una guitarra, un bajo o un pentagrama y mira qué son: el acorde, el intervalo o la escala, y las tonalidades a las que pertenecen. O elige un acorde, una escala, un intervalo o un número romano y mira dónde están sus notas en tu instrumento. Reprodúcelo para oírlo.",
  "Name it: press some keys or frets (press one again to take it off) and read what they make. A guitar takes one note per string. Leave the key on Any to see every key the chord belongs to, or pick one to see the chord's job there and the chords that go with it. Find it: choose a chord, scale, interval or Roman numeral to see and hear its notes on your instrument. Use Staff, or type the notes, for written music, where F♯ and G♭ are different notes.":
    "«Name it»: pulsa unas teclas o trastes (pulsa otra vez para quitar la nota) y lee qué forman. La guitarra admite una nota por cuerda. Deja la tonalidad en «Any» para ver todas las que contienen el acorde, o elige una para ver su función en ella y los acordes que lo acompañan. «Find it»: elige un acorde, una escala, un intervalo o un número romano para ver y oír sus notas en tu instrumento. Usa «Staff», o escribe las notas, para la música escrita, donde F♯ y G♭ son notas distintas.",

  // templates/trade-fours.html
  "Trade phrases with a virtual bandmate over a band. It plays, then it's your turn: echo its rhythm, echo its notes, or answer with your own. Each trade is scored.":
    "Intercambia frases con un compañero virtual sobre una banda. Él toca y luego te toca a ti: repite su ritmo, repite sus notas o responde con lo tuyo. Cada intercambio recibe una puntuación.",
  "Choose what you do at the top, then press Start. The bandmate plays a phrase, then you get the same number of bars. The card says whose turn it is and counts you in. Echo the rhythm: tap or clap back exactly what you heard. Echo the notes: play the melody back on your instrument; it starts on the note you choose, and any octave counts. Your own answer: play any rhythm that stays in time. Start with 1 bar and Easy, then make the phrases longer or harder. 4 bars is trading fours, 8 is trading eights. With the microphone, wear headphones so it hears only you.":
    "Elige arriba lo que haces y pulsa «Start». El compañero toca una frase y luego tienes el mismo número de compases. La tarjeta dice de quién es el turno y te da la entrada. «Echo the rhythm»: toca o da palmas exactamente como lo oíste. «Echo the notes»: toca la melodía con tu instrumento; empieza en la nota que elijas y vale cualquier octava. «Your own answer»: toca cualquier ritmo que vaya a tiempo. Empieza con 1 compás y «Easy», y luego haz las frases más largas o difíciles. 4 compases es trading fours, 8 es trading eights. Con el micrófono, usa auriculares para que solo te oiga a ti.",

  // templates/video-loop-practice.html
  "Play it, get the chords: record yourself or open a song and get a chord chart with the key and tempo. Or loop a passage of a YouTube, TikTok or Facebook video or your own recording, count clean reps, speed up each pass and mark the phrases.":
    "Tócalo y obtén los acordes: grábate o abre una canción y obtén un cifrado con la tonalidad y el tempo. O repite en bucle un pasaje de un video de YouTube, TikTok o Facebook o de tu propia grabación, cuenta las repeticiones limpias, acelera en cada pasada y marca las frases.",
  'Pick Online video or My recording at the top. My recording: press Record yourself and play, or open a song, solo or lesson from your device. When you stop recording the chords come by themselves; for a file press Find the chords. You get a chart, four bars a row, with the key and tempo; where it\'s unsure it says "C or Am?" and a tap picks the one you hear. Copy chart, or open it in Chord Play-Along. Drag across the waveform for a passage, add a marker at each phrase, and press Play to loop it slowed down; Speed up each pass gets a little faster every time. The − and + beside Loop move its start and end a little; on a computer, [ and ] set them where it is playing, the arrows skip 2 s, M adds a marker and 1 to 9 loop a phrase. Online video: paste a YouTube, TikTok or Facebook link and it loads above, or type a song and press Search YouTube. Set the passage with Mark start and Mark end and press Clean rep (or Space) each time you get it right. Each keeps its own settings.':
    "Elige «Online video» o «My recording» arriba. «My recording»: pulsa «Record yourself» y toca, o abre una canción, un solo o una clase desde tu dispositivo. Cuando dejas de grabar, los acordes aparecen solos; para un archivo, pulsa «Find the chords». Obtienes un cifrado, cuatro compases por fila, con la tonalidad y el tempo; donde no está seguro dice «C or Am?» y con un toque eliges el que oyes. «Copy chart», o ábrelo en Chord Play-Along. Arrastra sobre la forma de onda para marcar un pasaje, añade un marcador en cada frase y pulsa «Play» para repetirlo en bucle más lento; «Speed up each pass» lo acelera un poco en cada vuelta. Los botones − y + junto a «Loop» mueven un poco su inicio y su final; en un ordenador, [ y ] los fijan donde está sonando, las flechas saltan 2 s, M añade un marcador y de 1 a 9 repiten una frase. «Online video»: pega un enlace de YouTube, TikTok o Facebook y se carga arriba, o escribe una canción y pulsa «Search YouTube». Marca el pasaje con «Mark start» y «Mark end» y pulsa «Clean rep» (o la barra espaciadora) cada vez que te salga bien. Cada uno guarda sus propios ajustes.",

  // templates/vocal-warm-ups.html
  "For singers: sirens, five-note scales and lip trills played in your own comfortable range, moving up a half step at a time to the top and back down.":
    "Para cantantes: sirenas, escalas de cinco notas y trinos de labios en tu propio registro cómodo, subiendo de semitono en semitono hasta arriba y volviendo a bajar.",
  "Choose your voice, or press Find my range and sing an easy low note, then an easy high one. Pick an exercise and press Start: you hear the key and the pattern, then sing it back, or sing along with the piano. The key moves up a half step each time to the top of your range, then back down. The arrows beside the key take you lower or higher. Never push: if a key feels strained, go lower or stop.":
    "Elige tu voz, o pulsa «Find my range» y canta una nota grave cómoda y luego una aguda cómoda. Elige un ejercicio y pulsa «Start»: oyes la tonalidad y el patrón, y lo cantas después, o cantas junto con el piano. La tonalidad sube un semitono cada vez hasta lo alto de tu rango y luego vuelve a bajar. Las flechas junto a la tonalidad te llevan más grave o más agudo. Nunca fuerces: si una tonalidad te resulta tensa, baja o para.",
};

export default catalog;
