import type { Catalog } from "../translate";

/**
 * German: du. Keys are the English text in the code (t, tn, msg); see docs/plans/i18n.md for the
 * glossary and style. Written by scripts/i18n.ts apply, grouped by the file that first uses each text.
 */
const catalog: Catalog = {
  // accuracy/AccuracyLink.tsx
  "How accurate is this?": "Wie genau ist das?",

  // app/AboutPage.tsx
  "About Practice Lab": "Über Practice Lab",
  "Practice Lab Music turns lessons and ideas into custom music practice tools. Try a free ear trainer and learn how your data is handled.":
    "Practice Lab Music macht aus Unterricht und Ideen maßgeschneiderte Übe-Tools für Musik. Probier einen kostenlosen Gehörbildungstrainer aus und erfahre, wie mit deinen Daten umgegangen wird.",
  "About {site}": "Über {site}",
  "Practice Lab Music is a set of free music practice tools: metronomes, ear trainers, tuners and rhythm drills, with no account needed.":
    "Practice Lab Music ist eine Sammlung kostenloser Übe-Tools für Musik: Metronome, Gehörbildungstrainer, Stimmgeräte und Rhythmusübungen, ganz ohne Konto.",
  "Practice Lab Music is a set of free music practice tools that run in your browser: metronomes, ear trainers, tuners and rhythm drills, with no account needed.":
    "Practice Lab Music ist eine Sammlung kostenloser Übe-Tools für Musik, die in deinem Browser laufen: Metronome, Gehörbildungstrainer, Stimmgeräte und Rhythmusübungen, ganz ohne Konto.",
  "Keep the ones you like, put them in a routine, and plan it on your calendar.":
    "Behalte die, die dir gefallen, pack sie in eine Routine und plane sie in deinem Kalender.",
  "When you need something more specific, describe it and AI builds a practice tool made for you.":
    "Wenn du etwas Spezielleres brauchst, beschreib es, und die KI erstellt ein Übe-Tool nur für dich.",
  "Try a two-minute drill": "Probier eine Zwei-Minuten-Übung",
  "Browse {count} free tools": "{count} kostenlose Tools ansehen",
  "Build your own tool": "Erstelle dein eigenes Tool",
  "Start practicing": "Fang an zu üben",
  "Each tool opens straight away, free and without signing in. Your progress is saved on this device.":
    "Jedes Tool öffnet sich sofort, kostenlos und ohne Anmeldung. Dein Fortschritt wird auf diesem Gerät gespeichert.",
  "Each tool opens straight away, free and without signing in. Your progress is saved in this browser.":
    "Jedes Tool öffnet sich sofort, kostenlos und ohne Anmeldung. Dein Fortschritt wird in diesem Browser gespeichert.",
  "Wondering how far to trust the tuner and the timing tools? See {accuracy}, with the measured figures and what they leave out.":
    "Du fragst dich, wie sehr du dem Stimmgerät und den Timing-Tools trauen kannst? Sieh dir an, {accuracy}, mit den gemessenen Werten und dem, was sie nicht abdecken.",
  "how accurate Practice Lab is": "wie genau Practice Lab ist",
  "Try one right here": "Probier eins direkt hier aus",
  "This is a real Practice Lab tool, running on this page: the Ear Trainer, on intervals. Press Start, listen, and pick the interval. No account needed.":
    "Das ist ein echtes Practice-Lab-Tool, das direkt auf dieser Seite läuft: der Gehörbildungstrainer mit Intervallen. Tippe auf „Start“, hör zu und wähle das Intervall. Kein Konto nötig.",
  "Every tool works like this. Keep the ones you like, put them in a routine with a few minutes each, and plan the routine on your calendar. [How it all fits together](/guides) · [Open it full size](/practice/interval-ear-training)":
    "So funktioniert jedes Tool. Behalte die, die dir gefallen, pack sie mit ein paar Minuten pro Tool in eine Routine und plane die Routine in deinem Kalender. [Wie alles zusammenpasst](/guides) · [In voller Größe öffnen](/practice/interval-ear-training)",
  "What you can do": "Was du tun kannst",
  "**Practice with ready-made tools** from the [templates](/templates).":
    "**Übe mit fertigen Tools** aus den [Vorlagen](/templates).",
  "**Find tools other musicians made** in the [community library](/community).":
    "**Finde Tools von anderen Musizierenden** in der [Community-Bibliothek](/community).",
  "**Make your own** on practicelabmusic.com: sign in with the same account and it shows up in your library here.":
    "**Erstelle eigene** auf practicelabmusic.com: Melde dich mit demselben Konto an, dann erscheinen sie hier in deiner Bibliothek.",
  "New here? The [guides](/guides) walk through [practicing with routines](/guides/practice-routines) and [saving and sharing](/guides/save-and-share).":
    "Neu hier? Die [Anleitungen](/guides) erklären [Üben mit Routinen](/guides/practice-routines) und [Speichern und Teilen](/guides/save-and-share).",
  "**Build a tool** from a sentence, or start from one of the [ready-made templates](/templates).":
    "**Erstelle ein Tool** aus einem Satz oder starte mit einer der [fertigen Vorlagen](/templates).",
  "**Turn a lesson into a plan.** [Paste your notes or a transcript](/lessons/new) to get clean notes and drills.":
    "**Mach aus einer Unterrichtsstunde einen Plan.** [Füge deine Notizen oder ein Transkript ein](/lessons/new) und erhalte saubere Notizen und Übungen.",
  "**Practice on a schedule** with routines and the [practice calendar](/calendar).":
    "**Übe nach Plan** mit Routinen und dem [Übekalender](/calendar).",
  "**Share and find tools** in the [community library](/community).":
    "**Teile und finde Tools** in der [Community-Bibliothek](/community).",
  "New here? The [guides](/guides) walk through [building a tool](/guides/build-a-tool), [practicing with routines](/guides/practice-routines), [turning a lesson into a routine](/guides/lessons-to-routines) and [saving and sharing](/guides/save-and-share). Developers: see the [developer guide](/guides/developers).":
    "Neu hier? Die [Anleitungen](/guides) erklären [ein Tool erstellen](/guides/build-a-tool), [Üben mit Routinen](/guides/practice-routines), [aus Unterricht eine Routine machen](/guides/lessons-to-routines) und [Speichern und Teilen](/guides/save-and-share). Wer entwickelt, findet alles in der [Entwickleranleitung](/guides/developers).",
  "See pricing": "Preise ansehen",
  "Browse the free practice tools": "Kostenlose Übe-Tools ansehen",
  "Your data": "Deine Daten",
  "If you use your own OpenRouter key, it is encrypted in your browser.":
    "Wenn du deinen eigenen OpenRouter-Schlüssel nutzt, wird er in deinem Browser verschlüsselt.",
  "Every tool runs in a locked-down sandbox on a separate site. It can't read your key, your account or your other tools. If a tool uses the microphone, it gets pitch and timing from the app, never the raw audio.":
    "Jedes Tool läuft in einer abgeschotteten Sandbox auf einer eigenen Website. Es kann weder deinen Schlüssel noch dein Konto oder deine anderen Tools lesen. Nutzt ein Tool das Mikrofon, bekommt es von der App Tonhöhe und Timing, nie das Rohaudio.",
  "You can export or delete everything from [Settings](/settings). [Where your data goes](/guides/your-data) explains each place it's kept, and the [privacy policy](/privacy) has the details.":
    "Du kannst alles in den [Einstellungen](/settings) exportieren oder löschen. [Wohin deine Daten gehen](/guides/your-data) erklärt jeden Ort, an dem sie liegen, und die [Datenschutzerklärung](/privacy) enthält die Details.",
  "Sound credits": "Klangnachweise",
  "All are recorded samples, trimmed and re-encoded to load quickly.":
    "Alles sind aufgenommene Samples, gekürzt und neu kodiert, damit sie schnell laden.",
  "Score credits": "Notennachweise",
  "The scores and tabs in the library (Library… beside a tool's music, and in tools that open scores) are public domain or free to share with credit:":
    "Die Noten und Tabs in der Bibliothek („Bibliothek…“ neben der Musik eines Tools und in Tools, die Noten öffnen) sind gemeinfrei oder dürfen mit Quellenangabe frei geteilt werden:",
  "Every file, with its source and licence: [the full list]({url}).":
    "Jede Datei mit Quelle und Lizenz: [die vollständige Liste]({url}).",
  "Get in touch": "Kontakt",
  "Questions, ideas, bugs, or a tool you wish existed: it goes straight to the person who builds Practice Lab.":
    "Fragen, Ideen, Fehler oder ein Tool, das du dir wünschst: Alles geht direkt an die Person, die Practice Lab baut.",
  "This form is also the private place to report a security problem. It is emailed and is not posted on GitHub. Don't include a live key or password.":
    "Über dieses Formular kannst du auch vertraulich ein Sicherheitsproblem melden. Es wird per E-Mail gesendet und nicht auf GitHub veröffentlicht. Gib keinen aktiven Schlüssel und kein Passwort an.",
  "Thanks! Your message was sent. You can send another below.":
    "Danke! Deine Nachricht wurde gesendet. Du kannst unten eine weitere senden.",

  // app/Account.tsx
  "Sign in": "Anmelden",
  "Saved on this device": "Auf diesem Gerät gespeichert",
  "Account: {name}": "Konto: {name}",
  "Your tools are saved to your account.":
    "Deine Tools werden in deinem Konto gespeichert.",
  Settings: "Einstellungen",
  "Send feedback": "Feedback senden",
  Admin: "Verwaltung",
  "Sign out": "Abmelden",

  // app/AiOptions.tsx
  "Your key": "Dein Schlüssel",
  Free: "Kostenlos",
  Credits: "Credits",
  "{count} builds left, once. It does not reset.":
    "Noch {count} Erstellungen, einmalig. Wird nicht zurückgesetzt.",
  "Once per account. It does not reset.":
    "Einmal pro Konto. Wird nicht zurückgesetzt.",
  "{count} requests left, once. It does not reset.":
    "Noch {count} Anfragen, einmalig. Wird nicht zurückgesetzt.",
  "Practice Lab's model": "das Modell von Practice Lab",
  Effort: "Aufwand",
  "AI options": "KI-Optionen",
  Options: "Optionen",
  "How this request runs": "So läuft diese Anfrage",
  "Who pays": "Wer bezahlt",
  "Your OpenRouter key": "Dein OpenRouter-Schlüssel",
  "Saved on this device.": "Auf diesem Gerät gespeichert.",
  "This computer's key.": "Der Schlüssel dieses Computers.",
  "Not added yet.": "Noch nicht hinzugefügt.",
  "Free allowance": "Kostenloses Kontingent",
  "Then your credits are used.": "Danach werden deine Credits genutzt.",
  "Paid credits": "Bezahlte Credits",
  "Enough for a request.": "Reicht für eine Anfrage.",
  "Not enough for a request.": "Reicht nicht für eine Anfrage.",
  "Plan & billing": "Tarif & Abrechnung",
  "Server key": "Serverschlüssel",
  "Add API key": "API-Schlüssel hinzufügen",
  "Free builds use {model}. The allowance is once per account. Model and effort apply when you use your key or credits.":
    "Kostenlose Erstellungen nutzen {model}. Das Kontingent gibt es einmal pro Konto. Modell und Aufwand gelten, wenn du deinen Schlüssel oder Credits nutzt.",
  "Free AI uses Auto: it picks the model for each request, or uses {model} if it can't. The allowance is once per account. Model and effort apply when you use your key or credits.":
    "Die kostenlose KI nutzt Auto: Es wählt für jede Anfrage das Modell oder nimmt {model}, wenn das nicht geht. Das Kontingent gibt es einmal pro Konto. Modell und Aufwand gelten, wenn du deinen Schlüssel oder Credits nutzt.",
  Plan: "Plan",
  "Skipped. You can turn it back on under More.":
    "Übersprungen. Unter „Mehr“ kannst du ihn wieder einschalten.",
  "A short plan before each new tool. Auto uses Claude Sonnet 5.5.":
    "Ein kurzer Plan vor jedem neuen Tool. Auto nutzt Claude Sonnet 5.5.",
  "The plan has 8 seconds. A slower model, such as Opus or Fable, may miss that, and then your tool is built without a plan.":
    "Der Plan hat 8 Sekunden Zeit. Ein langsameres Modell wie Opus oder Fable schafft das vielleicht nicht; dann wird dein Tool ohne Plan erstellt.",
  Build: "Erstellen",
  "Planner model": "Modell für die Planung",
  Model: "Modell",
  "Auto uses Claude Sonnet 5.5, or Claude Opus 5.5 for harder requests.":
    "Auto nutzt Claude Sonnet 5.5 oder bei schwierigeren Anfragen Claude Opus 5.5.",
  "Plan step": "Planungsschritt",
  "Plan first": "Zuerst ein Plan",
  "Skip the plan": "Plan überspringen",
  "Skipping it is quicker and costs a little less, but the tool may miss what you meant.":
    "Ohne Plan geht es schneller und kostet etwas weniger, aber das Tool trifft vielleicht nicht, was du meintest.",
  "Example tools": "Beispiel-Tools",
  "Auto, up to 3": "Auto, bis zu 3",
  None: "Keine",
  "Finished tools the AI learns from when it writes a new one. Fewer cost less; more give it more to go by.":
    "Fertige Tools, von denen die KI beim Schreiben eines neuen lernt. Weniger kosten weniger; mehr geben ihr mehr Anhaltspunkte.",
  Instructions: "Anleitung",
  Standard: "Standard",
  Shorter: "Kürzer",
  "What the AI reads about building tools. Shorter costs a little less, but the tool may need more fixing or fit a phone less well.":
    "Was die KI über das Erstellen von Tools liest. Kürzer kostet etwas weniger, aber das Tool braucht vielleicht mehr Korrekturen oder passt schlechter aufs Handy.",
  "Back to the defaults": "Zurück zu den Standardeinstellungen",
  "This version was made with: {choices}":
    "Diese Version wurde erstellt mit: {choices}",
  "Auto asks Claude Opus 5.5 (low effort) which model suits each request, weighing quality, speed and cost. That short check is paid like the request.":
    "Auto fragt Claude Opus 5.5 (niedriger Aufwand), welches Modell zu jeder Anfrage passt, und wägt Qualität, Tempo und Kosten ab. Diese kurze Prüfung wird wie die Anfrage bezahlt.",
  "Credits can use the recommended models.":
    "Mit Credits kannst du die empfohlenen Modelle nutzen.",
  "{choice} (default)": "{choice} (Standard)",
  More: "Mehr",
  Skipped: "Übersprungen",

  // app/AiProgress.tsx
  "Working…": "Wird bearbeitet…",
  "Choose a model": "Modell wählen",

  // app/AnnouncementBanner.tsx
  "Dismiss announcement": "Hinweis ausblenden",

  // app/App.tsx
  "On the website | Practice Lab": "Auf der Website | Practice Lab",
  "On the website": "Auf der Website",
  "Building and editing tools isn't part of the app. Your tools and the templates are all here to practise with. [Back to the library](/).":
    "Tools erstellen und bearbeiten gehört nicht zur App. Deine Tools und die Vorlagen sind alle hier zum Üben da. [Zurück zur Bibliothek](/).",
  "Live lessons are on the website, practicelabmusic.com. [Back to the library](/).":
    "Live-Unterricht gibt es auf der Website, practicelabmusic.com. [Zurück zur Bibliothek](/).",
  About: "Über uns",
  Guides: "Anleitungen",
  Templates: "Vorlagen",
  Pricing: "Preise",
  "Terms of use": "Nutzungsbedingungen",
  "Privacy policy": "Datenschutzerklärung",
  "Not found | Practice Lab": "Nicht gefunden | Practice Lab",
  "Skip to content": "Zum Inhalt springen",
  "Skip to the tool": "Zum Tool springen",

  // app/BannerText.tsx
  Less: "Weniger",

  // app/BuildingElsewhereNotice.tsx
  "Your tool is still being built. A note will show here when it's ready, and it will be in [Your tools](/tools).":
    "Dein Tool wird noch erstellt. Hier erscheint ein Hinweis, sobald es fertig ist, und du findest es unter [Deine Tools](/tools).",

  // app/BuyCredits.tsx
  "Buy credits": "Credits kaufen",
  "Checkout didn't open (the server answered {status}).":
    "Die Bezahlseite hat sich nicht geöffnet (der Server antwortete {status}).",
  "Opening checkout…": "Bezahlseite wird geöffnet…",
  "{label}: {credits} for {price}": "{label}: {credits} für {price}",
  "Buy {credits} credits, {price}": "{credits} Credits kaufen, {price}",
  "About {count} more builds. [Other packs](/settings#billing)":
    "Etwa {count} weitere Erstellungen. [Andere Pakete](/settings#billing)",

  // app/ConfirmDialog.tsx
  "Type {word} to confirm": "Gib {word} ein, um zu bestätigen",
  Cancel: "Abbrechen",

  // app/ContactForm.tsx
  "Speak your message": "Sprich deine Nachricht",
  Message: "Nachricht",
  Send: "Senden",
  "The contact form isn't set up on this copy of Practice Lab.":
    "Das Kontaktformular ist auf dieser Kopie von Practice Lab nicht eingerichtet.",
  "Also filed as public GitHub issue #{number}.":
    "Auch als öffentliches GitHub-Issue #{number} angelegt.",
  "The public issue wasn't filed: {error} Your message was still delivered.":
    "Das öffentliche Issue wurde nicht angelegt: {error} Deine Nachricht ist trotzdem angekommen.",
  "Filed as public GitHub issue #{number}. The email didn't send: {error}":
    "Als öffentliches GitHub-Issue #{number} angelegt. Die E-Mail wurde nicht gesendet: {error}",
  "Sending…": "Wird gesendet…",
  "Send the pictures again": "Bilder noch einmal senden",
  "Your message was sent, but not the pictures.":
    "Deine Nachricht wurde gesendet, die Bilder aber nicht.",
  "The pictures were sent.": "Die Bilder wurden gesendet.",
  "Picture {number}": "Bild {number}",
  "Reading picture…": "Bild wird gelesen …",
  "Add up to 3 pictures, such as screenshots: press the camera, or paste or drop them here.":
    "Füge bis zu 3 Bilder hinzu, zum Beispiel Screenshots: Drück auf die Kamera, oder füg sie hier ein oder zieh sie hierher.",
  "Your email": "Deine E-Mail-Adresse",
  "(optional, if you'd like a reply)":
    "(optional, falls du eine Antwort möchtest)",
  "Couldn't send: {error}": "Senden fehlgeschlagen: {error}",
  "This looks like a key or token. It will be emailed privately and will not be posted on GitHub. Take it out if you didn't mean to include it.":
    "Das sieht nach einem Schlüssel oder Token aus. Es wird privat per E-Mail gesendet und nicht auf GitHub veröffentlicht. Nimm es heraus, falls du es nicht mitschicken wolltest.",
  "Sent with Formspree. Your message and email (if you give one) are only used to read and answer it.":
    "Gesendet mit Formspree. Deine Nachricht und E-Mail-Adresse (falls angegeben) werden nur zum Lesen und Beantworten verwendet.",
  "The same message, without your email, is also posted as an issue on Practice Lab's public GitHub page. The email and the issue are sent separately, so one can succeed if the other doesn't. Leave out anything private, including keys.":
    "Dieselbe Nachricht wird ohne deine E-Mail-Adresse auch als Issue auf der öffentlichen GitHub-Seite von Practice Lab veröffentlicht. E-Mail und Issue werden getrennt gesendet, also kann das eine klappen, auch wenn das andere scheitert. Lass alles Private weg, auch Schlüssel.",
  "Pictures are never posted. They are emailed privately to the person who builds Practice Lab, and only they see them.":
    "Bilder werden nie veröffentlicht. Sie gehen privat per E-Mail an die Person, die Practice Lab baut, und niemand sonst sieht sie.",

  // app/CopyButton.tsx
  Copied: "Kopiert",
  "Couldn't copy": "Kopieren nicht möglich",
  Copy: "Kopieren",

  // app/Credits.messages.ts
  "What you have, what's left, and what you can buy. Questions about a payment? [Contact us](/feedback).":
    "Was du hast, was übrig ist und was du kaufen kannst. Fragen zu einer Zahlung? [Schreib uns](/feedback).",
  "Your plan and credits belong to your account.":
    "Dein Tarif und deine Credits gehören zu deinem Konto.",
  "Sign in with Google": "Mit Google anmelden",
  "Thanks for your purchase. Your credits appear below as soon as Stripe confirms the payment, usually within a few seconds. Reload if they don't.":
    "Danke für deinen Kauf. Deine Credits erscheinen unten, sobald Stripe die Zahlung bestätigt, meist innerhalb weniger Sekunden. Lade neu, falls nicht.",
  "Checkout was cancelled. You weren't charged.":
    "Der Kauf wurde abgebrochen. Dir wurde nichts berechnet.",
  "Your plan": "Dein Tarif",
  "You've added your own OpenRouter key, so AI requests use it and OpenRouter bills you directly. Your free allowance and credits aren't used.":
    "Du hast deinen eigenen OpenRouter-Schlüssel hinzugefügt, also nutzen KI-Anfragen ihn und OpenRouter rechnet direkt mit dir ab. Dein kostenloses Kontingent und deine Credits werden nicht verwendet.",
  "Tool builds": "Tool-Erstellungen",
  "Lesson notes and planner requests":
    "Anfragen für Unterrichtsnotizen und Planung",
  "Includes free tool builds and AI requests to get you started.":
    "Enthält kostenlose Tool-Erstellungen und KI-Anfragen für den Anfang.",
  "What the free plan includes": "Was der kostenlose Tarif enthält",
  "{left} of {total} left": "Noch {left} von {total}",
  "About {builds} tool builds on Claude Opus 5.5 at medium effort. Credits never expire.":
    "Etwa {builds} Tool-Erstellungen mit Claude Opus 5.5 bei mittlerem Aufwand. Credits verfallen nie.",
  "About 1 tool build on Claude Opus 5.5 at medium effort. Credits never expire.":
    "Etwa 1 Tool-Erstellung mit Claude Opus 5.5 bei mittlerem Aufwand. Credits verfallen nie.",
  "Too few to start a request: {needed} are set aside while one runs. They pay for page help, and never expire.":
    "Zu wenige für eine Anfrage: {needed} werden reserviert, solange eine läuft. Für die Seitenhilfe reichen sie, und sie verfallen nie.",
  "Credits pay for AI once your free allowance is used. They never expire.":
    "Credits bezahlen die KI, sobald dein kostenloses Kontingent aufgebraucht ist. Sie verfallen nie.",
  "You're out of credits.": "Du hast keine Credits mehr.",
  Buy: "Kaufen",
  "{credits} credits": "{credits} Credits",
  "About {builds} tool builds": "Etwa {builds} Tool-Erstellungen",
  "Credit packs": "Credit-Pakete",
  "Buying credits isn't open yet.": "Credits können noch nicht gekauft werden.",
  "Includes applicable tax": "Inklusive anfallender Steuern",
  "Plus applicable tax": "Zuzüglich anfallender Steuern",
  "Review your total in Stripe before paying. Stripe handles your card details.":
    "Prüfe den Gesamtbetrag bei Stripe, bevor du bezahlst. Stripe verarbeitet deine Kartendaten.",
  "The server answered {status}": "Der Server antwortete {status}",
  "How credits are used": "Wie Credits verwendet werden",
  "**Your own OpenRouter key comes first.** With one added, AI uses it and OpenRouter bills you; credits aren't touched.":
    "**Dein eigener OpenRouter-Schlüssel kommt zuerst.** Ist einer hinterlegt, nutzt die KI ihn und OpenRouter rechnet mit dir ab; Credits bleiben unberührt.",
  "**Then your plan's free allowance.**":
    "**Danach das kostenlose Kontingent deines Tarifs.**",
  "**Then credits**, for building and changing tools and drawing their pictures, lesson notes and the planner, page help (also with your own key), and the live-lesson relay when a direct call can't connect. Each request uses credits according to the model and how much work it does, and a request that fails uses none. If your credits run out part-way through a build, you pay for the part that was done, and can add credits to carry on.":
    "**Dann Credits**, fürs Erstellen und Ändern von Tools und das Zeichnen ihrer Bilder, für Unterrichtsnotizen und die Planung, für die Seitenhilfe (auch mit eigenem Schlüssel) sowie das Relay für Live-Unterricht, wenn kein direkter Anruf zustande kommt. Jede Anfrage verbraucht Credits je nach Modell und Arbeitsaufwand, und eine fehlgeschlagene Anfrage verbraucht keine. Gehen deine Credits mitten in einer Erstellung aus, zahlst du den Teil, der fertig ist, und kannst Credits aufladen, um weiterzumachen.",
  Activity: "Aktivität",
  Date: "Datum",
  What: "Was",
  "Nothing yet. Purchases and the credits each request uses appear here.":
    "Noch nichts. Hier erscheinen Käufe und die Credits, die jede Anfrage verbraucht.",
  "Loading…": "Wird geladen…",
  "Credit pack": "Credit-Paket",
  "AI request": "KI-Anfrage",
  "Live-lesson relay, 1 hour": "Relay für Live-Unterricht, 1 Stunde",
  "Page help question": "Frage zur Seitenhilfe",
  "Refund didn't go through; credits restored":
    "Erstattung fehlgeschlagen; Credits wiederhergestellt",
  "Refunded to your card": "Auf deine Karte erstattet",
  "Added by Practice Lab": "Von Practice Lab gutgeschrieben",
  Adjustment: "Korrektur",
  "Refunds and cancellations": "Erstattungen und Stornierungen",
  "**Credits:** refund the credits you haven't used whenever you like. It happens straight away, with nothing to approve: the money (including the sales tax you paid on it) goes back to the card you paid with, and banks usually show it within 5–10 business days. Credits you've used, and credits Practice Lab added for you, aren't refundable.":
    "**Credits:** Lass ungenutzte Credits jederzeit erstatten. Das geht sofort und ohne Freigabe: Das Geld (inklusive der gezahlten Umsatzsteuer) geht auf die Karte zurück, mit der du bezahlt hast; Banken zeigen es meist innerhalb von 5–10 Werktagen an. Genutzte Credits und Credits, die Practice Lab dir gutgeschrieben hat, werden nicht erstattet.",
  "**Deleting your account** refunds your unused credits automatically.":
    "**Wenn du dein Konto löschst**, werden ungenutzte Credits automatisch erstattet.",
  "{credits} unused credits": "{credits} ungenutzte Credits",
  "About {money}, based on what you originally paid":
    "Etwa {money}, gemessen an dem, was du ursprünglich bezahlt hast",
  "Refund unused credits": "Ungenutzte Credits erstatten",
  "Refunding…": "Wird erstattet…",
  "Refunded {money} to your card. Banks usually show it within 5–10 business days. ":
    "{money} wurden auf deine Karte erstattet. Banken zeigen das meist innerhalb von 5–10 Werktagen an. ",
  "We couldn't refund {credits} credits automatically, so we'll refund them to your card by hand within 10 days.":
    "{credits} Credits konnten nicht automatisch erstattet werden, deshalb erstatten wir sie innerhalb von 10 Tagen von Hand auf deine Karte.",
  "Couldn't refund your credits. Try again, or use the contact form on the About page.":
    "Deine Credits konnten nicht erstattet werden. Versuch es erneut oder nutze das Kontaktformular auf der Seite „Über uns“.",
  "Refund {credits} unused credits?": "{credits} ungenutzte Credits erstatten?",
  "Your {credits} unused credits are removed from your balance, and about {money} goes back to the card you paid with. The refund is based on your original charge, including any sales tax you paid.":
    "Deine {credits} ungenutzten Credits werden von deinem Guthaben abgezogen, und etwa {money} gehen auf die Karte zurück, mit der du bezahlt hast. Die Erstattung richtet sich nach der ursprünglichen Zahlung, inklusive gezahlter Umsatzsteuer.",
  "Credits you've already used, and credits Practice Lab added for you, can't be refunded. You can buy credits again any time.":
    "Bereits genutzte Credits und Credits, die Practice Lab dir gutgeschrieben hat, werden nicht erstattet. Du kannst jederzeit wieder Credits kaufen.",
  "Refund now": "Jetzt erstatten",

  // app/Credits.tsx
  "The credits you bought and haven't used are removed from your balance, and what you paid for them goes back to the card you paid with, including any sales tax.":
    "Die Credits, die du gekauft und nicht genutzt hast, werden von deinem Guthaben abgezogen, und was du dafür bezahlt hast, geht auf die Karte zurück, mit der du bezahlt hast, inklusive Umsatzsteuer.",
  "Your credits didn't load.": "Deine Credits wurden nicht geladen.",
  "You don't have any unused purchased credits to refund.":
    "Du hast keine ungenutzten gekauften Credits, die erstattet werden könnten.",
  "Only the credits you bought are refunded.":
    "Erstattet werden nur die Credits, die du gekauft hast.",

  // app/FeedbackPage.tsx
  "Feedback | Practice Lab": "Feedback | Practice Lab",
  "Send feedback about Practice Lab.": "Sende Feedback zu Practice Lab.",
  "Report the AI limit": "KI-Limit melden",
  "Paid AI stopped with a spending limit.\nWhat I was doing: ":
    "Die bezahlte KI hat wegen eines Ausgabenlimits gestoppt.\nWas ich gerade gemacht habe: ",
  "Send report": "Meldung senden",
  "Practice Lab is still in testing, so its AI spending has set limits. Tell us what you were doing when it stopped. Once we've read it, we'll add **$5 of credits (500)** to your account, usually within a day or two.":
    "Practice Lab ist noch in der Testphase, deshalb hat die KI feste Ausgabenlimits. Erzähl uns, was du gemacht hast, als sie gestoppt hat. Sobald wir es gelesen haben, schreiben wir dir **5 $ Credits (500)** gut, meist innerhalb von ein, zwei Tagen.",
  "Thanks for the report! We'll add your $5 of credits once we've read it.":
    "Danke für die Meldung! Wir schreiben dir die 5 $ Credits gut, sobald wir sie gelesen haben.",
  "Back to practicing": "Zurück zum Üben",
  "Share your feedback": "Teile dein Feedback",
  "Tell us what's confusing, broken, slow or missing, and what you'd change. Specifics help most: which page, what you tried, what you expected.":
    "Sag uns, was verwirrend, kaputt, langsam oder fehlend ist und was du ändern würdest. Details helfen am meisten: welche Seite, was du versucht hast, was du erwartet hast.",
  "If we use your feedback, we'll add **500 free credits** to your account for paid AI.":
    "Wenn wir dein Feedback umsetzen, schreiben wir dir **500 kostenlose Credits** für die bezahlte KI gut.",
  "Thanks! We read every message. If we use yours, the credits will show up in your account. Got more? Write it below.":
    "Danke! Wir lesen jede Nachricht. Wenn wir deine umsetzen, erscheinen die Credits in deinem Konto. Noch mehr? Schreib es unten.",
  "Ideas, bugs, a tool you wish existed: it all goes straight to the person who builds Practice Lab.":
    "Ideen, Fehler, ein Tool, das du dir wünschst: Alles geht direkt an die Person, die Practice Lab baut.",
  "Reporting a security problem? Use the [About page form](/about#contact) instead. That message is emailed privately and is not posted on GitHub.":
    "Du meldest ein Sicherheitsproblem? Nutze stattdessen das [Formular auf der Seite „Über uns“](/about#contact). Diese Nachricht wird privat per E-Mail gesendet und nicht auf GitHub veröffentlicht.",
  "Thanks! Your message was sent. Got another? Write it below.":
    "Danke! Deine Nachricht wurde gesendet. Noch eine? Schreib sie unten.",

  // app/GetAppBanner.tsx
  "Practice Lab for {device}": "Practice Lab für {device}",
  "Get the app": "App holen",
  "Close the app banner": "App-Hinweis schließen",

  // app/InstrumentSounds.tsx
  "Couldn't play that sound.": "Der Klang konnte nicht abgespielt werden.",

  // app/KeySettings.tsx
  "Checking with OpenRouter…": "Wird bei OpenRouter geprüft…",
  "That doesn't look like an OpenRouter key. OpenRouter keys start with sk-or-v1-.":
    "Das sieht nicht nach einem OpenRouter-Schlüssel aus. OpenRouter-Schlüssel beginnen mit sk-or-v1-.",
  "Couldn't save the key.": "Der Schlüssel konnte nicht gespeichert werden.",
  "Saved. AI requests still use your paid credits. To use your key, choose it in Options.":
    "Gespeichert. KI-Anfragen nutzen weiter deine bezahlten Credits. Um deinen Schlüssel zu nutzen, wähl ihn unter Optionen.",
  "Saved. Your free AI is used first, then your key. To use only your key, choose it in Options.":
    "Gespeichert. Zuerst wird deine kostenlose KI genutzt, dann dein Schlüssel. Um nur deinen Schlüssel zu nutzen, wähl ihn unter Optionen.",
  "Saved. Tools are now generated with your key.":
    "Gespeichert. Tools werden jetzt mit deinem Schlüssel erstellt.",
  "Key removed from this browser.": "Schlüssel aus diesem Browser entfernt.",
  "Couldn't remove the key.": "Der Schlüssel konnte nicht entfernt werden.",
  "Using your key": "Dein Schlüssel wird verwendet",
  Test: "Testen",
  Remove: "Entfernen",
  "This server has its own key, so you can generate without one. Add yours to use your own OpenRouter account.":
    "Dieser Server hat einen eigenen Schlüssel, du kannst also ohne einen erstellen. Füge deinen hinzu, um dein eigenes OpenRouter-Konto zu nutzen.",
  "Add a key to generate tools. You pay OpenRouter directly for what you use.":
    "Füge einen Schlüssel hinzu, um Tools zu erstellen. Du bezahlst OpenRouter direkt für das, was du nutzt.",
  "How to get a key": "So bekommst du einen Schlüssel",
  "Practice Lab uses OpenRouter, a service that gives one account access to many AI models. You pay OpenRouter for what you use, and you decide the limit.":
    "Practice Lab nutzt OpenRouter, einen Dienst, der mit einem Konto Zugriff auf viele KI-Modelle gibt. Du bezahlst OpenRouter für das, was du nutzt, und legst das Limit selbst fest.",
  "**Create an account** at [openrouter.ai](https://openrouter.ai) with *Sign up*.":
    "**Erstelle ein Konto** auf [openrouter.ai](https://openrouter.ai) über *Sign up*.",
  "**Add credits** on the [Credits page](https://openrouter.ai/settings/credits). A few dollars is plenty to start. OpenRouter adds a small fee to each purchase.":
    "**Lade Guthaben auf** auf der [Credits-Seite](https://openrouter.ai/settings/credits). Ein paar Dollar reichen für den Anfang. OpenRouter berechnet bei jedem Kauf eine kleine Gebühr.",
  '**Create a key** on the [Keys page](https://openrouter.ai/keys). Name it "Practice Lab" and set a **credit limit** (for example $5), so the key can never spend more than that.':
    "**Erstelle einen Schlüssel** auf der [Keys-Seite](https://openrouter.ai/keys). Nenn ihn „Practice Lab“ und setz ein **Credit-Limit** (zum Beispiel 5 $), damit der Schlüssel nie mehr ausgeben kann.",
  "**Copy the key** (it starts with `sk-or-v1-`), paste it below and press *Save*. Practice Lab checks it with OpenRouter before saving.":
    "**Kopiere den Schlüssel** (er beginnt mit `sk-or-v1-`), füge ihn unten ein und tippe auf *Speichern*. Practice Lab prüft ihn vor dem Speichern bei OpenRouter.",
  "Each build shows what it cost under the prompt box. Auto, the default, picks a model for each request; cheaper models in the model picker cost less per build.":
    "Jede Erstellung zeigt unter dem Eingabefeld, was sie gekostet hat. Auto, die Standardeinstellung, wählt für jede Anfrage ein Modell; günstigere Modelle in der Auswahl kosten pro Erstellung weniger.",
  "Replace with a new key": "Durch einen neuen Schlüssel ersetzen",
  Save: "Speichern",
  "If a key leaks, delete it on the [Keys page](https://openrouter.ai/keys) and make a new one.":
    "Wenn ein Schlüssel öffentlich wird, lösch ihn auf der [Keys-Seite](https://openrouter.ai/keys) und erstelle einen neuen.",
  "The key is encrypted in this browser with a key that can't be exported, and is only ever sent to openrouter.ai.":
    "Der Schlüssel wird in diesem Browser mit einem nicht exportierbaren Schlüssel verschlüsselt und nur an openrouter.ai gesendet.",
  "Tools can't read it: they run on a separate, sandboxed origin.":
    "Tools können ihn nicht lesen: Sie laufen auf einem eigenen, abgeschotteten Ursprung.",
  "Anyone using this browser profile can still use it. Remove it on shared computers.":
    "Wer dieses Browserprofil nutzt, kann ihn trotzdem verwenden. Entferne ihn auf gemeinsam genutzten Computern.",
  "OpenRouter API key": "OpenRouter-API-Schlüssel",
  Close: "Schließen",

  // app/MissingItem.tsx
  "Still on this device": "Noch auf diesem Gerät",
  "You saved this before you signed in, so it isn't in your account yet. Nothing is lost: press Move to my account.":
    "Du hast das gespeichert, bevor du dich angemeldet hast, daher ist es noch nicht in deinem Konto. Nichts ist verloren: Tippe auf „In mein Konto verschieben“.",

  // app/NativeVersionGate.tsx
  "the App Store": "dem App Store",
  "Google Play": "Google Play",
  "Update Practice Lab": "Practice Lab aktualisieren",
  "This version of Practice Lab Music is too old to keep working. Update it to the newest version to carry on practicing. Your tools, routines and progress are kept.":
    "Diese Version von Practice Lab Music ist zu alt, um weiter zu funktionieren. Aktualisiere auf die neueste Version, um weiter zu üben. Deine Tools, Routinen und Fortschritte bleiben erhalten.",
  "Open {store}": "{store} öffnen",
  "Open {store} on this phone, find Practice Lab Music and tap Update.":
    "Öffne {store} auf diesem Handy, such Practice Lab Music und tippe auf „Aktualisieren“.",
  "Practice Lab Music {version} is out. Update it from {store} when you can.":
    "Practice Lab Music {version} ist da. Aktualisiere es bei Gelegenheit über {store}.",
  Update: "Aktualisieren",
  Dismiss: "Ausblenden",

  // app/PageBack.tsx
  Back: "Zurück",
  "Back to the previous page": "Zurück zur vorherigen Seite",

  // app/PageErrorBoundary.tsx
  "Something went wrong": "Etwas ist schiefgelaufen",
  "This page couldn't be shown. {reload} or go [back to the library](/).":
    "Diese Seite konnte nicht angezeigt werden. {reload} oder [zurück zur Bibliothek](/).",
  Reload: "Neu laden",
  "Practice Lab was just updated": "Practice Lab wurde gerade aktualisiert",
  "Loading the new version…": "Neue Version wird geladen…",
  "This page needs the new version. {reload} to get it; anything you were building carries on.":
    "Diese Seite braucht die neue Version. {reload}, um sie zu bekommen; was du gerade erstellst, läuft weiter.",

  // app/PagePlaceholder.tsx
  "Loading page…": "Seite wird geladen…",

  // app/PageShare.tsx
  "Link copied": "Link kopiert",
  "Couldn’t copy automatically": "Automatisches Kopieren nicht möglich",
  "Share on {site}": "Auf {site} teilen",
  "Text message": "SMS",
  Email: "E-Mail",
  Share: "Teilen",
  "Share this page": "Diese Seite teilen",
  "Copy link": "Link kopieren",
  "More sharing options": "Weitere Optionen zum Teilen",
  "Page link": "Link zur Seite",

  // app/PageTip.tsx
  "Tip for this page": "Tipp zu dieser Seite",
  "Ask about this page": "Frage zu dieser Seite stellen",
  "About this page: {title}": "Über diese Seite: {title}",
  "Works well with": "Passt gut zu",
  "Ask about this page…": "Frag etwas zu dieser Seite…",
  "Speak your question": "Frage einsprechen",
  Ask: "Fragen",
  "How everything fits together →": "Wie alles zusammenpasst →",
  "Hide on this page": "Auf dieser Seite ausblenden",
  "Turn tips off in [Settings](/settings#appearance).":
    "Tipps in den [Einstellungen](/settings#appearance) ausschalten.",

  // app/PaidLimitNotice.tsx
  "Couldn't refund right now. Try again from Settings › Plan & billing, or report it below.":
    "Die Erstattung ist gerade nicht möglich. Versuch es erneut unter Einstellungen › Tarif & Abrechnung oder melde es unten.",
  "Refunded {amount} to your card. Banks usually show it within 5–10 business days.":
    "{amount} wurden auf deine Karte erstattet. Banken zeigen das meist innerhalb von 5–10 Werktagen an.",
  "Your refund is on its way; we'll finish it by hand within 10 days.":
    "Deine Erstattung ist unterwegs; wir schließen sie innerhalb von 10 Tagen von Hand ab.",
  "We'll refund the rest by hand within 10 days.":
    "Den Rest erstatten wir innerhalb von 10 Tagen von Hand.",
  "Paid AI reached a limit": "Die bezahlte KI hat ein Limit erreicht",
  "**Get a refund:** your unused purchased credits go straight back to your card, sales tax included.":
    "**Erstattung erhalten:** Deine ungenutzten gekauften Credits gehen direkt auf deine Karte zurück, inklusive Umsatzsteuer.",
  "**Or report it:** tell us what you were doing, and we'll add **$5 of credits** (500) to your account once we've read it.":
    "**Oder melde es:** Erzähl uns, was du gemacht hast, und wir schreiben dir **5 $ Credits** (500) gut, sobald wir es gelesen haben.",
  "Report it, get $5 of credits": "Melden und 5 $ Credits bekommen",

  // app/PricingPage.tsx
  "Practicing on Practice Lab Music is free. An account adds free AI tool builds, and optional credit packs pay for more. Your own OpenRouter key is free and unlimited.":
    "Üben auf Practice Lab Music ist kostenlos. Ein Konto bringt kostenlose Tool-Erstellungen mit KI, und optionale Credit-Pakete bezahlen weitere. Dein eigener OpenRouter-Schlüssel ist kostenlos und unbegrenzt.",
  "{page} · Practice Lab Music": "{page} · Practice Lab Music",
  "Practicing is free. You only pay if you want more AI tool builds than your account's free ones, and you pay once, for credits that never expire.":
    "Üben ist kostenlos. Du zahlst nur, wenn du mehr KI-Tool-Erstellungen willst, als dein Konto kostenlos hat, und zwar einmalig, für Credits, die nie verfallen.",
  "Free, no account": "Kostenlos, ohne Konto",
  "Every built-in practice tool and template":
    "Alle eingebauten Übe-Tools und Vorlagen",
  "The community library": "Die Community-Bibliothek",
  "Routines, the practice calendar and recaps":
    "Routinen, der Übekalender und Rückblicke",
  "Saved in this browser": "In diesem Browser gespeichert",
  "AI tool builds with your own OpenRouter key (free AI needs an account)":
    "KI-Tool-Erstellungen mit deinem eigenen OpenRouter-Schlüssel (für die kostenlose KI brauchst du ein Konto)",
  "Free account": "Kostenloses Konto",
  "Everything free, synced across your devices":
    "Alles Kostenlose, auf all deinen Geräten synchronisiert",
  "Free AI tool builds": "Kostenlose Tool-Erstellungen mit KI",
  "{count} free AI requests for lesson notes and the practice planner":
    "{count} kostenlose KI-Anfragen für Unterrichtsnotizen und die Übeplanung",
  "Free AI requests for lesson notes and the practice planner":
    "Kostenlose KI-Anfragen für Unterrichtsnotizen und die Übeplanung",
  "Free AI needs an account: once per account, while the shared free budget lasts":
    "Kostenlose KI braucht ein Konto: einmal pro Konto, solange das gemeinsame kostenlose Budget reicht",
  "Build a tool": "Tool erstellen",
  "From {price}": "Ab {price}",
  "Pay once": "Einmalzahlung",
  "**{price}**: {credits} credits, about {builds} tool builds on {model}":
    "**{price}**: {credits} Credits, etwa {builds} Tool-Erstellungen mit {model}",
  "Buy a pack of credits when your free builds run out":
    "Kauf ein Credit-Paket, wenn deine kostenlosen Erstellungen aufgebraucht sind",
  "Any recommended model, at the effort you choose":
    "Jedes empfohlene Modell, mit dem Aufwand deiner Wahl",
  "Credits never expire": "Credits verfallen nie",
  "Good to know": "Gut zu wissen",
  "**Prices include sales tax** where it applies.":
    "**Die Preise enthalten Umsatzsteuer**, wo sie anfällt.",
  "**Credits take over from free AI.** When your free AI is used up or paused, AI requests use the credits you have. Your own OpenRouter key, if you added one, comes first.":
    "**Credits lösen die kostenlose KI ab.** Ist deine kostenlose KI aufgebraucht oder pausiert, nutzen KI-Anfragen deine vorhandenen Credits. Dein eigener OpenRouter-Schlüssel kommt zuerst, falls du einen hinzugefügt hast.",
  "**A build that fails costs nothing.** Automatic fixes are part of the same build. If your credits run out part-way, you pay for the part that was done, and can add credits to carry on.":
    "**Eine fehlgeschlagene Erstellung kostet nichts.** Automatische Korrekturen gehören zur selben Erstellung. Gehen deine Credits mittendrin aus, zahlst du den Teil, der fertig ist, und kannst Credits aufladen, um weiterzumachen.",
  "**Unused credits are refundable.** Ask in Settings and the unused part goes back to your card straight away. Deleting your account refunds them too.":
    "**Ungenutzte Credits werden erstattet.** Beantrage es in den Einstellungen, und der ungenutzte Teil geht sofort auf deine Karte zurück. Auch beim Löschen deines Kontos werden sie erstattet.",
  "**Your own OpenRouter key is free and unlimited.** Add it in Settings and you pay OpenRouter directly; Practice Lab charges nothing.":
    "**Dein eigener OpenRouter-Schlüssel ist kostenlos und unbegrenzt.** Füge ihn in den Einstellungen hinzu, dann bezahlst du OpenRouter direkt; Practice Lab berechnet nichts.",
  "**No subscriptions.** Nothing renews.":
    "**Keine Abos.** Nichts verlängert sich.",
  "**Credit packs are sold in the United States only for now.** Everything free works everywhere.":
    "**Guthabenpakete werden vorerst nur in den USA verkauft.** Alles Kostenlose funktioniert überall.",
  "Questions? [Get in touch](/about#contact), or read [how building a tool works](/guides/build-a-tool).":
    "Fragen? [Schreib uns](/about#contact) oder lies, [wie das Erstellen eines Tools funktioniert](/guides/build-a-tool).",

  // app/PromotionBanner.tsx
  "Give feedback": "Feedback geben",
  "Dismiss promotion": "Aktion ausblenden",

  // app/RequestError.tsx
  "Abort and start": "Abbrechen und starten",

  // app/RetryNotice.tsx
  "Some of this page didn't load.":
    "Ein Teil dieser Seite wurde nicht geladen.",
  "Try again": "Erneut versuchen",

  // app/RewardFeedbackForm.tsx
  "Waiting to be read": "Noch nicht gelesen",
  "Used: credits added": "Umgesetzt: Credits gutgeschrieben",
  "Read, not used this time": "Gelesen, diesmal nicht umgesetzt",
  "Feedback rewards aren't set up on this copy of Practice Lab.":
    "Feedback-Belohnungen sind auf dieser Kopie von Practice Lab nicht eingerichtet.",
  "Sign in first, so the credits reach your account.":
    "Melde dich zuerst an, damit die Credits in deinem Konto ankommen.",
  "Sign in again, then send.": "Melde dich erneut an und sende dann.",
  "Your feedback": "Dein Feedback",
  "Your account is attached so the credits reach you. Only the people who run Practice Lab read it; it isn't posted anywhere.":
    "Dein Konto wird mitgeschickt, damit die Credits bei dir ankommen. Nur die Leute hinter Practice Lab lesen es; es wird nirgends veröffentlicht.",
  "Used: {count} credits added": "Umgesetzt: {count} Credits gutgeschrieben",
  "Credits you're given show in [Settings › Plan & billing](/settings#billing).":
    "Credits, die du bekommst, erscheinen unter [Einstellungen › Tarif & Abrechnung](/settings#billing).",

  // app/SettingsPage.messages.ts
  "Settings | Practice Lab": "Einstellungen | Practice Lab",
  "Your Practice Lab preferences.": "Deine Einstellungen für Practice Lab.",
  "Saved in this browser.": "In diesem Browser gespeichert.",
  "Saved to your account, so they follow you to any device.":
    "In deinem Konto gespeichert, damit es dich auf jedes Gerät begleitet.",
  "Changes save as you make them.": "Änderungen werden sofort gespeichert.",
  "← All settings": "← Alle Einstellungen",
  "Want something else here? [Send feedback](/feedback).":
    "Fehlt dir hier etwas? [Sende Feedback](/feedback).",
  "Settings sections": "Einstellungsbereiche",
  Account: "Konto",
  Practice: "Üben",
  Appearance: "Darstellung",
  AI: "KI",
  "Instrument sounds": "Instrumentenklänge",
  Timing: "Timing",
  "Beta features": "Beta-Funktionen",
  Delete: "Löschen",
  "Blocked in the Community": "In der Community blockiert",
  "You don't see their tools, posts, ratings, reviews or comments. They aren't told.":
    "Du siehst ihre Tools, Beiträge, Bewertungen, Rezensionen und Kommentare nicht. Sie werden nicht benachrichtigt.",
  Unblock: "Blockierung aufheben",
  "Pages that are still being finished. Turn one on and it appears in the sidebar under More.":
    "Seiten, die noch fertiggestellt werden. Schalte eine ein, dann erscheint sie in der Seitenleiste unter „Mehr“.",
  "Pages that are still being finished. Turn one on, then open it from here.":
    "Seiten, die noch fertiggestellt werden. Schalte eine ein und öffne sie dann von hier.",
  "Open {page}": "{page} öffnen",
  Lessons: "Unterricht",
  "Notes and a practice plan from a lesson transcript.":
    "Notizen und ein Übeplan aus dem Transkript einer Unterrichtsstunde.",
  "Live lessons": "Live-Unterricht",
  "Teach or take a lesson live, with video and a shared metronome.":
    "Unterrichte live oder nimm live Unterricht, mit Video und gemeinsamem Metronom.",
  "YouTube library": "YouTube-Bibliothek",
  "Save YouTube videos to loop, slow down and attach to lessons.":
    "Speichere YouTube-Videos, um sie zu loopen, zu verlangsamen und an Unterrichtsnotizen zu hängen.",
  Calendar: "Kalender",
  "Plan practice by the day and see what's due.":
    "Plane dein Üben nach Tagen und sieh, was ansteht.",
  "You're using Practice Lab without an account.":
    "Du nutzt Practice Lab ohne Konto.",
  "to keep your tools, lessons, routines and settings in your account and publish to the community.":
    "um deine Tools, Unterrichtsnotizen, Routinen und Einstellungen in deinem Konto zu behalten und in der Community zu veröffentlichen.",
  "Accounts aren't set up on this copy of Practice Lab, so everything stays in this browser.":
    "Auf dieser Kopie von Practice Lab sind keine Konten eingerichtet, daher bleibt alles in diesem Browser.",
  "Your name and photo come from Apple or Google. Practice Lab doesn't keep a separate profile.":
    "Dein Name und dein Foto kommen von Apple oder Google. Practice Lab speichert kein eigenes Profil.",
  "Your name and photo come from Google. Practice Lab doesn't keep a separate profile.":
    "Dein Name und dein Foto kommen von Google. Practice Lab speichert kein eigenes Profil.",
  "Delete your account…": "Konto löschen…",
  "Applies the next time a tool opens (reload a tool that's already open). A routine's own presets take precedence.":
    "Gilt beim nächsten Öffnen eines Tools (lade ein bereits offenes Tool neu). Die eigenen Vorgaben einer Routine haben Vorrang.",
  "Each tool's own": "Wie im jeweiligen Tool",
  "Usual tempo": "Übliches Tempo",
  "Start at…": "Beginnen bei…",
  "Tempo in BPM": "Tempo in BPM",
  Clef: "Schlüssel",
  Treble: "Violinschlüssel",
  Bass: "Bassschlüssel",
  Sound: "Klang",
  Piano: "Klavier",
  "Electric piano": "E-Piano",
  Organ: "Orgel",
  "Nylon guitar": "Nylongitarre",
  Strings: "Streicher",
  Violin: "Violine",
  Flute: "Flöte",
  "Alto sax": "Altsaxofon",
  "Routine timer": "Routine-Timer",
  "Counts down to zero": "Zählt rückwärts bis null",
  "Counts up": "Zählt vorwärts",
  "**No AI.** Hide every AI feature: building and changing tools with AI, lesson cleanup and the practice planner. Templates, your tools, routines, the calendar, lessons and the community all keep working, and you can still edit a tool's code by hand. Nothing is sent to an AI provider while this is on.":
    "**Keine KI.** Blendet alle KI-Funktionen aus: Tools mit KI erstellen und ändern, Unterrichtsnotizen aufbereiten und die Übeplanung. Vorlagen, deine Tools, Routinen, der Kalender, Unterricht und die Community funktionieren weiter, und du kannst den Code eines Tools weiterhin von Hand bearbeiten. Solange das an ist, wird nichts an einen KI-Anbieter gesendet.",
  "Applies to your next build, change or AI request. Nothing already built changes.":
    "Gilt für deine nächste Erstellung, Änderung oder KI-Anfrage. Bereits Erstelltes ändert sich nicht.",
  "Free AI is once per account and uses its own models. It does not reset each month: once it is used up, your credits are used if you have any. The model, planner model and effort below apply when your key or credits pay.":
    "Die kostenlose KI gibt es einmal pro Konto, mit eigenen Modellen. Sie wird nicht jeden Monat zurückgesetzt: Ist sie aufgebraucht, werden deine Credits genutzt, falls du welche hast. Modell, Planungsmodell und Aufwand unten gelten, wenn dein Schlüssel oder deine Credits bezahlen.",
  "Your instrument": "Dein Instrument",
  "e.g. guitar, alto sax, voice": "z. B. Gitarre, Altsaxofon, Gesang",
  "Tell the AI about yourself": "Erzähl der KI von dir",
  "e.g. Intermediate player working on jazz standards. I read treble clef and prefer tab for guitar parts.":
    "z. B. Fortgeschritten, arbeite an Jazzstandards. Ich lese Violinschlüssel und mag Tabs für Gitarrenstimmen.",
  "Added to every tool you build and every lesson you clean up. {left} characters left.":
    "Wird jedem Tool, das du erstellst, und jeder Unterrichtsnotiz, die du aufbereitest, mitgegeben. Noch {left} Zeichen.",
  "OpenRouter key": "OpenRouter-Schlüssel",
  "Your own AI key": "Dein eigener KI-Schlüssel",
  Language: "Sprache",
  "Same as my device ({language})": "Wie mein Gerät ({language})",
  Theme: "Design",
  Light: "Hell",
  Dark: "Dunkel",
  "Same as my device": "Wie mein Gerät",
  "Compact templates (a list instead of cards)":
    "Kompakte Vorlagen (eine Liste statt Karten)",
  "Page tips (the ? in the page's corner: what the page is for and what it works with)":
    "Seitentipps (das ? in der Ecke der Seite: wofür sie da ist und womit sie zusammenspielt)",
  "Show the {count} you hid again": "Die {count} ausgeblendeten wieder zeigen",
  "[How Practice Lab fits together](/guides)":
    "[Wie Practice Lab zusammenpasst](/guides)",
  "Which recording each instrument plays in every tool. Only the one you pick is downloaded, the first time a tool plays that instrument.":
    "Welche Aufnahme jedes Instrument in allen Tools spielt. Nur die gewählte wird geladen, wenn ein Tool das Instrument zum ersten Mal spielt.",
  "Choose the sounds": "Klänge wählen",
  "Loading the sounds…": "Klänge werden geladen …",
  "The list of sounds couldn't be loaded. Check your connection, then close and open this list again.":
    "Die Liste der Klänge konnte nicht geladen werden. Prüfe deine Verbindung, schließe die Liste und öffne sie erneut.",
  "{label} (default)": "{label} (Standard)",
  "Hear the {name}": "Anhören: {name}",
  "Timing measurements": "Latenzmessungen",
  "How late each of your speakers and headphones plays. Practice Lab measures it by itself, with a few chirps. Kept on this device only.":
    "Wie spät deine Lautsprecher und Kopfhörer jeweils klingen. Practice Lab misst das selbst, mit ein paar kurzen Pieptönen. Wird nur auf diesem Gerät gespeichert.",
  "Nothing measured yet. It happens the first time a rhythm tool listens to you on headphones.":
    "Noch nichts gemessen. Das passiert, wenn dir ein Rhythmus-Werkzeug zum ersten Mal mit Kopfhörern zuhört.",
  Forget: "Vergessen",
  "Forget the timing for {name}": "Messung für {name} vergessen",
  "If a Looper recording or its count-in sounds wrong, copy this report and send it to us. It has timings and which microphone was used, never sound or names.":
    "Wenn eine Looper-Aufnahme oder ihr Einzähler falsch klingt, kopiere diesen Bericht und schick ihn uns. Er enthält Zeiten und welches Mikrofon benutzt wurde, nie Ton oder Namen.",
  "Copy the Looper sound report": "Looper-Tonbericht kopieren",
  "Report copied. Paste it into a message.":
    "Bericht kopiert. Füge ihn in eine Nachricht ein.",
  "The report couldn't be copied. Try again.":
    "Der Bericht konnte nicht kopiert werden. Versuch es noch einmal.",
  "My files": "Meine Dateien",
  "Everything you save, sorted into folders: takes, tool files, MIDI and score files, and backups. They're also in the Files app.":
    "Alles, was du speicherst, in Ordnern sortiert: Takes, Tool-Dateien, MIDI- und Notendateien und Sicherungen. Sie sind auch in der Dateien-App.",
  "Choose a folder on this device, and everything you save goes into it, sorted into folders: takes, tool files, MIDI and score files, and backups.":
    "Wähle einen Ordner auf diesem Gerät, und alles, was du speicherst, landet dort, in Ordnern sortiert: Takes, Tool-Dateien, MIDI- und Notendateien und Sicherungen.",
  "Connect your own cloud storage, such as {cloud}, and everything you save goes there, sorted into folders.":
    "Verbinde deinen eigenen Cloud-Speicher, zum Beispiel {cloud}, und alles, was du speicherst, landet dort, in Ordnern sortiert.",
  "Open My files": "Meine Dateien öffnen",
  "Export everything": "Alles exportieren",
  "One JSON file with every tool and version, saved progress, lessons and their scores, YouTube videos and playlists, routines, practice history and settings.":
    "Eine JSON-Datei mit jedem Tool und jeder Version, gespeichertem Fortschritt, Unterrichtsnotizen mit ihren Noten, YouTube-Videos und Playlists, Routinen, Übeverlauf und Einstellungen.",
  Export: "Exportieren",
  "Exporting…": "Wird exportiert…",
  "Your export is downloading.": "Dein Export wird heruntergeladen.",
  "Your export is in My files, in Backups.":
    "Dein Export ist in Meine Dateien, unter Sicherungen.",
  "Download your files": "Lade deine Dateien herunter",
  "The {count} files Practice Lab keeps in this browser, which the export can't hold ({size}): files tools kept, takes and lesson recordings, as one zip. Import doesn't read the zip back; keep it as a copy.":
    {
      one: "Die Datei, die Practice Lab in diesem Browser aufbewahrt und die der Export nicht enthalten kann ({size}): von Tools gespeicherte Dateien, Takes und Unterrichtsaufnahmen, als eine ZIP-Datei. Der Import liest die ZIP-Datei nicht ein; bewahr sie als Kopie auf.",
      other:
        "Die {count} Dateien, die Practice Lab in diesem Browser aufbewahrt und die der Export nicht enthalten kann ({size}): von Tools gespeicherte Dateien, Takes und Unterrichtsaufnahmen, als eine ZIP-Datei. Der Import liest die ZIP-Datei nicht ein; bewahr sie als Kopie auf.",
    },
  "Download files (.zip)": "Dateien herunterladen (.zip)",
  "Gathering your files…": "Deine Dateien werden gesammelt…",
  "Your files are downloading.": "Deine Dateien werden heruntergeladen.",
  "Your files are in My files, in Backups.":
    "Deine Dateien sind in Meine Dateien, unter Sicherungen.",
  "Import an export": "Export importieren",
  "Adds what's in the file, except its settings. Tools whose id you already use come in as copies; lessons and routines you already have are skipped.":
    "Fügt hinzu, was in der Datei steht, außer den Einstellungen. Tools, deren ID du schon nutzt, kommen als Kopien; Unterrichtsnotizen und Routinen, die du schon hast, werden übersprungen.",
  "Import file": "Datei importieren",
  "Reading the file…": "Datei wird gelesen…",
  "Imported {tools} tools, {lessons} lessons, {routines} routines, {sessions} sessions, {weeks} planned weeks, {videos} YouTube videos and {playlists} playlists ({skipped} already here, skipped).":
    "Importiert: {tools} Tools, {lessons} Unterrichtsnotizen, {routines} Routinen, {sessions} Einheiten, {weeks} geplante Wochen, {videos} YouTube-Videos und {playlists} Playlists ({skipped} schon vorhanden, übersprungen).",
  "Imported {tools} tools, {lessons} lessons, {routines} routines, {sessions} sessions, {weeks} planned weeks, {videos} YouTube videos and {playlists} playlists.":
    "Importiert: {tools} Tools, {lessons} Unterrichtsnotizen, {routines} Routinen, {sessions} Einheiten, {weeks} geplante Wochen, {videos} YouTube-Videos und {playlists} Playlists.",
  "Clear this device": "Dieses Gerät leeren",
  "Removes what this browser kept from before you signed in (after moving it into your account, you won't need it).":
    "Entfernt, was dieser Browser von vor deiner Anmeldung aufbewahrt hat (nachdem du es in dein Konto übernommen hast, brauchst du es nicht mehr).",
  "Clear device data": "Gerätedaten löschen",
  "Clear this device's guest data?": "Gastdaten dieses Geräts löschen?",
  "This removes {tools} tools, {lessons} lessons, {routines} routines, {passages} saved passages, {videos} YouTube videos and {playlists} playlists that this browser kept before you signed in. The practice history, calendar, saved scores, and your tools' setups and progress from then go too. It can't be undone.":
    "Damit werden {tools} Tools, {lessons} Unterrichtsnotizen, {routines} Routinen, {passages} gespeicherte Passagen, {videos} YouTube-Videos und {playlists} Playlists entfernt, die dieser Browser vor deiner Anmeldung aufbewahrt hat. Auch der Übeverlauf, der Kalender, die gespeicherten Noten sowie die Setups und der Fortschritt deiner Tools aus dieser Zeit werden gelöscht. Das lässt sich nicht rückgängig machen.",
  "Clearing…": "Wird gelöscht…",
  "Cleared this device's guest data.":
    "Die Gastdaten dieses Geräts wurden gelöscht.",
  "These can't be undone. Each one asks first and says exactly what goes.":
    "Das lässt sich nicht rückgängig machen. Jede Aktion fragt vorher und sagt genau, was gelöscht wird.",
  "Delete in bulk": "Massenweise löschen",
  "Clear one area and keep the rest.":
    "Leere einen Bereich und behalte den Rest.",
  "all your tools and their saved progress":
    "alle deine Tools und ihren gespeicherten Fortschritt",
  "Delete all tools": "Alle Tools löschen",
  "all your lessons": "alle deine Unterrichtsnotizen",
  "Delete all lessons": "Alle Unterrichtsnotizen löschen",
  "all your routines, practice history and calendar":
    "alle deine Routinen, deinen Übeverlauf und deinen Kalender",
  "Delete all routines": "Alle Routinen löschen",
  "This deletes {what} from this browser. It can't be undone. Export first if you might want it back.":
    "Damit werden {what} aus diesem Browser gelöscht. Das lässt sich nicht rückgängig machen. Exportiere vorher, falls du es noch brauchen könntest.",
  "This deletes {what} from your account on every device. It can't be undone. Export first if you might want it back.":
    "Damit werden {what} aus deinem Konto auf allen Geräten gelöscht. Das lässt sich nicht rückgängig machen. Exportiere vorher, falls du es noch brauchen könntest.",
  "Deleting…": "Wird gelöscht…",
  "Deleted {what}.": "Gelöscht: {what}.",
  "Delete your account": "Konto löschen",
  "Removes the account and everything in it. Tools you published to the Community stay up, without your name.":
    "Entfernt das Konto und alles darin. Tools, die du in der Community veröffentlicht hast, bleiben online, ohne deinen Namen.",
  "Delete account…": "Konto löschen…",
  "Delete your account?": "Konto löschen?",
  "This deletes your account and everything in it:":
    "Damit werden dein Konto und alles darin gelöscht:",
  "{tools} tools with all their versions and saved progress":
    "{tools} Tools mit allen Versionen und gespeichertem Fortschritt",
  "{lessons} lessons, {routines} routines and {sessions} practice sessions":
    "{lessons} Unterrichtsnotizen, {routines} Routinen und {sessions} Übeeinheiten",
  "{videos} saved YouTube videos and {playlists} playlists":
    "{videos} gespeicherte YouTube-Videos und {playlists} Playlists",
  "Your settings, and the ratings and reviews you wrote in the Community":
    "Deine Einstellungen sowie die Bewertungen und Rezensionen, die du in der Community geschrieben hast",
  "Routines you shared with students (their links stop working) and the recaps sent back":
    "Routinen, die du mit Lernenden geteilt hast (ihre Links funktionieren nicht mehr), und die zurückgeschickten Rückblicke",
  "Recaps you sent to a teacher, and live lessons you hosted":
    "Rückblicke, die du an eine Lehrkraft geschickt hast, und Live-Unterricht, den du veranstaltet hast",
  "Your public profile and posts, with the comments on them":
    "Dein öffentliches Profil und deine Beiträge samt den Kommentaren dazu",
  "Tools you published to the Community stay up, shown as by a “Former member”: your name and account are taken off them. To take a tool down, unpublish it before you delete your account.":
    "Tools, die du in der Community veröffentlicht hast, bleiben online und erscheinen als von „Ehemaliges Mitglied“: Dein Name und dein Konto werden entfernt. Um ein Tool offline zu nehmen, nimm die Veröffentlichung zurück, bevor du dein Konto löschst.",
  "Comments you wrote on other people's posts stay, shown as by a “Deleted user”.":
    "Kommentare, die du unter Beiträge anderer geschrieben hast, bleiben als „Gelöschter Nutzer“ stehen.",
  "Google may ask you to sign in again first. Nothing is deleted until you do.":
    "Google bittet dich eventuell zuerst, dich erneut anzumelden. Bis dahin wird nichts gelöscht.",
  "It can't be undone. Your OpenRouter key stays in this browser until you remove it.":
    "Das lässt sich nicht rückgängig machen. Dein OpenRouter-Schlüssel bleibt in diesem Browser, bis du ihn entfernst.",
  "Any unused credits you bought are refunded to the card you paid with.":
    "Ungenutzte gekaufte Credits werden auf die Karte erstattet, mit der du bezahlt hast.",
  "You'll be asked to sign in again first. Nothing is deleted until you do.":
    "Du wirst zuerst gebeten, dich erneut anzumelden. Bis dahin wird nichts gelöscht.",
  "It can't be undone.": "Das lässt sich nicht rückgängig machen.",
  "Delete my account": "Mein Konto löschen",
  DELETE: "LÖSCHEN",
  "Deleting your account…": "Dein Konto wird gelöscht…",
  "Your account was deleted.": "Dein Konto wurde gelöscht.",
  "Your plan, credits, purchases and refunds":
    "Dein Tarif, Credits, Käufe und Erstattungen",
  "Something went wrong: {message}": "Etwas ist schiefgelaufen: {message}",
  "Build {commit}, {date}": "Build {commit}, {date}",
  "Build {commit}": "Build {commit}",

  // app/SettingsPage.tsx
  Someone: "Jemand",

  // app/Sidebar.tsx
  "Close menu": "Menü schließen",
  "Open menu": "Menü öffnen",
  Main: "Hauptmenü",
  "More beta features": "Weitere Beta-Funktionen",
  "Turn on Calendar, Lessons and more":
    "Kalender, Unterricht und mehr einschalten",
  Feedback: "Feedback",
  "Switch between light, dark and your system's setting":
    "Zwischen hell, dunkel und deiner Systemeinstellung wechseln",
  "Theme: Auto": "Design: automatisch",
  "Theme: Dark": "Design: dunkel",
  "Theme: Light": "Design: hell",

  // app/SignInCard.tsx
  "Build your first tool": "Erstelle dein erstes Tool",
  "Free AI needs an account. Sign in to get {count} free AI tool builds. What you've already saved on this device comes with you once you press Move to my account on the home page. Or build without signing in, using your own OpenRouter key.":
    {
      one: "Für die kostenlose KI brauchst du ein Konto. Melde dich an und bekomme {count} kostenlose Tool-Erstellung mit KI. Was du schon auf diesem Gerät gespeichert hast, kommt mit, sobald du auf der Startseite „In mein Konto verschieben“ drückst. Oder erstelle ohne Anmeldung mit deinem eigenen OpenRouter-Schlüssel.",
      other:
        "Für die kostenlose KI brauchst du ein Konto. Melde dich an und bekomme {count} kostenlose Tool-Erstellungen mit KI. Was du schon auf diesem Gerät gespeichert hast, kommt mit, sobald du auf der Startseite „In mein Konto verschieben“ drückst. Oder erstelle ohne Anmeldung mit deinem eigenen OpenRouter-Schlüssel.",
    },
  "Free AI needs an account. Sign in to get free AI tool builds. What you've already saved on this device comes with you once you press Move to my account on the home page. Or build without signing in, using your own OpenRouter key.":
    "Für die kostenlose KI brauchst du ein Konto. Melde dich an und bekomme kostenlose Tool-Erstellungen mit KI. Was du schon auf diesem Gerät gespeichert hast, kommt mit, sobald du auf der Startseite „In mein Konto verschieben“ drückst. Oder erstelle ohne Anmeldung mit deinem eigenen OpenRouter-Schlüssel.",
  "Use my own OpenRouter key": "Meinen eigenen OpenRouter-Schlüssel verwenden",

  // app/SignInChooser.tsx
  "Your tools, lessons and routines follow you to your other devices. Already use Practice Lab on the website? Sign in the same way you did there.":
    "Deine Tools, Unterrichtsnotizen und Routinen begleiten dich auf deine anderen Geräte. Du nutzt Practice Lab schon auf der Website? Melde dich genauso an wie dort.",
  "Sign in with Apple": "Mit Apple anmelden",
  "Not now": "Nicht jetzt",

  // app/SignInNudge.tsx
  "Keep this on all your devices:": "Auf all deinen Geräten behalten:",

  // app/StartPage.tsx
  "Pick tools": "Wähle Tools",
  "Ready to play": "Sofort spielbereit",
  "Make a routine": "Erstelle eine Routine",
  "Minutes for each tool": "Minuten für jedes Tool",
  "Plan your week": "Plane deine Woche",
  "Routines on your days": "Routinen an deinen Tagen",
  Play: "Spielen",
  "Timed and logged": "Mit Timer und Protokoll",
  "Add more": "Füge mehr hinzu",
  "From the community": "Aus der Community",
  "Build your own": "Erstelle dein eigenes",
  "Describe it, AI makes it": "Beschreibe es, die KI baut es",
  "With a timer": "Mit Timer",
  "How it fits together": "Wie alles zusammenpasst",
  "Beta features are on": "Beta-Funktionen sind an",
  "There's more in beta": "In der Beta gibt es mehr",
  "Calendar, lessons and a YouTube library.":
    "Kalender, Unterricht und eine YouTube-Bibliothek.",
  "Calendar, lessons, live lessons and a YouTube library.":
    "Kalender, Unterricht, Live-Unterricht und eine YouTube-Bibliothek.",
  "Change in Settings": "In den Einstellungen ändern",
  "Test beta features": "Beta-Funktionen testen",
  "Where should I start?": "Wo fange ich an?",
  "Sign in to use this: it shares things with other people.":
    "Melde dich an, um das zu nutzen: Hier teilst du Dinge mit anderen.",
  "Needs an account.": "Braucht ein Konto.",
  "Without an account everything is kept in this browser. **Sign in** (in the menu) to keep it in your account, use it on other devices, publish to the community and have live lessons.":
    "Ohne Konto bleibt alles in diesem Browser. **Melde dich an** (im Menü), um alles in deinem Konto zu behalten, es auf anderen Geräten zu nutzen, in der Community zu veröffentlichen und Live-Unterricht zu haben.",
  "[Settings](/settings) apply everywhere: default tempo, sound and clef for tools, the routine timer and the theme.":
    "Die [Einstellungen](/settings) gelten überall: Standardtempo, Klang und Schlüssel für Tools, der Routine-Timer und das Design.",
  "[Settings](/settings) apply everywhere: default tempo, sound and clef for tools, the routine timer, your instrument for AI and the theme.":
    "Die [Einstellungen](/settings) gelten überall: Standardtempo, Klang und Schlüssel für Tools, der Routine-Timer, dein Instrument für die KI und das Design.",
  "AI is off. Everything here works without it; turn it back on in [Settings](/settings#ai) any time.":
    "Die KI ist aus. Hier funktioniert alles ohne sie; schalte sie jederzeit in den [Einstellungen](/settings#ai) wieder ein.",
  "Rather not use AI? Turn on [No AI](/settings#ai) and the site works without any AI features.":
    "Lieber keine KI? Schalte [Keine KI](/settings#ai) ein, dann funktioniert die Website ganz ohne KI-Funktionen.",
  "The **?** in the top-right corner of each page says what it's for and what it works with. You can turn these off in Settings.":
    "Das **?** oben rechts auf jeder Seite erklärt, wofür sie da ist und womit sie zusammenspielt. Du kannst das in den Einstellungen ausschalten.",

  // app/TabBar.tsx
  Tabs: "Tabs",

  // app/ToolMemory.tsx
  "{count} items": { one: "{count} Eintrag", other: "{count} Einträge" },
  "{size} of files on this device": "{size} an Dateien auf diesem Gerät",
  "A community tool": "Ein Community-Tool",
  "Delete what {name} keeps?": "Löschen, was {name} speichert?",
  "{summary}. This can't be undone.":
    "{summary}. Das kann nicht rückgängig gemacht werden.",
  'Couldn\'t delete "{title}".': "„{title}“ konnte nicht gelöscht werden.",
  "Kept by tools": "Von Tools gespeichert",
  "Things tools keep for you between visits, like saved riffs and scores you opened.":
    "Was Tools zwischen deinen Besuchen für dich aufbewahren, etwa gespeicherte Riffs und geöffnete Noten.",
  "They're on this device; sign in to keep the names and notes with your account.":
    "Das liegt auf diesem Gerät; melde dich an, um Namen und Notizen in deinem Konto zu behalten.",
  "Names and notes follow your account; files stay on the device you added them on.":
    "Namen und Notizen folgen deinem Konto; Dateien bleiben auf dem Gerät, auf dem du sie hinzugefügt hast.",
  "Nothing yet.": "Noch nichts.",
  "Delete what {name} keeps": "Löschen, was {name} speichert",

  // app/UndoMessage.tsx
  "Couldn't bring it back.": "Das ließ sich nicht wiederherstellen.",
  Undo: "Rückgängig",

  // app/UpdateBanner.tsx
  "Practice Lab was just updated. Reload to get the new version; anything you were building carries on.":
    "Practice Lab wurde gerade aktualisiert. Lade neu, um die neue Version zu bekommen; was du gerade erstellst, läuft weiter.",
  "A new version of Practice Lab is available.":
    "Eine neue Version von Practice Lab ist verfügbar.",

  // app/action.tsx
  "Couldn't sign out.": "Abmelden fehlgeschlagen.",

  // app/ai-progress.ts
  Low: "Niedrig",
  Medium: "Mittel",
  High: "Hoch",
  "Low effort": "Niedriger Aufwand",
  "Medium effort": "Mittlerer Aufwand",
  "High effort": "Hoher Aufwand",
  "{model} at low effort": "{model} mit niedrigem Aufwand",
  "{model} at medium effort": "{model} mit mittlerem Aufwand",
  "{model} at high effort": "{model} mit hohem Aufwand",
  "Starting…": "Wird gestartet…",
  "{count} seconds": { one: "{count} Sekunde", other: "{count} Sekunden" },
  "{count} minutes": { one: "{count} Minute", other: "{count} Minuten" },
  "{thousands}k characters written": "{thousands} Tsd. Zeichen geschrieben",
  "Thinking before writing": "Denkt vor dem Schreiben nach",
  "Nothing new from the AI for {time}. Long requests can go quiet while the model thinks. You can keep waiting, or cancel and try again.":
    "Seit {time} nichts Neues von der KI. Lange Anfragen können still werden, während das Modell nachdenkt. Du kannst weiter warten oder abbrechen und es erneut versuchen.",
  "Auto couldn't choose this time, so {model} is used.":
    "Auto konnte diesmal nicht wählen, deshalb wird {model} verwendet.",
  "Auto chose {model}: {reason}": "Auto hat {model} gewählt: {reason}",

  // app/ai.tsx
  "Free AI is paused for your account because several of your free requests ended without a result. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep going. If something's wrong, send feedback.":
    "Die kostenlose KI ist für dein Konto pausiert, weil mehrere deiner kostenlosen Anfragen ohne Ergebnis endeten. Kauf Credits unter Einstellungen › Tarif & Abrechnung oder füge deinen eigenen OpenRouter-Schlüssel hinzu, um weiterzumachen. Wenn etwas nicht stimmt, sende Feedback.",
  "Free AI is paused for your account because several of your free requests ended without a result. Add your own OpenRouter key to keep going, or send feedback if something's wrong.":
    "Die kostenlose KI ist für dein Konto pausiert, weil mehrere deiner kostenlosen Anfragen ohne Ergebnis endeten. Füge deinen eigenen OpenRouter-Schlüssel hinzu, um weiterzumachen, oder sende Feedback, wenn etwas nicht stimmt.",
  "Add your OpenRouter key in Options.":
    "Füge deinen OpenRouter-Schlüssel unter „Optionen“ hinzu.",
  "Paid credits can't cover a request right now. Buy credits in Settings › Plan & billing, or add your own OpenRouter key.":
    "Die bezahlten Credits reichen gerade nicht für eine Anfrage. Kauf Credits unter Einstellungen › Tarif & Abrechnung oder füge deinen eigenen OpenRouter-Schlüssel hinzu.",
  "Paid credits can't cover a request right now. Add your own OpenRouter key.":
    "Die bezahlten Credits reichen gerade nicht für eine Anfrage. Füge deinen eigenen OpenRouter-Schlüssel hinzu.",
  "Your free AI allowance couldn't be checked. {reason}":
    "Dein kostenloses KI-Kontingent konnte nicht geprüft werden. {reason}",
  "Other people have used up this month's shared free-AI budget. It comes back on {date}. Your own free allowance does not reset. Until then, use your key or paid credits.":
    "Andere haben das gemeinsame Budget für kostenlose KI in diesem Monat aufgebraucht. Es ist am {date} wieder da. Dein eigenes kostenloses Kontingent wird nicht zurückgesetzt. Nutz bis dahin deinen Schlüssel oder bezahlte Credits.",
  "You've used your {count} free tool builds and their fixes. They're once per account and don't come back. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep building.":
    "Du hast deine {count} kostenlosen Tool-Erstellungen und ihre Korrekturen verbraucht. Es gibt sie einmal pro Konto, sie kommen nicht wieder. Kauf Credits unter Einstellungen › Tarif & Abrechnung oder füge deinen eigenen OpenRouter-Schlüssel hinzu, um weiter zu erstellen.",
  "You've used your {count} free tool builds and their fixes. They're once per account and don't come back. Add your own OpenRouter key to keep building.":
    "Du hast deine {count} kostenlosen Tool-Erstellungen und ihre Korrekturen verbraucht. Es gibt sie einmal pro Konto, sie kommen nicht wieder. Füge deinen eigenen OpenRouter-Schlüssel hinzu, um weiter zu erstellen.",
  "Free AI needs an account. Sign in to get {count} free AI tool builds, or add your own OpenRouter key (no sign-in needed).":
    "Für die kostenlose KI brauchst du ein Konto. Melde dich an und bekomme {count} kostenlose Tool-Erstellungen mit KI, oder füge deinen eigenen OpenRouter-Schlüssel hinzu (ohne Anmeldung).",
  "You've used your {count} free AI requests for lesson notes and the planner. They're once per account and don't come back. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep using them.":
    "Du hast deine {count} kostenlosen KI-Anfragen für Unterrichtsnotizen und die Planung verbraucht. Es gibt sie einmal pro Konto, sie kommen nicht wieder. Kauf Credits unter Einstellungen › Tarif & Abrechnung oder füge deinen eigenen OpenRouter-Schlüssel hinzu, um sie weiter zu nutzen.",
  "You've used your {count} free AI requests for lesson notes and the planner. They're once per account and don't come back. Add your own OpenRouter key to keep using them.":
    "Du hast deine {count} kostenlosen KI-Anfragen für Unterrichtsnotizen und die Planung verbraucht. Es gibt sie einmal pro Konto, sie kommen nicht wieder. Füge deinen eigenen OpenRouter-Schlüssel hinzu, um sie weiter zu nutzen.",
  "Free AI needs an account. Sign in to get {count} free AI requests for lesson notes and the planner, or add your own OpenRouter key (no sign-in needed).":
    "Für die kostenlose KI brauchst du ein Konto. Melde dich an und bekomme {count} kostenlose KI-Anfragen für Unterrichtsnotizen und die Planung, oder füge deinen eigenen OpenRouter-Schlüssel hinzu (ohne Anmeldung).",

  // app/free-ai.tsx
  "the first {count} on {model}": "die ersten {count} mit {model}",
  "then {count} on {model}": "dann {count} mit {model}",
  "{count} free AI tool builds on {model}": {
    one: "{count} kostenlose Tool-Erstellung mit KI auf {model}",
    other: "{count} kostenlose Tool-Erstellungen mit KI auf {model}",
  },
  "{count} free AI tool builds: {models}": {
    one: "{count} kostenlose Tool-Erstellung mit KI: {models}",
    other: "{count} kostenlose Tool-Erstellungen mit KI: {models}",
  },
  "Every account gets {count} free AI tool builds on {model}. Building or changing a tool counts as one.":
    {
      one: "Jedes Konto bekommt {count} kostenlose Tool-Erstellung mit KI auf {model}. Ein Tool zu erstellen oder zu ändern zählt als eine.",
      other:
        "Jedes Konto bekommt {count} kostenlose Tool-Erstellungen mit KI auf {model}. Ein Tool zu erstellen oder zu ändern zählt als eine.",
    },
  "Every account gets {count} free AI tool builds: {models}. Building or changing a tool counts as one.":
    {
      one: "Jedes Konto bekommt {count} kostenlose Tool-Erstellung mit KI: {models}. Ein Tool zu erstellen oder zu ändern zählt als eine.",
      other:
        "Jedes Konto bekommt {count} kostenlose Tool-Erstellungen mit KI: {models}. Ein Tool zu erstellen oder zu ändern zählt als eine.",
    },
  "Free AI needs an account: sign in with Google to use it. Without signing in, you can still build with your own OpenRouter key.":
    "Für die kostenlose KI brauchst du ein Konto: Melde dich mit Google an. Ohne Anmeldung kannst du mit deinem eigenen OpenRouter-Schlüssel erstellen.",
  "Fixing errors in a tool the free AI made for you is free: {count} fixes per build, on the model that built it. Fixing any other tool (a template, or one you've edited) counts as a build.":
    "Fehler in einem Tool zu beheben, das die kostenlose KI für dich gemacht hat, ist kostenlos: {count} Korrekturen pro Erstellung, mit dem Modell, das es gebaut hat. Jedes andere Tool zu korrigieren (eine Vorlage oder eins, das du bearbeitet hast) zählt als Erstellung.",
  "You also get {count} free AI requests for lesson notes and the practice planner, where AI picks the model for each one. They don't cover building: after your free builds, build with paid credits (packs from $5) or your own OpenRouter key.":
    "Außerdem bekommst du {count} kostenlose KI-Anfragen für Unterrichtsnotizen und die Übeplanung, bei denen die KI jeweils das Modell wählt. Fürs Erstellen gelten sie nicht: Nach deinen kostenlosen Erstellungen erstellst du mit bezahlten Credits (Pakete ab 5 $) oder deinem eigenen OpenRouter-Schlüssel.",
  "Requests that fail don't use up anything, but after several, free AI pauses for your account.":
    "Fehlgeschlagene Anfragen verbrauchen nichts, aber nach mehreren pausiert die kostenlose KI für dein Konto.",
  "Your free builds and requests are once per account. They do not come back next month, or ever.":
    "Deine kostenlosen Erstellungen und Anfragen gibt es einmal pro Konto. Sie kommen weder nächsten Monat noch irgendwann wieder.",
  "Free AI chooses the model, whatever you pick. Practice Lab pays for it from a monthly budget shared by everyone. That shared budget can come back next month for people who still have their own allowance. To choose the model yourself, use Options and pick your key or paid credits.":
    "Die kostenlose KI wählt das Modell selbst, egal was du auswählst. Practice Lab bezahlt sie aus einem monatlichen Budget, das sich alle teilen. Dieses gemeinsame Budget kann im nächsten Monat für alle wiederkommen, die noch eigenes Kontingent haben. Um das Modell selbst zu wählen, nutze „Optionen“ und wähle deinen Schlüssel oder bezahlte Credits.",
  "You have {count} free AI tool builds left,": {
    one: "Du hast noch {count} kostenlose Tool-Erstellung mit KI",
    other: "Du hast noch {count} kostenlose Tool-Erstellungen mit KI",
  },
  "and {count} free AI requests for lessons and the planner.": {
    one: "und {count} kostenlose KI-Anfrage für Unterricht und Planung.",
    other: "und {count} kostenlose KI-Anfragen für Unterricht und Planung.",
  },
  "How free AI works": "So funktioniert die kostenlose KI",
  "Building tools": "Tools erstellen",
  "Lesson notes and the planner": "Unterrichtsnotizen und die Planung",
  "Uses your OpenRouter key: you pay OpenRouter for each request, at the model you choose.":
    "Nutzt deinen OpenRouter-Schlüssel: Du bezahlst OpenRouter für jede Anfrage, je nach gewähltem Modell.",
  "Uses this server's OpenRouter key.":
    "Nutzt den OpenRouter-Schlüssel dieses Servers.",
  "Uses your paid credits, at the model and effort in Options. [Plan & billing](/settings#billing) shows what's left.":
    "Nutzt deine bezahlten Credits, mit Modell und Aufwand aus „Optionen“. Unter [Tarif & Abrechnung](/settings#billing) siehst du, was übrig ist.",
  "Your free AI is used up, so this uses your credits. [Plan & billing](/settings#billing) shows what's left.":
    "Deine kostenlose KI ist aufgebraucht, daher werden deine Credits genutzt. Unter [Tarif & Abrechnung](/settings#billing) siehst du, was übrig ist.",
  "Free build: {left} of {limit} left. Fixing a tool the free AI made is free ({fixes} per build).":
    "Kostenlose Erstellung: noch {left} von {limit}. Ein Tool der kostenlosen KI zu korrigieren ist kostenlos ({fixes} pro Erstellung).",
  "Your {limit} free tool builds are used. Fixing errors in them stays free ({left} left); for a new build or a change, buy credits or {addKey}.":
    "Deine {limit} kostenlosen Erstellungen sind verbraucht. Fehler darin zu beheben bleibt kostenlos (noch {left}); für eine neue Erstellung oder Änderung kauf Credits oder {addKey}.",
  "add your own key": "füge deinen eigenen Schlüssel hinzu",
  "Free AI request: {left} of {limit} left for lesson notes and the planner.":
    "Kostenlose KI-Anfrage: noch {left} von {limit} für Unterrichtsnotizen und die Planung.",
  "{what} needs an OpenRouter API key.":
    "{what} braucht einen OpenRouter-API-Schlüssel.",
  "Add a key": "Schlüssel hinzufügen",
  "Uses your paid credits": "Nutzt deine bezahlten Credits",
  "{left} of {limit} free tool builds left":
    "Noch {left} von {limit} kostenlosen Erstellungen",
  "Your {limit} free tool builds are used":
    "Deine {limit} kostenlosen Erstellungen sind verbraucht",
  "[Buy credits](/settings#billing) to keep building":
    "[Kauf Credits](/settings#billing), um weiter zu erstellen",
  "{left} of {limit} free AI requests left":
    "Noch {left} von {limit} kostenlosen KI-Anfragen",
  "Your free AI is used up, so building uses your credits":
    "Deine kostenlose KI ist aufgebraucht, daher nutzt das Erstellen deine Credits",
  "{signIn} to get {count} free AI tool builds, or {addKey}.": {
    one: "{signIn}, um {count} kostenlose Tool-Erstellung mit KI zu bekommen, oder {addKey}.",
    other:
      "{signIn}, um {count} kostenlose Tool-Erstellungen mit KI zu bekommen, oder {addKey}.",
  },
  "{signIn} to get free AI tool builds, or {addKey}.":
    "{signIn}, um kostenlose Tool-Erstellungen mit KI zu bekommen, oder {addKey}.",
  "Building tools needs an OpenRouter key.":
    "Zum Erstellen von Tools brauchst du einen OpenRouter-Schlüssel.",
  "You've used all your free AI. Buy credits in {billing}, or {addKey}.":
    "Du hast deine kostenlose KI aufgebraucht. Kauf Credits unter {billing} oder {addKey}.",
  "You've used all your free AI. {addKey} to keep building.":
    "Du hast deine kostenlose KI aufgebraucht. {addKey}, um weiter zu erstellen.",
  "Add your own key": "Füge deinen eigenen Schlüssel hinzu",

  // app/leave-warning.tsx
  "Leave without saving?": "Ohne Speichern verlassen?",
  "You have changes that aren't saved. If you leave now, you'll lose them.":
    "Du hast ungespeicherte Änderungen. Wenn du jetzt gehst, gehen sie verloren.",
  Leave: "Verlassen",

  // app/load-state.ts
  "You're offline. Connect to the internet, then try again.":
    "Du bist offline. Verbinde dich mit dem Internet und versuch es dann erneut.",
  "Practice Lab couldn't be reached. Check your connection, then try again.":
    "Practice Lab war nicht erreichbar. Prüfe deine Verbindung und versuch es dann erneut.",
  "You don't have access to this. It may be private, or you may need to sign in.":
    "Darauf hast du keinen Zugriff. Es ist vielleicht privat, oder du musst dich anmelden.",
  "Practice Lab is busy right now. Wait a minute, then try again.":
    "Practice Lab ist gerade ausgelastet. Warte eine Minute und versuch es dann erneut.",
  "This device's storage didn't answer. Try again; if it keeps happening, reload the page.":
    "Der Speicher dieses Geräts hat nicht geantwortet. Versuch es erneut; wenn es weiter passiert, lade die Seite neu.",
  "Something went wrong on our side. Try again; if it keeps happening, reload the page.":
    "Bei uns ist etwas schiefgelaufen. Versuch es erneut; wenn es weiter passiert, lade die Seite neu.",

  // app/load.tsx
  "This is taking longer than it should.": "Das dauert länger als es sollte.",
  "Check your connection, then press Try again.":
    "Prüfe deine Verbindung und tippe dann auf Erneut versuchen.",
  "This page didn't load": "Diese Seite wurde nicht geladen",
  "Back to the library": "Zurück zur Bibliothek",
  "Not found": "Seite nicht gefunden",
  "That page doesn't exist.": "Diese Seite gibt es nicht.",

  // app/move-to-account.tsx
  "Moving…": "Wird verschoben…",
  "Moving tool {done} of {total}…": "Tool {done} von {total} wird verschoben…",
  "Couldn't move everything: {error}":
    "Nicht alles konnte verschoben werden: {error}",
  "Move to my account": "In mein Konto verschieben",
  "{count} items are saved only on this device from before you signed in.": {
    one: "{count} Eintrag ist nur auf diesem Gerät gespeichert, von vor deiner Anmeldung.",
    other:
      "{count} Einträge sind nur auf diesem Gerät gespeichert, von vor deiner Anmeldung.",
  },

  // app/nav.ts
  "tab\u0004My files": "Dateien",
  Library: "Bibliothek",
  Community: "Community",
  "Your tools": "Deine Tools",
  Discover: "Entdecken",

  // app/offline.ts
  "Offline. Templates and your saved tools still work.":
    "Offline. Vorlagen und deine gespeicherten Tools funktionieren weiterhin.",
  "{feature} needs a connection. Templates and your saved tools still work offline.":
    "{feature} braucht eine Verbindung. Vorlagen und deine gespeicherten Tools funktionieren auch offline.",
  "This page needs a connection. It opens by itself when you're back online.":
    "Diese Seite braucht eine Verbindung. Sie öffnet sich von selbst, sobald du wieder online bist.",
  "This part needs a connection. Reload when you're back online to open it.":
    "Dieser Teil braucht eine Verbindung. Lade neu, sobald du wieder online bist, um ihn zu öffnen.",
  "Signing in needs a connection. You can keep practising without an account.":
    "Zum Anmelden brauchst du eine Verbindung. Du kannst ohne Konto weiterüben.",

  // app/public-feedback.ts
  "The form service answered {status}.":
    "Der Formulardienst hat mit {status} geantwortet.",
  "The email couldn't be sent.": "Die E-Mail konnte nicht gesendet werden.",
  "The public issue couldn't be filed.":
    "Das öffentliche Issue konnte nicht angelegt werden.",

  // app/sign-in-error.ts
  "Google can't sign you in inside another app. Open this page in Safari or Chrome, then press Sign in there.":
    "Google lässt die Anmeldung in einer anderen App nicht zu. Öffne diese Seite in Safari oder Chrome und melde dich dort an.",
  "Your browser blocked the sign-in window. Allow pop-ups for this site, then press Sign in again.":
    "Dein Browser hat das Anmeldefenster blockiert. Erlaube Pop-ups für diese Website und tippe dann erneut auf „Anmelden“.",
  "Couldn't reach Google to sign in. Check your connection and try again.":
    "Google war für die Anmeldung nicht erreichbar. Prüfe deine Verbindung und versuch es erneut.",
  "Google sign-in isn't enabled for this project yet.":
    "Die Google-Anmeldung ist für dieses Projekt noch nicht aktiviert.",
  "Signing in isn't available in this version of the app yet.":
    "Anmelden ist in dieser Version der App noch nicht möglich.",
  "This address isn't allowed to sign in. Add it under Authentication → Settings → Authorized domains.":
    "Diese Adresse darf sich nicht anmelden. Füge sie unter Authentication → Settings → Authorized domains hinzu.",
  "Sign-in didn't work. Please try again.":
    "Die Anmeldung hat nicht geklappt. Bitte versuch es erneut.",

  // calendar/CalendarPage.tsx
  'Removed "{title}" from {day}.': "„{title}“ wurde von {day} entfernt.",

  // calendar/DayCard.tsx
  "Routine no longer available": "Routine nicht mehr verfügbar",

  // community/CommunityPage.tsx
  "Community tools | Practice Lab": "Community-Tools | Practice Lab",
  "Free practice tools built and shared by other musicians. Filter by instrument and level, play one in your browser, or copy it and change it.":
    "Kostenlose Übe-Tools, die andere Musikerinnen und Musiker gebaut und geteilt haben. Filtere nach Instrument und Niveau, spiel eins im Browser oder kopier es und ändere es.",
  'Take "{title}" out of the community?': "„{title}“ aus der Community nehmen?",
  "Ratings stay attached in case you publish it again.":
    "Bewertungen bleiben erhalten, falls du es wieder veröffentlichst.",
  Unpublish: "Veröffentlichung zurückziehen",
  'Couldn\'t unpublish "{title}".':
    "„{title}“ konnte nicht zurückgezogen werden.",
  "Couldn't add it to your library.":
    "Hinzufügen zu deiner Bibliothek fehlgeschlagen.",
  "Practice tools other musicians built and shared.":
    "Übungs-Tools, die andere Musiker erstellt und geteilt haben.",
  "Open one and practice, or add a copy to your library.":
    "Öffne eins und übe, oder leg eine Kopie in deine Bibliothek.",
  "Accounts aren't set up here, so this catalog lives on this device.":
    "Konten sind hier nicht eingerichtet, daher liegt dieser Katalog auf diesem Gerät.",
  "Publish one of your tools": "Eins deiner Tools veröffentlichen",
  "Search community tools": "Community-Tools durchsuchen",
  "Search: intervals, swing, bass clef…":
    "Suchen: Intervalle, Swing, Bassschlüssel…",
  Category: "Kategorie",
  "All categories": "Alle Kategorien",
  "More filters": "Weitere Filter",
  Instrument: "Instrument",
  "Any instrument": "Jedes Instrument",
  Level: "Stufe",
  "Any level": "Jede Stufe",
  Sort: "Sortieren",
  Newest: "Neueste",
  "Top rated": "Am besten bewertet",
  "The community didn't load.": "Die Community wurde nicht geladen.",
  "No tools here yet. Check back soon.":
    "Hier gibt es noch keine Tools. Schau bald wieder vorbei.",
  "Nobody has published a tool yet. Open one of [your tools](/tools) and choose **Publish to community** to be the first.":
    "Noch hat niemand ein Tool veröffentlicht. Öffne eins [deiner Tools](/tools) und wähl **In der Community veröffentlichen**, um der Erste zu sein.",
  "No tools match.": "Keine passenden Tools.",
  "{count} tools match · {order}": {
    one: "{count} passendes Tool · {order}",
    other: "{count} passende Tools · {order}",
  },
  "top rated first": "beste zuerst",
  "newest first": "neueste zuerst",
  "{count} tools · {order}": {
    one: "{count} Tool · {order}",
    other: "{count} Tools · {order}",
  },
  '"{title}" isn\'t published any more.':
    "„{title}“ ist nicht mehr veröffentlicht.",
  "Show more ({count} more)": "Mehr zeigen ({count} weitere)",
  Yours: "Deins",
  "by {name} · v{version} · {time}": "von {name} · v{version} · {time}",
  you: "dir",
  "Manage {title}": "{title} verwalten",
  "Edit your original": "Dein Original bearbeiten",
  "Unpublishing…": "Wird zurückgezogen…",
  "Add {title} to my library": "{title} zu meiner Bibliothek hinzufügen",
  "Open {title}": "{title} öffnen",
  "Rated {rating} out of {max} by {count} people": {
    one: "Mit {rating} von {max} bewertet, von {count} Person",
    other: "Mit {rating} von {max} bewertet, von {count} Personen",
  },
  "{count} ratings": { one: "{count} Bewertung", other: "{count} Bewertungen" },
  "Couldn't copy the link. Open the tool and copy its address instead.":
    "Der Link konnte nicht kopiert werden. Öffne das Tool und kopier seine Adresse.",
  "Your published tools": "Deine veröffentlichten Tools",
  "Sign in to publish a version of a tool you built.":
    "Melde dich an, um eine Version eines Tools zu veröffentlichen, das du erstellt hast.",
  "Version {version}": "Version {version}",
  Published: "Veröffentlicht",
  "Your library has a newer version, v{version}.":
    "Deine Bibliothek hat eine neuere Version, v{version}.",
  "Publish v{version} from its page":
    "v{version} auf ihrer Seite veröffentlichen",
  "View in community": "In der Community ansehen",
  "Publish a tool": "Ein Tool veröffentlichen",
  "Your tools couldn't be read.": "Deine Tools konnten nicht gelesen werden.",
  "Loading your tools…": "Deine Tools werden geladen…",
  "Build or customize a tool in your [library](/) first, then publish it here.":
    "Erstelle oder passe zuerst ein Tool in deiner [Bibliothek](/) an und veröffentliche es dann hier.",
  "Every tool of yours is published.": "Alle deine Tools sind veröffentlicht.",
  Tool: "Tool",
  "Choose one of your tools…": "Wähl eins deiner Tools…",
  Preview: "Vorschau",
  "· version {version}, as others will see it":
    "· Version {version}, so wie andere sie sehen",

  // community/CommunityToolPage.tsx
  "A copy is yours to change. The published original stays as its creator made it.":
    "Eine Kopie gehört dir und du kannst sie ändern. Das veröffentlichte Original bleibt so, wie es erstellt wurde.",
  "{title} | Practice Lab community": "{title} | Practice Lab Community",
  "Practice Lab community": "Practice Lab Community",
  "It stays in your library. Ratings stay attached in case you publish it again.":
    "Es bleibt in deiner Bibliothek. Bewertungen bleiben erhalten, falls du es wieder veröffentlichst.",
  "Couldn't unpublish it.": "Zurückziehen fehlgeschlagen.",
  "This tool isn't published any more.":
    "Dieses Tool ist nicht mehr veröffentlicht.",
  "Back to the community": "Zurück zur Community",
  "this creator": "diese Person",
  "You blocked this creator": "Du hast diese Person blockiert",
  "You blocked {name}, so their tools, posts and reviews are hidden from you. [Back to the community](/community).":
    "Du hast {name} blockiert, daher sind die Tools, Beiträge und Rezensionen dieser Person für dich ausgeblendet. [Zurück zur Community](/community).",
  "Unblock {name}": "{name} entsperren",
  "Thanks. The report went to the people who run Practice Lab; they'll review the tool.":
    "Danke. Die Meldung ging an das Team von Practice Lab; es prüft das Tool.",
  Customize: "Anpassen",
  "Open in your tools": "In deinen Tools öffnen",
  "Open your copy": "Deine Kopie öffnen",
  "Add another copy": "Noch eine Kopie hinzufügen",
  "Add to your tools": "Zu deinen Tools hinzufügen",
  Report: "Melden",
  "Block {name}": "{name} blockieren",
  "Reports come from an account, so we can follow up and stop misuse. Sign in and the report form opens. To stop seeing this creator's tools now, use Block {name}.":
    "Meldungen kommen von einem Konto, damit wir nachfassen und Missbrauch stoppen können. Melde dich an, dann öffnet sich das Meldeformular. Um die Tools dieser Person ab sofort nicht mehr zu sehen, nutz „{name} blockieren“.",
  "by {name} · version {version} · updated {date}":
    "von {name} · Version {version} · aktualisiert am {date}",
  "Rated 13+": "Ab 13 Jahren",
  "You published this. Edit your original, then choose which version is public from its page.":
    "Du hast das veröffentlicht. Bearbeite dein Original und wähl dann auf seiner Seite, welche Version öffentlich ist.",
  "You published this, but its original isn't in your library any more (it was deleted). Unpublish takes it out of the community.":
    "Du hast das veröffentlicht, aber das Original ist nicht mehr in deiner Bibliothek (es wurde gelöscht). „Veröffentlichung zurückziehen“ nimmt es aus der Community.",
  "This tool didn't load.": "Dieses Tool wurde nicht geladen.",
  "Loading the tool…": "Tool wird geladen…",

  // community/PublishPanel.tsx
  "Your account can't publish to the community.":
    "Dein Konto kann nicht in der Community veröffentlichen.",
  "{signIn} to share this tool with the community.":
    "{signIn}, um dieses Tool mit der Community zu teilen.",
  "Couldn't check whether this tool is published.":
    "Es konnte nicht geprüft werden, ob dieses Tool veröffentlicht ist.",
  "The admins have warned your account about something you published.":
    "Die Admins haben dein Konto wegen etwas verwarnt, das du veröffentlicht hast.",
  "This tool can't be published: {reason} Change it and try again, or use the feedback page if you think this is wrong.":
    "Dieses Tool kann nicht veröffentlicht werden: {reason} Ändere es und versuch es erneut, oder nutz die Feedback-Seite, wenn du das für falsch hältst.",
  "the automatic check found a problem.":
    "die automatische Prüfung hat ein Problem gefunden.",
  "Couldn't publish it.": "Veröffentlichen fehlgeschlagen.",
  "Take this tool out of the community?":
    "Dieses Tool aus der Community nehmen?",
  "Note from the admins: {warning}": "Hinweis der Admins: {warning}",
  "{published} (version {version}) as {name}":
    "{published} (Version {version}) als {name}",
  "Publish version {version} instead":
    "Stattdessen Version {version} veröffentlichen",
  "Anyone will be able to open, use and copy version {version} of {title}: its title, description and code. Your saved progress and other versions stay private.":
    "Jeder kann Version {version} von {title} öffnen, nutzen und kopieren: Titel, Beschreibung und Code. Dein gespeicherter Fortschritt und andere Versionen bleiben privat.",
  "Show my name as": "Meinen Namen anzeigen als",
  "For (optional)": "Für (optional)",
  "Level (optional)": "Stufe (optional)",
  Publish: "Veröffentlichen",
  "Publish to community": "In der Community veröffentlichen",
  "Not published. Share it in the Community so other musicians can use it.":
    "Nicht veröffentlicht. Teile es in der Community, damit andere Musiker es nutzen können.",

  // community/Ratings.tsx
  "Your rating out of {max}": "Deine Bewertung von {max}",
  "{rating} out of {max}": "{rating} von {max}",
  "Couldn't save your review.": "Speichern deiner Bewertung fehlgeschlagen.",
  "Couldn't delete your review.": "Löschen deiner Bewertung fehlgeschlagen.",
  "Your review was deleted.": "Deine Bewertung wurde gelöscht.",
  "Ratings and reviews": "Bewertungen und Rezensionen",
  "No ratings yet": "Noch keine Bewertungen",
  "The ratings couldn't be loaded.":
    "Die Bewertungen konnten nicht geladen werden.",
  "You wrote this post, so you can't rate it.":
    "Du hast diesen Beitrag geschrieben, daher kannst du ihn nicht bewerten.",
  "You published this tool, so you can't rate it.":
    "Du hast dieses Tool veröffentlicht, daher kannst du es nicht bewerten.",
  "Your rating": "Deine Bewertung",
  "Rate this post from 1 to {max}": "Bewerte diesen Beitrag von 1 bis {max}",
  "Rate this tool from 1 to {max}": "Bewerte dieses Tool von 1 bis {max}",
  "Short review": "Kurze Rezension",
  "What did it help you practice? (optional)":
    "Was hat es dir beim Üben gebracht? (optional)",
  "Sign in to post": "Zum Posten anmelden",
  "Update review": "Rezension aktualisieren",
  "Post review": "Rezension posten",
  "Ratings are posted under your first name.":
    "Bewertungen erscheinen unter deinem Vornamen.",
  "Delete my review": "Meine Rezension löschen",
  "Thanks! Your review is posted as {name}.":
    "Danke! Deine Rezension erscheint als {name}.",
  Block: "Blockieren",

  // community/ReportForm.tsx
  "Doesn't work or is broken": "Funktioniert nicht oder ist kaputt",
  "Harmful, offensive or inappropriate":
    "Schädlich, beleidigend oder unangemessen",
  "Spam or misleading": "Spam oder irreführend",
  "Copies someone else's work": "Kopiert die Arbeit von jemand anderem",
  "Something else": "Etwas anderes",
  "Couldn't send the report: {message}":
    "Meldung konnte nicht gesendet werden: {message}",
  "Report this tool": "Dieses Tool melden",
  "What's wrong?": "Was stimmt nicht?",
  "Details (optional)": "Details (optional)",
  "Reports go privately to the people who run Practice Lab, not to the publisher. If the tool breaks the rules it is taken down; the publisher isn't told who reported it.":
    "Meldungen gehen vertraulich an das Team von Practice Lab, nicht an die Person, die es veröffentlicht hat. Verstößt das Tool gegen die Regeln, wird es entfernt; wer es veröffentlicht hat, erfährt nicht, wer es gemeldet hat.",

  // community/blocking.tsx
  "Blocked {who}. You won't see their tools, posts, ratings, reviews or comments; they aren't told. Unblock them any time in Settings.":
    "{who} ist blockiert. Du siehst die Tools, Beiträge, Bewertungen, Rezensionen und Kommentare dieser Person nicht mehr; sie erfährt es nicht. Entsperren kannst du jederzeit in den Einstellungen.",
  "this person": "diese Person",

  // files/ChooseFolder.tsx
  "Choose {folder} again": "{folder} erneut wählen",
  "Use a folder on this device": "Einen Ordner auf diesem Gerät verwenden",

  // files/ConnectDrive.tsx
  "Your browser blocked the new tab, and this page stays as it is. Allow pop-ups for Practice Lab and try again, or connect {cloud} in My files.":
    "Dein Browser hat den neuen Tab blockiert, und diese Seite bleibt, wie sie ist. Erlaube Pop-ups für Practice Lab und versuch es noch einmal, oder verbinde {cloud} in „Meine Dateien“.",
  "{cloud} couldn't be opened. Try again.":
    "{cloud} ließ sich nicht öffnen. Versuch es noch einmal.",
  "Connect again": "Erneut verbinden",
  "Connect {cloud}": "{cloud} verbinden",

  // files/ConnectPage.tsx
  "My files | Practice Lab": "Meine Dateien | Practice Lab",
  "Open the app": "App öffnen",
  "Going back to the Practice Lab app…": "Zurück zur Practice-Lab-App …",
  "You're signed out here. Sign in to Practice Lab, then connect {cloud} in My files.":
    "Du bist hier abgemeldet. Melde dich bei Practice Lab an und verbinde dann {cloud} in Meine Dateien.",
  "You can close this tab and go on in the other one.":
    "Du kannst diesen Tab schließen und im anderen weitermachen.",
  "Connecting {cloud}…": "{cloud} wird verbunden …",

  // files/DriveBar.tsx
  "Uploading {count} files": {
    one: "{count} Datei wird hochgeladen",
    other: "{count} Dateien werden hochgeladen",
  },
  "Syncing…": "Wird synchronisiert …",
  "Offline: {count} files wait to go up": {
    one: "Offline: {count} Datei wartet aufs Hochladen",
    other: "Offline: {count} Dateien warten aufs Hochladen",
  },
  Offline: "Offline",
  "Not connected any more": "Nicht mehr verbunden",
  "Couldn't sync. It tries again by itself.":
    "Synchronisieren hat nicht geklappt. Es wird von selbst noch einmal versucht.",
  "Not started": "Nicht gestartet",
  "{count} files wait to go up": {
    one: "{count} Datei wartet aufs Hochladen",
    other: "{count} Dateien warten aufs Hochladen",
  },
  "Up to date": "Auf dem neuesten Stand",
  "These files are only in this browser. Download the ones you want to keep: clearing browsing data deletes them. New saves go to your Downloads folder.":
    "Diese Dateien sind nur in diesem Browser. Lade herunter, was du behalten willst: Beim Löschen der Browserdaten verschwinden sie. Neues landet in deinem Downloads-Ordner.",
  "Connect your own cloud storage to have these files on every device you sign in on.":
    "Verbinde deinen eigenen Cloud-Speicher, um diese Dateien auf jedem Gerät zu haben, auf dem du dich anmeldest.",
  "That didn't work. Try again.":
    "Das hat nicht geklappt. Versuch es noch einmal.",
  "{cloud} is disconnected. Your files stay there, and the ones on this device stay here.":
    "{cloud} ist getrennt. Deine Dateien bleiben dort, und die auf diesem Gerät bleiben hier.",
  "{cloud} is disconnected, and your files stay in both places. {cloud} may still list Practice Lab among your connected apps. You can remove it there.":
    "{cloud} ist getrennt, und deine Dateien bleiben an beiden Orten. {cloud} zeigt Practice Lab vielleicht noch bei deinen verbundenen Apps an. Dort kannst du es entfernen.",
  Disconnect: "Trennen",
  "Not everything is in {cloud} yet. Keep this page open until it is.":
    "Noch ist nicht alles in {cloud}. Lass diese Seite offen, bis es so weit ist.",
  "{cloud} is full. New files stay on this device until there is room.":
    "{cloud} ist voll. Neue Dateien bleiben auf diesem Gerät, bis wieder Platz ist.",
  "Keep Practice Lab open while this uploads.":
    "Lass Practice Lab geöffnet, während das hochgeladen wird.",
  "Send now": "Jetzt senden",
  "{count} big files wait for Wi-Fi.": {
    one: "{count} große Datei wartet auf WLAN.",
    other: "{count} große Dateien warten auf WLAN.",
  },
  "Upload again": "Erneut hochladen",
  "{count} files went from {cloud} and were kept here.": {
    one: "{count} Datei ist aus {cloud} verschwunden und wurde hier behalten.",
    other:
      "{count} Dateien sind aus {cloud} verschwunden und wurden hier behalten.",
  },
  "Add them here": "Hier hinzufügen",
  "{count} files in this browser are from another account you connected before. They stay apart. If you add them here, they go to {cloud} too, whenever that is connected.":
    {
      one: "{count} Datei in diesem Browser stammt von einem anderen Konto, das du früher verbunden hast. Sie bleibt getrennt. Wenn du sie hier hinzufügst, kommt sie auch in {cloud}, sobald die Verbindung steht.",
      other:
        "{count} Dateien in diesem Browser stammen von einem anderen Konto, das du früher verbunden hast. Sie bleiben getrennt. Wenn du sie hier hinzufügst, kommen sie auch in {cloud}, sobald die Verbindung steht.",
    },
  "Sync them too": "Auch synchronisieren",
  "Sync this folder too": "Diesen Ordner auch synchronisieren",
  "My files here was synced with another account before.":
    "Meine Dateien wurde hier schon einmal mit einem anderen Konto synchronisiert.",
  "This folder was synced with another account before.":
    "Dieser Ordner wurde schon einmal mit einem anderen Konto synchronisiert.",
  "{count} files on this device go to {cloud}.": {
    one: "{count} Datei auf diesem Gerät kommt in {cloud}.",
    other: "{count} Dateien auf diesem Gerät kommen in {cloud}.",
  },
  "{count} files in this folder go to {cloud}.": {
    one: "{count} Datei in diesem Ordner kommt in {cloud}.",
    other: "{count} Dateien in diesem Ordner kommen in {cloud}.",
  },

  // files/FileList.tsx
  "{count} bytes": { one: "{count} Byte", other: "{count} Byte" },
  "{count} KB": "{count} KB",
  "{count} MB": "{count} MB",
  "Uploading, {count}%": "Wird hochgeladen, {count} %",
  "in {cloud}": "in {cloud}",
  "“{name}” couldn't be opened. It may have been moved.":
    "„{name}“ konnte nicht geöffnet werden. Vielleicht wurde die Datei verschoben.",
  "Opening…": "Wird geöffnet…",
  "That isn't a valid tool file. {error}":
    "Das ist keine gültige Tool-Datei. {error}",
  "This file is too big to open in a tool (over {count} MB).":
    "Diese Datei ist zu groß, um sie in einem Tool zu öffnen (über {count} MB).",
  "Delete {name}?": "{name} löschen?",
  "It goes from My files on all your devices. It isn't in {cloud} as it is here, so this can't be undone.":
    "Sie verschwindet auf allen deinen Geräten aus Meine Dateien. So, wie sie hier ist, ist sie nicht in {cloud}: Das lässt sich nicht rückgängig machen.",
  "It goes from My files on all your devices and from {cloud}, where you can still get it back for 30 days.":
    "Sie verschwindet auf allen deinen Geräten aus Meine Dateien und aus {cloud}. Dort kannst du sie noch 30 Tage lang zurückholen.",
  "It goes from My files and from the Files app. This can't be undone.":
    "Sie verschwindet aus Meine Dateien und aus der Dateien-App. Das lässt sich nicht rückgängig machen.",
  "It goes from this browser. This can't be undone.":
    "Sie verschwindet aus diesem Browser. Das lässt sich nicht rückgängig machen.",
  "It goes from the folder on this computer. This can't be undone.":
    "Sie verschwindet aus dem Ordner auf diesem Computer. Das lässt sich nicht rückgängig machen.",
  "Open in Library": "In der Bibliothek öffnen",
  "Open in {tool}": "In {tool} öffnen",
  "Open in a new tab": "In neuem Tab öffnen",
  "Download a copy": "Kopie herunterladen",
  Rename: "Umbenennen",
  Move: "Verschieben",
  "New name": "Neuer Name",
  "Move {name}": "{name} verschieben",

  // files/MyFilesPage.tsx
  "Everything you save from Practice Lab, sorted into folders.":
    "Alles, was du in Practice Lab speicherst, in Ordnern sortiert.",
  "This browser isn't letting Practice Lab keep files, so cloud storage such as Google Drive doesn't work here. That is usual in a private window: open Practice Lab in an ordinary one.":
    "Dieser Browser lässt Practice Lab keine Dateien aufbewahren, deshalb funktioniert Cloud-Speicher wie Google Drive hier nicht. In einem privaten Fenster ist das üblich: Öffne Practice Lab in einem normalen.",
  "your cloud storage": "deinen Cloud-Speicher",
  "Opening your files…": "Deine Dateien werden geöffnet …",
  "Everything you save from Practice Lab, sorted into folders. They're also in the Files app, under Practice Lab.":
    "Alles, was du in Practice Lab speicherst, in Ordnern sortiert. Sie sind auch in der Dateien-App unter Practice Lab.",
  "The folders Practice Lab makes": "Die Ordner, die Practice Lab anlegt",
  "Keep everything you save in Google Drive or Dropbox":
    "Bewahre alles, was du speicherst, in Google Drive oder Dropbox auf",
  "Keep everything you save in {cloud}":
    "Bewahre alles, was du speicherst, in {cloud} auf",
  "Connect it once. Every take, tool file, MIDI file and backup you save is then sorted into folders here and in a Practice Lab folder there, on every device you sign in on.":
    "Verbinde es einmal. Jeder Take, jede Tool-Datei, MIDI-Datei und Sicherung, die du speicherst, wird dann hier und dort in einem Ordner „Practice Lab“ sortiert abgelegt, auf jedem Gerät, auf dem du dich anmeldest.",
  "You're asked to allow it once. Practice Lab can't see anything else you keep there.":
    "Du wirst einmal um Erlaubnis gefragt. Practice Lab sieht sonst nichts von dem, was du dort aufbewahrst.",
  "You saved to {folder} before": "Du hast bisher in {folder} gespeichert",
  "This browser has forgotten the folder, for example after clearing browsing data or on another computer. Browsers don't let a website keep a folder for you, so choose it again: pick {folder} in the window that opens, and Practice Lab carries on saving into the same Practice Lab folder.":
    "Dieser Browser hat den Ordner vergessen, zum Beispiel nach dem Löschen der Browserdaten oder auf einem anderen Computer. Browser lassen eine Website keinen Ordner für dich behalten, also wähle ihn erneut: Wähle {folder} im Fenster, das sich öffnet, und Practice Lab speichert weiter in denselben Practice-Lab-Ordner.",
  "Until you choose it, saves go to your Downloads folder.":
    "Bis du ihn wählst, landet alles Gespeicherte in deinem Downloads-Ordner.",
  "Use a different folder": "Anderen Ordner verwenden",
  "Keep everything you save in a folder on this computer":
    "Bewahre alles, was du speicherst, in einem Ordner auf diesem Computer auf",
  "Pick a folder once: Documents works well. Practice Lab makes a Practice Lab folder inside it and sorts every take, tool file, MIDI file and backup you save into folders you can open any time in Finder or File Explorer.":
    "Wähle einmal einen Ordner – Dokumente passt gut. Practice Lab legt darin einen Ordner „Practice Lab“ an und sortiert jeden Take, jede Tool-Datei, MIDI-Datei und Sicherung, die du speicherst, in Ordner, die du jederzeit im Finder oder Explorer öffnen kannst.",
  "Until you pick one, saves go to your Downloads folder as before.":
    "Bis du einen wählst, landet alles wie bisher in deinem Downloads-Ordner.",
  "Choose a folder": "Ordner wählen",
  "Allow access to {folder}": "Zugriff auf {folder} erlauben",
  "Your browser asks again after it restarts before Practice Lab can save to {folder}. Until then, saves go to your Downloads folder.":
    "Nach einem Neustart fragt dein Browser erneut, bevor Practice Lab in {folder} speichern darf. Bis dahin landet alles in deinem Downloads-Ordner.",
  "Allow access": "Zugriff erlauben",
  "Choose another folder": "Anderen Ordner wählen",
  "The browser didn't allow it. Try again, or choose another folder.":
    "Der Browser hat es nicht erlaubt. Versuch es noch einmal oder wähle einen anderen Ordner.",
  "This browser saves each file to Downloads":
    "Dieser Browser speichert jede Datei unter Downloads",
  "Sign in to connect {cloud}": "Anmelden und {cloud} verbinden",
  "Until then, each file you save is a download.":
    "Bis dahin wird jede Datei, die du speicherst, heruntergeladen.",
  "To connect {cloud}, update your browser. It takes Safari 26 (on an iPhone or iPad, iOS 26), Chrome or Edge 109, Firefox 111, or a later version.":
    "Um {cloud} zu verbinden, aktualisiere deinen Browser. Du brauchst Safari 26 (auf einem iPhone oder iPad iOS 26), Chrome oder Edge 109, Firefox 111 oder eine neuere Version.",
  "To keep everything you save organized in a folder you choose, open Practice Lab in Chrome or Edge on a computer. Everything else works the same here.":
    "Damit alles, was du speicherst, sortiert in einem Ordner deiner Wahl landet, öffne Practice Lab in Chrome oder Edge auf einem Computer. Alles andere funktioniert hier genauso.",
  "My files is coming to this app": "Meine Dateien kommt bald in diese App",
  "For now, files you save open in the share sheet, as before.":
    "Vorerst öffnen sich gespeicherte Dateien wie bisher im Teilen-Menü.",
  "Folder:": "Ordner:",
  "Change folder": "Ordner ändern",
  "The files stay in {folder} on this computer. New saves go to My files in this browser and to {cloud}.":
    "Die Dateien bleiben in {folder} auf diesem Computer. Neues landet in Meine Dateien in diesem Browser und in {cloud}.",
  "The files stay in {folder} on this computer. New saves go to your Downloads folder until you choose a folder again.":
    "Die Dateien bleiben in {folder} auf diesem Computer. Neues landet in deinem Downloads-Ordner, bis du wieder einen Ordner wählst.",
  "Stop using": "Nicht mehr verwenden",
  "Practice Lab can't open {folder} any more. It may have been moved or deleted.":
    "Practice Lab kann {folder} nicht mehr öffnen. Vielleicht wurde der Ordner verschoben oder gelöscht.",
  "Your files couldn't be listed.":
    "Deine Dateien konnten nicht aufgelistet werden.",
  "That folder couldn't be made. Try again.":
    "Der Ordner konnte nicht angelegt werden. Versuch es noch einmal.",
  "Adding…": "Wird hinzugefügt…",
  "Add files": "Dateien hinzufügen",
  "New folder": "Neuer Ordner",
  "Folder name": "Ordnername",
  "Folder name, inside {folder}": "Ordnername, in {folder}",
  "Make folder": "Ordner anlegen",
  "or drop files here: each goes in the folder for its kind.":
    "oder Dateien hier ablegen: Jede kommt in den Ordner für ihre Art.",
  "or drop files here, into {folder}.":
    "oder Dateien hier ablegen, in {folder}.",
  "Search your files": "Deine Dateien durchsuchen",
  Name: "Name",
  "{count} files found": {
    one: "{count} Datei gefunden",
    other: "{count} Dateien gefunden",
  },
  "No file matches that.": "Keine Datei passt dazu.",
  "Nothing saved yet": "Noch nichts gespeichert",
  "When you save a take, a tool file, a MIDI file or a backup, it comes here, sorted into folders.":
    "Wenn du einen Take, eine Tool-Datei, eine MIDI-Datei oder eine Sicherung speicherst, landet sie hier, in Ordnern sortiert.",
  "When you save a take, a tool file, a MIDI file or a backup, it goes into this folder, sorted into folders.":
    "Wenn du einen Take, eine Tool-Datei, eine MIDI-Datei oder eine Sicherung speicherst, landet sie in diesem Ordner, in Unterordnern sortiert.",
  Folders: "Ordner",
  Empty: "Leer",
  "{count} files": { one: "{count} Datei", other: "{count} Dateien" },
  Recent: "Zuletzt",
  Files: "Dateien",
  "This folder is empty.": "Dieser Ordner ist leer.",
  Folder: "Ordner",
  "Added {name} to {folder}.": "{name} wurde zu {folder} hinzugefügt.",
  "Added {count} files.": {
    one: "{count} Datei hinzugefügt.",
    other: "{count} Dateien hinzugefügt.",
  },
  "{names} couldn't be added.": "{names} konnte nicht hinzugefügt werden.",

  // files/MyFilesRow.tsx
  "Takes, tool files and backups you save":
    "Takes, Tool-Dateien und Sicherungen, die du speicherst",

  // files/SavedToast.tsx
  "Saved to My files": "In Meine Dateien gespeichert",
  "Saved to {folder}": "In {folder} gespeichert",
  Show: "Zeigen",
  "{name} couldn't be saved in My files":
    "{name} konnte nicht in Meine Dateien gespeichert werden",
  "The share sheet opened instead.":
    "Stattdessen hat sich das Teilen-Menü geöffnet.",
  "It was downloaded instead.": "Sie wurde stattdessen heruntergeladen.",
  "Keep what you save in your Google Drive?":
    "Was du speicherst, in deinem Google Drive aufbewahren?",
  "Your files are then on every device you sign in on. Google asks you once; Practice Lab sees only the files it saves there.":
    "Deine Dateien sind dann auf jedem Gerät, auf dem du dich anmeldest. Google fragt dich einmal; Practice Lab sieht nur die Dateien, die es dort speichert.",
  "Downloaded {name}": "{name} heruntergeladen",
  "It's in your Downloads folder. Connect your own cloud storage, and it goes there too, with what you save from now on.":
    "Sie liegt in deinem Downloads-Ordner. Verbinde deinen eigenen Cloud-Speicher, dann kommt sie auch dorthin, mit allem, was du ab jetzt speicherst.",
  "{count} files were removed from this browser.": {
    one: "{count} Datei wurde aus diesem Browser entfernt.",
    other: "{count} Dateien wurden aus diesem Browser entfernt.",
  },
  "Nothing was removed.": "Es wurde nichts entfernt.",
  "The files couldn't all be removed.":
    "Nicht alle Dateien konnten entfernt werden.",
  "Remove from this browser": "Aus diesem Browser entfernen",
  Keep: "Behalten",
  "Keep everything you save in one organized folder on this computer.":
    "Bewahre alles, was du speicherst, sortiert in einem Ordner auf diesem Computer auf.",

  // files/account-files.ts
  "Your account wasn't deleted: we couldn't check for files that are only in this browser. Reload the page and try again.":
    "Dein Konto wurde nicht gelöscht: Wir konnten nicht prüfen, ob es Dateien gibt, die nur in diesem Browser sind. Lade die Seite neu und versuch es noch einmal.",
  "{count} files are only in this browser, not in your cloud storage. Download or delete them in My files first, then delete your account.":
    {
      one: "{count} Datei ist nur in diesem Browser, nicht in deinem Cloud-Speicher. Lade sie zuerst in Meine Dateien herunter oder lösche sie dort, dann lösche dein Konto.",
      other:
        "{count} Dateien sind nur in diesem Browser, nicht in deinem Cloud-Speicher. Lade sie zuerst in Meine Dateien herunter oder lösche sie dort, dann lösche dein Konto.",
    },

  // files/cloud-name.ts
  "Google Drive": "Google Drive",

  // files/directory-store.ts
  "That folder isn't there any more.": "Diesen Ordner gibt es nicht mehr.",

  // files/layout.ts
  Recordings: "Aufnahmen",
  "Sheet music & MIDI": "Noten & MIDI",
  "Notes & data": "Notizen & Daten",
  Tools: "Tools",
  Backups: "Sicherungen",
  Other: "Sonstiges",
  "Your audio": "Deine Audiodateien",

  // files/native-store.ts
  "That file is too big to save from the app (over 512 MB).":
    "Diese Datei ist zu groß, um sie aus der App zu speichern (über 512 MB).",
  "That file couldn't be read.": "Diese Datei ließ sich nicht lesen.",

  // files/pick.tsx
  "audio files": "Audiodateien",
  "video files": "Videodateien",
  "image files": "Bilddateien",
  "text files": "Textdateien",
  "Open a file": "Datei öffnen",
  "Opens {types}": "Öffnet {types}",
  "From this device…": "Von diesem Gerät…",
  "From My files": "Aus Meine Dateien",
  "Your browser wants your OK again before Practice Lab opens {folder}.":
    "Dein Browser fragt noch einmal nach deinem OK, bevor Practice Lab {folder} öffnet.",
  "The browser didn't allow it. Try again.":
    "Der Browser hat es nicht erlaubt. Versuch es noch einmal.",
  "My files isn't set up in this browser.":
    "Meine Dateien ist in diesem Browser nicht eingerichtet.",
  "Your files couldn't be listed. Try again.":
    "Deine Dateien ließen sich nicht anzeigen. Versuch es noch einmal.",
  "No files this can open yet":
    "Noch keine Dateien, die sich hier öffnen lassen",
  "Nothing in My files is a kind this opens ({types}). Add one on the My files page, or open one from this device.":
    "Nichts in Meine Dateien hat eine Art, die sich hier öffnen lässt ({types}). Füge eine auf der Seite Meine Dateien hinzu oder öffne eine von diesem Gerät.",
  "Nothing in My files is a kind this opens. Add one on the My files page, or open one from this device.":
    "Nichts in Meine Dateien hat eine Art, die sich hier öffnen lässt. Füge eine auf der Seite Meine Dateien hinzu oder öffne eine von diesem Gerät.",
  "My files is empty. Add files on the My files page.":
    "Meine Dateien ist leer. Füge Dateien auf der Seite Meine Dateien hinzu.",
  "Files you can open": "Dateien, die du öffnen kannst",

  // files/store.ts
  "“{name}” can't be used as a name.":
    "„{name}“ kann nicht als Name verwendet werden.",

  // files/sync/drive-files.ts
  "{cloud} is connected. What you save now goes there too, on every device you sign in on.":
    "{cloud} ist verbunden. Was du jetzt speicherst, landet auch dort, auf jedem Gerät, auf dem du dich anmeldest.",
  "{cloud} wasn't connected. Nothing changed.":
    "{cloud} wurde nicht verbunden. Es hat sich nichts geändert.",
  "{cloud} didn't get your OK for Practice Lab's files, so nothing was connected. Try again, and press Allow or Continue there.":
    "{cloud} hat deine Erlaubnis für die Dateien von Practice Lab nicht bekommen, deshalb wurde nichts verbunden. Versuch es noch einmal und tippe dort auf Zulassen oder Weiter.",
  "That took too long, or it was started with another account. Try again.":
    "Das hat zu lange gedauert oder wurde mit einem anderen Konto begonnen. Versuch es noch einmal.",
  "{cloud} couldn't be connected. Try again.":
    "{cloud} ließ sich nicht verbinden. Versuch es noch einmal.",
  "{count} files stay in this browser": {
    one: "{count} Datei bleibt in diesem Browser",
    other: "{count} Dateien bleiben in diesem Browser",
  },
  "They aren't in {cloud} yet. Sign in here again to add them. Removing them can't be undone.":
    {
      one: "Sie ist noch nicht in {cloud}. Melde dich hier wieder an, um sie hinzuzufügen. Das Entfernen lässt sich nicht rückgängig machen.",
      other:
        "Sie sind noch nicht in {cloud}. Melde dich hier wieder an, um sie hinzuzufügen. Das Entfernen lässt sich nicht rückgängig machen.",
    },
  "{cloud} couldn't be reached, so some may not be there yet. Sign in here again to bring them up to date. Removing them can't be undone.":
    {
      one: "{cloud} war nicht erreichbar, daher ist sie vielleicht noch nicht dort. Melde dich hier wieder an, um sie abzugleichen. Das Entfernen lässt sich nicht rückgängig machen.",
      other:
        "{cloud} war nicht erreichbar, daher sind manche vielleicht noch nicht dort. Melde dich hier wieder an, um sie abzugleichen. Das Entfernen lässt sich nicht rückgängig machen.",
    },
  "They're from another account you connected before, so these may be the only copies. They're in My files when you sign in here again. Removing them can't be undone.":
    {
      one: "Sie stammt von einem anderen Konto, das du früher verbunden hast, daher ist das vielleicht die einzige Kopie. Du findest sie unter Meine Dateien, wenn du dich hier wieder anmeldest. Das Entfernen lässt sich nicht rückgängig machen.",
      other:
        "Sie stammen von einem anderen Konto, das du früher verbunden hast, daher sind das vielleicht die einzigen Kopien. Du findest sie unter Meine Dateien, wenn du dich hier wieder anmeldest. Das Entfernen lässt sich nicht rückgängig machen.",
    },
  "{cloud} isn't connected, so these may be the only copies. They're in My files when you sign in here again. Removing them can't be undone.":
    {
      one: "{cloud} ist nicht verbunden, daher ist das vielleicht die einzige Kopie. Du findest sie unter Meine Dateien, wenn du dich hier wieder anmeldest. Das Entfernen lässt sich nicht rückgängig machen.",
      other:
        "{cloud} ist nicht verbunden, daher sind das vielleicht die einzigen Kopien. Du findest sie unter Meine Dateien, wenn du dich hier wieder anmeldest. Das Entfernen lässt sich nicht rückgängig machen.",
    },
  "{cloud} is connected. Open My files to choose whether the files you already have go there too.":
    "{cloud} ist verbunden. Öffne Meine Dateien und entscheide, ob die Dateien, die du schon hast, auch dorthin kommen.",
  "{name} was changed in two places. Both are in My files; the one from here is now {kept}.":
    "{name} wurde an zwei Stellen geändert. Beide sind in Meine Dateien; die von hier heißt jetzt {kept}.",
  "{count} files went from {cloud} at once. The copies here were kept.": {
    one: "{count} Datei ist auf einmal aus {cloud} verschwunden. Die Kopie hier wurde behalten.",
    other:
      "{count} Dateien sind auf einmal aus {cloud} verschwunden. Die Kopien hier wurden behalten.",
  },

  // files/usePick.ts
  "That folder couldn't be used. Try another one.":
    "Dieser Ordner ließ sich nicht verwenden. Versuch einen anderen.",

  // guides/GuidesPage.tsx
  "By {site}. Updated {date}.": "Von {site}. Aktualisiert am {date}.",

  // guides/messages.ts
  "Learn how to build a custom practice tool, turn lesson notes into timed drills, and schedule your music practice with routines and the calendar.":
    "Lerne, ein eigenes Übungs-Tool zu erstellen, Unterrichtsnotizen in getimte Übungen zu verwandeln und dein Üben mit Routinen und dem Kalender zu planen.",
  "How Practice Lab fits together": "Wie Practice Lab zusammenpasst",
  "Tools, then routines, then practice.":
    "Erst Tools, dann Routinen, dann üben.",
  "How do I use the practice tools?": "Wie nutze ich die Übungs-Tools?",
  "Words we use": "Unsere Begriffe",
  "For developers": "Für Entwickler",
  "More guides": "Weitere Anleitungen",
  "Guide not found | Practice Lab": "Anleitung nicht gefunden | Practice Lab",
  "Guide not found": "Anleitung nicht gefunden",
  "All guides": "Alle Anleitungen",
  "Build a practice tool": "Ein Übungs-Tool erstellen",
  "Describe what you want to work on and get a working tool in about a minute.":
    "Beschreib, woran du arbeiten willst, und bekomm in etwa einer Minute ein funktionierendes Tool.",
  'On the [Library](/), describe it in a sentence under *Build your own music tool*: "a metronome that drops out every fourth bar", "flashcards for notes on the bass clef up to two ledger lines", "trade fours with me over a blues in F".':
    "Beschreib es in der [Bibliothek](/) in einem Satz unter *Erstelle dein eigenes Musik-Tool*: „ein Metronom, das jeden vierten Takt aussetzt“, „Karteikarten für Noten im Bassschlüssel bis zu zwei Hilfslinien“, „spiel Fours mit mir über einen Blues in F“.",
  "Press **Build tool**. Free AI tool builds need an account: sign in to use the free hosted AI allowance when available. Without signing in, add your own OpenRouter key. You can buy credits in [Plan & billing](/settings#billing) or add your own OpenRouter key in [AI settings](/settings#ai). Under *Options* you can pick the model and how hard it thinks, when you pay with your own key or credits.":
    "Tippe auf **Tool erstellen**. Tools mit kostenloser KI zu erstellen braucht ein Konto: Melde dich an, um das kostenlose KI-Kontingent zu nutzen, wenn es verfügbar ist. Ohne Anmeldung füg deinen eigenen OpenRouter-Schlüssel hinzu. Du kannst Credits unter [Tarif & Abrechnung](/settings#billing) kaufen oder deinen eigenen OpenRouter-Schlüssel in den [KI-Einstellungen](/settings#ai) hinzufügen. Unter *Optionen* wählst du das Modell und wie gründlich es nachdenkt, wenn du mit eigenem Schlüssel oder Credits zahlst.",
  'The tool opens in the Workshop. Try it. If it isn\'t right, describe the change ("make the clicks louder, add a tempo slider") and press **Change this tool**. Then press **Keep change**, or **Undo** to go back.':
    "Das Tool öffnet sich im Workshop. Probier es aus. Passt es nicht, beschreib die Änderung („mach die Klicks lauter, füg einen Tempo-Regler hinzu“) und tippe auf **Change this tool**. Dann tippe auf **Keep change** oder auf **Rückgängig**, um zurückzugehen.",
  "If a tool shows an error, it goes back to the AI for up to two automatic fixes, or press **Fix with AI** in its console.":
    "Zeigt ein Tool einen Fehler, geht es für bis zu zwei automatische Korrekturen zurück an die KI, oder du tippst in seiner Konsole auf **Fix with AI**.",
  "Not sure what to ask for? Start from one of the ready-made templates (metronomes, ear training, rhythm, sight-reading, theory, play-along) and press **Customize with AI**.":
    "Du weißt nicht, was du fragen sollst? Fang mit einer der fertigen Vorlagen an (Metronome, Gehörbildung, Rhythmus, Blattspiel, Theorie, Play-along) und tippe auf **Mit KI anpassen**.",
  "Practice with routines and the calendar":
    "Mit Routinen und dem Kalender üben",
  "Put drills in order with timers and goals, plan them on days, and see what you did.":
    "Bring Übungen mit Timern und Zielen in eine Reihenfolge, plane sie auf Tage und sieh, was du gemacht hast.",
  "A **routine** is a list of drills. Each drill is a tool opened for a set number of minutes, with a goal and, when the tool has them, preset settings (tempo, level, which intervals).":
    "Eine **Routine** ist eine Liste von Übungen. Jede Übung ist ein Tool, das für eine feste Zahl von Minuten geöffnet wird, mit einem Ziel und, wenn das Tool welche hat, voreingestellten Einstellungen (Tempo, Stufe, welche Intervalle).",
  "On the [Calendar](/calendar), start the 10-minute warm-up, make a routine from scratch, or turn a lesson's plan into one.":
    "Starte im [Kalender](/calendar) das 10-Minuten-Warm-up, erstelle eine Routine von Grund auf oder mach aus dem Plan einer Unterrichtsstunde eine.",
  "**Start** walks through the drills with a timer. A chime says time's up; you decide when to move on.":
    "**Starten** führt mit einem Timer durch die Übungen. Ein Gong sagt, wenn die Zeit um ist; du entscheidest, wann es weitergeht.",
  "The **recap** shows time spent and what each tool reported, and asks where to pick up next time. The calendar shows that note next time.":
    "Der **Rückblick** zeigt die geübte Zeit und was jedes Tool gemeldet hat, und fragt, wo du nächstes Mal weitermachst. Der Kalender zeigt dir diese Notiz beim nächsten Mal.",
  'Drag routines onto days to plan a week, or ask the practice planner ("I have a recital in three weeks"). Nothing changes until you accept its suggestions.':
    "Zieh Routinen auf Tage, um eine Woche zu planen, oder frag den Übungsplaner („Ich habe in drei Wochen ein Vorspiel“). Nichts ändert sich, bis du seine Vorschläge annimmst.",
  "Quizzes remember what you missed and bring those items back in later sessions about half the time. Each drill can turn this off.":
    "Quizze merken sich, was du falsch hattest, und bringen diese Punkte in späteren Sessions etwa jedes zweite Mal zurück. Jede Übung kann das abschalten.",
  "How to practice with a metronome that drops out":
    "So übst du mit einem Metronom, das aussetzt",
  "Use silent bars to check whether you keep a steady beat, then make the gaps longer as your timing improves.":
    "Prüf mit stillen Takten, ob du einen gleichmäßigen Schlag hältst, und verlängere die Lücken, wenn dein Timing besser wird.",
  "How do I set up a gap click?": "Wie richte ich einen Klick mit Lücken ein?",
  "Open the [metronome](/practice/online-metronome) and set **Go silent** to 2 bars in 4. If the gap feels too long, choose 1 bar in 4. Pick a comfortable tempo and repeat a short phrase or clap quarter notes through the silence.":
    "Öffne das [Metronom](/practice/online-metronome) und stell **Go silent** auf 2 Takte von 4. Fühlt sich die Lücke zu lang an, wähl 1 Takt von 4. Wähl ein bequemes Tempo und wiederhole eine kurze Phrase oder klatsche Viertel durch die Stille.",
  "How can I tell if I rushed or slowed down?":
    "Woran merke ich, ob ich geeilt oder geschleppt habe?",
  "Listen for the first click after the gap. If you expected the downbeat before it sounded, you rushed. If it sounded before you expected it, you slowed down. Keep counting through the gap and try again with the same settings.":
    "Achte auf den ersten Klick nach der Lücke. Hast du die Eins erwartet, bevor sie kam, bist du geeilt. Kam sie, bevor du sie erwartet hast, hast du geschleppt. Zähl durch die Lücke weiter und versuch es mit denselben Einstellungen noch einmal.",
  "Can I do this in two minutes?": "Geht das in zwei Minuten?",
  "Set **80 BPM** and **Go silent** to 2 bars in 4, then press Play. Clap or play quarter notes for the two bars of clicks and keep going through the two silent bars. Check where you land when the click returns. Repeat three times, then try the same drill with a short phrase from a song you're learning.":
    "Stell **80 BPM** und **Go silent** auf 2 Takte von 4 ein und tippe dann auf Play. Klatsche oder spiel Viertel durch die zwei Takte Klick und mach durch die zwei stillen Takte weiter. Achte darauf, wo du landest, wenn der Klick zurückkommt. Wiederhole das dreimal und probier dieselbe Übung dann mit einer kurzen Phrase aus einem Song, den du gerade lernst.",
  "To see how early or late you are in milliseconds, use [Groove Pads](/practice/online-drum-machine): let the band drop out, and keep pressing **Tap the beat** until it comes back.":
    "Um zu sehen, wie früh oder spät du in Millisekunden bist, nimm [Groove Pads](/practice/online-drum-machine): Lass die Band aussetzen und drück weiter auf **Tap the beat**, bis sie zurückkommt.",
  "Can the metronome drop beats at random?":
    "Kann das Metronom zufällig Schläge auslassen?",
  "Yes. Under **Go silent**, choose 1 beat in 10, 1 beat in 4 or half the beats. The first beat of every bar always stays; any of the others can go missing, so you can't lean on the next click. Start with 1 beat in 10 at a tempo that feels easy, or [open it with 1 beat in 4 missing](/practice/online-metronome?settings=eyJzaWxlbnRCZWF0cyI6IjAuMjUifQ).":
    "Ja. Wähl unter **Go silent** 1 Schlag von 10, 1 Schlag von 4 oder die Hälfte der Schläge. Der erste Schlag jedes Takts bleibt immer; jeder andere kann fehlen, also kannst du dich nicht auf den nächsten Klick stützen. Fang mit 1 Schlag von 10 in einem Tempo an, das dir leichtfällt, oder [öffne es mit 1 fehlenden Schlag von 4](/practice/online-metronome?settings=eyJzaWxlbnRCZWF0cyI6IjAuMjUifQ).",
  "When should I make it harder?": "Wann mache ich es schwerer?",
  "Once you land with the click three times in a row, choose a longer gap, up to 4 bars in 8. When you can hold the pulse through it, turn on **Speed up** to build up to your target tempo.":
    "Wenn du dreimal hintereinander mit dem Klick landest, wähl eine längere Lücke, bis zu 4 Takte von 8. Wenn du den Puls durch sie hältst, schalte **Speed up** ein, um dich an dein Zieltempo heranzuarbeiten.",
  "Send a student an exercise that is already set up":
    "Schick jemandem eine fertig eingestellte Übung",
  "Choose the tempo and settings, copy one link, and your student opens exactly that. No account needed.":
    "Wähl Tempo und Einstellungen, kopier einen Link, und dein Schüler oder deine Schülerin öffnet genau das. Kein Konto nötig.",
  "Every ready-made tool with settings can open the way you set it. Your student opens the link on a phone, tablet or computer and starts. Neither of you needs an account.":
    "Jedes fertige Tool mit Einstellungen lässt sich so öffnen, wie du es eingestellt hast. Der Link lässt sich auf Handy, Tablet oder Computer öffnen, und es kann losgehen. Niemand von euch braucht ein Konto.",
  "How do I make the link?": "Wie erstelle ich den Link?",
  "Open a tool, such as the [metronome](/practice/online-metronome), and press **Share**.":
    "Öffne ein Tool, zum Beispiel das [Metronom](/practice/online-metronome), und tippe auf **Teilen**.",
  "Turn on **Choose settings for the link** and set the exercise there: the tempo, for example, or how many bars go silent. The link carries only the settings listed there, as you choose them there, not what is set in the tool at that moment.":
    "Schalte **Einstellungen für den Link wählen** ein und stell die Übung dort ein: zum Beispiel das Tempo oder wie viele Takte still sind. Der Link enthält nur die Einstellungen, die dort stehen, so wie du sie dort wählst, nicht das, was im Tool gerade eingestellt ist.",
  "Press **Copy link** and send it in a message, an email or your lesson notes.":
    "Tippe auf **Link kopieren** und schick ihn per Nachricht, per E-Mail oder in deinen Unterrichtsnotizen.",
  "Which exercises can I send right now?":
    "Welche Übungen kann ich sofort verschicken?",
  "Open one of these, try it, then copy its address.":
    "Öffne eine davon, probier sie aus und kopier dann ihre Adresse.",
  "[Keep the beat through two silent bars](/practice/online-metronome?settings=eyJzaWxlbnRCYXJzIjoiMi0yIn0): two bars of clicks, two bars of nothing.":
    "[Halte den Puls durch zwei stille Takte](/practice/online-metronome?settings=eyJzaWxlbnRCYXJzIjoiMi0yIn0): zwei Takte Klick, zwei Takte nichts.",
  "[Read and tap quarters and eighths](/practice/rhythm-reading-practice?settings=eyJicG0iOjYwfQ) at 60 BPM, with each tap marked early, late or on time.":
    "[Lies und klopfe Viertel und Achtel](/practice/rhythm-reading-practice?settings=eyJicG0iOjYwfQ) bei 60 BPM; bei jedem Schlag siehst du, ob er zu früh, zu spät oder richtig war.",
  "[Name notes on the bass clef](/practice/note-reading-practice?settings=eyJjbGVmIjoiYmFzcyJ9), one at a time.":
    "[Benenne Noten im Bassschlüssel](/practice/note-reading-practice?settings=eyJjbGVmIjoiYmFzcyJ9), eine nach der anderen.",
  "[Hear seconds and thirds](/practice/interval-ear-training?settings=eyJmb2N1cyI6InNtYWxsIn0), each going up from a different starting note.":
    "[Höre Sekunden und Terzen](/practice/interval-ear-training?settings=eyJmb2N1cyI6InNtYWxsIn0), aufwärts gespielt, mit wechselndem Anfangston.",
  "[Play Ode to Joy from the bass clef](/practice/sight-reading-practice?settings=eyJ0dW5lIjoib2RlLWJhc3MiLCJ0aW1pbmciOiJmcmVlIn0) at any pace, while the microphone checks the notes.":
    "[Spiel die „Ode an die Freude“ im Bassschlüssel](/practice/sight-reading-practice?settings=eyJ0dW5lIjoib2RlLWJhc3MiLCJ0aW1pbmciOiJmcmVlIn0) in beliebigem Tempo, während das Mikrofon die Töne prüft.",
  "What does my student see?": "Was sieht mein Schüler oder meine Schülerin?",
  "The tool, with a line that says it was opened with shared settings. The same link works every day, and **Use my own settings** goes back to theirs.":
    "Das Tool, mit dem Hinweis, dass es mit geteilten Einstellungen geöffnet wurde. Derselbe Link funktioniert jeden Tag, und **Meine eigenen Einstellungen verwenden** führt zu den eigenen zurück.",
  "Will I know if they did it?": "Erfahre ich, ob geübt wurde?",
  "No, the link doesn't report back to you. Ask for something you can check at the next lesson: the fastest tempo that stayed steady, or the bar where the beat slipped.":
    "Nein, der Link meldet dir nichts zurück. Frag nach etwas, das du in der nächsten Stunde prüfen kannst: dem schnellsten Tempo, das stabil blieb, oder dem Takt, in dem der Puls verrutscht ist.",
  "How to play 3 against 2 with both hands":
    "So spielst du 3 gegen 2 mit beiden Händen",
  "Learn it as one rhythm, count six, then put your hands together slowly. The same way works for 4 against 3.":
    "Lern es als einen Rhythmus, zähl bis sechs und setz dann die Hände langsam zusammen. Genauso geht 4 gegen 3.",
  "In 3 against 2, one hand plays three even notes in the time the other plays two. It feels hard while you try to hear two rhythms at once. Learn it first as a single rhythm shared between your hands.":
    "Bei 3 gegen 2 spielt eine Hand drei gleichmäßige Noten in der Zeit, in der die andere zwei spielt. Schwer wirkt es, solange du zwei Rhythmen zugleich hören willst. Lern es zuerst als einen einzigen Rhythmus, den sich deine Hände teilen.",
  "How do I count 3 against 2?": "Wie zähle ich 3 gegen 2?",
  "Count a slow, even **1 2 3 4 5 6**. The hand with three notes plays on 1, 3 and 5. The hand with two plays on 1 and 4. So you play both hands together, then three, two, three: long, short, short, long.":
    "Zähl langsam und gleichmäßig **1 2 3 4 5 6**. Die Hand mit drei Noten spielt auf 1, 3 und 5. Die Hand mit zwei spielt auf 1 und 4. Zuerst spielen also beide Hände zusammen, dann die Dreierhand, die Zweierhand und wieder die Dreierhand: lang, kurz, kurz, lang.",
  "How do I practice it with both hands?": "Wie übe ich es mit beiden Händen?",
  "Open the [polyrhythm trainer with both voices on](/practice/polyrhythm-trainer?settings=eyJicG0iOjUwLCJwbGF5IjoiYm90aCJ9) at 50 BPM and press Play. Listen to the first cycle.":
    "Öffne den [Polyrhythmus-Trainer mit beiden Stimmen](/practice/polyrhythm-trainer?settings=eyJicG0iOjUwLCJwbGF5IjoiYm90aCJ9) bei 50 BPM und tippe auf Play. Hör dir den ersten Durchgang an.",
  "Tap the high voice, which has three, with your left hand (**F** on a computer) and the low voice, which has two, with your right (**J**). Each tap tells you if it was early or late.":
    "Klopfe die hohe Stimme mit den drei Noten mit der linken Hand (**F** am Computer) und die tiefe mit den zwei Noten mit der rechten (**J**). Bei jedem Schlag siehst du, ob er zu früh oder zu spät war.",
  "If it falls apart, choose one voice under **You play** and let the tool play the other. Do that for each hand, then go back to both.":
    "Wenn es auseinanderfällt, wähl unter **You play** eine Stimme und lass das Tool die andere spielen. Mach das mit jeder Hand und geh dann zurück zu beiden.",
  "When a few cycles in a row score 90 or more, raise the tempo a little.":
    "Wenn ein paar Durchgänge hintereinander 90 Punkte oder mehr bringen, erhöhe das Tempo ein wenig.",
  "Choose **2 against 3** to swap, so that your other hand has the three.":
    "Wähl **2 against 3**, um zu tauschen, damit die andere Hand die drei Noten hat.",
  "How do I play 4 against 3?": "Wie spiele ich 4 gegen 3?",
  "The same way, counting twelve. The hand with four notes plays on 1, 4, 7 and 10, and the hand with three on 1, 5 and 9. [Open 4 against 3](/practice/polyrhythm-trainer?settings=eyJyYXRpbyI6IjQ6MyIsImJwbSI6NDAsInBsYXkiOiJib3RoIn0) at 40 BPM and learn it one hand at a time.":
    "Genauso, nur zählst du bis zwölf. Die Hand mit vier Noten spielt auf 1, 4, 7 und 10, die Hand mit drei auf 1, 5 und 9. [Öffne 4 gegen 3](/practice/polyrhythm-trainer?settings=eyJyYXRpbyI6IjQ6MyIsImJwbSI6NDAsInBsYXkiOiJib3RoIn0) bei 40 BPM und lern es mit einer Hand nach der anderen.",
  "Where will I use it?": "Wo brauche ich das?",
  "In piano music such as Debussy's Arabesque No. 1, where triplets in the right hand run over eighth notes in the left, and anywhere you want a triplet feel over a straight beat.":
    "In Klaviermusik wie Debussys Arabesque Nr. 1, wo Triolen in der rechten Hand über Achteln in der linken laufen, und überall, wo du ein Triolengefühl über einem geraden Beat willst.",
  "How to solo over your own chord changes":
    "So übst du Soli über deine eigenen Akkordfolgen",
  "Type the chords you're working on, let a band play them at your tempo, and practice landing on the right notes.":
    "Gib die Akkorde ein, an denen du arbeitest, lass eine Band sie in deinem Tempo spielen und übe, auf den richtigen Tönen zu landen.",
  "A backing track helps most when it has your chords in it. Enter the changes you're working on, and bass, drums and chords play them slowly.":
    "Ein Playback hilft am meisten, wenn deine Akkorde darin vorkommen. Gib die Akkordfolge ein, an der du arbeitest, und Bass, Schlagzeug und Akkorde spielen sie langsam.",
  "Open [Chord Play-Along](/practice/chord-progression-play-along) and press **Clear**. For Dm7 G7 Cmaj7, press **D**, **Minor**, **Dm7** and **Next chord**, then **G**, **G7** and **Next chord**, then **C** and **Cmaj7**. Or press **Type** and write them: `Dm7 G7 Cmaj7`.":
    "Öffne [Akkordfolgen mitspielen](/practice/chord-progression-play-along) und tippe auf **Clear**. Tippe für Dm7 G7 Cmaj7 auf **D**, **Minor**, **Dm7** und **Next chord**, dann auf **G**, **G7** und **Next chord**, dann auf **C** und **Cmaj7**. Oder tippe auf **Type** und schreib sie hin: `Dm7 G7 Cmaj7`.",
  "Choose a groove under **Band**, and a tempo slow enough to say each chord's name before it arrives. Press Play.":
    "Wähl unter **Band** einen Groove und ein Tempo, das langsam genug ist, um jeden Akkordnamen zu sagen, bevor er kommt. Tippe auf Play.",
  "Under **Show**, choose the scale on piano or guitar to see the notes that fit each chord.":
    "Wähl unter **Show** die Tonleiter auf Klavier oder Gitarre, um die Töne zu sehen, die zu jedem Akkord passen.",
  "What should I practice first?": "Was soll ich zuerst üben?",
  "**Landing notes.** Play only the third of each chord, on beat one: F on Dm7, B on G7, E on Cmaj7. Your line should tell a listener which chord it is, even without the band.":
    "**Zieltöne.** Spiel nur die Terz jedes Akkords auf Schlag eins: F bei Dm7, B (deutsch H) bei G7, E bei Cmaj7. Deine Linie sollte auch ohne Band hören lassen, welcher Akkord es ist.",
  "**One rhythm.** Keep one short rhythm and change only the notes as the chords move.":
    "**Ein Rhythmus.** Behalte einen kurzen Rhythmus bei und ändere nur die Töne, wenn die Akkorde wechseln.",
  "**The hard spot.** Press **Loop bars**, then the first and last bar of the change that trips you up.":
    "**Die schwierige Stelle.** Tippe auf **Loop bars** und dann auf den ersten und letzten Takt der Stelle, an der du hängen bleibst.",
  "How do I take it through all 12 keys?":
    "Wie übe ich das in allen 12 Tonarten?",
  "In the tool's settings, under **Each time through**, set **Change key** to go up a 4th each time. [Open a ii–V–I that does this](/practice/chord-progression-play-along?settings=eyJwcm9ncmVzc2lvbiI6IkRtNyBHNyBDbWFqNyBDbWFqNyIsImRydW1zIjoic3dpbmciLCJrZXlzIjoiNSIsImJhc3MiOiJ3YWxraW5nIn0).":
    "Stell in den Einstellungen des Tools unter **Each time through** die Option **Change key** so ein, dass es jedes Mal eine Quarte höher geht. [Öffne eine ii–V–I-Verbindung, die genau das macht](/practice/chord-progression-play-along?settings=eyJwcm9ncmVzc2lvbiI6IkRtNyBHNyBDbWFqNyBDbWFqNyIsImRydW1zIjoic3dpbmciLCJrZXlzIjoiNSIsImJhc3MiOiJ3YWxraW5nIn0).",
  "How to slow down and loop part of a song":
    "So verlangsamst und loopst du einen Teil eines Songs",
  "Open a recording in your browser, loop the hard bars, slow them down without changing the pitch, and work back up to full speed.":
    "Öffne eine Aufnahme im Browser, loope die schwierigen Takte, verlangsame sie, ohne die Tonhöhe zu ändern, und steigere dich wieder bis zum Originaltempo.",
  "Learning a part from a recording goes faster when you hear a few bars again and again, slowly. [Song Studio](/practice/song-chords-tempo-key-score) does that with an audio file you have, and finds the bars for you.":
    "Einen Part von einer Aufnahme zu lernen geht schneller, wenn du ein paar Takte immer wieder und langsam hörst. [Song Studio](/practice/song-chords-tempo-key-score) macht das mit einer Audiodatei, die du hast, und findet die Takte für dich.",
  "How do I loop the hard part?": "Wie loope ich die schwierige Stelle?",
  "Press **Open a song** and choose a file. It listens for a few seconds and writes the chords bar by bar.":
    "Tippe auf **Open a song** und wähl eine Datei. Das Tool hört ein paar Sekunden zu und schreibt die Akkorde Takt für Takt auf.",
  "Press **Chords**. On that page Play plays your recording. On the lead sheet and the full score, choose **The recording** to hear it instead of the written notes.":
    "Tippe auf **Chords**. Auf dieser Seite spielt Play deine Aufnahme. Im Leadsheet und in der Partitur wählst du **The recording**, um deine Aufnahme statt der geschriebenen Noten zu hören.",
  "Under **Loop**, choose 1, 2, 4 or 8 bars, or this section. Then press the bar where the loop should start.":
    "Wähl unter **Loop** 1, 2, 4 oder 8 Takte oder diesen Abschnitt. Tippe dann auf den Takt, in dem der Loop beginnen soll.",
  "Under **Speed**, start at 50% or 60%. The pitch stays the same, so you can play along in tune.":
    "Fang unter **Speed** mit 50\u00a0% oder 60\u00a0% an. Die Tonhöhe bleibt gleich, die Stimmung passt also, wenn du mitspielst.",
  "How slow should I start?": "Wie langsam soll ich anfangen?",
  "Slow enough to play the loop three times in a row without a mistake. Then go up one step: 60%, 70%, 75%, 80%, 90%, 100%. If a step falls apart, go back one and make the loop shorter.":
    "So langsam, dass du den Loop dreimal hintereinander fehlerfrei spielst. Geh dann eine Stufe höher: 60\u00a0%, 70\u00a0%, 75\u00a0%, 80\u00a0%, 90\u00a0%, 100\u00a0%. Wenn es auf einer Stufe nicht mehr klappt, geh eine zurück und mach den Loop kürzer.",
  "What if the bars are in the wrong place?":
    "Was, wenn die Takte an der falschen Stelle sitzen?",
  "A computer can't always tell 60 beats a minute from 120, or where a bar starts. Press **Fix timing** and choose half or double tempo, or move the bar line. The fix is kept for that song.":
    "Ein Computer kann 60 Schläge pro Minute nicht immer von 120 unterscheiden und weiß nicht immer, wo ein Takt beginnt. Tippe auf **Fix timing** und wähl halbes oder doppeltes Tempo oder verschieb den Taktstrich. Die Korrektur bleibt für diesen Song gespeichert.",
  "Can I change the key?": "Kann ich die Tonart ändern?",
  "Yes. **Key** moves the recording up or down by as many as 6 semitones, so you can play it where it suits your voice or instrument. The chords on the page are estimates: check them by ear.":
    "Ja. **Key** verschiebt die Aufnahme um bis zu 6 Halbtöne nach oben oder unten, damit sie zu deiner Stimme oder deinem Instrument passt. Die Akkorde auf der Seite sind Schätzungen: Prüf sie nach Gehör.",
  "Save, export and share your tools":
    "Tools speichern, exportieren und teilen",
  "Keep a practice tool as a file, publish it to the Community, or send someone a copy that runs in any browser.":
    "Speichere ein Übe-Tool als Datei, veröffentliche es in der Community oder schick jemandem eine Kopie, die in jedem Browser läuft.",
  "**Saved automatically.** Every tool is saved in this browser, or in your account when you're signed in, so it's on every device.":
    "**Automatisch gespeichert.** Jedes Tool wird in diesem Browser gespeichert, oder in deinem Konto, wenn du angemeldet bist, und ist so auf jedem Gerät da.",
  "**Export** a tool as one `.html` file to keep or send it. If you import a different version of a tool you already have, you choose: keep both, or replace yours.":
    "**Exportiere** ein Tool als eine `.html`-Datei, um es aufzubewahren oder zu verschicken. Importierst du eine andere Version eines Tools, das du schon hast, entscheidest du: beide behalten oder deins ersetzen.",
  "**Publish** a tool to the [community](/community) under a name you choose. Anyone can use it, rate it out of 10, or add a copy to their own library to change. Your saved progress stays private. After you change the tool you can publish it again, or unpublish at any time.":
    "**Veröffentliche** ein Tool in der [Community](/community) unter einem Namen deiner Wahl. Jeder kann es nutzen, mit bis zu 10 bewerten oder eine Kopie in die eigene Bibliothek legen und ändern. Dein gespeicherter Fortschritt bleibt privat. Nach einer Änderung kannst du das Tool erneut veröffentlichen oder die Veröffentlichung jederzeit zurückziehen.",
  "**Everything at once:** Settings → Your data exports every tool, lesson, routine and setting as one file you can import later. Importing brings back everything in it except the settings.":
    "**Alles auf einmal:** Einstellungen → Deine Daten exportiert alle Tools, Unterrichtsstunden, Routinen und Einstellungen als eine Datei, die du später importieren kannst. Beim Importieren kommt alles daraus zurück, nur die Einstellungen nicht.",
  "Turn a lesson into a routine":
    "Aus einer Unterrichtsstunde eine Routine machen",
  "Paste a transcript or notes; get organized notes, a practice plan, tools and a routine.":
    "Füg ein Transkript oder Notizen ein; du bekommst geordnete Notizen, einen Übeplan, Tools und eine Routine.",
  "**From lesson notes to a daily routine, in minutes.** Paste what your teacher told you, or describe one drill. Practice Lab builds the tools, times them into a routine and puts it on your practice calendar, then recaps how it went. Lessons and the calendar are in [Settings → Beta features](/settings#beta).":
    "**Von Unterrichtsnotizen zur täglichen Routine, in Minuten.** Füg ein, was dir dein Lehrer gesagt hat, oder beschreib eine Übung. Practice Lab erstellt die Tools, teilt sie zeitlich in eine Routine ein und legt sie in deinen Übungskalender, dann gibt es einen Rückblick. Unterricht und Kalender findest du unter [Einstellungen → Beta-Funktionen](/settings#beta).",
  "Open [Lessons → Add a lesson](/lessons/new). Paste a transcript (from Zoom, a voice recorder or a transcription app), open a `.txt`, `.vtt` or `.srt` file, or type your own notes.":
    "Öffne [Unterricht → Add a lesson](/lessons/new). Füg ein Transkript ein (aus Zoom, einem Diktiergerät oder einer Transkriptions-App), öffne eine `.txt`-, `.vtt`- oder `.srt`-Datei oder tippe deine eigenen Notizen.",
  '**Clean up with AI** fixes speech-to-text mistakes ("be flat" → B♭), drops small talk, and writes notes plus a practice plan of a few items with minutes and how to practice them.':
    "**Clean up with AI** korrigiert Fehler der Spracherkennung („be flat“ → B♭), lässt Smalltalk weg und schreibt Notizen plus einen Übeplan mit ein paar Punkten, mit Minuten und wie man sie übt.",
  "Each plan item links to a template that fits, or offers **Build a tool** with the lesson's context already filled in.":
    "Jeder Punkt des Plans verweist auf eine passende Vorlage oder bietet **Tool erstellen** an, mit dem Kontext der Stunde schon ausgefüllt.",
  "Press **Make a practice routine** to turn the plan into a routine, then plan it on the calendar.":
    "Tippe auf **Make a practice routine**, um aus dem Plan eine Routine zu machen, und plane sie dann im Kalender.",
  "The original transcript stays with the lesson, so you can redo the notes later. **Redo with AI** keeps plan items you checked off or built tools for, and replaces the notes and the rest of the plan.":
    "Das ursprüngliche Transkript bleibt bei der Stunde, du kannst die Notizen also später neu erstellen. **Redo with AI** behält Punkte des Plans, die du abgehakt oder für die du Tools erstellt hast, und ersetzt die Notizen und den Rest des Plans.",
  "Where your data goes": "Wohin deine Daten gehen",
  "What stays on your device, what syncs to your account, what goes to an AI provider, and how to remove it.":
    "Was auf deinem Gerät bleibt, was mit deinem Konto synchronisiert wird, was an einen KI-Anbieter geht und wie du es löschst.",
  "On this device": "Auf diesem Gerät",
  "Without an account, your tools, versions, saved progress, lessons, routines and settings are stored in this browser (IndexedDB and local storage). Your OpenRouter key is always stored here only, encrypted, and is never sent to Practice Lab. Microphone timing (measured from the bar above tools that listen) is kept per device.":
    "Ohne Konto werden deine Tools, Versionen, dein Fortschritt, Unterrichtsstunden, Routinen und Einstellungen in diesem Browser gespeichert (IndexedDB und lokaler Speicher). Dein OpenRouter-Schlüssel wird immer nur hier gespeichert, verschlüsselt, und nie an Practice Lab geschickt. Das Mikrofon-Timing (gemessen über die Leiste über Tools, die zuhören) wird pro Gerät gespeichert.",
  "In your account": "In deinem Konto",
  "Sign in with Google and press Move to my account on the home page, and that data goes into your account (Google Firestore), so it follows you to other devices. Other musicians can't read it unless you share it. The person who runs Practice Lab can, to run the service. Your account record holds your name and when you were last active, for the admin dashboard; no email.":
    "Melde dich mit Google an und drücke auf der Startseite „In mein Konto verschieben“: Dann kommen diese Daten in dein Konto (Google Firestore) und folgen dir auf andere Geräte. Andere Musiker können sie nur lesen, wenn du sie teilst. Die Person, die Practice Lab betreibt, kann es, um den Dienst zu betreiben. Dein Kontoeintrag enthält deinen Namen und wann du zuletzt aktiv warst, für das Admin-Dashboard; keine E-Mail-Adresse.",
  "In your Google Drive, if you connect it":
    "In deinem Google Drive, falls du es verbindest",
  "[My files](/files) can keep a copy, in your own Google Drive, of what you save. The files go directly between your device and Google: we don't receive or store them, and Practice Lab can see only the files it puts there.":
    "[Meine Dateien](/files) kann von dem, was du speicherst, eine Kopie in deinem eigenen Google Drive ablegen. Die Dateien gehen direkt zwischen deinem Gerät und Google hin und her: Wir erhalten sie nicht und speichern sie nicht, und Practice Lab kann nur die Dateien sehen, die es selbst dort ablegt.",
  "So you don't have to connect again each time, our server keeps an encrypted key for the connection. With it we keep your account ID, scrambled codes that stand for the connection and your Google account, when you connected, and when and how often it was last used, but not your Google email address or your files' names. A note of each time you press Connect is deleted within two days.":
    "Damit du Google Drive nicht jedes Mal neu verbinden musst, bewahrt unser Server einen verschlüsselten Schlüssel für die Verbindung auf. Zusammen damit speichern wir deine Konto-ID, unkenntlich gemachte Codes, die für die Verbindung und dein Google-Konto stehen, wann du die Verbindung hergestellt hast und wann und wie oft sie zuletzt genutzt wurde, aber weder deine Google-E-Mail-Adresse noch die Namen deiner Dateien. Ein Vermerk über jedes Tippen auf „Verbinden“ wird innerhalb von zwei Tagen gelöscht.",
  "If you haven't picked a folder on your computer, your browser keeps a copy of the files too; signing out removes the ones that are safely in your Drive. You can disconnect at any time in My files: we delete the key and ask Google to cancel it, and your files stay where they are. Deleting your account also deletes the key and leaves the files in your Drive. A key nobody has used for six months is deleted too.":
    "Wenn du keinen Ordner auf deinem Computer ausgewählt hast, speichert auch dein Browser eine Kopie der Dateien; beim Abmelden werden die entfernt, die sicher in deinem Drive liegen. Du kannst die Verbindung jederzeit unter „Meine Dateien“ trennen: Wir löschen den Schlüssel und bitten Google, ihn ungültig zu machen, und deine Dateien bleiben, wo sie sind. Wenn du dein Konto löschst, wird auch der Schlüssel gelöscht, und die Dateien bleiben in deinem Drive. Ein Schlüssel, den sechs Monate lang niemand genutzt hat, wird ebenfalls gelöscht.",
  "Sent to an AI provider": "An einen KI-Anbieter gesendet",
  "When you build or change a tool, clean up a lesson, or use the planner, what you typed (and the tool or lesson involved) goes to OpenRouter and the model you chose. With your own key it goes straight from your browser; with free hosted AI it goes through Practice Lab's server, which keeps the cost, whether it worked, and the new tool's title, not what you typed.":
    "Wenn du ein Tool erstellst oder änderst, eine Unterrichtsstunde aufbereitest oder den Planer nutzt, geht, was du eingegeben hast (und das betroffene Tool oder die Stunde), an OpenRouter und das gewählte Modell. Mit eigenem Schlüssel geht es direkt aus deinem Browser; mit der kostenlosen KI läuft es über den Server von Practice Lab, der die Kosten, ob es geklappt hat, und den Titel des neuen Tools speichert, nicht deine Eingabe.",
  "Sent from Song Studio": "Aus Song Studio gesendet",
  "A song you open in [Song Studio](/practice/song-chords-tempo-key-score) is played and analysed on your device. If you ask it to separate the instruments, or to write each instrument apart, that recording is sent to our processing service (Modal) for that one job. The service keeps no copy: the recording is deleted when the job is done.":
    "Ein Song, den du in [Song Studio](/practice/song-chords-tempo-key-score) öffnest, wird auf deinem Gerät abgespielt und analysiert. Wenn du es bittest, die Instrumente zu trennen oder jedes einzeln aufzuschreiben, wird diese Aufnahme für diesen einen Auftrag an unseren Verarbeitungsdienst (Modal) geschickt. Der Dienst behält keine Kopie: Die Aufnahme wird gelöscht, wenn der Auftrag erledigt ist.",
  Public: "Öffentlich",
  "Only what you publish to the community, and ratings and reviews you write, are public.":
    "Öffentlich ist nur, was du in der Community veröffentlichst, und Bewertungen und Rezensionen, die du schreibst.",
  "Inside tools": "In den Tools",
  "Tools run in a locked-down sandbox on a separate site. They can't reach the network, your account, your key or your other tools. A tool that listens gets pitch, timing and level from the app, never raw audio; MIDI notes stay on this device.":
    "Tools laufen in einer abgeschotteten Sandbox auf einer eigenen Website. Sie kommen nicht ins Netz, an dein Konto, deinen Schlüssel oder deine anderen Tools. Ein Tool, das zuhört, bekommt von der App Tonhöhe, Timing und Pegel, nie das rohe Audio; MIDI-Noten bleiben auf diesem Gerät.",
  "Removing it": "Löschen",
  "[Settings → Your data](/settings) exports everything, deletes tools, lessons or routines in bulk, clears what this browser kept from before you signed in, and deletes your account with everything in it; tools you published to the Community stay up, without your name. The [privacy policy](/privacy) has the details.":
    "[Einstellungen → Deine Daten](/settings) exportiert alles, löscht Tools, Unterrichtsstunden oder Routinen in einem Rutsch, räumt auf, was dieser Browser von vor deiner Anmeldung behalten hat, und löscht dein Konto mit allem darin; Tools, die du in der Community veröffentlicht hast, bleiben online, ohne deinen Namen. Die Einzelheiten stehen in der [Datenschutzerklärung](/privacy).",
  "Developer guide": "Entwickleranleitung",
  "How the app, the sandbox, the SDK, storage, Firebase and OpenRouter fit together.":
    "Wie App, Sandbox, SDK, Speicher, Firebase und OpenRouter zusammenspielen.",

  // history/BuildHistory.tsx
  "Your tool {title} is ready.": "Dein Tool {title} ist fertig.",
  "Your tool is ready.": "Dein Tool ist fertig.",
  Open: "Öffnen",
  "A build failed: {error}": "Eine Erstellung ist fehlgeschlagen: {error}",
  "A build failed.": "Eine Erstellung ist fehlgeschlagen.",

  // legal/LegalPages.tsx
  "This page is in English. The English text is legally binding.":
    "Diese Seite ist auf Englisch. Der englische Text ist rechtlich bindend.",

  // lessons/LessonPage.tsx
  "Couldn't save the lesson.":
    "Die Unterrichtsstunde konnte nicht gespeichert werden.",
  "Back to your lessons": "Zurück zu deinen Unterrichtsstunden",
  "This lesson may have been deleted.":
    "Diese Unterrichtsstunde wurde vielleicht gelöscht.",
  "Couldn't delete the lesson.":
    "Die Unterrichtsstunde konnte nicht gelöscht werden.",

  // library/BuildOnWebsite.tsx
  "**Want a tool made just for you?** Describe a drill on practicelabmusic.com and Practice Lab builds it. Sign in with the same account and it shows up here under Your tools.":
    "**Du willst ein Tool nur für dich?** Beschreib eine Übung auf practicelabmusic.com, und Practice Lab erstellt es. Melde dich mit demselben Konto an, dann erscheint es hier unter „Deine Tools“.",
  "Build your own on the website": "Erstelle dein eigenes auf der Website",

  // library/HomeIntro.tsx
  "What is {site}?": "Was ist {site}?",
  "{site} is a free, browser-based practice lab for musicians: metronomes, ear trainers, tuners, rhythm and reading drills you can open with no account, plus routines that give each drill a few minutes and a calendar to plan your week.":
    "{site} ist ein kostenloses Übelabor für Musiker im Browser: Metronome, Gehörbildungstrainer, Stimmgeräte, Rhythmus- und Leseübungen, die du ohne Konto öffnen kannst, dazu Routinen, die jeder Übung ein paar Minuten geben, und ein Kalender, um deine Woche zu planen.",
  "When no ready-made tool fits, describe the drill and AI builds one for you.":
    "Wenn kein fertiges Tool passt, beschreib die Übung, und die KI erstellt eins für dich.",
  "More about Practice Lab": "Mehr über Practice Lab",
  "All {count} free tools": "Alle {count} kostenlosen Tools",

  // library/LibraryPage.tsx
  "{site}: start practicing": "{site}: fang an zu üben",
  "Build your own music tool": "Erstelle dein eigenes Musik-Tool",
  "e.g. Practice switching between G, C and D chords with a countdown":
    "z. B. Wechsel zwischen G-, C- und D-Akkorden mit Countdown üben",
  "Speak your idea": "Idee einsprechen",
  "Build tool": "Tool erstellen",
  "Paste lesson notes": "Unterrichtsnotizen einfügen",
  "{title} already does this.": "{title} kann das schon.",
  "Open it": "Öffnen",
  "free, no sign-in": "kostenlos, ohne Anmeldung",
  "Build my own anyway": "Trotzdem mein eigenes erstellen",
  "Already in the community:": "Schon in der Community:",
  "Try one, or build your own.": "Probier eins aus oder erstelle dein eigenes.",

  // library/PracticePage.tsx
  "That practice page doesn't exist.": "Diese Übeseite gibt es nicht.",
  "See all tools": "Alle Tools ansehen",
  "Couldn't add it to your tools.":
    "Konnte nicht zu deinen Tools hinzugefügt werden.",
  "Customize on the website": "Auf der Website anpassen",
  "What it trains": "Was es trainiert",
  "Related practice": "Ähnliche Übungen",
  "The tool didn't load.": "Das Tool wurde nicht geladen.",

  // library/RecentlyDeleted.tsx
  'Couldn\'t restore "{title}".':
    "„{title}“ konnte nicht wiederhergestellt werden.",
  'Delete "{title}" for good?': "„{title}“ endgültig löschen?",
  "It and what it saved are deleted now, not in {count} days. This can't be undone.":
    "Das Tool und was es gespeichert hat, werden jetzt gelöscht, nicht erst in {count} Tagen. Das lässt sich nicht rückgängig machen.",
  "Delete for good": "Endgültig löschen",
  "Recently deleted didn't load.":
    "Kürzlich gelöschte Tools wurden nicht geladen.",
  "Recently deleted": "Kürzlich gelöscht",
  "Tools you delete wait here for {count} days, then they're gone for good. Restoring a tool doesn't publish it to the community again, even if it was published before.":
    "Gelöschte Tools warten hier {count} Tage, dann sind sie endgültig weg. Ein wiederhergestelltes Tool wird nicht wieder in der Community veröffentlicht, auch wenn es vorher veröffentlicht war.",
  "Restored {tool}. It's back in your tools. If it was published, publish it again from its page to share it.":
    "{tool} wiederhergestellt. Es ist wieder bei deinen Tools. Falls es veröffentlicht war, veröffentliche es auf seiner Seite erneut, um es zu teilen.",
  "Deleted {when}": "Gelöscht {when}",
  "Last day": "Letzter Tag",
  "{count} days left": { one: "Noch {count} Tag", other: "Noch {count} Tage" },
  Restore: "Wiederherstellen",
  "Delete now": "Jetzt löschen",

  // library/RelatedPractice.tsx
  "Free tools for the same practice": "Kostenlose Tools für dieselbe Übung",

  // library/TemplatesPage.tsx
  "Ready-made practice tools. Open one and press Start.":
    "Fertige Übe-Tools. Öffne eins und tippe auf „Start“.",
  "Search templates": "Vorlagen durchsuchen",
  "Search: metronome, ear training, theory…":
    "Suchen: Metronom, Gehörbildung, Theorie…",
  Categories: "Kategorien",
  "Recently opened": "Zuletzt geöffnet",
  "No templates match “{query}”.": "Keine Vorlage passt zu „{query}“.",
  New: "Neu",
  "Practiced {when}": "Geübt {when}",
  "Opened {when}": "Geöffnet {when}",

  // library/ToolCard.tsx
  "Template copy": "Kopie einer Vorlage",
  "From Community": "Aus der Community",
  TIME: "ZEIT",
  PLAY: "MIT",
  RHY: "RHY",
  EAR: "OHR",
  TECH: "TECH",
  READ: "LES",
  THRY: "THEO",
  "Pictures aren't available right now.": "Bilder sind gerade nicht verfügbar.",
  "No more pictures for now. Try again later.":
    "Im Moment keine weiteren Bilder. Versuch es später noch einmal.",
  "Can't draw a picture for this tool.":
    "Für dieses Tool kann kein Bild gezeichnet werden.",
  "Couldn't draw a picture. Try again.":
    "Das Bild konnte nicht gezeichnet werden. Versuch es noch einmal.",
  "Drawing a picture…": "Bild wird gezeichnet…",
  "Couldn't remove the picture. Try again.":
    "Das Bild konnte nicht entfernt werden. Versuch es noch einmal.",
  "The export didn't finish.": "Der Export wurde nicht abgeschlossen.",
  "Made {date} · changed {when}": "Erstellt am {date} · geändert {when}",
  "Made {date}": "Erstellt am {date}",
  "Not practiced on this device yet": "Auf diesem Gerät noch nicht geübt",
  "More actions for {title}": "Weitere Aktionen für {title}",
  "Publish to the community…": "In der Community veröffentlichen…",
  "Open in the community": "In der Community öffnen",
  "Draw a different picture": "Ein anderes Bild zeichnen",
  "Draw a picture": "Ein Bild zeichnen",
  "Remove the picture": "Bild entfernen",
  "Export tool file": "Tool-Datei exportieren",
  "Delete…": "Löschen…",
  "Open it in the community": "In der Community öffnen",

  // library/YouTubeLibraryPage.tsx
  "YouTube library | Practice Lab": "YouTube-Bibliothek | Practice Lab",
  "Save YouTube videos and organize them for your lessons.":
    "Speichere YouTube-Videos und ordne sie für deinen Unterricht.",
  "Couldn't load your video library.":
    "Deine Videobibliothek konnte nicht geladen werden.",
  "This video is already in your library.":
    "Dieses Video ist schon in deiner Bibliothek.",
  "Remove saved video?": "Gespeichertes Video entfernen?",
  "Remove {title} from your library. Playlists, lessons and routines keep their copies of the link.":
    "Entfernt {title} aus deiner Bibliothek. Playlists, Unterrichtsstunden und Routinen behalten ihre Kopie des Links.",
  "Remove video": "Video entfernen",
  "Couldn't remove the video. Try again.":
    "Das Video konnte nicht entfernt werden. Versuch es noch einmal.",
  "Loading your videos…": "Deine Videos werden geladen…",
  "Save a video to get started": "Speichere ein Video, um loszulegen",
  "Save a video": "Ein Video speichern",
  "Saved videos": "Gespeicherte Videos",
  "Filter by category": "Nach Kategorie filtern",
  "Find a saved video": "Gespeichertes Video suchen",
  "No saved videos match.": "Keine passenden gespeicherten Videos.",
  Uncategorized: "Ohne Kategorie",
  Edit: "Bearbeiten",
  "Add to lesson or routine": "Zu Unterrichtsstunde oder Routine hinzufügen",
  "Couldn't load your lessons.":
    "Deine Unterrichtsstunden konnten nicht geladen werden.",
  "Couldn't load your routines.":
    "Deine Routinen konnten nicht geladen werden.",
  "This lesson is no longer available.":
    "Diese Unterrichtsstunde ist nicht mehr verfügbar.",
  "Couldn't attach the video.": "Das Video konnte nicht hinzugefügt werden.",
  Destination: "Ziel",
  Lesson: "Unterrichtsstunde",
  "Practice routine": "Übungsroutine",
  "Choose a lesson": "Unterrichtsstunde wählen",
  "Choose a practice routine": "Übungsroutine wählen",
  "Choose…": "Auswählen…",
  "No saved lessons": "Keine gespeicherten Unterrichtsstunden",
  "No saved routines": "Keine gespeicherten Routinen",
  "Add video": "Video hinzufügen",
  "Video added to the lesson.": "Video zur Unterrichtsstunde hinzugefügt.",
  "Video added to the routine.": "Video zur Routine hinzugefügt.",
  "Paste a valid YouTube video link.":
    "Füg einen gültigen YouTube-Videolink ein.",
  "Enter a title for the video.": "Gib einen Titel für das Video ein.",
  "Couldn't save the video.": "Das Video konnte nicht gespeichert werden.",
  "YouTube link": "YouTube-Link",
  Title: "Titel",
  "Category (optional)": "Kategorie (optional)",
  "Saving…": "Wird gespeichert…",
  "Save changes": "Änderungen speichern",
  "Save video": "Video speichern",

  // library/YourToolsPage.tsx
  "Your tools | Practice Lab": "Deine Tools | Practice Lab",
  "Every practice tool in your account.": "Alle Übe-Tools in deinem Konto.",
  "Every practice tool you've built, customized or imported.":
    "Alle Übe-Tools, die du erstellt, angepasst oder importiert hast.",
  "{shown} of {total}": "{shown} von {total}",
  "{count} tools": { one: "{count} Tool", other: "{count} Tools" },
  "Search your tools": "Deine Tools durchsuchen",
  "Open a tool file (.html) someone shared, or one you exported":
    "Öffne eine Tool-Datei (.html), die jemand geteilt oder du exportiert hast",
  "Import tool file": "Tool-Datei importieren",
  "Start from code you wrote or pasted":
    "Mit eigenem oder eingefügtem Code beginnen",
  "Paste code": "Code einfügen",
  "One zip of every tool. Each file opens on its own in a browser.":
    "Eine ZIP-Datei mit allen Tools. Jede Datei öffnet sich eigenständig im Browser.",
  "One zip of every tool. Each file opens on its own, and you can import it again.":
    "Eine ZIP-Datei mit allen Tools. Jede Datei öffnet sich eigenständig, und du kannst sie wieder importieren.",
  "Export all": "Alle exportieren",
  "Your tools didn't load.": "Deine Tools wurden nicht geladen.",
  "No tools yet": "Noch keine Tools",
  "Open a template": "Vorlage öffnen",
  "Tools you save are kept here.": "Tools, die du speicherst, findest du hier.",
  "No matches": "Keine Treffer",
  "None of your tools match “{query}”. {action}":
    "Keines deiner Tools passt zu „{query}“. {action}",
  "Clear the search": "Suche zurücksetzen",

  // library/files.ts
  "The tool player didn't load. Try the export again.":
    "Der Tool-Player wurde nicht geladen. Versuch den Export erneut.",
  "There are no tools to export.": "Es gibt keine Tools zum Exportieren.",
  "You already have {title}": "Du hast {title} schon",
  "This file is a version of one of your tools. Keep both adds it as a new tool; Replace puts it in place of yours.":
    "Diese Datei ist eine Version eines deiner Tools. „Beide behalten“ fügt sie als neues Tool hinzu; „Ersetzen“ setzt sie an die Stelle deines Tools.",
  "Keep both": "Beide behalten",
  Replace: "Ersetzen",
  "That file is too large to be a tool file.":
    "Diese Datei ist zu groß für eine Tool-Datei.",
  "Imported {name}": "Importiert: {name}",
  "Imported from {name}": "Importiert aus {name}",
  "Replaced {title} with the file.": "{title} wurde durch die Datei ersetzt.",
  "just now": "gerade eben",
  "{count} min ago": "vor {count} Min.",
  "{count} h ago": "vor {count} Std.",
  "{count} days ago": { one: "vor {count} Tag", other: "vor {count} Tagen" },

  // library/home/AppHome.tsx
  "Go to the rest of your tools": "Zu deinen übrigen Tools",
  "Recently deleted ({count}): restore a tool":
    "Kürzlich gelöscht ({count}): Tool wiederherstellen",

  // library/home/HomeSections.tsx
  Continue: "Weitermachen",
  "All tools": "Alle Tools",
  "Couldn't save the routine. Try again.":
    "Die Routine konnte nicht gespeichert werden. Versuch es noch einmal.",
  "Your routines": "Deine Routinen",
  "New routine": "Neue Routine",
  "Your routines didn't load.": "Deine Routinen wurden nicht geladen.",
  "A routine plays a few tools in a row, with minutes for each.":
    "Eine Routine spielt ein paar Tools nacheinander, mit Minuten für jedes.",
  "Try the 10-minute warm-up": "Probier das 10-Minuten-Aufwärmen",
  "{minutes} min": "{minutes} Min.",
  "{count} steps": { one: "{count} Schritt", other: "{count} Schritte" },
  "Start {routine}": "{routine} starten",
  Start: "Starten",
  "New routine: pick its tools": "Neue Routine: wähle die Tools",
  "Create routine": "Routine erstellen",

  // library/home/YourSetups.tsx
  "Your setups didn't load.": "Deine Setups wurden nicht geladen.",
  'Removed "{name}".': "„{name}“ entfernt.",
  "Couldn't remove the setup. Try again.":
    "Das Setup konnte nicht entfernt werden. Versuch es noch einmal.",
  "Your setups": "Deine Setups",
  "{count} setups": { one: "{count} Setup", other: "{count} Setups" },
  "{tool} · saved {when}": "{tool} · gespeichert {when}",
  'Remove "{name}"': "„{name}“ entfernen",

  // library/home/daily-five.ts
  "Any tempo and time signature, with accents.":
    "Jedes Tempo und jede Taktart, mit Akzenten.",
  "Tune any instrument, or play long tones on a drone.":
    "Stimm jedes Instrument, oder spiel lange Töne zu einem Bordun.",
  "Choose the chords; a band plays them with you.":
    "Wähl die Akkorde, und eine Band spielt sie mit dir.",
  "Name intervals, chords, scales and progressions.":
    "Benenne Intervalle, Akkorde, Skalen und Akkordfolgen.",
  "Record a loop and play over it.": "Nimm einen Loop auf und spiel darüber.",

  // library/template-update.ts
  "{title} (old copy)": "{title} (alte Kopie)",
  "Kept before updating to the latest {title}":
    "Behalten vor dem Update auf die neueste {title}",
  "Updated to the latest {title}": "Auf die neueste {title} aktualisiert",

  // live/EchoNotice.tsx
  "Turn music mode off": "Musikmodus ausschalten",
  "{name} hears an echo of themselves.":
    "{name} hört ein Echo vom eigenen Ton.",
  "The other person hears an echo of themselves.":
    "Die andere Person hört ein Echo vom eigenen Ton.",
  "Your microphone is picking up your speakers. Headphones fix it. Turning music mode off helps most with talking, but can cut off long notes.":
    "Dein Mikrofon nimmt deine Lautsprecher auf. Kopfhörer beheben das. Den Musikmodus auszuschalten hilft vor allem beim Sprechen, kann aber lange Töne abschneiden.",

  // live/LiveRoomPage.tsx
  "Lost the connection to the lesson.":
    "Die Verbindung zur Unterrichtsstunde ist abgebrochen.",
  "What was said after you saved the lesson isn't in it, because you changed its transcript. Copy it from here.":
    "Was nach dem Speichern der Stunde gesagt wurde, fehlt darin, weil du ihr Transkript geändert hast. Kopier es von hier.",
  "Couldn't end the lesson.":
    "Die Unterrichtsstunde konnte nicht beendet werden.",
  "Back to live lessons": "Zurück zu den Live-Stunden",
  "This live lesson doesn't exist. Check the link.":
    "Diese Live-Stunde gibt es nicht. Prüfe den Link.",

  // live/PreCallCheck.tsx
  "The test sound came out of your speakers and into your microphone, so the other person would hear themselves back. Put headphones on and play it again, or turn music mode off.":
    "Der Testton kam aus deinen Lautsprechern und ging in dein Mikrofon, die andere Person würde sich also selbst hören. Setz Kopfhörer auf und spiel ihn noch einmal ab, oder schalte den Musikmodus aus.",
  "Your microphone didn't pick up the test sound, so the other person won't hear themselves back. If you didn't hear it either, turn your volume up.":
    "Dein Mikrofon hat den Testton nicht aufgenommen, die andere Person hört sich also nicht selbst. Falls du ihn auch nicht gehört hast, dreh lauter.",
  "Couldn't tell whether your microphone heard it. Play it again while nothing else is sounding.":
    "Es war nicht zu erkennen, ob dein Mikrofon ihn gehört hat. Spiel ihn noch einmal ab, wenn sonst nichts klingt.",

  // practice/PlayRoutinePage.tsx
  "This device's storage is full, so this practice can't be picked up again after a reload. Save it when you finish.":
    "Der Speicher dieses Geräts ist voll, deshalb lässt sich diese Übungseinheit nach einem Neuladen nicht fortsetzen. Speichere sie, wenn du fertig bist.",
  "Back to the calendar": "Zurück zum Kalender",
  "This routine may have been deleted.":
    "Diese Routine wurde vielleicht gelöscht.",
  "Couldn't save this practice.":
    "Diese Übungseinheit konnte nicht gespeichert werden.",
  "Picked up where you left off.": "Weiter, wo du aufgehört hast.",
  "Start over": "Neu anfangen",
  "Discard this session?": "Diese Sitzung verwerfen?",
  "What you just practiced won't be saved, and it won't count toward your history or your streak.":
    "Was du gerade geübt hast, wird nicht gespeichert und zählt weder für deinen Verlauf noch für deine Serie.",
  Discard: "Verwerfen",
  "Finish without sending": "Ohne Senden beenden",
  "Couldn't load this drill's tool.":
    "Das Tool dieser Übung konnte nicht geladen werden.",

  // practice/RoutinePage.tsx
  'Removed "{title}" from the routine.':
    "„{title}“ wurde aus der Routine entfernt.",
  "A routine holds {count} steps. Take one out before bringing this one back.":
    "Eine Routine hat höchstens {count} Schritte. Nimm erst einen heraus, bevor du diesen zurückholst.",
  "Couldn't delete the routine.": "Die Routine konnte nicht gelöscht werden.",
  "Add steps": "Schritte hinzufügen",
  "Add to the routine": "Zur Routine hinzufügen",

  // practice/RoutinesSection.tsx
  "Couldn't save the routine.": "Die Routine konnte nicht gespeichert werden.",

  // practice/SharePanel.tsx
  "Couldn't share the routine.": "Die Routine konnte nicht geteilt werden.",
  "Couldn't stop sharing.": "Das Teilen konnte nicht beendet werden.",
  "Just “{title}” (has its own link)": "Nur „{title}“ (hat einen eigenen Link)",

  // practice/SharedRoutinePage.tsx
  "Couldn't load the recaps.": "Die Rückblicke konnten nicht geladen werden.",
  "This link doesn't lead to a shared routine. Ask whoever sent it for a new one.":
    "Dieser Link führt zu keiner geteilten Routine. Bitte die Person, die ihn geschickt hat, um einen neuen.",
  "Left out, because its tool isn't published any more: {titles}":
    "Weggelassen, weil das Tool nicht mehr veröffentlicht ist: {titles}",
  "Couldn't add it.": "Hinzufügen fehlgeschlagen.",

  // practice/StepPicker.tsx
  "Everyday tools": "Tools für jeden Tag",
  "More built-in tools": "Weitere eingebaute Tools",
  "Tick the tools to practice, in the order you want them.":
    "Hak die Tools zum Üben an, in der Reihenfolge, die du willst.",
  "Find a tool": "Tool suchen",
  "Find a tool…": "Tool suchen …",
  "No tool called “{query}”.": "Kein Tool namens „{query}“.",
  "{count} tools ticked": {
    one: "{count} Tool angehakt",
    other: "{count} Tools angehakt",
  },
  "Nothing ticked yet": "Noch nichts angehakt",

  // practice/deliver-recap.ts
  "Your practice is saved, but the recap didn't reach {teacher}.":
    "Deine Übungseinheit ist gespeichert, aber der Rückblick ist nicht bei {teacher} angekommen.",
  "Your recap hasn't reached {teacher} yet. It will be sent when this device is back online.":
    "Dein Rückblick ist noch nicht bei {teacher} angekommen. Er wird gesendet, sobald dieses Gerät wieder online ist.",

  // profiles/PostPages.tsx
  "Discover musicians": "Musiker entdecken",
  "This post may have been deleted, or it isn't public.":
    "Dieser Beitrag wurde vielleicht gelöscht oder ist nicht öffentlich.",
  "Couldn't delete the comment.": "Der Kommentar konnte nicht gelöscht werden.",
  "Couldn't delete the post.": "Der Beitrag konnte nicht gelöscht werden.",
  "[Make a public profile](/profile) to comment: its name goes on your comments.":
    "[Lege ein öffentliches Profil an](/profile), um zu kommentieren: Sein Name steht bei deinen Kommentaren.",
  "Couldn't send the comment.": "Kommentar konnte nicht gesendet werden.",
  "Deleted user": "Gelöschter Nutzer",
  "Couldn't save the post.": "Der Beitrag konnte nicht gespeichert werden.",

  // profiles/ProfilePages.tsx
  "No one has the name @{username}.": "Niemand heißt @{username}.",
  "Couldn't save your profile.": "Dein Profil konnte nicht gespeichert werden.",
  "The musicians didn't load.": "Die Musiker wurden nicht geladen.",

  // sandbox/LooperPanel.tsx
  "Looper checking the input": "Looper prüft den Eingang",
  Stop: "Stopp",
  "Looper records in a moment": "Looper nimmt gleich auf",
  "Looper recording": "Looper nimmt auf",
  "Looper overdubbing layer {layer}":
    "Looper nimmt Spur {layer} als Overdub auf",
  empty: "leer",
  waiting: "wartet",
  recording: "nimmt auf",
  overdubbing: "Overdub",
  playing: "spielt",
  stopped: "gestoppt",
  Loop: "Loop",
  "{count} layers": { one: "{count} Spur", other: "{count} Spuren" },
  "half speed": "halbe Geschwindigkeit",
  reversed: "rückwärts",
  "first layer in a moment": "erste Spur gleich",
  "recording the first layer": "erste Spur wird aufgenommen",
  "Stop loop": "Loop stoppen",
  "Clear loop": "Loop löschen",
  "Got it": "Verstanden",

  // sandbox/MarkerList.tsx
  Markers: "Marker",
  "Add marker": "Marker hinzufügen",
  "Mark the intro, verse or solo to jump and loop between them.":
    "Markiere Intro, Strophe oder Solo, um dazwischen zu springen und sie zu loopen.",
  "New name for {name}": "Neuer Name für {name}",
  "Jump to {name} at {time}": "Zu {name} bei {time} springen",
  "Loop {name} to {next}": "{name} bis {next} loopen",
  "Loop {name} to the end": "{name} bis zum Ende loopen",
  "Loop to {next}": "Bis {next} loopen",
  "Loop to the end": "Bis zum Ende loopen",
  "Rename {name}": "{name} umbenennen",
  "Remove {name}": "{name} entfernen",

  // sandbox/MediaPanel.tsx
  "Full mix": "Gesamtmix",
  "band\u0004Bass": "Bässe",
  Middle: "Mitten",
  "band\u0004Treble": "Höhen",
  Vocals: "Gesang",
  Drums: "Schlagzeug",
  "instrument\u0004Bass": "Bass",
  "Other instruments": "Andere Instrumente",
  "Nothing was recorded. Check the microphone and try again.":
    "Es wurde nichts aufgenommen. Prüf das Mikrofon und versuch es noch mal.",
  "This tool plays audio files. Try an MP3, M4A, WAV or OGG.":
    "Dieses Tool spielt Audiodateien ab. Versuch es mit MP3, M4A, WAV oder OGG.",
  "Videos can't be separated yet: open the song as audio.":
    "Videos lassen sich noch nicht trennen: Öffne den Song als Audio.",
  "Songs up to six and a half minutes can be separated.":
    "Songs bis sechseinhalb Minuten lassen sich trennen.",
  "The song couldn't be separated.": "Der Song konnte nicht getrennt werden.",
  "This browser couldn't mix the separated parts.":
    "Dieser Browser konnte die getrennten Spuren nicht mischen.",
  "Press Play to hear the change.": "Drück auf Play, um die Änderung zu hören.",
  "This browser can't transpose or filter this file.":
    "Dieser Browser kann diese Datei nicht transponieren oder filtern.",
  "Press Play to start; the browser needs a click first.":
    "Drück auf Play zum Starten; der Browser braucht zuerst einen Klick.",
  "This part couldn't be saved. Try again.":
    "Diese Stimme konnte nicht gespeichert werden. Versuch es noch einmal.",
  "The tool didn't give a video link.":
    "Das Tool hat keinen Videolink geliefert.",
  "Audio player for this tool": "Audioplayer für dieses Tool",
  "Media player for this tool": "Mediaplayer für dieses Tool",
  "Open a recording to practice with": "Öffne eine Aufnahme zum Üben",
  "Open a song or video to practice with":
    "Öffne einen Song oder ein Video zum Üben",
  "The file stays on this device and plays here, unless you ask to separate its instruments or to write each one apart: then it is sent to Practice Lab's service for that. The tool only sees where it's playing.":
    "Die Datei bleibt auf diesem Gerät und wird hier abgespielt, außer du lässt ihre Instrumente trennen oder jedes einzeln aufschreiben: Dann wird sie dafür an den Dienst von Practice Lab gesendet. Das Tool sieht nur die Abspielposition.",
  "The file stays on this device and plays here; the tool only sees where it's playing.":
    "Die Datei bleibt auf diesem Gerät und wird hier abgespielt; das Tool sieht nur die Abspielposition.",
  Recording: "Aufnahme",
  "This browser can't record a video's sound: that works in Chrome or Edge on a computer. Play the video on another device or speaker and record it with the microphone instead.":
    "Dieser Browser kann den Ton eines Videos nicht aufnehmen: Das geht in Chrome oder Edge auf einem Computer. Spiel das Video stattdessen auf einem anderen Gerät oder Lautsprecher ab und nimm es mit dem Mikrofon auf.",
  "Record with the microphone": "Mit dem Mikrofon aufnehmen",
  "Open another file": "Andere Datei öffnen",
  "Open an audio file": "Audiodatei öffnen",
  "Open a video": "Video öffnen",
  "Open audio or video": "Audio oder Video öffnen",
  "Saved recordings": "Gespeicherte Aufnahmen",
  "Record again": "Neu aufnehmen",
  "Record yourself": "Nimm dich auf",
  "or drop a file here. MP3, M4A, WAV, OGG, FLAC.":
    "oder zieh eine Datei hierher. MP3, M4A, WAV, OGG, FLAC.",
  "or drop a file here. MP3, M4A, WAV, OGG, FLAC, MP4, MOV or WebM.":
    "oder zieh eine Datei hierher. MP3, M4A, WAV, OGG, FLAC, MP4, MOV oder WebM.",
  "player\u0004Pause": "Pause",
  "player\u0004Play": "Abspielen",
  "{count} passes": { one: "{count} Durchgang", other: "{count} Durchgänge" },
  "This browser can't play that file. Try an MP3, M4A, WAV or OGG.":
    "Dieser Browser kann die Datei nicht abspielen. Versuch es mit MP3, M4A, WAV oder OGG.",
  "This browser can't play that file. Try an MP3, M4A, WAV, MP4 or WebM.":
    "Dieser Browser kann die Datei nicht abspielen. Versuch es mit MP3, M4A, WAV, MP4 oder WebM.",
  Position: "Position",
  "{time} of {total}": "{time} von {total}",
  Speed: "Tempo",
  Transpose: "Transponieren",
  "Original key": "Originaltonart",
  "{sign}{count} semitones": {
    one: "{sign}{count} Halbton",
    other: "{sign}{count} Halbtöne",
  },
  Hear: "Hören",
  Mirror: "Spiegeln",
  "Mark A": "A setzen",
  "Mark B": "B setzen",
  Gap: "Pause",
  "{seconds} s": "{seconds} s",
  "Whole file": "Ganze Datei",
  "Speed trainer: {from}% → {to}%, +{step}% a pass":
    "Tempotrainer: {from} % → {to} %, +{step} % pro Durchgang",
  "Stop training": "Training beenden",
  Instruments: "Instrumente",
  "All at full": "Alle voll",
  "Separating the song. This takes about a minute, up to two for a long song; keep this page open.":
    "Der Song wird getrennt. Das dauert etwa eine Minute, bei langen Songs bis zu zwei; lass diese Seite offen.",
  "Separate this song into vocals, drums, bass and the other instruments, to hear or silence each one. For this the song is sent to Practice Lab's separation service, which deletes it as soon as the parts come back. The parts are kept on this device.":
    "Trenne diesen Song in Gesang, Schlagzeug, Bass und die übrigen Instrumente, um jedes einzeln zu hören oder stummzuschalten. Dafür wird der Song an den Trenndienst von Practice Lab gesendet, der ihn löscht, sobald die Spuren zurück sind. Die Spuren bleiben auf diesem Gerät.",
  "Separate the instruments": "Instrumente trennen",
  "Marker {number}": "Marker {number}",
  'Removed the marker "{name}".': "Die Markierung „{name}“ wurde entfernt.",
  "To send the song, press {button} in the player's Instruments.":
    "Um den Song zu senden, drück im Player unter „Instrumente“ auf „{button}“.",
  "{left} of {of} free separations left today.":
    "Heute noch {left} von {of} kostenlosen Trennungen übrig.",
  "{left} of {of} free separations left today without an account.":
    "Ohne Konto heute noch {left} von {of} kostenlosen Trennungen übrig.",

  // sandbox/MicBlocked.tsx
  "Open Settings": "Einstellungen öffnen",

  // sandbox/RecordInputPicker.tsx
  "That input isn't connected. Choose another one (or the built-in microphone) and try again.":
    "Dieser Eingang ist nicht verbunden. Wähle einen anderen (oder das eingebaute Mikrofon) und versuch es noch mal.",
  "Default microphone": "Standardmikrofon",
  "input {number}": "Eingang {number}",
  "Recording from {input}": "Aufnahme von {input}",
  "Takes are recorded from this input. For a guitar, choose your audio interface and the input it's plugged into.":
    "Takes werden von diesem Eingang aufgenommen. Für eine Gitarre wählst du dein Audio-Interface und den Eingang, an dem sie steckt.",
  "Input device": "Eingabegerät",
  "Show inputs": "Eingänge anzeigen",
  "Input channel": "Eingangskanal",
  "All inputs, mixed": "Alle Eingänge, gemischt",
  "Input {number}": "Eingang {number}",
  "Stop checking": "Prüfung beenden",
  "Check input": "Eingang prüfen",
  "Input level": "Eingangspegel",
  "This input has {count} channels, so input {input} isn't there: all inputs are mixed instead.":
    {
      one: "Dieser Eingang hat {count} Kanal, Eingang {input} gibt es also nicht: Stattdessen werden alle Eingänge gemischt.",
      other:
        "Dieser Eingang hat {count} Kanäle, Eingang {input} gibt es also nicht: Stattdessen werden alle Eingänge gemischt.",
    },
  "Too loud: turn down the gain on the interface.":
    "Zu laut: Dreh den Gain am Interface herunter.",
  "Play a few notes: set the gain so the bar moves well but doesn't reach the end.":
    "Spiel ein paar Töne: Stell den Gain so ein, dass sich der Balken gut bewegt, aber das Ende nicht erreicht.",

  // sandbox/RecordingNow.tsx
  "{time} recorded, at most {limit}": "{time} aufgenommen, höchstens {limit}",

  // sandbox/SoundCheck.tsx
  "All set": "Alles bereit",
  "Hold one side to the microphone": "Halte eine Seite ans Mikrofon",
  "Checking your sound": "Dein Ton wird geprüft",
  "Put your headphones back on.": "Setz deine Kopfhörer wieder auf.",
  "Your timing will be judged by what you really hear.":
    "Dein Timing wird daran gemessen, was du wirklich hörst.",
  "On headphones, hold one side right against this device's microphone until this goes away. On speakers, turn the volume up.":
    "Mit Kopfhörern: Halte eine Seite direkt ans Mikrofon dieses Geräts, bis diese Meldung verschwindet. Mit Lautsprechern: Dreh lauter.",
  "You'll hear a few chirps. Stay quiet for a few seconds: nothing to tap.":
    "Du hörst ein paar kurze Pieptöne. Sei ein paar Sekunden still: Du musst nichts tippen.",
  Skip: "Überspringen",
  "Timing uses this device's own figures, which can be a little off.":
    "Das Timing nutzt die Angaben dieses Geräts, die etwas danebenliegen können.",
  Details: "Details",
  "Timing is set for these speakers or headphones.":
    "Das Timing ist auf diese Lautsprecher oder Kopfhörer eingestellt.",
  "Timing hasn't been checked on these speakers or headphones.":
    "Das Timing wurde mit diesen Lautsprechern oder Kopfhörern noch nicht geprüft.",
  "Check again": "Erneut prüfen",
  "Check now": "Jetzt prüfen",
  "Bluetooth headphones play late, often by a quarter of a second. Check them once so your taps are judged fairly.":
    "Bluetooth-Kopfhörer klingen verspätet, oft um eine Viertelsekunde. Prüfe sie einmal, damit dein Tippen fair bewertet wird.",
  "New speakers or headphones? Check them once so your taps are judged fairly.":
    "Neue Lautsprecher oder Kopfhörer? Prüfe sie einmal, damit dein Tippen fair bewertet wird.",

  // sandbox/TakesPanel.tsx
  "That didn't work.": "Das hat nicht geklappt.",
  "Your takes": "Deine Takes",
  "({count}, kept on this device)": "({count}, auf diesem Gerät gespeichert)",
  "Name for {name}": "Name für {name}",
  "{bpm} BPM": "{bpm} BPM",
  "Play {name}": "{name} abspielen",
  "Save {name}": "{name} speichern",
  "Delete {name}": "{name} löschen",
  "Recording starts in a moment": "Aufnahme beginnt gleich",
  "Listening (not kept)": "Hört zu (wird nicht gespeichert)",
  "Recording a take": "Take wird aufgenommen",

  // sandbox/ToolFrame.tsx
  "This tool stopped responding": "Dieses Tool reagiert nicht mehr",
  "This tool tried to leave the sandbox":
    "Dieses Tool hat versucht, die Sandbox zu verlassen",
  "This tool couldn't start": "Dieses Tool konnte nicht starten",
  "Practice Lab is asking to use the microphone. Choose Allow so this tool can hear the notes and beats you play. The sound stays on this device: the tool gets only the notes and beats, never the recording.":
    "Practice Lab möchte das Mikrofon verwenden. Wähle Erlauben, damit dieses Tool die Noten und Schläge hört, die du spielst. Der Ton bleibt auf diesem Gerät: Das Tool erhält nur die Noten und Schläge, nie die Aufnahme.",
  "Your browser is asking to use the microphone. Choose Allow so this tool can hear the notes and beats you play. The sound stays on this device: the tool gets only the notes and beats, never the recording.":
    "Dein Browser möchte das Mikrofon verwenden. Wähle Erlauben, damit dieses Tool die Noten und Schläge hört, die du spielst. Der Ton bleibt auf diesem Gerät: Das Tool erhält nur die Noten und Schläge, nie die Aufnahme.",
  "Open a file in {tool}": "Datei in {tool} öffnen",
  "Reset {title}?": "{title} zurücksetzen?",
  "The tool starts over and forgets everything it saved: scores and streaks, the settings you chose, and what was due for review. Signed in, that clears it on all your devices, not just this one. Recorded takes, loops and what it keeps for you (like saved riffs or scores) stay; delete those in Settings.":
    "Das Tool beginnt von vorn und vergisst alles, was es gespeichert hat: Punktestände und Serien, die gewählten Einstellungen und was zur Wiederholung anstand. Wenn du angemeldet bist, wird das auf allen deinen Geräten gelöscht, nicht nur auf diesem. Aufgenommene Takes, Loops und was es für dich aufbewahrt (etwa gespeicherte Riffs oder Noten) bleiben erhalten; lösche sie in den Einstellungen.",
  Reset: "Zurücksetzen",
  "Listening to the microphone and MIDI": "Hört Mikrofon und MIDI",
  "Listening to the microphone": "Hört das Mikrofon",
  "Listening to MIDI": "Hört MIDI",
  "Stop mic": "Mikrofon stoppen",
  "Stop MIDI": "MIDI stoppen",
  "How to use": "So geht's",
  "Open tuner": "Stimmgerät öffnen",
  "Allow the microphone to record this loop. The sound stays on this device. Choose an audio interface if your guitar is plugged into one.":
    "Erlaube das Mikrofon, um diesen Loop aufzunehmen. Der Ton bleibt auf diesem Gerät. Wähle ein Audiointerface, wenn deine Gitarre an eines angeschlossen ist.",
  "The loop was cleared.": "Der Loop wurde geleert.",
  "Delete “{name}”?": "„{name}“ löschen?",
  "This take will be removed from this device. This can't be undone.":
    "Dieser Take wird von diesem Gerät entfernt. Das lässt sich nicht rückgängig machen.",
  "Restart tool": "Tool neu starten",

  // sandbox/ToolTrouble.tsx
  "This tool hit a problem while starting":
    "Dieses Tool hatte beim Start ein Problem",
  "Part of it may be missing or not work. Press Restart tool to start it again.":
    "Ein Teil fehlt vielleicht oder funktioniert nicht. Tippe auf Tool neu starten, um es noch einmal zu starten.",
  "Some instrument sounds didn't load, so a simpler sound is playing instead. Check your internet connection, then press Restart tool.":
    "Einige Instrumentenklänge wurden nicht geladen, deshalb ist stattdessen ein einfacherer Klang zu hören. Prüfe deine Internetverbindung und tippe dann auf Tool neu starten.",

  // sandbox/TunerDialog.tsx
  Tuner: "Stimmgerät",
  "The tuner couldn't be opened.":
    "Das Stimmgerät konnte nicht geöffnet werden.",

  // sandbox/VideoPanel.tsx
  "{name} practice video": "{name}-Übungsvideo",
  "Exit full page": "Ganzseitige Ansicht beenden",
  "Loading this player connects to {name}.":
    "Beim Laden dieses Players wird eine Verbindung zu {name} hergestellt.",
  "Load {name} video": "{name}-Video laden",
  "Player size": "Playergröße",
  "Show the video across the whole window, with its practice controls under it":
    "Video über das ganze Fenster zeigen, mit den Übungsreglern darunter",
  "Full page": "Ganze Seite",
  "Dismiss video": "Video schließen",

  // sandbox/full-page.tsx
  "Exit full screen": "Vollbild beenden",

  // sandbox/looper-tip.ts
  "Use headphones for clean overdubs: the speaker's sound gets into the microphone.":
    "Nimm Kopfhörer für saubere Overdubs: Der Lautsprecherklang gelangt sonst ins Mikrofon.",
  "Use headphones for clean layers: the microphone hears the speaker.":
    "Nimm Kopfhörer für saubere Spuren: Das Mikrofon hört den Lautsprecher.",

  // sandbox/looper-undo.ts
  "Layer {number} was deleted.": "Spur {number} wurde gelöscht.",

  // sandbox/media-recorder.ts
  "The microphone is blocked here. Allow it in the browser's (or phone's) settings, or open a recording instead.":
    "Das Mikrofon ist hier blockiert. Erlaube es in den Einstellungen des Browsers (oder des Handys), oder öffne stattdessen eine Aufnahme.",
  "No microphone found. Plug one in, or open a recording instead.":
    "Kein Mikrofon gefunden. Schließ eins an oder öffne stattdessen eine Aufnahme.",
  "Couldn't start recording on this device. Open a recording instead.":
    "Die Aufnahme konnte auf diesem Gerät nicht starten. Öffne stattdessen eine Aufnahme.",

  // sandbox/open-handed.ts
  "{tool} didn't open {name}. Press “{button}” there and choose it.":
    "{tool} hat {name} nicht geöffnet. Drücke dort auf „{button}“ und wähle die Datei aus.",

  // sandbox/sound-check.ts
  "The microphone was disconnected.": "Das Mikrofon wurde getrennt.",
  "The microphone couldn't hear the test sound, so nothing was measured.":
    "Das Mikrofon konnte den Testton nicht hören, deshalb wurde nichts gemessen.",

  // sandbox/stems.ts
  "The separation service is busy right now, so your song wasn't separated. This didn't use one of today's songs. Try again in a few minutes.":
    "Der Trenndienst ist gerade ausgelastet, daher wurde dein Song nicht getrennt. Dieser Versuch zählt nicht zu den Songs von heute. Versuche es in ein paar Minuten noch einmal.",

  // sandbox/tool-bar.tsx
  "Full screen": "Vollbild",

  // services/community.ts
  "piano and keys": "Klavier und Keyboards",
  guitar: "Gitarre",
  bass: "Bass",
  voice: "Gesang",
  strings: "Streicher",
  "winds and brass": "Holz- und Blechbläser",
  "drums and percussion": "Schlagzeug und Percussion",
  beginner: "Anfänger",
  intermediate: "Mittelstufe",
  advanced: "Fortgeschritten",
  "This tool can't be published: its file isn't valid or is too big. Open it in the workshop, fix it and try again.":
    "Dieses Tool kann nicht veröffentlicht werden: Die Datei ist ungültig oder zu groß. Öffne es in der Werkstatt, korrigiere es und versuche es noch einmal.",

  // services/delete-account.ts
  "Nothing was deleted. Google needs you to sign in again before your account can be deleted. Try again and finish signing in; if no sign-in window opened, allow pop-ups for this site.":
    "Es wurde nichts gelöscht. Google verlangt, dass du dich erneut anmeldest, bevor dein Konto gelöscht werden kann. Versuch es noch einmal und schließe die Anmeldung ab. Falls sich kein Anmeldefenster geöffnet hat, erlaube Pop-ups für diese Website.",
  "Your account isn't deleted yet: what was in it is gone, but we couldn't refund any unused credit, so the account was kept. Delete your account again to finish. If it keeps failing, use the contact form on the About page.":
    "Dein Konto ist noch nicht gelöscht: Der Inhalt ist entfernt, aber ungenutzte Credits konnten nicht erstattet werden, deshalb wurde das Konto behalten. Lösche dein Konto noch einmal, um es abzuschließen. Wenn es weiterhin nicht klappt, nutze das Kontaktformular auf der Seite „Über uns“.",
  "Your account isn't deleted yet: it took so long that you need to sign in again. Delete your account again to finish.":
    "Dein Konto ist noch nicht gelöscht: Es hat so lange gedauert, dass du dich noch einmal anmelden musst. Lösche dein Konto noch einmal, um es abzuschließen.",
  "Your account isn't deleted yet: some of what's in it couldn't be removed. Check your connection and delete your account again to finish.":
    "Dein Konto ist noch nicht gelöscht: Ein Teil des Inhalts konnte nicht entfernt werden. Prüfe deine Verbindung und lösche dein Konto noch einmal, um es abzuschließen.",

  // services/download.ts
  "{name} couldn't be saved.": "{name} konnte nicht gespeichert werden.",

  // services/keep-data.ts
  "Safari may clear recordings and progress kept on this device after seven days without a visit. To keep them, add Practice Lab to your Home Screen, or sign in so your progress is kept in your account.":
    "Safari kann Aufnahmen und Fortschritt, die auf diesem Gerät gespeichert sind, nach sieben Tagen ohne Besuch löschen. Damit sie erhalten bleiben, füge Practice Lab zum Home-Bildschirm hinzu oder melde dich an, damit dein Fortschritt in deinem Konto gespeichert wird.",
  "This wasn't saved: this device's storage is full or blocked (a private window can block it). Free some space, or sign in to keep your progress in your account.":
    "Das wurde nicht gespeichert: Der Speicher dieses Geräts ist voll oder blockiert (ein privates Fenster kann ihn blockieren). Schaffe Platz oder melde dich an, um deinen Fortschritt in deinem Konto zu speichern.",

  // services/mic-access.ts
  "Settings › Practice Lab › Microphone":
    "Einstellungen › Practice Lab › Mikrofon",
  "Practice Lab doesn't have permission to use the microphone. Turn it on in {setting}, then try again.":
    "Practice Lab hat keine Erlaubnis, das Mikrofon zu verwenden. Schalte es unter {setting} ein und versuche es dann erneut.",
  "Microphone access was blocked. To turn it back on, open the site settings (the icon left of the address) and allow the microphone, then try again.":
    "Der Zugriff auf das Mikrofon wurde blockiert. Um ihn wieder zu aktivieren, öffne die Website-Einstellungen (das Symbol links neben der Adresse), erlaube das Mikrofon und versuche es dann erneut.",

  // services/output-device.ts
  "this device's speaker": "Lautsprecher dieses Geräts",
  "wired headphones": "kabelgebundene Kopfhörer",
  "Bluetooth headphones": "Bluetooth-Kopfhörer",
  "these speakers or headphones": "diese Lautsprecher oder Kopfhörer",

  // services/phone-sound.ts
  "Stopped because the phone needed the sound (a call, Siri or an alarm). Start again when you're ready.":
    "Gestoppt, weil das Telefon den Ton brauchte (ein Anruf, Siri oder ein Wecker). Starte neu, wenn du bereit bist.",
  "Stopped when Practice Lab left the screen: it doesn't listen in the background. Start again when you're ready.":
    "Gestoppt, als Practice Lab den Bildschirm verlassen hat: Im Hintergrund hört es nicht zu. Starte neu, wenn du bereit bist.",

  // services/sign-in-handoff.ts
  "You're signed in here as {name}. Switch to the account you use in the Practice Lab app?":
    "Du bist hier als {name} angemeldet. Zu dem Konto wechseln, das du in der Practice-Lab-App benutzt?",

  // tool/KeepScore.tsx
  "**Sign in to keep your score.** Signed out, it stays only in this browser.":
    "**Melde dich an, um deine Punkte zu behalten.** Abgemeldet bleiben sie nur in diesem Browser.",

  // tool/PermissionBadges.tsx
  "Uses the microphone": "Nutzt das Mikrofon",
  "Uses MIDI keyboards": "Nutzt MIDI-Keyboards",
  "Offers YouTube videos": "Bietet YouTube-Videos",
  "Plays your recordings": "Spielt deine Aufnahmen ab",
  "Offers online videos": "Bietet Online-Videos",
  "Plays your audio and video": "Spielt deine Audio- und Videodateien ab",
  "Offers files to save": "Bietet Dateien zum Speichern",
  "Records takes": "Nimmt Takes auf",
  "The player connects to YouTube when you choose to load it.":
    "Der Player verbindet sich mit YouTube, wenn du ihn laden möchtest.",
  "The player connects to YouTube, TikTok, Facebook or Instagram when you choose to load it.":
    "Der Player verbindet sich mit YouTube, TikTok, Facebook oder Instagram, wenn du ihn laden möchtest.",
  "You open a file on this device; it plays in the app and is never uploaded.":
    "Du öffnest eine Datei auf diesem Gerät; sie wird in der App abgespielt und nie hochgeladen.",
  "You open a file on this device; it plays in the app. It stays on this device unless you ask to separate a song's instruments or to write each one apart: then the song is sent to Practice Lab's service for that.":
    "Du öffnest eine Datei auf diesem Gerät; sie wird in der App abgespielt. Sie bleibt auf diesem Gerät, außer du lässt die Instrumente eines Songs trennen oder jedes einzeln aufschreiben: Dann wird der Song dafür an den Dienst von Practice Lab gesendet.",
  "A file is saved only when you press Save. For a tool that isn't Practice Lab's own, the app asks first and names the file and its kind.":
    "Eine Datei wird nur gespeichert, wenn du auf „Speichern“ tippst. Bei einem Tool, das nicht von Practice Lab ist, fragt die App vorher und nennt Dateiname und -art.",
  "The app records and shows a red indicator while it does; takes stay on this device.":
    "Die App nimmt auf und zeigt dabei eine rote Anzeige; Takes bleiben auf diesem Gerät.",
  "The app listens for the tool and sends it only musical events, never audio.":
    "Die App hört für das Tool zu und schickt ihm nur musikalische Ereignisse, nie Audio.",

  // tool/SaveSetup.tsx
  'Saved "{name}" in your Library.':
    "„{name}“ ist in deiner Bibliothek gespeichert.",
  "Couldn't save the setup: {why}":
    "Das Setup konnte nicht gespeichert werden: {why}",
  "Save setup": "Setup speichern",
  "Open the tool without it": "Tool ohne Setup öffnen",
  "That setup isn't in your Library any more, so the tool opened as you last left it.":
    "Dieses Setup ist nicht mehr in deiner Bibliothek, darum öffnet sich das Tool so, wie du es verlassen hast.",
  "Couldn't rename the setup: {why}":
    "Das Setup konnte nicht umbenannt werden: {why}",
  Setup: "Setup",
  "Setup name": "Name des Setups",

  // tool/SettingsLink.tsx
  "Use my own settings": "Meine eigenen Einstellungen verwenden",
  "Opened with shared settings": "Mit geteilten Einstellungen geöffnet",
  Link: "Link",
  "Choose settings for the link": "Einstellungen für den Link wählen",
  "These start from the tool's usual settings, not what you have set in it now.":
    "Ausgangspunkt sind die üblichen Einstellungen des Tools, nicht deine aktuellen.",
  "Whoever opens the link starts the tool with these settings, and can switch back to their own.":
    "Wer den Link öffnet, startet das Tool mit diesen Einstellungen und kann zu den eigenen zurückwechseln.",
  "Share…": "Teilen…",
  "Couldn't copy. Select the link above and copy it.":
    "Kopieren nicht möglich. Markiere den Link oben und kopier ihn.",

  // tool/TemplateUpdateBar.tsx
  "Updated to the latest {title}. Your copy as it was is kept as {copy}.":
    "Auf die neueste Version von {title} aktualisiert. Deine bisherige Kopie bleibt als {copy} erhalten.",
  "**Your copy may have your own changes.** Updating swaps them for the latest {title}. Your settings and saved progress stay.":
    "**Deine Kopie enthält vielleicht eigene Änderungen.** Beim Aktualisieren werden sie durch die neueste Version von {title} ersetzt. Deine Einstellungen und dein gespeicherter Fortschritt bleiben.",
  "Update and keep my old copy": "Aktualisieren und alte Kopie behalten",
  "Update without keeping it": "Aktualisieren ohne sie zu behalten",
  "Update to the latest version": "Auf die neueste Version aktualisieren",
  "The update didn't work. Check your connection and try again.":
    "Die Aktualisierung hat nicht geklappt. Prüfe deine Verbindung und versuch es erneut.",
  "{title} has improved since you saved this copy.":
    "{title} wurde verbessert, seit du diese Kopie gespeichert hast.",

  // tool/ToolAbout.tsx
  "About this tool": "Über dieses Tool",

  // tool/ToolIntro.tsx
  "Microphone: the app listens on this device and passes the tool only pitch, note timing and level, never audio. Nothing is recorded or uploaded, and your browser asks first.":
    "Mikrofon: Die App hört auf diesem Gerät zu und gibt dem Tool nur Tonhöhe, Timing der Noten und Lautstärke weiter, nie Audio. Nichts wird aufgenommen oder hochgeladen, und dein Browser fragt vorher.",
  "MIDI: notes from a connected keyboard or controller go to the tool. They stay on this device, and your browser asks first.":
    "MIDI: Noten von einem angeschlossenen Keyboard oder Controller gehen an das Tool. Sie bleiben auf diesem Gerät, und dein Browser fragt vorher.",
  "YouTube: nothing loads until you choose a video. Then the player connects to YouTube, which sees that request like any embedded video.":
    "YouTube: Nichts wird geladen, bis du ein Video wählst. Dann verbindet sich der Player mit YouTube, das diese Anfrage wie bei jedem eingebetteten Video sieht.",
  "Your audio: you choose a recording on this device; the app plays it and the tool sees only where it's playing and a rough waveform, never the file.":
    "Dein Audio: Du wählst eine Aufnahme auf diesem Gerät; die App spielt sie ab, und das Tool sieht nur die Wiedergabeposition und eine grobe Wellenform, nie die Datei.",
  "Online video: nothing loads until you choose to. Then the player connects to the video's site (YouTube, TikTok, Facebook or Instagram), which sees that request like any embedded video. Nothing is downloaded.":
    "Online-Video: Nichts wird geladen, bis du es auswählst. Dann verbindet sich der Player mit der Website des Videos (YouTube, TikTok, Facebook oder Instagram), die diese Anfrage wie bei jedem eingebetteten Video sieht. Nichts wird heruntergeladen.",
  "Your audio and video: you open a file on this device; the app plays it and the tool sees only where it's playing and a rough waveform, never the file. It stays on this device unless you ask to separate a song's instruments or to write each one apart: then the song is sent to Practice Lab's service for that.":
    "Deine Audio- und Videodateien: Du öffnest eine Datei auf diesem Gerät; die App spielt sie ab, und das Tool sieht nur die Wiedergabeposition und eine grobe Wellenform, nie die Datei. Sie bleibt auf diesem Gerät, außer du lässt die Instrumente eines Songs trennen oder jedes einzeln aufschreiben: Dann wird der Song dafür an den Dienst von Practice Lab gesendet.",
  "Saving files: the tool can offer a file it made (a MIDI file, a recording of its sound, a chart or a log). It is saved to this device only when you press Save: in Practice Lab's own tools that press is enough, and for any other tool the app asks you first. Nothing is uploaded.":
    "Dateien speichern: Das Tool kann eine Datei anbieten, die es erstellt hat (eine MIDI-Datei, eine Aufnahme seines Klangs, ein Diagramm oder ein Protokoll). Sie wird nur auf diesem Gerät gespeichert, wenn du auf „Speichern“ tippst: Bei den eigenen Tools von Practice Lab genügt das, bei jedem anderen Tool fragt die App vorher. Nichts wird hochgeladen.",
  "Recording takes: when you press record, the app records you and shows a red Recording sign with Stop. Takes stay on this device, listed under the tool, where you can play, rename, save or delete them; the tool never gets the sound and nothing is uploaded.":
    "Takes aufnehmen: Wenn du auf Aufnehmen tippst, nimmt die App dich auf und zeigt ein rotes Aufnahme-Zeichen mit Stopp. Takes bleiben auf diesem Gerät, aufgelistet unter dem Tool, wo du sie abspielen, umbenennen, speichern oder löschen kannst; das Tool bekommt den Ton nie, und nichts wird hochgeladen.",
  "How to practice": "So übst du",
  "What this tool uses": "Was dieses Tool nutzt",

  // tool/ToolMenu.tsx
  "More actions": "Weitere Aktionen",

  // tool/ToolPage.tsx
  "Tool | Practice Lab": "Tool | Practice Lab",
  "A practice tool in your library.": "Ein Übe-Tool in deiner Bibliothek.",
  "This tool is in your library, so the link opens it only for you. To share it, publish it to the community.":
    "Dieses Tool ist in deiner Bibliothek, der Link öffnet es also nur für dich. Um es zu teilen, veröffentliche es in der Community.",
  '"{title}" is in Recently deleted': "„{title}“ ist unter „Kürzlich gelöscht“",
  "You deleted it {when}. Restore it to use it again, or find it under [Recently deleted](/tools#recently-deleted) in your library.":
    "Du hast es {when} gelöscht. Stell es wieder her, um es weiter zu nutzen, oder finde es in deiner Bibliothek unter [Kürzlich gelöscht](/tools#recently-deleted).",
  "Couldn't restore it.": "Wiederherstellen fehlgeschlagen.",
  "Restoring…": "Wird wiederhergestellt…",
  "This tool may have been deleted.": "Dieses Tool wurde vielleicht gelöscht.",
  "{category} · Template": "{category} · Vorlage",
  "{category} · saved {when}": "{category} · gespeichert {when}",

  // tool/ToolPageLayout.tsx
  "Customize with AI": "Mit KI anpassen",
  "Previous tool": "Vorheriges Tool",
  "Next tool": "Nächstes Tool",

  // tool/add-template.ts
  "Added from Templates": "Aus den Vorlagen hinzugefügt",

  // tool/useDeleteTool.tsx
  "Couldn't delete it": "Löschen nicht möglich",
  OK: "OK",
  'Delete "{title}"?': "„{title}“ löschen?",
  "It moves to **Recently deleted** in your library, with its saved progress. You can restore it there for {count} days; after that it's gone for good.":
    "Es landet mit seinem gespeicherten Fortschritt unter **Kürzlich gelöscht** in deiner Bibliothek. Dort kannst du es {count} Tage lang wiederherstellen; danach ist es endgültig weg.",
  "**It's published to the community.** Deleting it takes it out of the community now. Restoring it later won't publish it again; ratings stay attached in case you do. Copies other people added stay theirs.":
    "**Es ist in der Community veröffentlicht.** Beim Löschen verschwindet es sofort aus der Community. Ein späteres Wiederherstellen veröffentlicht es nicht erneut; die Bewertungen bleiben für den Fall erhalten. Kopien, die andere hinzugefügt haben, gehören weiter ihnen.",
  "Delete and unpublish": "Löschen und Veröffentlichung zurücknehmen",
  'Deleted "{title}". It\'s in Recently deleted.':
    "„{title}“ wurde gelöscht. Es liegt unter „Kürzlich gelöscht“.",

  // ui/DataGrid.tsx
  "Loading table…": "Tabelle wird geladen…",

  // ui/DataGridImpl.tsx
  "Search {what}": "{what} durchsuchen",

  // ui/Dictation.tsx
  "Allow the microphone for this site to speak instead of typing.":
    "Erlaube das Mikrofon für diese Seite, um zu sprechen statt zu tippen.",
  "No microphone was found.": "Kein Mikrofon gefunden.",
  "Speech needs an internet connection in this browser.":
    "Spracheingabe braucht in diesem Browser eine Internetverbindung.",
  "Couldn't hear that. Try again.":
    "Das war nicht zu verstehen. Versuch es noch einmal.",
  "Couldn't start the microphone. Try again.":
    "Das Mikrofon ließ sich nicht starten. Versuch es noch einmal.",
  "Stop listening": "Zuhören beenden",
  "Speak instead of typing": "Sprechen statt tippen",

  // ui/PageHeader.tsx
  Breadcrumb: "Brotkrümelnavigation",

  // videos/PlaylistLibrary.tsx
  "Couldn't update the playlist.":
    "Die Playlist konnte nicht aktualisiert werden.",
  "Delete this playlist?": "Diese Playlist löschen?",
  "Delete {title} everywhere it’s linked. Videos saved individually will stay available.":
    "Löscht {title} überall, wo sie verknüpft ist. Einzeln gespeicherte Videos bleiben verfügbar.",
  "Delete playlist": "Playlist löschen",
  Playlists: "Playlists",
  "New playlist": "Neue Playlist",
  "Couldn't load your playlists.":
    "Deine Playlists konnten nicht geladen werden.",
  "Loading playlists…": "Playlists werden geladen…",
  "Playlist name": "Name der Playlist",
  "Create playlist": "Playlist erstellen",
  "No playlists yet.": "Noch keine Playlists.",
  "{count} videos": { one: "{count} Video", other: "{count} Videos" },
  "Done editing": "Fertig",
  "Edit playlist": "Playlist bearbeiten",
  "Rename playlist": "Playlist umbenennen",
  "Save name": "Namen speichern",
  "Add to playlist": "Zur Playlist hinzufügen",
  "Paste a YouTube link": "YouTube-Link einfügen",
  "This playlist holds the maximum of {count} videos.":
    "Diese Playlist hat schon die Höchstzahl von {count} Videos.",
  "Play playlist": "Playlist abspielen",
  "Playlist videos": "Videos der Playlist",
  "Move {title} up": "{title} nach oben",
  "Move {title} down": "{title} nach unten",
  "Remove {title} from playlist": "{title} aus der Playlist entfernen",

  // videos/VideoForms.tsx
  "Video title (optional)": "Videotitel (optional)",
  "Save to": "Speichern in",
  "Save video link": "Videolink speichern",
  "No other saved videos to add.":
    "Keine weiteren gespeicherten Videos zum Hinzufügen.",
  "Saved video": "Gespeichertes Video",
  "Choose a video": "Video wählen",

  // videos/VideoResources.tsx
  "Couldn't update the lesson. Try again.":
    "Die Unterrichtsstunde konnte nicht aktualisiert werden. Versuch es noch einmal.",
  "Couldn't update the routine. Try again.":
    "Die Routine konnte nicht aktualisiert werden. Versuch es noch einmal.",
  "Video saved to the playlist.": "Video in der Playlist gespeichert.",
  "This lesson can hold up to {count} videos.":
    "Diese Unterrichtsstunde fasst bis zu {count} Videos.",
  "This routine can hold up to {count} videos.":
    "Diese Routine fasst bis zu {count} Videos.",
  "This video is already on the lesson.":
    "Dieses Video ist schon in der Unterrichtsstunde.",
  "This video is already on the routine.":
    "Dieses Video ist schon in der Routine.",
  "YouTube videos": "YouTube-Videos",
  "Add a saved video": "Gespeichertes Video hinzufügen",
  "Link a playlist": "Playlist verknüpfen",
  "This lesson": "Diese Unterrichtsstunde",
  "This routine": "Diese Routine",
  "Couldn't load your saved videos.":
    "Deine gespeicherten Videos konnten nicht geladen werden.",
  "Add to lesson": "Zur Unterrichtsstunde hinzufügen",
  "Add to routine": "Zur Routine hinzufügen",
  "All your playlists are linked here.":
    "Alle deine Playlists sind hier schon verknüpft.",
  "Create a playlist in the YouTube library first.":
    "Erstelle zuerst eine Playlist in der YouTube-Bibliothek.",
  "The playlist limit has been reached.":
    "Die Höchstzahl an Playlists ist erreicht.",
  "Playlist linked to the lesson.":
    "Playlist mit der Unterrichtsstunde verknüpft.",
  "Playlist linked to the routine.": "Playlist mit der Routine verknüpft.",
  Playlist: "Playlist",
  "Choose a playlist": "Playlist wählen",
  "Link to lesson": "Mit Unterrichtsstunde verknüpfen",
  "Link to routine": "Mit Routine verknüpfen",
  "No videos attached.": "Keine Videos angehängt.",
  "Individual videos": "Einzelne Videos",
  "Video removed from the lesson.": "Video aus der Unterrichtsstunde entfernt.",
  "Video removed from the routine.": "Video aus der Routine entfernt.",
  "Remove from lesson": "Aus der Unterrichtsstunde entfernen",
  "Remove from routine": "Aus der Routine entfernen",
  "Linked playlists": "Verknüpfte Playlists",
  "Playlist unavailable": "Playlist nicht verfügbar",
  "Playlist unlinked from the lesson.":
    "Playlist von der Unterrichtsstunde getrennt.",
  "Playlist unlinked from the routine.": "Playlist von der Routine getrennt.",
  "Unlink playlist": "Playlist trennen",
  "This playlist is empty.": "Diese Playlist ist leer.",

  // videos/YouTubePlayer.tsx
  "{index} of {total}": "{index} von {total}",
  "Going to the next video…": "Weiter zum nächsten Video…",
  "Previous video": "Vorheriges Video",
  "Next video": "Nächstes Video",
  "Auto-advance": "Automatisch weiter",
  "Watch on YouTube": "Auf YouTube ansehen",

  // workshop/AiBar.tsx
  "Request and plan": "Anfrage und Plan",

  // workshop/ModelPicker.tsx
  "Search models": "Modelle suchen",
  "Use {id}": "{id} verwenden",
  "No model matches.": "Kein Modell passt.",

  // workshop/PromptPictures.tsx
  "That isn't a picture.": "Das ist kein Bild.",
  "Picture {number} for the AI": "Bild {number} für die KI",
  "Remove picture {number}": "Bild {number} entfernen",
  "Add another picture": "Noch ein Bild hinzufügen",
  "Add a picture": "Bild hinzufügen",
  "Paste a picture of a tool into the box. The AI can see it.":
    "Füg ein Bild eines Tools ins Feld ein. Die KI kann es sehen.",

  // workshop/WorkshopPage.tsx
  "Describe a change": "Änderung beschreiben",

  // workshop/model-choices.ts
  "Auto: picks a model for each request":
    "Auto: wählt für jede Anfrage ein Modell",

  // workshop/model-guide.ts
  "Best quality": "Beste Qualität",
  Fastest: "Am schnellsten",
  "Strong all-rounder": "Starker Allrounder",
  Cheapest: "Am günstigsten",
  Balanced: "Ausgewogen",
  "Small and cheap": "Klein und günstig",
  "Newest Opus": "Neuestes Opus",
  Premium: "Premium",
  Alternative: "Alternative",
  "New · open weights": "Neu · offene Gewichte",
  "Strong, cheap input": "Stark, günstige Eingabe",
  "Lower cost": "Günstiger",

  // workshop/prompt-images.ts
  "Couldn't read that picture. Try a JPEG or PNG screenshot.":
    "Das Bild konnte nicht gelesen werden. Versuch es mit einem Screenshot als JPEG oder PNG.",
  "That picture is too large. Try a smaller one.":
    "Das Bild ist zu groß. Versuch es mit einem kleineren.",
  "You can attach up to 3 pictures. Remove one to add another.":
    "Du kannst bis zu 3 Bilder anhängen. Entferne eins, um ein anderes hinzuzufügen.",

  // workshop/useGeneration.ts
  "“{title}” is ready. It's in Your tools.":
    "„{title}“ ist fertig. Du findest es unter Deine Tools.",

  // library/site-meta.ts
  "Practice Lab Music · Metronome, Tuner and Practice Tools":
    "Practice Lab Music · Metronom, Stimmgerät und Übe-Tools",
  "Start practicing in one press: a free metronome, tuner, chord play-along and looper, with no account. When nothing fits, describe a tool and AI builds it.":
    "Fang mit einem Tipp an zu üben: kostenloses Metronom, Stimmgerät, Akkord-Begleitung und Looper, ohne Konto. Passt nichts, beschreib ein Tool, und die KI erstellt es.",
  "Practice Lab Music · Music Practice Tools":
    "Practice Lab Music · Übe-Tools für Musik",
  "Free metronomes, ear trainers, rhythm and reading drills, plus practice tools shared by the community.":
    "Kostenlose Metronome, Gehörbildungstrainer, Rhythmus- und Leseübungen sowie Übe-Tools aus der Community.",
  "Free Music Practice Templates · Practice Lab Music":
    "Kostenlose Übevorlagen für Musik · Practice Lab Music",
  "Browse free metronomes, ear trainers, rhythm and sight-reading drills, tuners and play-alongs. Open any tool in your browser without an account.":
    "Entdecke kostenlose Metronome, Gehörbildungstrainer, Rhythmus- und Blattspielübungen, Stimmgeräte und Play-Alongs. Öffne jedes Tool ohne Konto im Browser.",

  // library/seo.ts
  Metronome: "Metronom",
  "Play-along": "Mitspielen",
  Rhythm: "Rhythmus",
  "Ear training": "Gehörbildung",
  Technique: "Technik",
  "Sight-reading": "Blattspiel",
  Theory: "Theorie",
  Pitch: "Tonhöhe",
  "Chords and harmony": "Akkorde und Harmonie",
  "Reading music": "Noten lesen",
  Guitar: "Gitarre",
  "Piano and keyboard": "Klavier und Keyboard",
  Intonation: "Intonation",
  "Practice habits": "Übegewohnheiten",
  "Loop a Video Lick or Transcribe by Ear":
    "Video-Lick loopen oder nach Gehör transkribieren",
  "Play it, get the chords: record yourself or open a song for a chord chart with key and tempo. Or loop a lick from a YouTube, TikTok or Facebook video.":
    "Spiel es und erhalte die Akkorde: Nimm dich auf oder öffne einen Song für ein Akkordblatt mit Tonart und Tempo. Oder loope einen Lick aus einem YouTube-, TikTok- oder Facebook-Video.",
  "Learning a lick or groove you found online. Repeating one short passage until it's clean builds accuracy faster than playing the whole clip. With your own recording it's ear training with real music: transcribing builds your ear, vocabulary and feel faster than drills alone.":
    "Einen Lick oder Groove lernen, den du online gefunden hast. Eine kurze Stelle zu wiederholen, bis sie sauber klingt, bringt schneller Genauigkeit, als den ganzen Clip zu spielen. Mit deiner eigenen Aufnahme ist es Gehörbildung mit echter Musik: Transkribieren schult Gehör, Vokabular und Feeling schneller als reine Übungen.",
  "Pick a short YouTube phrase. Use Mark start just before the first note and Mark end just after the last. Play along, counting a clean rep only when you get both the notes and the timing right.":
    "Such dir eine kurze Phrase auf YouTube aus. Setz mit „Mark start“ den Anfang kurz vor der ersten Note und mit „Mark end“ das Ende kurz nach der letzten. Spiel mit und zähl eine Wiederholung nur als sauber, wenn Töne und Timing stimmen.",
  "Paste a video link or choose My recording to open a file.":
    "Füge einen Videolink ein oder wähle „My recording“, um eine Datei zu öffnen.",
  "Loop a Video or Transcribe by Ear":
    "Video loopen oder nach Gehör transkribieren",
  "Online Metronome – Any Time Signature, Free":
    "Online-Metronom – jede Taktart, kostenlos",
  "A free online metronome that can go silent for whole bars or drop beats at random, with tap tempo, 1/4 to 12/8, groove patterns and a speed trainer.":
    "Ein kostenloses Online-Metronom, das ganze Takte schweigen oder zufällig Schläge auslassen kann, mit Tap-Tempo, 1/4 bis 12/8, Groove-Mustern und Tempotrainer.",
  "Steady time at any tempo and in any meter. Hear the beat you count, with the subdivisions between, and silence beats or whole bars to practise feeling the time rather than hearing every click.":
    "Stabiles Timing in jedem Tempo und jeder Taktart. Hör den Schlag, den du zählst, mit den Unterteilungen dazwischen, und schalte Schläge oder ganze Takte stumm, um das Timing zu fühlen, statt jeden Klick zu hören.",
  "Set 4/4 at 70 BPM. Count “one, two, three, four” and clap on two and four. Once that feels steady, keep clapping and say the numbers silently.":
    "Stell 4/4 bei 70 BPM ein. Zähl „eins, zwei, drei, vier“ und klatsch auf zwei und vier. Wenn das stabil ist, klatsch weiter und zähl nur noch im Kopf.",
  "Press Play and count one beat per click.":
    "Tippe auf „Play“ und zähl einen Schlag pro Klick.",
  "Online Metronome with Silent Bars": "Online-Metronom mit stillen Takten",
  "Metronome with Silent Bars – Timing Trainer":
    "Metronom mit stillen Takten – Timing-Trainer",
  "Keep time through two bars of silence and see where you land when the click comes back. Offbeat and three-tempo drills too. Free, no account needed.":
    "Halt das Timing über zwei stille Takte und sieh, wo du landest, wenn der Klick zurückkommt. Dazu Offbeat- und Drei-Tempo-Übungen. Kostenlos, ohne Konto.",
  "Steady internal time. When the click drops out, keep playing and listen for whether you arrive early, late or in time when it returns. An optional tempo ramp helps you work up to a target speed. Two more drills: hold the beat while the click moves to the offbeats, and play one phrase at three shuffled tempos.":
    "Ein stabiles inneres Timing. Wenn der Klick aussetzt, spiel weiter und hör, ob du bei seiner Rückkehr zu früh, zu spät oder genau richtig bist. Eine optionale Temposteigerung hilft dir, ein Zieltempo zu erreichen. Zwei weitere Übungen: den Schlag halten, während der Klick auf die Offbeats wandert, und eine Phrase in drei gemischten Tempi spielen.",
  "Try two bars with the click and two without at 70 BPM. Tap the pad on every beat after the count-in. If you come back early, give each beat a little more space on the next pass.":
    "Probier zwei Takte mit Klick und zwei ohne bei 70 BPM. Tippe nach dem Einzähler auf jeden Schlag auf das Pad. Wenn du zu früh zurückkommst, lass jedem Schlag beim nächsten Durchgang etwas mehr Raum.",
  "In Silent bars, press Play and keep tapping when the clicks stop.":
    "Tippe unter „Silent bars“ auf „Play“ und tippe weiter, wenn die Klicks aufhören.",
  "Metronome with Silent Bars": "Metronom mit stillen Takten",
  "Chord Progression Play-Along with Bass and Drums":
    "Akkordfolgen mitspielen mit Bass und Schlagzeug",
  "Build any chord progression by pressing notes and play along with a band, see each chord's shape on guitar, ukulele or piano, or improvise in all 12 keys.":
    "Bau eine beliebige Akkordfolge, indem du Töne drückst, und spiel mit einer Band, sieh jede Akkordform auf Gitarre, Ukulele oder Klavier oder improvisiere in allen 12 Tonarten.",
  "Clean chord changes in time, and improvising in every key. Seeing the next chord ahead and hearing a band keeps you changing on the downbeat; the chord shapes, chosen so your fingers move as little as possible, show a playable voicing for each chord, and the scale for each chord shows which notes to solo with.":
    "Saubere Akkordwechsel im Timing und Improvisieren in jeder Tonart. Wenn du den nächsten Akkord vorab siehst und eine Band hörst, wechselst du auf der Eins; die Akkordformen, so gewählt, dass sich deine Finger möglichst wenig bewegen, zeigen für jeden Akkord ein spielbares Voicing, und die Skala zu jedem Akkord zeigt, welche Töne du fürs Solo nutzen kannst.",
  "Under Ready-made, choose Pop I–V–vi–IV in C. Play C, G, Am and F once each, counting four beats per chord. Press Loop bars, then the G bar and the Am bar, to repeat just that change.":
    "Wähle unter „Ready-made“ „Pop I–V–vi–IV in C“. Spiel C, G, Am und F je einmal und zähl vier Schläge pro Akkord. Drücke „Loop bars“, dann auf den G-Takt und den Am-Takt, um nur diesen Wechsel zu loopen.",
  "Press Play and change chords as each new bar lights up.":
    "Tippe auf „Play“ und wechsle den Akkord, wenn jeder neue Takt aufleuchtet.",
  "Chord Progression Play-Along": "Akkordfolgen mitspielen",
  "Online Drum Machine for Practice – 16-Step Grooves":
    "Online-Drumcomputer zum Üben – Grooves mit 16 Schritten",
  "A free 16-step drum machine to practice along with. Start from a preset groove, make it up to four bars long, edit the steps, add swing and accents.":
    "Ein kostenloser 16-Schritt-Drumcomputer zum Mitspielen. Starte mit einem fertigen Groove, mach ihn bis zu vier Takte lang, bearbeite die Schritte, füge Swing und Akzente hinzu.",
  "Playing in the pocket with a groove instead of a bare click, and hearing how kick, snare and hi-hat patterns shape a feel.":
    "Mit einem Groove statt einem nackten Klick in der Pocket spielen und hören, wie Kick-, Snare- und Hi-Hat-Patterns das Feeling prägen.",
  "Start with the rock groove. Listen for the snare on beats two and four. Add a kick just before beat three and listen for how it changes the feel. Tap the same step again to accent it or turn it off.":
    "Starte mit dem Rock-Groove. Hör auf die Snare auf zwei und vier. Füge kurz vor drei eine Kick hinzu und hör, wie sich das Feeling ändert. Tippe denselben Schritt erneut an, um ihn zu betonen oder auszuschalten.",
  "Press Play, then tap a square to change the beat.":
    "Tippe auf „Play“ und dann auf ein Feld, um den Beat zu ändern.",
  "Online Drum Machine for Practice": "Online-Drumcomputer zum Üben",
  "Rhythm Reading Practice with Timing Feedback":
    "Rhythmuslesen mit Timing-Feedback",
  "Read a one-bar rhythm, hear it once, then tap, clap or play it with the click. Every note is scored in milliseconds, early or late.":
    "Lies einen eintaktigen Rhythmus, hör ihn einmal und tippe, klatsche oder spiel ihn dann mit dem Klick. Jede Note wird in Millisekunden bewertet, zu früh oder zu spät.",
  "Reading rhythms and placing every note accurately. The millisecond feedback shows whether you rush or drag, and on which notes.":
    "Rhythmen lesen und jede Note genau setzen. Das Millisekunden-Feedback zeigt, ob du eilst oder schleppst, und bei welchen Noten.",
  "Choose Eighths from the music menu. Count “one and two and three and four and” and tap only on the written notes. In bar two, tap twice on beat two. Choose Hear your timing to compare your taps with the score.":
    "Wähle „Eighths“ im Musikmenü. Zähl „eins und zwei und drei und vier und“ und tippe nur auf die notierten Noten. Im zweiten Takt tippst du auf Schlag zwei zweimal. Wähle „Hear your timing“, um deine Taps mit den Noten zu vergleichen.",
  "Press Play and tap along with the warm-up bar. Keep going for four more bars.":
    "Tippe auf „Play“ und tippe beim Aufwärmtakt mit. Mach vier weitere Takte weiter.",
  "Press Start, read ahead, then tap the notes after the count-in.":
    "Tippe auf „Start“, lies voraus und tippe die Noten nach dem Einzähler.",
  "Rhythm Reading with Timing Feedback": "Rhythmuslesen mit Timing-Feedback",
  "Ear Training: Intervals, Chords, Scales and Progressions":
    "Gehörbildung: Intervalle, Akkorde, Skalen und Akkordfolgen",
  "Free ear training: name intervals, chord qualities, scales and modes, or a chord progression a band loops. Each tracks your accuracy.":
    "Kostenlose Gehörbildung: Bestimme Intervalle, Akkordarten, Skalen und Modi oder eine Akkordfolge, die eine Band im Loop spielt. Jede Übung verfolgt deine Trefferquote.",
  "Hearing intervals, chord qualities, scales and progressions, the foundation for playing by ear, transcribing and singing in tune.":
    "Intervalle, Akkordarten, Skalen und Akkordfolgen hören: die Grundlage, um nach Gehör zu spielen, zu transkribieren und sauber zu singen.",
  "Sing the two notes back before answering. Try singing from C up to F for a fourth, C up to G for a fifth, or C to the next C for an octave. Press Replay to check the jump.":
    "Sing die beiden Töne nach, bevor du antwortest. Sing zum Beispiel von C hinauf zu F für eine Quarte, von C zu G für eine Quinte oder von C zum nächsten C für eine Oktave. Tippe auf „Replay“, um den Sprung zu prüfen.",
  "In Intervals, press Start and name the distance between the notes.":
    "Tippe unter „Intervals“ auf „Start“ und bestimme den Abstand zwischen den Tönen.",
  "Interval and Chord Ear Training": "Gehörbildung für Intervalle und Akkorde",
  "Vocal Warm-Ups in Your Range – Sirens, Scales, Lip Trills":
    "Stimmwarm-ups in deinem Umfang – Sirenen, Tonleitern, Lippen-Triller",
  "Sirens, five-note scales and lip trills played in your comfortable range, a half step higher each time up to the top and back down. Find your range by singing.":
    "Sirenen, fünftönige Tonleitern und Lippen-Triller in deinem bequemen Umfang, jedes Mal einen Halbton höher bis nach oben und wieder zurück. Finde deinen Umfang, indem du singst.",
  "A voice that's warm and free before you sing: smooth register changes, an easy top, and patterns that stay where your voice is comfortable.":
    "Eine warme, freie Stimme, bevor du singst: weiche Registerwechsel, eine leichte Höhe und Muster, die dort bleiben, wo deine Stimme sich wohlfühlt.",
  "Try the lip trill. Listen to the five notes, then follow the piano up and back down with a steady stream of air. Stop or lower the top note if it feels strained.":
    "Probier den Lippen-Triller. Hör die fünf Töne und folge dem Klavier nach oben und wieder nach unten, mit einem gleichmäßigen Luftstrom. Stopp oder senk den höchsten Ton, wenn er sich angespannt anfühlt.",
  "Set a comfortable range, choose an exercise and press Start.":
    "Stell einen bequemen Umfang ein, wähl eine Übung und tippe auf „Start“.",
  "Vocal Warm-Ups in Your Range": "Stimmwarm-ups in deinem Umfang",
  "Chromatic Tuner and Tuning Drone": "Chromatischer Tuner und Bordun",
  "Tune guitar, bass, ukulele, strings or winds in cents with a steady needle, or play long tones against a drone tuned pure. Concert pitch from 415 to 466 Hz.":
    "Stimm Gitarre, Bass, Ukulele, Streicher oder Bläser in Cent mit einer ruhigen Nadel, oder spiel lange Töne gegen einen rein gestimmten Bordun. Kammerton von 415 bis 466 Hz.",
  "Landing on the pitch, whether that's an open string or any note: a steady needle shows the last little turn of the peg. The Drone trains playing in tune by listening, not looking: against it you hear the slow beating when you're slightly off, and adjust until it disappears.":
    "Die Tonhöhe treffen, ob leere Saite oder irgendein Ton: eine ruhige Nadel zeigt die letzte kleine Drehung am Wirbel. Der Bordun übt, sauber zu spielen, indem du hörst statt schaust: gegen ihn hörst du die langsame Schwebung, wenn du leicht daneben liegst, und justierst, bis sie verschwindet.",
  "Pluck one string and let the needle settle. Left of center means flat, right means sharp. Adjust a little, pluck again and aim for zero. Mute the other strings if the note name jumps.":
    "Zupf eine Saite an und lass die Nadel zur Ruhe kommen. Links der Mitte ist zu tief, rechts zu hoch. Justier ein wenig, zupf noch einmal und ziel auf null. Dämpfe die anderen Saiten, wenn der Notenname springt.",
  "In Tuner, press Start listening and play one steady note.":
    "Tippe unter „Tuner“ auf „Start listening“ und spiel einen ruhigen Ton.",
  "Chromatic Tuner and Drone": "Chromatischer Tuner und Bordun",
  "Staff Reader – Notes, Intervals, Scales and Chords":
    "Notenlesen – Noten, Intervalle, Tonleitern und Akkorde",
  "Read the staff four ways: find a note on the keyboard, name an interval, name a written scale, or name a chord and its inversion. Any clef.":
    "Lies die Noten auf vier Arten: finde einen Ton auf der Tastatur, benenne ein Intervall, eine notierte Tonleiter oder einen Akkord und seine Umkehrung. Jeder Schlüssel.",
  "Reading notes, intervals, scales and chords on the staff quickly, the base of sight-reading and of harmony on the page.":
    "Noten, Intervalle, Tonleitern und Akkorde auf dem System schnell lesen: die Grundlage fürs Blattspiel und für Harmonie auf der Seite.",
  "In treble clef, the spaces from bottom to top spell F, A, C, E. Use the nearest space to work out a line note. For example, the line between F and A is G.":
    "Im Violinschlüssel ergeben die Zwischenräume von unten nach oben F, A, C, E. Nimm den nächsten Zwischenraum, um eine Linie zu bestimmen. Die Linie zwischen F und A ist zum Beispiel G.",
  "In Notes, tap the piano key that matches the note on the staff.":
    "Tippe unter „Notes“ auf die Klaviertaste, die zur Note im System passt.",
  "Note, Interval, Scale and Chord Reading":
    "Noten, Intervalle, Tonleitern und Akkorde lesen",
  "Guitar and Bass Tab Riff Trainer":
    "Riff-Trainer für Gitarren- und Bass-Tabulatur",
  "Learn a riff from tab: each note falls onto its string and fret as it loops. Pick one, open a file, or write your own by pressing the neck.":
    "Lern einen Riff aus der Tabulatur: jede Note fällt auf ihre Saite und ihren Bund, während die Stelle loopt. Wähl einen aus, öffne eine Datei oder schreib deinen eigenen, indem du aufs Griffbrett drückst.",
  "Reading tab and getting a riff under your fingers. Seeing the next note land on the neck, at a tempo you can play cleanly, builds accuracy before speed.":
    "Tabulatur lesen und einen Riff in die Finger bekommen. Wenn die nächste Note am Hals landet, in einem Tempo, das du sauber spielen kannst, kommt die Genauigkeit vor dem Tempo.",
  "Choose Low E from the music menu and listen to the first loop. The bottom line is the thickest string. Play it open for 0, then use your index and ring fingers for frets 3 and 5. Aim for three even loops.":
    "Wähle „Low E“ im Musikmenü und hör die erste Schleife. Die unterste Linie ist die dickste Saite. Spiel sie leer für 0 und nimm Zeige- und Ringfinger für die Bünde 3 und 5. Ziel auf drei gleichmäßige Schleifen.",
  "Press Start and play each fret on the string shown.":
    "Tippe auf „Start“ und spiel jeden Bund auf der gezeigten Saite.",
  "Trade Fours – Rhythm Call and Response Trainer":
    "Trade Fours – Trainer für rhythmischen Call and Response",
  "Trade phrases with a virtual bandmate over a backing band. Echo its rhythm or its notes, or answer with your own, and see how each trade lines up.":
    "Tausch Phrasen mit einem virtuellen Bandkollegen über einer Begleitband. Wiederhol seinen Rhythmus oder seine Töne oder antworte mit deinem eigenen, und sieh, wie jeder Wechsel passt.",
  "Hearing a rhythm and playing it straight back, and keeping your own ideas on the grid while the band keeps going, as in a jam or jazz solo trades.":
    "Einen Rhythmus hören und sofort zurückspielen, und eigene Ideen im Raster halten, während die Band weitergeht, wie in einer Jam oder bei Jazz-Solo-Trades.",
  "Choose Echo the rhythm and 1 bar. Count four beats while you listen, then keep counting as you tap. Leave the same gaps you heard. Move to two bars when you can echo three phrases cleanly.":
    "Wähle „Echo the rhythm“ und 1 Takt. Zähl vier Schläge, während du hörst, und zähl weiter, während du tippst. Lass dieselben Lücken, die du gehört hast. Geh auf zwei Takte, wenn du drei Phrasen sauber zurückgeben kannst.",
  "In Echo the rhythm, press Start, listen to the bandmate, then tap it back.":
    "Tippe unter „Echo the rhythm“ auf „Start“, hör dem Mitspieler zu und tippe es zurück.",
  "Trade Fours Rhythm Trainer": "Rhythmus-Trainer für Trade Fours",
  "Polyrhythm Trainer – 3 Against 2, 4 Against 3":
    "Polyrhythmus-Trainer – 3 gegen 2, 4 gegen 3",
  "Hear two voices play 3 against 2, 4 against 3 or 5 against 4, then play one voice or both hands yourself. Every note is scored early or late.":
    "Hör zwei Stimmen 3 gegen 2, 4 gegen 3 oder 5 gegen 4 spielen, und spiel dann eine Stimme oder beide Hände selbst. Jede Note wird als zu früh oder zu spät bewertet.",
  "Feeling two pulses at once and keeping each hand independent. Seeing where both voices land on the shared grid makes the pattern easy to learn, and the scoring shows which voice drifts.":
    "Zwei Pulse zugleich fühlen und jede Hand unabhängig halten. Wenn du siehst, wo beide Stimmen im gemeinsamen Raster landen, ist das Muster leicht zu lernen, und die Bewertung zeigt, welche Stimme abdriftet.",
  "For 3 against 2, count six equal pulses. Tap the low part on 1 and 4 while the high part plays on 1, 3 and 5. Listen for both parts landing together on 1.":
    "Zähl für 3 gegen 2 sechs gleiche Pulse. Tippe die tiefe Stimme auf 1 und 4, während die hohe auf 1, 3 und 5 spielt. Hör, wie beide auf der 1 zusammenkommen.",
  "Press Play, listen for one cycle, then play the low part.":
    "Tippe auf „Play“, hör einen Zyklus und spiel dann die tiefe Stimme.",
  "Polyrhythm Trainer: 3:2, 4:3, 5:4": "Polyrhythmus-Trainer: 3:2, 4:3, 5:4",
  "One-Minute Chord Changes – Count Your Switches":
    "Akkordwechsel in einer Minute – zähl deine Wechsel",
  "Count how many clean changes you make between two chords in a minute, with the shapes shown for guitar, ukulele or keyboard. Your best for each pair is kept.":
    "Zähl, wie viele saubere Wechsel du in einer Minute zwischen zwei Akkorden schaffst, mit den Formen für Gitarre, Ukulele oder Keyboard. Dein Bestwert für jedes Paar bleibt gespeichert.",
  "Fast, clean chord changes. A daily minute on the pairs that slow you down builds the finger memory that keeps songs flowing.":
    "Schnelle, saubere Akkordwechsel. Eine tägliche Minute an den Paaren, die dich bremsen, baut das Fingergefühl auf, das Songs fließen lässt.",
  "Start with C and G. When G appears, switch and strum. If every string you need rings clearly, tap the pad once. Do the same on the way back to C. Count changes in both directions.":
    "Starte mit C und G. Wenn G erscheint, wechsle und schlag an. Wenn jede Saite, die du brauchst, klar klingt, tippe einmal auf das Pad. Mach dasselbe auf dem Weg zurück zu C. Zähl die Wechsel in beide Richtungen.",
  "Hold the first chord during the count-in. Tap after each clean switch.":
    "Halt den ersten Akkord während des Einzählers. Tippe nach jedem sauberen Wechsel.",
  "One-Minute Chord Changes Trainer":
    "Trainer für Akkordwechsel in einer Minute",
  "Sight-Reading Practice That Listens to You":
    "Blattspiel-Übung, die dir zuhört",
  "Play a tune from the music on any instrument or your voice. It listens, marks each note right or wrong, and plays the passage for you after a miss.":
    "Spiel eine Melodie von den Noten, auf irgendeinem Instrument oder mit der Stimme. Es hört zu, markiert jeden Ton richtig oder falsch und spielt dir die Stelle nach einem Fehler vor.",
  "Turning written notes into the right sounds on your own instrument, with feedback on every note and the music played back when you slip. Wait for me holds each note until you find it, one hand or both, before you play it in time.":
    "Geschriebene Noten in die richtigen Töne auf deinem Instrument verwandeln, mit Rückmeldung zu jedem Ton und der vorgespielten Stelle, wenn du danebenliegst. „Wait for me“ hält jeden Ton, bis du ihn findest, mit einer Hand oder beiden, bevor du ihn im Takt spielst.",
  "Choose C steps from the music menu. Read the first bar as C, D, E, G. Play the four bars through without stopping, holding the final C for the whole bar. Try again at a slower speed if you miss the same note twice.":
    "Wähle „C steps“ im Musikmenü. Lies den ersten Takt als C, D, E, G. Spiel die vier Takte am Stück, ohne anzuhalten, und halt das letzte C den ganzen Takt. Versuch es langsamer noch einmal, wenn du denselben Ton zweimal verfehlst.",
  "In Tunes, choose Hear it to listen or Start to play after the count-in.":
    "Wähle unter „Tunes“ „Hear it“ zum Zuhören oder „Start“, um nach dem Einzähler zu spielen.",
  "Play It as Written: Sight-Reading": "Spiel es, wie es dasteht: Blattspiel",
  "Sing-Back Ear Training – Intervals and Melodies":
    "Nachsing-Gehörbildung – Intervalle und Melodien",
  "Hear one note, an interval or a short melody and sing or play it back. The microphone checks every note in cents, and the level moves up or down with you.":
    "Hör einen Ton, ein Intervall oder eine kurze Melodie und sing oder spiel sie zurück. Das Mikrofon prüft jeden Ton in Cent, und die Stufe steigt oder sinkt mit dir.",
  "Hearing a melody in your head and singing it in tune: the link between ear and voice behind sight-singing, harmony singing and playing by ear.":
    "Eine Melodie im Kopf hören und sie sauber singen: die Verbindung von Gehör und Stimme hinter Vom-Blatt-Singen, mehrstimmigem Singen und Spiel nach Gehör.",
  "Try One note with headphones. Hum the pitch and hold it steady for half a second. If the result is sharp, sing a little lower. If it’s flat, sing a little higher.":
    "Probier „One note“ mit Kopfhörern. Summ die Tonhöhe und halt sie eine halbe Sekunde ruhig. Wenn das Ergebnis zu hoch ist, sing etwas tiefer. Wenn es zu tief ist, sing etwas höher.",
  "Press Start, listen, then sing the note back in a comfortable octave.":
    "Tippe auf „Start“, hör zu und sing den Ton in einer bequemen Oktave zurück.",
  "Sing-Back Intervals and Melodies": "Intervalle und Melodien nachsingen",
  "Online Looper Pedal – Record and Overdub Loops":
    "Online-Looper-Pedal – Loops aufnehmen und overdubben",
  "A looper pedal in the browser: record from a microphone or audio interface, a MIDI keyboard, or an audio file. Stack overdubs, undo layers, and save a WAV.":
    "Ein Looper-Pedal im Browser: nimm über ein Mikrofon oder ein Audio-Interface auf, über eine MIDI-Tastatur oder aus einer Audiodatei. Stapel Overdubs, mach Ebenen rückgängig und speichere ein WAV.",
  "Keeping time with yourself: a loop never drifts, so every rushed or dragged bar is heard on the next pass, and building parts over it trains steady rhythm and listening.":
    "Das Timing mit dir selbst halten: ein Loop driftet nie, also hörst du jeden gehetzten oder geschleppten Takt in der nächsten Runde, und Teile darüber zu bauen übt stabilen Rhythmus und Zuhören.",
  "Choose With a click and two bars. Clap on beats two and four of each bar. When recording stops, press Play and listen across the join. Put on headphones and use Overdub to add a low note on each downbeat.":
    "Wähle „With a click“ und zwei Takte. Klatsch auf Schlag zwei und vier jedes Taktes. Wenn die Aufnahme stoppt, tippe auf „Play“ und hör über die Naht. Setz Kopfhörer auf und nutze „Overdub“, um auf jeder Eins einen tiefen Ton hinzuzufügen.",
  "Press Record, play after the count-in, then press Play to hear the loop.":
    "Tippe auf „Record“, spiel nach dem Einzähler und tippe auf „Play“, um den Loop zu hören.",
  "Online Looper Pedal": "Online-Looper-Pedal",
  "MusicXML Score Player – Loop, Slow Down and Play Along":
    "MusicXML-Notenplayer – loopen, verlangsamen und mitspielen",
  "Open a MusicXML score from MuseScore, Sibelius, Finale or Dorico. The notes light up as it plays: loop bars, slow down, mute a part, or let it wait for you.":
    "Öffne eine MusicXML-Partitur aus MuseScore, Sibelius, Finale oder Dorico. Die Noten leuchten beim Spielen auf: loope Takte, verlangsame, schalte eine Stimme stumm oder lass sie auf dich warten.",
  "Learning a real piece from its score: hearing it, looping the hard bars slowly, and playing your part while the others sound.":
    "Ein echtes Stück von der Partitur lernen: es hören, die schweren Takte langsam loopen und deine Stimme spielen, während die anderen klingen.",
  "In Ode to Joy, press Loop bars, then tap bar 1 and bar 2. Slow the music to 75% and play the melody along with it. Then switch off Melody under Hear and play it with just the bass.":
    "Drücke bei „Ode to Joy“ auf „Loop bars“ und tippe dann auf Takt 1 und Takt 2. Verlangsame die Musik auf 75 % und spiel die Melodie mit. Schalte dann unter „Hear“ „Melody“ aus und spiel sie nur mit dem Bass.",
  "Press Try a sample, pick one, then press Play: the notes light up as they sound.":
    "Tippe auf „Try a sample“, such dir eins aus und tippe auf „Play“: Die Noten leuchten auf, während sie erklingen.",
  "MusicXML Score Player": "MusicXML-Notenplayer",
  "Song Studio – Chords, Key, Tempo and a Score from a Recording":
    "Song Studio – Akkorde, Tonart, Tempo und Noten aus einer Aufnahme",
  "Open a song you have or record one. Get its key, tempo, sections and chord progression, loop any section, and write the melody and bass as a score.":
    "Öffne einen Song, den du hast, oder nimm einen auf. Du bekommst Tonart, Tempo, Abschnitte und Akkordfolge, kannst jeden Abschnitt loopen und Melodie und Bass als Noten schreiben lassen.",
  "Learning a song from a recording: hearing its form, playing the chords in time, and working out the tune and the bass line.":
    "Einen Song nach einer Aufnahme lernen: die Form hören, die Akkorde im Takt spielen und Melodie und Basslinie heraushören.",
  "Open a song you are learning. Press Chorus to loop it and slow the player to 75%. Play the chords along with the loop, then press Lead sheet and compare the melody with what you hear.":
    "Öffne einen Song, den du gerade lernst. Tippe auf „Chorus“, um ihn zu loopen, und stelle den Player auf 75 %. Spiele die Akkorde zum Loop, tippe dann auf „Lead sheet“ und vergleiche die Melodie mit dem, was du hörst.",
  "Select “Open a song”, choose a file from your device, and wait a few seconds while it listens.":
    "Wähle „Open a song“, wähle eine Datei von deinem Gerät und warte ein paar Sekunden, während zugehört wird.",
  "Song Chords, Key and Tempo Finder":
    "Akkorde, Tonart und Tempo eines Songs finden",
  "Random Chord Progression and Rhythm":
    "Zufällige Akkordfolge und Zufallsrhythmus",
  "Roll a chord progression that moves like a song, a rhythm to play it with, and a short lick in the key. Lock a chord and roll the rest.":
    "Würfle eine Akkordfolge, die sich wie ein Song bewegt, einen Rhythmus dazu und einen kurzen Lick in der Tonart. Sperr einen Akkord und würfle den Rest neu.",
  "Playing changes you didn't choose. The numerals show each chord's job, and the rhythm gives you a specific pattern to strum, clap or comp instead of the same four chords.":
    "Wechsel spielen, die du nicht gewählt hast. Die Stufen zeigen die Aufgabe jedes Akkords, und der Rhythmus gibt dir ein konkretes Muster zum Anschlagen, Klatschen oder Compen, statt immer derselben vier Akkorde.",
  "Clap the rhythm for one pass, then play it on a single note. Keep that rhythm and choose New chords. Lock a chord you like before changing the others again.":
    "Klatsch den Rhythmus eine Runde, dann spiel ihn auf einem einzelnen Ton. Behalt den Rhythmus und wähle „New chords“. Sperr einen Akkord, der dir gefällt, bevor du die anderen wieder änderst.",
  "Press Play, then strum on the filled squares and hold through the pale ones.":
    "Tippe auf „Play“, schlag auf den gefüllten Feldern an und halt über die blassen Felder.",
  "Key Signature Practice – Read and Write Them":
    "Tonartvorzeichen üben – lesen und schreiben",
  "Name the key a signature stands for, or write the signature for a key: sharps and flats in order, in treble, bass, alto, tenor or the grand staff.":
    "Benenn die Tonart, für die eine Vorzeichnung steht, oder schreib die Vorzeichnung einer Tonart: Kreuze und Bes in der Reihenfolge, im Violin-, Bass-, Alt- oder Tenorschlüssel oder im großen System.",
  "Knowing every key signature both ways: which major key and relative minor it means, and which sharps or flats to write, in what order.":
    "Jede Vorzeichnung in beide Richtungen kennen: welche Durtonart und welche Mollparallele sie meint, und welche Kreuze oder Bes du in welcher Reihenfolge schreibst.",
  "For major keys, no sharps or flats means C. One sharp means G and one flat means F. For two or more flats, read the second-to-last flat to find the key.":
    "Bei Durtonarten heißt kein Kreuz und kein B C. Ein Kreuz heißt G und ein B heißt F. Bei zwei oder mehr Bes liest du das vorletzte B, um die Tonart zu finden.",
  "In Name the key, count the sharps or flats and pick the key.":
    "Zähl unter „Name the key“ die Kreuze oder Bes und wähl die Tonart.",
  "Key Signature Reading and Writing": "Tonartvorzeichen lesen und schreiben",
  "Piano Intervals, Chords and Scales – Name the Shape":
    "Klavierintervalle, Akkorde und Tonleitern – benenn die Form",
  "Name the interval, chord or scale lit on the piano keys, or build a named one on the keys or a MIDI keyboard. Spelled correctly from the root.":
    "Benenn das Intervall, den Akkord oder die Tonleiter, die auf den Tasten leuchtet, oder bau ein benanntes auf den Tasten oder einer MIDI-Tastatur. Richtig geschrieben, von der Grundnote aus.",
  "Seeing intervals, chords and scales as shapes on the keys, and naming them with the right spelling, so the shapes under your hands have names.":
    "Intervalle, Akkorde und Tonleitern als Formen auf den Tasten sehen und sie mit der richtigen Schreibweise benennen, damit die Formen unter deinen Händen Namen haben.",
  "Try root-position triads. Count the half steps from the lowest lit key to the middle one, including black keys. C to E is four, a major third. C to E♭ is three, a minor third.":
    "Probier Dreiklänge in Grundstellung. Zähl die Halbtöne von der tiefsten leuchtenden Taste zur mittleren, schwarze Tasten mit. Von C nach E sind es vier, eine große Terz. Von C nach E♭ sind es drei, eine kleine Terz.",
  "For chords in Name it, choose the root first, then the chord type.":
    "Wähl bei Akkorden unter „Name it“ zuerst die Grundnote, dann die Akkordart.",
  "Name Piano Chords and Intervals": "Klavierakkorde und Intervalle benennen",
  "Learn the Guitar Fretboard – Notes, Intervals, Chords":
    "Das Gitarrengriffbrett lernen – Noten, Intervalle, Akkorde",
  "Name the note, interval or chord marked on a guitar, bass, ukulele or banjo neck, or find a named note string by string. Misses come back.":
    "Benenn die Note, das Intervall oder den Akkord auf einem Gitarren-, Bass-, Ukulele- oder Banjo-Hals, oder finde eine genannte Note Saite für Saite. Fehler kommen wieder.",
  "Knowing the notes on every string and fret, and turning the shapes under your fingers into intervals and chords you can name.":
    "Die Noten auf jeder Saite und jedem Bund kennen und die Formen unter deinen Fingern in Intervalle und Akkorde verwandeln, die du benennen kannst.",
  "Choose intervals along one string. Count the frets between the two positions, starting at zero on the lower note. Three steps make a minor third and four make a major third.":
    "Wähle Intervalle entlang einer Saite. Zähl die Bünde zwischen den beiden Positionen, bei null auf dem tieferen Ton. Drei Schritte sind eine kleine Terz und vier eine große Terz.",
  "In Shapes, press Play to hear the marked notes, then name the shape.":
    "Tippe unter „Shapes“ auf „Play“, um die markierten Töne zu hören, und benenn dann die Form.",
  "Guitar Fretboard Notes and Shapes": "Noten und Formen auf dem Griffbrett",
  "Printable Staff Paper – Blank Sheet Music PDF":
    "Notenpapier zum Ausdrucken – leeres Noten-PDF",
  "Make blank manuscript paper to print: treble, bass or grand staves, guitar staff with tab, tab alone, or drum staves. Choose staff size, spacing and page.":
    "Mach leeres Notenpapier zum Ausdrucken: Violin-, Bass- oder große Systeme, Gitarren-System mit Tabulatur, nur Tabulatur oder Schlagzeug-Systeme. Wähl Notengröße, Abstand und Seite.",
  "Writing music out by hand: dictation, transcription, theory homework and composing, on paper laid out for your instrument.":
    "Musik von Hand schreiben: Diktat, Transkription, Theorieaufgaben und Komponieren, auf Papier, das für dein Instrument eingerichtet ist.",
  "For a short melody, choose treble clef and set Bar lines to 4 bars a line. Two lines now hold an eight-bar phrase. Print at 100% to keep the staff size you chose.":
    "Wähle für eine kurze Melodie den Violinschlüssel und stell „Bar lines“ auf 4 Takte je Zeile. Zwei Zeilen fassen dann eine Phrase von acht Takten. Druck bei 100 %, damit die gewählte Notengröße bleibt.",
  "Choose a paper style, check the preview and press Save PDF.":
    "Wähle einen Papierstil, prüfe die Vorschau und tippe auf „Save PDF“.",
  "Printable Staff Paper PDF": "Notenpapier-PDF zum Ausdrucken",
  "Write Intervals, Scales and Chords on the Staff":
    "Intervalle, Tonleitern und Akkorde ins System schreiben",
  "Write the asked-for note, interval, scale or chord on the staff, in any clef or the grand staff. Checked note by note, spelling included.":
    "Schreib den gefragten Ton, das Intervall, die Tonleiter oder den Akkord ins System, in jedem Schlüssel oder im großen System. Note für Note geprüft, Schreibweise inklusive.",
  "Building intervals, scales and chords by letter name first, so D sharp and E flat stop being interchangeable and the spelling comes out right.":
    "Intervalle, Tonleitern und Akkorde zuerst über den Buchstabennamen bauen, damit D sharp und E flat nicht mehr austauschbar sind und die Schreibweise stimmt.",
  "Try Note in treble clef. Use the second line from the bottom as G4 and count up or down by letter. If you get stuck, choose Show me and compare the position with yours.":
    "Probier „Note“ im Violinschlüssel. Nimm die zweite Linie von unten als G4 und zähl nach Buchstaben nach oben oder unten. Wenn du hängst, wähl „Show me“ und vergleich die Position mit deiner.",
  "Tap the requested note onto the staff, then press Check.":
    "Setz den gefragten Ton ins System und tippe auf „Check“.",
  "Write Intervals and Chords on the Staff":
    "Intervalle und Akkorde ins System schreiben",
  "Music Theory Calculator – Intervals, Chords, Numerals":
    "Musiktheorie-Rechner – Intervalle, Akkorde, Stufen",
  "Press notes on a keyboard, guitar, bass or staff and see the chord, interval or scale and its keys. Or find any chord or scale on your instrument.":
    "Drücke Töne auf Klaviatur, Gitarre, Bass oder im Notensystem und sieh Akkord, Intervall oder Tonleiter und ihre Tonarten. Oder finde jeden Akkord und jede Tonleiter auf deinem Instrument.",
  "Knowing what you play: what a set of notes is called, which keys it belongs to, its job in each, and where a chord or scale lies on your instrument.":
    "Wissen, was du spielst: wie eine Gruppe von Tönen heißt, zu welchen Tonarten sie gehört, welche Aufgabe sie in jeder hat und wo ein Akkord oder eine Tonleiter auf deinem Instrument liegt.",
  "Press C, E and G: C major. Press E again to take it off, then press E♭. Lowering just the middle note turns the major chord into C minor. Press Play to hear it.":
    "Drücke C, E und G: C-Dur. Drücke E noch einmal, um den Ton zu entfernen, und drücke dann E♭. Senkst du nur den mittleren Ton, wird aus dem Durakkord C-Moll. Drücke „Play“, um es zu hören.",
  "Press a key to start your own chord, and read its name as you add notes.":
    "Drücke eine Taste, um deinen eigenen Akkord zu beginnen, und lies seinen Namen, während du Töne hinzufügst.",
  "Music Theory Calculator": "Musiktheorie-Rechner",

  // app/public-faq.ts
  "Is Practice Lab Music free?": "Ist Practice Lab Music kostenlos?",
  "The built-in practice tools are free to play without an account. Free AI tool builds need an account: sign in with Google to get them, while the shared free budget lasts. Without an account you can still build with your own OpenRouter key. Signed-in musicians can buy optional credits for more hosted AI.":
    "Die eingebauten Übe-Tools sind kostenlos und ohne Konto nutzbar. Für kostenlose KI-Tool-Erstellungen brauchst du ein Konto: Melde dich mit Google an, solange das gemeinsame kostenlose Budget reicht. Ohne Konto kannst du mit deinem eigenen OpenRouter-Schlüssel erstellen. Angemeldet kannst du optionale Credits für mehr KI kaufen.",
  "Where is my practice data kept?": "Wo werden meine Übedaten gespeichert?",
  "As a guest, your saved tools, lessons and routines stay in this browser. Sign in with Google to sync your practice data across devices. Prompts and lesson text you choose to send to AI go to OpenRouter and the selected model. If you ask Song Studio to separate the instruments or write each one apart, that recording is sent to our processing service for that one job and deleted when it's done.":
    "Als Gast bleiben deine gespeicherten Tools, Unterrichtsnotizen und Routinen in diesem Browser. Melde dich mit Google an, um deine Übedaten zwischen Geräten zu synchronisieren. Eingaben und Unterrichtstexte, die du an die KI schickst, gehen an OpenRouter und das gewählte Modell. Wenn du Song Studio bittest, die Instrumente zu trennen oder jedes einzeln aufzuschreiben, wird diese Aufnahme für diesen einen Auftrag an unseren Verarbeitungsdienst geschickt und danach gelöscht.",
  "How do I turn lesson notes into a practice routine?":
    "Wie mache ich aus Unterrichtsnotizen eine Übungsroutine?",
  "Add a lesson, paste your notes or transcript, and select Clean up with AI to create a practice plan. Select Make a practice routine to turn the plan into timed drills you can schedule on the calendar.":
    "Füg eine Unterrichtsstunde hinzu, setz deine Notizen oder das Transkript ein und wähl Clean up with AI, um einen Übeplan zu erstellen. Wähl Make a practice routine, um aus dem Plan getimte Übungen zu machen, die du im Kalender einplanen kannst.",
  "Can AI build a custom metronome drill?":
    "Kann KI eine eigene Metronom-Übung erstellen?",
  "Yes. Describe the drill in the Library, such as a metronome at 80 BPM that plays for two bars and goes silent for two bars. Select Build tool, then try it in the Workshop and ask for any changes you need.":
    "Ja. Beschreib die Übung in der Bibliothek, etwa ein Metronom mit 80 BPM, das zwei Takte spielt und zwei Takte schweigt. Wähl Tool erstellen, probier es im Workshop aus und bitte um die Änderungen, die du brauchst.",

  // guides/glossary.ts
  "A small practice exercise that runs in the page: a metronome, an ear trainer, a play-along.":
    "Eine kleine Übung, die direkt auf der Seite läuft: ein Metronom, ein Gehörtrainer, ein Play-along.",
  Template: "Vorlage",
  "A ready-made tool. Use it as it is, or press Customize to make your own copy.":
    "Ein fertiges Tool. Nutz es, wie es ist, oder tippe auf Anpassen, um deine eigene Kopie zu machen.",
  Routine: "Routine",
  "A list of tools to practice in order, with minutes for each. Plan it on the calendar.":
    "Eine Liste von Tools zum Üben in einer Reihenfolge, mit Minuten für jedes. Plane sie im Kalender.",
  Drill: "Übung",
  "One step of a routine: a tool, how long to practice it and, if you like, a goal and preset settings.":
    "Ein Schritt einer Routine: ein Tool, wie lange du es übst und, wenn du willst, ein Ziel und voreingestellte Einstellungen.",
  Session: "Session",
  "One time through a routine. It's logged on the calendar with how long each drill took.":
    "Ein Durchgang durch eine Routine. Sie wird im Kalender festgehalten, mit der Dauer jeder Übung.",
  Recap: "Rückblick",
  "The summary at the end of a session: time per drill, results, and a note on where to pick up next time.":
    "Die Zusammenfassung am Ende einer Session: Zeit pro Übung, Ergebnisse und eine Notiz, wo du nächstes Mal weitermachst.",

  // templates/chord-change-minute.html
  "Count how many times you can switch cleanly between two chords in one minute. The shapes are shown on the neck or keyboard, and your best for each pair is kept so you can watch it climb.":
    "Zähl, wie oft du in einer Minute sauber zwischen zwei Akkorden wechselst. Die Griffe werden auf dem Griffbrett oder der Tastatur gezeigt, und deine Bestleistung für jedes Paar wird gespeichert, damit du sie steigen siehst.",
  "Start with C and G: press Start, hold C through the count-in, then change to the chord shown and tap the pad (or Space) each time it rings cleanly. Only clean changes count, so don't rush; do one minute a day on each hard pair and beat yesterday's number. Not sure a shape is right? Press Check my chord under it and strum.":
    "Fang mit C und G an: Tippe auf „Start“, halte C während des Einzählens, wechsle dann zum angezeigten Akkord und tippe aufs Pad (oder die Leertaste), sobald er sauber klingt. Nur saubere Wechsel zählen, also keine Eile; übe jeden Tag eine Minute an jedem schwierigen Paar und schlag die Zahl von gestern. Unsicher bei einem Griff? Tippe darunter auf „Check my chord“ und schlag an.",

  // templates/chord-play-along.html
  "Build a chord progression by pressing notes: root, kind and extension. A band plays it with you. Loop the hard bars, take it through the keys, see each chord's shape on guitar, ukulele or keyboard, or see the scale to improvise with.":
    "Bau eine Akkordfolge, indem du Töne drückst: Grundton, Art und Erweiterung. Eine Band spielt mit dir. Lass schwierige Takte in Schleife laufen, spiel sie durch alle Tonarten, sieh dir die Griffe jedes Akkords für Gitarre, Ukulele oder Keyboard an oder die Tonleiter zum Improvisieren.",
  "Press a note to add the next chord, then choose its kind, an extension such as 7 or 9, and another bass note if you want one. Press a chord in the chart to change it. Or pick a ready-made progression. Then press Play: the band counts you in, and you see each chord and the one after it. Press Loop bars, then the first and last bar of a hard spot, to repeat just that. Show puts each chord's shape, or the scale to improvise with, on an instrument. Type takes chords as text, and full charts with bars, sections and repeats (| Dm7 | G7 | Cmaj7 |). Settings has the bass line, the key changes, a tempo that climbs each time through a loop, and reading for a B♭, E♭ or F instrument.":
    "Drücke einen Ton, um den nächsten Akkord hinzuzufügen, und wähl dann seine Art, eine Erweiterung wie 7 oder 9 und, wenn du willst, einen anderen Basston. Drücke im Chart auf einen Akkord, um ihn zu ändern. Oder wähl eine fertige Akkordfolge. Drücke dann „Play“: Die Band zählt dich ein, und du siehst jeden Akkord und den nächsten. Drücke „Loop bars“ und dann auf den ersten und den letzten Takt einer schwierigen Stelle, um nur sie zu wiederholen. „Show“ zeigt die Griffe jedes Akkords oder die Tonleiter zum Improvisieren auf einem Instrument. „Type“ nimmt Akkorde als Text und ganze Charts mit Takten, Teilen und Wiederholungen (| Dm7 | G7 | Cmaj7 |). Unter „Settings“ findest du die Basslinie, die Tonartwechsel, ein Tempo, das bei jedem Durchlauf einer Schleife steigt, und das Lesen für ein Instrument in B♭, E♭ oder F.",

  // templates/chromatic-tuner.html
  "Tune any instrument, from guitar to horn in F, and read each note in cents, or play long tones against a steady drone with a fifth, third or chord tuned pure. Time a long tone in tune, or map how sharp or flat and how steady you hold each note.":
    "Stimm jedes Instrument, von der Gitarre bis zum Horn in F, und lies jeden Ton in Cent ab, oder spiel lange Töne über einem gleichmäßigen Bordun mit rein gestimmter Quinte, Terz oder Akkord. Miss, wie lange du einen langen Ton sauber hältst, oder sieh, wie hoch oder tief und wie ruhig du jeden Ton hältst.",
  "Pick Tuner or Drone at the top. Tuner: press Start listening and play one note; pick your instrument so the tuner locks to the nearest string, or leave it on Chromatic. Green means in tune. Turn on Hold a note to time a long tone and beat your best hold. Drone: start the drone and play long notes against it. When you're slightly out of tune you hear a slow pulsing (beating); adjust until it disappears. Added notes are tuned pure, so match your thirds to the drone. Turn on the long-tone timer to pace long tones, or Measure my notes (with headphones) to see, note by note, whether you sit sharp or flat and how steady you are. The A4 reference is shared; each keeps its own other settings.":
    "Wähl oben „Tuner“ oder „Drone“. „Tuner“: Tippe auf „Start listening“ und spiel einen Ton; wähl dein Instrument, damit das Stimmgerät auf die nächste Saite einrastet, oder lass es auf „Chromatic“. Grün heißt gestimmt. Schalte „Hold a note“ ein, um einen langen Ton zu stoppen und deine Bestzeit zu schlagen. „Drone“: Starte den Bordun und spiel lange Töne dazu. Bist du leicht verstimmt, hörst du ein langsames Pulsieren (Schwebung); korrigiere, bis es verschwindet. Hinzugefügte Töne sind rein gestimmt, also gleiche deine Terzen an den Bordun an. Schalte den Timer für lange Töne ein, um sie einzuteilen, oder „Measure my notes“ (mit Kopfhörern), um Ton für Ton zu sehen, ob du zu hoch oder zu tief liegst und wie stabil du bist. Der Kammerton A4 gilt für beide; jedes behält seine übrigen Einstellungen.",

  // templates/fretboard-shapes.html
  "Learn the guitar, bass, ukulele or banjo neck: name the note, interval or chord the marked frets make, or find a named note string by string by tapping it or playing it on your instrument.":
    "Lern das Griffbrett von Gitarre, Bass, Ukulele oder Banjo: Benenne den Ton, das Intervall oder den Akkord der markierten Bünde, oder finde einen genannten Ton Saite für Saite, indem du ihn antippst oder auf deinem Instrument spielst.",
  "Pick Shapes or Find notes at the top. Shapes: look at the marked frets (press Play to hear them) and name the note, the interval from the lower note to the higher, or the chord's root and then its kind. Tick the ones you want to practise; a shape you miss comes back soon, and there's a 60-second challenge. Find notes: Name it asks for the marked fret's name; Find it asks you to tap a named note on a string, or press Listen and play it. Choose the strings under Settings; the strings you miss come up more often.":
    "Wähl oben „Shapes“ oder „Find notes“. „Shapes“: Schau dir die markierten Bünde an (tippe auf „Play“, um sie zu hören) und nenne den Ton, das Intervall vom tieferen zum höheren Ton oder den Grundton des Akkords und dann seine Art. Hak die an, die du üben willst; ein Griff, den du verfehlst, kommt bald wieder, und es gibt eine 60-Sekunden-Challenge. „Find notes“: „Name it“ fragt nach dem Namen des markierten Bunds; „Find it“ will, dass du einen genannten Ton auf einer Saite antippst, oder tippe auf „Listen“ und spiel ihn. Die Saiten wählst du unter „Settings“; Saiten, auf denen du danebenliegst, kommen öfter dran.",

  // templates/gap-click-ramp.html
  "Three timing drills: a click that drops out for a few bars, a click that moves to the offbeats, and one phrase at three shuffled tempos. Tap or play along and see whether you rushed or dragged.":
    "Drei Timing-Übungen: ein Klick, der für ein paar Takte aussetzt, ein Klick, der auf die Offbeats wandert, und eine Phrase in drei gemischten Tempi. Tipp oder spiel mit und sieh, ob du geeilt oder geschleppt hast.",
  "Pick Silent bars, Offbeats or Tempo switch at the top. Silent bars: press Play and tap the beat (or press Space) through the clicks and the silent bars; after each cycle you see whether you rushed or dragged and how far off you were when the click came back. Tap a beat dot to accent or silence it; more is under Settings, including silent bars at random. Offbeats: play quarter notes while the click moves to the &, e and a; a quiet wood click marks the beat in the first bar of each. Tempo switch: each attempt picks one of three tempos around your target and counts you in for a bar; play your phrase, then mark it Clean or Needs work. Each drill keeps its own tempo and settings.":
    "Wähl oben „Silent bars“, „Offbeats“ oder „Tempo switch“. „Silent bars“: Tippe auf „Play“ und tippe den Schlag mit (oder drück die Leertaste), durch die Klicks und die stillen Takte; nach jedem Durchgang siehst du, ob du geeilt oder geschleppt hast und wie weit du daneben lagst, als der Klick zurückkam. Tippe auf einen Schlagpunkt, um ihn zu betonen oder stummzuschalten; mehr findest du unter „Settings“, auch zufällige stille Takte. „Offbeats“: Spiel Viertel, während der Klick auf das „und“ und die Sechzehntel dazwischen wandert; ein leiser Holzklick markiert den Schlag im ersten Takt von jedem. „Tempo switch“: Jeder Versuch wählt eins von drei Tempi rund um dein Ziel und zählt dir einen Takt ein; spiel deine Phrase und markiere sie dann mit „Clean“ oder „Needs work“. Jede Übung behält ihr eigenes Tempo und ihre Einstellungen.",

  // templates/groove-pads.html
  "A drum machine to practice along with. Start from one of 14 grooves (rock, funk, disco, reggae, samba, Motown and more), make it 1, 2 or 4 bars long, edit it, add swing, and let the band drop out for a few bars to check your inner time.":
    "Ein Drumcomputer zum Mitüben. Fang mit einem von 14 Grooves an (Rock, Funk, Disco, Reggae, Samba, Motown und mehr), mach ihn 1, 2 oder 4 Takte lang, bearbeite ihn, füg Swing hinzu und lass die Band ein paar Takte aussetzen, um dein inneres Timing zu prüfen.",
  "Press Play and play along. Press a step to turn it on, accent it, or turn it off; your pattern saves itself. Choose 2 or 4 bars to make the pattern longer: the new bars start as copies, so change the ones you like. Pick a bar to see its steps, or tick Follow to see the bar that is playing. You can undo a groove load until you change a step. To test your time, let the band drop out for a few bars: keep pressing Tap the beat, and when it comes back you see how far you drifted. Settings copies one bar to all the others, and saves four bars as MIDI or audio.":
    "Tippe auf „Play“ und spiel mit. Tippe auf einen Schritt, um ihn einzuschalten, zu betonen oder auszuschalten; dein Pattern speichert sich selbst. Wähl 2 oder 4 Takte für ein längeres Pattern: Die neuen Takte sind zuerst Kopien, ändere also die, die du willst. Wähl einen Takt, um seine Schritte zu sehen, oder setz das Häkchen bei „Follow“, um den gerade gespielten zu sehen. Das Laden eines Grooves kannst du rückgängig machen, bis du einen Schritt änderst. Um dein Timing zu testen, lass die Band ein paar Takte aussetzen: Tippe weiter auf „Tap the beat“, und wenn sie zurückkommt, siehst du, wie weit du abgewichen bist. „Settings“ kopiert einen Takt in alle anderen und speichert vier Takte als MIDI oder Audio.",

  // templates/interval-ear.html
  "Train your ear four ways: name an interval, a chord's quality, a scale or mode, or a chord progression a band loops. Each keeps your accuracy and asks the ones you miss more often.":
    "Trainiere dein Gehör auf vier Arten: Benenne ein Intervall, das Geschlecht eines Akkords, eine Tonleiter oder einen Modus, oder eine Akkordfolge, die eine Band in Schleife spielt. Jede merkt sich deine Trefferquote und fragt öfter, was du verfehlst.",
  "Pick Intervals, Chords, Scales or Progressions at the top. Press Start (Play for Progressions), listen, and name what you hear; keys 1–9 work too, and Replay plays it again. After you answer, tap any other answer to hear it and compare. Intervals: start with the perfect ones, going up. Chords: begin with major and minor, broken then block, then add the rest. Scales: begin with major, Dorian and Mixolydian over the drone and listen for the note that changes. Progressions: stay on one style until you name ten in a row, and listen to the bass first. Each mode keeps its own scores; the ones you miss come up more often.":
    "Wähl oben „Intervals“, „Chords“, „Scales“ oder „Progressions“. Tippe auf „Start“ („Play“ bei „Progressions“), hör zu und benenne, was du hörst; die Tasten 1–9 gehen auch, und „Replay“ spielt es noch einmal. Tippe nach deiner Antwort auf eine andere, um sie zu hören und zu vergleichen. „Intervals“: Fang mit den reinen an, aufwärts. „Chords“: Beginne mit Dur und Moll, erst gebrochen, dann als Block, und nimm dann den Rest dazu. „Scales“: Beginne mit Dur, Dorisch und Mixolydisch über dem Bordun und hör auf den Ton, der sich ändert. „Progressions“: Bleib bei einem Stil, bis du zehn hintereinander erkennst, und hör zuerst auf den Bass. Jeder Modus behält seine eigenen Punkte; was du verfehlst, kommt öfter dran.",

  // templates/key-signature-reader.html
  "Name the key a signature on the staff stands for, or write the signature for a key with sharps and flats in the right order and place. Major, minor or both, any clef, untimed or as a challenge.":
    "Benenne die Tonart, für die eine Vorzeichnung im Notensystem steht, oder schreib die Vorzeichnung einer Tonart mit Kreuzen und Bs in der richtigen Reihenfolge und an der richtigen Stelle. Dur, Moll oder beides, jeder Schlüssel, ohne Zeitlimit oder als Challenge.",
  "Choose the clef and which keys to practice. Name the key: with sharps, the major key is a half step above the last sharp; with flats, it's the second-to-last flat (one flat is F major). The relative minor is a minor 3rd below the major. You can type the letter, then # or - for a sharp or flat. Challenge is as many as you can name in 60 seconds. Write the signature: tap the staff to place each sharp or flat in the order you'd write it, then press Check. Keys you miss come back until you know them.":
    "Wähl den Schlüssel und die Tonarten, die du üben willst. „Name the key“: Bei Kreuzen liegt die Durtonart einen Halbton über dem letzten Kreuz; bei Bs ist es das vorletzte B (ein B ist F-Dur). Die parallele Molltonart liegt eine kleine Terz unter der Durtonart. Du kannst den Buchstaben tippen, dann # oder - für Kreuz oder B. „Challenge“: so viele, wie du in 60 Sekunden benennen kannst. „Write the signature“: Tippe ins Notensystem, um jedes Kreuz oder B in der Reihenfolge zu setzen, in der du es schreiben würdest, und tippe dann auf „Check“. Tonarten, die du verfehlst, kommen wieder, bis du sie kannst.",

  // templates/keyboard-shapes.html
  "Keys light up on the piano and you name what they make: an interval, a scale or a chord. Or turn it round and build the interval or chord on the keys yourself, by tapping or on a MIDI keyboard.":
    "Tasten leuchten auf dem Klavier auf, und du benennst, was sie ergeben: ein Intervall, eine Tonleiter oder einen Akkord. Oder umgekehrt: Bau das Intervall oder den Akkord selbst auf den Tasten, per Tippen oder auf einem MIDI-Keyboard.",
  "Name it: look at the lit keys (press Play to hear them), pick the root, then the kind of interval, scale or chord. Build it: press the keys for what's asked, then Check (held on a MIDI keyboard or the computer keys, a chord is checked as soon as you hold enough notes). Start with a few shapes and widen the list as they get easy; the ones you miss come back more often. Try the 60-second challenge and beat your best.":
    "„Name it“: Schau dir die leuchtenden Tasten an (tippe auf „Play“, um sie zu hören), wähl den Grundton und dann die Art des Intervalls, der Tonleiter oder des Akkords. „Build it“: Drück die Tasten für das Gefragte, dann „Check“ (auf einem MIDI-Keyboard oder der Computertastatur gehalten, wird ein Akkord geprüft, sobald du genug Töne hältst). Fang mit wenigen Formen an und erweitere die Liste, wenn sie leicht werden; was du verfehlst, kommt öfter wieder. Probier die 60-Sekunden-Challenge und schlag deine Bestleistung.",

  // templates/looper.html
  "A looper like a pedal on the floor: loop to a click, or just start playing and it starts with you. Record a microphone, an audio interface, a MIDI keyboard or an audio file, stack overdubs, and save the mix as a WAV.":
    "Ein Looper wie ein Pedal am Boden: Loop zum Klick, oder fang einfach an zu spielen, und er startet mit dir. Nimm ein Mikrofon, ein Audio-Interface, ein MIDI-Keyboard oder eine Audiodatei auf, schichte Overdubs und speichere den Mix als WAV.",
  "Press Record, play after the count-in, and the loop closes by itself and stops: press Play to hear it. Press Overdub to add a layer: it counts you in with the click alone, then plays the loop from the top while you record one pass, and carries on playing every layer. Or choose Free to loop from your first note (it stops by itself after 3 seconds of quiet, or press again). Wear headphones so overdubs don't record the loop again, and say so under Settings to keep the click on while you record. An audio interface, MIDI keyboard or audio file goes under Input.":
    "Tippe auf „Record“, spiel nach dem Einzählen, und der Loop schließt sich und stoppt von selbst: Tippe auf „Play“, um ihn zu hören. Tippe auf „Overdub“, um eine Spur hinzuzufügen: Es zählt dich nur mit dem Klick ein, spielt dann den Loop von vorn, während du einen Durchgang aufnimmst, und spielt danach alle Spuren weiter. Oder wähl „Free“, um ab deinem ersten Ton zu loopen (es stoppt nach 3 Sekunden Stille von selbst, oder tippe noch einmal). Trag Kopfhörer, damit Overdubs den Loop nicht noch einmal aufnehmen, und gib das unter „Settings“ an, damit der Klick während der Aufnahme weiterläuft. Ein Audio-Interface, ein MIDI-Keyboard oder eine Audiodatei wählst du unter „Input“.",

  // templates/note-reader.html
  "Read the staff four ways: find single notes on the keyboard, a MIDI keyboard or your instrument; name an interval; name a written scale's tonic and type; or name a chord's root, quality and inversion. Any clef, untimed or against the clock.":
    "Lies das Notensystem auf vier Arten: Finde einzelne Töne auf der Tastatur, einem MIDI-Keyboard oder deinem Instrument; benenne ein Intervall; benenne Grundton und Art einer notierten Tonleiter; oder benenne Grundton, Geschlecht und Umkehrung eines Akkords. Jeder Schlüssel, ohne Zeitlimit oder gegen die Uhr.",
  "Pick Notes, Intervals, Scales or Chords at the top, then the clef and what to read. Notes: play the key that matches the note; any octave counts. Intervals: count the letter names for the number, then the half steps for the quality. Scales: the first note is the tonic; where the half steps fall gives the type. Chords: stack the notes in thirds to find the root. Keys 1–9 answer too. Race and Challenge time 20 questions and keep your best. Settings has the rest: in Notes, a MIDI keyboard or the microphone.":
    "Wähl oben „Notes“, „Intervals“, „Scales“ oder „Chords“, dann den Schlüssel und was du lesen willst. „Notes“: Spiel die Taste, die zur Note passt; jede Oktave zählt. „Intervals“: Zähl die Notennamen für die Zahl, dann die Halbtöne für die Art. „Scales“: Der erste Ton ist der Grundton; wo die Halbtöne liegen, verrät den Typ. „Chords“: Schichte die Töne in Terzen, um den Grundton zu finden. Die Tasten 1–9 antworten auch. „Race“ und „Challenge“ stoppen die Zeit für 20 Fragen und merken sich deine Bestleistung. „Settings“ hat den Rest: bei „Notes“ ein MIDI-Keyboard oder das Mikrofon.",

  // templates/polyrhythm-trainer.html
  "Two voices play a polyrhythm such as 3 against 2 or 4 against 3. Mute one and play it yourself, or play both with two hands, tapping or clapping into the microphone, and every note is scored early or late.":
    "Zwei Stimmen spielen einen Polyrhythmus wie 3 gegen 2 oder 4 gegen 3. Schalte eine stumm und spiel sie selbst, oder spiel beide mit zwei Händen, per Tippen oder Klatschen ins Mikrofon, und jeder Ton wird als zu früh oder zu spät bewertet.",
  "Press play and listen to one cycle of 3 against 2, then play the low voice yourself while the tool plays the high one. On a phone, clap or play into the microphone; on a computer, tap the pad or Space. Switch to the high voice, or both (F with your left hand for high, J with your right for low). The choices at the top say which voice you play and how. Each clap counts for the nearest note, the tool's own notes coming back through the speaker are ignored, and headphones make it surest. Score 90 or more for a few cycles, then raise the tempo.":
    "Tippe auf Play und hör einen Durchgang 3 gegen 2, dann spiel selbst die tiefe Stimme, während das Tool die hohe spielt. Auf dem Telefon klatsch oder spiel ins Mikrofon; am Computer tippe das Pad oder die Leertaste. Wechsle zur hohen Stimme oder zu beiden (F mit der linken Hand für die hohe, J mit der rechten für die tiefe). Die Auswahl oben legt fest, welche Stimme du spielst und wie. Jedes Klatschen zählt für die nächstgelegene Note, die eigenen Töne des Tools aus dem Lautsprecher werden ignoriert, und mit Kopfhörern ist es am sichersten. Schaff ein paar Durchgänge lang 90 oder mehr und erhöh dann das Tempo.",

  // templates/practice-randomizer.html
  "Roll a chord progression that moves like a song, a one-bar rhythm to play it with, and a short lick in the key. Lock any chord and roll the rest.":
    "Würfle eine Akkordfolge, die wie ein Song klingt, einen eintaktigen Rhythmus dazu und ein kurzes Lick in der Tonart. Fixiere einen beliebigen Akkord und würfle den Rest neu.",
  "Press Play (or Space) and strum, clap or comp the rhythm while the chords go by; press Roll (or R) for a new progression, rhythm and lick. Tap Lock on a chord to keep it when you roll. For more of a stretch, change Chords to sevenths or a few from outside the key.":
    "Tippe auf „Play“ (oder die Leertaste) und schlag, klatsch oder begleite den Rhythmus, während die Akkorde vorbeiziehen; tippe auf „Roll“ (oder R) für eine neue Folge, einen neuen Rhythmus und ein neues Lick. Tippe bei einem Akkord auf „Lock“, um ihn beim nächsten Würfeln zu behalten. Für mehr Herausforderung stell „Chords“ auf Septakkorde oder ein paar Akkorde außerhalb der Tonart.",

  // templates/rhythm-reading.html
  "Read rhythms and tap, clap or play them with the click: practice one bar until it's clean, or sight-read a fresh four-bar passage in one take. Every note is scored early or late in milliseconds, and you can hear your timing back.":
    "Lies Rhythmen und tipp, klatsch oder spiel sie zum Klick: Üb einen Takt, bis er sauber ist, oder spiel eine neue viertaktige Passage in einem Take vom Blatt. Jeder Ton wird in Millisekunden als zu früh oder zu spät bewertet, und du kannst dir dein Timing anhören.",
  "Press Play: after a bar of count-in the rhythm plays once as a warm-up. Tap along with it, then keep tapping for four bars, which are scored; tap the pad, or Space, F or J on a computer (two hands, if you like). A green circle around a written note means you got it; a dot shows a note that landed early (left) or late (right). When the circles come easily, raise the tempo. Your latest take stays on screen, and Earlier takes keeps the ones before it. The choices at the top set a harder level, the microphone instead of taps, and sight-reading: four new bars in one take, or a passage you import from MusicXML above the tool.":
    "Tippe auf „Play“: Nach einem Takt Einzählen läuft der Rhythmus einmal zum Aufwärmen. Tippe mit, dann tippe vier Takte weiter, die bewertet werden; tippe aufs Pad oder am Computer auf Leertaste, F oder J (gern mit zwei Händen). Ein grüner Kreis um eine geschriebene Note heißt: getroffen; ein Punkt zeigt eine Note, die zu früh (links) oder zu spät (rechts) kam. Wenn die Kreise leicht kommen, erhöh das Tempo. Dein letzter Take bleibt auf dem Bildschirm, die früheren stehen unter „Earlier takes“. Die Auswahl oben stellt eine schwerere Stufe, das Mikrofon statt Tippen und Blattspiel ein: vier neue Takte in einem Take oder eine Passage, die du über dem Tool aus MusicXML importierst.",

  // templates/score-player.html
  "Open a MusicXML score from MuseScore, Sibelius, Finale or Dorico and play along: the notes light up as they sound, and you can slow it down, loop the bars you tap, and silence a part or a hand to play it yourself.":
    "Öffne eine MusicXML-Partitur aus MuseScore, Sibelius, Finale oder Dorico und spiel mit: Die Noten leuchten auf, wenn sie erklingen, und du kannst sie verlangsamen, angetippte Takte loopen und eine Stimme oder Hand stummschalten, um sie selbst zu spielen.",
  "Press Open a score and choose a .musicxml or .mxl file (in MuseScore: File, Export, MusicXML), or press Try a sample and pick one. Play, Stop and the speed are under the music; drag the slider to start from another bar, or press Pick start bar and tap that bar on the music. Press Loop bars, then tap the first and the last bar of the passage; Play once plays it a single time. Scroll the music to look ahead while it plays, and press Back to playing to follow it again. Under Hear, switch off the part or hand you want to play yourself. Tap a stave to see it on its own while everything still plays. Settings has the count-in, a click, a little faster each loop, the note size, and Wait for me, which holds the music until you play each note on a MIDI keyboard; after a run with wrong notes it offers to loop the bars you slipped on. Every score you open is kept under Your scores with its own speed and loop.":
    "Drücke „Open a score“ und wähle eine .musicxml- oder .mxl-Datei (in MuseScore: File, Export, MusicXML), oder drücke „Try a sample“ und such dir ein Stück aus. „Play“, „Stop“ und das Tempo stehen unter den Noten; mit dem Schieberegler beginnst du bei einem anderen Takt, oder drücke „Pick start bar“ und tippe in den Noten auf diesen Takt. Drücke „Loop bars“ und tippe dann auf den ersten und den letzten Takt der Stelle; „Play once“ spielt sie ein einziges Mal. Scrolle durch die Noten, um beim Spielen vorauszuschauen, und drücke „Back to playing“, um der Musik wieder zu folgen. Schalte unter „Hear“ die Stimme oder Hand aus, die du selbst spielen willst. Tippe auf ein System, um es allein zu sehen, während alles weiterspielt. Unter „Settings“ findest du Einzähler, Klick, etwas schneller bei jedem Durchgang, die Notengröße und „Wait for me“: Die Musik wartet, bis du jeden Ton auf einem MIDI-Keyboard spielst; nach einem Durchgang mit falschen Tönen bietet es an, die betroffenen Takte zu loopen. Jede geöffnete Partitur bleibt unter „Your scores“, mit eigenem Tempo und Loop.",

  // templates/sight-reading-listen.html
  "Play from the music on your instrument or voice. Tunes: a short tune with a metronome, each note turning green as you play it right. Wait for me: the music waits until you play the right note, one hand or both.":
    "Spiel vom Blatt auf deinem Instrument oder mit der Stimme. Tunes: eine kurze Melodie mit Metronom, jeder Ton wird grün, wenn du ihn richtig spielst. Wait for me: Die Musik wartet, bis du den richtigen Ton spielst, mit einer Hand oder beiden.",
  "Tunes: pick a tune and read it through, then press Start and play it with the metronome after a bar of count-in. Each note turns green when right, amber when early, late or in another octave, red when wrong or missed. If it needs work you hear how it goes, then try again, or loop the bars you slipped on slower. No microphone or MIDI keyboard? Set Play with to Keys on screen and play it at your own pace: only the notes count. Wait for me: press Start and play each lit note, on your instrument or the keys on screen; the music waits for the right one while the other hand plays itself. The microphone hears one note at a time, and headphones help. An excerpt from a score you imported can be the music.":
    "„Tunes“: Wähl eine Melodie, lies sie durch, tippe dann auf „Start“ und spiel sie nach einem Takt Einzählen mit dem Metronom. Jede Note wird grün, wenn sie stimmt, gelb, wenn sie zu früh, zu spät oder in einer anderen Oktave kommt, und rot, wenn sie falsch ist oder fehlt. Wenn es noch nicht sitzt, hörst du, wie es klingt, und versuchst es noch einmal, oder du wiederholst die schwierigen Takte langsamer. Kein Mikrofon und kein MIDI-Keyboard? Stelle „Play with“ auf „Keys on screen“ und spiele in deinem eigenen Tempo: Dann zählen nur die Noten. „Wait for me“: Tippe auf „Start“ und spiel jede leuchtende Note auf deinem Instrument oder den Tasten auf dem Bildschirm; die Musik wartet auf die richtige, während die andere Hand von selbst spielt. Das Mikrofon hört eine Note auf einmal, und Kopfhörer helfen. Auch ein Ausschnitt aus einer importierten Partitur kann die Musik sein.",

  // templates/sing-back.html
  "Hear one note, an interval or a short melody, then sing or play it back. The microphone checks every note within the tolerance you choose, shows how many cents off each one was, and the level moves up or down with you.":
    "Hör einen Ton, ein Intervall oder eine kurze Melodie und sing oder spiel sie nach. Das Mikrofon prüft jeden Ton mit der Toleranz, die du wählst, zeigt, wie viele Cent jeder daneben lag, und das Level steigt oder sinkt mit dir.",
  "Pick what to sing back (start with One note) and press Start. Listen, then sing or play it back, holding each note for about half a second; any octave counts. Headphones help, so the microphone hears only you.":
    "Wähl, was du nachsingen willst (fang mit „One note“ an), und tippe auf „Start“. Hör zu, dann sing oder spiel es nach und halte jeden Ton etwa eine halbe Sekunde; jede Oktave zählt. Kopfhörer helfen, damit das Mikrofon nur dich hört.",

  // templates/song-studio.html
  "Open a song you have, or record one, and get it written down: its chords bar by bar, a lead sheet and a full score, with its key, tempo and sections. Separate the instruments to hear any part alone. Slow it down, loop any bars, change the key, and save as PDF, MusicXML or MIDI.":
    "Öffne einen Song, den du hast, oder nimm einen auf, und bekomm ihn aufgeschrieben: seine Akkorde Takt für Takt, ein Leadsheet und eine vollständige Partitur, mit Tonart, Tempo und Teilen. Trenne die Instrumente, um jede Stimme allein zu hören. Verlangsame ihn, loope beliebige Takte, ändere die Tonart und speichere als PDF, MusicXML oder MIDI.",
  "Press Open a song and choose a file, press Record yourself, or pick a saved recording. Song Studio listens and writes the song down: the chords first, then the notes, and the full score opens when it is ready. Chords follows the song bar by bar: press a bar to jump there or scroll to read ahead. Lead sheet is the melody with the chords above. For a full score with every instrument on its own staff, drums too, press Separate the instruments; in Stems each instrument has its own track to Solo, Mute or Save. Speed slows the song without changing its pitch, Key moves it to another key, and Loop repeats the bars from the one you press. A computer can't always tell 60 beats a minute from 120, or where a bar starts: Fix timing corrects that in one press, and the fix is kept for that song. Save gives a PDF, MusicXML or MIDI. Settings has the title, simpler chord names, a capo, the paper size and every player control. Chords and notes are estimates: check them by ear.":
    "Tippe auf „Open a song“ und wähl eine Datei, tippe auf „Record yourself“ oder wähl eine gespeicherte Aufnahme. Song Studio hört zu und schreibt den Song auf: zuerst die Akkorde, dann die Noten, und die vollständige Partitur öffnet sich, sobald sie fertig ist. „Chords“ folgt dem Song Takt für Takt: Tippe auf einen Takt, um dorthin zu springen, oder scrolle, um vorauszulesen. „Lead sheet“ ist die Melodie mit den Akkorden darüber. Für eine vollständige Partitur mit jedem Instrument auf einer eigenen Notenzeile, auch dem Schlagzeug, tippe auf „Separate the instruments“; unter „Stems“ hat jedes Instrument seine eigene Spur für „Solo“, „Mute“ oder „Save“. „Speed“ verlangsamt den Song, ohne die Tonhöhe zu ändern, „Key“ versetzt ihn in eine andere Tonart, und „Loop“ wiederholt die Takte ab dem, auf den du tippst. Ein Computer kann 60 Schläge pro Minute nicht immer von 120 unterscheiden, oder wo ein Takt beginnt: „Fix timing“ korrigiert das mit einem Tipp, und die Korrektur bleibt für diesen Song gespeichert. „Save“ gibt ein PDF, MusicXML oder MIDI. „Settings“ hat den Titel, einfachere Akkordnamen, einen Kapodaster, das Papierformat und alle Player-Regler. Akkorde und Noten sind Schätzungen: Prüf sie nach Gehör.",

  // templates/staff-paper.html
  "Make printable manuscript paper and save it as a PDF: plain staves or staves with a clef, piano grand staves, guitar staff with tab, tab alone, or drum and percussion staves, in the page size, staff size and spacing you want.":
    "Erstell druckbares Notenpapier und speichere es als PDF: leere Notensysteme oder mit Schlüssel, Klaviersysteme, Gitarrensystem mit Tabulatur, nur Tabulatur, oder Systeme für Schlagzeug und Percussion, in der Seitengröße, Systemgröße und dem Abstand, die du willst.",
  'Pick the paper, how many staves and how big; the preview shows the page as it will print. Add a title, name and date lines or bar lines if you like, then press Save PDF and print it at actual size (100%), not "fit to page".':
    "Wähl das Papier, wie viele Notensysteme und wie groß; die Vorschau zeigt die Seite so, wie sie gedruckt wird. Füg nach Belieben einen Titel, Linien für Name und Datum oder Taktstriche hinzu, tippe dann auf „Save PDF“ und druck in Originalgröße (100 %), nicht „an Seite anpassen“.",

  // templates/staff-writer.html
  "Write notes, intervals, scales and chords on the staff, spelled the way they're written: D♯ is not E♭. A wrong answer shows the right one beside yours, and you can hear both.":
    "Schreib Töne, Intervalle, Tonleitern und Akkorde ins Notensystem, richtig notiert: D♯ ist nicht E♭. Eine falsche Antwort zeigt die richtige neben deiner, und du kannst dir beide anhören.",
  "Pick Note, Interval, Scale or Chord, read what to write, tap it onto the staff (or type letters, # and - for sharps and flats) and press Check or Enter. Spelling counts: a note that sounds right but is spelled another way is wrong. The ones you miss come back more often; Challenge times a set of questions and keeps your best.":
    "Wähl „Note“, „Interval“, „Scale“ oder „Chord“, lies, was du schreiben sollst, tippe es ins Notensystem (oder gib Buchstaben ein, # und - für Kreuze und Bs) und tippe auf „Check“ oder drück Enter. Die Schreibweise zählt: Eine Note, die richtig klingt, aber anders geschrieben ist, ist falsch. Was du verfehlst, kommt öfter wieder; „Challenge“ stoppt die Zeit für eine Reihe von Fragen und merkt sich deine Bestleistung.",

  // templates/standard-metronome.html
  "An everyday metronome with everything in view: any tempo, time signatures from 1/4 to 12/8, eighths, triplets or sixteenths, and a tap on any beat to accent or silence it. Let it go silent for a few bars to test your time, speed up as you play, or click a groove.":
    "Ein Alltags-Metronom mit allem im Blick: jedes Tempo, Taktarten von 1/4 bis 12/8, Achtel, Triolen oder Sechzehntel und ein Tipp auf jeden Schlag, um ihn zu betonen oder stummzuschalten. Lass es ein paar Takte aussetzen, um dein Timing zu prüfen, lass es beim Spielen schneller werden oder lass einen Groove als Klick laufen.",
  "Set the tempo with − / +, the slider, the number or Tap tempo, then press Play. Tap a dot to make that beat an accent, silent or normal. Go silent drops the click for whole bars, or for beats at random: keep playing, and hear whether you are still together when it comes back. Speed up raises the tempo every few bars until it reaches yours, and puts it back when you stop. Pattern clicks a groove in place of plain beats; to make your own, open Settings. In 2/2 the tempo counts half notes; in 6/8, 9/8 and 12/8 it counts dotted quarters; in 3/8, 5/8 and 7/8 it counts eighths.":
    "Stell das Tempo mit − / +, dem Schieberegler, der Zahl oder „Tap tempo“ ein und tippe dann auf „Play“. Tippe auf einen Punkt, um diesen Schlag zu betonen, stummzuschalten oder normal zu machen. „Go silent“ nimmt den Klick für ganze Takte weg oder für zufällige Schläge: Spiel weiter und hör, ob ihr noch zusammen seid, wenn er zurückkommt. „Speed up“ erhöht das Tempo alle paar Takte, bis es deins erreicht, und setzt es zurück, wenn du aufhörst. „Pattern“ lässt einen Groove statt einfacher Schläge klicken; für deinen eigenen öffne „Settings“. Im 2/2 zählt das Tempo Halbe; im 6/8, 9/8 und 12/8 punktierte Viertel; im 3/8, 5/8 und 7/8 Achtel.",

  // templates/tab-riff-trainer.html
  "Learn a guitar or bass riff from tab: pick one, open your own file, or write one by pressing the notes on the neck. Loop the bars you need and let it speed up as you get it clean.":
    "Lerne ein Gitarren- oder Bassriff nach Tabulatur: Wähle eins aus, öffne deine eigene Datei oder schreibe eins, indem du die Töne auf dem Griffbrett drückst. Wiederhole die Takte, die du brauchst, und lass es schneller werden, sobald es sauber klingt.",
  "Pick a riff and press Start: after a one-bar count-in each note falls onto its string and fret while the tab lights up. Tap a bar to loop it, tap another to loop the bars between, and choose a Speed up to raise the tempo as it loops. To write a riff, press Write my own, choose a note length and press the notes on the neck: each press adds the next note. Press a note in the tab to change its length, its fret or how it's played, or to delete it. Open a file takes Guitar Pro, MusicXML and text tab.":
    "Wähl ein Riff und tippe auf „Start“: Nach einem Takt Einzähler fällt jeder Ton auf seine Saite und seinen Bund, und die Tabulatur leuchtet mit. Tippe auf einen Takt, um ihn zu wiederholen, auf einen zweiten, um alle Takte dazwischen zu wiederholen, und wähl ein „Speed up“, damit das Tempo dabei steigt. Zum Schreiben tippe auf „Write my own“, wähl eine Notenlänge und drücke die Töne auf dem Griffbrett: Jeder Druck fügt den nächsten Ton hinzu. Tippe auf einen Ton in der Tabulatur, um Länge, Bund oder Spielweise zu ändern oder ihn zu löschen. „Open a file“ liest Guitar Pro, MusicXML und Text-Tabulatur.",

  // templates/theory-calculator.html
  "Press the notes you're playing on a keyboard, guitar, bass or staff and see what they are: the chord, interval or scale, and the keys they belong to. Or pick a chord, scale, interval or Roman numeral and see where its notes lie on your instrument. Play it to hear it.":
    "Drücke die Töne, die du spielst, auf Klaviatur, Gitarre, Bass oder im Notensystem und sieh, was sie sind: der Akkord, das Intervall oder die Tonleiter und die Tonarten, zu denen sie gehören. Oder wähle einen Akkord, eine Tonleiter, ein Intervall oder eine römische Stufe und sieh, wo die Töne auf deinem Instrument liegen. Spiel es ab, um es zu hören.",
  "Name it: press some keys or frets (press one again to take it off) and read what they make. A guitar takes one note per string. Leave the key on Any to see every key the chord belongs to, or pick one to see the chord's job there and the chords that go with it. Find it: choose a chord, scale, interval or Roman numeral to see and hear its notes on your instrument. Use Staff, or type the notes, for written music, where F♯ and G♭ are different notes.":
    "„Name it“: Drücke ein paar Tasten oder Bünde (noch einmal drücken entfernt den Ton) und lies, was sie ergeben. Auf der Gitarre geht ein Ton pro Saite. Lass die Tonart auf „Any“, um alle Tonarten zu sehen, zu denen der Akkord gehört, oder wähle eine, um seine Aufgabe dort und die passenden Akkorde zu sehen. „Find it“: Wähle einen Akkord, eine Tonleiter, ein Intervall oder eine römische Stufe, um die Töne auf deinem Instrument zu sehen und zu hören. Nimm für geschriebene Musik „Staff“ oder tippe die Töne ein: Dort sind F♯ und G♭ verschiedene Töne.",

  // templates/trade-fours.html
  "Trade phrases with a virtual bandmate over a band. It plays, then it's your turn: echo its rhythm, echo its notes, or answer with your own. Each trade is scored.":
    "Tausch Phrasen mit einem virtuellen Bandkollegen über einer Band. Er spielt, dann bist du dran: Wiederhol seinen Rhythmus, wiederhol seine Töne oder antworte mit deinem eigenen. Jeder Wechsel wird bewertet.",
  "Choose what you do at the top, then press Start. The bandmate plays a phrase, then you get the same number of bars. The card says whose turn it is and counts you in. Echo the rhythm: tap or clap back exactly what you heard. Echo the notes: play the melody back on your instrument; it starts on the note you choose, and any octave counts. Your own answer: play any rhythm that stays in time. Start with 1 bar and Easy, then make the phrases longer or harder. 4 bars is trading fours, 8 is trading eights. With the microphone, wear headphones so it hears only you.":
    "Wähl oben, was du machst, und tippe dann auf „Start“. Der Bandkollege spielt eine Phrase, dann bekommst du gleich viele Takte. Die Karte sagt, wer dran ist, und zählt dich ein. „Echo the rhythm“: Tipp oder klatsch genau das zurück, was du gehört hast. „Echo the notes“: Spiel die Melodie auf deinem Instrument nach; sie beginnt auf dem Ton, den du wählst, und jede Oktave zählt. „Your own answer“: Spiel einen beliebigen Rhythmus, der im Takt bleibt. Fang mit 1 Takt und „Easy“ an und mach die Phrasen dann länger oder schwerer. 4 Takte sind Trading Fours, 8 sind Trading Eights. Mit dem Mikrofon trag Kopfhörer, damit es nur dich hört.",

  // templates/video-loop-practice.html
  "Play it, get the chords: record yourself or open a song and get a chord chart with the key and tempo. Or loop a passage of a YouTube, TikTok or Facebook video or your own recording, count clean reps, speed up each pass and mark the phrases.":
    "Spiel es, bekomm die Akkorde: Nimm dich auf oder öffne einen Song und bekomm ein Akkordblatt mit Tonart und Tempo. Oder loop eine Stelle aus einem YouTube-, TikTok- oder Facebook-Video oder deiner eigenen Aufnahme, zähl saubere Wiederholungen, werde bei jedem Durchgang schneller und markiere die Phrasen.",
  'Pick Online video or My recording at the top. My recording: press Record yourself and play, or open a song, solo or lesson from your device. When you stop recording the chords come by themselves; for a file press Find the chords. You get a chart, four bars a row, with the key and tempo; where it\'s unsure it says "C or Am?" and a tap picks the one you hear. Copy chart, or open it in Chord Play-Along. Drag across the waveform for a passage, add a marker at each phrase, and press Play to loop it slowed down; Speed up each pass gets a little faster every time. The − and + beside Loop move its start and end a little; on a computer, [ and ] set them where it is playing, the arrows skip 2 s, M adds a marker and 1 to 9 loop a phrase. Online video: paste a YouTube, TikTok or Facebook link and it loads above, or type a song and press Search YouTube. Set the passage with Mark start and Mark end and press Clean rep (or Space) each time you get it right. Each keeps its own settings.':
    "Wähl oben „Online video“ oder „My recording“. „My recording“: Tippe auf „Record yourself“ und spiel, oder öffne einen Song, ein Solo oder eine Unterrichtsstunde von deinem Gerät. Wenn du die Aufnahme stoppst, kommen die Akkorde von selbst; bei einer Datei tippe auf „Find the chords“. Du bekommst ein Chart, vier Takte pro Zeile, mit Tonart und Tempo; wo es unsicher ist, steht „C or Am?“, und ein Tipp wählt den, den du hörst. „Copy chart“, oder öffne es in Chord Play-Along. Zieh über die Wellenform, um eine Passage zu wählen, setz an jeder Phrase einen Marker und tippe auf „Play“, um sie verlangsamt zu loopen; „Speed up each pass“ wird mit jedem Durchgang etwas schneller. − und + neben „Loop“ verschieben Anfang und Ende ein wenig; am Computer setzen [ und ] sie dort, wo gerade gespielt wird, die Pfeiltasten springen 2 s, M setzt einen Marker und 1 bis 9 loopen eine Phrase. „Online video“: Füg einen Link von YouTube, TikTok oder Facebook ein, und er lädt oben, oder gib einen Song ein und tippe auf „Search YouTube“. Leg die Passage mit „Mark start“ und „Mark end“ fest und tippe jedes Mal auf „Clean rep“ (oder die Leertaste), wenn sie dir gelingt. Jedes behält seine eigenen Einstellungen.",

  // templates/vocal-warm-ups.html
  "For singers: sirens, five-note scales and lip trills played in your own comfortable range, moving up a half step at a time to the top and back down.":
    "Für Sängerinnen und Sänger: Sirenen, Fünftonleitern und Lippenflattern in deinem eigenen bequemen Umfang, die in Halbtonschritten bis nach oben steigen und wieder herunter.",
  "Choose your voice, or press Find my range and sing an easy low note, then an easy high one. Pick an exercise and press Start: you hear the key and the pattern, then sing it back, or sing along with the piano. The key moves up a half step each time to the top of your range, then back down. The arrows beside the key take you lower or higher. Never push: if a key feels strained, go lower or stop.":
    "Wähl deine Stimmlage, oder tippe auf „Find my range“ und sing einen bequemen tiefen Ton, dann einen bequemen hohen. Wähl eine Übung und tippe auf „Start“: Du hörst die Tonart und das Muster und singst es nach, oder du singst mit dem Klavier mit. Die Tonart steigt jedes Mal um einen Halbton bis zum oberen Ende deines Umfangs und geht dann wieder hinunter. Mit den Pfeilen neben der Tonart kommst du tiefer oder höher. Drücke nie: Wenn sich eine Tonart anstrengend anfühlt, geh tiefer oder hör auf.",
};

export default catalog;
