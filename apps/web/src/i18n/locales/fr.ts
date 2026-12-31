import type { Catalog } from "../translate";

/**
 * French: vous. Keys are the English text in the code (t, tn, msg); see docs/plans/i18n.md for the
 * glossary and style. Written by scripts/i18n.ts apply, grouped by the file that first uses each text.
 */
const catalog: Catalog = {
  // accuracy/AccuracyLink.tsx
  "How accurate is this?": "Quelle précision\u00a0?",

  // app/AboutPage.tsx
  "About Practice Lab": "À propos de Practice Lab",
  "Practice Lab Music turns lessons and ideas into custom music practice tools. Try a free ear trainer and learn how your data is handled.":
    "Practice Lab Music transforme vos cours et vos idées en outils d'entraînement musical sur mesure. Essayez gratuitement un entraîneur d'oreille et découvrez comment vos données sont traitées.",
  "About {site}": "À propos de {site}",
  "Practice Lab Music is a set of free music practice tools: metronomes, ear trainers, tuners and rhythm drills, with no account needed.":
    "Practice Lab Music est un ensemble d'outils gratuits pour travailler la musique\u00a0: métronomes, entraîneurs d'oreille, accordeurs et exercices de rythme, sans compte.",
  "Practice Lab Music is a set of free music practice tools that run in your browser: metronomes, ear trainers, tuners and rhythm drills, with no account needed.":
    "Practice Lab Music est un ensemble d'outils gratuits pour travailler la musique, directement dans votre navigateur\u00a0: métronomes, entraîneurs d'oreille, accordeurs et exercices de rythme, sans compte.",
  "Keep the ones you like, put them in a routine, and plan it on your calendar.":
    "Gardez ceux qui vous plaisent, regroupez-les dans une routine et planifiez-la dans votre calendrier.",
  "When you need something more specific, describe it and AI builds a practice tool made for you.":
    "Quand vous avez besoin de quelque chose de plus précis, décrivez-le et l'IA crée un outil d'entraînement fait pour vous.",
  "Try a two-minute drill": "Essayez un exercice de deux minutes",
  "Browse {count} free tools": "Parcourir {count} outils gratuits",
  "Build your own tool": "Créez votre propre outil",
  "Start practicing": "Commencez à vous exercer",
  "Each tool opens straight away, free and without signing in. Your progress is saved on this device.":
    "Chaque outil s'ouvre immédiatement, gratuitement et sans connexion. Votre progression est enregistrée sur cet appareil.",
  "Each tool opens straight away, free and without signing in. Your progress is saved in this browser.":
    "Chaque outil s'ouvre immédiatement, gratuitement et sans connexion. Votre progression est enregistrée dans ce navigateur.",
  "Wondering how far to trust the tuner and the timing tools? See {accuracy}, with the measured figures and what they leave out.":
    "Vous vous demandez quelle confiance accorder à l'accordeur et aux outils de rythme\u00a0? Consultez {accuracy}, avec les mesures et leurs limites.",
  "how accurate Practice Lab is": "la précision de Practice Lab",
  "Try one right here": "Essayez-en un ici même",
  "This is a real Practice Lab tool, running on this page: the Ear Trainer, on intervals. Press Start, listen, and pick the interval. No account needed.":
    "Voici un véritable outil Practice Lab, qui tourne sur cette page\u00a0: l'entraîneur d'oreille, sur les intervalles. Appuyez sur «\u00a0Start\u00a0», écoutez et choisissez l'intervalle. Aucun compte requis.",
  "Every tool works like this. Keep the ones you like, put them in a routine with a few minutes each, and plan the routine on your calendar. [How it all fits together](/guides) · [Open it full size](/practice/interval-ear-training)":
    "Tous les outils fonctionnent ainsi. Gardez ceux qui vous plaisent, regroupez-les dans une routine avec quelques minutes chacun et planifiez la routine dans votre calendrier. [Comment tout s'articule](/guides) · [L'ouvrir en grand](/practice/interval-ear-training)",
  "What you can do": "Ce que vous pouvez faire",
  "**Practice with ready-made tools** from the [templates](/templates).":
    "**Exercez-vous avec des outils prêts à l'emploi** parmi les [modèles](/templates).",
  "**Find tools other musicians made** in the [community library](/community).":
    "**Trouvez des outils créés par d'autres musiciens** dans la [bibliothèque de la communauté](/community).",
  "**Make your own** on practicelabmusic.com: sign in with the same account and it shows up in your library here.":
    "**Créez les vôtres** sur practicelabmusic.com\u00a0: connectez-vous avec le même compte et ils apparaîtront ici dans votre bibliothèque.",
  "New here? The [guides](/guides) walk through [practicing with routines](/guides/practice-routines) and [saving and sharing](/guides/save-and-share).":
    "Nouveau\u00a0? Les [guides](/guides) expliquent comment [s'exercer avec des routines](/guides/practice-routines) et comment [enregistrer et partager](/guides/save-and-share).",
  "**Build a tool** from a sentence, or start from one of the [ready-made templates](/templates).":
    "**Créez un outil** à partir d'une phrase, ou partez de l'un des [modèles prêts à l'emploi](/templates).",
  "**Turn a lesson into a plan.** [Paste your notes or a transcript](/lessons/new) to get clean notes and drills.":
    "**Transformez un cours en plan.** [Collez vos notes ou une transcription](/lessons/new) pour obtenir des notes claires et des exercices.",
  "**Practice on a schedule** with routines and the [practice calendar](/calendar).":
    "**Exercez-vous selon un planning** avec les routines et le [calendrier d'entraînement](/calendar).",
  "**Share and find tools** in the [community library](/community).":
    "**Partagez et trouvez des outils** dans la [bibliothèque de la communauté](/community).",
  "New here? The [guides](/guides) walk through [building a tool](/guides/build-a-tool), [practicing with routines](/guides/practice-routines), [turning a lesson into a routine](/guides/lessons-to-routines) and [saving and sharing](/guides/save-and-share). Developers: see the [developer guide](/guides/developers).":
    "Nouveau\u00a0? Les [guides](/guides) expliquent comment [créer un outil](/guides/build-a-tool), [s'exercer avec des routines](/guides/practice-routines), [transformer un cours en routine](/guides/lessons-to-routines) et [enregistrer et partager](/guides/save-and-share). Développeurs\u00a0: consultez le [guide du développeur](/guides/developers).",
  "See pricing": "Voir les tarifs",
  "Browse the free practice tools":
    "Parcourir les outils d'entraînement gratuits",
  "Your data": "Vos données",
  "If you use your own OpenRouter key, it is encrypted in your browser.":
    "Si vous utilisez votre propre clé OpenRouter, elle est chiffrée dans votre navigateur.",
  "Every tool runs in a locked-down sandbox on a separate site. It can't read your key, your account or your other tools. If a tool uses the microphone, it gets pitch and timing from the app, never the raw audio.":
    "Chaque outil fonctionne dans un bac à sable verrouillé, sur un site distinct. Il ne peut lire ni votre clé, ni votre compte, ni vos autres outils. Si un outil utilise le micro, il reçoit de l'app la hauteur et le timing, jamais l'audio brut.",
  "You can export or delete everything from [Settings](/settings). [Where your data goes](/guides/your-data) explains each place it's kept, and the [privacy policy](/privacy) has the details.":
    "Vous pouvez tout exporter ou tout supprimer depuis les [Réglages](/settings). [Où vont vos données](/guides/your-data) explique chaque endroit où elles sont conservées, et la [politique de confidentialité](/privacy) donne les détails.",
  "Sound credits": "Crédits des sons",
  "All are recorded samples, trimmed and re-encoded to load quickly.":
    "Ce sont tous des échantillons enregistrés, raccourcis et réencodés pour se charger vite.",
  "Score credits": "Crédits des partitions",
  "The scores and tabs in the library (Library… beside a tool's music, and in tools that open scores) are public domain or free to share with credit:":
    "Les partitions et tablatures de la bibliothèque (Bibliothèque… à côté de la musique d'un outil, et dans les outils qui ouvrent des partitions) sont dans le domaine public ou libres de partage avec mention de la source\u00a0:",
  "Every file, with its source and licence: [the full list]({url}).":
    "Chaque fichier, avec sa source et sa licence\u00a0: [la liste complète]({url}).",
  "Get in touch": "Nous contacter",
  "Questions, ideas, bugs, or a tool you wish existed: it goes straight to the person who builds Practice Lab.":
    "Questions, idées, bugs ou un outil que vous aimeriez voir exister\u00a0: tout arrive directement à la personne qui crée Practice Lab.",
  "This form is also the private place to report a security problem. It is emailed and is not posted on GitHub. Don't include a live key or password.":
    "Ce formulaire est aussi l'endroit privé pour signaler un problème de sécurité. Il est envoyé par e-mail et n'est pas publié sur GitHub. N'y mettez ni clé active ni mot de passe.",
  "Thanks! Your message was sent. You can send another below.":
    "Merci\u00a0! Votre message a été envoyé. Vous pouvez en envoyer un autre ci-dessous.",

  // app/Account.tsx
  "Sign in": "Se connecter",
  "Saved on this device": "Enregistré sur cet appareil",
  "Account: {name}": "Compte\u00a0: {name}",
  "Your tools are saved to your account.":
    "Vos outils sont enregistrés dans votre compte.",
  Settings: "Réglages",
  "Send feedback": "Envoyer un commentaire",
  Admin: "Administration",
  "Sign out": "Se déconnecter",

  // app/AiOptions.tsx
  "Your key": "Votre clé",
  Free: "Gratuit",
  Credits: "Crédits",
  "{count} builds left, once. It does not reset.":
    "Il reste {count} créations, une seule fois. Pas de renouvellement.",
  "Once per account. It does not reset.":
    "Une fois par compte. Pas de renouvellement.",
  "{count} requests left, once. It does not reset.":
    "Il reste {count} requêtes, une seule fois. Pas de renouvellement.",
  "Practice Lab's model": "le modèle de Practice Lab",
  Effort: "Effort",
  "AI options": "Options d'IA",
  Options: "Options",
  "How this request runs": "Comment cette requête s'exécute",
  "Who pays": "Qui paie",
  "Your OpenRouter key": "Votre clé OpenRouter",
  "Saved on this device.": "Enregistrée sur cet appareil.",
  "This computer's key.": "La clé de cet ordinateur.",
  "Not added yet.": "Pas encore ajoutée.",
  "Free allowance": "Quota gratuit",
  "Then your credits are used.": "Ensuite, vos crédits sont utilisés.",
  "Paid credits": "Crédits payants",
  "Enough for a request.": "Suffisant pour une requête.",
  "Not enough for a request.": "Insuffisant pour une requête.",
  "Plan & billing": "Forfait et facturation",
  "Server key": "Clé du serveur",
  "Add API key": "Ajouter une clé d'API",
  "Free builds use {model}. The allowance is once per account. Model and effort apply when you use your key or credits.":
    "Les créations gratuites utilisent {model}. Le quota est valable une fois par compte. Le modèle et l'effort s'appliquent quand vous utilisez votre clé ou vos crédits.",
  "Free AI uses Auto: it picks the model for each request, or uses {model} if it can't. The allowance is once per account. Model and effort apply when you use your key or credits.":
    "L'IA gratuite utilise Auto\u00a0: il choisit le modèle pour chaque requête, ou utilise {model} s'il ne peut pas. Le quota est valable une fois par compte. Le modèle et l'effort s'appliquent quand vous utilisez votre clé ou vos crédits.",
  Plan: "Plan",
  "Skipped. You can turn it back on under More.":
    "Ignoré. Vous pouvez le réactiver sous Plus.",
  "A short plan before each new tool. Auto uses Claude Sonnet 5.5.":
    "Un court plan avant chaque nouvel outil. Auto utilise Claude Sonnet 5.5.",
  "The plan has 8 seconds. A slower model, such as Opus or Fable, may miss that, and then your tool is built without a plan.":
    "Le plan dispose de 8 secondes. Un modèle plus lent, comme Opus ou Fable, peut dépasser ce délai ; votre outil est alors créé sans plan.",
  Build: "Créer",
  "Planner model": "Modèle du planificateur",
  Model: "Modèle",
  "Auto uses Claude Sonnet 5.5, or Claude Opus 5.5 for harder requests.":
    "Auto utilise Claude Sonnet 5.5, ou Claude Opus 5.5 pour les demandes plus difficiles.",
  "Plan step": "Étape du plan",
  "Plan first": "Un plan d'abord",
  "Skip the plan": "Ignorer le plan",
  "Skipping it is quicker and costs a little less, but the tool may miss what you meant.":
    "L'ignorer est plus rapide et coûte un peu moins, mais l'outil peut passer à côté de ce que vous vouliez.",
  "Example tools": "Outils d'exemple",
  "Auto, up to 3": "Auto, jusqu'à 3",
  None: "Aucune",
  "Finished tools the AI learns from when it writes a new one. Fewer cost less; more give it more to go by.":
    "Des outils terminés dont l'IA s'inspire pour en écrire un nouveau. Moins il y en a, moins cela coûte ; plus il y en a, mieux elle est guidée.",
  Instructions: "Instructions",
  Standard: "Standard",
  Shorter: "Plus courtes",
  "What the AI reads about building tools. Shorter costs a little less, but the tool may need more fixing or fit a phone less well.":
    "Ce que l'IA lit sur la création d'outils. Plus courtes, elles coûtent un peu moins, mais l'outil peut demander plus de corrections ou être moins adapté au téléphone.",
  "Back to the defaults": "Revenir aux réglages par défaut",
  "This version was made with: {choices}":
    "Cette version a été faite avec : {choices}",
  "Auto asks Claude Opus 5.5 (low effort) which model suits each request, weighing quality, speed and cost. That short check is paid like the request.":
    "Auto demande à Claude Opus 5.5 (effort faible) quel modèle convient à chaque requête, en pesant qualité, vitesse et coût. Cette courte vérification est payée comme la requête.",
  "Credits can use the recommended models.":
    "Les crédits permettent d'utiliser les modèles recommandés.",
  "{choice} (default)": "{choice} (par défaut)",
  More: "Plus",
  Skipped: "Ignoré",

  // app/AiProgress.tsx
  "Working…": "En cours…",
  "Choose a model": "Choisir un modèle",

  // app/AnnouncementBanner.tsx
  "Dismiss announcement": "Masquer l'annonce",

  // app/App.tsx
  "On the website | Practice Lab": "Sur le site web | Practice Lab",
  "On the website": "Sur le site web",
  "Building and editing tools isn't part of the app. Your tools and the templates are all here to practise with. [Back to the library](/).":
    "La création et la modification d'outils ne font pas partie de l'app. Vos outils et les modèles sont tous là pour vous exercer. [Retour à la bibliothèque](/).",
  "Live lessons are on the website, practicelabmusic.com. [Back to the library](/).":
    "Les cours en direct sont sur le site web, practicelabmusic.com. [Retour à la bibliothèque](/).",
  About: "À propos",
  Guides: "Guides",
  Templates: "Modèles",
  Pricing: "Tarifs",
  "Terms of use": "Conditions d'utilisation",
  "Privacy policy": "Politique de confidentialité",
  "Not found | Practice Lab": "Page introuvable | Practice Lab",
  "Skip to content": "Aller au contenu",
  "Skip to the tool": "Aller à l'outil",

  // app/BannerText.tsx
  Less: "Moins",

  // app/BuildingElsewhereNotice.tsx
  "Your tool is still being built. A note will show here when it's ready, and it will be in [Your tools](/tools).":
    "Votre outil est encore en cours de création. Un message s'affichera ici quand il sera prêt, et vous le trouverez dans [Vos outils](/tools).",

  // app/BuyCredits.tsx
  "Buy credits": "Acheter des crédits",
  "Checkout didn't open (the server answered {status}).":
    "Le paiement ne s'est pas ouvert (le serveur a répondu {status}).",
  "Opening checkout…": "Ouverture du paiement…",
  "{label}: {credits} for {price}": "{label}\u00a0: {credits} pour {price}",
  "Buy {credits} credits, {price}": "Acheter {credits} crédits, {price}",
  "About {count} more builds. [Other packs](/settings#billing)":
    "Environ {count} créations de plus. [Autres packs](/settings#billing)",

  // app/ConfirmDialog.tsx
  "Type {word} to confirm": "Tapez {word} pour confirmer",
  Cancel: "Annuler",

  // app/ContactForm.tsx
  "Speak your message": "Dictez votre message",
  Message: "Message",
  Send: "Envoyer",
  "The contact form isn't set up on this copy of Practice Lab.":
    "Le formulaire de contact n'est pas configuré sur cette copie de Practice Lab.",
  "Also filed as public GitHub issue #{number}.":
    "Également publié comme ticket GitHub public n°\u00a0{number}.",
  "The public issue wasn't filed: {error} Your message was still delivered.":
    "Le ticket public n'a pas été publié\u00a0: {error} Votre message a bien été transmis.",
  "Filed as public GitHub issue #{number}. The email didn't send: {error}":
    "Publié comme ticket GitHub public n°\u00a0{number}. L'e-mail n'a pas été envoyé\u00a0: {error}",
  "Sending…": "Envoi…",
  "Send the pictures again": "Renvoyer les images",
  "Your message was sent, but not the pictures.":
    "Votre message a été envoyé, mais pas les images.",
  "The pictures were sent.": "Les images ont été envoyées.",
  "Picture {number}": "Image {number}",
  "Reading picture…": "Lecture de l'image…",
  "Add up to 3 pictures, such as screenshots: press the camera, or paste or drop them here.":
    "Ajoutez jusqu'à 3 images, par exemple des captures d'écran\u00a0: appuyez sur l'appareil photo, ou collez-les ou déposez-les ici.",
  "Your email": "Votre e-mail",
  "(optional, if you'd like a reply)":
    "(facultatif, si vous souhaitez une réponse)",
  "Couldn't send: {error}": "Envoi impossible\u00a0: {error}",
  "This looks like a key or token. It will be emailed privately and will not be posted on GitHub. Take it out if you didn't mean to include it.":
    "Cela ressemble à une clé ou à un jeton. Il sera envoyé par e-mail en privé et ne sera pas publié sur GitHub. Retirez-le si vous ne vouliez pas l'inclure.",
  "Sent with Formspree. Your message and email (if you give one) are only used to read and answer it.":
    "Envoyé avec Formspree. Votre message et votre e-mail (si vous l'indiquez) servent uniquement à le lire et à y répondre.",
  "The same message, without your email, is also posted as an issue on Practice Lab's public GitHub page. The email and the issue are sent separately, so one can succeed if the other doesn't. Leave out anything private, including keys.":
    "Le même message, sans votre e-mail, est aussi publié comme ticket sur la page GitHub publique de Practice Lab. L'e-mail et le ticket sont envoyés séparément\u00a0: l'un peut réussir même si l'autre échoue. N'incluez rien de privé, ni clés.",
  "Pictures are never posted. They are emailed privately to the person who builds Practice Lab, and only they see them.":
    "Les images ne sont jamais publiées. Elles sont envoyées par e-mail en privé à la personne qui crée Practice Lab, et personne d'autre ne les voit.",

  // app/CopyButton.tsx
  Copied: "Copié",
  "Couldn't copy": "Copie impossible",
  Copy: "Copier",

  // app/Credits.messages.ts
  "What you have, what's left, and what you can buy. Questions about a payment? [Contact us](/feedback).":
    "Ce que vous avez, ce qu'il vous reste et ce que vous pouvez acheter. Une question sur un paiement\u00a0? [Contactez-nous](/feedback).",
  "Your plan and credits belong to your account.":
    "Votre forfait et vos crédits sont liés à votre compte.",
  "Sign in with Google": "Se connecter avec Google",
  "Thanks for your purchase. Your credits appear below as soon as Stripe confirms the payment, usually within a few seconds. Reload if they don't.":
    "Merci pour votre achat. Vos crédits apparaissent ci-dessous dès que Stripe confirme le paiement, en général en quelques secondes. Rechargez s'ils n'apparaissent pas.",
  "Checkout was cancelled. You weren't charged.":
    "Le paiement a été annulé. Vous n'avez pas été débité.",
  "Your plan": "Votre forfait",
  "You've added your own OpenRouter key, so AI requests use it and OpenRouter bills you directly. Your free allowance and credits aren't used.":
    "Vous avez ajouté votre propre clé OpenRouter\u00a0: les requêtes d'IA l'utilisent et OpenRouter vous facture directement. Votre quota gratuit et vos crédits ne sont pas utilisés.",
  "Tool builds": "Créations d'outils",
  "Lesson notes and planner requests":
    "Requêtes de notes de cours et du planificateur",
  "Includes free tool builds and AI requests to get you started.":
    "Comprend des créations d'outils et des requêtes d'IA gratuites pour bien démarrer.",
  "What the free plan includes": "Ce que comprend le forfait gratuit",
  "{left} of {total} left": "Il en reste {left} sur {total}",
  "About {builds} tool builds on Claude Opus 5.5 at medium effort. Credits never expire.":
    "Environ {builds} créations d'outils avec Claude Opus 5.5 en effort moyen. Les crédits n'expirent jamais.",
  "About 1 tool build on Claude Opus 5.5 at medium effort. Credits never expire.":
    "Environ 1 création d'outil avec Claude Opus 5.5 en effort moyen. Les crédits n'expirent jamais.",
  "Too few to start a request: {needed} are set aside while one runs. They pay for page help, and never expire.":
    "Trop peu pour lancer une requête\u00a0: {needed} sont mis de côté pendant qu'elle s'exécute. Ils servent à l'aide sur la page et n'expirent jamais.",
  "Credits pay for AI once your free allowance is used. They never expire.":
    "Les crédits paient l'IA une fois votre quota gratuit utilisé. Ils n'expirent jamais.",
  "You're out of credits.": "Vous n'avez plus de crédits.",
  Buy: "Acheter",
  "{credits} credits": "{credits} crédits",
  "About {builds} tool builds": "Environ {builds} créations d'outils",
  "Credit packs": "Packs de crédits",
  "Buying credits isn't open yet.":
    "L'achat de crédits n'est pas encore ouvert.",
  "Includes applicable tax": "Taxes comprises",
  "Plus applicable tax": "Taxes en sus",
  "Review your total in Stripe before paying. Stripe handles your card details.":
    "Vérifiez le total dans Stripe avant de payer. Stripe gère les données de votre carte.",
  "The server answered {status}": "Le serveur a répondu {status}",
  "How credits are used": "Comment les crédits sont utilisés",
  "**Your own OpenRouter key comes first.** With one added, AI uses it and OpenRouter bills you; credits aren't touched.":
    "**Votre propre clé OpenRouter passe en premier.** Si vous en avez ajouté une, l'IA l'utilise et OpenRouter vous facture\u00a0; les crédits ne sont pas touchés.",
  "**Then your plan's free allowance.**":
    "**Ensuite, le quota gratuit de votre forfait.**",
  "**Then credits**, for building and changing tools and drawing their pictures, lesson notes and the planner, page help (also with your own key), and the live-lesson relay when a direct call can't connect. Each request uses credits according to the model and how much work it does, and a request that fails uses none. If your credits run out part-way through a build, you pay for the part that was done, and can add credits to carry on.":
    "**Ensuite les crédits**, pour créer et modifier des outils et dessiner leurs images, les notes de cours et le planificateur, l'aide sur la page (même avec votre propre clé), et le relais des cours en direct quand un appel direct ne passe pas. Chaque requête consomme des crédits selon le modèle et la quantité de travail, et une requête qui échoue n'en consomme aucun. Si vos crédits s'épuisent en cours de création, vous payez la partie déjà faite et pouvez ajouter des crédits pour continuer.",
  Activity: "Activité",
  Date: "Date",
  What: "Objet",
  "Nothing yet. Purchases and the credits each request uses appear here.":
    "Rien pour l'instant. Les achats et les crédits consommés par chaque requête apparaissent ici.",
  "Loading…": "Chargement…",
  "Credit pack": "Pack de crédits",
  "AI request": "Requête d'IA",
  "Live-lesson relay, 1 hour": "Relais de cours en direct, 1\u00a0heure",
  "Page help question": "Question d'aide sur la page",
  "Refund didn't go through; credits restored":
    "Le remboursement n'a pas abouti\u00a0; crédits restaurés",
  "Refunded to your card": "Remboursé sur votre carte",
  "Added by Practice Lab": "Ajoutés par Practice Lab",
  Adjustment: "Ajustement",
  "Refunds and cancellations": "Remboursements et annulations",
  "**Credits:** refund the credits you haven't used whenever you like. It happens straight away, with nothing to approve: the money (including the sales tax you paid on it) goes back to the card you paid with, and banks usually show it within 5–10 business days. Credits you've used, and credits Practice Lab added for you, aren't refundable.":
    "**Crédits\u00a0:** faites rembourser vos crédits non utilisés quand vous voulez. C'est immédiat, sans validation\u00a0: l'argent (taxes payées comprises) revient sur la carte utilisée, et les banques l'affichent en général sous 5 à 10 jours ouvrés. Les crédits utilisés et ceux ajoutés par Practice Lab ne sont pas remboursables.",
  "**Deleting your account** refunds your unused credits automatically.":
    "**Supprimer votre compte** rembourse automatiquement vos crédits inutilisés.",
  "{credits} unused credits": "{credits} crédits inutilisés",
  "About {money}, based on what you originally paid":
    "Environ {money}, selon ce que vous avez payé à l'origine",
  "Refund unused credits": "Rembourser les crédits inutilisés",
  "Refunding…": "Remboursement…",
  "Refunded {money} to your card. Banks usually show it within 5–10 business days. ":
    "{money} remboursés sur votre carte. Les banques l'affichent en général sous 5 à 10 jours ouvrés. ",
  "We couldn't refund {credits} credits automatically, so we'll refund them to your card by hand within 10 days.":
    "Nous n'avons pas pu rembourser {credits} crédits automatiquement\u00a0; nous les rembourserons manuellement sur votre carte sous 10 jours.",
  "Couldn't refund your credits. Try again, or use the contact form on the About page.":
    "Impossible de rembourser vos crédits. Réessayez, ou utilisez le formulaire de contact de la page À propos.",
  "Refund {credits} unused credits?":
    "Rembourser {credits} crédits inutilisés\u00a0?",
  "Your {credits} unused credits are removed from your balance, and about {money} goes back to the card you paid with. The refund is based on your original charge, including any sales tax you paid.":
    "Vos {credits} crédits inutilisés sont retirés de votre solde, et environ {money} reviennent sur la carte utilisée. Le remboursement se base sur le montant initial, taxes payées comprises.",
  "Credits you've already used, and credits Practice Lab added for you, can't be refunded. You can buy credits again any time.":
    "Les crédits déjà utilisés et ceux ajoutés par Practice Lab ne sont pas remboursables. Vous pouvez racheter des crédits à tout moment.",
  "Refund now": "Rembourser maintenant",

  // app/Credits.tsx
  "The credits you bought and haven't used are removed from your balance, and what you paid for them goes back to the card you paid with, including any sales tax.":
    "Les crédits que vous avez achetés et pas utilisés sont retirés de votre solde, et ce que vous avez payé revient sur la carte utilisée, taxes comprises.",
  "Your credits didn't load.": "Vos crédits n'ont pas pu être chargés.",
  "You don't have any unused purchased credits to refund.":
    "Vous n'avez aucun crédit acheté inutilisé à rembourser.",
  "Only the credits you bought are refunded.":
    "Seuls les crédits que vous avez achetés sont remboursés.",

  // app/FeedbackPage.tsx
  "Feedback | Practice Lab": "Commentaires | Practice Lab",
  "Send feedback about Practice Lab.":
    "Envoyez vos commentaires sur Practice Lab.",
  "Report the AI limit": "Signaler la limite d'IA",
  "Paid AI stopped with a spending limit.\nWhat I was doing: ":
    "L'IA payante s'est arrêtée à cause d'une limite de dépenses.\nCe que je faisais\u00a0: ",
  "Send report": "Envoyer le signalement",
  "Practice Lab is still in testing, so its AI spending has set limits. Tell us what you were doing when it stopped. Once we've read it, we'll add **$5 of credits (500)** to your account, usually within a day or two.":
    "Practice Lab est encore en test, ses dépenses d'IA ont donc des limites fixes. Dites-nous ce que vous faisiez quand elle s'est arrêtée. Une fois votre message lu, nous ajouterons **5\u00a0$ de crédits (500)** à votre compte, en général sous un ou deux jours.",
  "Thanks for the report! We'll add your $5 of credits once we've read it.":
    "Merci pour votre signalement\u00a0! Nous ajouterons vos 5\u00a0$ de crédits une fois qu'il sera lu.",
  "Back to practicing": "Retour à l'entraînement",
  "Share your feedback": "Donnez votre avis",
  "Tell us what's confusing, broken, slow or missing, and what you'd change. Specifics help most: which page, what you tried, what you expected.":
    "Dites-nous ce qui est confus, cassé, lent ou manquant, et ce que vous changeriez. Les détails aident le plus\u00a0: quelle page, ce que vous avez essayé, ce que vous attendiez.",
  "If we use your feedback, we'll add **500 free credits** to your account for paid AI.":
    "Si nous utilisons vos retours, nous ajouterons **500 crédits gratuits** à votre compte pour l'IA payante.",
  "Thanks! We read every message. If we use yours, the credits will show up in your account. Got more? Write it below.":
    "Merci\u00a0! Nous lisons chaque message. Si nous utilisons le vôtre, les crédits apparaîtront sur votre compte. Autre chose\u00a0? Écrivez-le ci-dessous.",
  "Ideas, bugs, a tool you wish existed: it all goes straight to the person who builds Practice Lab.":
    "Idées, bugs, un outil que vous aimeriez voir exister\u00a0: tout arrive directement à la personne qui crée Practice Lab.",
  "Reporting a security problem? Use the [About page form](/about#contact) instead. That message is emailed privately and is not posted on GitHub.":
    "Vous signalez un problème de sécurité\u00a0? Utilisez plutôt le [formulaire de la page À propos](/about#contact). Ce message est envoyé par e-mail en privé et n'est pas publié sur GitHub.",
  "Thanks! Your message was sent. Got another? Write it below.":
    "Merci\u00a0! Votre message a été envoyé. Un autre\u00a0? Écrivez-le ci-dessous.",

  // app/GetAppBanner.tsx
  "Practice Lab for {device}": "Practice Lab pour {device}",
  "Get the app": "Obtenir l'app",
  "Close the app banner": "Fermer la bannière de l'application",

  // app/InstrumentSounds.tsx
  "Couldn't play that sound.": "Impossible de jouer ce son.",

  // app/KeySettings.tsx
  "Checking with OpenRouter…": "Vérification auprès d'OpenRouter…",
  "That doesn't look like an OpenRouter key. OpenRouter keys start with sk-or-v1-.":
    "Cela ne ressemble pas à une clé OpenRouter. Les clés OpenRouter commencent par sk-or-v1-.",
  "Couldn't save the key.": "Impossible d'enregistrer la clé.",
  "Saved. AI requests still use your paid credits. To use your key, choose it in Options.":
    "Enregistrée. Les demandes d'IA utilisent toujours vos crédits payants. Pour utiliser votre clé, choisissez-la dans Options.",
  "Saved. Your free AI is used first, then your key. To use only your key, choose it in Options.":
    "Enregistrée. Votre IA gratuite est utilisée d'abord, puis votre clé. Pour n'utiliser que votre clé, choisissez-la dans Options.",
  "Saved. Tools are now generated with your key.":
    "Enregistrée. Les outils sont maintenant générés avec votre clé.",
  "Key removed from this browser.": "Clé supprimée de ce navigateur.",
  "Couldn't remove the key.": "Impossible de supprimer la clé.",
  "Using your key": "Votre clé est utilisée",
  Test: "Tester",
  Remove: "Retirer",
  "This server has its own key, so you can generate without one. Add yours to use your own OpenRouter account.":
    "Ce serveur a sa propre clé, vous pouvez donc générer sans en avoir une. Ajoutez la vôtre pour utiliser votre propre compte OpenRouter.",
  "Add a key to generate tools. You pay OpenRouter directly for what you use.":
    "Ajoutez une clé pour générer des outils. Vous payez directement OpenRouter pour ce que vous utilisez.",
  "How to get a key": "Comment obtenir une clé",
  "Practice Lab uses OpenRouter, a service that gives one account access to many AI models. You pay OpenRouter for what you use, and you decide the limit.":
    "Practice Lab utilise OpenRouter, un service qui donne accès à de nombreux modèles d'IA avec un seul compte. Vous payez OpenRouter pour ce que vous utilisez, et vous fixez la limite.",
  "**Create an account** at [openrouter.ai](https://openrouter.ai) with *Sign up*.":
    "**Créez un compte** sur [openrouter.ai](https://openrouter.ai) avec *Sign up*.",
  "**Add credits** on the [Credits page](https://openrouter.ai/settings/credits). A few dollars is plenty to start. OpenRouter adds a small fee to each purchase.":
    "**Ajoutez des crédits** sur la [page Credits](https://openrouter.ai/settings/credits). Quelques dollars suffisent pour commencer. OpenRouter ajoute de petits frais à chaque achat.",
  '**Create a key** on the [Keys page](https://openrouter.ai/keys). Name it "Practice Lab" and set a **credit limit** (for example $5), so the key can never spend more than that.':
    "**Créez une clé** sur la [page Keys](https://openrouter.ai/keys). Nommez-la « Practice Lab » et fixez une **limite de crédit** (par exemple 5\u00a0$), pour que la clé ne puisse jamais dépenser plus.",
  "**Copy the key** (it starts with `sk-or-v1-`), paste it below and press *Save*. Practice Lab checks it with OpenRouter before saving.":
    "**Copiez la clé** (elle commence par `sk-or-v1-`), collez-la ci-dessous et appuyez sur *Enregistrer*. Practice Lab la vérifie auprès d'OpenRouter avant de l'enregistrer.",
  "Each build shows what it cost under the prompt box. Auto, the default, picks a model for each request; cheaper models in the model picker cost less per build.":
    "Chaque création indique son coût sous la zone de saisie. Auto, le choix par défaut, sélectionne un modèle pour chaque requête\u00a0; les modèles moins chers du sélecteur coûtent moins par création.",
  "Replace with a new key": "Remplacer par une nouvelle clé",
  Save: "Enregistrer",
  "If a key leaks, delete it on the [Keys page](https://openrouter.ai/keys) and make a new one.":
    "Si une clé fuite, supprimez-la sur la [page Keys](https://openrouter.ai/keys) et créez-en une nouvelle.",
  "The key is encrypted in this browser with a key that can't be exported, and is only ever sent to openrouter.ai.":
    "La clé est chiffrée dans ce navigateur avec une clé non exportable, et n'est envoyée qu'à openrouter.ai.",
  "Tools can't read it: they run on a separate, sandboxed origin.":
    "Les outils ne peuvent pas la lire\u00a0: ils tournent sur une origine distincte et isolée.",
  "Anyone using this browser profile can still use it. Remove it on shared computers.":
    "Toute personne utilisant ce profil de navigateur peut quand même s'en servir. Retirez-la sur les ordinateurs partagés.",
  "OpenRouter API key": "Clé d'API OpenRouter",
  Close: "Fermer",

  // app/MissingItem.tsx
  "Still on this device": "Toujours sur cet appareil",
  "You saved this before you signed in, so it isn't in your account yet. Nothing is lost: press Move to my account.":
    "Vous l'avez enregistré avant de vous connecter, il n'est donc pas encore dans votre compte. Rien n'est perdu : appuyez sur Transférer vers mon compte.",

  // app/NativeVersionGate.tsx
  "the App Store": "l'App Store",
  "Google Play": "Google Play",
  "Update Practice Lab": "Mettez à jour Practice Lab",
  "This version of Practice Lab Music is too old to keep working. Update it to the newest version to carry on practicing. Your tools, routines and progress are kept.":
    "Cette version de Practice Lab Music est trop ancienne pour continuer à fonctionner. Passez à la dernière version pour continuer à vous exercer. Vos outils, routines et progrès sont conservés.",
  "Open {store}": "Ouvrir {store}",
  "Open {store} on this phone, find Practice Lab Music and tap Update.":
    "Ouvrez {store} sur ce téléphone, cherchez Practice Lab Music et touchez Mettre à jour.",
  "Practice Lab Music {version} is out. Update it from {store} when you can.":
    "Practice Lab Music {version} est disponible. Mettez-le à jour depuis {store} quand vous pourrez.",
  Update: "Mettre à jour",
  Dismiss: "Ignorer",

  // app/PageBack.tsx
  Back: "Retour",
  "Back to the previous page": "Retour à la page précédente",

  // app/PageErrorBoundary.tsx
  "Something went wrong": "Un problème est survenu",
  "This page couldn't be shown. {reload} or go [back to the library](/).":
    "Impossible d'afficher cette page. {reload} ou [retournez à la bibliothèque](/).",
  Reload: "Recharger",
  "Practice Lab was just updated": "Practice Lab vient d'être mis à jour",
  "Loading the new version…": "Chargement de la nouvelle version…",
  "This page needs the new version. {reload} to get it; anything you were building carries on.":
    "Cette page a besoin de la nouvelle version. {reload} pour l'obtenir\u00a0; ce que vous étiez en train de créer continue.",

  // app/PagePlaceholder.tsx
  "Loading page…": "Chargement de la page…",

  // app/PageShare.tsx
  "Link copied": "Lien copié",
  "Couldn’t copy automatically": "Copie automatique impossible",
  "Share on {site}": "Partager sur {site}",
  "Text message": "SMS",
  Email: "E-mail",
  Share: "Partager",
  "Share this page": "Partager cette page",
  "Copy link": "Copier le lien",
  "More sharing options": "Plus d'options de partage",
  "Page link": "Lien de la page",

  // app/PageTip.tsx
  "Tip for this page": "Astuce pour cette page",
  "Ask about this page": "Poser une question sur cette page",
  "About this page: {title}": "À propos de cette page\u00a0: {title}",
  "Works well with": "Fonctionne bien avec",
  "Ask about this page…": "Une question sur cette page…",
  "Speak your question": "Posez votre question à voix haute",
  Ask: "Demander",
  "How everything fits together →": "Comment tout s'articule →",
  "Hide on this page": "Masquer sur cette page",
  "Turn tips off in [Settings](/settings#appearance).":
    "Désactivez les astuces dans les [Réglages](/settings#appearance).",

  // app/PaidLimitNotice.tsx
  "Couldn't refund right now. Try again from Settings › Plan & billing, or report it below.":
    "Remboursement impossible pour le moment. Réessayez depuis Réglages › Forfait et facturation, ou signalez-le ci-dessous.",
  "Refunded {amount} to your card. Banks usually show it within 5–10 business days.":
    "{amount} remboursés sur votre carte. Les banques l'affichent en général sous 5 à 10 jours ouvrés.",
  "Your refund is on its way; we'll finish it by hand within 10 days.":
    "Votre remboursement est en cours\u00a0; nous le finaliserons manuellement sous 10 jours.",
  "We'll refund the rest by hand within 10 days.":
    "Nous rembourserons le reste manuellement sous 10 jours.",
  "Paid AI reached a limit": "L'IA payante a atteint une limite",
  "**Get a refund:** your unused purchased credits go straight back to your card, sales tax included.":
    "**Demandez un remboursement\u00a0:** vos crédits achetés inutilisés reviennent directement sur votre carte, taxes comprises.",
  "**Or report it:** tell us what you were doing, and we'll add **$5 of credits** (500) to your account once we've read it.":
    "**Ou signalez-le\u00a0:** dites-nous ce que vous faisiez, et nous ajouterons **5\u00a0$ de crédits** (500) à votre compte une fois votre message lu.",
  "Report it, get $5 of credits": "Signalez-le, recevez 5\u00a0$ de crédits",

  // app/PricingPage.tsx
  "Practicing on Practice Lab Music is free. An account adds free AI tool builds, and optional credit packs pay for more. Your own OpenRouter key is free and unlimited.":
    "S'exercer sur Practice Lab Music est gratuit. Un compte ajoute des créations d'outils gratuites avec l'IA, et des packs de crédits facultatifs en financent davantage. Votre propre clé OpenRouter est gratuite et illimitée.",
  "{page} · Practice Lab Music": "{page} · Practice Lab Music",
  "Practicing is free. You only pay if you want more AI tool builds than your account's free ones, and you pay once, for credits that never expire.":
    "S'exercer est gratuit. Vous ne payez que si vous voulez plus de créations d'outils avec l'IA que celles offertes avec votre compte, et vous payez une seule fois, pour des crédits qui n'expirent jamais.",
  "Free, no account": "Gratuit, sans compte",
  "Every built-in practice tool and template":
    "Tous les outils d'entraînement et modèles intégrés",
  "The community library": "La bibliothèque de la communauté",
  "Routines, the practice calendar and recaps":
    "Les routines, le calendrier d'entraînement et les bilans",
  "Saved in this browser": "Enregistré dans ce navigateur",
  "AI tool builds with your own OpenRouter key (free AI needs an account)":
    "Créations d'outils avec l'IA grâce à votre propre clé OpenRouter (l'IA gratuite nécessite un compte)",
  "Free account": "Compte gratuit",
  "Everything free, synced across your devices":
    "Tout le gratuit, synchronisé sur vos appareils",
  "Free AI tool builds": "Créations d'outils gratuites avec l'IA",
  "{count} free AI requests for lesson notes and the practice planner":
    "{count} requêtes d'IA gratuites pour les notes de cours et le planificateur d'entraînement",
  "Free AI requests for lesson notes and the practice planner":
    "Des requêtes d'IA gratuites pour les notes de cours et le planificateur d'entraînement",
  "Free AI needs an account: once per account, while the shared free budget lasts":
    "L'IA gratuite nécessite un compte\u00a0: une fois par compte, dans la limite du budget gratuit partagé",
  "Build a tool": "Créer un outil",
  "From {price}": "Dès {price}",
  "Pay once": "Paiement unique",
  "**{price}**: {credits} credits, about {builds} tool builds on {model}":
    "**{price}**\u00a0: {credits} crédits, environ {builds} créations d'outils avec {model}",
  "Buy a pack of credits when your free builds run out":
    "Achetez un pack de crédits quand vos créations gratuites sont épuisées",
  "Any recommended model, at the effort you choose":
    "N'importe quel modèle recommandé, avec l'effort de votre choix",
  "Credits never expire": "Les crédits n'expirent jamais",
  "Good to know": "Bon à savoir",
  "**Prices include sales tax** where it applies.":
    "**Les prix incluent les taxes** là où elles s'appliquent.",
  "**Credits take over from free AI.** When your free AI is used up or paused, AI requests use the credits you have. Your own OpenRouter key, if you added one, comes first.":
    "**Les crédits prennent le relais de l'IA gratuite.** Quand votre IA gratuite est épuisée ou en pause, les requêtes d'IA utilisent vos crédits. Votre propre clé OpenRouter, si vous en avez ajouté une, passe en premier.",
  "**A build that fails costs nothing.** Automatic fixes are part of the same build. If your credits run out part-way, you pay for the part that was done, and can add credits to carry on.":
    "**Une création qui échoue ne coûte rien.** Les corrections automatiques font partie de la même création. Si vos crédits s'épuisent en cours de route, vous payez la partie déjà faite et pouvez ajouter des crédits pour continuer.",
  "**Unused credits are refundable.** Ask in Settings and the unused part goes back to your card straight away. Deleting your account refunds them too.":
    "**Les crédits inutilisés sont remboursables.** Faites la demande dans les Réglages et la part inutilisée revient immédiatement sur votre carte. Supprimer votre compte les rembourse aussi.",
  "**Your own OpenRouter key is free and unlimited.** Add it in Settings and you pay OpenRouter directly; Practice Lab charges nothing.":
    "**Votre propre clé OpenRouter est gratuite et illimitée.** Ajoutez-la dans les Réglages et vous payez directement OpenRouter\u00a0; Practice Lab ne facture rien.",
  "**No subscriptions.** Nothing renews.":
    "**Pas d'abonnement.** Rien ne se renouvelle.",
  "**Credit packs are sold in the United States only for now.** Everything free works everywhere.":
    "**Pour l'instant, les packs de crédits ne sont vendus qu'aux États-Unis.** Tout ce qui est gratuit fonctionne partout.",
  "Questions? [Get in touch](/about#contact), or read [how building a tool works](/guides/build-a-tool).":
    "Des questions\u00a0? [Contactez-nous](/about#contact), ou lisez [comment fonctionne la création d'un outil](/guides/build-a-tool).",

  // app/PromotionBanner.tsx
  "Give feedback": "Donner votre avis",
  "Dismiss promotion": "Masquer la promotion",

  // app/RequestError.tsx
  "Abort and start": "Annuler et commencer",

  // app/RetryNotice.tsx
  "Some of this page didn't load.":
    "Une partie de cette page ne s'est pas chargée.",
  "Try again": "Réessayer",

  // app/RewardFeedbackForm.tsx
  "Waiting to be read": "En attente de lecture",
  "Used: credits added": "Utilisé\u00a0: crédits ajoutés",
  "Read, not used this time": "Lu, non retenu cette fois",
  "Feedback rewards aren't set up on this copy of Practice Lab.":
    "Les récompenses pour les retours ne sont pas configurées sur cette copie de Practice Lab.",
  "Sign in first, so the credits reach your account.":
    "Connectez-vous d'abord, pour que les crédits arrivent sur votre compte.",
  "Sign in again, then send.": "Reconnectez-vous, puis envoyez.",
  "Your feedback": "Vos retours",
  "Your account is attached so the credits reach you. Only the people who run Practice Lab read it; it isn't posted anywhere.":
    "Votre compte est joint pour que les crédits vous parviennent. Seules les personnes qui gèrent Practice Lab le lisent\u00a0; il n'est publié nulle part.",
  "Used: {count} credits added": "Utilisé\u00a0: {count} crédits ajoutés",
  "Credits you're given show in [Settings › Plan & billing](/settings#billing).":
    "Les crédits qui vous sont offerts apparaissent dans [Réglages › Forfait et facturation](/settings#billing).",

  // app/SettingsPage.messages.ts
  "Settings | Practice Lab": "Réglages | Practice Lab",
  "Your Practice Lab preferences.": "Vos préférences Practice Lab.",
  "Saved in this browser.": "Enregistré dans ce navigateur.",
  "Saved to your account, so they follow you to any device.":
    "Enregistré dans votre compte, pour vous suivre sur tous vos appareils.",
  "Changes save as you make them.":
    "Les modifications sont enregistrées au fur et à mesure.",
  "← All settings": "← Tous les réglages",
  "Want something else here? [Send feedback](/feedback).":
    "Vous voulez autre chose ici\u00a0? [Envoyez un commentaire](/feedback).",
  "Settings sections": "Sections des réglages",
  Account: "Compte",
  Practice: "Entraînement",
  Appearance: "Apparence",
  AI: "IA",
  "Instrument sounds": "Sons des instruments",
  Timing: "Mise en place",
  "Beta features": "Fonctionnalités bêta",
  Delete: "Supprimer",
  "Blocked in the Community": "Personnes bloquées dans la communauté",
  "You don't see their tools, posts, ratings, reviews or comments. They aren't told.":
    "Vous ne voyez plus leurs outils, publications, notes, avis ni commentaires. Elles n'en sont pas informées.",
  Unblock: "Débloquer",
  "Pages that are still being finished. Turn one on and it appears in the sidebar under More.":
    "Des pages encore en cours de finition. Activez-en une et elle apparaît dans la barre latérale, sous Plus.",
  "Pages that are still being finished. Turn one on, then open it from here.":
    "Des pages encore en cours de finition. Activez-en une, puis ouvrez-la d'ici.",
  "Open {page}": "Ouvrir {page}",
  Lessons: "Cours",
  "Notes and a practice plan from a lesson transcript.":
    "Des notes et un plan d'entraînement à partir de la transcription d'un cours.",
  "Live lessons": "Cours en direct",
  "Teach or take a lesson live, with video and a shared metronome.":
    "Donnez ou suivez un cours en direct, avec vidéo et métronome partagé.",
  "YouTube library": "Bibliothèque YouTube",
  "Save YouTube videos to loop, slow down and attach to lessons.":
    "Enregistrez des vidéos YouTube pour les boucler, les ralentir et les joindre à vos cours.",
  Calendar: "Calendrier",
  "Plan practice by the day and see what's due.":
    "Planifiez vos séances jour par jour et voyez ce qui est prévu.",
  "You're using Practice Lab without an account.":
    "Vous utilisez Practice Lab sans compte.",
  "to keep your tools, lessons, routines and settings in your account and publish to the community.":
    "pour conserver vos outils, cours, routines et réglages dans votre compte et publier dans la communauté.",
  "Accounts aren't set up on this copy of Practice Lab, so everything stays in this browser.":
    "Les comptes ne sont pas configurés sur cette copie de Practice Lab\u00a0: tout reste dans ce navigateur.",
  "Your name and photo come from Apple or Google. Practice Lab doesn't keep a separate profile.":
    "Votre nom et votre photo viennent d'Apple ou de Google. Practice Lab ne conserve pas de profil séparé.",
  "Your name and photo come from Google. Practice Lab doesn't keep a separate profile.":
    "Votre nom et votre photo viennent de Google. Practice Lab ne conserve pas de profil séparé.",
  "Delete your account…": "Supprimer votre compte…",
  "Applies the next time a tool opens (reload a tool that's already open). A routine's own presets take precedence.":
    "S'applique à la prochaine ouverture d'un outil (rechargez un outil déjà ouvert). Les préréglages d'une routine sont prioritaires.",
  "Each tool's own": "Selon chaque outil",
  "Usual tempo": "Tempo habituel",
  "Start at…": "Commencer à…",
  "Tempo in BPM": "Tempo en BPM",
  Clef: "Clé",
  Treble: "Sol",
  Bass: "Fa",
  Sound: "Son",
  Piano: "Piano",
  "Electric piano": "Piano électrique",
  Organ: "Orgue",
  "Nylon guitar": "Guitare à cordes nylon",
  Strings: "Cordes",
  Violin: "Violon",
  Flute: "Flûte",
  "Alto sax": "Saxophone alto",
  "Routine timer": "Minuteur des routines",
  "Counts down to zero": "Compte à rebours jusqu'à zéro",
  "Counts up": "Compte vers le haut",
  "**No AI.** Hide every AI feature: building and changing tools with AI, lesson cleanup and the practice planner. Templates, your tools, routines, the calendar, lessons and the community all keep working, and you can still edit a tool's code by hand. Nothing is sent to an AI provider while this is on.":
    "**Sans IA.** Masque toutes les fonctions d'IA\u00a0: création et modification d'outils avec l'IA, mise au propre des cours et planificateur d'entraînement. Les modèles, vos outils, les routines, le calendrier, les cours et la communauté continuent de fonctionner, et vous pouvez toujours modifier le code d'un outil à la main. Rien n'est envoyé à un fournisseur d'IA tant que c'est activé.",
  "Applies to your next build, change or AI request. Nothing already built changes.":
    "S'applique à votre prochaine création, modification ou requête d'IA. Rien de ce qui est déjà créé ne change.",
  "Free AI is once per account and uses its own models. It does not reset each month: once it is used up, your credits are used if you have any. The model, planner model and effort below apply when your key or credits pay.":
    "L'IA gratuite est valable une fois par compte et utilise ses propres modèles. Elle ne se renouvelle pas chaque mois\u00a0: une fois épuisée, vos crédits sont utilisés si vous en avez. Le modèle, le modèle du planificateur et l'effort ci-dessous s'appliquent quand votre clé ou vos crédits paient.",
  "Your instrument": "Votre instrument",
  "e.g. guitar, alto sax, voice": "ex.\u00a0: guitare, saxophone alto, voix",
  "Tell the AI about yourself": "Présentez-vous à l'IA",
  "e.g. Intermediate player working on jazz standards. I read treble clef and prefer tab for guitar parts.":
    "ex.\u00a0: Niveau intermédiaire, je travaille des standards de jazz. Je lis la clé de sol et je préfère la tablature pour la guitare.",
  "Added to every tool you build and every lesson you clean up. {left} characters left.":
    "Ajouté à chaque outil que vous créez et à chaque cours que vous mettez au propre. Il reste {left} caractères.",
  "OpenRouter key": "Clé OpenRouter",
  "Your own AI key": "Votre propre clé d'IA",
  Language: "Langue",
  "Same as my device ({language})": "Comme mon appareil ({language})",
  Theme: "Thème",
  Light: "Clair",
  Dark: "Sombre",
  "Same as my device": "Comme mon appareil",
  "Compact templates (a list instead of cards)":
    "Modèles compacts (une liste au lieu de cartes)",
  "Page tips (the ? in the page's corner: what the page is for and what it works with)":
    "Astuces de page (le ? dans le coin de la page\u00a0: à quoi elle sert et avec quoi elle fonctionne)",
  "Show the {count} you hid again":
    "Réafficher les {count} que vous avez masquées",
  "[How Practice Lab fits together](/guides)":
    "[Comment Practice Lab s'articule](/guides)",
  "Which recording each instrument plays in every tool. Only the one you pick is downloaded, the first time a tool plays that instrument.":
    "L’enregistrement que joue chaque instrument dans tous les outils. Seul celui que vous choisissez est téléchargé, la première fois qu’un outil joue cet instrument.",
  "Choose the sounds": "Choisir les sons",
  "Loading the sounds…": "Chargement des sons…",
  "The list of sounds couldn't be loaded. Check your connection, then close and open this list again.":
    "Impossible de charger la liste des sons. Vérifiez votre connexion, puis fermez et rouvrez cette liste.",
  "{label} (default)": "{label} (par défaut)",
  "Hear the {name}": "Écouter : {name}",
  "Timing measurements": "Mesures de latence",
  "How late each of your speakers and headphones plays. Practice Lab measures it by itself, with a few chirps. Kept on this device only.":
    "Le retard de chacun de vos haut-parleurs et casques. Practice Lab le mesure tout seul, avec quelques bips courts. Conservé uniquement sur cet appareil.",
  "Nothing measured yet. It happens the first time a rhythm tool listens to you on headphones.":
    "Rien n'a encore été mesuré. Cela se fait la première fois qu'un outil de rythme vous écoute au casque.",
  Forget: "Oublier",
  "Forget the timing for {name}": "Oublier la mesure de {name}",
  "If a Looper recording or its count-in sounds wrong, copy this report and send it to us. It has timings and which microphone was used, never sound or names.":
    "Si un enregistrement du Looper ou son décompte sonne mal, copiez ce rapport et envoyez-le-nous. Il contient des durées et le micro utilisé, jamais de son ni de noms.",
  "Copy the Looper sound report": "Copier le rapport sonore du Looper",
  "Report copied. Paste it into a message.":
    "Rapport copié. Collez-le dans un message.",
  "The report couldn't be copied. Try again.":
    "Le rapport n'a pas pu être copié. Réessayez.",
  "My files": "Mes fichiers",
  "Everything you save, sorted into folders: takes, tool files, MIDI and score files, and backups. They're also in the Files app.":
    "Tout ce que vous enregistrez, rangé dans des dossiers\u00a0: prises, fichiers d'outils, fichiers MIDI et partitions, et sauvegardes. Ils sont aussi dans l'app Fichiers.",
  "Choose a folder on this device, and everything you save goes into it, sorted into folders: takes, tool files, MIDI and score files, and backups.":
    "Choisissez un dossier sur cet appareil, et tout ce que vous enregistrez y va, rangé dans des dossiers\u00a0: prises, fichiers d'outils, fichiers MIDI et partitions, et sauvegardes.",
  "Connect your own cloud storage, such as {cloud}, and everything you save goes there, sorted into folders.":
    "Connectez votre propre stockage en ligne, comme {cloud}, et tout ce que vous enregistrez y est rangé dans des dossiers.",
  "Open My files": "Ouvrir Mes fichiers",
  "Export everything": "Tout exporter",
  "One JSON file with every tool and version, saved progress, lessons and their scores, YouTube videos and playlists, routines, practice history and settings.":
    "Un fichier JSON avec chaque outil et version, la progression enregistrée, les cours et leurs partitions, les vidéos et playlists YouTube, les routines, l'historique d'entraînement et les réglages.",
  Export: "Exporter",
  "Exporting…": "Exportation…",
  "Your export is downloading.": "Votre export est en cours de téléchargement.",
  "Your export is in My files, in Backups.":
    "Votre export est dans Mes fichiers, dans Sauvegardes.",
  "Download your files": "Téléchargez vos fichiers",
  "The {count} files Practice Lab keeps in this browser, which the export can't hold ({size}): files tools kept, takes and lesson recordings, as one zip. Import doesn't read the zip back; keep it as a copy.":
    {
      one: "Le fichier que Practice Lab conserve dans ce navigateur et que l'export ne peut pas contenir ({size})\u00a0: fichiers gardés par les outils, prises et enregistrements de cours, en un seul zip. L'import ne relit pas le zip\u00a0; gardez-le comme copie.",
      other:
        "Les {count} fichiers que Practice Lab conserve dans ce navigateur et que l'export ne peut pas contenir ({size})\u00a0: fichiers gardés par les outils, prises et enregistrements de cours, en un seul zip. L'import ne relit pas le zip\u00a0; gardez-le comme copie.",
    },
  "Download files (.zip)": "Télécharger les fichiers (.zip)",
  "Gathering your files…": "Rassemblement de vos fichiers…",
  "Your files are downloading.":
    "Vos fichiers sont en cours de téléchargement.",
  "Your files are in My files, in Backups.":
    "Vos fichiers sont dans Mes fichiers, dans Sauvegardes.",
  "Import an export": "Importer un export",
  "Adds what's in the file, except its settings. Tools whose id you already use come in as copies; lessons and routines you already have are skipped.":
    "Ajoute le contenu du fichier, sauf les réglages. Les outils dont vous utilisez déjà l'identifiant arrivent en copie\u00a0; les cours et routines que vous avez déjà sont ignorés.",
  "Import file": "Importer le fichier",
  "Reading the file…": "Lecture du fichier…",
  "Imported {tools} tools, {lessons} lessons, {routines} routines, {sessions} sessions, {weeks} planned weeks, {videos} YouTube videos and {playlists} playlists ({skipped} already here, skipped).":
    "{tools} outils, {lessons} cours, {routines} routines, {sessions} séances, {weeks} semaines planifiées, {videos} vidéos YouTube et {playlists} playlists importés ({skipped} déjà présents, ignorés).",
  "Imported {tools} tools, {lessons} lessons, {routines} routines, {sessions} sessions, {weeks} planned weeks, {videos} YouTube videos and {playlists} playlists.":
    "{tools} outils, {lessons} cours, {routines} routines, {sessions} séances, {weeks} semaines planifiées, {videos} vidéos YouTube et {playlists} playlists importés.",
  "Clear this device": "Vider cet appareil",
  "Removes what this browser kept from before you signed in (after moving it into your account, you won't need it).":
    "Supprime ce que ce navigateur gardait d'avant votre connexion (une fois transféré dans votre compte, vous n'en avez plus besoin).",
  "Clear device data": "Effacer les données de l'appareil",
  "Clear this device's guest data?":
    "Effacer les données invité de cet appareil\u00a0?",
  "This removes {tools} tools, {lessons} lessons, {routines} routines, {passages} saved passages, {videos} YouTube videos and {playlists} playlists that this browser kept before you signed in. The practice history, calendar, saved scores, and your tools' setups and progress from then go too. It can't be undone.":
    "Cela supprime {tools} outils, {lessons} cours, {routines} routines, {passages} passages enregistrés, {videos} vidéos YouTube et {playlists} playlists que ce navigateur gardait avant votre connexion. L'historique d'entraînement, le calendrier, les partitions enregistrées, ainsi que les configurations et la progression de vos outils de cette période sont aussi supprimés. C'est irréversible.",
  "Clearing…": "Effacement…",
  "Cleared this device's guest data.":
    "Les données invité de cet appareil ont été effacées.",
  "These can't be undone. Each one asks first and says exactly what goes.":
    "Ces actions sont irréversibles. Chacune demande d'abord confirmation et indique précisément ce qui sera supprimé.",
  "Delete in bulk": "Suppression groupée",
  "Clear one area and keep the rest.":
    "Videz une catégorie et gardez le reste.",
  "all your tools and their saved progress":
    "tous vos outils et leur progression enregistrée",
  "Delete all tools": "Supprimer tous les outils",
  "all your lessons": "tous vos cours",
  "Delete all lessons": "Supprimer tous les cours",
  "all your routines, practice history and calendar":
    "toutes vos routines, votre historique d'entraînement et votre calendrier",
  "Delete all routines": "Supprimer toutes les routines",
  "This deletes {what} from this browser. It can't be undone. Export first if you might want it back.":
    "Cela supprime {what} de ce navigateur. C'est irréversible. Exportez d'abord si vous risquez d'en avoir besoin.",
  "This deletes {what} from your account on every device. It can't be undone. Export first if you might want it back.":
    "Cela supprime {what} de votre compte, sur tous vos appareils. C'est irréversible. Exportez d'abord si vous risquez d'en avoir besoin.",
  "Deleting…": "Suppression…",
  "Deleted {what}.": "Supprimé\u00a0: {what}.",
  "Delete your account": "Supprimer votre compte",
  "Removes the account and everything in it. Tools you published to the Community stay up, without your name.":
    "Supprime le compte et tout ce qu'il contient. Les outils que vous avez publiés dans la communauté restent en ligne, sans votre nom.",
  "Delete account…": "Supprimer le compte…",
  "Delete your account?": "Supprimer votre compte\u00a0?",
  "This deletes your account and everything in it:":
    "Cela supprime votre compte et tout ce qu'il contient\u00a0:",
  "{tools} tools with all their versions and saved progress":
    "{tools} outils avec toutes leurs versions et leur progression enregistrée",
  "{lessons} lessons, {routines} routines and {sessions} practice sessions":
    "{lessons} cours, {routines} routines et {sessions} séances d'entraînement",
  "{videos} saved YouTube videos and {playlists} playlists":
    "{videos} vidéos YouTube enregistrées et {playlists} playlists",
  "Your settings, and the ratings and reviews you wrote in the Community":
    "Vos réglages, ainsi que les notes et avis que vous avez écrits dans la communauté",
  "Routines you shared with students (their links stop working) and the recaps sent back":
    "Les routines partagées avec vos élèves (leurs liens ne fonctionneront plus) et les bilans qu'ils vous ont renvoyés",
  "Recaps you sent to a teacher, and live lessons you hosted":
    "Les bilans envoyés à un professeur et les cours en direct que vous avez organisés",
  "Your public profile and posts, with the comments on them":
    "Votre profil public et vos publications, avec leurs commentaires",
  "Tools you published to the Community stay up, shown as by a “Former member”: your name and account are taken off them. To take a tool down, unpublish it before you delete your account.":
    "Les outils que vous avez publiés dans la communauté restent en ligne, attribués à un «\u00a0Ancien membre\u00a0»\u00a0: votre nom et votre compte en sont retirés. Pour retirer un outil, dépubliez-le avant de supprimer votre compte.",
  "Comments you wrote on other people's posts stay, shown as by a “Deleted user”.":
    "Les commentaires que vous avez écrits sous les publications d'autres personnes restent, au nom d'un « Utilisateur supprimé ».",
  "Google may ask you to sign in again first. Nothing is deleted until you do.":
    "Google peut d'abord vous demander de vous reconnecter. Rien n'est supprimé tant que vous ne l'avez pas fait.",
  "It can't be undone. Your OpenRouter key stays in this browser until you remove it.":
    "C'est irréversible. Votre clé OpenRouter reste dans ce navigateur jusqu'à ce que vous la retiriez.",
  "Any unused credits you bought are refunded to the card you paid with.":
    "Les crédits achetés et non utilisés sont remboursés sur la carte utilisée pour payer.",
  "You'll be asked to sign in again first. Nothing is deleted until you do.":
    "Il vous sera d'abord demandé de vous reconnecter. Rien n'est supprimé tant que vous ne l'avez pas fait.",
  "It can't be undone.": "C'est irréversible.",
  "Delete my account": "Supprimer mon compte",
  DELETE: "SUPPRIMER",
  "Deleting your account…": "Suppression de votre compte…",
  "Your account was deleted.": "Votre compte a été supprimé.",
  "Your plan, credits, purchases and refunds":
    "Votre forfait, vos crédits, achats et remboursements",
  "Something went wrong: {message}": "Un problème est survenu\u00a0: {message}",
  "Build {commit}, {date}": "Build {commit}, {date}",
  "Build {commit}": "Build {commit}",

  // app/SettingsPage.tsx
  Someone: "Quelqu'un",

  // app/Sidebar.tsx
  "Close menu": "Fermer le menu",
  "Open menu": "Ouvrir le menu",
  Main: "Principal",
  "More beta features": "Plus de fonctionnalités bêta",
  "Turn on Calendar, Lessons and more": "Activer Calendrier, Cours et plus",
  Feedback: "Commentaires",
  "Switch between light, dark and your system's setting":
    "Basculer entre clair, sombre et le réglage de votre système",
  "Theme: Auto": "Thème\u00a0: auto",
  "Theme: Dark": "Thème\u00a0: sombre",
  "Theme: Light": "Thème\u00a0: clair",

  // app/SignInCard.tsx
  "Build your first tool": "Créez votre premier outil",
  "Free AI needs an account. Sign in to get {count} free AI tool builds. What you've already saved on this device comes with you once you press Move to my account on the home page. Or build without signing in, using your own OpenRouter key.":
    {
      one: "L'IA gratuite nécessite un compte. Connectez-vous pour obtenir {count} création d'outil gratuite avec l'IA. Ce que vous avez déjà enregistré sur cet appareil vous suit dès que vous appuyez sur «\u00a0Transférer vers mon compte\u00a0» sur la page d'accueil. Ou créez sans vous connecter, avec votre propre clé OpenRouter.",
      other:
        "L'IA gratuite nécessite un compte. Connectez-vous pour obtenir {count} créations d'outils gratuites avec l'IA. Ce que vous avez déjà enregistré sur cet appareil vous suit dès que vous appuyez sur «\u00a0Transférer vers mon compte\u00a0» sur la page d'accueil. Ou créez sans vous connecter, avec votre propre clé OpenRouter.",
    },
  "Free AI needs an account. Sign in to get free AI tool builds. What you've already saved on this device comes with you once you press Move to my account on the home page. Or build without signing in, using your own OpenRouter key.":
    "L'IA gratuite nécessite un compte. Connectez-vous pour obtenir des créations d'outils gratuites avec l'IA. Ce que vous avez déjà enregistré sur cet appareil vous suit dès que vous appuyez sur «\u00a0Transférer vers mon compte\u00a0» sur la page d'accueil. Ou créez sans vous connecter, avec votre propre clé OpenRouter.",
  "Use my own OpenRouter key": "Utiliser ma propre clé OpenRouter",

  // app/SignInChooser.tsx
  "Your tools, lessons and routines follow you to your other devices. Already use Practice Lab on the website? Sign in the same way you did there.":
    "Vos outils, cours et routines vous suivent sur vos autres appareils. Vous utilisez déjà Practice Lab sur le site web\u00a0? Connectez-vous de la même façon que là-bas.",
  "Sign in with Apple": "Se connecter avec Apple",
  "Not now": "Pas maintenant",

  // app/SignInNudge.tsx
  "Keep this on all your devices:":
    "Retrouvez-le sur tous vos appareils\u00a0:",

  // app/StartPage.tsx
  "Pick tools": "Choisissez des outils",
  "Ready to play": "Prêts à jouer",
  "Make a routine": "Créez une routine",
  "Minutes for each tool": "Des minutes pour chaque outil",
  "Plan your week": "Planifiez votre semaine",
  "Routines on your days": "Des routines sur vos jours",
  Play: "Jouer",
  "Timed and logged": "Minuté et enregistré",
  "Add more": "Ajoutez-en d'autres",
  "From the community": "De la communauté",
  "Build your own": "Créez le vôtre",
  "Describe it, AI makes it": "Décrivez-le, l'IA le crée",
  "With a timer": "Avec un minuteur",
  "How it fits together": "Comment tout s'articule",
  "Beta features are on": "Les fonctionnalités bêta sont activées",
  "There's more in beta": "Il y a plus en bêta",
  "Calendar, lessons and a YouTube library.":
    "Calendrier, cours et bibliothèque YouTube.",
  "Calendar, lessons, live lessons and a YouTube library.":
    "Calendrier, cours, cours en direct et bibliothèque YouTube.",
  "Change in Settings": "Modifier dans les paramètres",
  "Test beta features": "Tester les fonctionnalités bêta",
  "Where should I start?": "Par où commencer\u00a0?",
  "Sign in to use this: it shares things with other people.":
    "Connectez-vous pour l'utiliser\u00a0: cela partage des éléments avec d'autres personnes.",
  "Needs an account.": "Nécessite un compte.",
  "Without an account everything is kept in this browser. **Sign in** (in the menu) to keep it in your account, use it on other devices, publish to the community and have live lessons.":
    "Sans compte, tout est conservé dans ce navigateur. **Connectez-vous** (dans le menu) pour tout garder dans votre compte, l'utiliser sur d'autres appareils, publier dans la communauté et suivre des cours en direct.",
  "[Settings](/settings) apply everywhere: default tempo, sound and clef for tools, the routine timer and the theme.":
    "Les [Réglages](/settings) s'appliquent partout\u00a0: tempo, son et clé par défaut des outils, minuteur des routines et thème.",
  "[Settings](/settings) apply everywhere: default tempo, sound and clef for tools, the routine timer, your instrument for AI and the theme.":
    "Les [Réglages](/settings) s'appliquent partout\u00a0: tempo, son et clé par défaut des outils, minuteur des routines, votre instrument pour l'IA et thème.",
  "AI is off. Everything here works without it; turn it back on in [Settings](/settings#ai) any time.":
    "L'IA est désactivée. Tout fonctionne sans elle\u00a0; réactivez-la dans les [Réglages](/settings#ai) quand vous voulez.",
  "Rather not use AI? Turn on [No AI](/settings#ai) and the site works without any AI features.":
    "Vous préférez vous passer de l'IA\u00a0? Activez [Sans IA](/settings#ai) et le site fonctionne sans aucune fonction d'IA.",
  "The **?** in the top-right corner of each page says what it's for and what it works with. You can turn these off in Settings.":
    "Le **?** en haut à droite de chaque page indique à quoi elle sert et avec quoi elle fonctionne. Vous pouvez les désactiver dans les Réglages.",

  // app/TabBar.tsx
  Tabs: "Onglets",

  // app/ToolMemory.tsx
  "{count} items": { one: "{count} élément", other: "{count} éléments" },
  "{size} of files on this device": "{size} de fichiers sur cet appareil",
  "A community tool": "Un outil de la communauté",
  "Delete what {name} keeps?": "Supprimer ce que {name} conserve\u00a0?",
  "{summary}. This can't be undone.":
    "{summary}. Cette action est irréversible.",
  'Couldn\'t delete "{title}".': "Impossible de supprimer « {title} ».",
  "Kept by tools": "Conservé par les outils",
  "Things tools keep for you between visits, like saved riffs and scores you opened.":
    "Ce que les outils conservent pour vous d'une visite à l'autre, comme les riffs enregistrés et les partitions que vous avez ouvertes.",
  "They're on this device; sign in to keep the names and notes with your account.":
    "Ces données sont sur cet appareil\u00a0; connectez-vous pour conserver les noms et les notes avec votre compte.",
  "Names and notes follow your account; files stay on the device you added them on.":
    "Les noms et les notes suivent votre compte\u00a0; les fichiers restent sur l'appareil où vous les avez ajoutés.",
  "Nothing yet.": "Rien pour l'instant.",
  "Delete what {name} keeps": "Supprimer ce que {name} conserve",

  // app/UndoMessage.tsx
  "Couldn't bring it back.": "Impossible de le rétablir.",
  Undo: "Annuler",

  // app/UpdateBanner.tsx
  "Practice Lab was just updated. Reload to get the new version; anything you were building carries on.":
    "Practice Lab vient d'être mis à jour. Rechargez pour obtenir la nouvelle version\u00a0; ce que vous étiez en train de créer continue.",
  "A new version of Practice Lab is available.":
    "Une nouvelle version de Practice Lab est disponible.",

  // app/action.tsx
  "Couldn't sign out.": "Impossible de se déconnecter.",

  // app/ai-progress.ts
  Low: "Faible",
  Medium: "Moyen",
  High: "Élevé",
  "Low effort": "Effort faible",
  "Medium effort": "Effort moyen",
  "High effort": "Effort élevé",
  "{model} at low effort": "{model} avec un effort faible",
  "{model} at medium effort": "{model} avec un effort moyen",
  "{model} at high effort": "{model} avec un effort élevé",
  "Starting…": "Démarrage…",
  "{count} seconds": { one: "{count} seconde", other: "{count} secondes" },
  "{count} minutes": { one: "{count} minute", other: "{count} minutes" },
  "{thousands}k characters written": "{thousands}\u00a0k caractères écrits",
  "Thinking before writing": "Réflexion avant l'écriture",
  "Nothing new from the AI for {time}. Long requests can go quiet while the model thinks. You can keep waiting, or cancel and try again.":
    "Rien de nouveau de l'IA depuis {time}. Les longues requêtes peuvent rester silencieuses pendant que le modèle réfléchit. Vous pouvez continuer à attendre, ou annuler et réessayer.",
  "Auto couldn't choose this time, so {model} is used.":
    "Auto n'a pas pu choisir cette fois, {model} est donc utilisé.",
  "Auto chose {model}: {reason}": "Auto a choisi {model}\u00a0: {reason}",

  // app/ai.tsx
  "Free AI is paused for your account because several of your free requests ended without a result. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep going. If something's wrong, send feedback.":
    "L'IA gratuite est en pause pour votre compte, car plusieurs de vos requêtes gratuites se sont terminées sans résultat. Achetez des crédits dans Réglages › Forfait et facturation, ou ajoutez votre propre clé OpenRouter pour continuer. Si quelque chose ne va pas, envoyez un commentaire.",
  "Free AI is paused for your account because several of your free requests ended without a result. Add your own OpenRouter key to keep going, or send feedback if something's wrong.":
    "L'IA gratuite est en pause pour votre compte, car plusieurs de vos requêtes gratuites se sont terminées sans résultat. Ajoutez votre propre clé OpenRouter pour continuer, ou envoyez un commentaire si quelque chose ne va pas.",
  "Add your OpenRouter key in Options.":
    "Ajoutez votre clé OpenRouter dans Options.",
  "Paid credits can't cover a request right now. Buy credits in Settings › Plan & billing, or add your own OpenRouter key.":
    "Les crédits payants ne couvrent pas une requête pour le moment. Achetez des crédits dans Réglages › Forfait et facturation, ou ajoutez votre propre clé OpenRouter.",
  "Paid credits can't cover a request right now. Add your own OpenRouter key.":
    "Les crédits payants ne couvrent pas une requête pour le moment. Ajoutez votre propre clé OpenRouter.",
  "Your free AI allowance couldn't be checked. {reason}":
    "Impossible de vérifier votre IA gratuite. {reason}",
  "Other people have used up this month's shared free-AI budget. It comes back on {date}. Your own free allowance does not reset. Until then, use your key or paid credits.":
    "D'autres personnes ont épuisé le budget partagé d'IA gratuite de ce mois-ci. Il revient le {date}. Votre propre quota gratuit ne se renouvelle pas. D'ici là, utilisez votre clé ou des crédits payants.",
  "You've used your {count} free tool builds and their fixes. They're once per account and don't come back. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep building.":
    "Vous avez utilisé vos {count} créations d'outils gratuites et leurs corrections. Elles sont valables une fois par compte et ne reviennent pas. Achetez des crédits dans Réglages › Forfait et facturation, ou ajoutez votre propre clé OpenRouter pour continuer à créer.",
  "You've used your {count} free tool builds and their fixes. They're once per account and don't come back. Add your own OpenRouter key to keep building.":
    "Vous avez utilisé vos {count} créations d'outils gratuites et leurs corrections. Elles sont valables une fois par compte et ne reviennent pas. Ajoutez votre propre clé OpenRouter pour continuer à créer.",
  "Free AI needs an account. Sign in to get {count} free AI tool builds, or add your own OpenRouter key (no sign-in needed).":
    "L'IA gratuite nécessite un compte. Connectez-vous pour obtenir {count} créations d'outils gratuites avec l'IA, ou ajoutez votre propre clé OpenRouter (sans connexion).",
  "You've used your {count} free AI requests for lesson notes and the planner. They're once per account and don't come back. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep using them.":
    "Vous avez utilisé vos {count} requêtes d'IA gratuites pour les notes de cours et le planificateur. Elles sont valables une fois par compte et ne reviennent pas. Achetez des crédits dans Réglages › Forfait et facturation, ou ajoutez votre propre clé OpenRouter pour continuer à les utiliser.",
  "You've used your {count} free AI requests for lesson notes and the planner. They're once per account and don't come back. Add your own OpenRouter key to keep using them.":
    "Vous avez utilisé vos {count} requêtes d'IA gratuites pour les notes de cours et le planificateur. Elles sont valables une fois par compte et ne reviennent pas. Ajoutez votre propre clé OpenRouter pour continuer à les utiliser.",
  "Free AI needs an account. Sign in to get {count} free AI requests for lesson notes and the planner, or add your own OpenRouter key (no sign-in needed).":
    "L'IA gratuite nécessite un compte. Connectez-vous pour obtenir {count} requêtes d'IA gratuites pour les notes de cours et le planificateur, ou ajoutez votre propre clé OpenRouter (sans connexion).",

  // app/free-ai.tsx
  "the first {count} on {model}": "les {count} premières avec {model}",
  "then {count} on {model}": "puis {count} avec {model}",
  "{count} free AI tool builds on {model}": {
    one: "{count} création d'outil gratuite avec l'IA sur {model}",
    other: "{count} créations d'outils gratuites avec l'IA sur {model}",
  },
  "{count} free AI tool builds: {models}": {
    one: "{count} création d'outil gratuite avec l'IA\u00a0: {models}",
    other: "{count} créations d'outils gratuites avec l'IA\u00a0: {models}",
  },
  "Every account gets {count} free AI tool builds on {model}. Building or changing a tool counts as one.":
    {
      one: "Chaque compte reçoit {count} création d'outil gratuite avec l'IA sur {model}. Créer ou modifier un outil compte pour une.",
      other:
        "Chaque compte reçoit {count} créations d'outils gratuites avec l'IA sur {model}. Créer ou modifier un outil compte pour une.",
    },
  "Every account gets {count} free AI tool builds: {models}. Building or changing a tool counts as one.":
    {
      one: "Chaque compte reçoit {count} création d'outil gratuite avec l'IA\u00a0: {models}. Créer ou modifier un outil compte pour une.",
      other:
        "Chaque compte reçoit {count} créations d'outils gratuites avec l'IA\u00a0: {models}. Créer ou modifier un outil compte pour une.",
    },
  "Free AI needs an account: sign in with Google to use it. Without signing in, you can still build with your own OpenRouter key.":
    "L'IA gratuite nécessite un compte\u00a0: connectez-vous avec Google pour l'utiliser. Sans connexion, vous pouvez quand même créer avec votre propre clé OpenRouter.",
  "Fixing errors in a tool the free AI made for you is free: {count} fixes per build, on the model that built it. Fixing any other tool (a template, or one you've edited) counts as a build.":
    "Corriger les erreurs d'un outil créé pour vous par l'IA gratuite est gratuit\u00a0: {count} corrections par création, avec le modèle qui l'a créé. Corriger tout autre outil (un modèle, ou un outil que vous avez modifié) compte comme une création.",
  "You also get {count} free AI requests for lesson notes and the practice planner, where AI picks the model for each one. They don't cover building: after your free builds, build with paid credits (packs from $5) or your own OpenRouter key.":
    "Vous recevez aussi {count} requêtes d'IA gratuites pour les notes de cours et le planificateur d'entraînement, où l'IA choisit le modèle à chaque fois. Elles ne couvrent pas la création\u00a0: après vos créations gratuites, créez avec des crédits payants (packs dès 5\u00a0$) ou votre propre clé OpenRouter.",
  "Requests that fail don't use up anything, but after several, free AI pauses for your account.":
    "Les requêtes qui échouent ne consomment rien, mais après plusieurs échecs, l'IA gratuite se met en pause pour votre compte.",
  "Your free builds and requests are once per account. They do not come back next month, or ever.":
    "Vos créations et requêtes gratuites sont valables une fois par compte. Elles ne reviennent ni le mois prochain, ni jamais.",
  "Free AI chooses the model, whatever you pick. Practice Lab pays for it from a monthly budget shared by everyone. That shared budget can come back next month for people who still have their own allowance. To choose the model yourself, use Options and pick your key or paid credits.":
    "L'IA gratuite choisit le modèle, quel que soit votre choix. Practice Lab la paie sur un budget mensuel partagé par tous. Ce budget partagé peut revenir le mois suivant pour les personnes qui ont encore leur propre quota. Pour choisir le modèle vous-même, passez par Options et choisissez votre clé ou des crédits payants.",
  "You have {count} free AI tool builds left,": {
    one: "Il vous reste {count} création d'outil gratuite avec l'IA",
    other: "Il vous reste {count} créations d'outils gratuites avec l'IA",
  },
  "and {count} free AI requests for lessons and the planner.": {
    one: "et {count} requête d'IA gratuite pour les cours et le planificateur.",
    other:
      "et {count} requêtes d'IA gratuites pour les cours et le planificateur.",
  },
  "How free AI works": "Comment fonctionne l'IA gratuite",
  "Building tools": "La création d'outils",
  "Lesson notes and the planner": "Les notes de cours et le planificateur",
  "Uses your OpenRouter key: you pay OpenRouter for each request, at the model you choose.":
    "Utilise votre clé OpenRouter\u00a0: vous payez OpenRouter pour chaque requête, selon le modèle choisi.",
  "Uses this server's OpenRouter key.":
    "Utilise la clé OpenRouter de ce serveur.",
  "Uses your paid credits, at the model and effort in Options. [Plan & billing](/settings#billing) shows what's left.":
    "Utilise vos crédits payants, avec le modèle et l'effort choisis dans Options. [Forfait et facturation](/settings#billing) indique ce qu'il reste.",
  "Your free AI is used up, so this uses your credits. [Plan & billing](/settings#billing) shows what's left.":
    "Votre IA gratuite est épuisée, cela utilise donc vos crédits. [Forfait et facturation](/settings#billing) indique ce qu'il reste.",
  "Free build: {left} of {limit} left. Fixing a tool the free AI made is free ({fixes} per build).":
    "Création gratuite\u00a0: il en reste {left} sur {limit}. Corriger un outil créé par l'IA gratuite est gratuit ({fixes} par création).",
  "Your {limit} free tool builds are used. Fixing errors in them stays free ({left} left); for a new build or a change, buy credits or {addKey}.":
    "Vos {limit} créations gratuites sont utilisées. Corriger leurs erreurs reste gratuit (il en reste {left})\u00a0; pour une nouvelle création ou une modification, achetez des crédits ou {addKey}.",
  "add your own key": "ajoutez votre propre clé",
  "Free AI request: {left} of {limit} left for lesson notes and the planner.":
    "Requête d'IA gratuite\u00a0: il en reste {left} sur {limit} pour les notes de cours et le planificateur.",
  "{what} needs an OpenRouter API key.":
    "{what} nécessite une clé d'API OpenRouter.",
  "Add a key": "Ajouter une clé",
  "Uses your paid credits": "Utilise vos crédits payants",
  "{left} of {limit} free tool builds left":
    "Il reste {left} créations gratuites sur {limit}",
  "Your {limit} free tool builds are used":
    "Vos {limit} créations gratuites sont utilisées",
  "[Buy credits](/settings#billing) to keep building":
    "[Achetez des crédits](/settings#billing) pour continuer à créer",
  "{left} of {limit} free AI requests left":
    "Il reste {left} requêtes d'IA gratuites sur {limit}",
  "Your free AI is used up, so building uses your credits":
    "Votre IA gratuite est épuisée, la création utilise donc vos crédits",
  "{signIn} to get {count} free AI tool builds, or {addKey}.": {
    one: "{signIn} pour obtenir {count} création d'outil gratuite avec l'IA, ou {addKey}.",
    other:
      "{signIn} pour obtenir {count} créations d'outils gratuites avec l'IA, ou {addKey}.",
  },
  "{signIn} to get free AI tool builds, or {addKey}.":
    "{signIn} pour obtenir des créations d'outils gratuites avec l'IA, ou {addKey}.",
  "Building tools needs an OpenRouter key.":
    "La création d'outils nécessite une clé OpenRouter.",
  "You've used all your free AI. Buy credits in {billing}, or {addKey}.":
    "Vous avez utilisé toute votre IA gratuite. Achetez des crédits dans {billing}, ou {addKey}.",
  "You've used all your free AI. {addKey} to keep building.":
    "Vous avez utilisé toute votre IA gratuite. {addKey} pour continuer à créer.",
  "Add your own key": "Ajoutez votre propre clé",

  // app/leave-warning.tsx
  "Leave without saving?": "Quitter sans enregistrer\u00a0?",
  "You have changes that aren't saved. If you leave now, you'll lose them.":
    "Vous avez des modifications non enregistrées. Si vous quittez maintenant, elles seront perdues.",
  Leave: "Quitter",

  // app/load-state.ts
  "You're offline. Connect to the internet, then try again.":
    "Vous êtes hors ligne. Connectez-vous à Internet, puis réessayez.",
  "Practice Lab couldn't be reached. Check your connection, then try again.":
    "Impossible de joindre Practice Lab. Vérifiez votre connexion, puis réessayez.",
  "You don't have access to this. It may be private, or you may need to sign in.":
    "Vous n'avez pas accès à ceci. C'est peut-être privé, ou il faut vous connecter.",
  "Practice Lab is busy right now. Wait a minute, then try again.":
    "Practice Lab est très sollicité en ce moment. Attendez une minute, puis réessayez.",
  "This device's storage didn't answer. Try again; if it keeps happening, reload the page.":
    "Le stockage de cet appareil n'a pas répondu. Réessayez ; si cela continue, rechargez la page.",
  "Something went wrong on our side. Try again; if it keeps happening, reload the page.":
    "Un problème est survenu de notre côté. Réessayez ; si cela continue, rechargez la page.",

  // app/load.tsx
  "This is taking longer than it should.":
    "Cela prend plus de temps que prévu.",
  "Check your connection, then press Try again.":
    "Vérifiez votre connexion, puis appuyez sur Réessayer.",
  "This page didn't load": "Cette page ne s'est pas chargée",
  "Back to the library": "Retour à la bibliothèque",
  "Not found": "Page introuvable",
  "That page doesn't exist.": "Cette page n'existe pas.",

  // app/move-to-account.tsx
  "Moving…": "Transfert…",
  "Moving tool {done} of {total}…": "Transfert de l'outil {done} sur {total}…",
  "Couldn't move everything: {error}":
    "Impossible de tout transférer\u00a0: {error}",
  "Move to my account": "Transférer vers mon compte",
  "{count} items are saved only on this device from before you signed in.": {
    one: "{count} élément est enregistré uniquement sur cet appareil, d'avant votre connexion.",
    other:
      "{count} éléments sont enregistrés uniquement sur cet appareil, d'avant votre connexion.",
  },

  // app/nav.ts
  "tab\u0004My files": "Fichiers",
  Library: "Bibliothèque",
  Community: "Communauté",
  "Your tools": "Vos outils",
  Discover: "Découvrir",

  // app/offline.ts
  "Offline. Templates and your saved tools still work.":
    "Hors ligne. Les modèles et vos outils enregistrés fonctionnent toujours.",
  "{feature} needs a connection. Templates and your saved tools still work offline.":
    "{feature} nécessite une connexion. Les modèles et vos outils enregistrés fonctionnent hors ligne.",
  "This page needs a connection. It opens by itself when you're back online.":
    "Cette page nécessite une connexion. Elle s’ouvre toute seule dès que vous êtes de nouveau en ligne.",
  "This part needs a connection. Reload when you're back online to open it.":
    "Cette partie nécessite une connexion. Rechargez quand vous êtes de nouveau en ligne pour l’ouvrir.",
  "Signing in needs a connection. You can keep practising without an account.":
    "La connexion au compte nécessite Internet. Vous pouvez continuer à vous exercer sans compte.",

  // app/public-feedback.ts
  "The form service answered {status}.":
    "Le service de formulaire a répondu {status}.",
  "The email couldn't be sent.": "L'e-mail n'a pas pu être envoyé.",
  "The public issue couldn't be filed.":
    "Le ticket public n'a pas pu être publié.",

  // app/sign-in-error.ts
  "Google can't sign you in inside another app. Open this page in Safari or Chrome, then press Sign in there.":
    "Google ne permet pas de se connecter depuis une autre application. Ouvrez cette page dans Safari ou Chrome, puis connectez-vous.",
  "Your browser blocked the sign-in window. Allow pop-ups for this site, then press Sign in again.":
    "Votre navigateur a bloqué la fenêtre de connexion. Autorisez les fenêtres pop-up pour ce site, puis appuyez de nouveau sur Se connecter.",
  "Couldn't reach Google to sign in. Check your connection and try again.":
    "Impossible de joindre Google pour la connexion. Vérifiez votre connexion et réessayez.",
  "Google sign-in isn't enabled for this project yet.":
    "La connexion avec Google n'est pas encore activée pour ce projet.",
  "Signing in isn't available in this version of the app yet.":
    "La connexion n'est pas encore disponible dans cette version de l'app.",
  "This address isn't allowed to sign in. Add it under Authentication → Settings → Authorized domains.":
    "Cette adresse n'est pas autorisée à se connecter. Ajoutez-la dans Authentication → Settings → Authorized domains.",
  "Sign-in didn't work. Please try again.":
    "La connexion n'a pas fonctionné. Veuillez réessayer.",

  // calendar/CalendarPage.tsx
  'Removed "{title}" from {day}.':
    "«\u00a0{title}\u00a0» a été retirée de {day}.",

  // calendar/DayCard.tsx
  "Routine no longer available": "Routine indisponible",

  // community/CommunityPage.tsx
  "Community tools | Practice Lab": "Outils de la communauté | Practice Lab",
  "Free practice tools built and shared by other musicians. Filter by instrument and level, play one in your browser, or copy it and change it.":
    "Des outils d'entraînement gratuits, créés et partagés par d'autres musiciens. Filtrez par instrument et par niveau, utilisez-en un dans votre navigateur, ou copiez un outil et modifiez-le.",
  'Take "{title}" out of the community?':
    "Retirer «\u00a0{title}\u00a0» de la communauté\u00a0?",
  "Ratings stay attached in case you publish it again.":
    "Les notes sont conservées au cas où vous le republieriez.",
  Unpublish: "Retirer de la communauté",
  'Couldn\'t unpublish "{title}".': "Impossible de dépublier « {title} ».",
  "Couldn't add it to your library.":
    "Impossible de l'ajouter à votre bibliothèque.",
  "Practice tools other musicians built and shared.":
    "Des outils d'exercice créés et partagés par d'autres musiciens.",
  "Open one and practice, or add a copy to your library.":
    "Ouvrez-en un et exercez-vous, ou ajoutez-en une copie à votre bibliothèque.",
  "Accounts aren't set up here, so this catalog lives on this device.":
    "Les comptes ne sont pas configurés ici, ce catalogue reste donc sur cet appareil.",
  "Publish one of your tools": "Publier un de vos outils",
  "Search community tools": "Rechercher dans les outils de la communauté",
  "Search: intervals, swing, bass clef…":
    "Rechercher\u00a0: intervalles, swing, clé de fa…",
  Category: "Catégorie",
  "All categories": "Toutes les catégories",
  "More filters": "Plus de filtres",
  Instrument: "Instrument",
  "Any instrument": "Tous les instruments",
  Level: "Niveau",
  "Any level": "Tous les niveaux",
  Sort: "Trier",
  Newest: "Plus récents",
  "Top rated": "Les mieux notés",
  "The community didn't load.": "La communauté ne s'est pas chargée.",
  "No tools here yet. Check back soon.":
    "Pas encore d'outils ici. Revenez bientôt.",
  "Nobody has published a tool yet. Open one of [your tools](/tools) and choose **Publish to community** to be the first.":
    "Personne n'a encore publié d'outil. Ouvrez un de [vos outils](/tools) et choisissez **Publier dans la communauté** pour être le premier.",
  "No tools match.": "Aucun outil ne correspond.",
  "{count} tools match · {order}": {
    one: "{count} outil correspond · {order}",
    other: "{count} outils correspondent · {order}",
  },
  "top rated first": "les mieux notés d'abord",
  "newest first": "les plus récents d'abord",
  "{count} tools · {order}": {
    one: "{count} outil · {order}",
    other: "{count} outils · {order}",
  },
  '"{title}" isn\'t published any more.':
    "«\u00a0{title}\u00a0» n'est plus publié.",
  "Show more ({count} more)": "Afficher plus ({count} de plus)",
  Yours: "À vous",
  "by {name} · v{version} · {time}": "par {name} · v{version} · {time}",
  you: "vous",
  "Manage {title}": "Gérer {title}",
  "Edit your original": "Modifier votre original",
  "Unpublishing…": "Retrait…",
  "Add {title} to my library": "Ajouter {title} à ma bibliothèque",
  "Open {title}": "Ouvrir {title}",
  "Rated {rating} out of {max} by {count} people": {
    one: "Noté {rating} sur {max} par {count} personne",
    other: "Noté {rating} sur {max} par {count} personnes",
  },
  "{count} ratings": { one: "{count} note", other: "{count} notes" },
  "Couldn't copy the link. Open the tool and copy its address instead.":
    "Impossible de copier le lien. Ouvrez l'outil et copiez son adresse.",
  "Your published tools": "Vos outils publiés",
  "Sign in to publish a version of a tool you built.":
    "Connectez-vous pour publier une version d'un outil que vous avez créé.",
  "Version {version}": "Version {version}",
  Published: "Publié",
  "Your library has a newer version, v{version}.":
    "Votre bibliothèque contient une version plus récente, la v{version}.",
  "Publish v{version} from its page": "Publiez la v{version} depuis sa page",
  "View in community": "Voir dans la communauté",
  "Publish a tool": "Publier un outil",
  "Your tools couldn't be read.": "Impossible de lire vos outils.",
  "Loading your tools…": "Chargement de vos outils…",
  "Build or customize a tool in your [library](/) first, then publish it here.":
    "Créez ou personnalisez d'abord un outil dans votre [bibliothèque](/), puis publiez-le ici.",
  "Every tool of yours is published.": "Tous vos outils sont publiés.",
  Tool: "Outil",
  "Choose one of your tools…": "Choisissez un de vos outils…",
  Preview: "Aperçu",
  "· version {version}, as others will see it":
    "· version {version}, telle que les autres la verront",

  // community/CommunityToolPage.tsx
  "A copy is yours to change. The published original stays as its creator made it.":
    "Une copie est à vous et vous pouvez la modifier. L'original publié reste tel que son auteur l'a fait.",
  "{title} | Practice Lab community": "{title} | Communauté Practice Lab",
  "Practice Lab community": "Communauté Practice Lab",
  "It stays in your library. Ratings stay attached in case you publish it again.":
    "Il reste dans votre bibliothèque. Les notes sont conservées au cas où vous le republieriez.",
  "Couldn't unpublish it.": "Impossible de le dépublier.",
  "This tool isn't published any more.": "Cet outil n'est plus publié.",
  "Back to the community": "Retour à la communauté",
  "this creator": "cette personne",
  "You blocked this creator": "Vous avez bloqué cette personne",
  "You blocked {name}, so their tools, posts and reviews are hidden from you. [Back to the community](/community).":
    "Vous avez bloqué {name}\u00a0: ses outils, publications et avis vous sont masqués. [Retour à la communauté](/community).",
  "Unblock {name}": "Débloquer {name}",
  "Thanks. The report went to the people who run Practice Lab; they'll review the tool.":
    "Merci. Le signalement a été envoyé à l'équipe de Practice Lab, qui examinera l'outil.",
  Customize: "Personnaliser",
  "Open in your tools": "Ouvrir dans vos outils",
  "Open your copy": "Ouvrir votre copie",
  "Add another copy": "Ajouter une autre copie",
  "Add to your tools": "Ajouter à vos outils",
  Report: "Signaler",
  "Block {name}": "Bloquer {name}",
  "Reports come from an account, so we can follow up and stop misuse. Sign in and the report form opens. To stop seeing this creator's tools now, use Block {name}.":
    "Les signalements se font depuis un compte, pour que nous puissions assurer le suivi et empêcher les abus. Connectez-vous et le formulaire de signalement s'ouvrira. Pour ne plus voir les outils de cette personne dès maintenant, utilisez «\u00a0Bloquer {name}\u00a0».",
  "by {name} · version {version} · updated {date}":
    "par {name} · version {version} · mis à jour le {date}",
  "Rated 13+": "Dès 13 ans",
  "You published this. Edit your original, then choose which version is public from its page.":
    "Vous avez publié cet outil. Modifiez votre original, puis choisissez depuis sa page quelle version est publique.",
  "You published this, but its original isn't in your library any more (it was deleted). Unpublish takes it out of the community.":
    "Vous avez publié cet outil, mais son original n'est plus dans votre bibliothèque (il a été supprimé). «\u00a0Retirer de la communauté\u00a0» le retire de la communauté.",
  "This tool didn't load.": "Cet outil ne s'est pas chargé.",
  "Loading the tool…": "Chargement de l'outil…",

  // community/PublishPanel.tsx
  "Your account can't publish to the community.":
    "Votre compte ne peut pas publier dans la communauté.",
  "{signIn} to share this tool with the community.":
    "{signIn} pour partager cet outil avec la communauté.",
  "Couldn't check whether this tool is published.":
    "Impossible de vérifier si cet outil est publié.",
  "The admins have warned your account about something you published.":
    "Les administrateurs ont adressé un avertissement à votre compte au sujet d'un contenu que vous avez publié.",
  "This tool can't be published: {reason} Change it and try again, or use the feedback page if you think this is wrong.":
    "Cet outil ne peut pas être publié\u00a0: {reason} Modifiez-le et réessayez, ou utilisez la page de retours si vous pensez que c'est une erreur.",
  "the automatic check found a problem.":
    "la vérification automatique a trouvé un problème.",
  "Couldn't publish it.": "Impossible de le publier.",
  "Take this tool out of the community?":
    "Retirer cet outil de la communauté\u00a0?",
  "Note from the admins: {warning}":
    "Note des administrateurs\u00a0: {warning}",
  "{published} (version {version}) as {name}":
    "{published} (version {version}) sous le nom {name}",
  "Publish version {version} instead": "Publier plutôt la version {version}",
  "Anyone will be able to open, use and copy version {version} of {title}: its title, description and code. Your saved progress and other versions stay private.":
    "Tout le monde pourra ouvrir, utiliser et copier la version {version} de {title}\u00a0: son titre, sa description et son code. Votre progression et vos autres versions restent privées.",
  "Show my name as": "Afficher mon nom comme",
  "For (optional)": "Pour (facultatif)",
  "Level (optional)": "Niveau (facultatif)",
  Publish: "Publier",
  "Publish to community": "Publier dans la communauté",
  "Not published. Share it in the Community so other musicians can use it.":
    "Non publié. Partagez-le dans la communauté pour que d'autres musiciens puissent l'utiliser.",

  // community/Ratings.tsx
  "Your rating out of {max}": "Votre note sur {max}",
  "{rating} out of {max}": "{rating} sur {max}",
  "Couldn't save your review.": "Impossible d'enregistrer votre avis.",
  "Couldn't delete your review.": "Impossible de supprimer votre avis.",
  "Your review was deleted.": "Votre avis a été supprimé.",
  "Ratings and reviews": "Notes et avis",
  "No ratings yet": "Pas encore de notes",
  "The ratings couldn't be loaded.": "Impossible de charger les avis.",
  "You wrote this post, so you can't rate it.":
    "Vous avez écrit cette publication, vous ne pouvez donc pas la noter.",
  "You published this tool, so you can't rate it.":
    "Vous avez publié cet outil, vous ne pouvez donc pas le noter.",
  "Your rating": "Votre note",
  "Rate this post from 1 to {max}": "Notez cette publication de 1 à {max}",
  "Rate this tool from 1 to {max}": "Notez cet outil de 1 à {max}",
  "Short review": "Avis court",
  "What did it help you practice? (optional)":
    "Qu'est-ce que cela vous a aidé à travailler\u00a0? (facultatif)",
  "Sign in to post": "Connectez-vous pour publier",
  "Update review": "Mettre à jour l'avis",
  "Post review": "Publier l'avis",
  "Ratings are posted under your first name.":
    "Les notes sont publiées sous votre prénom.",
  "Delete my review": "Supprimer mon avis",
  "Thanks! Your review is posted as {name}.":
    "Merci\u00a0! Votre avis est publié sous le nom {name}.",
  Block: "Bloquer",

  // community/ReportForm.tsx
  "Doesn't work or is broken": "Ne fonctionne pas ou est cassé",
  "Harmful, offensive or inappropriate": "Nuisible, offensant ou inapproprié",
  "Spam or misleading": "Spam ou trompeur",
  "Copies someone else's work": "Copie le travail de quelqu'un d'autre",
  "Something else": "Autre chose",
  "Couldn't send the report: {message}":
    "Impossible d'envoyer le signalement\u00a0: {message}",
  "Report this tool": "Signaler cet outil",
  "What's wrong?": "Quel est le problème\u00a0?",
  "Details (optional)": "Détails (facultatif)",
  "Reports go privately to the people who run Practice Lab, not to the publisher. If the tool breaks the rules it is taken down; the publisher isn't told who reported it.":
    "Les signalements vont en privé à l'équipe de Practice Lab, pas à l'auteur. Si l'outil enfreint les règles, il est retiré\u00a0; l'auteur ne sait pas qui l'a signalé.",

  // community/blocking.tsx
  "Blocked {who}. You won't see their tools, posts, ratings, reviews or comments; they aren't told. Unblock them any time in Settings.":
    "{who} est bloqué. Vous ne verrez plus ses outils, publications, notes, avis ni commentaires\u00a0; cette personne n'est pas prévenue. Débloquez-la quand vous voulez dans Réglages.",
  "this person": "cette personne",

  // files/ChooseFolder.tsx
  "Choose {folder} again": "Choisir {folder} à nouveau",
  "Use a folder on this device": "Utiliser un dossier de cet appareil",

  // files/ConnectDrive.tsx
  "Your browser blocked the new tab, and this page stays as it is. Allow pop-ups for Practice Lab and try again, or connect {cloud} in My files.":
    "Ton navigateur a bloqué le nouvel onglet, et cette page reste telle quelle. Autorise les fenêtres pop-up pour Practice Lab et réessaie, ou connecte {cloud} dans Mes fichiers.",
  "{cloud} couldn't be opened. Try again.":
    "Impossible d'ouvrir {cloud}. Réessayez.",
  "Connect again": "Reconnecter",
  "Connect {cloud}": "Connecter {cloud}",

  // files/ConnectPage.tsx
  "My files | Practice Lab": "Mes fichiers | Practice Lab",
  "Open the app": "Ouvrir l'app",
  "Going back to the Practice Lab app…": "Retour à l'app Practice Lab…",
  "You're signed out here. Sign in to Practice Lab, then connect {cloud} in My files.":
    "Vous n'êtes pas connecté ici. Connectez-vous à Practice Lab, puis connectez {cloud} dans Mes fichiers.",
  "You can close this tab and go on in the other one.":
    "Tu peux fermer cet onglet et continuer dans l'autre.",
  "Connecting {cloud}…": "Connexion à {cloud}…",

  // files/DriveBar.tsx
  "Uploading {count} files": {
    one: "Envoi de {count} fichier",
    other: "Envoi de {count} fichiers",
  },
  "Syncing…": "Synchronisation…",
  "Offline: {count} files wait to go up": {
    one: "Hors ligne\u00a0: {count} fichier attend d'être envoyé",
    other: "Hors ligne\u00a0: {count} fichiers attendent d'être envoyés",
  },
  Offline: "Hors ligne",
  "Not connected any more": "N'est plus connecté",
  "Couldn't sync. It tries again by itself.":
    "Synchronisation impossible. Un nouvel essai se fera automatiquement.",
  "Not started": "Pas commencé",
  "{count} files wait to go up": {
    one: "{count} fichier attend d'être envoyé",
    other: "{count} fichiers attendent d'être envoyés",
  },
  "Up to date": "À jour",
  "These files are only in this browser. Download the ones you want to keep: clearing browsing data deletes them. New saves go to your Downloads folder.":
    "Ces fichiers sont uniquement dans ce navigateur. Téléchargez ceux que vous voulez garder\u00a0: effacer les données de navigation les supprime. Les nouveaux enregistrements vont dans votre dossier Téléchargements.",
  "Connect your own cloud storage to have these files on every device you sign in on.":
    "Connectez votre propre stockage en ligne pour avoir ces fichiers sur chaque appareil où vous vous connectez.",
  "That didn't work. Try again.": "Cela n'a pas marché. Réessayez.",
  "{cloud} is disconnected. Your files stay there, and the ones on this device stay here.":
    "{cloud} est déconnecté. Vos fichiers y restent, et ceux de cet appareil restent ici.",
  "{cloud} is disconnected, and your files stay in both places. {cloud} may still list Practice Lab among your connected apps. You can remove it there.":
    "{cloud} est déconnecté, et vos fichiers restent aux deux endroits. {cloud} peut encore afficher Practice Lab parmi vos applications connectées. Vous pouvez l'y supprimer.",
  Disconnect: "Déconnecter",
  "Not everything is in {cloud} yet. Keep this page open until it is.":
    "Tout n'est pas encore dans {cloud}. Gardez cette page ouverte jusqu'à ce que ce soit fait.",
  "{cloud} is full. New files stay on this device until there is room.":
    "{cloud} est plein. Les nouveaux fichiers restent sur cet appareil jusqu'à ce qu'il y ait de la place.",
  "Keep Practice Lab open while this uploads.":
    "Gardez Practice Lab ouvert pendant l'envoi.",
  "Send now": "Envoyer maintenant",
  "{count} big files wait for Wi-Fi.": {
    one: "{count} gros fichier attend le Wi-Fi.",
    other: "{count} gros fichiers attendent le Wi-Fi.",
  },
  "Upload again": "Envoyer à nouveau",
  "{count} files went from {cloud} and were kept here.": {
    one: "{count} fichier a disparu de {cloud} et a été gardé ici.",
    other: "{count} fichiers ont disparu de {cloud} et ont été gardés ici.",
  },
  "Add them here": "Les ajouter ici",
  "{count} files in this browser are from another account you connected before. They stay apart. If you add them here, they go to {cloud} too, whenever that is connected.":
    {
      one: "{count} fichier dans ce navigateur vient d'un autre compte connecté auparavant. Il reste à part. Si vous l'ajoutez ici, il ira aussi dans {cloud} dès qu'il est connecté.",
      other:
        "{count} fichiers dans ce navigateur viennent d'un autre compte connecté auparavant. Ils restent à part. Si vous les ajoutez ici, ils iront aussi dans {cloud} dès qu'il est connecté.",
    },
  "Sync them too": "Les synchroniser aussi",
  "Sync this folder too": "Synchroniser aussi ce dossier",
  "My files here was synced with another account before.":
    "Mes fichiers a déjà été synchronisé ici avec un autre compte.",
  "This folder was synced with another account before.":
    "Ce dossier a déjà été synchronisé avec un autre compte.",
  "{count} files on this device go to {cloud}.": {
    one: "{count} fichier de cet appareil ira dans {cloud}.",
    other: "{count} fichiers de cet appareil iront dans {cloud}.",
  },
  "{count} files in this folder go to {cloud}.": {
    one: "{count} fichier de ce dossier ira dans {cloud}.",
    other: "{count} fichiers de ce dossier iront dans {cloud}.",
  },

  // files/FileList.tsx
  "{count} bytes": { one: "{count}\u00a0octet", other: "{count}\u00a0octets" },
  "{count} KB": "{count}\u00a0Ko",
  "{count} MB": "{count}\u00a0Mo",
  "Uploading, {count}%": "Envoi, {count} %",
  "in {cloud}": "dans {cloud}",
  "“{name}” couldn't be opened. It may have been moved.":
    "« {name} » n'a pas pu être ouvert. Il a peut-être été déplacé.",
  "Opening…": "Ouverture…",
  "That isn't a valid tool file. {error}":
    "Ce n'est pas un fichier d'outil valide. {error}",
  "This file is too big to open in a tool (over {count} MB).":
    "Ce fichier est trop gros pour être ouvert dans un outil (plus de {count} Mo).",
  "Delete {name}?": "Supprimer {name}\u00a0?",
  "It goes from My files on all your devices. It isn't in {cloud} as it is here, so this can't be undone.":
    "Il disparaît de Mes fichiers sur tous vos appareils. Il n'est pas dans {cloud} tel qu'il est ici : c'est définitif.",
  "It goes from My files on all your devices and from {cloud}, where you can still get it back for 30 days.":
    "Il disparaît de Mes fichiers sur tous vos appareils et de {cloud}, où vous pouvez encore le récupérer pendant 30 jours.",
  "It goes from My files and from the Files app. This can't be undone.":
    "Il disparaît de Mes fichiers et de l'app Fichiers. C'est irréversible.",
  "It goes from this browser. This can't be undone.":
    "Il disparaît de ce navigateur. C'est irréversible.",
  "It goes from the folder on this computer. This can't be undone.":
    "Il disparaît du dossier sur cet ordinateur. C'est irréversible.",
  "Open in Library": "Ouvrir dans la Bibliothèque",
  "Open in {tool}": "Ouvrir dans {tool}",
  "Open in a new tab": "Ouvrir dans un nouvel onglet",
  "Download a copy": "Télécharger une copie",
  Rename: "Renommer",
  Move: "Déplacer",
  "New name": "Nouveau nom",
  "Move {name}": "Déplacer {name}",

  // files/MyFilesPage.tsx
  "Everything you save from Practice Lab, sorted into folders.":
    "Tout ce que vous enregistrez depuis Practice Lab, rangé dans des dossiers.",
  "This browser isn't letting Practice Lab keep files, so cloud storage such as Google Drive doesn't work here. That is usual in a private window: open Practice Lab in an ordinary one.":
    "Ce navigateur ne laisse pas Practice Lab garder des fichiers, donc le stockage en ligne, comme Google Drive, ne fonctionne pas ici. C'est habituel dans une fenêtre privée\u00a0: ouvrez Practice Lab dans une fenêtre normale.",
  "your cloud storage": "votre stockage en ligne",
  "Opening your files…": "Ouverture de vos fichiers…",
  "Everything you save from Practice Lab, sorted into folders. They're also in the Files app, under Practice Lab.":
    "Tout ce que vous enregistrez depuis Practice Lab, rangé dans des dossiers. Ils sont aussi dans l'app Fichiers, sous Practice Lab.",
  "The folders Practice Lab makes": "Les dossiers que crée Practice Lab",
  "Keep everything you save in Google Drive or Dropbox":
    "Gardez tout ce que vous enregistrez dans Google Drive ou Dropbox",
  "Keep everything you save in {cloud}":
    "Gardez tout ce que vous enregistrez dans {cloud}",
  "Connect it once. Every take, tool file, MIDI file and backup you save is then sorted into folders here and in a Practice Lab folder there, on every device you sign in on.":
    "Connectez-le une fois. Chaque prise, fichier d'outil, fichier MIDI et sauvegarde que vous enregistrez est ensuite rangé dans des dossiers ici et dans un dossier Practice Lab là-bas, sur chaque appareil où vous vous connectez.",
  "You're asked to allow it once. Practice Lab can't see anything else you keep there.":
    "On vous demande votre accord une fois. Practice Lab ne voit rien d'autre de ce que vous y gardez.",
  "You saved to {folder} before": "Vous enregistriez dans {folder} auparavant",
  "This browser has forgotten the folder, for example after clearing browsing data or on another computer. Browsers don't let a website keep a folder for you, so choose it again: pick {folder} in the window that opens, and Practice Lab carries on saving into the same Practice Lab folder.":
    "Ce navigateur a oublié le dossier, par exemple après avoir effacé les données de navigation ou sur un autre ordinateur. Les navigateurs ne laissent pas un site garder un dossier pour vous : choisissez-le à nouveau. Sélectionnez {folder} dans la fenêtre qui s'ouvre, et Practice Lab continue d'enregistrer dans le même dossier Practice Lab.",
  "Until you choose it, saves go to your Downloads folder.":
    "En attendant, vos enregistrements vont dans le dossier Téléchargements.",
  "Use a different folder": "Utiliser un autre dossier",
  "Keep everything you save in a folder on this computer":
    "Gardez tout ce que vous enregistrez dans un dossier sur cet ordinateur",
  "Pick a folder once: Documents works well. Practice Lab makes a Practice Lab folder inside it and sorts every take, tool file, MIDI file and backup you save into folders you can open any time in Finder or File Explorer.":
    "Choisissez un dossier une fois pour toutes\u00a0: Documents convient bien. Practice Lab y crée un dossier Practice Lab et range chaque prise, fichier d'outil, fichier MIDI et sauvegarde que vous enregistrez dans des dossiers que vous pouvez ouvrir à tout moment dans le Finder ou l'Explorateur de fichiers.",
  "Until you pick one, saves go to your Downloads folder as before.":
    "Tant que vous n'en choisissez pas, vos enregistrements vont dans Téléchargements, comme avant.",
  "Choose a folder": "Choisir un dossier",
  "Allow access to {folder}": "Autoriser l'accès à {folder}",
  "Your browser asks again after it restarts before Practice Lab can save to {folder}. Until then, saves go to your Downloads folder.":
    "Après un redémarrage, votre navigateur redemande l'accès avant que Practice Lab puisse enregistrer dans {folder}. En attendant, vos enregistrements vont dans Téléchargements.",
  "Allow access": "Autoriser l'accès",
  "Choose another folder": "Choisir un autre dossier",
  "The browser didn't allow it. Try again, or choose another folder.":
    "Le navigateur ne l'a pas autorisé. Réessayez ou choisissez un autre dossier.",
  "This browser saves each file to Downloads":
    "Ce navigateur enregistre chaque fichier dans Téléchargements",
  "Sign in to connect {cloud}": "Se connecter pour associer {cloud}",
  "Until then, each file you save is a download.":
    "D'ici là, chaque fichier que vous enregistrez est téléchargé.",
  "To connect {cloud}, update your browser. It takes Safari 26 (on an iPhone or iPad, iOS 26), Chrome or Edge 109, Firefox 111, or a later version.":
    "Pour connecter {cloud}, mettez votre navigateur à jour. Il faut Safari 26 (sur un iPhone ou un iPad, iOS 26), Chrome ou Edge 109, Firefox 111 ou une version plus récente.",
  "To keep everything you save organized in a folder you choose, open Practice Lab in Chrome or Edge on a computer. Everything else works the same here.":
    "Pour ranger tout ce que vous enregistrez dans un dossier de votre choix, ouvrez Practice Lab dans Chrome ou Edge sur un ordinateur. Tout le reste fonctionne pareil ici.",
  "My files is coming to this app":
    "Mes fichiers arrive bientôt dans cette app",
  "For now, files you save open in the share sheet, as before.":
    "Pour l'instant, les fichiers que vous enregistrez s'ouvrent dans le menu de partage, comme avant.",
  "Folder:": "Dossier\u00a0:",
  "Change folder": "Changer de dossier",
  "The files stay in {folder} on this computer. New saves go to My files in this browser and to {cloud}.":
    "Les fichiers restent dans {folder} sur cet ordinateur. Vos nouveaux enregistrements iront dans Mes fichiers dans ce navigateur et dans {cloud}.",
  "The files stay in {folder} on this computer. New saves go to your Downloads folder until you choose a folder again.":
    "Les fichiers restent dans {folder} sur cet ordinateur. Vos nouveaux enregistrements iront dans Téléchargements jusqu'à ce que vous choisissiez à nouveau un dossier.",
  "Stop using": "Ne plus utiliser",
  "Practice Lab can't open {folder} any more. It may have been moved or deleted.":
    "Practice Lab ne peut plus ouvrir {folder}. Il a peut-être été déplacé ou supprimé.",
  "Your files couldn't be listed.":
    "Impossible d'afficher la liste de vos fichiers.",
  "That folder couldn't be made. Try again.":
    "Ce dossier n'a pas pu être créé. Réessayez.",
  "Adding…": "Ajout…",
  "Add files": "Ajouter des fichiers",
  "New folder": "Nouveau dossier",
  "Folder name": "Nom du dossier",
  "Folder name, inside {folder}": "Nom du dossier, dans {folder}",
  "Make folder": "Créer le dossier",
  "or drop files here: each goes in the folder for its kind.":
    "ou déposez des fichiers ici : chacun va dans le dossier de son type.",
  "or drop files here, into {folder}.":
    "ou déposez des fichiers ici, dans {folder}.",
  "Search your files": "Rechercher dans vos fichiers",
  Name: "Nom",
  "{count} files found": {
    one: "{count} fichier trouvé",
    other: "{count} fichiers trouvés",
  },
  "No file matches that.": "Aucun fichier ne correspond.",
  "Nothing saved yet": "Rien d'enregistré pour l'instant",
  "When you save a take, a tool file, a MIDI file or a backup, it comes here, sorted into folders.":
    "Quand vous enregistrez une prise, un fichier d'outil, un fichier MIDI ou une sauvegarde, il arrive ici, rangé dans des dossiers.",
  "When you save a take, a tool file, a MIDI file or a backup, it goes into this folder, sorted into folders.":
    "Quand vous enregistrez une prise, un fichier d'outil, un fichier MIDI ou une sauvegarde, il va dans ce dossier, rangé dans des sous-dossiers.",
  Folders: "Dossiers",
  Empty: "Vide",
  "{count} files": { one: "{count} fichier", other: "{count} fichiers" },
  Recent: "Récents",
  Files: "Fichiers",
  "This folder is empty.": "Ce dossier est vide.",
  Folder: "Dossier",
  "Added {name} to {folder}.": "{name} ajouté à {folder}.",
  "Added {count} files.": {
    one: "{count} fichier ajouté.",
    other: "{count} fichiers ajoutés.",
  },
  "{names} couldn't be added.": "{names} n'a pas pu être ajouté.",

  // files/MyFilesRow.tsx
  "Takes, tool files and backups you save":
    "Prises, fichiers d'outils et sauvegardes que vous enregistrez",

  // files/SavedToast.tsx
  "Saved to My files": "Enregistré dans Mes fichiers",
  "Saved to {folder}": "Enregistré dans {folder}",
  Show: "Afficher",
  "{name} couldn't be saved in My files":
    "{name} n'a pas pu être enregistré dans Mes fichiers",
  "The share sheet opened instead.":
    "Le menu de partage s'est ouvert à la place.",
  "It was downloaded instead.": "Il a été téléchargé à la place.",
  "Keep what you save in your Google Drive?":
    "Garder ce que vous enregistrez dans votre Google Drive\u00a0?",
  "Your files are then on every device you sign in on. Google asks you once; Practice Lab sees only the files it saves there.":
    "Vos fichiers sont alors sur chaque appareil où vous vous connectez. Google vous le demande une fois\u00a0; Practice Lab ne voit que les fichiers qu'il y enregistre.",
  "Downloaded {name}": "{name} téléchargé",
  "It's in your Downloads folder. Connect your own cloud storage, and it goes there too, with what you save from now on.":
    "Il est dans ton dossier Téléchargements. Connecte ton propre stockage en ligne et il y ira aussi, avec ce que tu enregistreras désormais.",
  "{count} files were removed from this browser.": {
    one: "{count} fichier a été supprimé de ce navigateur.",
    other: "{count} fichiers ont été supprimés de ce navigateur.",
  },
  "Nothing was removed.": "Rien n'a été supprimé.",
  "The files couldn't all be removed.":
    "Les fichiers n'ont pas tous pu être supprimés.",
  "Remove from this browser": "Supprimer de ce navigateur",
  Keep: "Conserver",
  "Keep everything you save in one organized folder on this computer.":
    "Gardez tout ce que vous enregistrez dans un dossier bien rangé sur cet ordinateur.",

  // files/account-files.ts
  "Your account wasn't deleted: we couldn't check for files that are only in this browser. Reload the page and try again.":
    "Votre compte n'a pas été supprimé : nous n'avons pas pu vérifier s'il y a des fichiers qui sont seulement dans ce navigateur. Rechargez la page et réessayez.",
  "{count} files are only in this browser, not in your cloud storage. Download or delete them in My files first, then delete your account.":
    {
      one: "{count} fichier est uniquement dans ce navigateur, pas dans votre stockage en ligne. Téléchargez-le ou supprimez-le d'abord dans Mes fichiers, puis supprimez votre compte.",
      other:
        "{count} fichiers sont uniquement dans ce navigateur, pas dans votre stockage en ligne. Téléchargez-les ou supprimez-les d'abord dans Mes fichiers, puis supprimez votre compte.",
    },

  // files/cloud-name.ts
  "Google Drive": "Google Drive",

  // files/directory-store.ts
  "That folder isn't there any more.": "Ce dossier n'existe plus.",

  // files/layout.ts
  Recordings: "Enregistrements",
  "Sheet music & MIDI": "Partitions et MIDI",
  "Notes & data": "Notes et données",
  Tools: "Outils",
  Backups: "Sauvegardes",
  Other: "Autres",
  "Your audio": "Vos fichiers audio",

  // files/native-store.ts
  "That file is too big to save from the app (over 512 MB).":
    "Ce fichier est trop volumineux pour être enregistré depuis l'app (plus de 512\u00a0Mo).",
  "That file couldn't be read.": "Ce fichier n'a pas pu être lu.",

  // files/pick.tsx
  "audio files": "fichiers audio",
  "video files": "fichiers vidéo",
  "image files": "fichiers d'image",
  "text files": "fichiers texte",
  "Open a file": "Ouvrir un fichier",
  "Opens {types}": "Ouvre {types}",
  "From this device…": "Depuis cet appareil…",
  "From My files": "Depuis Mes fichiers",
  "Your browser wants your OK again before Practice Lab opens {folder}.":
    "Votre navigateur redemande votre accord avant que Practice Lab ouvre {folder}.",
  "The browser didn't allow it. Try again.":
    "Le navigateur ne l'a pas autorisé. Réessayez.",
  "My files isn't set up in this browser.":
    "Mes fichiers n'est pas configuré dans ce navigateur.",
  "Your files couldn't be listed. Try again.":
    "Impossible d'afficher vos fichiers. Réessayez.",
  "No files this can open yet": "Aucun fichier à ouvrir pour l'instant",
  "Nothing in My files is a kind this opens ({types}). Add one on the My files page, or open one from this device.":
    "Rien dans Mes fichiers n'est d'un type que ceci ouvre ({types}). Ajoutez-en un sur la page Mes fichiers, ou ouvrez-en un depuis cet appareil.",
  "Nothing in My files is a kind this opens. Add one on the My files page, or open one from this device.":
    "Rien dans Mes fichiers n'est d'un type que ceci ouvre. Ajoutez-en un sur la page Mes fichiers, ou ouvrez-en un depuis cet appareil.",
  "My files is empty. Add files on the My files page.":
    "Mes fichiers est vide. Ajoutez des fichiers sur la page Mes fichiers.",
  "Files you can open": "Fichiers que vous pouvez ouvrir",

  // files/store.ts
  "“{name}” can't be used as a name.":
    "«\u00a0{name}\u00a0» ne peut pas servir de nom.",

  // files/sync/drive-files.ts
  "{cloud} is connected. What you save now goes there too, on every device you sign in on.":
    "{cloud} est connecté. Ce que vous enregistrez y va désormais aussi, sur chaque appareil où vous vous connectez.",
  "{cloud} wasn't connected. Nothing changed.":
    "{cloud} n'a pas été connecté. Rien n'a changé.",
  "{cloud} didn't get your OK for Practice Lab's files, so nothing was connected. Try again, and press Allow or Continue there.":
    "{cloud} n'a pas reçu votre accord pour les fichiers de Practice Lab, donc rien n'a été connecté. Réessayez et appuyez sur Autoriser ou Continuer là-bas.",
  "That took too long, or it was started with another account. Try again.":
    "Cela a pris trop de temps, ou a été commencé avec un autre compte. Réessayez.",
  "{cloud} couldn't be connected. Try again.":
    "Impossible de connecter {cloud}. Réessayez.",
  "{count} files stay in this browser": {
    one: "{count} fichier reste dans ce navigateur",
    other: "{count} fichiers restent dans ce navigateur",
  },
  "They aren't in {cloud} yet. Sign in here again to add them. Removing them can't be undone.":
    {
      one: "Il n'est pas encore dans {cloud}. Reconnectez-vous ici pour l'y ajouter. Sa suppression est définitive.",
      other:
        "Ils ne sont pas encore dans {cloud}. Reconnectez-vous ici pour les y ajouter. Leur suppression est définitive.",
    },
  "{cloud} couldn't be reached, so some may not be there yet. Sign in here again to bring them up to date. Removing them can't be undone.":
    {
      one: "{cloud} était injoignable\u00a0: il n'y est peut-être pas encore. Reconnectez-vous ici pour le mettre à jour. Sa suppression est définitive.",
      other:
        "{cloud} était injoignable\u00a0: certains n'y sont peut-être pas encore. Reconnectez-vous ici pour les mettre à jour. Leur suppression est définitive.",
    },
  "They're from another account you connected before, so these may be the only copies. They're in My files when you sign in here again. Removing them can't be undone.":
    {
      one: "Il vient d'un autre compte connecté auparavant\u00a0: c'est peut-être la seule copie. Vous la retrouverez dans Mes fichiers en vous reconnectant ici. Sa suppression est définitive.",
      other:
        "Ils viennent d'un autre compte connecté auparavant\u00a0: ce sont peut-être les seules copies. Vous les retrouverez dans Mes fichiers en vous reconnectant ici. Leur suppression est définitive.",
    },
  "{cloud} isn't connected, so these may be the only copies. They're in My files when you sign in here again. Removing them can't be undone.":
    {
      one: "{cloud} n'est pas connecté\u00a0: c'est peut-être la seule copie. Vous la retrouverez dans Mes fichiers en vous reconnectant ici. Sa suppression est définitive.",
      other:
        "{cloud} n'est pas connecté\u00a0: ce sont peut-être les seules copies. Vous les retrouverez dans Mes fichiers en vous reconnectant ici. Leur suppression est définitive.",
    },
  "{cloud} is connected. Open My files to choose whether the files you already have go there too.":
    "{cloud} est connecté. Ouvrez Mes fichiers pour choisir si les fichiers que vous avez déjà y vont aussi.",
  "{name} was changed in two places. Both are in My files; the one from here is now {kept}.":
    "{name} a été modifié à deux endroits. Les deux versions sont dans Mes fichiers\u00a0; celle d'ici s'appelle maintenant {kept}.",
  "{count} files went from {cloud} at once. The copies here were kept.": {
    one: "{count} fichier a disparu d'un coup de {cloud}. La copie d'ici a été gardée.",
    other:
      "{count} fichiers ont disparu d'un coup de {cloud}. Les copies d'ici ont été gardées.",
  },

  // files/usePick.ts
  "That folder couldn't be used. Try another one.":
    "Ce dossier n'a pas pu être utilisé. Essayez-en un autre.",

  // guides/GuidesPage.tsx
  "By {site}. Updated {date}.": "Par {site}. Mis à jour le {date}.",

  // guides/messages.ts
  "Learn how to build a custom practice tool, turn lesson notes into timed drills, and schedule your music practice with routines and the calendar.":
    "Apprenez à créer un outil d'exercice sur mesure, à transformer vos notes de cours en exercices chronométrés et à organiser votre travail musical avec des routines et le calendrier.",
  "How Practice Lab fits together": "Comment Practice Lab s'articule",
  "Tools, then routines, then practice.":
    "Des outils, puis des routines, puis la pratique.",
  "How do I use the practice tools?":
    "Comment utiliser les outils d'exercice\u00a0?",
  "Words we use": "Nos mots",
  "For developers": "Pour les développeurs",
  "More guides": "Autres guides",
  "Guide not found | Practice Lab": "Guide introuvable | Practice Lab",
  "Guide not found": "Guide introuvable",
  "All guides": "Tous les guides",
  "Build a practice tool": "Créer un outil d'exercice",
  "Describe what you want to work on and get a working tool in about a minute.":
    "Décrivez ce que vous voulez travailler et obtenez un outil qui fonctionne en une minute environ.",
  'On the [Library](/), describe it in a sentence under *Build your own music tool*: "a metronome that drops out every fourth bar", "flashcards for notes on the bass clef up to two ledger lines", "trade fours with me over a blues in F".':
    "Dans la [Bibliothèque](/), décrivez-le en une phrase sous *Créez votre propre outil musical*\u00a0: «\u00a0un métronome qui se tait une mesure sur quatre\u00a0», «\u00a0des cartes mémoire pour les notes en clé de fa jusqu'à deux lignes supplémentaires\u00a0», «\u00a0échange des phrases de quatre mesures avec moi sur un blues en F\u00a0».",
  "Press **Build tool**. Free AI tool builds need an account: sign in to use the free hosted AI allowance when available. Without signing in, add your own OpenRouter key. You can buy credits in [Plan & billing](/settings#billing) or add your own OpenRouter key in [AI settings](/settings#ai). Under *Options* you can pick the model and how hard it thinks, when you pay with your own key or credits.":
    "Appuyez sur **Créer l'outil**. Créer des outils avec l'IA gratuite demande un compte\u00a0: connectez-vous pour utiliser le quota d'IA hébergée gratuite quand il est disponible. Sans vous connecter, ajoutez votre propre clé OpenRouter. Vous pouvez acheter des crédits dans [Forfait et facturation](/settings#billing) ou ajouter votre propre clé OpenRouter dans les [réglages de l'IA](/settings#ai). Sous *Options*, vous pouvez choisir le modèle et à quel point il réfléchit, quand vous payez avec votre clé ou vos crédits.",
  'The tool opens in the Workshop. Try it. If it isn\'t right, describe the change ("make the clicks louder, add a tempo slider") and press **Change this tool**. Then press **Keep change**, or **Undo** to go back.':
    "L'outil s'ouvre dans le Workshop. Essayez-le. S'il ne convient pas, décrivez le changement («\u00a0clics plus forts, ajoute un curseur de tempo\u00a0») et appuyez sur **Change this tool**. Puis appuyez sur **Keep change**, ou sur **Annuler** pour revenir en arrière.",
  "If a tool shows an error, it goes back to the AI for up to two automatic fixes, or press **Fix with AI** in its console.":
    "Si un outil affiche une erreur, il repart vers l'IA pour jusqu'à deux corrections automatiques, ou appuyez sur **Fix with AI** dans sa console.",
  "Not sure what to ask for? Start from one of the ready-made templates (metronomes, ear training, rhythm, sight-reading, theory, play-along) and press **Customize with AI**.":
    "Vous ne savez pas quoi demander\u00a0? Partez d'un des modèles tout prêts (métronomes, entraînement de l'oreille, rythme, déchiffrage, théorie, accompagnement) et appuyez sur **Personnaliser avec l'IA**.",
  "Practice with routines and the calendar":
    "S'exercer avec les routines et le calendrier",
  "Put drills in order with timers and goals, plan them on days, and see what you did.":
    "Mettez des exercices dans l'ordre avec minuteurs et objectifs, planifiez-les sur des jours et voyez ce que vous avez fait.",
  "A **routine** is a list of drills. Each drill is a tool opened for a set number of minutes, with a goal and, when the tool has them, preset settings (tempo, level, which intervals).":
    "Une **routine** est une liste d'exercices. Chaque exercice est un outil ouvert pendant un nombre de minutes donné, avec un objectif et, si l'outil en a, des réglages prédéfinis (tempo, niveau, quels intervalles).",
  "On the [Calendar](/calendar), start the 10-minute warm-up, make a routine from scratch, or turn a lesson's plan into one.":
    "Dans le [Calendrier](/calendar), lancez l'échauffement de 10 minutes, créez une routine de zéro ou transformez le plan d'un cours en routine.",
  "**Start** walks through the drills with a timer. A chime says time's up; you decide when to move on.":
    "**Commencer** enchaîne les exercices avec un minuteur. Un carillon annonce la fin du temps\u00a0; c'est vous qui décidez quand passer au suivant.",
  "The **recap** shows time spent and what each tool reported, and asks where to pick up next time. The calendar shows that note next time.":
    "Le **bilan** montre le temps passé et ce que chaque outil a relevé, et vous demande où reprendre la prochaine fois. Le calendrier vous montre cette note la fois suivante.",
  'Drag routines onto days to plan a week, or ask the practice planner ("I have a recital in three weeks"). Nothing changes until you accept its suggestions.':
    "Faites glisser des routines sur des jours pour planifier une semaine, ou demandez au planificateur («\u00a0j'ai une audition dans trois semaines\u00a0»). Rien ne change tant que vous n'acceptez pas ses suggestions.",
  "Quizzes remember what you missed and bring those items back in later sessions about half the time. Each drill can turn this off.":
    "Les quiz retiennent ce que vous avez raté et le font revenir dans les séances suivantes environ une fois sur deux. Chaque exercice peut désactiver cette option.",
  "How to practice with a metronome that drops out":
    "Comment s'exercer avec un métronome qui se tait",
  "Use silent bars to check whether you keep a steady beat, then make the gaps longer as your timing improves.":
    "Utilisez des mesures silencieuses pour vérifier que vous gardez un tempo stable, puis allongez les silences à mesure que votre mise en place s'améliore.",
  "How do I set up a gap click?": "Comment régler un clic avec silences\u00a0?",
  "Open the [metronome](/practice/online-metronome) and set **Go silent** to 2 bars in 4. If the gap feels too long, choose 1 bar in 4. Pick a comfortable tempo and repeat a short phrase or clap quarter notes through the silence.":
    "Ouvrez le [métronome](/practice/online-metronome) et réglez **Go silent** sur 2 mesures sur 4. Si le silence vous paraît trop long, choisissez 1 mesure sur 4. Choisissez un tempo confortable et répétez une courte phrase ou frappez des noires dans vos mains pendant le silence.",
  "How can I tell if I rushed or slowed down?":
    "Comment savoir si j'ai pressé ou ralenti\u00a0?",
  "Listen for the first click after the gap. If you expected the downbeat before it sounded, you rushed. If it sounded before you expected it, you slowed down. Keep counting through the gap and try again with the same settings.":
    "Écoutez le premier clic après le silence. Si vous attendiez le premier temps avant qu'il ne sonne, vous avez pressé. S'il a sonné avant que vous ne l'attendiez, vous avez ralenti. Continuez à compter pendant le silence et réessayez avec les mêmes réglages.",
  "Can I do this in two minutes?": "Peut-on le faire en deux minutes\u00a0?",
  "Set **80 BPM** and **Go silent** to 2 bars in 4, then press Play. Clap or play quarter notes for the two bars of clicks and keep going through the two silent bars. Check where you land when the click returns. Repeat three times, then try the same drill with a short phrase from a song you're learning.":
    "Réglez **80 BPM** et **Go silent** sur 2 mesures sur 4, puis appuyez sur Play. Frappez dans vos mains ou jouez des noires pendant les deux mesures de clics et continuez pendant les deux mesures silencieuses. Regardez où vous tombez quand le clic revient. Répétez trois fois, puis essayez le même exercice avec une courte phrase d'un morceau que vous apprenez.",
  "To see how early or late you are in milliseconds, use [Groove Pads](/practice/online-drum-machine): let the band drop out, and keep pressing **Tap the beat** until it comes back.":
    "Pour voir en millisecondes de combien vous êtes en avance ou en retard, utilisez [Groove Pads](/practice/online-drum-machine)\u00a0: laissez le groupe se taire et continuez d'appuyer sur **Tap the beat** jusqu'à son retour.",
  "Can the metronome drop beats at random?":
    "Le métronome peut-il sauter des temps au hasard\u00a0?",
  "Yes. Under **Go silent**, choose 1 beat in 10, 1 beat in 4 or half the beats. The first beat of every bar always stays; any of the others can go missing, so you can't lean on the next click. Start with 1 beat in 10 at a tempo that feels easy, or [open it with 1 beat in 4 missing](/practice/online-metronome?settings=eyJzaWxlbnRCZWF0cyI6IjAuMjUifQ).":
    "Oui. Sous **Go silent**, choisissez 1 temps sur 10, 1 temps sur 4 ou la moitié des temps. Le premier temps de chaque mesure reste toujours\u00a0; n'importe quel autre peut manquer, vous ne pouvez donc pas vous reposer sur le clic suivant. Commencez par 1 temps sur 10 à un tempo facile, ou [ouvrez-le avec 1 temps sur 4 en moins](/practice/online-metronome?settings=eyJzaWxlbnRCZWF0cyI6IjAuMjUifQ).",
  "When should I make it harder?":
    "Quand rendre l'exercice plus difficile\u00a0?",
  "Once you land with the click three times in a row, choose a longer gap, up to 4 bars in 8. When you can hold the pulse through it, turn on **Speed up** to build up to your target tempo.":
    "Quand vous tombez avec le clic trois fois de suite, choisissez un silence plus long, jusqu'à 4 mesures sur 8. Quand vous tenez la pulsation pendant ce silence, activez **Speed up** pour monter peu à peu jusqu'à votre tempo cible.",
  "Send a student an exercise that is already set up":
    "Envoyer à un élève un exercice déjà réglé",
  "Choose the tempo and settings, copy one link, and your student opens exactly that. No account needed.":
    "Choisissez le tempo et les réglages, copiez un lien, et votre élève ouvre exactement cela. Sans compte.",
  "Every ready-made tool with settings can open the way you set it. Your student opens the link on a phone, tablet or computer and starts. Neither of you needs an account.":
    "Tout outil prêt à l'emploi qui a des réglages peut s'ouvrir comme vous l'avez réglé. Votre élève ouvre le lien sur un téléphone, une tablette ou un ordinateur et commence. Aucun de vous n'a besoin d'un compte.",
  "How do I make the link?": "Comment créer le lien\u00a0?",
  "Open a tool, such as the [metronome](/practice/online-metronome), and press **Share**.":
    "Ouvrez un outil, par exemple le [métronome](/practice/online-metronome), et appuyez sur **Partager**.",
  "Turn on **Choose settings for the link** and set the exercise there: the tempo, for example, or how many bars go silent. The link carries only the settings listed there, as you choose them there, not what is set in the tool at that moment.":
    "Activez **Choisir les réglages du lien** et réglez-y l'exercice\u00a0: le tempo, par exemple, ou le nombre de mesures silencieuses. Le lien contient seulement les réglages affichés là, tels que vous les y choisissez, et non ce qui est réglé dans l'outil à ce moment.",
  "Press **Copy link** and send it in a message, an email or your lesson notes.":
    "Appuyez sur **Copier le lien** et envoyez-le dans un message, un e-mail ou vos notes de cours.",
  "Which exercises can I send right now?":
    "Quels exercices puis-je envoyer tout de suite\u00a0?",
  "Open one of these, try it, then copy its address.":
    "Ouvrez l'un d'eux, essayez-le, puis copiez son adresse.",
  "[Keep the beat through two silent bars](/practice/online-metronome?settings=eyJzaWxlbnRCYXJzIjoiMi0yIn0): two bars of clicks, two bars of nothing.":
    "[Gardez la pulsation pendant deux mesures silencieuses](/practice/online-metronome?settings=eyJzaWxlbnRCYXJzIjoiMi0yIn0)\u00a0: deux mesures de clics, deux mesures de silence.",
  "[Read and tap quarters and eighths](/practice/rhythm-reading-practice?settings=eyJicG0iOjYwfQ) at 60 BPM, with each tap marked early, late or on time.":
    "[Lisez et tapez des noires et des croches](/practice/rhythm-reading-practice?settings=eyJicG0iOjYwfQ) à 60 BPM, chaque frappe étant marquée en avance, en retard ou en place.",
  "[Name notes on the bass clef](/practice/note-reading-practice?settings=eyJjbGVmIjoiYmFzcyJ9), one at a time.":
    "[Nommez les notes en clé de fa](/practice/note-reading-practice?settings=eyJjbGVmIjoiYmFzcyJ9), une à la fois.",
  "[Hear seconds and thirds](/practice/interval-ear-training?settings=eyJmb2N1cyI6InNtYWxsIn0), each going up from a different starting note.":
    "[Reconnaissez secondes et tierces](/practice/interval-ear-training?settings=eyJmb2N1cyI6InNtYWxsIn0), en montant, avec une note de départ qui change.",
  "[Play Ode to Joy from the bass clef](/practice/sight-reading-practice?settings=eyJ0dW5lIjoib2RlLWJhc3MiLCJ0aW1pbmciOiJmcmVlIn0) at any pace, while the microphone checks the notes.":
    "[Jouez l'Hymne à la joie en clé de fa](/practice/sight-reading-practice?settings=eyJ0dW5lIjoib2RlLWJhc3MiLCJ0aW1pbmciOiJmcmVlIn0) à votre allure, pendant que le micro vérifie les notes.",
  "What does my student see?": "Que voit mon élève\u00a0?",
  "The tool, with a line that says it was opened with shared settings. The same link works every day, and **Use my own settings** goes back to theirs.":
    "L'outil, avec une ligne indiquant qu'il a été ouvert avec des réglages partagés. Le même lien fonctionne tous les jours, et **Utiliser mes propres réglages** revient aux siens.",
  "Will I know if they did it?": "Saurai-je si l'exercice a été fait\u00a0?",
  "No, the link doesn't report back to you. Ask for something you can check at the next lesson: the fastest tempo that stayed steady, or the bar where the beat slipped.":
    "Non, le lien ne vous transmet rien. Demandez quelque chose que vous pourrez vérifier au prochain cours\u00a0: le tempo le plus rapide tenu sans fléchir, ou la mesure où la pulsation s'est décalée.",
  "How to play 3 against 2 with both hands":
    "Comment jouer 3 contre 2 à deux mains",
  "Learn it as one rhythm, count six, then put your hands together slowly. The same way works for 4 against 3.":
    "Apprenez-le comme un seul rythme, comptez jusqu'à six, puis réunissez les mains lentement. La même méthode marche pour 4 contre 3.",
  "In 3 against 2, one hand plays three even notes in the time the other plays two. It feels hard while you try to hear two rhythms at once. Learn it first as a single rhythm shared between your hands.":
    "Dans le 3 contre 2, une main joue trois notes égales pendant que l'autre en joue deux. Cela paraît difficile tant qu'on essaie d'entendre deux rythmes à la fois. Apprenez-le d'abord comme un seul rythme partagé entre les mains.",
  "How do I count 3 against 2?": "Comment compter 3 contre 2\u00a0?",
  "Count a slow, even **1 2 3 4 5 6**. The hand with three notes plays on 1, 3 and 5. The hand with two plays on 1 and 4. So you play both hands together, then three, two, three: long, short, short, long.":
    "Comptez lentement et régulièrement **1 2 3 4 5 6**. La main qui a trois notes joue sur 1, 3 et 5. La main qui en a deux joue sur 1 et 4. Vous jouez donc les deux mains ensemble, puis la main de trois, celle de deux, celle de trois\u00a0: long, court, court, long.",
  "How do I practice it with both hands?":
    "Comment le travailler à deux mains\u00a0?",
  "Open the [polyrhythm trainer with both voices on](/practice/polyrhythm-trainer?settings=eyJicG0iOjUwLCJwbGF5IjoiYm90aCJ9) at 50 BPM and press Play. Listen to the first cycle.":
    "Ouvrez l'[entraîneur de polyrythmies avec les deux voix](/practice/polyrhythm-trainer?settings=eyJicG0iOjUwLCJwbGF5IjoiYm90aCJ9) à 50 BPM et appuyez sur Play. Écoutez le premier cycle.",
  "Tap the high voice, which has three, with your left hand (**F** on a computer) and the low voice, which has two, with your right (**J**). Each tap tells you if it was early or late.":
    "Tapez la voix aiguë, qui a trois notes, de la main gauche (**F** sur un ordinateur) et la voix grave, qui en a deux, de la droite (**J**). Chaque frappe vous dit si elle était en avance ou en retard.",
  "If it falls apart, choose one voice under **You play** and let the tool play the other. Do that for each hand, then go back to both.":
    "Si tout s'écroule, choisissez une seule voix sous **You play** et laissez l'outil jouer l'autre. Faites-le pour chaque main, puis revenez aux deux.",
  "When a few cycles in a row score 90 or more, raise the tempo a little.":
    "Quand plusieurs cycles de suite atteignent 90 points ou plus, augmentez un peu le tempo.",
  "Choose **2 against 3** to swap, so that your other hand has the three.":
    "Choisissez **2 against 3** pour inverser, afin que l'autre main ait les trois notes.",
  "How do I play 4 against 3?": "Comment jouer 4 contre 3\u00a0?",
  "The same way, counting twelve. The hand with four notes plays on 1, 4, 7 and 10, and the hand with three on 1, 5 and 9. [Open 4 against 3](/practice/polyrhythm-trainer?settings=eyJyYXRpbyI6IjQ6MyIsImJwbSI6NDAsInBsYXkiOiJib3RoIn0) at 40 BPM and learn it one hand at a time.":
    "De la même façon, en comptant jusqu'à douze. La main qui a quatre notes joue sur 1, 4, 7 et 10, celle qui en a trois sur 1, 5 et 9. [Ouvrez 4 contre 3](/practice/polyrhythm-trainer?settings=eyJyYXRpbyI6IjQ6MyIsImJwbSI6NDAsInBsYXkiOiJib3RoIn0) à 40 BPM et apprenez-le une main à la fois.",
  "Where will I use it?": "Où vais-je m'en servir\u00a0?",
  "In piano music such as Debussy's Arabesque No. 1, where triplets in the right hand run over eighth notes in the left, and anywhere you want a triplet feel over a straight beat.":
    "Dans la musique pour piano, comme l'Arabesque nº 1 de Debussy, où les triolets de la main droite courent sur les croches de la gauche, et partout où vous voulez une sensation de triolet sur une pulsation binaire.",
  "How to solo over your own chord changes":
    "Comment improviser sur vos propres accords",
  "Type the chords you're working on, let a band play them at your tempo, and practice landing on the right notes.":
    "Saisissez les accords que vous travaillez, laissez un groupe les jouer à votre tempo et entraînez-vous à arriver sur les bonnes notes.",
  "A backing track helps most when it has your chords in it. Enter the changes you're working on, and bass, drums and chords play them slowly.":
    "Un accompagnement aide surtout quand il contient vos accords. Saisissez la grille que vous travaillez\u00a0: la basse, la batterie et les accords la jouent lentement.",
  "Open [Chord Play-Along](/practice/chord-progression-play-along) and press **Clear**. For Dm7 G7 Cmaj7, press **D**, **Minor**, **Dm7** and **Next chord**, then **G**, **G7** and **Next chord**, then **C** and **Cmaj7**. Or press **Type** and write them: `Dm7 G7 Cmaj7`.":
    "Ouvrez l'[accompagnement d'accords](/practice/chord-progression-play-along) et appuyez sur **Clear**. Pour Dm7 G7 Cmaj7, appuyez sur **D**, **Minor**, **Dm7** et **Next chord**, puis sur **G**, **G7** et **Next chord**, puis sur **C** et **Cmaj7**. Ou appuyez sur **Type** et écrivez-les\u00a0: `Dm7 G7 Cmaj7`.",
  "Choose a groove under **Band**, and a tempo slow enough to say each chord's name before it arrives. Press Play.":
    "Choisissez un groove sous **Band** et un tempo assez lent pour dire le nom de chaque accord avant qu'il n'arrive. Appuyez sur Play.",
  "Under **Show**, choose the scale on piano or guitar to see the notes that fit each chord.":
    "Sous **Show**, choisissez la gamme au piano ou à la guitare pour voir les notes qui vont avec chaque accord.",
  "What should I practice first?": "Que travailler en premier\u00a0?",
  "**Landing notes.** Play only the third of each chord, on beat one: F on Dm7, B on G7, E on Cmaj7. Your line should tell a listener which chord it is, even without the band.":
    "**Les notes cibles.** Jouez seulement la tierce de chaque accord, sur le premier temps\u00a0: F sur Dm7, B sur G7, E sur Cmaj7. Votre ligne devrait faire entendre l'accord, même sans le groupe.",
  "**One rhythm.** Keep one short rhythm and change only the notes as the chords move.":
    "**Un seul rythme.** Gardez un rythme court et ne changez que les notes quand les accords changent.",
  "**The hard spot.** Press **Loop bars**, then the first and last bar of the change that trips you up.":
    "**Le passage difficile.** Appuyez sur **Loop bars**, puis sur la première et la dernière mesure de l'enchaînement qui vous fait trébucher.",
  "How do I take it through all 12 keys?":
    "Comment le travailler dans les 12 tonalités\u00a0?",
  "In the tool's settings, under **Each time through**, set **Change key** to go up a 4th each time. [Open a ii–V–I that does this](/practice/chord-progression-play-along?settings=eyJwcm9ncmVzc2lvbiI6IkRtNyBHNyBDbWFqNyBDbWFqNyIsImRydW1zIjoic3dpbmciLCJrZXlzIjoiNSIsImJhc3MiOiJ3YWxraW5nIn0).":
    "Dans les réglages de l'outil, sous **Each time through**, réglez **Change key** pour monter d'une quarte à chaque fois. [Ouvrez un ii–V–I qui le fait](/practice/chord-progression-play-along?settings=eyJwcm9ncmVzc2lvbiI6IkRtNyBHNyBDbWFqNyBDbWFqNyIsImRydW1zIjoic3dpbmciLCJrZXlzIjoiNSIsImJhc3MiOiJ3YWxraW5nIn0).",
  "How to slow down and loop part of a song":
    "Comment ralentir et mettre en boucle un passage d'une chanson",
  "Open a recording in your browser, loop the hard bars, slow them down without changing the pitch, and work back up to full speed.":
    "Ouvrez un enregistrement dans votre navigateur, mettez en boucle les mesures difficiles, ralentissez-les sans changer la hauteur, puis revenez peu à peu à la vitesse d'origine.",
  "Learning a part from a recording goes faster when you hear a few bars again and again, slowly. [Song Studio](/practice/song-chords-tempo-key-score) does that with an audio file you have, and finds the bars for you.":
    "Apprendre une partie d'après un enregistrement va plus vite quand on entend quelques mesures plusieurs fois de suite, lentement. [Song Studio](/practice/song-chords-tempo-key-score) le fait avec un fichier audio que vous avez, et trouve les mesures pour vous.",
  "How do I loop the hard part?":
    "Comment mettre en boucle le passage difficile\u00a0?",
  "Press **Open a song** and choose a file. It listens for a few seconds and writes the chords bar by bar.":
    "Appuyez sur **Open a song** et choisissez un fichier. L'outil écoute quelques secondes et écrit les accords mesure par mesure.",
  "Press **Chords**. On that page Play plays your recording. On the lead sheet and the full score, choose **The recording** to hear it instead of the written notes.":
    "Appuyez sur **Chords**. Sur cette page, Play joue votre enregistrement. Sur la grille avec mélodie et sur la partition complète, choisissez **The recording** pour l'entendre à la place des notes écrites.",
  "Under **Loop**, choose 1, 2, 4 or 8 bars, or this section. Then press the bar where the loop should start.":
    "Sous **Loop**, choisissez 1, 2, 4 ou 8 mesures, ou la section en cours. Appuyez ensuite sur la mesure où la boucle doit commencer.",
  "Under **Speed**, start at 50% or 60%. The pitch stays the same, so you can play along in tune.":
    "Sous **Speed**, commencez à 50\u00a0% ou 60\u00a0%. La hauteur ne change pas, vous pouvez donc jouer en même temps et rester juste.",
  "How slow should I start?": "À quelle vitesse commencer\u00a0?",
  "Slow enough to play the loop three times in a row without a mistake. Then go up one step: 60%, 70%, 75%, 80%, 90%, 100%. If a step falls apart, go back one and make the loop shorter.":
    "Assez lentement pour jouer la boucle trois fois de suite sans faute. Montez ensuite d'un cran\u00a0: 60\u00a0%, 70\u00a0%, 75\u00a0%, 80\u00a0%, 90\u00a0%, 100\u00a0%. Si vous n'y arrivez plus, revenez au cran précédent et raccourcissez la boucle.",
  "What if the bars are in the wrong place?":
    "Et si les mesures sont mal placées\u00a0?",
  "A computer can't always tell 60 beats a minute from 120, or where a bar starts. Press **Fix timing** and choose half or double tempo, or move the bar line. The fix is kept for that song.":
    "Un ordinateur ne distingue pas toujours 60 battements par minute de 120, et ne sait pas toujours où commence une mesure. Appuyez sur **Fix timing** et choisissez la moitié ou le double du tempo, ou déplacez la barre de mesure. La correction est gardée pour cette chanson.",
  "Can I change the key?": "Puis-je changer la tonalité\u00a0?",
  "Yes. **Key** moves the recording up or down by as many as 6 semitones, so you can play it where it suits your voice or instrument. The chords on the page are estimates: check them by ear.":
    "Oui. **Key** transpose l'enregistrement vers le haut ou vers le bas, de 6 demi-tons au plus, pour que vous puissiez le jouer là où il convient à votre voix ou à votre instrument. Les accords de la page sont des estimations\u00a0: vérifiez-les à l'oreille.",
  "Save, export and share your tools":
    "Enregistrer, exporter et partager vos outils",
  "Keep a practice tool as a file, publish it to the Community, or send someone a copy that runs in any browser.":
    "Gardez un outil d'entraînement sous forme de fichier, publiez-le dans la Communauté, ou envoyez à quelqu'un une copie qui marche dans n'importe quel navigateur.",
  "**Saved automatically.** Every tool is saved in this browser, or in your account when you're signed in, so it's on every device.":
    "**Enregistré automatiquement.** Chaque outil est enregistré dans ce navigateur, ou dans votre compte quand vous êtes connecté, il est donc sur tous vos appareils.",
  "**Export** a tool as one `.html` file to keep or send it. If you import a different version of a tool you already have, you choose: keep both, or replace yours.":
    "**Exportez** un outil en un seul fichier `.html` pour le garder ou l'envoyer. Si vous importez une version différente d'un outil que vous avez déjà, vous choisissez\u00a0: garder les deux ou remplacer le vôtre.",
  "**Publish** a tool to the [community](/community) under a name you choose. Anyone can use it, rate it out of 10, or add a copy to their own library to change. Your saved progress stays private. After you change the tool you can publish it again, or unpublish at any time.":
    "**Publiez** un outil dans la [communauté](/community) sous le nom de votre choix. Tout le monde peut l'utiliser, le noter sur 10 ou en ajouter une copie à sa bibliothèque pour la modifier. Votre progression enregistrée reste privée. Après avoir modifié l'outil, vous pouvez le republier, ou le retirer à tout moment.",
  "**Everything at once:** Settings → Your data exports every tool, lesson, routine and setting as one file you can import later. Importing brings back everything in it except the settings.":
    "**Tout d'un coup\u00a0:** Réglages → Vos données exporte chaque outil, cours, routine et réglage dans un seul fichier que vous pourrez importer plus tard. L'importation rétablit tout son contenu, sauf les réglages.",
  "Turn a lesson into a routine": "Transformer un cours en routine",
  "Paste a transcript or notes; get organized notes, a practice plan, tools and a routine.":
    "Collez une transcription ou des notes\u00a0; obtenez des notes organisées, un plan de travail, des outils et une routine.",
  "**From lesson notes to a daily routine, in minutes.** Paste what your teacher told you, or describe one drill. Practice Lab builds the tools, times them into a routine and puts it on your practice calendar, then recaps how it went. Lessons and the calendar are in [Settings → Beta features](/settings#beta).":
    "**Des notes de cours à une routine quotidienne, en quelques minutes.** Collez ce que votre professeur vous a dit, ou décrivez un exercice. Practice Lab crée les outils, les chronomètre dans une routine et la place dans votre calendrier, puis fait le bilan. Les cours et le calendrier se trouvent dans [Réglages → Fonctionnalités bêta](/settings#beta).",
  "Open [Lessons → Add a lesson](/lessons/new). Paste a transcript (from Zoom, a voice recorder or a transcription app), open a `.txt`, `.vtt` or `.srt` file, or type your own notes.":
    "Ouvrez [Cours → Add a lesson](/lessons/new). Collez une transcription (de Zoom, d'un dictaphone ou d'une appli de transcription), ouvrez un fichier `.txt`, `.vtt` ou `.srt`, ou tapez vos propres notes.",
  '**Clean up with AI** fixes speech-to-text mistakes ("be flat" → B♭), drops small talk, and writes notes plus a practice plan of a few items with minutes and how to practice them.':
    "**Clean up with AI** corrige les erreurs de la dictée vocale («\u00a0be flat\u00a0» → B♭), retire les bavardages et rédige des notes ainsi qu'un plan de travail de quelques points, avec les minutes et la façon de travailler chacun.",
  "Each plan item links to a template that fits, or offers **Build a tool** with the lesson's context already filled in.":
    "Chaque point du plan renvoie à un modèle adapté, ou propose **Créer un outil** avec le contexte du cours déjà rempli.",
  "Press **Make a practice routine** to turn the plan into a routine, then plan it on the calendar.":
    "Appuyez sur **Make a practice routine** pour transformer le plan en routine, puis planifiez-la dans le calendrier.",
  "The original transcript stays with the lesson, so you can redo the notes later. **Redo with AI** keeps plan items you checked off or built tools for, and replaces the notes and the rest of the plan.":
    "La transcription d'origine reste avec le cours, vous pouvez donc refaire les notes plus tard. **Redo with AI** garde les points du plan que vous avez cochés ou pour lesquels vous avez créé des outils, et remplace les notes et le reste du plan.",
  "Where your data goes": "Où vont vos données",
  "What stays on your device, what syncs to your account, what goes to an AI provider, and how to remove it.":
    "Ce qui reste sur votre appareil, ce qui se synchronise avec votre compte, ce qui part chez un fournisseur d'IA, et comment le supprimer.",
  "On this device": "Sur cet appareil",
  "Without an account, your tools, versions, saved progress, lessons, routines and settings are stored in this browser (IndexedDB and local storage). Your OpenRouter key is always stored here only, encrypted, and is never sent to Practice Lab. Microphone timing (measured from the bar above tools that listen) is kept per device.":
    "Sans compte, vos outils, versions, progression, cours, routines et réglages sont stockés dans ce navigateur (IndexedDB et stockage local). Votre clé OpenRouter est toujours stockée ici seulement, chiffrée, et n'est jamais envoyée à Practice Lab. Le décalage du micro (mesuré depuis la barre au-dessus des outils qui écoutent) est gardé par appareil.",
  "In your account": "Dans votre compte",
  "Sign in with Google and press Move to my account on the home page, and that data goes into your account (Google Firestore), so it follows you to other devices. Other musicians can't read it unless you share it. The person who runs Practice Lab can, to run the service. Your account record holds your name and when you were last active, for the admin dashboard; no email.":
    "Connectez-vous avec Google et appuyez sur «\u00a0Transférer vers mon compte\u00a0» sur la page d'accueil\u00a0: ces données passent alors dans votre compte (Google Firestore) et vous suivent sur vos autres appareils. Les autres musiciens ne peuvent pas les lire, sauf si vous les partagez. La personne qui gère Practice Lab le peut, pour faire fonctionner le service. La fiche de votre compte contient votre nom et votre dernière activité, pour le tableau de bord d'administration\u00a0; pas d'e-mail.",
  "In your Google Drive, if you connect it":
    "Dans votre Google Drive, si vous le connectez",
  "[My files](/files) can keep a copy, in your own Google Drive, of what you save. The files go directly between your device and Google: we don't receive or store them, and Practice Lab can see only the files it puts there.":
    "[Mes fichiers](/files) peut garder, dans votre propre Google Drive, une copie de ce que vous enregistrez. Les fichiers circulent directement entre votre appareil et Google\u00a0: nous ne les recevons pas et ne les stockons pas, et Practice Lab ne voit que les fichiers qu'il y place.",
  "So you don't have to connect again each time, our server keeps an encrypted key for the connection. With it we keep your account ID, scrambled codes that stand for the connection and your Google account, when you connected, and when and how often it was last used, but not your Google email address or your files' names. A note of each time you press Connect is deleted within two days.":
    "Pour que vous n'ayez pas à reconnecter Google Drive à chaque fois, notre serveur garde une clé chiffrée pour la connexion. Avec cette clé, nous gardons l'identifiant de votre compte, des codes brouillés qui représentent la connexion et votre compte Google, le moment où vous l'avez connecté, ainsi que quand et à quelle fréquence la connexion a été utilisée dernièrement, mais pas votre adresse e-mail Google ni les noms de vos fichiers. Une note est prise à chaque appui sur Connecter\u00a0; elle est supprimée dans les deux jours.",
  "If you haven't picked a folder on your computer, your browser keeps a copy of the files too; signing out removes the ones that are safely in your Drive. You can disconnect at any time in My files: we delete the key and ask Google to cancel it, and your files stay where they are. Deleting your account also deletes the key and leaves the files in your Drive. A key nobody has used for six months is deleted too.":
    "Si vous n'avez pas choisi de dossier sur votre ordinateur, votre navigateur garde aussi une copie des fichiers\u00a0; si vous vous déconnectez de votre compte Practice Lab, il efface sa copie de ceux qui sont bien dans votre Drive. Vous pouvez déconnecter Google Drive à tout moment dans Mes fichiers\u00a0: nous supprimons la clé et demandons à Google de l'annuler, et vos fichiers restent où ils sont. Si vous supprimez votre compte, la clé est aussi supprimée et les fichiers restent dans votre Drive. Une clé que personne n'a utilisée depuis six mois est aussi supprimée.",
  "Sent to an AI provider": "Envoyé à un fournisseur d'IA",
  "When you build or change a tool, clean up a lesson, or use the planner, what you typed (and the tool or lesson involved) goes to OpenRouter and the model you chose. With your own key it goes straight from your browser; with free hosted AI it goes through Practice Lab's server, which keeps the cost, whether it worked, and the new tool's title, not what you typed.":
    "Quand vous créez ou modifiez un outil, mettez en forme un cours ou utilisez le planificateur, ce que vous avez tapé (et l'outil ou le cours concerné) part chez OpenRouter et le modèle choisi. Avec votre propre clé, cela part directement de votre navigateur\u00a0; avec l'IA hébergée gratuite, cela passe par le serveur de Practice Lab, qui garde le coût, si cela a marché et le titre du nouvel outil, pas ce que vous avez tapé.",
  "Sent from Song Studio": "Envoyé depuis Song Studio",
  "A song you open in [Song Studio](/practice/song-chords-tempo-key-score) is played and analysed on your device. If you ask it to separate the instruments, or to write each instrument apart, that recording is sent to our processing service (Modal) for that one job. The service keeps no copy: the recording is deleted when the job is done.":
    "Un morceau que vous ouvrez dans [Song Studio](/practice/song-chords-tempo-key-score) est lu et analysé sur votre appareil. Si vous lui demandez de séparer les instruments ou d'écrire chacun à part, cet enregistrement est envoyé à notre service de traitement (Modal) pour cette seule tâche. Le service n'en garde aucune copie\u00a0: l'enregistrement est supprimé une fois la tâche terminée.",
  Public: "Public",
  "Only what you publish to the community, and ratings and reviews you write, are public.":
    "Seuls ce que vous publiez dans la communauté et les notes et avis que vous écrivez sont publics.",
  "Inside tools": "Dans les outils",
  "Tools run in a locked-down sandbox on a separate site. They can't reach the network, your account, your key or your other tools. A tool that listens gets pitch, timing and level from the app, never raw audio; MIDI notes stay on this device.":
    "Les outils tournent dans un bac à sable verrouillé, sur un site séparé. Ils n'ont accès ni au réseau, ni à votre compte, ni à votre clé, ni à vos autres outils. Un outil qui écoute reçoit de l'appli la hauteur, le rythme et le niveau, jamais le son brut\u00a0; les notes MIDI restent sur cet appareil.",
  "Removing it": "Tout supprimer",
  "[Settings → Your data](/settings) exports everything, deletes tools, lessons or routines in bulk, clears what this browser kept from before you signed in, and deletes your account with everything in it; tools you published to the Community stay up, without your name. The [privacy policy](/privacy) has the details.":
    "[Réglages → Vos données](/settings) exporte tout, supprime des outils, cours ou routines en masse, efface ce que ce navigateur avait gardé d'avant votre connexion et supprime votre compte avec tout son contenu\u00a0; les outils publiés dans la communauté restent en ligne, sans votre nom. La [politique de confidentialité](/privacy) donne les détails.",
  "Developer guide": "Guide du développeur",
  "How the app, the sandbox, the SDK, storage, Firebase and OpenRouter fit together.":
    "Comment s'articulent l'appli, le bac à sable, le SDK, le stockage, Firebase et OpenRouter.",

  // history/BuildHistory.tsx
  "Your tool {title} is ready.": "Votre outil {title} est prêt.",
  "Your tool is ready.": "Votre outil est prêt.",
  Open: "Ouvrir",
  "A build failed: {error}": "Une création a échoué\u00a0: {error}",
  "A build failed.": "Une création a échoué.",

  // legal/LegalPages.tsx
  "This page is in English. The English text is legally binding.":
    "Cette page est en anglais. Le texte anglais fait foi.",

  // lessons/LessonPage.tsx
  "Couldn't save the lesson.": "Impossible d'enregistrer le cours.",
  "Back to your lessons": "Retour à vos cours",
  "This lesson may have been deleted.": "Ce cours a peut-être été supprimé.",
  "Couldn't delete the lesson.": "Impossible de supprimer le cours.",

  // library/BuildOnWebsite.tsx
  "**Want a tool made just for you?** Describe a drill on practicelabmusic.com and Practice Lab builds it. Sign in with the same account and it shows up here under Your tools.":
    "**Envie d'un outil fait pour vous\u00a0?** Décrivez un exercice sur practicelabmusic.com et Practice Lab le crée. Connectez-vous avec le même compte et il apparaîtra ici dans Vos outils.",
  "Build your own on the website": "Créez le vôtre sur le site web",

  // library/HomeIntro.tsx
  "What is {site}?": "Qu'est-ce que {site}\u00a0?",
  "{site} is a free, browser-based practice lab for musicians: metronomes, ear trainers, tuners, rhythm and reading drills you can open with no account, plus routines that give each drill a few minutes and a calendar to plan your week.":
    "{site} est un laboratoire d'entraînement gratuit pour musiciens, dans le navigateur\u00a0: métronomes, entraîneurs d'oreille, accordeurs, exercices de rythme et de lecture à ouvrir sans compte, plus des routines qui donnent quelques minutes à chaque exercice et un calendrier pour planifier votre semaine.",
  "When no ready-made tool fits, describe the drill and AI builds one for you.":
    "Quand aucun outil prêt à l'emploi ne convient, décrivez l'exercice et l'IA en crée un pour vous.",
  "More about Practice Lab": "En savoir plus sur Practice Lab",
  "All {count} free tools": "Les {count} outils gratuits",

  // library/LibraryPage.tsx
  "{site}: start practicing": "{site}\u00a0: commencez à vous exercer",
  "Build your own music tool": "Créez votre propre outil musical",
  "e.g. Practice switching between G, C and D chords with a countdown":
    "ex.\u00a0: S'exercer à enchaîner les accords G, C et D avec un compte à rebours",
  "Speak your idea": "Dites votre idée à voix haute",
  "Build tool": "Créer l'outil",
  "Paste lesson notes": "Coller des notes de cours",
  "{title} already does this.": "{title} fait déjà cela.",
  "Open it": "L'ouvrir",
  "free, no sign-in": "gratuit, sans connexion",
  "Build my own anyway": "Créer le mien quand même",
  "Already in the community:": "Déjà dans la communauté\u00a0:",
  "Try one, or build your own.": "Essayez-en un, ou créez le vôtre.",

  // library/PracticePage.tsx
  "That practice page doesn't exist.":
    "Cette page d'entraînement n'existe pas.",
  "See all tools": "Voir tous les outils",
  "Couldn't add it to your tools.": "Impossible de l'ajouter à vos outils.",
  "Customize on the website": "Personnaliser sur le site web",
  "What it trains": "Ce qu'il travaille",
  "Related practice": "Exercices associés",
  "The tool didn't load.": "L'outil ne s'est pas chargé.",

  // library/RecentlyDeleted.tsx
  'Couldn\'t restore "{title}".': "Impossible de restaurer « {title} ».",
  'Delete "{title}" for good?':
    "Supprimer définitivement «\u00a0{title}\u00a0»\u00a0?",
  "It and what it saved are deleted now, not in {count} days. This can't be undone.":
    "L'outil et ce qu'il a enregistré sont supprimés maintenant, pas dans {count} jours. C'est irréversible.",
  "Delete for good": "Supprimer définitivement",
  "Recently deleted didn't load.":
    "Les outils supprimés récemment ne se sont pas chargés.",
  "Recently deleted": "Supprimés récemment",
  "Tools you delete wait here for {count} days, then they're gone for good. Restoring a tool doesn't publish it to the community again, even if it was published before.":
    "Les outils supprimés attendent ici {count} jours, puis disparaissent définitivement. Restaurer un outil ne le republie pas dans la communauté, même s'il était publié.",
  "Restored {tool}. It's back in your tools. If it was published, publish it again from its page to share it.":
    "{tool} restauré. Il est de retour dans vos outils. S'il était publié, publiez-le de nouveau depuis sa page pour le partager.",
  "Deleted {when}": "Supprimé {when}",
  "Last day": "Dernier jour",
  "{count} days left": {
    one: "{count} jour restant",
    other: "{count} jours restants",
  },
  Restore: "Restaurer",
  "Delete now": "Supprimer maintenant",

  // library/RelatedPractice.tsx
  "Free tools for the same practice":
    "Outils gratuits pour le même entraînement",

  // library/TemplatesPage.tsx
  "Ready-made practice tools. Open one and press Start.":
    "Des outils d'entraînement prêts à l'emploi. Ouvrez-en un et appuyez sur Démarrer.",
  "Search templates": "Rechercher des modèles",
  "Search: metronome, ear training, theory…":
    "Rechercher\u00a0: métronome, oreille, théorie…",
  Categories: "Catégories",
  "Recently opened": "Ouverts récemment",
  "No templates match “{query}”.":
    "Aucun modèle ne correspond à «\u00a0{query}\u00a0».",
  New: "Nouveau",
  "Practiced {when}": "Travaillé {when}",
  "Opened {when}": "Ouvert {when}",

  // library/ToolCard.tsx
  "Template copy": "Copie d'un modèle",
  "From Community": "De la communauté",
  TIME: "TEMP",
  PLAY: "JEU",
  RHY: "RYT",
  EAR: "OUÏE",
  TECH: "TECH",
  READ: "LIRE",
  THRY: "THÉO",
  "Pictures aren't available right now.":
    "Les images ne sont pas disponibles pour le moment.",
  "No more pictures for now. Try again later.":
    "Plus d'images pour le moment. Réessayez plus tard.",
  "Can't draw a picture for this tool.":
    "Impossible de dessiner une image pour cet outil.",
  "Couldn't draw a picture. Try again.":
    "L'image n'a pas pu être dessinée. Réessayez.",
  "Drawing a picture…": "Dessin de l'image en cours…",
  "Couldn't remove the picture. Try again.":
    "L'image n'a pas pu être retirée. Réessayez.",
  "The export didn't finish.": "L'export n'a pas abouti.",
  "Made {date} · changed {when}": "Créé le {date} · modifié {when}",
  "Made {date}": "Créé le {date}",
  "Not practiced on this device yet": "Pas encore travaillé sur cet appareil",
  "More actions for {title}": "Plus d'actions pour {title}",
  "Publish to the community…": "Publier dans la communauté…",
  "Open in the community": "Ouvrir dans la communauté",
  "Draw a different picture": "Dessiner une autre image",
  "Draw a picture": "Dessiner une image",
  "Remove the picture": "Retirer l'image",
  "Export tool file": "Exporter le fichier de l'outil",
  "Delete…": "Supprimer…",
  "Open it in the community": "L'ouvrir dans la communauté",

  // library/YouTubeLibraryPage.tsx
  "YouTube library | Practice Lab": "Bibliothèque YouTube | Practice Lab",
  "Save YouTube videos and organize them for your lessons.":
    "Enregistrez des vidéos YouTube et organisez-les pour vos cours.",
  "Couldn't load your video library.":
    "Impossible de charger votre bibliothèque de vidéos.",
  "This video is already in your library.":
    "Cette vidéo est déjà dans votre bibliothèque.",
  "Remove saved video?": "Retirer la vidéo enregistrée\u00a0?",
  "Remove {title} from your library. Playlists, lessons and routines keep their copies of the link.":
    "Retire {title} de votre bibliothèque. Les playlists, cours et routines gardent leur copie du lien.",
  "Remove video": "Retirer la vidéo",
  "Couldn't remove the video. Try again.":
    "Impossible de retirer la vidéo. Réessayez.",
  "Loading your videos…": "Chargement de vos vidéos…",
  "Save a video to get started": "Enregistrez une vidéo pour commencer",
  "Save a video": "Enregistrer une vidéo",
  "Saved videos": "Vidéos enregistrées",
  "Filter by category": "Filtrer par catégorie",
  "Find a saved video": "Rechercher une vidéo enregistrée",
  "No saved videos match.": "Aucune vidéo enregistrée ne correspond.",
  Uncategorized: "Sans catégorie",
  Edit: "Modifier",
  "Add to lesson or routine": "Ajouter à un cours ou une routine",
  "Couldn't load your lessons.": "Impossible de charger vos cours.",
  "Couldn't load your routines.": "Impossible de charger vos routines.",
  "This lesson is no longer available.": "Ce cours n'est plus disponible.",
  "Couldn't attach the video.": "Impossible d'ajouter la vidéo.",
  Destination: "Destination",
  Lesson: "Cours",
  "Practice routine": "Routine d'exercice",
  "Choose a lesson": "Choisissez un cours",
  "Choose a practice routine": "Choisissez une routine d'exercice",
  "Choose…": "Choisissez…",
  "No saved lessons": "Aucun cours enregistré",
  "No saved routines": "Aucune routine enregistrée",
  "Add video": "Ajouter la vidéo",
  "Video added to the lesson.": "Vidéo ajoutée au cours.",
  "Video added to the routine.": "Vidéo ajoutée à la routine.",
  "Paste a valid YouTube video link.":
    "Collez un lien de vidéo YouTube valide.",
  "Enter a title for the video.": "Saisissez un titre pour la vidéo.",
  "Couldn't save the video.": "Impossible d'enregistrer la vidéo.",
  "YouTube link": "Lien YouTube",
  Title: "Titre",
  "Category (optional)": "Catégorie (facultatif)",
  "Saving…": "Enregistrement…",
  "Save changes": "Enregistrer les modifications",
  "Save video": "Enregistrer la vidéo",

  // library/YourToolsPage.tsx
  "Your tools | Practice Lab": "Vos outils | Practice Lab",
  "Every practice tool in your account.":
    "Tous les outils d'entraînement de votre compte.",
  "Every practice tool you've built, customized or imported.":
    "Tous les outils d'entraînement que vous avez créés, personnalisés ou importés.",
  "{shown} of {total}": "{shown} sur {total}",
  "{count} tools": { one: "{count} outil", other: "{count} outils" },
  "Search your tools": "Rechercher dans vos outils",
  "Open a tool file (.html) someone shared, or one you exported":
    "Ouvrez un fichier d'outil (.html) partagé par quelqu'un, ou que vous avez exporté",
  "Import tool file": "Importer un fichier d'outil",
  "Start from code you wrote or pasted": "Partir d'un code écrit ou collé",
  "Paste code": "Coller du code",
  "One zip of every tool. Each file opens on its own in a browser.":
    "Un zip de tous les outils. Chaque fichier s'ouvre seul dans un navigateur.",
  "One zip of every tool. Each file opens on its own, and you can import it again.":
    "Un zip de tous les outils. Chaque fichier s'ouvre seul, et vous pouvez le réimporter.",
  "Export all": "Tout exporter",
  "Your tools didn't load.": "Vos outils ne se sont pas chargés.",
  "No tools yet": "Aucun outil pour l'instant",
  "Open a template": "Ouvrir un modèle",
  "Tools you save are kept here.":
    "Les outils que vous enregistrez sont conservés ici.",
  "No matches": "Aucun résultat",
  "None of your tools match “{query}”. {action}":
    "Aucun de vos outils ne correspond à «\u00a0{query}\u00a0». {action}",
  "Clear the search": "Effacer la recherche",

  // library/files.ts
  "The tool player didn't load. Try the export again.":
    "Le lecteur de l'outil ne s'est pas chargé. Réessayez l'export.",
  "There are no tools to export.": "Il n'y a aucun outil à exporter.",
  "You already have {title}": "Vous avez déjà {title}",
  "This file is a version of one of your tools. Keep both adds it as a new tool; Replace puts it in place of yours.":
    "Ce fichier est une version de l’un de vos outils. Garder les deux l’ajoute comme nouvel outil ; Remplacer le met à la place du vôtre.",
  "Keep both": "Garder les deux",
  Replace: "Remplacer",
  "That file is too large to be a tool file.":
    "Ce fichier est trop volumineux pour être un fichier d'outil.",
  "Imported {name}": "Importé\u00a0: {name}",
  "Imported from {name}": "Importé depuis {name}",
  "Replaced {title} with the file.": "{title} a été remplacé par le fichier.",
  "just now": "à l'instant",
  "{count} min ago": "il y a {count}\u00a0min",
  "{count} h ago": "il y a {count}\u00a0h",
  "{count} days ago": {
    one: "il y a {count}\u00a0jour",
    other: "il y a {count}\u00a0jours",
  },

  // library/home/AppHome.tsx
  "Go to the rest of your tools": "Voir le reste de vos outils",
  "Recently deleted ({count}): restore a tool":
    "Supprimés récemment ({count})\u00a0: restaurer un outil",

  // library/home/HomeSections.tsx
  Continue: "Reprendre",
  "All tools": "Tous les outils",
  "Couldn't save the routine. Try again.":
    "Impossible d'enregistrer la routine. Réessayez.",
  "Your routines": "Vos routines",
  "New routine": "Nouvelle routine",
  "Your routines didn't load.": "Vos routines ne se sont pas chargées.",
  "A routine plays a few tools in a row, with minutes for each.":
    "Une routine enchaîne quelques outils, avec des minutes pour chacun.",
  "Try the 10-minute warm-up": "Essayez l'échauffement de 10 minutes",
  "{minutes} min": "{minutes} min",
  "{count} steps": { one: "{count} étape", other: "{count} étapes" },
  "Start {routine}": "Commencer {routine}",
  Start: "Commencer",
  "New routine: pick its tools":
    "Nouvelle routine\u00a0: choisissez ses outils",
  "Create routine": "Créer la routine",

  // library/home/YourSetups.tsx
  "Your setups didn't load.": "Vos configurations ne se sont pas chargées.",
  'Removed "{name}".': "« {name} » supprimé.",
  "Couldn't remove the setup. Try again.":
    "Impossible de supprimer la configuration. Réessayez.",
  "Your setups": "Vos configurations",
  "{count} setups": {
    one: "{count} configuration",
    other: "{count} configurations",
  },
  "{tool} · saved {when}": "{tool} · enregistrée {when}",
  'Remove "{name}"': "Supprimer « {name} »",

  // library/home/daily-five.ts
  "Any tempo and time signature, with accents.":
    "Tous les tempos et toutes les mesures, avec accents.",
  "Tune any instrument, or play long tones on a drone.":
    "Accordez n'importe quel instrument, ou jouez des sons filés sur un bourdon.",
  "Choose the chords; a band plays them with you.":
    "Choisissez les accords\u00a0: un groupe les joue avec vous.",
  "Name intervals, chords, scales and progressions.":
    "Nommez des intervalles, des accords, des gammes et des grilles.",
  "Record a loop and play over it.":
    "Enregistrez une boucle et jouez par-dessus.",

  // library/template-update.ts
  "{title} (old copy)": "{title} (ancienne copie)",
  "Kept before updating to the latest {title}":
    "Conservée avant la mise à jour vers la dernière version de {title}",
  "Updated to the latest {title}":
    "Mise à jour vers la dernière version de {title}",

  // live/EchoNotice.tsx
  "Turn music mode off": "Désactiver le mode musique",
  "{name} hears an echo of themselves.":
    "{name} entend son propre son en écho.",
  "The other person hears an echo of themselves.":
    "L'autre personne entend son propre son en écho.",
  "Your microphone is picking up your speakers. Headphones fix it. Turning music mode off helps most with talking, but can cut off long notes.":
    "Votre micro capte vos haut-parleurs. Un casque règle le problème. Désactiver le mode musique aide surtout pour la parole, mais peut couper les notes longues.",

  // live/LiveRoomPage.tsx
  "Lost the connection to the lesson.": "La connexion au cours a été perdue.",
  "What was said after you saved the lesson isn't in it, because you changed its transcript. Copy it from here.":
    "Ce qui a été dit après l'enregistrement du cours n'y figure pas, car vous avez modifié sa transcription. Copiez-le d'ici.",
  "Couldn't end the lesson.": "Impossible de terminer le cours.",
  "Back to live lessons": "Retour aux cours en direct",
  "This live lesson doesn't exist. Check the link.":
    "Ce cours en direct n'existe pas. Vérifiez le lien.",

  // live/PreCallCheck.tsx
  "The test sound came out of your speakers and into your microphone, so the other person would hear themselves back. Put headphones on and play it again, or turn music mode off.":
    "Le son de test est sorti de vos haut-parleurs et entré dans votre micro\u00a0: l'autre personne s'entendrait donc en écho. Mettez un casque et relancez-le, ou désactivez le mode musique.",
  "Your microphone didn't pick up the test sound, so the other person won't hear themselves back. If you didn't hear it either, turn your volume up.":
    "Votre micro n'a pas capté le son de test\u00a0: l'autre personne ne s'entendra pas en écho. Si vous ne l'avez pas entendu non plus, montez le volume.",
  "Couldn't tell whether your microphone heard it. Play it again while nothing else is sounding.":
    "Impossible de savoir si votre micro l'a capté. Relancez-le quand rien d'autre ne sonne.",

  // practice/PlayRoutinePage.tsx
  "This device's storage is full, so this practice can't be picked up again after a reload. Save it when you finish.":
    "Le stockage de cet appareil est plein : cette séance ne pourra pas être reprise après un rechargement. Enregistrez-la quand vous aurez fini.",
  "Back to the calendar": "Retour au calendrier",
  "This routine may have been deleted.":
    "Cette routine a peut-être été supprimée.",
  "Couldn't save this practice.": "Impossible d'enregistrer cette séance.",
  "Picked up where you left off.": "Reprise là où vous vous étiez arrêté.",
  "Start over": "Recommencer",
  "Discard this session?": "Abandonner cette séance\u00a0?",
  "What you just practiced won't be saved, and it won't count toward your history or your streak.":
    "Ce que vous venez de travailler ne sera pas enregistré et ne comptera ni dans votre historique ni dans votre série.",
  Discard: "Abandonner",
  "Finish without sending": "Terminer sans envoyer",
  "Couldn't load this drill's tool.":
    "Impossible de charger l'outil de cet exercice.",

  // practice/RoutinePage.tsx
  'Removed "{title}" from the routine.':
    "«\u00a0{title}\u00a0» a été retiré de la routine.",
  "A routine holds {count} steps. Take one out before bringing this one back.":
    "Une routine contient au plus {count} étapes. Retirez-en une avant de remettre celle-ci.",
  "Couldn't delete the routine.": "Impossible de supprimer la routine.",
  "Add steps": "Ajouter des étapes",
  "Add to the routine": "Ajouter à la routine",

  // practice/RoutinesSection.tsx
  "Couldn't save the routine.": "Impossible d'enregistrer la routine.",

  // practice/SharePanel.tsx
  "Couldn't share the routine.": "Impossible de partager la routine.",
  "Couldn't stop sharing.": "Impossible d'arrêter le partage.",
  "Just “{title}” (has its own link)":
    "Seulement «\u00a0{title}\u00a0» (a son propre lien)",

  // practice/SharedRoutinePage.tsx
  "Couldn't load the recaps.": "Impossible de charger les bilans.",
  "This link doesn't lead to a shared routine. Ask whoever sent it for a new one.":
    "Ce lien ne mène pas à une routine partagée. Demandez-en un nouveau à la personne qui vous l'a envoyé.",
  "Left out, because its tool isn't published any more: {titles}":
    "Laissé de côté, car l'outil n'est plus publié : {titles}",
  "Couldn't add it.": "Impossible de l'ajouter.",

  // practice/StepPicker.tsx
  "Everyday tools": "Outils du quotidien",
  "More built-in tools": "Autres outils intégrés",
  "Tick the tools to practice, in the order you want them.":
    "Cochez les outils à travailler, dans l'ordre voulu.",
  "Find a tool": "Trouver un outil",
  "Find a tool…": "Trouver un outil…",
  "No tool called “{query}”.": "Aucun outil nommé «\u00a0{query}\u00a0».",
  "{count} tools ticked": {
    one: "{count} outil coché",
    other: "{count} outils cochés",
  },
  "Nothing ticked yet": "Rien de coché pour l'instant",

  // practice/deliver-recap.ts
  "Your practice is saved, but the recap didn't reach {teacher}.":
    "Votre séance est enregistrée, mais le bilan n'est pas parvenu à {teacher}.",
  "Your recap hasn't reached {teacher} yet. It will be sent when this device is back online.":
    "Votre bilan n'est pas encore parvenu à {teacher}. Il sera envoyé quand cet appareil sera de nouveau en ligne.",

  // profiles/PostPages.tsx
  "Discover musicians": "Découvrir des musiciens",
  "This post may have been deleted, or it isn't public.":
    "Cette publication a peut-être été supprimée, ou elle n'est pas publique.",
  "Couldn't delete the comment.": "Impossible de supprimer le commentaire.",
  "Couldn't delete the post.": "Impossible de supprimer la publication.",
  "[Make a public profile](/profile) to comment: its name goes on your comments.":
    "[Créez un profil public](/profile) pour commenter\u00a0: son nom figure sur vos commentaires.",
  "Couldn't send the comment.": "Impossible d'envoyer le commentaire.",
  "Deleted user": "Utilisateur supprimé",
  "Couldn't save the post.": "Impossible d'enregistrer la publication.",

  // profiles/ProfilePages.tsx
  "No one has the name @{username}.": "Personne ne s'appelle @{username}.",
  "Couldn't save your profile.": "Impossible d'enregistrer votre profil.",
  "The musicians didn't load.": "Les musiciens ne se sont pas chargés.",

  // sandbox/LooperPanel.tsx
  "Looper checking the input": "Looper\u00a0: vérification de l'entrée",
  Stop: "Arrêter",
  "Looper records in a moment": "Le looper enregistre dans un instant",
  "Looper recording": "Looper\u00a0: enregistrement",
  "Looper overdubbing layer {layer}":
    "Looper\u00a0: superposition de la couche {layer}",
  empty: "vide",
  waiting: "en attente",
  recording: "enregistrement",
  overdubbing: "superposition",
  playing: "lecture",
  stopped: "arrêté",
  Loop: "Boucle",
  "{count} layers": { one: "{count} couche", other: "{count} couches" },
  "half speed": "demi-vitesse",
  reversed: "inversé",
  "first layer in a moment": "première couche dans un instant",
  "recording the first layer": "enregistrement de la première couche",
  "Stop loop": "Arrêter la boucle",
  "Clear loop": "Effacer la boucle",
  "Got it": "Compris",

  // sandbox/MarkerList.tsx
  Markers: "Repères",
  "Add marker": "Ajouter un repère",
  "Mark the intro, verse or solo to jump and loop between them.":
    "Marquez l'intro, le couplet ou le solo pour y sauter et les jouer en boucle.",
  "New name for {name}": "Nouveau nom pour {name}",
  "Jump to {name} at {time}": "Aller à {name} à {time}",
  "Loop {name} to {next}": "Boucler de {name} à {next}",
  "Loop {name} to the end": "Boucler de {name} jusqu'à la fin",
  "Loop to {next}": "Boucler jusqu'à {next}",
  "Loop to the end": "Boucler jusqu'à la fin",
  "Rename {name}": "Renommer {name}",
  "Remove {name}": "Retirer {name}",

  // sandbox/MediaPanel.tsx
  "Full mix": "Mix complet",
  "band\u0004Bass": "Graves",
  Middle: "Médiums",
  "band\u0004Treble": "Aigus",
  Vocals: "Voix",
  Drums: "Batterie",
  "instrument\u0004Bass": "Basse",
  "Other instruments": "Autres instruments",
  "Nothing was recorded. Check the microphone and try again.":
    "Rien n'a été enregistré. Vérifiez le micro et réessayez.",
  "This tool plays audio files. Try an MP3, M4A, WAV or OGG.":
    "Cet outil lit des fichiers audio. Essayez un MP3, M4A, WAV ou OGG.",
  "Videos can't be separated yet: open the song as audio.":
    "Les vidéos ne peuvent pas encore être séparées\u00a0: ouvrez le morceau en audio.",
  "Songs up to six and a half minutes can be separated.":
    "Les morceaux de six minutes et demie au plus peuvent être séparés.",
  "The song couldn't be separated.": "Le morceau n'a pas pu être séparé.",
  "This browser couldn't mix the separated parts.":
    "Ce navigateur n'a pas pu mixer les parties séparées.",
  "Press Play to hear the change.":
    "Appuyez sur Lecture pour entendre le changement.",
  "This browser can't transpose or filter this file.":
    "Ce navigateur ne peut pas transposer ni filtrer ce fichier.",
  "Press Play to start; the browser needs a click first.":
    "Appuyez sur Lecture pour commencer\u00a0; le navigateur a d'abord besoin d'un clic.",
  "This part couldn't be saved. Try again.":
    "Cette partie n'a pas pu être enregistrée. Réessayez.",
  "The tool didn't give a video link.": "L'outil n'a pas fourni de lien vidéo.",
  "Audio player for this tool": "Lecteur audio de cet outil",
  "Media player for this tool": "Lecteur multimédia de cet outil",
  "Open a recording to practice with":
    "Ouvrez un enregistrement pour vous exercer",
  "Open a song or video to practice with":
    "Ouvrez un morceau ou une vidéo pour vous exercer",
  "The file stays on this device and plays here, unless you ask to separate its instruments or to write each one apart: then it is sent to Practice Lab's service for that. The tool only sees where it's playing.":
    "Le fichier reste sur cet appareil et se lit ici, sauf si vous demandez de séparer ses instruments ou d'écrire chacun à part\u00a0: il est alors envoyé au service de Practice Lab qui s'en charge. L'outil voit seulement où en est la lecture.",
  "The file stays on this device and plays here; the tool only sees where it's playing.":
    "Le fichier reste sur cet appareil et se lit ici\u00a0; l'outil voit seulement où en est la lecture.",
  Recording: "Enregistrement",
  "This browser can't record a video's sound: that works in Chrome or Edge on a computer. Play the video on another device or speaker and record it with the microphone instead.":
    "Ce navigateur ne peut pas enregistrer le son d'une vidéo\u00a0: cela fonctionne dans Chrome ou Edge sur un ordinateur. Lisez plutôt la vidéo sur un autre appareil ou haut-parleur et enregistrez-la avec le micro.",
  "Record with the microphone": "Enregistrer avec le micro",
  "Open another file": "Ouvrir un autre fichier",
  "Open an audio file": "Ouvrir un fichier audio",
  "Open a video": "Ouvrir une vidéo",
  "Open audio or video": "Ouvrir un audio ou une vidéo",
  "Saved recordings": "Enregistrements sauvegardés",
  "Record again": "Réenregistrer",
  "Record yourself": "Enregistrez-vous",
  "or drop a file here. MP3, M4A, WAV, OGG, FLAC.":
    "ou déposez un fichier ici. MP3, M4A, WAV, OGG, FLAC.",
  "or drop a file here. MP3, M4A, WAV, OGG, FLAC, MP4, MOV or WebM.":
    "ou déposez un fichier ici. MP3, M4A, WAV, OGG, FLAC, MP4, MOV ou WebM.",
  "player\u0004Pause": "Pause",
  "player\u0004Play": "Lecture",
  "{count} passes": { one: "{count} passage", other: "{count} passages" },
  "This browser can't play that file. Try an MP3, M4A, WAV or OGG.":
    "Ce navigateur ne peut pas lire ce fichier. Essayez un MP3, M4A, WAV ou OGG.",
  "This browser can't play that file. Try an MP3, M4A, WAV, MP4 or WebM.":
    "Ce navigateur ne peut pas lire ce fichier. Essayez un MP3, M4A, WAV, MP4 ou WebM.",
  Position: "Position",
  "{time} of {total}": "{time} sur {total}",
  Speed: "Vitesse",
  Transpose: "Transposer",
  "Original key": "Tonalité d'origine",
  "{sign}{count} semitones": {
    one: "{sign}{count} demi-ton",
    other: "{sign}{count} demi-tons",
  },
  Hear: "Écouter",
  Mirror: "Miroir",
  "Mark A": "Marquer A",
  "Mark B": "Marquer B",
  Gap: "Pause",
  "{seconds} s": "{seconds} s",
  "Whole file": "Fichier entier",
  "Speed trainer: {from}% → {to}%, +{step}% a pass":
    "Entraînement de vitesse\u00a0: {from}\u00a0% → {to}\u00a0%, +{step}\u00a0% par passage",
  "Stop training": "Arrêter l'entraînement",
  Instruments: "Instruments",
  "All at full": "Tout au maximum",
  "Separating the song. This takes about a minute, up to two for a long song; keep this page open.":
    "Séparation du morceau. Cela prend environ une minute, jusqu'à deux pour un morceau long\u00a0; gardez cette page ouverte.",
  "Separate this song into vocals, drums, bass and the other instruments, to hear or silence each one. For this the song is sent to Practice Lab's separation service, which deletes it as soon as the parts come back. The parts are kept on this device.":
    "Séparez ce morceau en voix, batterie, basse et autres instruments pour écouter ou couper chacun d'eux. Pour cela, le morceau est envoyé au service de séparation de Practice Lab, qui le supprime dès que les parties reviennent. Les parties sont conservées sur cet appareil.",
  "Separate the instruments": "Séparer les instruments",
  "Marker {number}": "Repère {number}",
  'Removed the marker "{name}".':
    "Le repère «\u00a0{name}\u00a0» a été retiré.",
  "To send the song, press {button} in the player's Instruments.":
    "Pour envoyer le morceau, appuyez sur «\u00a0{button}\u00a0» dans «\u00a0Instruments\u00a0» du lecteur.",
  "{left} of {of} free separations left today.":
    "Il vous reste {left} séparations gratuites sur {of} aujourd'hui.",
  "{left} of {of} free separations left today without an account.":
    "Il vous reste {left} séparations gratuites sur {of} aujourd'hui sans compte.",

  // sandbox/MicBlocked.tsx
  "Open Settings": "Ouvrir les Réglages",

  // sandbox/RecordInputPicker.tsx
  "That input isn't connected. Choose another one (or the built-in microphone) and try again.":
    "Cette entrée n'est pas connectée. Choisissez-en une autre (ou le micro intégré) et réessayez.",
  "Default microphone": "Micro par défaut",
  "input {number}": "entrée {number}",
  "Recording from {input}": "Enregistrement depuis {input}",
  "Takes are recorded from this input. For a guitar, choose your audio interface and the input it's plugged into.":
    "Les prises sont enregistrées depuis cette entrée. Pour une guitare, choisissez votre interface audio et l'entrée où elle est branchée.",
  "Input device": "Périphérique d'entrée",
  "Show inputs": "Afficher les entrées",
  "Input channel": "Canal d'entrée",
  "All inputs, mixed": "Toutes les entrées, mixées",
  "Input {number}": "Entrée {number}",
  "Stop checking": "Arrêter la vérification",
  "Check input": "Vérifier l'entrée",
  "Input level": "Niveau d'entrée",
  "This input has {count} channels, so input {input} isn't there: all inputs are mixed instead.":
    {
      one: "Cette entrée a {count} canal, donc l'entrée {input} n'existe pas\u00a0: toutes les entrées sont mixées.",
      other:
        "Cette entrée a {count} canaux, donc l'entrée {input} n'existe pas\u00a0: toutes les entrées sont mixées.",
    },
  "Too loud: turn down the gain on the interface.":
    "Trop fort\u00a0: baissez le gain sur l'interface.",
  "Play a few notes: set the gain so the bar moves well but doesn't reach the end.":
    "Jouez quelques notes\u00a0: réglez le gain pour que la barre bouge bien sans atteindre le bout.",

  // sandbox/RecordingNow.tsx
  "{time} recorded, at most {limit}": "{time} enregistrées, {limit} au maximum",

  // sandbox/SoundCheck.tsx
  "All set": "Tout est prêt",
  "Hold one side to the microphone": "Approchez un côté du micro",
  "Checking your sound": "Vérification du son",
  "Put your headphones back on.": "Remettez votre casque.",
  "Your timing will be judged by what you really hear.":
    "Votre rythme sera jugé d'après ce que vous entendez vraiment.",
  "On headphones, hold one side right against this device's microphone until this goes away. On speakers, turn the volume up.":
    "Au casque, collez un côté au micro de cet appareil jusqu'à ce que ce message disparaisse. Sur haut-parleurs, montez le volume.",
  "You'll hear a few chirps. Stay quiet for a few seconds: nothing to tap.":
    "Vous allez entendre quelques bips courts. Restez silencieux quelques secondes : rien à taper.",
  Skip: "Passer",
  "Timing uses this device's own figures, which can be a little off.":
    "Le rythme utilise les valeurs de cet appareil, qui peuvent être un peu décalées.",
  Details: "Détails",
  "Timing is set for these speakers or headphones.":
    "Le rythme est réglé pour ces haut-parleurs ou ce casque.",
  "Timing hasn't been checked on these speakers or headphones.":
    "Le rythme n'a pas été vérifié avec ces haut-parleurs ou ce casque.",
  "Check again": "Vérifier à nouveau",
  "Check now": "Vérifier maintenant",
  "Bluetooth headphones play late, often by a quarter of a second. Check them once so your taps are judged fairly.":
    "Les casques Bluetooth ont du retard, souvent un quart de seconde. Vérifiez le vôtre une fois pour que vos frappes soient bien jugées.",
  "New speakers or headphones? Check them once so your taps are judged fairly.":
    "Nouveaux haut-parleurs ou casque ? Vérifiez-les une fois pour que vos frappes soient bien jugées.",

  // sandbox/TakesPanel.tsx
  "That didn't work.": "Ça n'a pas fonctionné.",
  "Your takes": "Vos prises",
  "({count}, kept on this device)": "({count}, conservées sur cet appareil)",
  "Name for {name}": "Nom pour {name}",
  "{bpm} BPM": "{bpm} BPM",
  "Play {name}": "Écouter {name}",
  "Save {name}": "Enregistrer {name}",
  "Delete {name}": "Supprimer {name}",
  "Recording starts in a moment": "L'enregistrement commence dans un instant",
  "Listening (not kept)": "Écoute (non conservée)",
  "Recording a take": "Enregistrement d'une prise",

  // sandbox/ToolFrame.tsx
  "This tool stopped responding": "Cet outil ne répond plus",
  "This tool tried to leave the sandbox":
    "Cet outil a tenté de quitter le bac à sable",
  "This tool couldn't start": "Cet outil n'a pas pu démarrer",
  "Practice Lab is asking to use the microphone. Choose Allow so this tool can hear the notes and beats you play. The sound stays on this device: the tool gets only the notes and beats, never the recording.":
    "Practice Lab demande à utiliser le micro. Choisissez Autoriser pour que cet outil entende les notes et les temps que vous jouez. Le son reste sur cet appareil\u00a0: l'outil ne reçoit que les notes et les temps, jamais l'enregistrement.",
  "Your browser is asking to use the microphone. Choose Allow so this tool can hear the notes and beats you play. The sound stays on this device: the tool gets only the notes and beats, never the recording.":
    "Votre navigateur demande à utiliser le micro. Choisissez Autoriser pour que cet outil entende les notes et les temps que vous jouez. Le son reste sur cet appareil\u00a0: l'outil ne reçoit que les notes et les temps, jamais l'enregistrement.",
  "Open a file in {tool}": "Ouvrir un fichier dans {tool}",
  "Reset {title}?": "Réinitialiser {title}\u00a0?",
  "The tool starts over and forgets everything it saved: scores and streaks, the settings you chose, and what was due for review. Signed in, that clears it on all your devices, not just this one. Recorded takes, loops and what it keeps for you (like saved riffs or scores) stay; delete those in Settings.":
    "L'outil repart de zéro et oublie tout ce qu'il a enregistré\u00a0: scores et séries, les réglages que vous avez choisis et ce qui était à réviser. Si vous êtes connecté, cela s'efface sur tous vos appareils, pas seulement celui-ci. Les prises enregistrées, les boucles et ce qu'il garde pour vous (comme les riffs ou partitions enregistrés) sont conservés\u00a0; supprimez-les dans les Réglages.",
  Reset: "Réinitialiser",
  "Listening to the microphone and MIDI": "Écoute du micro et du MIDI",
  "Listening to the microphone": "Écoute du micro",
  "Listening to MIDI": "Écoute du MIDI",
  "Stop mic": "Arrêter le micro",
  "Stop MIDI": "Arrêter le MIDI",
  "How to use": "Mode d'emploi",
  "Open tuner": "Ouvrir l'accordeur",
  "Allow the microphone to record this loop. The sound stays on this device. Choose an audio interface if your guitar is plugged into one.":
    "Autorisez le micro pour enregistrer cette boucle. Le son reste sur cet appareil. Choisissez une interface audio si votre guitare est branchée sur l'une d'elles.",
  "The loop was cleared.": "La boucle a été effacée.",
  "Delete “{name}”?": "Supprimer « {name} »\u00a0?",
  "This take will be removed from this device. This can't be undone.":
    "Cette prise sera supprimée de cet appareil. Cette action est irréversible.",
  "Restart tool": "Redémarrer l'outil",

  // sandbox/ToolTrouble.tsx
  "This tool hit a problem while starting":
    "Cet outil a rencontré un problème au démarrage",
  "Part of it may be missing or not work. Press Restart tool to start it again.":
    "Une partie peut manquer ou ne pas fonctionner. Appuyez sur Redémarrer l'outil pour le relancer.",
  "Some instrument sounds didn't load, so a simpler sound is playing instead. Check your internet connection, then press Restart tool.":
    "Certains sons d'instruments ne se sont pas chargés\u00a0; un son plus simple est joué à la place. Vérifiez votre connexion internet, puis appuyez sur Redémarrer l'outil.",

  // sandbox/TunerDialog.tsx
  Tuner: "Accordeur",
  "The tuner couldn't be opened.": "L'accordeur n'a pas pu être ouvert.",

  // sandbox/VideoPanel.tsx
  "{name} practice video": "Vidéo d'entraînement {name}",
  "Exit full page": "Quitter la pleine page",
  "Loading this player connects to {name}.":
    "Charger ce lecteur vous connecte à {name}.",
  "Load {name} video": "Charger la vidéo {name}",
  "Player size": "Taille du lecteur",
  "Show the video across the whole window, with its practice controls under it":
    "Afficher la vidéo sur toute la fenêtre, avec ses commandes d'entraînement en dessous",
  "Full page": "Pleine page",
  "Dismiss video": "Fermer la vidéo",

  // sandbox/full-page.tsx
  "Exit full screen": "Quitter le plein écran",

  // sandbox/looper-tip.ts
  "Use headphones for clean overdubs: the speaker's sound gets into the microphone.":
    "Utilisez un casque pour des superpositions propres\u00a0: le son du haut-parleur passe dans le micro.",
  "Use headphones for clean layers: the microphone hears the speaker.":
    "Un casque pour des couches nettes\u00a0: le micro entend le haut-parleur.",

  // sandbox/looper-undo.ts
  "Layer {number} was deleted.": "La couche {number} a été supprimée.",

  // sandbox/media-recorder.ts
  "The microphone is blocked here. Allow it in the browser's (or phone's) settings, or open a recording instead.":
    "Le micro est bloqué ici. Autorisez-le dans les réglages du navigateur (ou du téléphone), ou ouvrez un enregistrement.",
  "No microphone found. Plug one in, or open a recording instead.":
    "Aucun micro trouvé. Branchez-en un ou ouvrez un enregistrement.",
  "Couldn't start recording on this device. Open a recording instead.":
    "Impossible de commencer l'enregistrement sur cet appareil. Ouvrez un enregistrement existant.",

  // sandbox/open-handed.ts
  "{tool} didn't open {name}. Press “{button}” there and choose it.":
    "{tool} n'a pas ouvert {name}. Appuie sur « {button} » dans l'outil et choisis-le.",

  // sandbox/sound-check.ts
  "The microphone was disconnected.": "Le micro a été déconnecté.",
  "The microphone couldn't hear the test sound, so nothing was measured.":
    "Le micro n'a pas entendu le son de test : rien n'a été mesuré.",

  // sandbox/stems.ts
  "The separation service is busy right now, so your song wasn't separated. This didn't use one of today's songs. Try again in a few minutes.":
    "Le service de séparation est très sollicité en ce moment\u00a0: votre morceau n'a pas été séparé. Cet essai ne compte pas parmi les morceaux du jour. Réessayez dans quelques minutes.",

  // sandbox/tool-bar.tsx
  "Full screen": "Plein écran",

  // services/community.ts
  "piano and keys": "piano et claviers",
  guitar: "guitare",
  bass: "basse",
  voice: "voix",
  strings: "cordes",
  "winds and brass": "bois et cuivres",
  "drums and percussion": "batterie et percussions",
  beginner: "débutant",
  intermediate: "intermédiaire",
  advanced: "avancé",
  "This tool can't be published: its file isn't valid or is too big. Open it in the workshop, fix it and try again.":
    "Cet outil ne peut pas être publié : son fichier n'est pas valide ou est trop volumineux. Ouvrez-le dans l'atelier, corrigez-le et réessayez.",

  // services/delete-account.ts
  "Nothing was deleted. Google needs you to sign in again before your account can be deleted. Try again and finish signing in; if no sign-in window opened, allow pop-ups for this site.":
    "Rien n'a été supprimé. Google vous demande de vous reconnecter avant de supprimer votre compte. Réessayez et terminez la connexion\u00a0; si aucune fenêtre ne s'est ouverte, autorisez les pop-ups pour ce site.",
  "Your account isn't deleted yet: what was in it is gone, but we couldn't refund any unused credit, so the account was kept. Delete your account again to finish. If it keeps failing, use the contact form on the About page.":
    "Votre compte n'est pas encore supprimé : son contenu a été effacé, mais les crédits inutilisés n'ont pas pu être remboursés, le compte a donc été conservé. Supprimez de nouveau votre compte pour terminer. Si le problème persiste, utilisez le formulaire de contact de la page À propos.",
  "Your account isn't deleted yet: it took so long that you need to sign in again. Delete your account again to finish.":
    "Votre compte n'est pas encore supprimé : l'opération a duré si longtemps que vous devez vous reconnecter. Supprimez de nouveau votre compte pour terminer.",
  "Your account isn't deleted yet: some of what's in it couldn't be removed. Check your connection and delete your account again to finish.":
    "Votre compte n'est pas encore supprimé : une partie de son contenu n'a pas pu être effacée. Vérifiez votre connexion et supprimez de nouveau votre compte pour terminer.",

  // services/download.ts
  "{name} couldn't be saved.": "{name} n'a pas pu être enregistré.",

  // services/keep-data.ts
  "Safari may clear recordings and progress kept on this device after seven days without a visit. To keep them, add Practice Lab to your Home Screen, or sign in so your progress is kept in your account.":
    "Safari peut effacer les enregistrements et la progression conservés sur cet appareil après sept jours sans visite. Pour les garder, ajoutez Practice Lab à votre écran d'accueil, ou connectez-vous pour que votre progression soit conservée dans votre compte.",
  "This wasn't saved: this device's storage is full or blocked (a private window can block it). Free some space, or sign in to keep your progress in your account.":
    "Cela n'a pas été enregistré\u00a0: le stockage de cet appareil est plein ou bloqué (une fenêtre privée peut le bloquer). Libérez de l'espace, ou connectez-vous pour conserver votre progression dans votre compte.",

  // services/mic-access.ts
  "Settings › Practice Lab › Microphone":
    "Réglages › Practice Lab › Microphone",
  "Practice Lab doesn't have permission to use the microphone. Turn it on in {setting}, then try again.":
    "Practice Lab n'a pas l'autorisation d'utiliser le micro. Activez-la dans {setting}, puis réessayez.",
  "Microphone access was blocked. To turn it back on, open the site settings (the icon left of the address) and allow the microphone, then try again.":
    "L'accès au micro a été bloqué. Pour le réactiver, ouvrez les réglages du site (l'icône à gauche de l'adresse), autorisez le micro, puis réessayez.",

  // services/output-device.ts
  "this device's speaker": "le haut-parleur de cet appareil",
  "wired headphones": "un casque filaire",
  "Bluetooth headphones": "un casque Bluetooth",
  "these speakers or headphones": "ces haut-parleurs ou ce casque",

  // services/phone-sound.ts
  "Stopped because the phone needed the sound (a call, Siri or an alarm). Start again when you're ready.":
    "Arrêté parce que le téléphone avait besoin du son (un appel, Siri ou une alarme). Relancez quand vous êtes prêt.",
  "Stopped when Practice Lab left the screen: it doesn't listen in the background. Start again when you're ready.":
    "Arrêté quand Practice Lab a quitté l'écran\u00a0: il n'écoute pas en arrière-plan. Relancez quand vous êtes prêt.",

  // services/sign-in-handoff.ts
  "You're signed in here as {name}. Switch to the account you use in the Practice Lab app?":
    "Vous êtes connecté ici en tant que {name}. Passer au compte que vous utilisez dans l'application Practice Lab\u00a0?",

  // tool/KeepScore.tsx
  "**Sign in to keep your score.** Signed out, it stays only in this browser.":
    "**Connectez-vous pour garder votre score.** Sans connexion, il reste uniquement dans ce navigateur.",

  // tool/PermissionBadges.tsx
  "Uses the microphone": "Utilise le micro",
  "Uses MIDI keyboards": "Utilise les claviers MIDI",
  "Offers YouTube videos": "Propose des vidéos YouTube",
  "Plays your recordings": "Lit vos enregistrements",
  "Offers online videos": "Propose des vidéos en ligne",
  "Plays your audio and video": "Lit votre audio et vos vidéos",
  "Offers files to save": "Propose des fichiers à enregistrer",
  "Records takes": "Enregistre des prises",
  "The player connects to YouTube when you choose to load it.":
    "Le lecteur se connecte à YouTube quand vous choisissez de le charger.",
  "The player connects to YouTube, TikTok, Facebook or Instagram when you choose to load it.":
    "Le lecteur se connecte à YouTube, TikTok, Facebook ou Instagram quand vous choisissez de le charger.",
  "You open a file on this device; it plays in the app and is never uploaded.":
    "Vous ouvrez un fichier de cet appareil\u00a0; il est lu dans l'app et n'est jamais envoyé.",
  "You open a file on this device; it plays in the app. It stays on this device unless you ask to separate a song's instruments or to write each one apart: then the song is sent to Practice Lab's service for that.":
    "Vous ouvrez un fichier de cet appareil\u00a0; il est lu dans l'app. Il reste sur cet appareil, sauf si vous demandez de séparer les instruments d'un morceau ou d'écrire chacun à part\u00a0: le morceau est alors envoyé au service de Practice Lab qui s'en charge.",
  "A file is saved only when you press Save. For a tool that isn't Practice Lab's own, the app asks first and names the file and its kind.":
    "Un fichier n'est enregistré que lorsque vous appuyez sur Enregistrer. Si l'outil n'est pas de Practice Lab, l'app demande d'abord et indique le nom et le type du fichier.",
  "The app records and shows a red indicator while it does; takes stay on this device.":
    "L'app enregistre et affiche un indicateur rouge pendant ce temps\u00a0; les prises restent sur cet appareil.",
  "The app listens for the tool and sends it only musical events, never audio.":
    "L'app écoute pour l'outil et ne lui transmet que des événements musicaux, jamais l'audio.",

  // tool/SaveSetup.tsx
  'Saved "{name}" in your Library.':
    "« {name} » est enregistré dans votre bibliothèque.",
  "Couldn't save the setup: {why}":
    "Impossible d'enregistrer la configuration : {why}",
  "Save setup": "Enregistrer la configuration",
  "Open the tool without it": "Ouvrir l'outil sans elle",
  "That setup isn't in your Library any more, so the tool opened as you last left it.":
    "Cette configuration n'est plus dans votre bibliothèque : l'outil s'ouvre tel que vous l'avez laissé.",
  "Couldn't rename the setup: {why}":
    "Impossible de renommer la configuration : {why}",
  Setup: "Configuration",
  "Setup name": "Nom de la configuration",

  // tool/SettingsLink.tsx
  "Use my own settings": "Utiliser mes propres réglages",
  "Opened with shared settings": "Ouvert avec des réglages partagés",
  Link: "Lien",
  "Choose settings for the link": "Choisir les réglages du lien",
  "These start from the tool's usual settings, not what you have set in it now.":
    "Ils partent des réglages habituels de l'outil, pas de ceux que vous utilisez en ce moment.",
  "Whoever opens the link starts the tool with these settings, and can switch back to their own.":
    "La personne qui ouvre le lien démarre l'outil avec ces réglages et peut revenir aux siens.",
  "Share…": "Partager…",
  "Couldn't copy. Select the link above and copy it.":
    "Copie impossible. Sélectionnez le lien ci-dessus et copiez-le.",

  // tool/TemplateUpdateBar.tsx
  "Updated to the latest {title}. Your copy as it was is kept as {copy}.":
    "Mis à jour vers la dernière version de {title}. Votre copie telle qu'elle était est conservée sous {copy}.",
  "**Your copy may have your own changes.** Updating swaps them for the latest {title}. Your settings and saved progress stay.":
    "**Votre copie contient peut-être vos propres modifications.** La mise à jour les remplace par la dernière version de {title}. Vos réglages et votre progression enregistrée sont conservés.",
  "Update and keep my old copy": "Mettre à jour et garder mon ancienne copie",
  "Update without keeping it": "Mettre à jour sans la garder",
  "Update to the latest version": "Passer à la dernière version",
  "The update didn't work. Check your connection and try again.":
    "La mise à jour n'a pas fonctionné. Vérifiez votre connexion et réessayez.",
  "{title} has improved since you saved this copy.":
    "{title} s'est amélioré depuis que vous avez enregistré cette copie.",

  // tool/ToolAbout.tsx
  "About this tool": "À propos de cet outil",

  // tool/ToolIntro.tsx
  "Microphone: the app listens on this device and passes the tool only pitch, note timing and level, never audio. Nothing is recorded or uploaded, and your browser asks first.":
    "Micro\u00a0: l'app écoute sur cet appareil et ne transmet à l'outil que la hauteur, le timing des notes et le niveau, jamais l'audio. Rien n'est enregistré ni envoyé, et votre navigateur demande d'abord l'autorisation.",
  "MIDI: notes from a connected keyboard or controller go to the tool. They stay on this device, and your browser asks first.":
    "MIDI\u00a0: les notes d'un clavier ou contrôleur connecté vont à l'outil. Elles restent sur cet appareil, et votre navigateur demande d'abord l'autorisation.",
  "YouTube: nothing loads until you choose a video. Then the player connects to YouTube, which sees that request like any embedded video.":
    "YouTube\u00a0: rien ne se charge avant que vous choisissiez une vidéo. Le lecteur se connecte alors à YouTube, qui voit cette requête comme pour n'importe quelle vidéo intégrée.",
  "Your audio: you choose a recording on this device; the app plays it and the tool sees only where it's playing and a rough waveform, never the file.":
    "Votre audio\u00a0: vous choisissez un enregistrement sur cet appareil\u00a0; l'app le lit et l'outil ne voit que la position de lecture et une forme d'onde approximative, jamais le fichier.",
  "Online video: nothing loads until you choose to. Then the player connects to the video's site (YouTube, TikTok, Facebook or Instagram), which sees that request like any embedded video. Nothing is downloaded.":
    "Vidéo en ligne\u00a0: rien ne se charge avant que vous le choisissiez. Le lecteur se connecte alors au site de la vidéo (YouTube, TikTok, Facebook ou Instagram), qui voit cette requête comme pour n'importe quelle vidéo intégrée. Rien n'est téléchargé.",
  "Your audio and video: you open a file on this device; the app plays it and the tool sees only where it's playing and a rough waveform, never the file. It stays on this device unless you ask to separate a song's instruments or to write each one apart: then the song is sent to Practice Lab's service for that.":
    "Votre audio et vos vidéos\u00a0: vous ouvrez un fichier sur cet appareil\u00a0; l'app le lit et l'outil ne voit que la position de lecture et une forme d'onde approximative, jamais le fichier. Il reste sur cet appareil, sauf si vous demandez de séparer les instruments d'un morceau ou d'écrire chacun à part\u00a0: le morceau est alors envoyé au service de Practice Lab qui s'en charge.",
  "Saving files: the tool can offer a file it made (a MIDI file, a recording of its sound, a chart or a log). It is saved to this device only when you press Save: in Practice Lab's own tools that press is enough, and for any other tool the app asks you first. Nothing is uploaded.":
    "Enregistrer des fichiers\u00a0: l'outil peut proposer un fichier qu'il a créé (un fichier MIDI, un enregistrement de son son, un graphique ou un journal). Il n'est enregistré sur cet appareil que lorsque vous appuyez sur Enregistrer\u00a0: dans les outils de Practice Lab, cela suffit\u00a0; pour tout autre outil, l'app vous demande d'abord. Rien n'est envoyé.",
  "Recording takes: when you press record, the app records you and shows a red Recording sign with Stop. Takes stay on this device, listed under the tool, where you can play, rename, save or delete them; the tool never gets the sound and nothing is uploaded.":
    "Enregistrer des prises\u00a0: quand vous appuyez sur enregistrer, l'app vous enregistre et affiche un signal rouge Enregistrement avec Arrêter. Les prises restent sur cet appareil, listées sous l'outil, où vous pouvez les écouter, les renommer, les enregistrer ou les supprimer\u00a0; l'outil ne reçoit jamais le son et rien n'est envoyé.",
  "How to practice": "Comment s'exercer",
  "What this tool uses": "Ce que cet outil utilise",

  // tool/ToolMenu.tsx
  "More actions": "Plus d'actions",

  // tool/ToolPage.tsx
  "Tool | Practice Lab": "Outil | Practice Lab",
  "A practice tool in your library.":
    "Un outil d'entraînement de votre bibliothèque.",
  "This tool is in your library, so the link opens it only for you. To share it, publish it to the community.":
    "Cet outil est dans votre bibliothèque\u00a0: le lien ne l'ouvre que pour vous. Pour le partager, publiez-le dans la communauté.",
  '"{title}" is in Recently deleted':
    "«\u00a0{title}\u00a0» est dans Supprimés récemment",
  "You deleted it {when}. Restore it to use it again, or find it under [Recently deleted](/tools#recently-deleted) in your library.":
    "Vous l'avez supprimé {when}. Restaurez-le pour le réutiliser, ou retrouvez-le dans [Supprimés récemment](/tools#recently-deleted) dans votre bibliothèque.",
  "Couldn't restore it.": "Impossible de le restaurer.",
  "Restoring…": "Restauration…",
  "This tool may have been deleted.": "Cet outil a peut-être été supprimé.",
  "{category} · Template": "{category} · Modèle",
  "{category} · saved {when}": "{category} · enregistré {when}",

  // tool/ToolPageLayout.tsx
  "Customize with AI": "Personnaliser avec l'IA",
  "Previous tool": "Outil précédent",
  "Next tool": "Outil suivant",

  // tool/add-template.ts
  "Added from Templates": "Ajouté depuis les modèles",

  // tool/useDeleteTool.tsx
  "Couldn't delete it": "Suppression impossible",
  OK: "OK",
  'Delete "{title}"?': "Supprimer «\u00a0{title}\u00a0»\u00a0?",
  "It moves to **Recently deleted** in your library, with its saved progress. You can restore it there for {count} days; after that it's gone for good.":
    "Il passe dans **Supprimés récemment** dans votre bibliothèque, avec sa progression enregistrée. Vous pouvez l'y restaurer pendant {count} jours\u00a0; ensuite, il disparaît définitivement.",
  "**It's published to the community.** Deleting it takes it out of the community now. Restoring it later won't publish it again; ratings stay attached in case you do. Copies other people added stay theirs.":
    "**Il est publié dans la communauté.** Le supprimer le retire de la communauté immédiatement. Le restaurer plus tard ne le republiera pas\u00a0; les notes restent attachées au cas où vous le feriez. Les copies ajoutées par d'autres personnes restent les leurs.",
  "Delete and unpublish": "Supprimer et dépublier",
  'Deleted "{title}". It\'s in Recently deleted.':
    "«\u00a0{title}\u00a0» a été supprimé. Il est dans Supprimés récemment.",

  // ui/DataGrid.tsx
  "Loading table…": "Chargement du tableau…",

  // ui/DataGridImpl.tsx
  "Search {what}": "Rechercher dans {what}",

  // ui/Dictation.tsx
  "Allow the microphone for this site to speak instead of typing.":
    "Autorisez le micro pour ce site pour parler au lieu de taper.",
  "No microphone was found.": "Aucun micro n'a été trouvé.",
  "Speech needs an internet connection in this browser.":
    "Dans ce navigateur, la voix nécessite une connexion internet.",
  "Couldn't hear that. Try again.": "Impossible d'entendre. Réessayez.",
  "Couldn't start the microphone. Try again.":
    "Impossible de démarrer le micro. Réessayez.",
  "Stop listening": "Arrêter l'écoute",
  "Speak instead of typing": "Parler au lieu de taper",

  // ui/PageHeader.tsx
  Breadcrumb: "Fil d'Ariane",

  // videos/PlaylistLibrary.tsx
  "Couldn't update the playlist.": "Impossible de mettre à jour la playlist.",
  "Delete this playlist?": "Supprimer cette playlist\u00a0?",
  "Delete {title} everywhere it’s linked. Videos saved individually will stay available.":
    "Supprime {title} partout où elle est liée. Les vidéos enregistrées séparément restent disponibles.",
  "Delete playlist": "Supprimer la playlist",
  Playlists: "Playlists",
  "New playlist": "Nouvelle playlist",
  "Couldn't load your playlists.": "Impossible de charger vos playlists.",
  "Loading playlists…": "Chargement des playlists…",
  "Playlist name": "Nom de la playlist",
  "Create playlist": "Créer la playlist",
  "No playlists yet.": "Pas encore de playlists.",
  "{count} videos": { one: "{count} vidéo", other: "{count} vidéos" },
  "Done editing": "Terminer",
  "Edit playlist": "Modifier la playlist",
  "Rename playlist": "Renommer la playlist",
  "Save name": "Enregistrer le nom",
  "Add to playlist": "Ajouter à la playlist",
  "Paste a YouTube link": "Coller un lien YouTube",
  "This playlist holds the maximum of {count} videos.":
    "Cette playlist contient déjà le maximum de {count} vidéos.",
  "Play playlist": "Lire la playlist",
  "Playlist videos": "Vidéos de la playlist",
  "Move {title} up": "Monter {title}",
  "Move {title} down": "Descendre {title}",
  "Remove {title} from playlist": "Retirer {title} de la playlist",

  // videos/VideoForms.tsx
  "Video title (optional)": "Titre de la vidéo (facultatif)",
  "Save to": "Enregistrer dans",
  "Save video link": "Enregistrer le lien de la vidéo",
  "No other saved videos to add.": "Aucune autre vidéo enregistrée à ajouter.",
  "Saved video": "Vidéo enregistrée",
  "Choose a video": "Choisissez une vidéo",

  // videos/VideoResources.tsx
  "Couldn't update the lesson. Try again.":
    "Impossible de mettre à jour le cours. Réessayez.",
  "Couldn't update the routine. Try again.":
    "Impossible de mettre à jour la routine. Réessayez.",
  "Video saved to the playlist.": "Vidéo enregistrée dans la playlist.",
  "This lesson can hold up to {count} videos.":
    "Ce cours peut contenir jusqu'à {count} vidéos.",
  "This routine can hold up to {count} videos.":
    "Cette routine peut contenir jusqu'à {count} vidéos.",
  "This video is already on the lesson.": "Cette vidéo est déjà dans le cours.",
  "This video is already on the routine.":
    "Cette vidéo est déjà dans la routine.",
  "YouTube videos": "Vidéos YouTube",
  "Add a saved video": "Ajouter une vidéo enregistrée",
  "Link a playlist": "Lier une playlist",
  "This lesson": "Ce cours",
  "This routine": "Cette routine",
  "Couldn't load your saved videos.":
    "Impossible de charger vos vidéos enregistrées.",
  "Add to lesson": "Ajouter au cours",
  "Add to routine": "Ajouter à la routine",
  "All your playlists are linked here.":
    "Toutes vos playlists sont déjà liées ici.",
  "Create a playlist in the YouTube library first.":
    "Créez d'abord une playlist dans la bibliothèque YouTube.",
  "The playlist limit has been reached.":
    "La limite de playlists est atteinte.",
  "Playlist linked to the lesson.": "Playlist liée au cours.",
  "Playlist linked to the routine.": "Playlist liée à la routine.",
  Playlist: "Playlist",
  "Choose a playlist": "Choisissez une playlist",
  "Link to lesson": "Lier au cours",
  "Link to routine": "Lier à la routine",
  "No videos attached.": "Aucune vidéo jointe.",
  "Individual videos": "Vidéos individuelles",
  "Video removed from the lesson.": "Vidéo retirée du cours.",
  "Video removed from the routine.": "Vidéo retirée de la routine.",
  "Remove from lesson": "Retirer du cours",
  "Remove from routine": "Retirer de la routine",
  "Linked playlists": "Playlists liées",
  "Playlist unavailable": "Playlist indisponible",
  "Playlist unlinked from the lesson.": "Playlist détachée du cours.",
  "Playlist unlinked from the routine.": "Playlist détachée de la routine.",
  "Unlink playlist": "Détacher la playlist",
  "This playlist is empty.": "Cette playlist est vide.",

  // videos/YouTubePlayer.tsx
  "{index} of {total}": "{index} sur {total}",
  "Going to the next video…": "Passage à la vidéo suivante…",
  "Previous video": "Vidéo précédente",
  "Next video": "Vidéo suivante",
  "Auto-advance": "Enchaînement automatique",
  "Watch on YouTube": "Regarder sur YouTube",

  // workshop/AiBar.tsx
  "Request and plan": "Demande et plan",

  // workshop/ModelPicker.tsx
  "Search models": "Rechercher un modèle",
  "Use {id}": "Utiliser {id}",
  "No model matches.": "Aucun modèle ne correspond.",

  // workshop/PromptPictures.tsx
  "That isn't a picture.": "Ce n'est pas une image.",
  "Picture {number} for the AI": "Image {number} pour l'IA",
  "Remove picture {number}": "Retirer l'image {number}",
  "Add another picture": "Ajouter une autre image",
  "Add a picture": "Ajouter une image",
  "Paste a picture of a tool into the box. The AI can see it.":
    "Collez l'image d'un outil dans la zone. L'IA peut la voir.",

  // workshop/WorkshopPage.tsx
  "Describe a change": "Décrire un changement",

  // workshop/model-choices.ts
  "Auto: picks a model for each request":
    "Auto : choisit un modèle pour chaque demande",

  // workshop/model-guide.ts
  "Best quality": "Meilleure qualité",
  Fastest: "Le plus rapide",
  "Strong all-rounder": "Polyvalent et solide",
  Cheapest: "Le moins cher",
  Balanced: "Équilibré",
  "Small and cheap": "Petit et économique",
  "Newest Opus": "Le dernier Opus",
  Premium: "Premium",
  Alternative: "Alternative",
  "New · open weights": "Nouveau · poids ouverts",
  "Strong, cheap input": "Solide, entrée peu chère",
  "Lower cost": "Moins cher",

  // workshop/prompt-images.ts
  "Couldn't read that picture. Try a JPEG or PNG screenshot.":
    "Impossible de lire cette image. Essayez une capture d'écran JPEG ou PNG.",
  "That picture is too large. Try a smaller one.":
    "Cette image est trop grande. Essayez-en une plus petite.",
  "You can attach up to 3 pictures. Remove one to add another.":
    "Vous pouvez joindre jusqu'à 3 images. Retirez-en une pour en ajouter une autre.",

  // workshop/useGeneration.ts
  "“{title}” is ready. It's in Your tools.":
    "« {title} » est prêt. Vous le trouverez dans Vos outils.",

  // library/site-meta.ts
  "Practice Lab Music · Metronome, Tuner and Practice Tools":
    "Practice Lab Music · Métronome, accordeur et outils d'entraînement",
  "Start practicing in one press: a free metronome, tuner, chord play-along and looper, with no account. When nothing fits, describe a tool and AI builds it.":
    "Commencez à vous exercer d'une pression\u00a0: métronome, accordeur, accompagnement d'accords et looper gratuits, sans compte. Si rien ne convient, décrivez un outil et l'IA le crée.",
  "Practice Lab Music · Music Practice Tools":
    "Practice Lab Music · Outils d'entraînement musical",
  "Free metronomes, ear trainers, rhythm and reading drills, plus practice tools shared by the community.":
    "Métronomes, entraîneurs d'oreille, exercices de rythme et de lecture gratuits, et des outils d'entraînement partagés par la communauté.",
  "Free Music Practice Templates · Practice Lab Music":
    "Modèles gratuits d'entraînement musical · Practice Lab Music",
  "Browse free metronomes, ear trainers, rhythm and sight-reading drills, tuners and play-alongs. Open any tool in your browser without an account.":
    "Parcourez métronomes, entraîneurs d'oreille, exercices de rythme et de déchiffrage, accordeurs et accompagnements gratuits. Ouvrez n'importe quel outil dans votre navigateur, sans compte.",

  // library/seo.ts
  Metronome: "Métronome",
  "Play-along": "Jouer avec accompagnement",
  Rhythm: "Rythme",
  "Ear training": "Entraînement de l'oreille",
  Technique: "Technique",
  "Sight-reading": "Déchiffrage",
  Theory: "Théorie",
  Pitch: "Justesse",
  "Chords and harmony": "Accords et harmonie",
  "Reading music": "Lecture musicale",
  Guitar: "Guitare",
  "Piano and keyboard": "Piano et clavier",
  Intonation: "Intonation",
  "Practice habits": "Habitudes d'entraînement",
  "Loop a Video Lick or Transcribe by Ear":
    "Boucler un plan vidéo ou relever à l'oreille",
  "Play it, get the chords: record yourself or open a song for a chord chart with key and tempo. Or loop a lick from a YouTube, TikTok or Facebook video.":
    "Jouez-le, obtenez les accords\u00a0: enregistrez-vous ou ouvrez un morceau pour obtenir une grille d'accords avec la tonalité et le tempo. Ou bouclez un plan d'une vidéo YouTube, TikTok ou Facebook.",
  "Learning a lick or groove you found online. Repeating one short passage until it's clean builds accuracy faster than playing the whole clip. With your own recording it's ear training with real music: transcribing builds your ear, vocabulary and feel faster than drills alone.":
    "Apprendre un plan ou un groove trouvé en ligne. Répéter un court passage jusqu'à ce qu'il soit propre donne de la précision plus vite que de jouer tout l'extrait. Avec votre propre enregistrement, c'est de l'entraînement de l'oreille sur de la vraie musique\u00a0: relever développe l'oreille, le vocabulaire et le feeling plus vite que les seuls exercices.",
  "Pick a short YouTube phrase. Use Mark start just before the first note and Mark end just after the last. Play along, counting a clean rep only when you get both the notes and the timing right.":
    "Choisissez une courte phrase sur YouTube. Utilisez «\u00a0Mark start\u00a0» juste avant la première note et «\u00a0Mark end\u00a0» juste après la dernière. Jouez par-dessus et ne comptez une répétition propre que si les notes et le placement sont justes.",
  "Paste a video link or choose My recording to open a file.":
    "Collez un lien vidéo ou choisissez «\u00a0My recording\u00a0» pour ouvrir un fichier.",
  "Loop a Video or Transcribe by Ear":
    "Boucler une vidéo ou relever à l'oreille",
  "Online Metronome – Any Time Signature, Free":
    "Métronome en ligne – toutes les mesures, gratuit",
  "A free online metronome that can go silent for whole bars or drop beats at random, with tap tempo, 1/4 to 12/8, groove patterns and a speed trainer.":
    "Un métronome en ligne gratuit qui peut se taire pendant des mesures entières ou sauter des temps au hasard, avec tap tempo, de 1/4 à 12/8, motifs rythmiques et montée de tempo.",
  "Steady time at any tempo and in any meter. Hear the beat you count, with the subdivisions between, and silence beats or whole bars to practise feeling the time rather than hearing every click.":
    "Une pulsation stable à tout tempo et dans toute mesure. Entendez le temps que vous comptez, avec les subdivisions entre les deux, et coupez des temps ou des mesures entières pour apprendre à sentir le temps plutôt qu'entendre chaque clic.",
  "Set 4/4 at 70 BPM. Count “one, two, three, four” and clap on two and four. Once that feels steady, keep clapping and say the numbers silently.":
    "Réglez 4/4 à 70 BPM. Comptez «\u00a0un, deux, trois, quatre\u00a0» et frappez dans les mains sur deux et quatre. Quand c'est stable, continuez à frapper et comptez dans votre tête.",
  "Press Play and count one beat per click.":
    "Appuyez sur «\u00a0Play\u00a0» et comptez un temps par clic.",
  "Online Metronome with Silent Bars":
    "Métronome en ligne avec mesures silencieuses",
  "Metronome with Silent Bars – Timing Trainer":
    "Métronome avec mesures silencieuses – entraîneur de mise en place",
  "Keep time through two bars of silence and see where you land when the click comes back. Offbeat and three-tempo drills too. Free, no account needed.":
    "Gardez la pulsation pendant deux mesures de silence et voyez où vous tombez quand le clic revient. Aussi des exercices à contretemps et à trois tempos. Gratuit, sans compte.",
  "Steady internal time. When the click drops out, keep playing and listen for whether you arrive early, late or in time when it returns. An optional tempo ramp helps you work up to a target speed. Two more drills: hold the beat while the click moves to the offbeats, and play one phrase at three shuffled tempos.":
    "Une pulsation intérieure stable. Quand le clic disparaît, continuez à jouer et écoutez si vous arrivez en avance, en retard ou en place quand il revient. Une montée de tempo facultative vous aide à atteindre une vitesse cible. Deux autres exercices\u00a0: tenir le temps pendant que le clic passe aux contretemps, et jouer une phrase à trois tempos mélangés.",
  "Try two bars with the click and two without at 70 BPM. Tap the pad on every beat after the count-in. If you come back early, give each beat a little more space on the next pass.":
    "Essayez deux mesures avec le clic et deux sans, à 70 BPM. Tapez le pad sur chaque temps après le décompte. Si vous revenez en avance, laissez un peu plus de place à chaque temps au passage suivant.",
  "In Silent bars, press Play and keep tapping when the clicks stop.":
    "Dans «\u00a0Silent bars\u00a0», appuyez sur «\u00a0Play\u00a0» et continuez à taper quand les clics s'arrêtent.",
  "Metronome with Silent Bars": "Métronome avec mesures silencieuses",
  "Chord Progression Play-Along with Bass and Drums":
    "Jouer des grilles d'accords avec basse et batterie",
  "Build any chord progression by pressing notes and play along with a band, see each chord's shape on guitar, ukulele or piano, or improvise in all 12 keys.":
    "Construisez n'importe quelle grille d'accords en appuyant sur des notes et jouez avec un groupe, voyez la forme de chaque accord à la guitare, au ukulélé ou au piano, ou improvisez dans les 12 tonalités.",
  "Clean chord changes in time, and improvising in every key. Seeing the next chord ahead and hearing a band keeps you changing on the downbeat; the chord shapes, chosen so your fingers move as little as possible, show a playable voicing for each chord, and the scale for each chord shows which notes to solo with.":
    "Des changements d'accords propres et en place, et l'improvisation dans toutes les tonalités. Voir l'accord suivant à l'avance et entendre un groupe vous fait changer sur le premier temps\u00a0; les formes d'accords, choisies pour que vos doigts bougent le moins possible, montrent une position jouable pour chaque accord, et la gamme de chaque accord indique les notes pour improviser.",
  "Under Ready-made, choose Pop I–V–vi–IV in C. Play C, G, Am and F once each, counting four beats per chord. Press Loop bars, then the G bar and the Am bar, to repeat just that change.":
    "Dans «\u00a0Ready-made\u00a0», choisissez «\u00a0Pop I–V–vi–IV in C\u00a0». Jouez C, G, Am et F une fois chacun, en comptant quatre temps par accord. Appuyez sur «\u00a0Loop bars\u00a0», puis sur la mesure de G et celle de Am pour boucler uniquement ce changement.",
  "Press Play and change chords as each new bar lights up.":
    "Appuyez sur «\u00a0Play\u00a0» et changez d'accord quand chaque nouvelle mesure s'allume.",
  "Chord Progression Play-Along": "Jouer sur des grilles d'accords",
  "Online Drum Machine for Practice – 16-Step Grooves":
    "Boîte à rythmes en ligne pour s'exercer – grooves en 16 pas",
  "A free 16-step drum machine to practice along with. Start from a preset groove, make it up to four bars long, edit the steps, add swing and accents.":
    "Une boîte à rythmes gratuite en 16 pas pour s'exercer avec. Partez d'un groove prédéfini, allongez-le jusqu'à quatre mesures, modifiez les pas, ajoutez du swing et des accents.",
  "Playing in the pocket with a groove instead of a bare click, and hearing how kick, snare and hi-hat patterns shape a feel.":
    "Jouer dans le pocket avec un groove plutôt qu'un simple clic, et entendre comment les motifs de grosse caisse, caisse claire et charleston façonnent le feeling.",
  "Start with the rock groove. Listen for the snare on beats two and four. Add a kick just before beat three and listen for how it changes the feel. Tap the same step again to accent it or turn it off.":
    "Commencez par le groove rock. Écoutez la caisse claire sur les temps deux et quatre. Ajoutez une grosse caisse juste avant le temps trois et écoutez comment le feeling change. Touchez de nouveau le même pas pour l'accentuer ou le désactiver.",
  "Press Play, then tap a square to change the beat.":
    "Appuyez sur «\u00a0Play\u00a0», puis touchez une case pour changer le rythme.",
  "Online Drum Machine for Practice": "Boîte à rythmes en ligne pour s'exercer",
  "Rhythm Reading Practice with Timing Feedback":
    "Lecture rythmique avec retour sur la mise en place",
  "Read a one-bar rhythm, hear it once, then tap, clap or play it with the click. Every note is scored in milliseconds, early or late.":
    "Lisez un rythme d'une mesure, écoutez-le une fois, puis tapez-le, frappez-le ou jouez-le avec le clic. Chaque note est évaluée en millisecondes, en avance ou en retard.",
  "Reading rhythms and placing every note accurately. The millisecond feedback shows whether you rush or drag, and on which notes.":
    "Lire des rythmes et placer chaque note avec précision. Le retour en millisecondes montre si vous précipitez ou traînez, et sur quelles notes.",
  "Choose Eighths from the music menu. Count “one and two and three and four and” and tap only on the written notes. In bar two, tap twice on beat two. Choose Hear your timing to compare your taps with the score.":
    "Choisissez «\u00a0Eighths\u00a0» dans le menu de musique. Comptez «\u00a0un et deux et trois et quatre et\u00a0» et ne tapez que sur les notes écrites. À la deuxième mesure, tapez deux fois sur le temps deux. Choisissez «\u00a0Hear your timing\u00a0» pour comparer vos frappes à la partition.",
  "Press Play and tap along with the warm-up bar. Keep going for four more bars.":
    "Appuyez sur «\u00a0Play\u00a0» et tapez avec la mesure d'échauffement. Continuez pendant quatre mesures de plus.",
  "Press Start, read ahead, then tap the notes after the count-in.":
    "Appuyez sur «\u00a0Start\u00a0», lisez en avance, puis tapez les notes après le décompte.",
  "Rhythm Reading with Timing Feedback":
    "Lecture rythmique avec retour sur la mise en place",
  "Ear Training: Intervals, Chords, Scales and Progressions":
    "Entraînement de l'oreille\u00a0: intervalles, accords, gammes et grilles",
  "Free ear training: name intervals, chord qualities, scales and modes, or a chord progression a band loops. Each tracks your accuracy.":
    "Entraînement de l'oreille gratuit\u00a0: nommez des intervalles, des types d'accords, des gammes et des modes, ou une grille qu'un groupe joue en boucle. Chaque exercice suit votre précision.",
  "Hearing intervals, chord qualities, scales and progressions, the foundation for playing by ear, transcribing and singing in tune.":
    "Reconnaître à l'oreille intervalles, types d'accords, gammes et grilles\u00a0: la base pour jouer d'oreille, relever et chanter juste.",
  "Sing the two notes back before answering. Try singing from C up to F for a fourth, C up to G for a fifth, or C to the next C for an octave. Press Replay to check the jump.":
    "Chantez les deux notes avant de répondre. Essayez de chanter de C à F en montant pour une quarte, de C à G pour une quinte, ou de C au C suivant pour une octave. Appuyez sur «\u00a0Replay\u00a0» pour vérifier le saut.",
  "In Intervals, press Start and name the distance between the notes.":
    "Dans «\u00a0Intervals\u00a0», appuyez sur «\u00a0Start\u00a0» et nommez l'écart entre les notes.",
  "Interval and Chord Ear Training": "Oreille\u00a0: intervalles et accords",
  "Vocal Warm-Ups in Your Range – Sirens, Scales, Lip Trills":
    "Échauffements vocaux dans votre tessiture – sirènes, gammes et trilles des lèvres",
  "Sirens, five-note scales and lip trills played in your comfortable range, a half step higher each time up to the top and back down. Find your range by singing.":
    "Sirènes, gammes de cinq notes et trilles des lèvres dans votre tessiture confortable, un demi-ton plus haut à chaque fois jusqu'en haut, puis en redescendant. Trouvez votre tessiture en chantant.",
  "A voice that's warm and free before you sing: smooth register changes, an easy top, and patterns that stay where your voice is comfortable.":
    "Une voix chaude et libre avant de chanter\u00a0: des passages de registre fluides, un aigu facile et des motifs qui restent là où votre voix est à l'aise.",
  "Try the lip trill. Listen to the five notes, then follow the piano up and back down with a steady stream of air. Stop or lower the top note if it feels strained.":
    "Essayez le trille des lèvres. Écoutez les cinq notes, puis suivez le piano en montant et en redescendant avec un souffle régulier. Arrêtez ou baissez la note la plus aiguë si elle force.",
  "Set a comfortable range, choose an exercise and press Start.":
    "Réglez une tessiture confortable, choisissez un exercice et appuyez sur «\u00a0Start\u00a0».",
  "Vocal Warm-Ups in Your Range": "Échauffements vocaux dans votre tessiture",
  "Chromatic Tuner and Tuning Drone":
    "Accordeur chromatique et bourdon d'accord",
  "Tune guitar, bass, ukulele, strings or winds in cents with a steady needle, or play long tones against a drone tuned pure. Concert pitch from 415 to 466 Hz.":
    "Accordez guitare, basse, ukulélé, cordes ou vents en cents avec une aiguille stable, ou jouez des sons tenus contre un bourdon juste. Diapason de 415 à 466 Hz.",
  "Landing on the pitch, whether that's an open string or any note: a steady needle shows the last little turn of the peg. The Drone trains playing in tune by listening, not looking: against it you hear the slow beating when you're slightly off, and adjust until it disappears.":
    "Arriver juste, que ce soit une corde à vide ou n'importe quelle note\u00a0: une aiguille stable montre le dernier petit tour de la mécanique. Le bourdon entraîne à jouer juste en écoutant, pas en regardant\u00a0: contre lui, vous entendez le battement lent quand vous êtes un peu à côté, et vous ajustez jusqu'à ce qu'il disparaisse.",
  "Pluck one string and let the needle settle. Left of center means flat, right means sharp. Adjust a little, pluck again and aim for zero. Mute the other strings if the note name jumps.":
    "Pincez une corde et laissez l'aiguille se stabiliser. À gauche du centre, c'est trop bas\u00a0; à droite, trop haut. Ajustez un peu, pincez de nouveau et visez le zéro. Étouffez les autres cordes si le nom de la note saute.",
  "In Tuner, press Start listening and play one steady note.":
    "Dans «\u00a0Tuner\u00a0», appuyez sur «\u00a0Start listening\u00a0» et jouez une note tenue.",
  "Chromatic Tuner and Drone": "Accordeur chromatique et bourdon",
  "Staff Reader – Notes, Intervals, Scales and Chords":
    "Lecture sur la portée – notes, intervalles, gammes et accords",
  "Read the staff four ways: find a note on the keyboard, name an interval, name a written scale, or name a chord and its inversion. Any clef.":
    "Lisez la portée de quatre façons\u00a0: trouvez une note sur le clavier, nommez un intervalle, nommez une gamme écrite, ou nommez un accord et son renversement. N'importe quelle clé.",
  "Reading notes, intervals, scales and chords on the staff quickly, the base of sight-reading and of harmony on the page.":
    "Lire vite notes, intervalles, gammes et accords sur la portée, la base du déchiffrage et de l'harmonie sur la page.",
  "In treble clef, the spaces from bottom to top spell F, A, C, E. Use the nearest space to work out a line note. For example, the line between F and A is G.":
    "En clé de sol, les interlignes de bas en haut se lisent F, A, C, E. Servez-vous de l'interligne le plus proche pour trouver une note sur une ligne. Par exemple, la ligne entre F et A est G.",
  "In Notes, tap the piano key that matches the note on the staff.":
    "Dans «\u00a0Notes\u00a0», touchez la touche de piano qui correspond à la note sur la portée.",
  "Note, Interval, Scale and Chord Reading":
    "Lecture de notes, intervalles, gammes et accords",
  "Guitar and Bass Tab Riff Trainer":
    "Entraîneur de riffs en tablature, guitare et basse",
  "Learn a riff from tab: each note falls onto its string and fret as it loops. Pick one, open a file, or write your own by pressing the neck.":
    "Apprenez un riff en tablature\u00a0: chaque note tombe sur sa corde et sa case pendant que le passage boucle. Choisissez-en un, ouvrez un fichier ou écrivez le vôtre en appuyant sur le manche.",
  "Reading tab and getting a riff under your fingers. Seeing the next note land on the neck, at a tempo you can play cleanly, builds accuracy before speed.":
    "Lire la tablature et mettre un riff dans les doigts. Voir la note suivante arriver sur le manche, à un tempo que vous jouez proprement, construit la précision avant la vitesse.",
  "Choose Low E from the music menu and listen to the first loop. The bottom line is the thickest string. Play it open for 0, then use your index and ring fingers for frets 3 and 5. Aim for three even loops.":
    "Choisissez «\u00a0Low E\u00a0» dans le menu de musique et écoutez la première boucle. La ligne du bas est la corde la plus grosse. Jouez-la à vide pour le 0, puis utilisez l'index et l'annulaire pour les cases 3 et 5. Visez trois boucles régulières.",
  "Press Start and play each fret on the string shown.":
    "Appuyez sur «\u00a0Start\u00a0» et jouez chaque case sur la corde indiquée.",
  "Trade Fours – Rhythm Call and Response Trainer":
    "Trade fours – entraîneur d'appel et réponse rythmique",
  "Trade phrases with a virtual bandmate over a backing band. Echo its rhythm or its notes, or answer with your own, and see how each trade lines up.":
    "Échangez des phrases avec un partenaire virtuel sur un groupe d'accompagnement. Reprenez son rythme ou ses notes, ou répondez avec votre idée, et voyez comment chaque échange se place.",
  "Hearing a rhythm and playing it straight back, and keeping your own ideas on the grid while the band keeps going, as in a jam or jazz solo trades.":
    "Entendre un rythme et le renvoyer tel quel, et garder vos idées sur la grille pendant que le groupe continue, comme dans une jam ou les trades d'un solo de jazz.",
  "Choose Echo the rhythm and 1 bar. Count four beats while you listen, then keep counting as you tap. Leave the same gaps you heard. Move to two bars when you can echo three phrases cleanly.":
    "Choisissez «\u00a0Echo the rhythm\u00a0» et 1 mesure. Comptez quatre temps pendant que vous écoutez, puis continuez à compter en tapant. Laissez les mêmes silences que vous avez entendus. Passez à deux mesures quand vous renvoyez trois phrases proprement.",
  "In Echo the rhythm, press Start, listen to the bandmate, then tap it back.":
    "Dans «\u00a0Echo the rhythm\u00a0», appuyez sur «\u00a0Start\u00a0», écoutez le partenaire, puis retapez-le.",
  "Trade Fours Rhythm Trainer": "Entraîneur rythmique Trade fours",
  "Polyrhythm Trainer – 3 Against 2, 4 Against 3":
    "Entraîneur de polyrythmies – 3 contre 2, 4 contre 3",
  "Hear two voices play 3 against 2, 4 against 3 or 5 against 4, then play one voice or both hands yourself. Every note is scored early or late.":
    "Entendez deux voix jouer 3 contre 2, 4 contre 3 ou 5 contre 4, puis jouez une voix ou les deux mains. Chaque note est évaluée en avance ou en retard.",
  "Feeling two pulses at once and keeping each hand independent. Seeing where both voices land on the shared grid makes the pattern easy to learn, and the scoring shows which voice drifts.":
    "Sentir deux pulsations à la fois et garder chaque main indépendante. Voir où les deux voix tombent sur la grille commune rend le motif facile à apprendre, et l'évaluation montre quelle voix dérive.",
  "For 3 against 2, count six equal pulses. Tap the low part on 1 and 4 while the high part plays on 1, 3 and 5. Listen for both parts landing together on 1.":
    "Pour 3 contre 2, comptez six pulsations égales. Tapez la partie grave sur 1 et 4 pendant que l'aiguë joue sur 1, 3 et 5. Écoutez les deux parties qui se rejoignent sur 1.",
  "Press Play, listen for one cycle, then play the low part.":
    "Appuyez sur «\u00a0Play\u00a0», écoutez un cycle, puis jouez la partie grave.",
  "Polyrhythm Trainer: 3:2, 4:3, 5:4":
    "Entraîneur de polyrythmies\u00a0: 3:2, 4:3, 5:4",
  "One-Minute Chord Changes – Count Your Switches":
    "Changements d'accords en une minute – comptez vos enchaînements",
  "Count how many clean changes you make between two chords in a minute, with the shapes shown for guitar, ukulele or keyboard. Your best for each pair is kept.":
    "Comptez combien d'enchaînements propres vous faites entre deux accords en une minute, avec les formes pour guitare, ukulélé ou clavier. Votre meilleur pour chaque paire est conservé.",
  "Fast, clean chord changes. A daily minute on the pairs that slow you down builds the finger memory that keeps songs flowing.":
    "Des changements d'accords rapides et propres. Une minute par jour sur les paires qui vous ralentissent construit la mémoire des doigts qui fait avancer les morceaux.",
  "Start with C and G. When G appears, switch and strum. If every string you need rings clearly, tap the pad once. Do the same on the way back to C. Count changes in both directions.":
    "Commencez par C et G. Quand G apparaît, changez et grattez. Si chaque corde utile sonne clairement, tapez le pad une fois. Faites de même au retour vers C. Comptez les changements dans les deux sens.",
  "Hold the first chord during the count-in. Tap after each clean switch.":
    "Tenez le premier accord pendant le décompte. Tapez après chaque enchaînement propre.",
  "One-Minute Chord Changes Trainer":
    "Entraîneur de changements d'accords en une minute",
  "Sight-Reading Practice That Listens to You": "Déchiffrage qui vous écoute",
  "Play a tune from the music on any instrument or your voice. It listens, marks each note right or wrong, and plays the passage for you after a miss.":
    "Jouez un air d'après la partition, sur n'importe quel instrument ou avec la voix. Il vous écoute, marque chaque note juste ou fausse et vous joue le passage après une erreur.",
  "Turning written notes into the right sounds on your own instrument, with feedback on every note and the music played back when you slip. Wait for me holds each note until you find it, one hand or both, before you play it in time.":
    "Transformer les notes écrites en sons justes sur votre instrument, avec un retour sur chaque note et la musique rejouée quand vous vous trompez. «\u00a0Wait for me\u00a0» tient chaque note jusqu'à ce que vous la trouviez, d'une main ou des deux, avant de la jouer en mesure.",
  "Choose C steps from the music menu. Read the first bar as C, D, E, G. Play the four bars through without stopping, holding the final C for the whole bar. Try again at a slower speed if you miss the same note twice.":
    "Choisissez «\u00a0C steps\u00a0» dans le menu de musique. Lisez la première mesure comme C, D, E, G. Jouez les quatre mesures d'affilée, sans vous arrêter, en tenant le C final toute la mesure. Réessayez plus lentement si vous manquez deux fois la même note.",
  "In Tunes, choose Hear it to listen or Start to play after the count-in.":
    "Dans «\u00a0Tunes\u00a0», choisissez «\u00a0Hear it\u00a0» pour écouter ou «\u00a0Start\u00a0» pour jouer après le décompte.",
  "Play It as Written: Sight-Reading":
    "Jouez-le comme c'est écrit\u00a0: déchiffrage",
  "Sing-Back Ear Training – Intervals and Melodies":
    "Chanter ce que vous entendez – intervalles et mélodies",
  "Hear one note, an interval or a short melody and sing or play it back. The microphone checks every note in cents, and the level moves up or down with you.":
    "Entendez une note, un intervalle ou une courte mélodie et chantez-la ou jouez-la en retour. Le micro vérifie chaque note en cents, et le niveau monte ou descend avec vous.",
  "Hearing a melody in your head and singing it in tune: the link between ear and voice behind sight-singing, harmony singing and playing by ear.":
    "Entendre une mélodie dans la tête et la chanter juste\u00a0: le lien entre l'oreille et la voix derrière le déchiffrage chanté, le chant en harmonie et le jeu d'oreille.",
  "Try One note with headphones. Hum the pitch and hold it steady for half a second. If the result is sharp, sing a little lower. If it’s flat, sing a little higher.":
    "Essayez «\u00a0One note\u00a0» au casque. Fredonnez la hauteur et tenez-la stable une demi-seconde. Si le résultat est trop haut, chantez un peu plus bas. S'il est trop bas, chantez un peu plus haut.",
  "Press Start, listen, then sing the note back in a comfortable octave.":
    "Appuyez sur «\u00a0Start\u00a0», écoutez, puis chantez la note en retour dans une octave confortable.",
  "Sing-Back Intervals and Melodies":
    "Renvoyer intervalles et mélodies en chantant",
  "Online Looper Pedal – Record and Overdub Loops":
    "Pédale looper en ligne – enregistrez et superposez des boucles",
  "A looper pedal in the browser: record from a microphone or audio interface, a MIDI keyboard, or an audio file. Stack overdubs, undo layers, and save a WAV.":
    "Une pédale looper dans le navigateur\u00a0: enregistrez depuis un micro ou une interface audio, un clavier MIDI ou un fichier audio. Empilez des overdubs, annulez des couches et enregistrez un WAV.",
  "Keeping time with yourself: a loop never drifts, so every rushed or dragged bar is heard on the next pass, and building parts over it trains steady rhythm and listening.":
    "Tenir le temps avec vous-même\u00a0: une boucle ne dérive jamais, donc chaque mesure précipitée ou traînée s'entend au passage suivant, et construire des parties par-dessus entraîne un rythme stable et l'écoute.",
  "Choose With a click and two bars. Clap on beats two and four of each bar. When recording stops, press Play and listen across the join. Put on headphones and use Overdub to add a low note on each downbeat.":
    "Choisissez «\u00a0With a click\u00a0» et deux mesures. Frappez sur les temps deux et quatre de chaque mesure. Quand l'enregistrement s'arrête, appuyez sur «\u00a0Play\u00a0» et écoutez la jointure. Mettez un casque et utilisez «\u00a0Overdub\u00a0» pour ajouter une note grave sur chaque premier temps.",
  "Press Record, play after the count-in, then press Play to hear the loop.":
    "Appuyez sur «\u00a0Record\u00a0», jouez après le décompte, puis appuyez sur «\u00a0Play\u00a0» pour entendre la boucle.",
  "Online Looper Pedal": "Pédale looper en ligne",
  "MusicXML Score Player – Loop, Slow Down and Play Along":
    "Lecteur de partitions MusicXML – bouclez, ralentissez et jouez avec",
  "Open a MusicXML score from MuseScore, Sibelius, Finale or Dorico. The notes light up as it plays: loop bars, slow down, mute a part, or let it wait for you.":
    "Ouvrez une partition MusicXML de MuseScore, Sibelius, Finale ou Dorico. Les notes s'allument pendant la lecture\u00a0: bouclez des mesures, ralentissez, coupez une partie ou laissez-la vous attendre.",
  "Learning a real piece from its score: hearing it, looping the hard bars slowly, and playing your part while the others sound.":
    "Apprendre un vrai morceau d'après sa partition\u00a0: l'entendre, boucler lentement les mesures difficiles et jouer votre partie pendant que les autres sonnent.",
  "In Ode to Joy, press Loop bars, then tap bar 1 and bar 2. Slow the music to 75% and play the melody along with it. Then switch off Melody under Hear and play it with just the bass.":
    "Dans «\u00a0Ode to Joy\u00a0», appuyez sur «\u00a0Loop bars\u00a0», puis touchez la mesure 1 et la mesure 2. Ralentissez la musique à 75 % et jouez la mélodie avec elle. Puis désactivez «\u00a0Melody\u00a0» sous «\u00a0Hear\u00a0» et jouez-la avec la seule basse.",
  "Press Try a sample, pick one, then press Play: the notes light up as they sound.":
    "Appuyez sur «\u00a0Try a sample\u00a0», choisissez-en une, puis sur «\u00a0Play\u00a0»\u00a0: les notes s'allument pendant la lecture.",
  "MusicXML Score Player": "Lecteur de partitions MusicXML",
  "Song Studio – Chords, Key, Tempo and a Score from a Recording":
    "Song Studio – accords, tonalité, tempo et partition à partir d’un enregistrement",
  "Open a song you have or record one. Get its key, tempo, sections and chord progression, loop any section, and write the melody and bass as a score.":
    "Ouvrez un morceau que vous possédez ou enregistrez-en un. Obtenez sa tonalité, son tempo, ses sections et sa grille d’accords, mettez une section en boucle et écrivez la mélodie et la basse en partition.",
  "Learning a song from a recording: hearing its form, playing the chords in time, and working out the tune and the bass line.":
    "Apprendre un morceau à partir d’un enregistrement : entendre sa forme, jouer les accords en mesure et relever la mélodie et la ligne de basse.",
  "Open a song you are learning. Press Chorus to loop it and slow the player to 75%. Play the chords along with the loop, then press Lead sheet and compare the melody with what you hear.":
    "Ouvrez un morceau que vous apprenez. Appuyez sur « Chorus » pour le mettre en boucle et ralentissez le lecteur à 75 %. Jouez les accords avec la boucle, puis appuyez sur « Lead sheet » et comparez la mélodie avec ce que vous entendez.",
  "Select “Open a song”, choose a file from your device, and wait a few seconds while it listens.":
    "Sélectionnez « Open a song », choisissez un fichier sur votre appareil et patientez quelques secondes pendant l’écoute.",
  "Song Chords, Key and Tempo Finder":
    "Détecteur d’accords, de tonalité et de tempo",
  "Random Chord Progression and Rhythm": "Grille d'accords et rythme au hasard",
  "Roll a chord progression that moves like a song, a rhythm to play it with, and a short lick in the key. Lock a chord and roll the rest.":
    "Tirez une grille d'accords qui avance comme un morceau, un rythme pour la jouer et un court plan dans la tonalité. Verrouillez un accord et retirez le reste.",
  "Playing changes you didn't choose. The numerals show each chord's job, and the rhythm gives you a specific pattern to strum, clap or comp instead of the same four chords.":
    "Jouer des enchaînements que vous n'avez pas choisis. Les chiffres romains montrent le rôle de chaque accord, et le rythme vous donne un motif précis à gratter, à frapper ou à accompagner, au lieu des mêmes quatre accords.",
  "Clap the rhythm for one pass, then play it on a single note. Keep that rhythm and choose New chords. Lock a chord you like before changing the others again.":
    "Frappez le rythme pendant un passage, puis jouez-le sur une seule note. Gardez ce rythme et choisissez «\u00a0New chords\u00a0». Verrouillez un accord qui vous plaît avant de changer les autres à nouveau.",
  "Press Play, then strum on the filled squares and hold through the pale ones.":
    "Appuyez sur «\u00a0Play\u00a0», puis grattez sur les cases pleines et tenez sur les cases pâles.",
  "Key Signature Practice – Read and Write Them":
    "Armures\u00a0: les lire et les écrire",
  "Name the key a signature stands for, or write the signature for a key: sharps and flats in order, in treble, bass, alto, tenor or the grand staff.":
    "Nommez la tonalité d'une armure, ou écrivez l'armure d'une tonalité\u00a0: dièses et bémols dans l'ordre, en clé de sol, de fa, d'ut 3e, d'ut 4e ou sur la grande portée.",
  "Knowing every key signature both ways: which major key and relative minor it means, and which sharps or flats to write, in what order.":
    "Connaître chaque armure dans les deux sens\u00a0: quelle tonalité majeure et quelle relative mineure elle indique, et quels dièses ou bémols écrire, dans quel ordre.",
  "For major keys, no sharps or flats means C. One sharp means G and one flat means F. For two or more flats, read the second-to-last flat to find the key.":
    "Pour les tonalités majeures, aucun dièse ni bémol signifie C. Un dièse signifie G et un bémol signifie F. À partir de deux bémols, lisez l'avant-dernier bémol pour trouver la tonalité.",
  "In Name the key, count the sharps or flats and pick the key.":
    "Dans «\u00a0Name the key\u00a0», comptez les dièses ou les bémols et choisissez la tonalité.",
  "Key Signature Reading and Writing": "Lire et écrire les armures",
  "Piano Intervals, Chords and Scales – Name the Shape":
    "Intervalles, accords et gammes au piano – nommez la forme",
  "Name the interval, chord or scale lit on the piano keys, or build a named one on the keys or a MIDI keyboard. Spelled correctly from the root.":
    "Nommez l'intervalle, l'accord ou la gamme allumé sur les touches, ou construisez-en un nommé sur les touches ou un clavier MIDI. Orthographié correctement depuis la fondamentale.",
  "Seeing intervals, chords and scales as shapes on the keys, and naming them with the right spelling, so the shapes under your hands have names.":
    "Voir intervalles, accords et gammes comme des formes sur les touches, et les nommer avec la bonne orthographe, pour que les formes sous vos mains aient un nom.",
  "Try root-position triads. Count the half steps from the lowest lit key to the middle one, including black keys. C to E is four, a major third. C to E♭ is three, a minor third.":
    "Essayez les triades en position fondamentale. Comptez les demi-tons de la touche allumée la plus grave à celle du milieu, touches noires comprises. De C à E, c'est quatre, une tierce majeure. De C à E♭, c'est trois, une tierce mineure.",
  "For chords in Name it, choose the root first, then the chord type.":
    "Pour les accords dans «\u00a0Name it\u00a0», choisissez d'abord la fondamentale, puis le type d'accord.",
  "Name Piano Chords and Intervals": "Nommez accords et intervalles au piano",
  "Learn the Guitar Fretboard – Notes, Intervals, Chords":
    "Apprendre le manche de la guitare – notes, intervalles, accords",
  "Name the note, interval or chord marked on a guitar, bass, ukulele or banjo neck, or find a named note string by string. Misses come back.":
    "Nommez la note, l'intervalle ou l'accord marqué sur un manche de guitare, basse, ukulélé ou banjo, ou trouvez une note nommée corde par corde. Les erreurs reviennent.",
  "Knowing the notes on every string and fret, and turning the shapes under your fingers into intervals and chords you can name.":
    "Connaître les notes de chaque corde et de chaque case, et transformer les formes sous vos doigts en intervalles et accords que vous pouvez nommer.",
  "Choose intervals along one string. Count the frets between the two positions, starting at zero on the lower note. Three steps make a minor third and four make a major third.":
    "Choisissez des intervalles le long d'une corde. Comptez les cases entre les deux positions, en partant de zéro sur la note la plus grave. Trois pas font une tierce mineure et quatre une tierce majeure.",
  "In Shapes, press Play to hear the marked notes, then name the shape.":
    "Dans «\u00a0Shapes\u00a0», appuyez sur «\u00a0Play\u00a0» pour entendre les notes marquées, puis nommez la forme.",
  "Guitar Fretboard Notes and Shapes": "Notes et formes sur le manche",
  "Printable Staff Paper – Blank Sheet Music PDF":
    "Papier à musique à imprimer – PDF de portée vierge",
  "Make blank manuscript paper to print: treble, bass or grand staves, guitar staff with tab, tab alone, or drum staves. Choose staff size, spacing and page.":
    "Faites du papier manuscrit vierge à imprimer\u00a0: portées en clé de sol, de fa ou grande portée, portée de guitare avec tablature, tablature seule ou portées de batterie. Choisissez la taille, l'espacement et la page.",
  "Writing music out by hand: dictation, transcription, theory homework and composing, on paper laid out for your instrument.":
    "Écrire la musique à la main\u00a0: dictée, transcription, devoirs de théorie et composition, sur un papier disposé pour votre instrument.",
  "For a short melody, choose treble clef and set Bar lines to 4 bars a line. Two lines now hold an eight-bar phrase. Print at 100% to keep the staff size you chose.":
    "Pour une courte mélodie, choisissez la clé de sol et réglez «\u00a0Bar lines\u00a0» sur 4 mesures par ligne. Deux lignes tiennent alors une phrase de huit mesures. Imprimez à 100 % pour garder la taille de portée choisie.",
  "Choose a paper style, check the preview and press Save PDF.":
    "Choisissez un style de papier, vérifiez l'aperçu et appuyez sur «\u00a0Save PDF\u00a0».",
  "Printable Staff Paper PDF": "PDF de papier à musique à imprimer",
  "Write Intervals, Scales and Chords on the Staff":
    "Écrivez intervalles, gammes et accords sur la portée",
  "Write the asked-for note, interval, scale or chord on the staff, in any clef or the grand staff. Checked note by note, spelling included.":
    "Écrivez la note, l'intervalle, la gamme ou l'accord demandé sur la portée, dans n'importe quelle clé ou sur la grande portée. Vérifié note par note, orthographe comprise.",
  "Building intervals, scales and chords by letter name first, so D sharp and E flat stop being interchangeable and the spelling comes out right.":
    "Construire intervalles, gammes et accords d'abord par le nom de lettre, pour que D sharp et E flat cessent d'être interchangeables et que l'orthographe soit juste.",
  "Try Note in treble clef. Use the second line from the bottom as G4 and count up or down by letter. If you get stuck, choose Show me and compare the position with yours.":
    "Essayez «\u00a0Note\u00a0» en clé de sol. Prenez la deuxième ligne en partant du bas comme G4 et comptez vers le haut ou le bas par lettre. Si vous bloquez, choisissez «\u00a0Show me\u00a0» et comparez la position à la vôtre.",
  "Tap the requested note onto the staff, then press Check.":
    "Posez la note demandée sur la portée, puis appuyez sur «\u00a0Check\u00a0».",
  "Write Intervals and Chords on the Staff":
    "Écrivez intervalles et accords sur la portée",
  "Music Theory Calculator – Intervals, Chords, Numerals":
    "Calculatrice de théorie musicale – intervalles, accords, chiffres",
  "Press notes on a keyboard, guitar, bass or staff and see the chord, interval or scale and its keys. Or find any chord or scale on your instrument.":
    "Appuyez sur des notes sur un clavier, une guitare, une basse ou une portée et voyez l'accord, l'intervalle ou la gamme et ses tonalités. Ou trouvez n'importe quel accord ou gamme sur votre instrument.",
  "Knowing what you play: what a set of notes is called, which keys it belongs to, its job in each, and where a chord or scale lies on your instrument.":
    "Savoir ce que vous jouez\u00a0: comment s'appelle un ensemble de notes, à quelles tonalités il appartient, son rôle dans chacune et où se trouve un accord ou une gamme sur votre instrument.",
  "Press C, E and G: C major. Press E again to take it off, then press E♭. Lowering just the middle note turns the major chord into C minor. Press Play to hear it.":
    "Appuyez sur C, E et G\u00a0: C majeur. Appuyez de nouveau sur E pour la retirer, puis sur E♭. Baisser seulement la note du milieu transforme l'accord majeur en C mineur. Appuyez sur «\u00a0Play\u00a0» pour l'entendre.",
  "Press a key to start your own chord, and read its name as you add notes.":
    "Appuyez sur une touche pour commencer votre propre accord et lisez son nom à mesure que vous ajoutez des notes.",
  "Music Theory Calculator": "Calculatrice de théorie musicale",

  // app/public-faq.ts
  "Is Practice Lab Music free?": "Practice Lab Music est-il gratuit\u00a0?",
  "The built-in practice tools are free to play without an account. Free AI tool builds need an account: sign in with Google to get them, while the shared free budget lasts. Without an account you can still build with your own OpenRouter key. Signed-in musicians can buy optional credits for more hosted AI.":
    "Les outils d'entraînement intégrés sont gratuits et sans compte. Les créations gratuites avec l'IA nécessitent un compte\u00a0: connectez-vous avec Google pour les obtenir, dans la limite du budget gratuit partagé. Sans compte, vous pouvez quand même créer avec votre propre clé OpenRouter. Une fois connecté, vous pouvez acheter des crédits facultatifs pour plus d'IA.",
  "Where is my practice data kept?":
    "Où sont conservées mes données d'entraînement\u00a0?",
  "As a guest, your saved tools, lessons and routines stay in this browser. Sign in with Google to sync your practice data across devices. Prompts and lesson text you choose to send to AI go to OpenRouter and the selected model. If you ask Song Studio to separate the instruments or write each one apart, that recording is sent to our processing service for that one job and deleted when it's done.":
    "En tant qu'invité, vos outils, cours et routines enregistrés restent dans ce navigateur. Connectez-vous avec Google pour synchroniser vos données d'entraînement entre vos appareils. Les demandes et le texte de cours que vous choisissez d'envoyer à l'IA vont à OpenRouter et au modèle choisi. Si vous demandez à Song Studio de séparer les instruments ou d'écrire chacun à part, cet enregistrement est envoyé à notre service de traitement pour cette seule tâche, puis supprimé.",
  "How do I turn lesson notes into a practice routine?":
    "Comment transformer mes notes de cours en routine\u00a0?",
  "Add a lesson, paste your notes or transcript, and select Clean up with AI to create a practice plan. Select Make a practice routine to turn the plan into timed drills you can schedule on the calendar.":
    "Ajoutez un cours, collez vos notes ou la transcription et choisissez Clean up with AI pour créer un plan de travail. Choisissez Make a practice routine pour transformer le plan en exercices chronométrés à programmer dans le calendrier.",
  "Can AI build a custom metronome drill?":
    "L'IA peut-elle créer un exercice de métronome sur mesure\u00a0?",
  "Yes. Describe the drill in the Library, such as a metronome at 80 BPM that plays for two bars and goes silent for two bars. Select Build tool, then try it in the Workshop and ask for any changes you need.":
    "Oui. Décrivez l'exercice dans la Bibliothèque, par exemple un métronome à 80 BPM qui joue deux mesures puis se tait deux mesures. Choisissez Créer l'outil, essayez-le dans le Workshop et demandez les changements dont vous avez besoin.",

  // guides/glossary.ts
  "A small practice exercise that runs in the page: a metronome, an ear trainer, a play-along.":
    "Un petit exercice qui tourne dans la page\u00a0: un métronome, un entraîneur d'oreille, un accompagnement.",
  Template: "Modèle",
  "A ready-made tool. Use it as it is, or press Customize to make your own copy.":
    "Un outil tout prêt. Utilisez-le tel quel, ou appuyez sur Personnaliser pour en faire votre propre copie.",
  Routine: "Routine",
  "A list of tools to practice in order, with minutes for each. Plan it on the calendar.":
    "Une liste d'outils à travailler dans l'ordre, avec des minutes pour chacun. Planifiez-la dans le calendrier.",
  Drill: "Exercice",
  "One step of a routine: a tool, how long to practice it and, if you like, a goal and preset settings.":
    "Une étape d'une routine\u00a0: un outil, combien de temps le travailler et, si vous voulez, un objectif et des réglages prédéfinis.",
  Session: "Séance",
  "One time through a routine. It's logged on the calendar with how long each drill took.":
    "Un passage complet d'une routine. Elle est notée dans le calendrier avec la durée de chaque exercice.",
  Recap: "Bilan",
  "The summary at the end of a session: time per drill, results, and a note on where to pick up next time.":
    "Le résumé à la fin d'une séance\u00a0: temps par exercice, résultats et une note sur où reprendre la prochaine fois.",

  // templates/chord-change-minute.html
  "Count how many times you can switch cleanly between two chords in one minute. The shapes are shown on the neck or keyboard, and your best for each pair is kept so you can watch it climb.":
    "Comptez combien de fois vous passez proprement d'un accord à l'autre en une minute. Les positions s'affichent sur le manche ou le clavier, et votre record pour chaque paire est gardé pour que vous le voyiez grimper.",
  "Start with C and G: press Start, hold C through the count-in, then change to the chord shown and tap the pad (or Space) each time it rings cleanly. Only clean changes count, so don't rush; do one minute a day on each hard pair and beat yesterday's number. Not sure a shape is right? Press Check my chord under it and strum.":
    "Commencez par C et G\u00a0: appuyez sur «\u00a0Start\u00a0», tenez C pendant le décompte, puis passez à l'accord affiché et touchez le pad (ou la barre d'espace) chaque fois qu'il sonne proprement. Seuls les changements propres comptent, alors ne vous précipitez pas\u00a0; faites une minute par jour sur chaque paire difficile et battez votre score de la veille. Pas sûr d'une forme\u00a0? Appuyez sur «\u00a0Check my chord\u00a0» en dessous et grattez.",

  // templates/chord-play-along.html
  "Build a chord progression by pressing notes: root, kind and extension. A band plays it with you. Loop the hard bars, take it through the keys, see each chord's shape on guitar, ukulele or keyboard, or see the scale to improvise with.":
    "Construisez une grille d'accords en appuyant sur des notes\u00a0: fondamentale, type et extension. Un groupe la joue avec vous. Bouclez les mesures difficiles, faites-la passer par toutes les tonalités, voyez la forme de chaque accord à la guitare, au ukulélé ou au clavier, ou voyez la gamme sur laquelle improviser.",
  "Press a note to add the next chord, then choose its kind, an extension such as 7 or 9, and another bass note if you want one. Press a chord in the chart to change it. Or pick a ready-made progression. Then press Play: the band counts you in, and you see each chord and the one after it. Press Loop bars, then the first and last bar of a hard spot, to repeat just that. Show puts each chord's shape, or the scale to improvise with, on an instrument. Type takes chords as text, and full charts with bars, sections and repeats (| Dm7 | G7 | Cmaj7 |). Settings has the bass line, the key changes, a tempo that climbs each time through a loop, and reading for a B♭, E♭ or F instrument.":
    "Appuyez sur une note pour ajouter l'accord suivant, puis choisissez son type, une extension comme 7 ou 9 et, si vous voulez, une autre note de basse. Appuyez sur un accord de la grille pour le changer. Ou choisissez une grille toute faite. Puis appuyez sur «\u00a0Play\u00a0»\u00a0: le groupe vous donne le décompte, et vous voyez chaque accord et celui d'après. Appuyez sur «\u00a0Loop bars\u00a0», puis sur la première et la dernière mesure d'un passage difficile pour répéter seulement cela. «\u00a0Show\u00a0» affiche sur un instrument la forme de chaque accord, ou la gamme sur laquelle improviser. «\u00a0Type\u00a0» accepte des accords sous forme de texte et des grilles complètes avec mesures, sections et reprises (| Dm7 | G7 | Cmaj7 |). «\u00a0Settings\u00a0» contient la ligne de basse, les changements de tonalité, un tempo qui monte à chaque passage dans une boucle et la lecture pour un instrument en B♭, E♭ ou F.",

  // templates/chromatic-tuner.html
  "Tune any instrument, from guitar to horn in F, and read each note in cents, or play long tones against a steady drone with a fifth, third or chord tuned pure. Time a long tone in tune, or map how sharp or flat and how steady you hold each note.":
    "Accordez n'importe quel instrument, de la guitare au cor en fa, et lisez chaque note en cents, ou jouez des notes tenues sur un bourdon fixe avec une quinte, une tierce ou un accord juste. Chronométrez une note tenue juste, ou voyez à quel point vous tenez chaque note trop haut ou trop bas, et avec quelle stabilité.",
  "Pick Tuner or Drone at the top. Tuner: press Start listening and play one note; pick your instrument so the tuner locks to the nearest string, or leave it on Chromatic. Green means in tune. Turn on Hold a note to time a long tone and beat your best hold. Drone: start the drone and play long notes against it. When you're slightly out of tune you hear a slow pulsing (beating); adjust until it disappears. Added notes are tuned pure, so match your thirds to the drone. Turn on the long-tone timer to pace long tones, or Measure my notes (with headphones) to see, note by note, whether you sit sharp or flat and how steady you are. The A4 reference is shared; each keeps its own other settings.":
    "Choisissez «\u00a0Tuner\u00a0» ou «\u00a0Drone\u00a0» en haut. «\u00a0Tuner\u00a0»\u00a0: appuyez sur «\u00a0Start listening\u00a0» et jouez une note\u00a0; choisissez votre instrument pour que l'accordeur se cale sur la corde la plus proche, ou laissez-le sur «\u00a0Chromatic\u00a0». Le vert veut dire juste. Activez «\u00a0Hold a note\u00a0» pour chronométrer une note tenue et battre votre record. «\u00a0Drone\u00a0»\u00a0: lancez le bourdon et jouez des notes longues dessus. Quand vous êtes légèrement faux, vous entendez une pulsation lente (des battements)\u00a0; ajustez jusqu'à ce qu'elle disparaisse. Les notes ajoutées sont accordées juste, alors calez vos tierces sur le bourdon. Activez le minuteur de notes longues pour les rythmer, ou «\u00a0Measure my notes\u00a0» (avec un casque) pour voir, note par note, si vous êtes trop haut ou trop bas et à quel point vous êtes stable. La référence du A4 est commune\u00a0; chacun garde ses autres réglages.",

  // templates/fretboard-shapes.html
  "Learn the guitar, bass, ukulele or banjo neck: name the note, interval or chord the marked frets make, or find a named note string by string by tapping it or playing it on your instrument.":
    "Apprenez le manche de la guitare, de la basse, du ukulélé ou du banjo\u00a0: nommez la note, l'intervalle ou l'accord formé par les cases marquées, ou trouvez une note donnée corde par corde en la touchant à l'écran ou en la jouant sur votre instrument.",
  "Pick Shapes or Find notes at the top. Shapes: look at the marked frets (press Play to hear them) and name the note, the interval from the lower note to the higher, or the chord's root and then its kind. Tick the ones you want to practise; a shape you miss comes back soon, and there's a 60-second challenge. Find notes: Name it asks for the marked fret's name; Find it asks you to tap a named note on a string, or press Listen and play it. Choose the strings under Settings; the strings you miss come up more often.":
    "Choisissez «\u00a0Shapes\u00a0» ou «\u00a0Find notes\u00a0» en haut. «\u00a0Shapes\u00a0»\u00a0: regardez les cases marquées (appuyez sur «\u00a0Play\u00a0» pour les entendre) et nommez la note, l'intervalle de la note grave à la note aiguë, ou la fondamentale de l'accord puis son type. Cochez celles que vous voulez travailler\u00a0; une forme ratée revient vite, et il y a un défi de 60 secondes. «\u00a0Find notes\u00a0»\u00a0: «\u00a0Name it\u00a0» demande le nom de la case marquée\u00a0; «\u00a0Find it\u00a0» vous demande de toucher une note donnée sur une corde, ou d'appuyer sur «\u00a0Listen\u00a0» et de la jouer. Choisissez les cordes dans «\u00a0Settings\u00a0»\u00a0; les cordes que vous ratez reviennent plus souvent.",

  // templates/gap-click-ramp.html
  "Three timing drills: a click that drops out for a few bars, a click that moves to the offbeats, and one phrase at three shuffled tempos. Tap or play along and see whether you rushed or dragged.":
    "Trois exercices de mise en place\u00a0: un clic qui disparaît pendant quelques mesures, un clic qui passe sur les contretemps et une phrase à trois tempos mélangés. Tapez ou jouez avec et voyez si vous avez pressé ou traîné.",
  "Pick Silent bars, Offbeats or Tempo switch at the top. Silent bars: press Play and tap the beat (or press Space) through the clicks and the silent bars; after each cycle you see whether you rushed or dragged and how far off you were when the click came back. Tap a beat dot to accent or silence it; more is under Settings, including silent bars at random. Offbeats: play quarter notes while the click moves to the &, e and a; a quiet wood click marks the beat in the first bar of each. Tempo switch: each attempt picks one of three tempos around your target and counts you in for a bar; play your phrase, then mark it Clean or Needs work. Each drill keeps its own tempo and settings.":
    "Choisissez «\u00a0Silent bars\u00a0», «\u00a0Offbeats\u00a0» ou «\u00a0Tempo switch\u00a0» en haut. «\u00a0Silent bars\u00a0»\u00a0: appuyez sur «\u00a0Play\u00a0» et marquez le temps (ou appuyez sur la barre d'espace) pendant les clics et les mesures silencieuses\u00a0; après chaque cycle, vous voyez si vous avez pressé ou traîné et de combien vous étiez décalé au retour du clic. Touchez un point de temps pour l'accentuer ou le couper\u00a0; il y a plus dans «\u00a0Settings\u00a0», dont des mesures silencieuses au hasard. «\u00a0Offbeats\u00a0»\u00a0: jouez des noires pendant que le clic passe sur le «\u00a0et\u00a0» et les doubles croches\u00a0; un léger clic de bois marque le temps dans la première mesure de chacun. «\u00a0Tempo switch\u00a0»\u00a0: chaque essai choisit un tempo parmi trois autour de votre objectif et vous donne une mesure de décompte\u00a0; jouez votre phrase, puis marquez-la «\u00a0Clean\u00a0» ou «\u00a0Needs work\u00a0». Chaque exercice garde son propre tempo et ses réglages.",

  // templates/groove-pads.html
  "A drum machine to practice along with. Start from one of 14 grooves (rock, funk, disco, reggae, samba, Motown and more), make it 1, 2 or 4 bars long, edit it, add swing, and let the band drop out for a few bars to check your inner time.":
    "Une boîte à rythmes pour vous exercer avec. Partez d'un des 14 grooves (rock, funk, disco, reggae, samba, Motown et d'autres), donnez-lui 1, 2 ou 4 mesures, modifiez-le, ajoutez du swing et laissez le groupe se taire quelques mesures pour vérifier votre tempo intérieur.",
  "Press Play and play along. Press a step to turn it on, accent it, or turn it off; your pattern saves itself. Choose 2 or 4 bars to make the pattern longer: the new bars start as copies, so change the ones you like. Pick a bar to see its steps, or tick Follow to see the bar that is playing. You can undo a groove load until you change a step. To test your time, let the band drop out for a few bars: keep pressing Tap the beat, and when it comes back you see how far you drifted. Settings copies one bar to all the others, and saves four bars as MIDI or audio.":
    "Appuyez sur «\u00a0Play\u00a0» et jouez avec. Appuyez sur un pas pour l'activer, l'accentuer ou l'éteindre\u00a0; votre motif s'enregistre tout seul. Choisissez 2 ou 4 mesures pour l'allonger\u00a0: les nouvelles sont d'abord des copies, changez celles que vous voulez. Choisissez une mesure pour voir ses pas, ou cochez «\u00a0Follow\u00a0» pour voir celle qui joue. Vous pouvez annuler le chargement d'un groove tant que vous n'avez pas changé un pas. Pour tester votre tempo, laissez le groupe se taire quelques mesures\u00a0: continuez d'appuyer sur «\u00a0Tap the beat\u00a0» et, à son retour, vous voyez de combien vous avez dérivé. «\u00a0Settings\u00a0» copie une mesure dans toutes les autres et enregistre quatre mesures en MIDI ou en audio.",

  // templates/interval-ear.html
  "Train your ear four ways: name an interval, a chord's quality, a scale or mode, or a chord progression a band loops. Each keeps your accuracy and asks the ones you miss more often.":
    "Entraînez votre oreille de quatre façons\u00a0: nommez un intervalle, la nature d'un accord, une gamme ou un mode, ou une grille d'accords qu'un groupe joue en boucle. Chacune garde votre taux de réussite et vous repose plus souvent ce que vous ratez.",
  "Pick Intervals, Chords, Scales or Progressions at the top. Press Start (Play for Progressions), listen, and name what you hear; keys 1–9 work too, and Replay plays it again. After you answer, tap any other answer to hear it and compare. Intervals: start with the perfect ones, going up. Chords: begin with major and minor, broken then block, then add the rest. Scales: begin with major, Dorian and Mixolydian over the drone and listen for the note that changes. Progressions: stay on one style until you name ten in a row, and listen to the bass first. Each mode keeps its own scores; the ones you miss come up more often.":
    "Choisissez «\u00a0Intervals\u00a0», «\u00a0Chords\u00a0», «\u00a0Scales\u00a0» ou «\u00a0Progressions\u00a0» en haut. Appuyez sur «\u00a0Start\u00a0» («\u00a0Play\u00a0» pour «\u00a0Progressions\u00a0»), écoutez et nommez ce que vous entendez\u00a0; les touches 1–9 marchent aussi, et «\u00a0Replay\u00a0» rejoue. Après votre réponse, touchez une autre réponse pour l'entendre et comparer. «\u00a0Intervals\u00a0»\u00a0: commencez par les justes, ascendants. «\u00a0Chords\u00a0»\u00a0: commencez par majeur et mineur, arpégés puis plaqués, puis ajoutez le reste. «\u00a0Scales\u00a0»\u00a0: commencez par majeur, dorien et mixolydien sur le bourdon, et écoutez la note qui change. «\u00a0Progressions\u00a0»\u00a0: restez sur un style jusqu'à en nommer dix d'affilée, et écoutez d'abord la basse. Chaque mode garde ses propres scores\u00a0; celles que vous ratez reviennent plus souvent.",

  // templates/key-signature-reader.html
  "Name the key a signature on the staff stands for, or write the signature for a key with sharps and flats in the right order and place. Major, minor or both, any clef, untimed or as a challenge.":
    "Nommez la tonalité qu'indique une armure sur la portée, ou écrivez l'armure d'une tonalité avec les dièses et les bémols dans le bon ordre et à la bonne place. Majeur, mineur ou les deux, n'importe quelle clé, sans chrono ou en défi.",
  "Choose the clef and which keys to practice. Name the key: with sharps, the major key is a half step above the last sharp; with flats, it's the second-to-last flat (one flat is F major). The relative minor is a minor 3rd below the major. You can type the letter, then # or - for a sharp or flat. Challenge is as many as you can name in 60 seconds. Write the signature: tap the staff to place each sharp or flat in the order you'd write it, then press Check. Keys you miss come back until you know them.":
    "Choisissez la clé et les tonalités à travailler. «\u00a0Name the key\u00a0»\u00a0: avec des dièses, la tonalité majeure est un demi-ton au-dessus du dernier dièse\u00a0; avec des bémols, c'est l'avant-dernier bémol (un bémol, c'est F majeur). Le relatif mineur est une tierce mineure sous le majeur. Vous pouvez taper la lettre, puis # ou - pour un dièse ou un bémol. «\u00a0Challenge\u00a0»\u00a0: autant de tonalités que possible en 60 secondes. «\u00a0Write the signature\u00a0»\u00a0: touchez la portée pour placer chaque dièse ou bémol dans l'ordre où vous l'écririez, puis appuyez sur «\u00a0Check\u00a0». Les tonalités ratées reviennent jusqu'à ce que vous les sachiez.",

  // templates/keyboard-shapes.html
  "Keys light up on the piano and you name what they make: an interval, a scale or a chord. Or turn it round and build the interval or chord on the keys yourself, by tapping or on a MIDI keyboard.":
    "Des touches s'allument sur le piano et vous nommez ce qu'elles forment\u00a0: un intervalle, une gamme ou un accord. Ou l'inverse\u00a0: construisez vous-même l'intervalle ou l'accord sur les touches, à l'écran ou avec un clavier MIDI.",
  "Name it: look at the lit keys (press Play to hear them), pick the root, then the kind of interval, scale or chord. Build it: press the keys for what's asked, then Check (held on a MIDI keyboard or the computer keys, a chord is checked as soon as you hold enough notes). Start with a few shapes and widen the list as they get easy; the ones you miss come back more often. Try the 60-second challenge and beat your best.":
    "«\u00a0Name it\u00a0»\u00a0: regardez les touches allumées (appuyez sur «\u00a0Play\u00a0» pour les entendre), choisissez la fondamentale, puis le type d'intervalle, de gamme ou d'accord. «\u00a0Build it\u00a0»\u00a0: appuyez sur les touches de ce qui est demandé, puis sur «\u00a0Check\u00a0» (tenu sur un clavier MIDI ou les touches de l'ordinateur, un accord est vérifié dès que vous tenez assez de notes). Commencez avec peu de formes et élargissez la liste à mesure qu'elles deviennent faciles\u00a0; celles que vous ratez reviennent plus souvent. Essayez le défi de 60 secondes et battez votre record.",

  // templates/looper.html
  "A looper like a pedal on the floor: loop to a click, or just start playing and it starts with you. Record a microphone, an audio interface, a MIDI keyboard or an audio file, stack overdubs, and save the mix as a WAV.":
    "Un looper comme une pédale au sol\u00a0: bouclez sur un clic, ou commencez simplement à jouer et il démarre avec vous. Enregistrez un micro, une interface audio, un clavier MIDI ou un fichier audio, superposez des overdubs et enregistrez le mix en WAV.",
  "Press Record, play after the count-in, and the loop closes by itself and stops: press Play to hear it. Press Overdub to add a layer: it counts you in with the click alone, then plays the loop from the top while you record one pass, and carries on playing every layer. Or choose Free to loop from your first note (it stops by itself after 3 seconds of quiet, or press again). Wear headphones so overdubs don't record the loop again, and say so under Settings to keep the click on while you record. An audio interface, MIDI keyboard or audio file goes under Input.":
    "Appuyez sur «\u00a0Record\u00a0», jouez après le décompte, et la boucle se ferme et s'arrête d'elle-même\u00a0: appuyez sur «\u00a0Play\u00a0» pour l'entendre. Appuyez sur «\u00a0Overdub\u00a0» pour ajouter une couche\u00a0: il vous donne le décompte avec le clic seul, puis joue la boucle depuis le début pendant que vous enregistrez un passage, et continue de jouer toutes les couches. Ou choisissez «\u00a0Free\u00a0» pour boucler à partir de votre première note (il s'arrête seul après 3 secondes de silence, ou appuyez à nouveau). Mettez un casque pour que les overdubs ne réenregistrent pas la boucle, et indiquez-le dans «\u00a0Settings\u00a0» pour garder le clic pendant l'enregistrement. Une interface audio, un clavier MIDI ou un fichier audio se choisissent dans «\u00a0Input\u00a0».",

  // templates/note-reader.html
  "Read the staff four ways: find single notes on the keyboard, a MIDI keyboard or your instrument; name an interval; name a written scale's tonic and type; or name a chord's root, quality and inversion. Any clef, untimed or against the clock.":
    "Lisez la portée de quatre façons\u00a0: trouvez des notes isolées sur le clavier, un clavier MIDI ou votre instrument\u00a0; nommez un intervalle\u00a0; nommez la tonique et le type d'une gamme écrite\u00a0; ou nommez la fondamentale, la nature et le renversement d'un accord. N'importe quelle clé, sans chrono ou contre la montre.",
  "Pick Notes, Intervals, Scales or Chords at the top, then the clef and what to read. Notes: play the key that matches the note; any octave counts. Intervals: count the letter names for the number, then the half steps for the quality. Scales: the first note is the tonic; where the half steps fall gives the type. Chords: stack the notes in thirds to find the root. Keys 1–9 answer too. Race and Challenge time 20 questions and keep your best. Settings has the rest: in Notes, a MIDI keyboard or the microphone.":
    "Choisissez «\u00a0Notes\u00a0», «\u00a0Intervals\u00a0», «\u00a0Scales\u00a0» ou «\u00a0Chords\u00a0» en haut, puis la clé et ce que vous voulez lire. «\u00a0Notes\u00a0»\u00a0: jouez la touche qui correspond à la note\u00a0; toutes les octaves comptent. «\u00a0Intervals\u00a0»\u00a0: comptez les noms de notes pour le nombre, puis les demi-tons pour la qualité. «\u00a0Scales\u00a0»\u00a0: la première note est la tonique\u00a0; la place des demi-tons donne le type. «\u00a0Chords\u00a0»\u00a0: empilez les notes en tierces pour trouver la fondamentale. Les touches 1–9 répondent aussi. «\u00a0Race\u00a0» et «\u00a0Challenge\u00a0» chronomètrent 20 questions et gardent votre record. «\u00a0Settings\u00a0» propose le reste\u00a0: pour «\u00a0Notes\u00a0», un clavier MIDI ou le micro.",

  // templates/polyrhythm-trainer.html
  "Two voices play a polyrhythm such as 3 against 2 or 4 against 3. Mute one and play it yourself, or play both with two hands, tapping or clapping into the microphone, and every note is scored early or late.":
    "Deux voix jouent une polyrythmie comme 3 contre 2 ou 4 contre 3. Coupez-en une et jouez-la vous-même, ou jouez les deux à deux mains, en tapant ou en frappant dans vos mains devant le micro, et chaque note est notée en avance ou en retard.",
  "Press play and listen to one cycle of 3 against 2, then play the low voice yourself while the tool plays the high one. On a phone, clap or play into the microphone; on a computer, tap the pad or Space. Switch to the high voice, or both (F with your left hand for high, J with your right for low). The choices at the top say which voice you play and how. Each clap counts for the nearest note, the tool's own notes coming back through the speaker are ignored, and headphones make it surest. Score 90 or more for a few cycles, then raise the tempo.":
    "Appuyez sur play et écoutez un cycle de 3 contre 2, puis jouez vous-même la voix grave pendant que l'outil joue l'aiguë. Sur un téléphone, frappez dans vos mains ou jouez devant le micro\u00a0; sur un ordinateur, tapez le pad ou la barre d'espace. Passez à la voix aiguë, ou aux deux (F de la main gauche pour l'aiguë, J de la droite pour la grave). Les choix en haut indiquent quelle voix vous jouez et comment. Chaque frappe compte pour la note la plus proche, les notes de l'outil qui reviennent par le haut-parleur sont ignorées, et c'est plus fiable avec un casque. Faites 90 ou plus sur quelques cycles, puis montez le tempo.",

  // templates/practice-randomizer.html
  "Roll a chord progression that moves like a song, a one-bar rhythm to play it with, and a short lick in the key. Lock any chord and roll the rest.":
    "Tirez au sort une grille d'accords qui avance comme une chanson, un rythme d'une mesure pour la jouer et un court plan dans la tonalité. Verrouillez l'accord de votre choix et retirez le reste.",
  "Press Play (or Space) and strum, clap or comp the rhythm while the chords go by; press Roll (or R) for a new progression, rhythm and lick. Tap Lock on a chord to keep it when you roll. For more of a stretch, change Chords to sevenths or a few from outside the key.":
    "Appuyez sur «\u00a0Play\u00a0» (ou la barre d'espace) et grattez, frappez ou accompagnez le rythme pendant que les accords défilent\u00a0; appuyez sur «\u00a0Roll\u00a0» (ou R) pour une nouvelle progression, un nouveau rythme et un nouveau lick. Touchez «\u00a0Lock\u00a0» sur un accord pour le garder au prochain tirage. Pour corser l'exercice, passez «\u00a0Chords\u00a0» en accords de septième ou à quelques accords hors de la tonalité.",

  // templates/rhythm-reading.html
  "Read rhythms and tap, clap or play them with the click: practice one bar until it's clean, or sight-read a fresh four-bar passage in one take. Every note is scored early or late in milliseconds, and you can hear your timing back.":
    "Lisez des rythmes et tapez-les, frappez-les ou jouez-les avec le clic\u00a0: travaillez une mesure jusqu'à ce qu'elle soit propre, ou déchiffrez un nouveau passage de quatre mesures en une seule prise. Chaque note est notée en avance ou en retard, en millisecondes, et vous pouvez réécouter votre mise en place.",
  "Press Play: after a bar of count-in the rhythm plays once as a warm-up. Tap along with it, then keep tapping for four bars, which are scored; tap the pad, or Space, F or J on a computer (two hands, if you like). A green circle around a written note means you got it; a dot shows a note that landed early (left) or late (right). When the circles come easily, raise the tempo. Your latest take stays on screen, and Earlier takes keeps the ones before it. The choices at the top set a harder level, the microphone instead of taps, and sight-reading: four new bars in one take, or a passage you import from MusicXML above the tool.":
    "Appuyez sur «\u00a0Play\u00a0»\u00a0: après une mesure de décompte, le rythme est joué une fois pour s'échauffer. Tapez avec lui, puis continuez pendant quatre mesures, qui sont notées\u00a0; tapez sur le pad, ou sur la barre d'espace, F ou J sur un ordinateur (à deux mains, si vous voulez). Un cercle vert autour d'une note écrite signifie que vous l'avez réussie\u00a0; un point montre une note tombée en avance (à gauche) ou en retard (à droite). Quand les cercles viennent facilement, montez le tempo. Votre dernière prise reste à l'écran, et les précédentes sont gardées dans «\u00a0Earlier takes\u00a0». Les choix en haut règlent un niveau plus difficile, le micro à la place des frappes et le déchiffrage\u00a0: quatre nouvelles mesures en une seule prise, ou un passage que vous importez en MusicXML au-dessus de l'outil.",

  // templates/score-player.html
  "Open a MusicXML score from MuseScore, Sibelius, Finale or Dorico and play along: the notes light up as they sound, and you can slow it down, loop the bars you tap, and silence a part or a hand to play it yourself.":
    "Ouvrez une partition MusicXML de MuseScore, Sibelius, Finale ou Dorico et jouez avec\u00a0: les notes s'allument quand elles sonnent, et vous pouvez ralentir, boucler les mesures que vous touchez et couper une partie ou une main pour la jouer vous-même.",
  "Press Open a score and choose a .musicxml or .mxl file (in MuseScore: File, Export, MusicXML), or press Try a sample and pick one. Play, Stop and the speed are under the music; drag the slider to start from another bar, or press Pick start bar and tap that bar on the music. Press Loop bars, then tap the first and the last bar of the passage; Play once plays it a single time. Scroll the music to look ahead while it plays, and press Back to playing to follow it again. Under Hear, switch off the part or hand you want to play yourself. Tap a stave to see it on its own while everything still plays. Settings has the count-in, a click, a little faster each loop, the note size, and Wait for me, which holds the music until you play each note on a MIDI keyboard; after a run with wrong notes it offers to loop the bars you slipped on. Every score you open is kept under Your scores with its own speed and loop.":
    "Appuyez sur «\u00a0Open a score\u00a0» et choisissez un fichier .musicxml ou .mxl (dans MuseScore\u00a0: File, Export, MusicXML), ou appuyez sur «\u00a0Try a sample\u00a0» et choisissez un morceau. «\u00a0Play\u00a0», «\u00a0Stop\u00a0» et la vitesse sont sous la musique\u00a0; faites glisser le curseur pour partir d'une autre mesure, ou appuyez sur «\u00a0Pick start bar\u00a0» et touchez cette mesure sur la partition. Appuyez sur «\u00a0Loop bars\u00a0», puis touchez la première et la dernière mesure du passage\u00a0; «\u00a0Play once\u00a0» le joue une seule fois. Faites défiler la partition pour regarder la suite pendant la lecture, et appuyez sur «\u00a0Back to playing\u00a0» pour la suivre à nouveau. Sous «\u00a0Hear\u00a0», coupez la partie ou la main que vous voulez jouer. Touchez une portée pour la voir seule pendant que tout continue de jouer. «\u00a0Settings\u00a0» contient le décompte, le clic, un peu plus vite à chaque boucle, la taille des notes et «\u00a0Wait for me\u00a0», qui attend que vous jouiez chaque note sur un clavier MIDI\u00a0; après un passage avec des fausses notes, il propose de boucler les mesures concernées. Chaque partition ouverte reste sous «\u00a0Your scores\u00a0» avec sa vitesse et sa boucle.",

  // templates/sight-reading-listen.html
  "Play from the music on your instrument or voice. Tunes: a short tune with a metronome, each note turning green as you play it right. Wait for me: the music waits until you play the right note, one hand or both.":
    "Jouez la partition à l'instrument ou à la voix. Tunes\u00a0: un court air avec métronome, chaque note passe au vert quand vous la jouez juste. Wait for me\u00a0: la musique attend que vous jouiez la bonne note, d'une main ou des deux.",
  "Tunes: pick a tune and read it through, then press Start and play it with the metronome after a bar of count-in. Each note turns green when right, amber when early, late or in another octave, red when wrong or missed. If it needs work you hear how it goes, then try again, or loop the bars you slipped on slower. No microphone or MIDI keyboard? Set Play with to Keys on screen and play it at your own pace: only the notes count. Wait for me: press Start and play each lit note, on your instrument or the keys on screen; the music waits for the right one while the other hand plays itself. The microphone hears one note at a time, and headphones help. An excerpt from a score you imported can be the music.":
    "«\u00a0Tunes\u00a0»\u00a0: choisissez un air et lisez-le en entier, puis appuyez sur «\u00a0Start\u00a0» et jouez-le avec le métronome après une mesure de décompte. Chaque note devient verte si elle est juste, orange si elle est en avance, en retard ou à une autre octave, rouge si elle est fausse ou manquée. S'il faut la retravailler, vous entendez le passage, puis vous réessayez, ou vous répétez plus lentement les mesures difficiles. Ni micro ni clavier MIDI\u00a0? Réglez «\u00a0Play with\u00a0» sur «\u00a0Keys on screen\u00a0» et jouez à votre rythme\u00a0: seules les notes comptent. «\u00a0Wait for me\u00a0»\u00a0: appuyez sur «\u00a0Start\u00a0» et jouez chaque note allumée, sur votre instrument ou les touches à l'écran\u00a0; la musique attend la bonne pendant que l'autre main joue seule. Le micro entend une note à la fois, et un casque aide. Un extrait d'une partition importée peut aussi servir de musique.",

  // templates/sing-back.html
  "Hear one note, an interval or a short melody, then sing or play it back. The microphone checks every note within the tolerance you choose, shows how many cents off each one was, and the level moves up or down with you.":
    "Écoutez une note, un intervalle ou une courte mélodie, puis chantez-la ou rejouez-la. Le micro vérifie chaque note selon la tolérance que vous choisissez, affiche de combien de cents chacune s'écartait, et le niveau monte ou descend avec vous.",
  "Pick what to sing back (start with One note) and press Start. Listen, then sing or play it back, holding each note for about half a second; any octave counts. Headphones help, so the microphone hears only you.":
    "Choisissez quoi rechanter (commencez par «\u00a0One note\u00a0») et appuyez sur «\u00a0Start\u00a0». Écoutez, puis chantez-le ou jouez-le, en tenant chaque note environ une demi-seconde\u00a0; toutes les octaves comptent. Un casque aide, pour que le micro n'entende que vous.",

  // templates/song-studio.html
  "Open a song you have, or record one, and get it written down: its chords bar by bar, a lead sheet and a full score, with its key, tempo and sections. Separate the instruments to hear any part alone. Slow it down, loop any bars, change the key, and save as PDF, MusicXML or MIDI.":
    "Ouvrez un morceau que vous avez, ou enregistrez-en un, et obtenez-le par écrit\u00a0: ses accords mesure par mesure, une grille mélodie et accords et une partition complète, avec sa tonalité, son tempo et ses sections. Séparez les instruments pour entendre n'importe quelle partie seule. Ralentissez-le, bouclez les mesures de votre choix, changez la tonalité et enregistrez en PDF, MusicXML ou MIDI.",
  "Press Open a song and choose a file, press Record yourself, or pick a saved recording. Song Studio listens and writes the song down: the chords first, then the notes, and the full score opens when it is ready. Chords follows the song bar by bar: press a bar to jump there or scroll to read ahead. Lead sheet is the melody with the chords above. For a full score with every instrument on its own staff, drums too, press Separate the instruments; in Stems each instrument has its own track to Solo, Mute or Save. Speed slows the song without changing its pitch, Key moves it to another key, and Loop repeats the bars from the one you press. A computer can't always tell 60 beats a minute from 120, or where a bar starts: Fix timing corrects that in one press, and the fix is kept for that song. Save gives a PDF, MusicXML or MIDI. Settings has the title, simpler chord names, a capo, the paper size and every player control. Chords and notes are estimates: check them by ear.":
    "Appuyez sur «\u00a0Open a song\u00a0» et choisissez un fichier, appuyez sur «\u00a0Record yourself\u00a0» ou choisissez un enregistrement. Song Studio écoute et écrit le morceau\u00a0: d'abord les accords, puis les notes, et la partition complète s'ouvre dès qu'elle est prête. «\u00a0Chords\u00a0» suit le morceau mesure par mesure\u00a0: touchez une mesure pour y aller, ou faites défiler pour lire la suite. «\u00a0Lead sheet\u00a0» est la mélodie avec les accords au-dessus. Pour une partition complète avec chaque instrument sur sa propre portée, batterie comprise, appuyez sur «\u00a0Separate the instruments\u00a0»\u00a0; dans «\u00a0Stems\u00a0», chaque instrument a sa propre piste pour «\u00a0Solo\u00a0», «\u00a0Mute\u00a0» ou «\u00a0Save\u00a0». «\u00a0Speed\u00a0» ralentit le morceau sans changer sa hauteur, «\u00a0Key\u00a0» le transpose dans une autre tonalité et «\u00a0Loop\u00a0» répète les mesures à partir de celle que vous touchez. Un ordinateur ne distingue pas toujours 60 battements par minute de 120, ni où commence une mesure\u00a0: «\u00a0Fix timing\u00a0» le corrige en une pression, et la correction est gardée pour ce morceau. «\u00a0Save\u00a0» donne un PDF, du MusicXML ou du MIDI. «\u00a0Settings\u00a0» propose le titre, des noms d'accords plus simples, un capodastre, le format du papier et toutes les commandes du lecteur. Les accords et les notes sont des estimations\u00a0: vérifiez-les à l'oreille.",

  // templates/staff-paper.html
  "Make printable manuscript paper and save it as a PDF: plain staves or staves with a clef, piano grand staves, guitar staff with tab, tab alone, or drum and percussion staves, in the page size, staff size and spacing you want.":
    "Créez du papier à musique à imprimer et enregistrez-le en PDF\u00a0: portées vierges ou avec clé, doubles portées de piano, portée de guitare avec tablature, tablature seule, ou portées de batterie et de percussions, au format de page, à la taille de portée et à l'espacement de votre choix.",
  'Pick the paper, how many staves and how big; the preview shows the page as it will print. Add a title, name and date lines or bar lines if you like, then press Save PDF and print it at actual size (100%), not "fit to page".':
    "Choisissez le papier, le nombre de portées et leur taille\u00a0; l'aperçu montre la page telle qu'elle sera imprimée. Ajoutez un titre, des lignes pour le nom et la date ou des barres de mesure si vous voulez, puis appuyez sur «\u00a0Save PDF\u00a0» et imprimez en taille réelle (100\u00a0%), pas «\u00a0ajuster à la page\u00a0».",

  // templates/staff-writer.html
  "Write notes, intervals, scales and chords on the staff, spelled the way they're written: D♯ is not E♭. A wrong answer shows the right one beside yours, and you can hear both.":
    "Écrivez des notes, des intervalles, des gammes et des accords sur la portée, avec la bonne orthographe\u00a0: D♯ n'est pas E♭. Une mauvaise réponse affiche la bonne à côté de la vôtre, et vous pouvez écouter les deux.",
  "Pick Note, Interval, Scale or Chord, read what to write, tap it onto the staff (or type letters, # and - for sharps and flats) and press Check or Enter. Spelling counts: a note that sounds right but is spelled another way is wrong. The ones you miss come back more often; Challenge times a set of questions and keeps your best.":
    "Choisissez «\u00a0Note\u00a0», «\u00a0Interval\u00a0», «\u00a0Scale\u00a0» ou «\u00a0Chord\u00a0», lisez ce qu'il faut écrire, touchez la portée pour le placer (ou tapez des lettres, # et - pour les dièses et les bémols) et appuyez sur «\u00a0Check\u00a0» ou Entrée. L'orthographe compte\u00a0: une note qui sonne juste mais s'écrit autrement est fausse. Celles que vous ratez reviennent plus souvent\u00a0; «\u00a0Challenge\u00a0» chronomètre une série de questions et garde votre record.",

  // templates/standard-metronome.html
  "An everyday metronome with everything in view: any tempo, time signatures from 1/4 to 12/8, eighths, triplets or sixteenths, and a tap on any beat to accent or silence it. Let it go silent for a few bars to test your time, speed up as you play, or click a groove.":
    "Un métronome de tous les jours avec tout sous les yeux\u00a0: n'importe quel tempo, mesures de 1/4 à 12/8, croches, triolets ou doubles croches, et un toucher sur n'importe quel temps pour l'accentuer ou le couper. Laissez-le se taire quelques mesures pour tester votre sens du tempo, laissez-le accélérer pendant que vous jouez, ou faites-lui jouer un groove en guise de clic.",
  "Set the tempo with − / +, the slider, the number or Tap tempo, then press Play. Tap a dot to make that beat an accent, silent or normal. Go silent drops the click for whole bars, or for beats at random: keep playing, and hear whether you are still together when it comes back. Speed up raises the tempo every few bars until it reaches yours, and puts it back when you stop. Pattern clicks a groove in place of plain beats; to make your own, open Settings. In 2/2 the tempo counts half notes; in 6/8, 9/8 and 12/8 it counts dotted quarters; in 3/8, 5/8 and 7/8 it counts eighths.":
    "Réglez le tempo avec − / +, le curseur, le nombre ou «\u00a0Tap tempo\u00a0», puis appuyez sur «\u00a0Play\u00a0». Touchez un point pour que ce temps soit accentué, muet ou normal. «\u00a0Go silent\u00a0» coupe le clic pendant des mesures entières, ou sur des temps au hasard\u00a0: continuez à jouer et écoutez si vous êtes encore ensemble quand il revient. «\u00a0Speed up\u00a0» monte le tempo toutes les quelques mesures jusqu'à atteindre le vôtre, et le remet quand vous vous arrêtez. «\u00a0Pattern\u00a0» fait cliquer un groove à la place des temps simples\u00a0; pour créer le vôtre, ouvrez «\u00a0Settings\u00a0». En 2/2, le tempo compte des blanches\u00a0; en 6/8, 9/8 et 12/8, des noires pointées\u00a0; en 3/8, 5/8 et 7/8, des croches.",

  // templates/tab-riff-trainer.html
  "Learn a guitar or bass riff from tab: pick one, open your own file, or write one by pressing the notes on the neck. Loop the bars you need and let it speed up as you get it clean.":
    "Apprenez un riff de guitare ou de basse en tablature\u00a0: choisissez-en un, ouvrez votre propre fichier ou écrivez-le en appuyant sur les notes du manche. Répétez les mesures voulues et laissez le tempo monter quand c'est propre.",
  "Pick a riff and press Start: after a one-bar count-in each note falls onto its string and fret while the tab lights up. Tap a bar to loop it, tap another to loop the bars between, and choose a Speed up to raise the tempo as it loops. To write a riff, press Write my own, choose a note length and press the notes on the neck: each press adds the next note. Press a note in the tab to change its length, its fret or how it's played, or to delete it. Open a file takes Guitar Pro, MusicXML and text tab.":
    "Choisissez un riff et appuyez sur «\u00a0Start\u00a0»\u00a0: après une mesure de décompte, chaque note tombe sur sa corde et sa case pendant que la tablature s'éclaire. Touchez une mesure pour la répéter, une autre pour répéter toutes celles entre les deux, et choisissez un «\u00a0Speed up\u00a0» pour faire monter le tempo à chaque boucle. Pour écrire un riff, appuyez sur «\u00a0Write my own\u00a0», choisissez une durée et appuyez sur les notes du manche\u00a0: chaque appui ajoute la note suivante. Appuyez sur une note de la tablature pour changer sa durée, sa case ou son jeu, ou pour la supprimer. «\u00a0Open a file\u00a0» accepte Guitar Pro, MusicXML et la tablature en texte.",

  // templates/theory-calculator.html
  "Press the notes you're playing on a keyboard, guitar, bass or staff and see what they are: the chord, interval or scale, and the keys they belong to. Or pick a chord, scale, interval or Roman numeral and see where its notes lie on your instrument. Play it to hear it.":
    "Appuyez sur les notes que vous jouez, sur un clavier, une guitare, une basse ou une portée, et voyez ce qu'elles forment\u00a0: l'accord, l'intervalle ou la gamme, et les tonalités auxquelles elles appartiennent. Ou choisissez un accord, une gamme, un intervalle ou un chiffre romain et voyez où se trouvent ses notes sur votre instrument. Lancez la lecture pour l'entendre.",
  "Name it: press some keys or frets (press one again to take it off) and read what they make. A guitar takes one note per string. Leave the key on Any to see every key the chord belongs to, or pick one to see the chord's job there and the chords that go with it. Find it: choose a chord, scale, interval or Roman numeral to see and hear its notes on your instrument. Use Staff, or type the notes, for written music, where F♯ and G♭ are different notes.":
    "«\u00a0Name it\u00a0»\u00a0: appuyez sur des touches ou des cases (appuyez de nouveau pour retirer la note) et lisez ce qu'elles forment. La guitare prend une note par corde. Laissez la tonalité sur «\u00a0Any\u00a0» pour voir toutes celles qui contiennent l'accord, ou choisissez-en une pour voir son rôle et les accords qui vont avec. «\u00a0Find it\u00a0»\u00a0: choisissez un accord, une gamme, un intervalle ou un chiffre romain pour voir et entendre ses notes sur votre instrument. Utilisez «\u00a0Staff\u00a0», ou tapez les notes, pour la musique écrite, où F♯ et G♭ sont deux notes différentes.",

  // templates/trade-fours.html
  "Trade phrases with a virtual bandmate over a band. It plays, then it's your turn: echo its rhythm, echo its notes, or answer with your own. Each trade is scored.":
    "Échangez des phrases avec un partenaire virtuel sur un groupe. Il joue, puis c'est votre tour\u00a0: reprenez son rythme, reprenez ses notes ou répondez avec votre propre idée. Chaque échange est noté.",
  "Choose what you do at the top, then press Start. The bandmate plays a phrase, then you get the same number of bars. The card says whose turn it is and counts you in. Echo the rhythm: tap or clap back exactly what you heard. Echo the notes: play the melody back on your instrument; it starts on the note you choose, and any octave counts. Your own answer: play any rhythm that stays in time. Start with 1 bar and Easy, then make the phrases longer or harder. 4 bars is trading fours, 8 is trading eights. With the microphone, wear headphones so it hears only you.":
    "Choisissez en haut ce que vous faites, puis appuyez sur «\u00a0Start\u00a0». Le partenaire joue une phrase, puis vous avez le même nombre de mesures. La carte dit à qui c'est le tour et vous donne le départ. «\u00a0Echo the rhythm\u00a0»\u00a0: tapez ou frappez dans vos mains exactement ce que vous avez entendu. «\u00a0Echo the notes\u00a0»\u00a0: rejouez la mélodie sur votre instrument\u00a0; elle commence sur la note que vous choisissez et toutes les octaves comptent. «\u00a0Your own answer\u00a0»\u00a0: jouez n'importe quel rythme qui reste en place. Commencez avec 1 mesure et «\u00a0Easy\u00a0», puis allongez ou compliquez les phrases. 4 mesures, c'est le trading fours\u00a0; 8, le trading eights. Avec le micro, mettez un casque pour qu'il n'entende que vous.",

  // templates/video-loop-practice.html
  "Play it, get the chords: record yourself or open a song and get a chord chart with the key and tempo. Or loop a passage of a YouTube, TikTok or Facebook video or your own recording, count clean reps, speed up each pass and mark the phrases.":
    "Jouez, obtenez les accords\u00a0: enregistrez-vous ou ouvrez un morceau et obtenez une grille d'accords avec la tonalité et le tempo. Ou bouclez un passage d'une vidéo YouTube, TikTok ou Facebook ou de votre propre enregistrement, comptez les répétitions propres, accélérez à chaque passage et marquez les phrases.",
  'Pick Online video or My recording at the top. My recording: press Record yourself and play, or open a song, solo or lesson from your device. When you stop recording the chords come by themselves; for a file press Find the chords. You get a chart, four bars a row, with the key and tempo; where it\'s unsure it says "C or Am?" and a tap picks the one you hear. Copy chart, or open it in Chord Play-Along. Drag across the waveform for a passage, add a marker at each phrase, and press Play to loop it slowed down; Speed up each pass gets a little faster every time. The − and + beside Loop move its start and end a little; on a computer, [ and ] set them where it is playing, the arrows skip 2 s, M adds a marker and 1 to 9 loop a phrase. Online video: paste a YouTube, TikTok or Facebook link and it loads above, or type a song and press Search YouTube. Set the passage with Mark start and Mark end and press Clean rep (or Space) each time you get it right. Each keeps its own settings.':
    "Choisissez «\u00a0Online video\u00a0» ou «\u00a0My recording\u00a0» en haut. «\u00a0My recording\u00a0»\u00a0: appuyez sur «\u00a0Record yourself\u00a0» et jouez, ou ouvrez un morceau, un solo ou un cours depuis votre appareil. Quand vous arrêtez l'enregistrement, les accords arrivent tout seuls\u00a0; pour un fichier, appuyez sur «\u00a0Find the chords\u00a0». Vous obtenez une grille, quatre mesures par ligne, avec la tonalité et le tempo\u00a0; là où l'outil hésite, il affiche «\u00a0C or Am?\u00a0» et une pression choisit celui que vous entendez. «\u00a0Copy chart\u00a0», ou ouvrez-la dans Chord Play-Along. Faites glisser sur la forme d'onde pour un passage, ajoutez un repère à chaque phrase et appuyez sur «\u00a0Play\u00a0» pour le boucler au ralenti\u00a0; «\u00a0Speed up each pass\u00a0» accélère un peu à chaque tour. Les boutons − et + à côté de «\u00a0Loop\u00a0» déplacent un peu son début et sa fin\u00a0; sur ordinateur, [ et ] les placent là où la lecture en est, les flèches sautent 2 s, M ajoute un repère et 1 à 9 bouclent une phrase. «\u00a0Online video\u00a0»\u00a0: collez un lien YouTube, TikTok ou Facebook et il se charge au-dessus, ou tapez un morceau et appuyez sur «\u00a0Search YouTube\u00a0». Délimitez le passage avec «\u00a0Mark start\u00a0» et «\u00a0Mark end\u00a0» et appuyez sur «\u00a0Clean rep\u00a0» (ou la barre d'espace) chaque fois que vous le réussissez. Chacun garde ses propres réglages.",

  // templates/vocal-warm-ups.html
  "For singers: sirens, five-note scales and lip trills played in your own comfortable range, moving up a half step at a time to the top and back down.":
    "Pour les chanteurs\u00a0: sirènes, gammes de cinq notes et trilles des lèvres dans votre propre tessiture confortable, en montant d'un demi-ton à la fois jusqu'en haut, puis en redescendant.",
  "Choose your voice, or press Find my range and sing an easy low note, then an easy high one. Pick an exercise and press Start: you hear the key and the pattern, then sing it back, or sing along with the piano. The key moves up a half step each time to the top of your range, then back down. The arrows beside the key take you lower or higher. Never push: if a key feels strained, go lower or stop.":
    "Choisissez votre voix, ou appuyez sur «\u00a0Find my range\u00a0» et chantez une note grave facile, puis une aiguë facile. Choisissez un exercice et appuyez sur «\u00a0Start\u00a0»\u00a0: vous entendez la tonalité et le motif, puis vous le chantez à votre tour, ou vous chantez avec le piano. La tonalité monte d'un demi-ton à chaque fois jusqu'en haut de votre tessiture, puis redescend. Les flèches à côté de la tonalité vous mènent plus bas ou plus haut. Ne forcez jamais\u00a0: si une tonalité vous fatigue, descendez ou arrêtez.",
};

export default catalog;
