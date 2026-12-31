import type { Catalog } from "../translate";

/**
 * Brazilian Portuguese: você. Keys are the English text in the code (t, tn, msg); see docs/plans/i18n.md for the
 * glossary and style. Written by scripts/i18n.ts apply, grouped by the file that first uses each text.
 */
const catalog: Catalog = {
  // accuracy/AccuracyLink.tsx
  "How accurate is this?": "Qual é a precisão?",

  // app/AboutPage.tsx
  "About Practice Lab": "Sobre o Practice Lab",
  "Practice Lab Music turns lessons and ideas into custom music practice tools. Try a free ear trainer and learn how your data is handled.":
    "O Practice Lab Music transforma aulas e ideias em ferramentas de prática musical sob medida. Experimente um treino de percepção musical grátis e veja como seus dados são tratados.",
  "About {site}": "Sobre o {site}",
  "Practice Lab Music is a set of free music practice tools: metronomes, ear trainers, tuners and rhythm drills, with no account needed.":
    "O Practice Lab Music é um conjunto de ferramentas grátis para praticar música: metrônomos, treinos de percepção musical, afinadores e exercícios de ritmo, sem precisar de conta.",
  "Practice Lab Music is a set of free music practice tools that run in your browser: metronomes, ear trainers, tuners and rhythm drills, with no account needed.":
    "O Practice Lab Music é um conjunto de ferramentas grátis para praticar música que funcionam no seu navegador: metrônomos, treinos de percepção musical, afinadores e exercícios de ritmo, sem precisar de conta.",
  "Keep the ones you like, put them in a routine, and plan it on your calendar.":
    "Guarde as que você gostar, coloque-as em uma rotina e planeje tudo no seu calendário.",
  "When you need something more specific, describe it and AI builds a practice tool made for you.":
    "Quando precisar de algo mais específico, descreva e a IA cria uma ferramenta de prática feita para você.",
  "Try a two-minute drill": "Experimente um exercício de dois minutos",
  "Browse {count} free tools": "Veja {count} ferramentas grátis",
  "Build your own tool": "Crie sua própria ferramenta",
  "Start practicing": "Comece a praticar",
  "Each tool opens straight away, free and without signing in. Your progress is saved on this device.":
    "Cada ferramenta abre na hora, grátis e sem precisar entrar. Seu progresso fica salvo neste dispositivo.",
  "Each tool opens straight away, free and without signing in. Your progress is saved in this browser.":
    "Cada ferramenta abre na hora, grátis e sem precisar entrar. Seu progresso fica salvo neste navegador.",
  "Wondering how far to trust the tuner and the timing tools? See {accuracy}, with the measured figures and what they leave out.":
    "Quer saber quanto pode confiar no afinador e nas ferramentas de ritmo? Veja {accuracy}, com os números medidos e o que eles não cobrem.",
  "how accurate Practice Lab is": "a precisão do Practice Lab",
  "Try one right here": "Experimente uma aqui mesmo",
  "This is a real Practice Lab tool, running on this page: the Ear Trainer, on intervals. Press Start, listen, and pick the interval. No account needed.":
    "Esta é uma ferramenta real do Practice Lab, rodando nesta página: o treino de percepção, com intervalos. Toque em “Start”, ouça e escolha o intervalo. Não precisa de conta.",
  "Every tool works like this. Keep the ones you like, put them in a routine with a few minutes each, and plan the routine on your calendar. [How it all fits together](/guides) · [Open it full size](/practice/interval-ear-training)":
    "Todas as ferramentas funcionam assim. Guarde as que você gostar, coloque-as em uma rotina com alguns minutos para cada uma e planeje a rotina no seu calendário. [Como tudo se encaixa](/guides) · [Abrir em tamanho completo](/practice/interval-ear-training)",
  "What you can do": "O que você pode fazer",
  "**Practice with ready-made tools** from the [templates](/templates).":
    "**Pratique com ferramentas prontas** dos [modelos](/templates).",
  "**Find tools other musicians made** in the [community library](/community).":
    "**Encontre ferramentas criadas por outros músicos** na [biblioteca da comunidade](/community).",
  "**Make your own** on practicelabmusic.com: sign in with the same account and it shows up in your library here.":
    "**Crie as suas** em practicelabmusic.com: entre com a mesma conta e elas aparecem aqui na sua biblioteca.",
  "New here? The [guides](/guides) walk through [practicing with routines](/guides/practice-routines) and [saving and sharing](/guides/save-and-share).":
    "É novo por aqui? Os [guias](/guides) mostram como [praticar com rotinas](/guides/practice-routines) e como [salvar e compartilhar](/guides/save-and-share).",
  "**Build a tool** from a sentence, or start from one of the [ready-made templates](/templates).":
    "**Crie uma ferramenta** a partir de uma frase, ou comece com um dos [modelos prontos](/templates).",
  "**Turn a lesson into a plan.** [Paste your notes or a transcript](/lessons/new) to get clean notes and drills.":
    "**Transforme uma aula em um plano.** [Cole suas anotações ou uma transcrição](/lessons/new) para receber notas organizadas e exercícios.",
  "**Practice on a schedule** with routines and the [practice calendar](/calendar).":
    "**Pratique com uma agenda** usando rotinas e o [calendário de prática](/calendar).",
  "**Share and find tools** in the [community library](/community).":
    "**Compartilhe e encontre ferramentas** na [biblioteca da comunidade](/community).",
  "New here? The [guides](/guides) walk through [building a tool](/guides/build-a-tool), [practicing with routines](/guides/practice-routines), [turning a lesson into a routine](/guides/lessons-to-routines) and [saving and sharing](/guides/save-and-share). Developers: see the [developer guide](/guides/developers).":
    "É novo por aqui? Os [guias](/guides) mostram como [criar uma ferramenta](/guides/build-a-tool), [praticar com rotinas](/guides/practice-routines), [transformar uma aula em rotina](/guides/lessons-to-routines) e [salvar e compartilhar](/guides/save-and-share). Desenvolvedores: vejam o [guia para desenvolvedores](/guides/developers).",
  "See pricing": "Ver preços",
  "Browse the free practice tools": "Veja as ferramentas de prática grátis",
  "Your data": "Seus dados",
  "If you use your own OpenRouter key, it is encrypted in your browser.":
    "Se você usar sua própria chave do OpenRouter, ela é criptografada no seu navegador.",
  "Every tool runs in a locked-down sandbox on a separate site. It can't read your key, your account or your other tools. If a tool uses the microphone, it gets pitch and timing from the app, never the raw audio.":
    "Cada ferramenta roda em um ambiente isolado, em outro site. Ela não consegue ler sua chave, sua conta nem suas outras ferramentas. Se uma ferramenta usa o microfone, ela recebe do app a afinação e o tempo, nunca o áudio bruto.",
  "You can export or delete everything from [Settings](/settings). [Where your data goes](/guides/your-data) explains each place it's kept, and the [privacy policy](/privacy) has the details.":
    "Você pode exportar ou apagar tudo em [Configurações](/settings). [Para onde vão seus dados](/guides/your-data) explica cada lugar onde eles ficam, e a [política de privacidade](/privacy) traz os detalhes.",
  "Sound credits": "Créditos dos sons",
  "All are recorded samples, trimmed and re-encoded to load quickly.":
    "Todas são amostras gravadas, cortadas e recodificadas para carregar rápido.",
  "Score credits": "Créditos das partituras",
  "The scores and tabs in the library (Library… beside a tool's music, and in tools that open scores) are public domain or free to share with credit:":
    "As partituras e tablaturas da biblioteca (Biblioteca… ao lado da música de uma ferramenta, e nas ferramentas que abrem partituras) são de domínio público ou de livre compartilhamento com crédito:",
  "Every file, with its source and licence: [the full list]({url}).":
    "Cada arquivo, com sua fonte e licença: [a lista completa]({url}).",
  "Get in touch": "Fale conosco",
  "Questions, ideas, bugs, or a tool you wish existed: it goes straight to the person who builds Practice Lab.":
    "Perguntas, ideias, bugs ou uma ferramenta que você gostaria que existisse: tudo vai direto para quem cria o Practice Lab.",
  "This form is also the private place to report a security problem. It is emailed and is not posted on GitHub. Don't include a live key or password.":
    "Este formulário também é o lugar privado para informar um problema de segurança. Ele é enviado por e-mail e não é publicado no GitHub. Não inclua uma chave ativa nem uma senha.",
  "Thanks! Your message was sent. You can send another below.":
    "Obrigado! Sua mensagem foi enviada. Você pode enviar outra abaixo.",

  // app/Account.tsx
  "Sign in": "Entrar",
  "Saved on this device": "Salvo neste dispositivo",
  "Account: {name}": "Conta: {name}",
  "Your tools are saved to your account.":
    "Suas ferramentas ficam salvas na sua conta.",
  Settings: "Configurações",
  "Send feedback": "Enviar feedback",
  Admin: "Administração",
  "Sign out": "Sair",

  // app/AiOptions.tsx
  "Your key": "Sua chave",
  Free: "Grátis",
  Credits: "Créditos",
  "{count} builds left, once. It does not reset.":
    "Restam {count} criações, uma única vez. Não renova.",
  "Once per account. It does not reset.": "Uma vez por conta. Não renova.",
  "{count} requests left, once. It does not reset.":
    "Restam {count} pedidos, uma única vez. Não renova.",
  "Practice Lab's model": "o modelo do Practice Lab",
  Effort: "Esforço",
  "AI options": "Opções de IA",
  Options: "Opções",
  "How this request runs": "Como este pedido é feito",
  "Who pays": "Quem paga",
  "Your OpenRouter key": "Sua chave do OpenRouter",
  "Saved on this device.": "Salva neste dispositivo.",
  "This computer's key.": "A chave deste computador.",
  "Not added yet.": "Ainda não adicionada.",
  "Free allowance": "Cota grátis",
  "Then your credits are used.": "Depois, seus créditos são usados.",
  "Paid credits": "Créditos pagos",
  "Enough for a request.": "Dá para um pedido.",
  "Not enough for a request.": "Não dá para um pedido.",
  "Plan & billing": "Plano e cobrança",
  "Server key": "Chave do servidor",
  "Add API key": "Adicionar chave de API",
  "Free builds use {model}. The allowance is once per account. Model and effort apply when you use your key or credits.":
    "As criações grátis usam {model}. A cota é uma vez por conta. Modelo e esforço valem quando você usa sua chave ou seus créditos.",
  "Free AI uses Auto: it picks the model for each request, or uses {model} if it can't. The allowance is once per account. Model and effort apply when you use your key or credits.":
    "A IA grátis usa o Auto: ele escolhe o modelo para cada pedido, ou usa {model} se não conseguir. A cota é uma vez por conta. Modelo e esforço valem quando você usa sua chave ou seus créditos.",
  Plan: "Plano",
  "Skipped. You can turn it back on under More.":
    "Pulado. Você pode ativá-lo de novo em Mais.",
  "A short plan before each new tool. Auto uses Claude Sonnet 5.5.":
    "Um plano curto antes de cada ferramenta nova. O Auto usa o Claude Sonnet 5.5.",
  "The plan has 8 seconds. A slower model, such as Opus or Fable, may miss that, and then your tool is built without a plan.":
    "O plano tem 8 segundos. Um modelo mais lento, como o Opus ou o Fable, pode não terminar a tempo, e então sua ferramenta é criada sem plano.",
  Build: "Criar",
  "Planner model": "Modelo do planejador",
  Model: "Modelo",
  "Auto uses Claude Sonnet 5.5, or Claude Opus 5.5 for harder requests.":
    "O Auto usa o Claude Sonnet 5.5, ou o Claude Opus 5.5 para pedidos mais difíceis.",
  "Plan step": "Etapa do plano",
  "Plan first": "Primeiro um plano",
  "Skip the plan": "Pular o plano",
  "Skipping it is quicker and costs a little less, but the tool may miss what you meant.":
    "Pular é mais rápido e custa um pouco menos, mas a ferramenta pode não captar o que você queria.",
  "Example tools": "Ferramentas de exemplo",
  "Auto, up to 3": "Auto, até 3",
  None: "Nenhuma",
  "Finished tools the AI learns from when it writes a new one. Fewer cost less; more give it more to go by.":
    "Ferramentas prontas com que a IA aprende ao escrever uma nova. Menos custam menos; mais dão a ela mais em que se basear.",
  Instructions: "Instruções",
  Standard: "Padrão",
  Shorter: "Mais curtas",
  "What the AI reads about building tools. Shorter costs a little less, but the tool may need more fixing or fit a phone less well.":
    "O que a IA lê sobre criar ferramentas. Mais curtas custam um pouco menos, mas a ferramenta pode precisar de mais correções ou se ajustar pior ao celular.",
  "Back to the defaults": "Voltar aos padrões",
  "This version was made with: {choices}":
    "Esta versão foi feita com: {choices}",
  "Auto asks Claude Opus 5.5 (low effort) which model suits each request, weighing quality, speed and cost. That short check is paid like the request.":
    "O Auto pergunta ao Claude Opus 5.5 (esforço baixo) qual modelo combina com cada pedido, pesando qualidade, velocidade e custo. Essa consulta rápida é paga como o pedido.",
  "Credits can use the recommended models.":
    "Os créditos podem usar os modelos recomendados.",
  "{choice} (default)": "{choice} (padrão)",
  More: "Mais",
  Skipped: "Pulado",

  // app/AiProgress.tsx
  "Working…": "Trabalhando…",
  "Choose a model": "Escolher um modelo",

  // app/AnnouncementBanner.tsx
  "Dismiss announcement": "Dispensar aviso",

  // app/App.tsx
  "On the website | Practice Lab": "No site | Practice Lab",
  "On the website": "No site",
  "Building and editing tools isn't part of the app. Your tools and the templates are all here to practise with. [Back to the library](/).":
    "Criar e editar ferramentas não faz parte do app. Suas ferramentas e os modelos estão todos aqui para você praticar. [Voltar à biblioteca](/).",
  "Live lessons are on the website, practicelabmusic.com. [Back to the library](/).":
    "As aulas ao vivo ficam no site, practicelabmusic.com. [Voltar à biblioteca](/).",
  About: "Sobre",
  Guides: "Guias",
  Templates: "Modelos",
  Pricing: "Preços",
  "Terms of use": "Termos de uso",
  "Privacy policy": "Política de privacidade",
  "Not found | Practice Lab": "Não encontrada | Practice Lab",
  "Skip to content": "Pular para o conteúdo",
  "Skip to the tool": "Pular para a ferramenta",

  // app/BannerText.tsx
  Less: "Menos",

  // app/BuildingElsewhereNotice.tsx
  "Your tool is still being built. A note will show here when it's ready, and it will be in [Your tools](/tools).":
    "Sua ferramenta ainda está sendo criada. Um aviso vai aparecer aqui quando ela estiver pronta, e ela vai estar em [Suas ferramentas](/tools).",

  // app/BuyCredits.tsx
  "Buy credits": "Comprar créditos",
  "Checkout didn't open (the server answered {status}).":
    "O pagamento não abriu (o servidor respondeu {status}).",
  "Opening checkout…": "Abrindo o pagamento…",
  "{label}: {credits} for {price}": "{label}: {credits} por {price}",
  "Buy {credits} credits, {price}": "Comprar {credits} créditos, {price}",
  "About {count} more builds. [Other packs](/settings#billing)":
    "Cerca de {count} criações a mais. [Outros pacotes](/settings#billing)",

  // app/ConfirmDialog.tsx
  "Type {word} to confirm": "Digite {word} para confirmar",
  Cancel: "Cancelar",

  // app/ContactForm.tsx
  "Speak your message": "Fale sua mensagem",
  Message: "Mensagem",
  Send: "Enviar",
  "The contact form isn't set up on this copy of Practice Lab.":
    "O formulário de contato não está configurado nesta cópia do Practice Lab.",
  "Also filed as public GitHub issue #{number}.":
    "Também registrado como issue público nº {number} no GitHub.",
  "The public issue wasn't filed: {error} Your message was still delivered.":
    "O issue público não foi registrado: {error} Sua mensagem foi entregue mesmo assim.",
  "Filed as public GitHub issue #{number}. The email didn't send: {error}":
    "Registrado como issue público nº {number} no GitHub. O e-mail não foi enviado: {error}",
  "Sending…": "Enviando…",
  "Send the pictures again": "Enviar as imagens de novo",
  "Your message was sent, but not the pictures.":
    "Sua mensagem foi enviada, mas as imagens não.",
  "The pictures were sent.": "As imagens foram enviadas.",
  "Picture {number}": "Imagem {number}",
  "Reading picture…": "Lendo imagem…",
  "Add up to 3 pictures, such as screenshots: press the camera, or paste or drop them here.":
    "Adicione até 3 imagens, como capturas de tela: toque na câmera, ou cole ou solte aqui.",
  "Your email": "Seu e-mail",
  "(optional, if you'd like a reply)": "(opcional, se quiser uma resposta)",
  "Couldn't send: {error}": "Não foi possível enviar: {error}",
  "This looks like a key or token. It will be emailed privately and will not be posted on GitHub. Take it out if you didn't mean to include it.":
    "Isso parece uma chave ou um token. Vai ser enviado por e-mail de forma privada e não será publicado no GitHub. Remova se não queria incluir.",
  "Sent with Formspree. Your message and email (if you give one) are only used to read and answer it.":
    "Enviado pelo Formspree. Sua mensagem e seu e-mail (se informar) só são usados para ler e responder.",
  "The same message, without your email, is also posted as an issue on Practice Lab's public GitHub page. The email and the issue are sent separately, so one can succeed if the other doesn't. Leave out anything private, including keys.":
    "A mesma mensagem, sem o seu e-mail, também é publicada como issue na página pública do Practice Lab no GitHub. O e-mail e o issue são enviados separadamente, então um pode dar certo mesmo que o outro falhe. Não inclua nada privado, como chaves.",
  "Pictures are never posted. They are emailed privately to the person who builds Practice Lab, and only they see them.":
    "As imagens nunca são publicadas. Elas são enviadas por e-mail de forma privada para quem cria o Practice Lab, e ninguém mais as vê.",

  // app/CopyButton.tsx
  Copied: "Copiado",
  "Couldn't copy": "Não foi possível copiar",
  Copy: "Copiar",

  // app/Credits.messages.ts
  "What you have, what's left, and what you can buy. Questions about a payment? [Contact us](/feedback).":
    "O que você tem, o que resta e o que pode comprar. Dúvidas sobre um pagamento? [Fale com a gente](/feedback).",
  "Your plan and credits belong to your account.":
    "Seu plano e seus créditos pertencem à sua conta.",
  "Sign in with Google": "Entrar com o Google",
  "Thanks for your purchase. Your credits appear below as soon as Stripe confirms the payment, usually within a few seconds. Reload if they don't.":
    "Obrigado pela compra. Seus créditos aparecem abaixo assim que o Stripe confirmar o pagamento, normalmente em poucos segundos. Recarregue se não aparecerem.",
  "Checkout was cancelled. You weren't charged.":
    "O pagamento foi cancelado. Você não foi cobrado.",
  "Your plan": "Seu plano",
  "You've added your own OpenRouter key, so AI requests use it and OpenRouter bills you directly. Your free allowance and credits aren't used.":
    "Você adicionou sua própria chave do OpenRouter, então os pedidos de IA usam essa chave e o OpenRouter cobra você diretamente. Sua cota grátis e seus créditos não são usados.",
  "Tool builds": "Criações de ferramentas",
  "Lesson notes and planner requests":
    "Pedidos de anotações de aula e do planejador",
  "Includes free tool builds and AI requests to get you started.":
    "Inclui criações de ferramentas e pedidos de IA grátis para você começar.",
  "What the free plan includes": "O que o plano grátis inclui",
  "{left} of {total} left": "Restam {left} de {total}",
  "About {builds} tool builds on Claude Opus 5.5 at medium effort. Credits never expire.":
    "Cerca de {builds} criações de ferramentas no Claude Opus 5.5 com esforço médio. Os créditos não expiram.",
  "About 1 tool build on Claude Opus 5.5 at medium effort. Credits never expire.":
    "Cerca de 1 criação de ferramenta no Claude Opus 5.5 com esforço médio. Os créditos não expiram.",
  "Too few to start a request: {needed} are set aside while one runs. They pay for page help, and never expire.":
    "Poucos para começar um pedido: {needed} ficam reservados enquanto ele roda. Servem para a ajuda da página e não expiram.",
  "Credits pay for AI once your free allowance is used. They never expire.":
    "Os créditos pagam a IA depois que sua cota grátis acaba. Eles não expiram.",
  "You're out of credits.": "Seus créditos acabaram.",
  Buy: "Comprar",
  "{credits} credits": "{credits} créditos",
  "About {builds} tool builds": "Cerca de {builds} criações de ferramentas",
  "Credit packs": "Pacotes de créditos",
  "Buying credits isn't open yet.": "Ainda não é possível comprar créditos.",
  "Includes applicable tax": "Impostos incluídos",
  "Plus applicable tax": "Mais impostos aplicáveis",
  "Review your total in Stripe before paying. Stripe handles your card details.":
    "Confira o total no Stripe antes de pagar. O Stripe cuida dos dados do seu cartão.",
  "The server answered {status}": "O servidor respondeu {status}",
  "How credits are used": "Como os créditos são usados",
  "**Your own OpenRouter key comes first.** With one added, AI uses it and OpenRouter bills you; credits aren't touched.":
    "**Sua própria chave do OpenRouter vem primeiro.** Com uma chave adicionada, a IA usa essa chave e o OpenRouter cobra você; os créditos não são usados.",
  "**Then your plan's free allowance.**":
    "**Depois, a cota grátis do seu plano.**",
  "**Then credits**, for building and changing tools and drawing their pictures, lesson notes and the planner, page help (also with your own key), and the live-lesson relay when a direct call can't connect. Each request uses credits according to the model and how much work it does, and a request that fails uses none. If your credits run out part-way through a build, you pay for the part that was done, and can add credits to carry on.":
    "**Depois, os créditos**, para criar e mudar ferramentas e desenhar as imagens delas, anotações de aula e o planejador, a ajuda da página (também com sua própria chave) e o retransmissor das aulas ao vivo quando uma chamada direta não conecta. Cada pedido usa créditos conforme o modelo e o trabalho feito, e um pedido que falha não usa nenhum. Se seus créditos acabarem no meio de uma criação, você paga a parte que já foi feita e pode adicionar créditos para continuar.",
  Activity: "Atividade",
  Date: "Data",
  What: "Item",
  "Nothing yet. Purchases and the credits each request uses appear here.":
    "Nada ainda. As compras e os créditos usados em cada pedido aparecem aqui.",
  "Loading…": "Carregando…",
  "Credit pack": "Pacote de créditos",
  "AI request": "Pedido de IA",
  "Live-lesson relay, 1 hour": "Retransmissor de aula ao vivo, 1 hora",
  "Page help question": "Pergunta de ajuda da página",
  "Refund didn't go through; credits restored":
    "O reembolso não foi concluído; créditos devolvidos",
  "Refunded to your card": "Reembolsado no seu cartão",
  "Added by Practice Lab": "Adicionados pelo Practice Lab",
  Adjustment: "Ajuste",
  "Refunds and cancellations": "Reembolsos e cancelamentos",
  "**Credits:** refund the credits you haven't used whenever you like. It happens straight away, with nothing to approve: the money (including the sales tax you paid on it) goes back to the card you paid with, and banks usually show it within 5–10 business days. Credits you've used, and credits Practice Lab added for you, aren't refundable.":
    "**Créditos:** reembolse os créditos não usados quando quiser. É imediato, sem nada para aprovar: o dinheiro (incluindo o imposto que você pagou) volta para o cartão usado no pagamento, e os bancos costumam mostrar em 5 a 10 dias úteis. Créditos já usados e créditos que o Practice Lab adicionou para você não são reembolsáveis.",
  "**Deleting your account** refunds your unused credits automatically.":
    "**Apagar sua conta** reembolsa automaticamente seus créditos não usados.",
  "{credits} unused credits": "{credits} créditos não usados",
  "About {money}, based on what you originally paid":
    "Cerca de {money}, com base no que você pagou originalmente",
  "Refund unused credits": "Reembolsar créditos não usados",
  "Refunding…": "Reembolsando…",
  "Refunded {money} to your card. Banks usually show it within 5–10 business days. ":
    "Reembolsamos {money} no seu cartão. Os bancos costumam mostrar em 5 a 10 dias úteis. ",
  "We couldn't refund {credits} credits automatically, so we'll refund them to your card by hand within 10 days.":
    "Não conseguimos reembolsar {credits} créditos automaticamente, então vamos reembolsá-los manualmente no seu cartão em até 10 dias.",
  "Couldn't refund your credits. Try again, or use the contact form on the About page.":
    "Não foi possível reembolsar seus créditos. Tente de novo, ou use o formulário de contato da página Sobre.",
  "Refund {credits} unused credits?":
    "Reembolsar {credits} créditos não usados?",
  "Your {credits} unused credits are removed from your balance, and about {money} goes back to the card you paid with. The refund is based on your original charge, including any sales tax you paid.":
    "Seus {credits} créditos não usados saem do seu saldo, e cerca de {money} voltam para o cartão usado no pagamento. O reembolso se baseia na cobrança original, incluindo os impostos pagos.",
  "Credits you've already used, and credits Practice Lab added for you, can't be refunded. You can buy credits again any time.":
    "Créditos já usados e créditos que o Practice Lab adicionou para você não podem ser reembolsados. Você pode comprar créditos de novo quando quiser.",
  "Refund now": "Reembolsar agora",

  // app/Credits.tsx
  "The credits you bought and haven't used are removed from your balance, and what you paid for them goes back to the card you paid with, including any sales tax.":
    "Os créditos que você comprou e não usou saem do seu saldo, e o que você pagou por eles volta para o cartão usado no pagamento, incluindo os impostos.",
  "Your credits didn't load.": "Seus créditos não carregaram.",
  "You don't have any unused purchased credits to refund.":
    "Você não tem créditos comprados não usados para reembolsar.",
  "Only the credits you bought are refunded.":
    "Só os créditos que você comprou são reembolsados.",

  // app/FeedbackPage.tsx
  "Feedback | Practice Lab": "Feedback | Practice Lab",
  "Send feedback about Practice Lab.": "Envie feedback sobre o Practice Lab.",
  "Report the AI limit": "Informar o limite da IA",
  "Paid AI stopped with a spending limit.\nWhat I was doing: ":
    "A IA paga parou por um limite de gastos.\nO que eu estava fazendo: ",
  "Send report": "Enviar relatório",
  "Practice Lab is still in testing, so its AI spending has set limits. Tell us what you were doing when it stopped. Once we've read it, we'll add **$5 of credits (500)** to your account, usually within a day or two.":
    "O Practice Lab ainda está em testes, então o gasto com IA tem limites definidos. Conte o que você estava fazendo quando parou. Depois de ler, vamos adicionar **US$ 5 em créditos (500)** à sua conta, normalmente em um ou dois dias.",
  "Thanks for the report! We'll add your $5 of credits once we've read it.":
    "Obrigado pelo relatório! Vamos adicionar seus US$ 5 em créditos depois de ler.",
  "Back to practicing": "Voltar a praticar",
  "Share your feedback": "Compartilhe sua opinião",
  "Tell us what's confusing, broken, slow or missing, and what you'd change. Specifics help most: which page, what you tried, what you expected.":
    "Conte o que está confuso, quebrado, lento ou faltando, e o que você mudaria. Detalhes ajudam muito: qual página, o que você tentou e o que esperava.",
  "If we use your feedback, we'll add **500 free credits** to your account for paid AI.":
    "Se usarmos o seu feedback, vamos adicionar **500 créditos grátis** à sua conta para a IA paga.",
  "Thanks! We read every message. If we use yours, the credits will show up in your account. Got more? Write it below.":
    "Obrigado! Lemos todas as mensagens. Se usarmos a sua, os créditos vão aparecer na sua conta. Tem mais? Escreva abaixo.",
  "Ideas, bugs, a tool you wish existed: it all goes straight to the person who builds Practice Lab.":
    "Ideias, bugs, uma ferramenta que você gostaria que existisse: tudo vai direto para quem cria o Practice Lab.",
  "Reporting a security problem? Use the [About page form](/about#contact) instead. That message is emailed privately and is not posted on GitHub.":
    "Vai informar um problema de segurança? Use o [formulário da página Sobre](/about#contact). Essa mensagem é enviada por e-mail de forma privada e não é publicada no GitHub.",
  "Thanks! Your message was sent. Got another? Write it below.":
    "Obrigado! Sua mensagem foi enviada. Tem outra? Escreva abaixo.",

  // app/GetAppBanner.tsx
  "Practice Lab for {device}": "Practice Lab para {device}",
  "Get the app": "Baixar o app",
  "Close the app banner": "Fechar o aviso do app",

  // app/InstrumentSounds.tsx
  "Couldn't play that sound.": "Não foi possível tocar esse som.",

  // app/KeySettings.tsx
  "Checking with OpenRouter…": "Verificando com o OpenRouter…",
  "That doesn't look like an OpenRouter key. OpenRouter keys start with sk-or-v1-.":
    "Isso não parece uma chave do OpenRouter. As chaves do OpenRouter começam com sk-or-v1-.",
  "Couldn't save the key.": "Não foi possível salvar a chave.",
  "Saved. AI requests still use your paid credits. To use your key, choose it in Options.":
    "Salva. Os pedidos de IA continuam usando seus créditos pagos. Para usar sua chave, escolha-a em Opções.",
  "Saved. Your free AI is used first, then your key. To use only your key, choose it in Options.":
    "Salva. Primeiro é usada sua IA gratuita, depois sua chave. Para usar só sua chave, escolha-a em Opções.",
  "Saved. Tools are now generated with your key.":
    "Salva. Agora as ferramentas são geradas com a sua chave.",
  "Key removed from this browser.": "Chave removida deste navegador.",
  "Couldn't remove the key.": "Não foi possível remover a chave.",
  "Using your key": "Usando sua chave",
  Test: "Testar",
  Remove: "Remover",
  "This server has its own key, so you can generate without one. Add yours to use your own OpenRouter account.":
    "Este servidor tem a própria chave, então você pode gerar sem uma. Adicione a sua para usar sua própria conta do OpenRouter.",
  "Add a key to generate tools. You pay OpenRouter directly for what you use.":
    "Adicione uma chave para gerar ferramentas. Você paga direto ao OpenRouter pelo que usar.",
  "How to get a key": "Como conseguir uma chave",
  "Practice Lab uses OpenRouter, a service that gives one account access to many AI models. You pay OpenRouter for what you use, and you decide the limit.":
    "O Practice Lab usa o OpenRouter, um serviço que dá acesso a muitos modelos de IA com uma só conta. Você paga ao OpenRouter pelo que usar e decide o limite.",
  "**Create an account** at [openrouter.ai](https://openrouter.ai) with *Sign up*.":
    "**Crie uma conta** em [openrouter.ai](https://openrouter.ai) com *Sign up*.",
  "**Add credits** on the [Credits page](https://openrouter.ai/settings/credits). A few dollars is plenty to start. OpenRouter adds a small fee to each purchase.":
    "**Adicione créditos** na [página de créditos](https://openrouter.ai/settings/credits). Alguns dólares bastam para começar. O OpenRouter cobra uma pequena taxa em cada compra.",
  '**Create a key** on the [Keys page](https://openrouter.ai/keys). Name it "Practice Lab" and set a **credit limit** (for example $5), so the key can never spend more than that.':
    '**Crie uma chave** na [página de chaves](https://openrouter.ai/keys). Dê o nome "Practice Lab" e defina um **limite de crédito** (por exemplo, US$ 5), para que a chave nunca gaste mais que isso.',
  "**Copy the key** (it starts with `sk-or-v1-`), paste it below and press *Save*. Practice Lab checks it with OpenRouter before saving.":
    "**Copie a chave** (ela começa com `sk-or-v1-`), cole abaixo e toque em *Salvar*. O Practice Lab verifica a chave com o OpenRouter antes de salvar.",
  "Each build shows what it cost under the prompt box. Auto, the default, picks a model for each request; cheaper models in the model picker cost less per build.":
    "Cada criação mostra quanto custou abaixo da caixa de texto. O Auto, que é o padrão, escolhe um modelo para cada pedido; modelos mais baratos no seletor custam menos por criação.",
  "Replace with a new key": "Substituir por uma nova chave",
  Save: "Salvar",
  "If a key leaks, delete it on the [Keys page](https://openrouter.ai/keys) and make a new one.":
    "Se uma chave vazar, apague-a na [página de chaves](https://openrouter.ai/keys) e crie uma nova.",
  "The key is encrypted in this browser with a key that can't be exported, and is only ever sent to openrouter.ai.":
    "A chave é criptografada neste navegador com uma chave que não pode ser exportada, e só é enviada para openrouter.ai.",
  "Tools can't read it: they run on a separate, sandboxed origin.":
    "As ferramentas não conseguem lê-la: elas rodam em uma origem separada e isolada.",
  "Anyone using this browser profile can still use it. Remove it on shared computers.":
    "Qualquer pessoa que use este perfil do navegador ainda pode usá-la. Remova em computadores compartilhados.",
  "OpenRouter API key": "Chave de API do OpenRouter",
  Close: "Fechar",

  // app/MissingItem.tsx
  "Still on this device": "Ainda neste dispositivo",
  "You saved this before you signed in, so it isn't in your account yet. Nothing is lost: press Move to my account.":
    "Você salvou isto antes de entrar, então ainda não está na sua conta. Nada foi perdido: pressione Mover para minha conta.",

  // app/NativeVersionGate.tsx
  "the App Store": "a App Store",
  "Google Play": "o Google Play",
  "Update Practice Lab": "Atualize o Practice Lab",
  "This version of Practice Lab Music is too old to keep working. Update it to the newest version to carry on practicing. Your tools, routines and progress are kept.":
    "Esta versão do Practice Lab Music é antiga demais para continuar funcionando. Atualize para a versão mais recente para continuar praticando. Suas ferramentas, rotinas e progresso são mantidos.",
  "Open {store}": "Abrir {store}",
  "Open {store} on this phone, find Practice Lab Music and tap Update.":
    "Abra {store} neste celular, encontre o Practice Lab Music e toque em Atualizar.",
  "Practice Lab Music {version} is out. Update it from {store} when you can.":
    "O Practice Lab Music {version} chegou. Atualize pela {store} quando puder.",
  Update: "Atualizar",
  Dismiss: "Dispensar",

  // app/PageBack.tsx
  Back: "Voltar",
  "Back to the previous page": "Voltar à página anterior",

  // app/PageErrorBoundary.tsx
  "Something went wrong": "Algo deu errado",
  "This page couldn't be shown. {reload} or go [back to the library](/).":
    "Não foi possível mostrar esta página. {reload} ou [volte à biblioteca](/).",
  Reload: "Recarregar",
  "Practice Lab was just updated": "O Practice Lab acabou de ser atualizado",
  "Loading the new version…": "Carregando a nova versão…",
  "This page needs the new version. {reload} to get it; anything you were building carries on.":
    "Esta página precisa da nova versão. {reload} para obtê-la; o que você estava criando continua.",

  // app/PagePlaceholder.tsx
  "Loading page…": "Carregando página…",

  // app/PageShare.tsx
  "Link copied": "Link copiado",
  "Couldn’t copy automatically": "Não foi possível copiar automaticamente",
  "Share on {site}": "Compartilhar no {site}",
  "Text message": "Mensagem de texto",
  Email: "E-mail",
  Share: "Compartilhar",
  "Share this page": "Compartilhar esta página",
  "Copy link": "Copiar link",
  "More sharing options": "Mais opções de compartilhamento",
  "Page link": "Link da página",

  // app/PageTip.tsx
  "Tip for this page": "Dica para esta página",
  "Ask about this page": "Pergunte sobre esta página",
  "About this page: {title}": "Sobre esta página: {title}",
  "Works well with": "Combina bem com",
  "Ask about this page…": "Pergunte sobre esta página…",
  "Speak your question": "Diga a sua pergunta em voz alta",
  Ask: "Perguntar",
  "How everything fits together →": "Como tudo se encaixa →",
  "Hide on this page": "Ocultar nesta página",
  "Turn tips off in [Settings](/settings#appearance).":
    "Desative as dicas em [Configurações](/settings#appearance).",

  // app/PaidLimitNotice.tsx
  "Couldn't refund right now. Try again from Settings › Plan & billing, or report it below.":
    "Não foi possível reembolsar agora. Tente de novo em Configurações › Plano e cobrança, ou informe abaixo.",
  "Refunded {amount} to your card. Banks usually show it within 5–10 business days.":
    "Reembolsamos {amount} no seu cartão. Os bancos costumam mostrar em 5 a 10 dias úteis.",
  "Your refund is on its way; we'll finish it by hand within 10 days.":
    "Seu reembolso está a caminho; vamos concluí-lo manualmente em até 10 dias.",
  "We'll refund the rest by hand within 10 days.":
    "Vamos reembolsar o restante manualmente em até 10 dias.",
  "Paid AI reached a limit": "A IA paga atingiu um limite",
  "**Get a refund:** your unused purchased credits go straight back to your card, sales tax included.":
    "**Peça um reembolso:** seus créditos comprados não usados voltam direto para o seu cartão, impostos incluídos.",
  "**Or report it:** tell us what you were doing, and we'll add **$5 of credits** (500) to your account once we've read it.":
    "**Ou informe:** conte o que você estava fazendo e, depois de ler, vamos adicionar **US$ 5 em créditos** (500) à sua conta.",
  "Report it, get $5 of credits": "Informe e ganhe US$ 5 em créditos",

  // app/PricingPage.tsx
  "Practicing on Practice Lab Music is free. An account adds free AI tool builds, and optional credit packs pay for more. Your own OpenRouter key is free and unlimited.":
    "Praticar no Practice Lab Music é grátis. Uma conta adiciona criações grátis de ferramentas com IA, e pacotes de créditos opcionais pagam por mais. Sua própria chave do OpenRouter é grátis e ilimitada.",
  "{page} · Practice Lab Music": "{page} · Practice Lab Music",
  "Practicing is free. You only pay if you want more AI tool builds than your account's free ones, and you pay once, for credits that never expire.":
    "Praticar é grátis. Você só paga se quiser mais criações de ferramentas com IA do que as grátis da sua conta, e paga uma única vez, por créditos que não expiram.",
  "Free, no account": "Grátis, sem conta",
  "Every built-in practice tool and template":
    "Todas as ferramentas de prática e modelos incluídos",
  "The community library": "A biblioteca da comunidade",
  "Routines, the practice calendar and recaps":
    "Rotinas, o calendário de prática e os resumos",
  "Saved in this browser": "Salvo neste navegador",
  "AI tool builds with your own OpenRouter key (free AI needs an account)":
    "Criações de ferramentas com IA usando sua própria chave do OpenRouter (a IA grátis precisa de conta)",
  "Free account": "Conta grátis",
  "Everything free, synced across your devices":
    "Tudo o que é grátis, sincronizado entre seus dispositivos",
  "Free AI tool builds": "Criações grátis de ferramentas com IA",
  "{count} free AI requests for lesson notes and the practice planner":
    "{count} pedidos grátis de IA para anotações de aula e o planejador de prática",
  "Free AI requests for lesson notes and the practice planner":
    "Pedidos grátis de IA para anotações de aula e o planejador de prática",
  "Free AI needs an account: once per account, while the shared free budget lasts":
    "A IA grátis precisa de conta: uma vez por conta, enquanto durar o orçamento grátis compartilhado",
  "Build a tool": "Criar uma ferramenta",
  "From {price}": "A partir de {price}",
  "Pay once": "Pagamento único",
  "**{price}**: {credits} credits, about {builds} tool builds on {model}":
    "**{price}**: {credits} créditos, cerca de {builds} criações de ferramentas com {model}",
  "Buy a pack of credits when your free builds run out":
    "Compre um pacote de créditos quando suas criações grátis acabarem",
  "Any recommended model, at the effort you choose":
    "Qualquer modelo recomendado, com o esforço que você escolher",
  "Credits never expire": "Os créditos não expiram",
  "Good to know": "Bom saber",
  "**Prices include sales tax** where it applies.":
    "**Os preços incluem impostos** quando aplicável.",
  "**Credits take over from free AI.** When your free AI is used up or paused, AI requests use the credits you have. Your own OpenRouter key, if you added one, comes first.":
    "**Os créditos entram depois da IA grátis.** Quando sua IA grátis acaba ou está pausada, os pedidos de IA usam os créditos que você tem. Sua própria chave do OpenRouter, se você adicionou uma, vem primeiro.",
  "**A build that fails costs nothing.** Automatic fixes are part of the same build. If your credits run out part-way, you pay for the part that was done, and can add credits to carry on.":
    "**Uma criação que falha não custa nada.** As correções automáticas fazem parte da mesma criação. Se seus créditos acabarem no meio, você paga a parte que já foi feita e pode adicionar créditos para continuar.",
  "**Unused credits are refundable.** Ask in Settings and the unused part goes back to your card straight away. Deleting your account refunds them too.":
    "**Créditos não usados são reembolsáveis.** Peça em Configurações e a parte não usada volta para o seu cartão na hora. Apagar sua conta também reembolsa.",
  "**Your own OpenRouter key is free and unlimited.** Add it in Settings and you pay OpenRouter directly; Practice Lab charges nothing.":
    "**Sua própria chave do OpenRouter é grátis e ilimitada.** Adicione em Configurações e você paga direto ao OpenRouter; o Practice Lab não cobra nada.",
  "**No subscriptions.** Nothing renews.":
    "**Sem assinaturas.** Nada é renovado.",
  "**Credit packs are sold in the United States only for now.** Everything free works everywhere.":
    "**Por enquanto, os pacotes de créditos são vendidos apenas nos Estados Unidos.** Tudo o que é grátis funciona em qualquer lugar.",
  "Questions? [Get in touch](/about#contact), or read [how building a tool works](/guides/build-a-tool).":
    "Dúvidas? [Fale com a gente](/about#contact), ou leia [como funciona criar uma ferramenta](/guides/build-a-tool).",

  // app/PromotionBanner.tsx
  "Give feedback": "Dar feedback",
  "Dismiss promotion": "Dispensar promoção",

  // app/RequestError.tsx
  "Abort and start": "Cancelar e começar",

  // app/RetryNotice.tsx
  "Some of this page didn't load.": "Parte desta página não carregou.",
  "Try again": "Tentar de novo",

  // app/RewardFeedbackForm.tsx
  "Waiting to be read": "Aguardando leitura",
  "Used: credits added": "Usado: créditos adicionados",
  "Read, not used this time": "Lido, não usado desta vez",
  "Feedback rewards aren't set up on this copy of Practice Lab.":
    "As recompensas por feedback não estão configuradas nesta cópia do Practice Lab.",
  "Sign in first, so the credits reach your account.":
    "Entre primeiro, para que os créditos cheguem à sua conta.",
  "Sign in again, then send.": "Entre de novo e depois envie.",
  "Your feedback": "Seu feedback",
  "Your account is attached so the credits reach you. Only the people who run Practice Lab read it; it isn't posted anywhere.":
    "Sua conta vai junto para que os créditos cheguem até você. Só quem administra o Practice Lab lê; nada é publicado.",
  "Used: {count} credits added": "Usado: {count} créditos adicionados",
  "Credits you're given show in [Settings › Plan & billing](/settings#billing).":
    "Os créditos que você recebe aparecem em [Configurações › Plano e cobrança](/settings#billing).",

  // app/SettingsPage.messages.ts
  "Settings | Practice Lab": "Configurações | Practice Lab",
  "Your Practice Lab preferences.": "Suas preferências do Practice Lab.",
  "Saved in this browser.": "Salvo neste navegador.",
  "Saved to your account, so they follow you to any device.":
    "Salvo na sua conta, para acompanhar você em qualquer dispositivo.",
  "Changes save as you make them.": "As mudanças são salvas na hora.",
  "← All settings": "← Todas as configurações",
  "Want something else here? [Send feedback](/feedback).":
    "Quer mais alguma coisa aqui? [Envie feedback](/feedback).",
  "Settings sections": "Seções das configurações",
  Account: "Conta",
  Practice: "Prática",
  Appearance: "Aparência",
  AI: "IA",
  "Instrument sounds": "Sons dos instrumentos",
  Timing: "Tempo e pulso",
  "Beta features": "Recursos beta",
  Delete: "Apagar",
  "Blocked in the Community": "Bloqueados na comunidade",
  "You don't see their tools, posts, ratings, reviews or comments. They aren't told.":
    "Você não vê as ferramentas, publicações, notas, avaliações nem comentários dessas pessoas. Elas não são avisadas.",
  Unblock: "Desbloquear",
  "Pages that are still being finished. Turn one on and it appears in the sidebar under More.":
    "Páginas que ainda estão sendo finalizadas. Ative uma e ela aparece na barra lateral, em Mais.",
  "Pages that are still being finished. Turn one on, then open it from here.":
    "Páginas que ainda estão sendo finalizadas. Ative uma e abra por aqui.",
  "Open {page}": "Abrir {page}",
  Lessons: "Aulas",
  "Notes and a practice plan from a lesson transcript.":
    "Anotações e um plano de prática a partir da transcrição de uma aula.",
  "Live lessons": "Aulas ao vivo",
  "Teach or take a lesson live, with video and a shared metronome.":
    "Dê ou faça uma aula ao vivo, com vídeo e um metrônomo compartilhado.",
  "YouTube library": "Biblioteca do YouTube",
  "Save YouTube videos to loop, slow down and attach to lessons.":
    "Salve vídeos do YouTube para repetir, desacelerar e anexar às aulas.",
  Calendar: "Calendário",
  "Plan practice by the day and see what's due.":
    "Planeje a prática por dia e veja o que está pendente.",
  "You're using Practice Lab without an account.":
    "Você está usando o Practice Lab sem conta.",
  "to keep your tools, lessons, routines and settings in your account and publish to the community.":
    "para manter suas ferramentas, aulas, rotinas e configurações na sua conta e publicar na comunidade.",
  "Accounts aren't set up on this copy of Practice Lab, so everything stays in this browser.":
    "As contas não estão configuradas nesta cópia do Practice Lab, então tudo fica neste navegador.",
  "Your name and photo come from Apple or Google. Practice Lab doesn't keep a separate profile.":
    "Seu nome e sua foto vêm da Apple ou do Google. O Practice Lab não mantém um perfil separado.",
  "Your name and photo come from Google. Practice Lab doesn't keep a separate profile.":
    "Seu nome e sua foto vêm do Google. O Practice Lab não mantém um perfil separado.",
  "Delete your account…": "Apagar sua conta…",
  "Applies the next time a tool opens (reload a tool that's already open). A routine's own presets take precedence.":
    "Vale na próxima vez que uma ferramenta abrir (recarregue uma que já esteja aberta). As predefinições da rotina têm prioridade.",
  "Each tool's own": "Conforme cada ferramenta",
  "Usual tempo": "Tempo habitual",
  "Start at…": "Começar em…",
  "Tempo in BPM": "Tempo em BPM",
  Clef: "Clave",
  Treble: "Sol",
  Bass: "Fá",
  Sound: "Som",
  Piano: "Piano",
  "Electric piano": "Piano elétrico",
  Organ: "Órgão",
  "Nylon guitar": "Violão de náilon",
  Strings: "Cordas",
  Violin: "Violino",
  Flute: "Flauta",
  "Alto sax": "Sax alto",
  "Routine timer": "Timer das rotinas",
  "Counts down to zero": "Conta regressiva até zero",
  "Counts up": "Conta progressiva",
  "**No AI.** Hide every AI feature: building and changing tools with AI, lesson cleanup and the practice planner. Templates, your tools, routines, the calendar, lessons and the community all keep working, and you can still edit a tool's code by hand. Nothing is sent to an AI provider while this is on.":
    "**Sem IA.** Oculta todos os recursos de IA: criar e mudar ferramentas com IA, organizar aulas e o planejador de prática. Modelos, suas ferramentas, rotinas, o calendário, as aulas e a comunidade continuam funcionando, e você ainda pode editar o código de uma ferramenta à mão. Nada é enviado a um provedor de IA enquanto isso estiver ativado.",
  "Applies to your next build, change or AI request. Nothing already built changes.":
    "Vale para a sua próxima criação, mudança ou pedido de IA. Nada do que já foi criado muda.",
  "Free AI is once per account and uses its own models. It does not reset each month: once it is used up, your credits are used if you have any. The model, planner model and effort below apply when your key or credits pay.":
    "A IA grátis vale uma vez por conta e usa os próprios modelos. Ela não renova todo mês: quando acaba, seus créditos são usados, se você tiver. O modelo, o modelo do planejador e o esforço abaixo valem quando sua chave ou seus créditos pagam.",
  "Your instrument": "Seu instrumento",
  "e.g. guitar, alto sax, voice": "ex.: violão, sax alto, voz",
  "Tell the AI about yourself": "Conte à IA sobre você",
  "e.g. Intermediate player working on jazz standards. I read treble clef and prefer tab for guitar parts.":
    "ex.: Nível intermediário, estudando standards de jazz. Leio clave de sol e prefiro tablatura para partes de violão.",
  "Added to every tool you build and every lesson you clean up. {left} characters left.":
    "É adicionado a cada ferramenta que você cria e a cada aula que você organiza. Restam {left} caracteres.",
  "OpenRouter key": "Chave do OpenRouter",
  "Your own AI key": "Sua própria chave de IA",
  Language: "Idioma",
  "Same as my device ({language})": "Igual ao meu dispositivo ({language})",
  Theme: "Tema",
  Light: "Claro",
  Dark: "Escuro",
  "Same as my device": "Igual ao meu dispositivo",
  "Compact templates (a list instead of cards)":
    "Modelos compactos (uma lista em vez de cartões)",
  "Page tips (the ? in the page's corner: what the page is for and what it works with)":
    "Dicas de página (o ? no canto da página: para que serve e com o que funciona)",
  "Show the {count} you hid again":
    "Mostrar de novo as {count} que você ocultou",
  "[How Practice Lab fits together](/guides)":
    "[Como o Practice Lab se encaixa](/guides)",
  "Which recording each instrument plays in every tool. Only the one you pick is downloaded, the first time a tool plays that instrument.":
    "Qual gravação cada instrumento toca em todas as ferramentas. Só a que você escolher é baixada, na primeira vez que uma ferramenta tocar esse instrumento.",
  "Choose the sounds": "Escolher os sons",
  "Loading the sounds…": "Carregando os sons…",
  "The list of sounds couldn't be loaded. Check your connection, then close and open this list again.":
    "Não foi possível carregar a lista de sons. Verifique sua conexão e depois feche e abra esta lista de novo.",
  "{label} (default)": "{label} (padrão)",
  "Hear the {name}": "Ouvir: {name}",
  "Timing measurements": "Medições de latência",
  "How late each of your speakers and headphones plays. Practice Lab measures it by itself, with a few chirps. Kept on this device only.":
    "Com quanto atraso cada uma das suas caixas de som e fones toca. O Practice Lab mede isso sozinho, com alguns bipes curtos. Fica guardado só neste aparelho.",
  "Nothing measured yet. It happens the first time a rhythm tool listens to you on headphones.":
    "Nada medido ainda. Acontece na primeira vez que uma ferramenta de ritmo ouve você com fones.",
  Forget: "Esquecer",
  "Forget the timing for {name}": "Esquecer a medição de {name}",
  "If a Looper recording or its count-in sounds wrong, copy this report and send it to us. It has timings and which microphone was used, never sound or names.":
    "Se uma gravação do Looper ou a contagem soar errada, copie este relatório e envie para nós. Ele tem tempos e qual microfone foi usado, nunca som nem nomes.",
  "Copy the Looper sound report": "Copiar o relatório de som do Looper",
  "Report copied. Paste it into a message.":
    "Relatório copiado. Cole em uma mensagem.",
  "The report couldn't be copied. Try again.":
    "Não foi possível copiar o relatório. Tente de novo.",
  "My files": "Meus arquivos",
  "Everything you save, sorted into folders: takes, tool files, MIDI and score files, and backups. They're also in the Files app.":
    "Tudo o que você salva, organizado em pastas: takes, arquivos de ferramentas, arquivos MIDI e de partituras, e backups. Eles também ficam no app Arquivos.",
  "Choose a folder on this device, and everything you save goes into it, sorted into folders: takes, tool files, MIDI and score files, and backups.":
    "Escolha uma pasta neste dispositivo e tudo o que você salvar vai para ela, organizado em pastas: takes, arquivos de ferramentas, arquivos MIDI e de partituras, e backups.",
  "Connect your own cloud storage, such as {cloud}, and everything you save goes there, sorted into folders.":
    "Conecte seu próprio armazenamento na nuvem, como o {cloud}, e tudo o que você salvar vai para lá, organizado em pastas.",
  "Open My files": "Abrir Meus arquivos",
  "Export everything": "Exportar tudo",
  "One JSON file with every tool and version, saved progress, lessons and their scores, YouTube videos and playlists, routines, practice history and settings.":
    "Um arquivo JSON com cada ferramenta e versão, o progresso salvo, as aulas e suas partituras, os vídeos e playlists do YouTube, as rotinas, o histórico de prática e as configurações.",
  Export: "Exportar",
  "Exporting…": "Exportando…",
  "Your export is downloading.": "Sua exportação está sendo baixada.",
  "Your export is in My files, in Backups.":
    "Sua exportação está em Meus arquivos, em Backups.",
  "Download your files": "Baixe seus arquivos",
  "The {count} files Practice Lab keeps in this browser, which the export can't hold ({size}): files tools kept, takes and lesson recordings, as one zip. Import doesn't read the zip back; keep it as a copy.":
    {
      one: "O arquivo que o Practice Lab guarda neste navegador e que a exportação não comporta ({size}): arquivos guardados pelas ferramentas, takes e gravações de aulas, em um zip. A importação não lê o zip; guarde-o como cópia.",
      other:
        "Os {count} arquivos que o Practice Lab guarda neste navegador e que a exportação não comporta ({size}): arquivos guardados pelas ferramentas, takes e gravações de aulas, em um zip. A importação não lê o zip; guarde-o como cópia.",
    },
  "Download files (.zip)": "Baixar arquivos (.zip)",
  "Gathering your files…": "Reunindo seus arquivos…",
  "Your files are downloading.": "Seus arquivos estão sendo baixados.",
  "Your files are in My files, in Backups.":
    "Seus arquivos estão em Meus arquivos, em Backups.",
  "Import an export": "Importar uma exportação",
  "Adds what's in the file, except its settings. Tools whose id you already use come in as copies; lessons and routines you already have are skipped.":
    "Adiciona o que está no arquivo, menos as configurações. Ferramentas com um id que você já usa entram como cópias; aulas e rotinas que você já tem são ignoradas.",
  "Import file": "Importar arquivo",
  "Reading the file…": "Lendo o arquivo…",
  "Imported {tools} tools, {lessons} lessons, {routines} routines, {sessions} sessions, {weeks} planned weeks, {videos} YouTube videos and {playlists} playlists ({skipped} already here, skipped).":
    "Importados: {tools} ferramentas, {lessons} aulas, {routines} rotinas, {sessions} sessões, {weeks} semanas planejadas, {videos} vídeos do YouTube e {playlists} playlists ({skipped} já existiam e foram ignorados).",
  "Imported {tools} tools, {lessons} lessons, {routines} routines, {sessions} sessions, {weeks} planned weeks, {videos} YouTube videos and {playlists} playlists.":
    "Importados: {tools} ferramentas, {lessons} aulas, {routines} rotinas, {sessions} sessões, {weeks} semanas planejadas, {videos} vídeos do YouTube e {playlists} playlists.",
  "Clear this device": "Limpar este dispositivo",
  "Removes what this browser kept from before you signed in (after moving it into your account, you won't need it).":
    "Remove o que este navegador guardou de antes de você entrar (depois de mover para a sua conta, você não vai precisar).",
  "Clear device data": "Limpar dados do dispositivo",
  "Clear this device's guest data?":
    "Limpar os dados de visitante deste dispositivo?",
  "This removes {tools} tools, {lessons} lessons, {routines} routines, {passages} saved passages, {videos} YouTube videos and {playlists} playlists that this browser kept before you signed in. The practice history, calendar, saved scores, and your tools' setups and progress from then go too. It can't be undone.":
    "Isso remove {tools} ferramentas, {lessons} aulas, {routines} rotinas, {passages} trechos salvos, {videos} vídeos do YouTube e {playlists} playlists que este navegador guardou antes de você entrar. O histórico de prática, o calendário, as partituras salvas e as configurações e o progresso das suas ferramentas dessa época também são apagados. Não é possível desfazer.",
  "Clearing…": "Limpando…",
  "Cleared this device's guest data.":
    "Os dados de visitante deste dispositivo foram limpos.",
  "These can't be undone. Each one asks first and says exactly what goes.":
    "Não é possível desfazer. Cada opção pergunta antes e diz exatamente o que será apagado.",
  "Delete in bulk": "Apagar em massa",
  "Clear one area and keep the rest.": "Limpe uma área e mantenha o resto.",
  "all your tools and their saved progress":
    "todas as suas ferramentas e o progresso salvo",
  "Delete all tools": "Apagar todas as ferramentas",
  "all your lessons": "todas as suas aulas",
  "Delete all lessons": "Apagar todas as aulas",
  "all your routines, practice history and calendar":
    "todas as suas rotinas, seu histórico de prática e seu calendário",
  "Delete all routines": "Apagar todas as rotinas",
  "This deletes {what} from this browser. It can't be undone. Export first if you might want it back.":
    "Isso apaga {what} deste navegador. Não é possível desfazer. Exporte antes se talvez quiser de volta.",
  "This deletes {what} from your account on every device. It can't be undone. Export first if you might want it back.":
    "Isso apaga {what} da sua conta em todos os dispositivos. Não é possível desfazer. Exporte antes se talvez quiser de volta.",
  "Deleting…": "Apagando…",
  "Deleted {what}.": "Foram apagados: {what}.",
  "Delete your account": "Apagar sua conta",
  "Removes the account and everything in it. Tools you published to the Community stay up, without your name.":
    "Remove a conta e tudo o que há nela. As ferramentas que você publicou na comunidade continuam lá, sem o seu nome.",
  "Delete account…": "Apagar conta…",
  "Delete your account?": "Apagar sua conta?",
  "This deletes your account and everything in it:":
    "Isso apaga sua conta e tudo o que há nela:",
  "{tools} tools with all their versions and saved progress":
    "{tools} ferramentas com todas as versões e o progresso salvo",
  "{lessons} lessons, {routines} routines and {sessions} practice sessions":
    "{lessons} aulas, {routines} rotinas e {sessions} sessões de prática",
  "{videos} saved YouTube videos and {playlists} playlists":
    "{videos} vídeos do YouTube salvos e {playlists} playlists",
  "Your settings, and the ratings and reviews you wrote in the Community":
    "Suas configurações, e as notas e avaliações que você escreveu na comunidade",
  "Routines you shared with students (their links stop working) and the recaps sent back":
    "As rotinas que você compartilhou com alunos (os links deixam de funcionar) e os resumos enviados de volta",
  "Recaps you sent to a teacher, and live lessons you hosted":
    "Os resumos que você enviou a um professor e as aulas ao vivo que você organizou",
  "Your public profile and posts, with the comments on them":
    "Seu perfil público e suas publicações, com os comentários nelas",
  "Tools you published to the Community stay up, shown as by a “Former member”: your name and account are taken off them. To take a tool down, unpublish it before you delete your account.":
    "As ferramentas que você publicou na comunidade continuam lá, como de um “Ex-membro”: seu nome e sua conta são removidos delas. Para tirar uma ferramenta do ar, cancele a publicação antes de apagar sua conta.",
  "Comments you wrote on other people's posts stay, shown as by a “Deleted user”.":
    "Os comentários que você escreveu em publicações de outras pessoas ficam, como de um “Usuário excluído”.",
  "Google may ask you to sign in again first. Nothing is deleted until you do.":
    "O Google pode pedir que você entre de novo primeiro. Nada é apagado até você fazer isso.",
  "It can't be undone. Your OpenRouter key stays in this browser until you remove it.":
    "Não é possível desfazer. Sua chave do OpenRouter fica neste navegador até você removê-la.",
  "Any unused credits you bought are refunded to the card you paid with.":
    "Os créditos comprados e não usados são reembolsados no cartão usado no pagamento.",
  "You'll be asked to sign in again first. Nothing is deleted until you do.":
    "Primeiro você vai precisar entrar de novo. Nada é apagado até você fazer isso.",
  "It can't be undone.": "Não é possível desfazer.",
  "Delete my account": "Apagar minha conta",
  DELETE: "APAGAR",
  "Deleting your account…": "Apagando sua conta…",
  "Your account was deleted.": "Sua conta foi apagada.",
  "Your plan, credits, purchases and refunds":
    "Seu plano, créditos, compras e reembolsos",
  "Something went wrong: {message}": "Algo deu errado: {message}",
  "Build {commit}, {date}": "Build {commit}, {date}",
  "Build {commit}": "Build {commit}",

  // app/SettingsPage.tsx
  Someone: "Alguém",

  // app/Sidebar.tsx
  "Close menu": "Fechar menu",
  "Open menu": "Abrir menu",
  Main: "Principal",
  "More beta features": "Mais recursos beta",
  "Turn on Calendar, Lessons and more": "Ative Calendário, Aulas e mais",
  Feedback: "Feedback",
  "Switch between light, dark and your system's setting":
    "Alternar entre claro, escuro e a configuração do seu sistema",
  "Theme: Auto": "Tema: automático",
  "Theme: Dark": "Tema: escuro",
  "Theme: Light": "Tema: claro",

  // app/SignInCard.tsx
  "Build your first tool": "Crie sua primeira ferramenta",
  "Free AI needs an account. Sign in to get {count} free AI tool builds. What you've already saved on this device comes with you once you press Move to my account on the home page. Or build without signing in, using your own OpenRouter key.":
    {
      one: "A IA grátis precisa de uma conta. Entre para ganhar {count} criação grátis de ferramenta com IA. O que você já salvou neste dispositivo vem junto quando você tocar em “Mover para minha conta” na página inicial. Ou crie sem entrar, usando sua própria chave do OpenRouter.",
      other:
        "A IA grátis precisa de uma conta. Entre para ganhar {count} criações grátis de ferramentas com IA. O que você já salvou neste dispositivo vem junto quando você tocar em “Mover para minha conta” na página inicial. Ou crie sem entrar, usando sua própria chave do OpenRouter.",
    },
  "Free AI needs an account. Sign in to get free AI tool builds. What you've already saved on this device comes with you once you press Move to my account on the home page. Or build without signing in, using your own OpenRouter key.":
    "A IA grátis precisa de uma conta. Entre para ganhar criações grátis de ferramentas com IA. O que você já salvou neste dispositivo vem junto quando você tocar em “Mover para minha conta” na página inicial. Ou crie sem entrar, usando sua própria chave do OpenRouter.",
  "Use my own OpenRouter key": "Usar minha própria chave do OpenRouter",

  // app/SignInChooser.tsx
  "Your tools, lessons and routines follow you to your other devices. Already use Practice Lab on the website? Sign in the same way you did there.":
    "Suas ferramentas, aulas e rotinas acompanham você nos outros dispositivos. Já usa o Practice Lab no site? Entre do mesmo jeito que entrou lá.",
  "Sign in with Apple": "Entrar com a Apple",
  "Not now": "Agora não",

  // app/SignInNudge.tsx
  "Keep this on all your devices:": "Tenha isso em todos os seus dispositivos:",

  // app/StartPage.tsx
  "Pick tools": "Escolha ferramentas",
  "Ready to play": "Prontas para tocar",
  "Make a routine": "Crie uma rotina",
  "Minutes for each tool": "Minutos para cada ferramenta",
  "Plan your week": "Planeje sua semana",
  "Routines on your days": "Rotinas nos seus dias",
  Play: "Praticar",
  "Timed and logged": "Com timer e registro",
  "Add more": "Adicione mais",
  "From the community": "Da comunidade",
  "Build your own": "Crie a sua",
  "Describe it, AI makes it": "Descreva e a IA cria",
  "With a timer": "Com timer",
  "How it fits together": "Como tudo se encaixa",
  "Beta features are on": "Os recursos beta estão ativados",
  "There's more in beta": "Há mais em beta",
  "Calendar, lessons and a YouTube library.":
    "Calendário, aulas e uma biblioteca do YouTube.",
  "Calendar, lessons, live lessons and a YouTube library.":
    "Calendário, aulas, aulas ao vivo e uma biblioteca do YouTube.",
  "Change in Settings": "Alterar nas configurações",
  "Test beta features": "Testar recursos beta",
  "Where should I start?": "Por onde começo?",
  "Sign in to use this: it shares things with other people.":
    "Entre para usar isto: aqui você compartilha coisas com outras pessoas.",
  "Needs an account.": "Precisa de conta.",
  "Without an account everything is kept in this browser. **Sign in** (in the menu) to keep it in your account, use it on other devices, publish to the community and have live lessons.":
    "Sem conta, tudo fica salvo neste navegador. **Entre** (no menu) para guardar na sua conta, usar em outros dispositivos, publicar na comunidade e ter aulas ao vivo.",
  "[Settings](/settings) apply everywhere: default tempo, sound and clef for tools, the routine timer and the theme.":
    "As [Configurações](/settings) valem em todo lugar: tempo, som e clave padrão das ferramentas, o timer das rotinas e o tema.",
  "[Settings](/settings) apply everywhere: default tempo, sound and clef for tools, the routine timer, your instrument for AI and the theme.":
    "As [Configurações](/settings) valem em todo lugar: tempo, som e clave padrão das ferramentas, o timer das rotinas, seu instrumento para a IA e o tema.",
  "AI is off. Everything here works without it; turn it back on in [Settings](/settings#ai) any time.":
    "A IA está desligada. Tudo aqui funciona sem ela; ligue de novo em [Configurações](/settings#ai) quando quiser.",
  "Rather not use AI? Turn on [No AI](/settings#ai) and the site works without any AI features.":
    "Prefere não usar IA? Ative [Sem IA](/settings#ai) e o site funciona sem nenhum recurso de IA.",
  "The **?** in the top-right corner of each page says what it's for and what it works with. You can turn these off in Settings.":
    "O **?** no canto superior direito de cada página explica para que ela serve e com o que funciona. Você pode desativar isso em Configurações.",

  // app/TabBar.tsx
  Tabs: "Abas",

  // app/ToolMemory.tsx
  "{count} items": { one: "{count} item", other: "{count} itens" },
  "{size} of files on this device": "{size} de arquivos neste dispositivo",
  "A community tool": "Uma ferramenta da comunidade",
  "Delete what {name} keeps?": "Apagar o que {name} guarda?",
  "{summary}. This can't be undone.": "{summary}. Não é possível desfazer.",
  'Couldn\'t delete "{title}".': "Não foi possível excluir “{title}”.",
  "Kept by tools": "Guardado pelas ferramentas",
  "Things tools keep for you between visits, like saved riffs and scores you opened.":
    "O que as ferramentas guardam para você entre as visitas, como riffs salvos e partituras que você abriu.",
  "They're on this device; sign in to keep the names and notes with your account.":
    "Fica neste dispositivo; entre para manter os nomes e as notas na sua conta.",
  "Names and notes follow your account; files stay on the device you added them on.":
    "Nomes e notas acompanham sua conta; os arquivos ficam no dispositivo em que você os adicionou.",
  "Nothing yet.": "Nada ainda.",
  "Delete what {name} keeps": "Apagar o que {name} guarda",

  // app/UndoMessage.tsx
  "Couldn't bring it back.": "Não foi possível restaurar.",
  Undo: "Desfazer",

  // app/UpdateBanner.tsx
  "Practice Lab was just updated. Reload to get the new version; anything you were building carries on.":
    "O Practice Lab acabou de ser atualizado. Recarregue para obter a nova versão; o que você estava criando continua.",
  "A new version of Practice Lab is available.":
    "Há uma nova versão do Practice Lab disponível.",

  // app/action.tsx
  "Couldn't sign out.": "Não foi possível sair.",

  // app/ai-progress.ts
  Low: "Baixo",
  Medium: "Médio",
  High: "Alto",
  "Low effort": "Esforço baixo",
  "Medium effort": "Esforço médio",
  "High effort": "Esforço alto",
  "{model} at low effort": "{model} com esforço baixo",
  "{model} at medium effort": "{model} com esforço médio",
  "{model} at high effort": "{model} com esforço alto",
  "Starting…": "Começando…",
  "{count} seconds": { one: "{count} segundo", other: "{count} segundos" },
  "{count} minutes": { one: "{count} minuto", other: "{count} minutos" },
  "{thousands}k characters written": "{thousands} mil caracteres escritos",
  "Thinking before writing": "Pensando antes de escrever",
  "Nothing new from the AI for {time}. Long requests can go quiet while the model thinks. You can keep waiting, or cancel and try again.":
    "Nada novo da IA há {time}. Pedidos longos podem ficar em silêncio enquanto o modelo pensa. Você pode continuar esperando, ou cancelar e tentar de novo.",
  "Auto couldn't choose this time, so {model} is used.":
    "O Auto não conseguiu escolher desta vez, então {model} será usado.",
  "Auto chose {model}: {reason}": "O Auto escolheu {model}: {reason}",

  // app/ai.tsx
  "Free AI is paused for your account because several of your free requests ended without a result. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep going. If something's wrong, send feedback.":
    "A IA grátis está pausada na sua conta porque vários dos seus pedidos grátis terminaram sem resultado. Compre créditos em Configurações › Plano e cobrança, ou adicione sua própria chave do OpenRouter para continuar. Se algo estiver errado, envie feedback.",
  "Free AI is paused for your account because several of your free requests ended without a result. Add your own OpenRouter key to keep going, or send feedback if something's wrong.":
    "A IA grátis está pausada na sua conta porque vários dos seus pedidos grátis terminaram sem resultado. Adicione sua própria chave do OpenRouter para continuar, ou envie feedback se algo estiver errado.",
  "Add your OpenRouter key in Options.":
    "Adicione sua chave do OpenRouter em Opções.",
  "Paid credits can't cover a request right now. Buy credits in Settings › Plan & billing, or add your own OpenRouter key.":
    "Os créditos pagos não cobrem um pedido agora. Compre créditos em Configurações › Plano e cobrança, ou adicione sua própria chave do OpenRouter.",
  "Paid credits can't cover a request right now. Add your own OpenRouter key.":
    "Os créditos pagos não cobrem um pedido agora. Adicione sua própria chave do OpenRouter.",
  "Your free AI allowance couldn't be checked. {reason}":
    "Não foi possível verificar sua IA gratuita. {reason}",
  "Other people have used up this month's shared free-AI budget. It comes back on {date}. Your own free allowance does not reset. Until then, use your key or paid credits.":
    "Outras pessoas já esgotaram o orçamento compartilhado de IA grátis deste mês. Ele volta em {date}. Sua própria cota grátis não renova. Até lá, use sua chave ou créditos pagos.",
  "You've used your {count} free tool builds and their fixes. They're once per account and don't come back. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep building.":
    "Você já usou suas {count} criações grátis de ferramentas e as correções. Elas valem uma vez por conta e não voltam. Compre créditos em Configurações › Plano e cobrança, ou adicione sua própria chave do OpenRouter para continuar criando.",
  "You've used your {count} free tool builds and their fixes. They're once per account and don't come back. Add your own OpenRouter key to keep building.":
    "Você já usou suas {count} criações grátis de ferramentas e as correções. Elas valem uma vez por conta e não voltam. Adicione sua própria chave do OpenRouter para continuar criando.",
  "Free AI needs an account. Sign in to get {count} free AI tool builds, or add your own OpenRouter key (no sign-in needed).":
    "A IA grátis precisa de uma conta. Entre para ganhar {count} criações grátis de ferramentas com IA, ou adicione sua própria chave do OpenRouter (sem precisar entrar).",
  "You've used your {count} free AI requests for lesson notes and the planner. They're once per account and don't come back. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep using them.":
    "Você já usou seus {count} pedidos grátis de IA para anotações de aula e o planejador. Eles valem uma vez por conta e não voltam. Compre créditos em Configurações › Plano e cobrança, ou adicione sua própria chave do OpenRouter para continuar usando.",
  "You've used your {count} free AI requests for lesson notes and the planner. They're once per account and don't come back. Add your own OpenRouter key to keep using them.":
    "Você já usou seus {count} pedidos grátis de IA para anotações de aula e o planejador. Eles valem uma vez por conta e não voltam. Adicione sua própria chave do OpenRouter para continuar usando.",
  "Free AI needs an account. Sign in to get {count} free AI requests for lesson notes and the planner, or add your own OpenRouter key (no sign-in needed).":
    "A IA grátis precisa de uma conta. Entre para ganhar {count} pedidos grátis de IA para anotações de aula e o planejador, ou adicione sua própria chave do OpenRouter (sem precisar entrar).",

  // app/free-ai.tsx
  "the first {count} on {model}": "as primeiras {count} com {model}",
  "then {count} on {model}": "depois {count} com {model}",
  "{count} free AI tool builds on {model}": {
    one: "{count} criação grátis de ferramenta com IA no {model}",
    other: "{count} criações grátis de ferramentas com IA no {model}",
  },
  "{count} free AI tool builds: {models}": {
    one: "{count} criação grátis de ferramenta com IA: {models}",
    other: "{count} criações grátis de ferramentas com IA: {models}",
  },
  "Every account gets {count} free AI tool builds on {model}. Building or changing a tool counts as one.":
    {
      one: "Cada conta ganha {count} criação grátis de ferramenta com IA no {model}. Criar ou mudar uma ferramenta conta como uma.",
      other:
        "Cada conta ganha {count} criações grátis de ferramentas com IA no {model}. Criar ou mudar uma ferramenta conta como uma.",
    },
  "Every account gets {count} free AI tool builds: {models}. Building or changing a tool counts as one.":
    {
      one: "Cada conta ganha {count} criação grátis de ferramenta com IA: {models}. Criar ou mudar uma ferramenta conta como uma.",
      other:
        "Cada conta ganha {count} criações grátis de ferramentas com IA: {models}. Criar ou mudar uma ferramenta conta como uma.",
    },
  "Free AI needs an account: sign in with Google to use it. Without signing in, you can still build with your own OpenRouter key.":
    "A IA grátis precisa de uma conta: entre com o Google para usar. Sem entrar, você ainda pode criar com sua própria chave do OpenRouter.",
  "Fixing errors in a tool the free AI made for you is free: {count} fixes per build, on the model that built it. Fixing any other tool (a template, or one you've edited) counts as a build.":
    "Corrigir erros em uma ferramenta que a IA grátis fez para você é grátis: {count} correções por criação, no modelo que a criou. Corrigir qualquer outra ferramenta (um modelo, ou uma que você editou) conta como uma criação.",
  "You also get {count} free AI requests for lesson notes and the practice planner, where AI picks the model for each one. They don't cover building: after your free builds, build with paid credits (packs from $5) or your own OpenRouter key.":
    "Você também ganha {count} pedidos grátis de IA para anotações de aula e o planejador de prática, em que a IA escolhe o modelo a cada vez. Eles não servem para criar: depois das criações grátis, crie com créditos pagos (pacotes a partir de US$ 5) ou com sua própria chave do OpenRouter.",
  "Requests that fail don't use up anything, but after several, free AI pauses for your account.":
    "Pedidos que falham não gastam nada, mas depois de vários, a IA grátis pausa na sua conta.",
  "Your free builds and requests are once per account. They do not come back next month, or ever.":
    "Suas criações e pedidos grátis valem uma vez por conta. Não voltam no mês que vem, nem nunca.",
  "Free AI chooses the model, whatever you pick. Practice Lab pays for it from a monthly budget shared by everyone. That shared budget can come back next month for people who still have their own allowance. To choose the model yourself, use Options and pick your key or paid credits.":
    "A IA grátis escolhe o modelo, seja qual for a sua escolha. O Practice Lab paga por ela com um orçamento mensal compartilhado por todos. Esse orçamento compartilhado pode voltar no mês seguinte para quem ainda tem a própria cota. Para escolher o modelo, use Opções e escolha sua chave ou créditos pagos.",
  "You have {count} free AI tool builds left,": {
    one: "Você tem {count} criação grátis de ferramenta com IA,",
    other: "Você tem {count} criações grátis de ferramentas com IA,",
  },
  "and {count} free AI requests for lessons and the planner.": {
    one: "e {count} pedido grátis de IA para aulas e o planejador.",
    other: "e {count} pedidos grátis de IA para aulas e o planejador.",
  },
  "How free AI works": "Como funciona a IA grátis",
  "Building tools": "Criar ferramentas",
  "Lesson notes and the planner": "As anotações de aula e o planejador",
  "Uses your OpenRouter key: you pay OpenRouter for each request, at the model you choose.":
    "Usa sua chave do OpenRouter: você paga ao OpenRouter por cada pedido, conforme o modelo escolhido.",
  "Uses this server's OpenRouter key.":
    "Usa a chave do OpenRouter deste servidor.",
  "Uses your paid credits, at the model and effort in Options. [Plan & billing](/settings#billing) shows what's left.":
    "Usa seus créditos pagos, com o modelo e o esforço definidos em Opções. [Plano e cobrança](/settings#billing) mostra quanto resta.",
  "Your free AI is used up, so this uses your credits. [Plan & billing](/settings#billing) shows what's left.":
    "Sua IA grátis acabou, então isto usa seus créditos. [Plano e cobrança](/settings#billing) mostra quanto resta.",
  "Free build: {left} of {limit} left. Fixing a tool the free AI made is free ({fixes} per build).":
    "Criação grátis: restam {left} de {limit}. Corrigir uma ferramenta feita pela IA grátis é grátis ({fixes} por criação).",
  "Your {limit} free tool builds are used. Fixing errors in them stays free ({left} left); for a new build or a change, buy credits or {addKey}.":
    "Suas {limit} criações grátis já foram usadas. Corrigir erros nelas continua grátis (restam {left}); para uma nova criação ou mudança, compre créditos ou {addKey}.",
  "add your own key": "adicione sua própria chave",
  "Free AI request: {left} of {limit} left for lesson notes and the planner.":
    "Pedido grátis de IA: restam {left} de {limit} para anotações de aula e o planejador.",
  "{what} needs an OpenRouter API key.":
    "{what} precisa de uma chave de API do OpenRouter.",
  "Add a key": "Adicionar uma chave",
  "Uses your paid credits": "Usa seus créditos pagos",
  "{left} of {limit} free tool builds left":
    "Restam {left} de {limit} criações grátis",
  "Your {limit} free tool builds are used":
    "Suas {limit} criações grátis já foram usadas",
  "[Buy credits](/settings#billing) to keep building":
    "[Compre créditos](/settings#billing) para continuar criando",
  "{left} of {limit} free AI requests left":
    "Restam {left} de {limit} pedidos grátis de IA",
  "Your free AI is used up, so building uses your credits":
    "Sua IA grátis acabou, então criar usa seus créditos",
  "{signIn} to get {count} free AI tool builds, or {addKey}.": {
    one: "{signIn} para ganhar {count} criação grátis de ferramenta com IA, ou {addKey}.",
    other:
      "{signIn} para ganhar {count} criações grátis de ferramentas com IA, ou {addKey}.",
  },
  "{signIn} to get free AI tool builds, or {addKey}.":
    "{signIn} para ganhar criações grátis de ferramentas com IA, ou {addKey}.",
  "Building tools needs an OpenRouter key.":
    "Criar ferramentas precisa de uma chave do OpenRouter.",
  "You've used all your free AI. Buy credits in {billing}, or {addKey}.":
    "Você já usou toda a sua IA grátis. Compre créditos em {billing}, ou {addKey}.",
  "You've used all your free AI. {addKey} to keep building.":
    "Você já usou toda a sua IA grátis. {addKey} para continuar criando.",
  "Add your own key": "Adicione sua própria chave",

  // app/leave-warning.tsx
  "Leave without saving?": "Sair sem salvar?",
  "You have changes that aren't saved. If you leave now, you'll lose them.":
    "Você tem alterações não salvas. Se sair agora, vai perdê-las.",
  Leave: "Sair",

  // app/load-state.ts
  "You're offline. Connect to the internet, then try again.":
    "Você está offline. Conecte-se à internet e tente de novo.",
  "Practice Lab couldn't be reached. Check your connection, then try again.":
    "Não foi possível falar com o Practice Lab. Verifique sua conexão e tente de novo.",
  "You don't have access to this. It may be private, or you may need to sign in.":
    "Você não tem acesso a isto. Pode ser privado, ou talvez você precise entrar.",
  "Practice Lab is busy right now. Wait a minute, then try again.":
    "O Practice Lab está ocupado agora. Espere um minuto e tente de novo.",
  "This device's storage didn't answer. Try again; if it keeps happening, reload the page.":
    "O armazenamento deste aparelho não respondeu. Tente de novo; se continuar, recarregue a página.",
  "Something went wrong on our side. Try again; if it keeps happening, reload the page.":
    "Algo deu errado do nosso lado. Tente de novo; se continuar, recarregue a página.",

  // app/load.tsx
  "This is taking longer than it should.":
    "Isto está demorando mais do que deveria.",
  "Check your connection, then press Try again.":
    "Verifique sua conexão e toque em Tentar de novo.",
  "This page didn't load": "Esta página não carregou",
  "Back to the library": "Voltar à biblioteca",
  "Not found": "Página não encontrada",
  "That page doesn't exist.": "Essa página não existe.",

  // app/move-to-account.tsx
  "Moving…": "Movendo…",
  "Moving tool {done} of {total}…": "Movendo a ferramenta {done} de {total}…",
  "Couldn't move everything: {error}": "Não foi possível mover tudo: {error}",
  "Move to my account": "Mover para minha conta",
  "{count} items are saved only on this device from before you signed in.": {
    one: "{count} item está salvo só neste dispositivo, de antes de você entrar.",
    other:
      "{count} itens estão salvos só neste dispositivo, de antes de você entrar.",
  },

  // app/nav.ts
  "tab\u0004My files": "Arquivos",
  Library: "Biblioteca",
  Community: "Comunidade",
  "Your tools": "Suas ferramentas",
  Discover: "Descobrir",

  // app/offline.ts
  "Offline. Templates and your saved tools still work.":
    "Sem conexão. Os modelos e suas ferramentas salvas continuam funcionando.",
  "{feature} needs a connection. Templates and your saved tools still work offline.":
    "{feature} precisa de conexão. Os modelos e suas ferramentas salvas funcionam sem internet.",
  "This page needs a connection. It opens by itself when you're back online.":
    "Esta página precisa de conexão. Ela abre sozinha quando a internet voltar.",
  "This part needs a connection. Reload when you're back online to open it.":
    "Esta parte precisa de conexão. Recarregue quando a internet voltar para abri-la.",
  "Signing in needs a connection. You can keep practising without an account.":
    "Para entrar é preciso conexão. Você pode continuar praticando sem conta.",

  // app/public-feedback.ts
  "The form service answered {status}.":
    "O serviço do formulário respondeu {status}.",
  "The email couldn't be sent.": "Não foi possível enviar o e-mail.",
  "The public issue couldn't be filed.":
    "Não foi possível registrar o issue público.",

  // app/sign-in-error.ts
  "Google can't sign you in inside another app. Open this page in Safari or Chrome, then press Sign in there.":
    "O Google não permite entrar dentro de outro app. Abra esta página no Safari ou no Chrome e entre por lá.",
  "Your browser blocked the sign-in window. Allow pop-ups for this site, then press Sign in again.":
    "Seu navegador bloqueou a janela de login. Permita pop-ups para este site e toque em Entrar de novo.",
  "Couldn't reach Google to sign in. Check your connection and try again.":
    "Não foi possível falar com o Google para entrar. Verifique sua conexão e tente de novo.",
  "Google sign-in isn't enabled for this project yet.":
    "O login com o Google ainda não está ativado neste projeto.",
  "Signing in isn't available in this version of the app yet.":
    "O login ainda não está disponível nesta versão do app.",
  "This address isn't allowed to sign in. Add it under Authentication → Settings → Authorized domains.":
    "Este endereço não tem permissão para fazer login. Adicione-o em Authentication → Settings → Authorized domains.",
  "Sign-in didn't work. Please try again.":
    "O login não funcionou. Tente de novo.",

  // calendar/CalendarPage.tsx
  'Removed "{title}" from {day}.': '"{title}" foi removida de {day}.',

  // calendar/DayCard.tsx
  "Routine no longer available": "Rotina não disponível",

  // community/CommunityPage.tsx
  "Community tools | Practice Lab": "Ferramentas da comunidade | Practice Lab",
  "Free practice tools built and shared by other musicians. Filter by instrument and level, play one in your browser, or copy it and change it.":
    "Ferramentas de prática grátis, criadas e compartilhadas por outros músicos. Filtre por instrumento e nível, use uma no navegador ou copie e modifique.",
  'Take "{title}" out of the community?': "Tirar “{title}” da comunidade?",
  "Ratings stay attached in case you publish it again.":
    "As avaliações continuam ligadas a ela, caso você publique de novo.",
  Unpublish: "Despublicar",
  'Couldn\'t unpublish "{title}".': "Não foi possível despublicar “{title}”.",
  "Couldn't add it to your library.":
    "Não foi possível adicionar à sua biblioteca.",
  "Practice tools other musicians built and shared.":
    "Ferramentas de prática que outros músicos criaram e compartilharam.",
  "Open one and practice, or add a copy to your library.":
    "Abra uma e pratique, ou adicione uma cópia à sua biblioteca.",
  "Accounts aren't set up here, so this catalog lives on this device.":
    "As contas não estão configuradas aqui, então este catálogo fica neste aparelho.",
  "Publish one of your tools": "Publique uma das suas ferramentas",
  "Search community tools": "Buscar ferramentas da comunidade",
  "Search: intervals, swing, bass clef…":
    "Buscar: intervalos, swing, clave de fá…",
  Category: "Categoria",
  "All categories": "Todas as categorias",
  "More filters": "Mais filtros",
  Instrument: "Instrumento",
  "Any instrument": "Qualquer instrumento",
  Level: "Nível",
  "Any level": "Qualquer nível",
  Sort: "Ordenar",
  Newest: "Mais recentes",
  "Top rated": "Mais bem avaliadas",
  "The community didn't load.": "A comunidade não carregou.",
  "No tools here yet. Check back soon.":
    "Ainda não há ferramentas aqui. Volte em breve.",
  "Nobody has published a tool yet. Open one of [your tools](/tools) and choose **Publish to community** to be the first.":
    "Ninguém publicou uma ferramenta ainda. Abra uma das [suas ferramentas](/tools) e escolha **Publicar na comunidade** para ser o primeiro.",
  "No tools match.": "Nenhuma ferramenta corresponde.",
  "{count} tools match · {order}": {
    one: "{count} ferramenta corresponde · {order}",
    other: "{count} ferramentas correspondem · {order}",
  },
  "top rated first": "mais bem avaliadas primeiro",
  "newest first": "mais recentes primeiro",
  "{count} tools · {order}": {
    one: "{count} ferramenta · {order}",
    other: "{count} ferramentas · {order}",
  },
  '"{title}" isn\'t published any more.': "“{title}” não está mais publicada.",
  "Show more ({count} more)": "Mostrar mais ({count} a mais)",
  Yours: "Sua",
  "by {name} · v{version} · {time}": "de {name} · v{version} · {time}",
  you: "você",
  "Manage {title}": "Gerenciar {title}",
  "Edit your original": "Editar seu original",
  "Unpublishing…": "Despublicando…",
  "Add {title} to my library": "Adicionar {title} à minha biblioteca",
  "Open {title}": "Abrir {title}",
  "Rated {rating} out of {max} by {count} people": {
    one: "Nota {rating} de {max} dada por {count} pessoa",
    other: "Nota {rating} de {max} dada por {count} pessoas",
  },
  "{count} ratings": { one: "{count} avaliação", other: "{count} avaliações" },
  "Couldn't copy the link. Open the tool and copy its address instead.":
    "Não foi possível copiar o link. Abra a ferramenta e copie o endereço dela.",
  "Your published tools": "Suas ferramentas publicadas",
  "Sign in to publish a version of a tool you built.":
    "Entre para publicar uma versão de uma ferramenta que você criou.",
  "Version {version}": "Versão {version}",
  Published: "Publicada",
  "Your library has a newer version, v{version}.":
    "Sua biblioteca tem uma versão mais nova, a v{version}.",
  "Publish v{version} from its page": "Publique a v{version} pela página dela",
  "View in community": "Ver na comunidade",
  "Publish a tool": "Publicar uma ferramenta",
  "Your tools couldn't be read.": "Não foi possível ler suas ferramentas.",
  "Loading your tools…": "Carregando suas ferramentas…",
  "Build or customize a tool in your [library](/) first, then publish it here.":
    "Primeiro crie ou personalize uma ferramenta na sua [biblioteca](/) e depois publique aqui.",
  "Every tool of yours is published.":
    "Todas as suas ferramentas estão publicadas.",
  Tool: "Ferramenta",
  "Choose one of your tools…": "Escolha uma das suas ferramentas…",
  Preview: "Prévia",
  "· version {version}, as others will see it":
    "· versão {version}, como os outros vão ver",

  // community/CommunityToolPage.tsx
  "A copy is yours to change. The published original stays as its creator made it.":
    "Uma cópia é sua para mudar. O original publicado fica como o criador o fez.",
  "{title} | Practice Lab community": "{title} | Comunidade do Practice Lab",
  "Practice Lab community": "Comunidade do Practice Lab",
  "It stays in your library. Ratings stay attached in case you publish it again.":
    "Ela continua na sua biblioteca. As avaliações continuam ligadas a ela, caso você publique de novo.",
  "Couldn't unpublish it.": "Não foi possível despublicar.",
  "This tool isn't published any more.":
    "Esta ferramenta não está mais publicada.",
  "Back to the community": "Voltar à comunidade",
  "this creator": "esta pessoa",
  "You blocked this creator": "Você bloqueou esta pessoa",
  "You blocked {name}, so their tools, posts and reviews are hidden from you. [Back to the community](/community).":
    "Você bloqueou {name}, então as ferramentas, postagens e avaliações dessa pessoa ficam ocultas para você. [Voltar à comunidade](/community).",
  "Unblock {name}": "Desbloquear {name}",
  "Thanks. The report went to the people who run Practice Lab; they'll review the tool.":
    "Obrigado. A denúncia foi para a equipe do Practice Lab; eles vão analisar a ferramenta.",
  Customize: "Personalizar",
  "Open in your tools": "Abrir em suas ferramentas",
  "Open your copy": "Abrir sua cópia",
  "Add another copy": "Adicionar outra cópia",
  "Add to your tools": "Adicionar às suas ferramentas",
  Report: "Denunciar",
  "Block {name}": "Bloquear {name}",
  "Reports come from an account, so we can follow up and stop misuse. Sign in and the report form opens. To stop seeing this creator's tools now, use Block {name}.":
    "As denúncias vêm de uma conta, para podermos acompanhar e impedir abusos. Entre e o formulário de denúncia abre. Para deixar de ver as ferramentas dessa pessoa agora, use “Bloquear {name}”.",
  "by {name} · version {version} · updated {date}":
    "de {name} · versão {version} · atualizada em {date}",
  "Rated 13+": "Para maiores de 13",
  "You published this. Edit your original, then choose which version is public from its page.":
    "Você publicou esta. Edite seu original e depois escolha na página dele qual versão fica pública.",
  "You published this, but its original isn't in your library any more (it was deleted). Unpublish takes it out of the community.":
    "Você publicou esta, mas o original não está mais na sua biblioteca (foi apagado). “Despublicar” tira a ferramenta da comunidade.",
  "This tool didn't load.": "Esta ferramenta não carregou.",
  "Loading the tool…": "Carregando a ferramenta…",

  // community/PublishPanel.tsx
  "Your account can't publish to the community.":
    "Sua conta não pode publicar na comunidade.",
  "{signIn} to share this tool with the community.":
    "{signIn} para compartilhar esta ferramenta com a comunidade.",
  "Couldn't check whether this tool is published.":
    "Não foi possível verificar se esta ferramenta está publicada.",
  "The admins have warned your account about something you published.":
    "Os administradores advertiram sua conta por algo que você publicou.",
  "This tool can't be published: {reason} Change it and try again, or use the feedback page if you think this is wrong.":
    "Esta ferramenta não pode ser publicada: {reason} Mude e tente de novo, ou use a página de feedback se achar que isso está errado.",
  "the automatic check found a problem.":
    "a verificação automática encontrou um problema.",
  "Couldn't publish it.": "Não foi possível publicar.",
  "Take this tool out of the community?":
    "Tirar esta ferramenta da comunidade?",
  "Note from the admins: {warning}": "Aviso dos administradores: {warning}",
  "{published} (version {version}) as {name}":
    "{published} (versão {version}) como {name}",
  "Publish version {version} instead": "Publicar a versão {version} no lugar",
  "Anyone will be able to open, use and copy version {version} of {title}: its title, description and code. Your saved progress and other versions stay private.":
    "Qualquer pessoa poderá abrir, usar e copiar a versão {version} de {title}: título, descrição e código. Seu progresso salvo e as outras versões continuam privados.",
  "Show my name as": "Mostrar meu nome como",
  "For (optional)": "Para (opcional)",
  "Level (optional)": "Nível (opcional)",
  Publish: "Publicar",
  "Publish to community": "Publicar na comunidade",
  "Not published. Share it in the Community so other musicians can use it.":
    "Não publicada. Compartilhe na comunidade para que outros músicos possam usar.",

  // community/Ratings.tsx
  "Your rating out of {max}": "Sua nota de 0 a {max}",
  "{rating} out of {max}": "{rating} de {max}",
  "Couldn't save your review.": "Não foi possível salvar sua avaliação.",
  "Couldn't delete your review.": "Não foi possível apagar sua avaliação.",
  "Your review was deleted.": "Sua avaliação foi apagada.",
  "Ratings and reviews": "Avaliações e comentários",
  "No ratings yet": "Ainda sem avaliações",
  "The ratings couldn't be loaded.": "Não foi possível carregar as avaliações.",
  "You wrote this post, so you can't rate it.":
    "Você escreveu esta postagem, então não pode avaliá-la.",
  "You published this tool, so you can't rate it.":
    "Você publicou esta ferramenta, então não pode avaliá-la.",
  "Your rating": "Sua nota",
  "Rate this post from 1 to {max}": "Dê uma nota de 1 a {max} a esta postagem",
  "Rate this tool from 1 to {max}":
    "Dê uma nota de 1 a {max} a esta ferramenta",
  "Short review": "Comentário curto",
  "What did it help you practice? (optional)":
    "O que ela ajudou você a praticar? (opcional)",
  "Sign in to post": "Entre para publicar",
  "Update review": "Atualizar comentário",
  "Post review": "Publicar comentário",
  "Ratings are posted under your first name.":
    "As avaliações são publicadas com seu primeiro nome.",
  "Delete my review": "Apagar meu comentário",
  "Thanks! Your review is posted as {name}.":
    "Obrigado! Seu comentário foi publicado como {name}.",
  Block: "Bloquear",

  // community/ReportForm.tsx
  "Doesn't work or is broken": "Não funciona ou está quebrada",
  "Harmful, offensive or inappropriate": "Prejudicial, ofensiva ou inadequada",
  "Spam or misleading": "Spam ou enganosa",
  "Copies someone else's work": "Copia o trabalho de outra pessoa",
  "Something else": "Outro motivo",
  "Couldn't send the report: {message}":
    "Não foi possível enviar a denúncia: {message}",
  "Report this tool": "Denunciar esta ferramenta",
  "What's wrong?": "Qual é o problema?",
  "Details (optional)": "Detalhes (opcional)",
  "Reports go privately to the people who run Practice Lab, not to the publisher. If the tool breaks the rules it is taken down; the publisher isn't told who reported it.":
    "As denúncias vão em particular para a equipe do Practice Lab, não para quem publicou. Se a ferramenta violar as regras, ela é retirada; quem publicou não fica sabendo quem denunciou.",

  // community/blocking.tsx
  "Blocked {who}. You won't see their tools, posts, ratings, reviews or comments; they aren't told. Unblock them any time in Settings.":
    "{who} foi bloqueado. Você não verá as ferramentas, postagens, avaliações, comentários ou respostas dessa pessoa; ela não é avisada. Desbloqueie quando quiser em Configurações.",
  "this person": "esta pessoa",

  // files/ChooseFolder.tsx
  "Choose {folder} again": "Escolher {folder} de novo",
  "Use a folder on this device": "Usar uma pasta deste dispositivo",

  // files/ConnectDrive.tsx
  "Your browser blocked the new tab, and this page stays as it is. Allow pop-ups for Practice Lab and try again, or connect {cloud} in My files.":
    "Seu navegador bloqueou a nova aba, e esta página continua como está. Permita pop-ups do Practice Lab e tente de novo, ou conecte o {cloud} em Meus arquivos.",
  "{cloud} couldn't be opened. Try again.":
    "Não foi possível abrir o {cloud}. Tente de novo.",
  "Connect again": "Conectar de novo",
  "Connect {cloud}": "Conectar o {cloud}",

  // files/ConnectPage.tsx
  "My files | Practice Lab": "Meus arquivos | Practice Lab",
  "Open the app": "Abrir o app",
  "Going back to the Practice Lab app…": "Voltando para o app Practice Lab…",
  "You're signed out here. Sign in to Practice Lab, then connect {cloud} in My files.":
    "Você não está com a conta conectada aqui. Entre no Practice Lab e depois conecte o {cloud} em Meus arquivos.",
  "You can close this tab and go on in the other one.":
    "Você pode fechar esta aba e continuar na outra.",
  "Connecting {cloud}…": "Conectando o {cloud}…",

  // files/DriveBar.tsx
  "Uploading {count} files": {
    one: "Enviando {count} arquivo",
    other: "Enviando {count} arquivos",
  },
  "Syncing…": "Sincronizando…",
  "Offline: {count} files wait to go up": {
    one: "Sem conexão: {count} arquivo aguarda o envio",
    other: "Sem conexão: {count} arquivos aguardam o envio",
  },
  Offline: "Sem conexão",
  "Not connected any more": "Não está mais conectado",
  "Couldn't sync. It tries again by itself.":
    "Não foi possível sincronizar. Uma nova tentativa será feita automaticamente.",
  "Not started": "Não iniciado",
  "{count} files wait to go up": {
    one: "{count} arquivo aguarda o envio",
    other: "{count} arquivos aguardam o envio",
  },
  "Up to date": "Em dia",
  "These files are only in this browser. Download the ones you want to keep: clearing browsing data deletes them. New saves go to your Downloads folder.":
    "Estes arquivos estão só neste navegador. Baixe os que quiser guardar: limpar os dados de navegação apaga tudo. O que você salvar agora vai para a pasta Downloads.",
  "Connect your own cloud storage to have these files on every device you sign in on.":
    "Conecte seu próprio armazenamento na nuvem para ter estes arquivos em todos os dispositivos em que você entrar.",
  "That didn't work. Try again.": "Não deu certo. Tente de novo.",
  "{cloud} is disconnected. Your files stay there, and the ones on this device stay here.":
    "O {cloud} foi desconectado. Seus arquivos continuam lá, e os deste dispositivo continuam aqui.",
  "{cloud} is disconnected, and your files stay in both places. {cloud} may still list Practice Lab among your connected apps. You can remove it there.":
    "O {cloud} foi desconectado, e seus arquivos continuam nos dois lugares. O {cloud} ainda pode mostrar o Practice Lab entre seus apps conectados. Você pode removê-lo lá.",
  Disconnect: "Desconectar",
  "Not everything is in {cloud} yet. Keep this page open until it is.":
    "Ainda nem tudo está no {cloud}. Deixe esta página aberta até que esteja.",
  "{cloud} is full. New files stay on this device until there is room.":
    "O {cloud} está cheio. Os arquivos novos ficam neste dispositivo até haver espaço.",
  "Keep Practice Lab open while this uploads.":
    "Deixe o Practice Lab aberto durante o envio.",
  "Send now": "Enviar agora",
  "{count} big files wait for Wi-Fi.": {
    one: "{count} arquivo grande espera pelo Wi-Fi.",
    other: "{count} arquivos grandes esperam pelo Wi-Fi.",
  },
  "Upload again": "Enviar de novo",
  "{count} files went from {cloud} and were kept here.": {
    one: "{count} arquivo saiu do {cloud} e foi mantido aqui.",
    other: "{count} arquivos saíram do {cloud} e foram mantidos aqui.",
  },
  "Add them here": "Adicionar aqui",
  "{count} files in this browser are from another account you connected before. They stay apart. If you add them here, they go to {cloud} too, whenever that is connected.":
    {
      one: "{count} arquivo neste navegador é de outra conta que você conectou antes. Ele fica separado. Se você o adicionar aqui, ele também vai para {cloud} sempre que estiver conectado.",
      other:
        "{count} arquivos neste navegador são de outra conta que você conectou antes. Eles ficam separados. Se você os adicionar aqui, eles também vão para {cloud} sempre que estiver conectado.",
    },
  "Sync them too": "Sincronizar também",
  "Sync this folder too": "Sincronizar esta pasta também",
  "My files here was synced with another account before.":
    "Meus arquivos já foi sincronizado aqui com outra conta.",
  "This folder was synced with another account before.":
    "Esta pasta já foi sincronizada com outra conta.",
  "{count} files on this device go to {cloud}.": {
    one: "{count} arquivo deste dispositivo vai para o {cloud}.",
    other: "{count} arquivos deste dispositivo vão para o {cloud}.",
  },
  "{count} files in this folder go to {cloud}.": {
    one: "{count} arquivo desta pasta vai para o {cloud}.",
    other: "{count} arquivos desta pasta vão para o {cloud}.",
  },

  // files/FileList.tsx
  "{count} bytes": { one: "{count} byte", other: "{count} bytes" },
  "{count} KB": "{count} KB",
  "{count} MB": "{count} MB",
  "Uploading, {count}%": "Enviando, {count}%",
  "in {cloud}": "no {cloud}",
  "“{name}” couldn't be opened. It may have been moved.":
    "Não foi possível abrir “{name}”. Talvez tenha sido movido.",
  "Opening…": "Abrindo…",
  "That isn't a valid tool file. {error}":
    "Esse não é um arquivo de ferramenta válido. {error}",
  "This file is too big to open in a tool (over {count} MB).":
    "Este arquivo é grande demais para abrir em uma ferramenta (mais de {count} MB).",
  "Delete {name}?": "Excluir {name}?",
  "It goes from My files on all your devices. It isn't in {cloud} as it is here, so this can't be undone.":
    "Sai de Meus arquivos em todos os seus dispositivos. Não está no {cloud} como está aqui, então não dá para desfazer.",
  "It goes from My files on all your devices and from {cloud}, where you can still get it back for 30 days.":
    "Sai de Meus arquivos em todos os seus dispositivos e do {cloud}, onde você ainda pode recuperar por 30 dias.",
  "It goes from My files and from the Files app. This can't be undone.":
    "Ele sai de Meus arquivos e do app Arquivos. Não dá para desfazer.",
  "It goes from this browser. This can't be undone.":
    "Sai deste navegador. Isso não pode ser desfeito.",
  "It goes from the folder on this computer. This can't be undone.":
    "Ele sai da pasta neste computador. Não dá para desfazer.",
  "Open in Library": "Abrir na Biblioteca",
  "Open in {tool}": "Abrir no {tool}",
  "Open in a new tab": "Abrir em uma nova aba",
  "Download a copy": "Baixar uma cópia",
  Rename: "Renomear",
  Move: "Mover",
  "New name": "Novo nome",
  "Move {name}": "Mover {name}",

  // files/MyFilesPage.tsx
  "Everything you save from Practice Lab, sorted into folders.":
    "Tudo o que você salva no Practice Lab, organizado em pastas.",
  "This browser isn't letting Practice Lab keep files, so cloud storage such as Google Drive doesn't work here. That is usual in a private window: open Practice Lab in an ordinary one.":
    "Este navegador não deixa o Practice Lab guardar arquivos, então o armazenamento na nuvem, como o Google Drive, não funciona aqui. Isso é comum em uma janela privada: abra o Practice Lab em uma janela normal.",
  "your cloud storage": "seu armazenamento na nuvem",
  "Opening your files…": "Abrindo seus arquivos…",
  "Everything you save from Practice Lab, sorted into folders. They're also in the Files app, under Practice Lab.":
    "Tudo o que você salva no Practice Lab, organizado em pastas. Eles também ficam no app Arquivos, em Practice Lab.",
  "The folders Practice Lab makes": "As pastas que o Practice Lab cria",
  "Keep everything you save in Google Drive or Dropbox":
    "Guarde tudo o que você salva no Google Drive ou no Dropbox",
  "Keep everything you save in {cloud}":
    "Guarde tudo o que você salva no {cloud}",
  "Connect it once. Every take, tool file, MIDI file and backup you save is then sorted into folders here and in a Practice Lab folder there, on every device you sign in on.":
    "Conecte uma vez. Cada take, arquivo de ferramenta, arquivo MIDI e backup que você salvar fica organizado em pastas aqui e em uma pasta Practice Lab lá, em todos os dispositivos em que você entrar.",
  "You're asked to allow it once. Practice Lab can't see anything else you keep there.":
    "Sua permissão é pedida uma vez. O Practice Lab não vê mais nada do que você guarda lá.",
  "You saved to {folder} before": "Antes você salvava em {folder}",
  "This browser has forgotten the folder, for example after clearing browsing data or on another computer. Browsers don't let a website keep a folder for you, so choose it again: pick {folder} in the window that opens, and Practice Lab carries on saving into the same Practice Lab folder.":
    "Este navegador esqueceu a pasta, por exemplo depois de limpar os dados de navegação ou em outro computador. Os navegadores não deixam um site guardar uma pasta para você, então escolha-a de novo: selecione {folder} na janela que abrir e o Practice Lab continua salvando na mesma pasta Practice Lab.",
  "Until you choose it, saves go to your Downloads folder.":
    "Até você escolhê-la, o que salvar vai para a pasta Downloads.",
  "Use a different folder": "Usar outra pasta",
  "Keep everything you save in a folder on this computer":
    "Guarde tudo em uma pasta neste computador",
  "Pick a folder once: Documents works well. Practice Lab makes a Practice Lab folder inside it and sorts every take, tool file, MIDI file and backup you save into folders you can open any time in Finder or File Explorer.":
    "Escolha uma pasta uma única vez: Documentos funciona bem. O Practice Lab cria dentro dela uma pasta Practice Lab e organiza cada take, arquivo de ferramenta, arquivo MIDI e backup que você salvar em pastas que você pode abrir quando quiser no Finder ou no Explorador de Arquivos.",
  "Until you pick one, saves go to your Downloads folder as before.":
    "Até você escolher uma, o que você salvar vai para Downloads, como antes.",
  "Choose a folder": "Escolher uma pasta",
  "Allow access to {folder}": "Permitir acesso a {folder}",
  "Your browser asks again after it restarts before Practice Lab can save to {folder}. Until then, saves go to your Downloads folder.":
    "Depois de reiniciar, seu navegador pergunta de novo antes que o Practice Lab possa salvar em {folder}. Até lá, o que você salvar vai para Downloads.",
  "Allow access": "Permitir acesso",
  "Choose another folder": "Escolher outra pasta",
  "The browser didn't allow it. Try again, or choose another folder.":
    "O navegador não permitiu. Tente de novo ou escolha outra pasta.",
  "This browser saves each file to Downloads":
    "Este navegador salva cada arquivo em Downloads",
  "Sign in to connect {cloud}": "Entrar para conectar o {cloud}",
  "Until then, each file you save is a download.":
    "Até lá, cada arquivo que você salvar será baixado.",
  "To connect {cloud}, update your browser. It takes Safari 26 (on an iPhone or iPad, iOS 26), Chrome or Edge 109, Firefox 111, or a later version.":
    "Para conectar o {cloud}, atualize seu navegador. É preciso ter o Safari 26 (no iPhone ou iPad, iOS 26), o Chrome ou Edge 109, o Firefox 111 ou uma versão mais recente.",
  "To keep everything you save organized in a folder you choose, open Practice Lab in Chrome or Edge on a computer. Everything else works the same here.":
    "Para manter tudo organizado em uma pasta que você escolher, abra o Practice Lab no Chrome ou no Edge em um computador. Todo o resto funciona igual aqui.",
  "My files is coming to this app": "Meus arquivos chega em breve a este app",
  "For now, files you save open in the share sheet, as before.":
    "Por enquanto, os arquivos que você salva abrem no menu de compartilhamento, como antes.",
  "Folder:": "Pasta:",
  "Change folder": "Trocar pasta",
  "The files stay in {folder} on this computer. New saves go to My files in this browser and to {cloud}.":
    "Os arquivos continuam em {folder} neste computador. O que você salvar depois vai para Meus arquivos neste navegador e para o {cloud}.",
  "The files stay in {folder} on this computer. New saves go to your Downloads folder until you choose a folder again.":
    "Os arquivos continuam em {folder} neste computador. O que você salvar depois vai para Downloads até você escolher uma pasta de novo.",
  "Stop using": "Parar de usar",
  "Practice Lab can't open {folder} any more. It may have been moved or deleted.":
    "O Practice Lab não consegue mais abrir {folder}. Ela pode ter sido movida ou excluída.",
  "Your files couldn't be listed.": "Não foi possível listar seus arquivos.",
  "That folder couldn't be made. Try again.":
    "Não foi possível criar essa pasta. Tente de novo.",
  "Adding…": "Adicionando…",
  "Add files": "Adicionar arquivos",
  "New folder": "Nova pasta",
  "Folder name": "Nome da pasta",
  "Folder name, inside {folder}": "Nome da pasta, dentro de {folder}",
  "Make folder": "Criar pasta",
  "or drop files here: each goes in the folder for its kind.":
    "ou solte arquivos aqui: cada um vai para a pasta do seu tipo.",
  "or drop files here, into {folder}.": "ou solte arquivos aqui, em {folder}.",
  "Search your files": "Buscar nos seus arquivos",
  Name: "Nome",
  "{count} files found": {
    one: "{count} arquivo encontrado",
    other: "{count} arquivos encontrados",
  },
  "No file matches that.": "Nenhum arquivo corresponde.",
  "Nothing saved yet": "Nada salvo ainda",
  "When you save a take, a tool file, a MIDI file or a backup, it comes here, sorted into folders.":
    "Quando você salvar um take, um arquivo de ferramenta, um arquivo MIDI ou um backup, ele vem para cá, organizado em pastas.",
  "When you save a take, a tool file, a MIDI file or a backup, it goes into this folder, sorted into folders.":
    "Quando você salvar um take, um arquivo de ferramenta, um arquivo MIDI ou um backup, ele vai para esta pasta, organizado em pastas.",
  Folders: "Pastas",
  Empty: "Vazia",
  "{count} files": { one: "{count} arquivo", other: "{count} arquivos" },
  Recent: "Recentes",
  Files: "Arquivos",
  "This folder is empty.": "Esta pasta está vazia.",
  Folder: "Pasta",
  "Added {name} to {folder}.": "{name} foi adicionado a {folder}.",
  "Added {count} files.": {
    one: "{count} arquivo adicionado.",
    other: "{count} arquivos adicionados.",
  },
  "{names} couldn't be added.": "Não foi possível adicionar {names}.",

  // files/MyFilesRow.tsx
  "Takes, tool files and backups you save":
    "Takes, arquivos de ferramentas e backups que você salva",

  // files/SavedToast.tsx
  "Saved to My files": "Salvo em Meus arquivos",
  "Saved to {folder}": "Salvo em {folder}",
  Show: "Mostrar",
  "{name} couldn't be saved in My files":
    "Não foi possível salvar {name} em Meus arquivos",
  "The share sheet opened instead.":
    "No lugar, abriu o menu de compartilhamento.",
  "It was downloaded instead.": "No lugar, ele foi baixado.",
  "Keep what you save in your Google Drive?":
    "Guardar o que você salva no seu Google Drive?",
  "Your files are then on every device you sign in on. Google asks you once; Practice Lab sees only the files it saves there.":
    "Assim seus arquivos ficam em todos os dispositivos em que você entrar. O Google pergunta uma vez; o Practice Lab vê só os arquivos que salva lá.",
  "Downloaded {name}": "{name} foi baixado",
  "It's in your Downloads folder. Connect your own cloud storage, and it goes there too, with what you save from now on.":
    "Está na sua pasta Downloads. Conecte seu próprio armazenamento na nuvem e ele também irá para lá, com o que você salvar a partir de agora.",
  "{count} files were removed from this browser.": {
    one: "{count} arquivo foi removido deste navegador.",
    other: "{count} arquivos foram removidos deste navegador.",
  },
  "Nothing was removed.": "Nada foi removido.",
  "The files couldn't all be removed.":
    "Não foi possível remover todos os arquivos.",
  "Remove from this browser": "Remover deste navegador",
  Keep: "Manter",
  "Keep everything you save in one organized folder on this computer.":
    "Guarde tudo em uma pasta organizada neste computador.",

  // files/account-files.ts
  "Your account wasn't deleted: we couldn't check for files that are only in this browser. Reload the page and try again.":
    "Sua conta não foi excluída: não conseguimos verificar se há arquivos que estão só neste navegador. Recarregue a página e tente de novo.",
  "{count} files are only in this browser, not in your cloud storage. Download or delete them in My files first, then delete your account.":
    {
      one: "{count} arquivo está só neste navegador, não no seu armazenamento na nuvem. Baixe ou exclua esse arquivo em Meus arquivos primeiro e depois exclua sua conta.",
      other:
        "{count} arquivos estão só neste navegador, não no seu armazenamento na nuvem. Baixe ou exclua esses arquivos em Meus arquivos primeiro e depois exclua sua conta.",
    },

  // files/cloud-name.ts
  "Google Drive": "Google Drive",

  // files/directory-store.ts
  "That folder isn't there any more.": "Essa pasta não existe mais.",

  // files/layout.ts
  Recordings: "Gravações",
  "Sheet music & MIDI": "Partituras e MIDI",
  "Notes & data": "Notas e dados",
  Tools: "Ferramentas",
  Backups: "Backups",
  Other: "Outros",
  "Your audio": "Seu áudio",

  // files/native-store.ts
  "That file is too big to save from the app (over 512 MB).":
    "Esse arquivo é grande demais para salvar pelo app (mais de 512 MB).",
  "That file couldn't be read.": "Não foi possível ler esse arquivo.",

  // files/pick.tsx
  "audio files": "arquivos de áudio",
  "video files": "arquivos de vídeo",
  "image files": "arquivos de imagem",
  "text files": "arquivos de texto",
  "Open a file": "Abrir um arquivo",
  "Opens {types}": "Abre {types}",
  "From this device…": "Deste dispositivo…",
  "From My files": "De Meus arquivos",
  "Your browser wants your OK again before Practice Lab opens {folder}.":
    "Seu navegador pede sua permissão de novo antes de o Practice Lab abrir {folder}.",
  "The browser didn't allow it. Try again.":
    "O navegador não permitiu. Tente de novo.",
  "My files isn't set up in this browser.":
    "Meus arquivos não está configurado neste navegador.",
  "Your files couldn't be listed. Try again.":
    "Não foi possível listar seus arquivos. Tente de novo.",
  "No files this can open yet": "Ainda não há arquivos que isto possa abrir",
  "Nothing in My files is a kind this opens ({types}). Add one on the My files page, or open one from this device.":
    "Nada em Meus arquivos é de um tipo que isto abre ({types}). Adicione um na página Meus arquivos ou abra um deste dispositivo.",
  "Nothing in My files is a kind this opens. Add one on the My files page, or open one from this device.":
    "Nada em Meus arquivos é de um tipo que isto abre. Adicione um na página Meus arquivos ou abra um deste dispositivo.",
  "My files is empty. Add files on the My files page.":
    "Meus arquivos está vazio. Adicione arquivos na página Meus arquivos.",
  "Files you can open": "Arquivos que você pode abrir",

  // files/store.ts
  "“{name}” can't be used as a name.": "“{name}” não pode ser usado como nome.",

  // files/sync/drive-files.ts
  "{cloud} is connected. What you save now goes there too, on every device you sign in on.":
    "O {cloud} está conectado. O que você salvar agora também vai para lá, em todos os dispositivos em que você entrar.",
  "{cloud} wasn't connected. Nothing changed.":
    "O {cloud} não foi conectado. Nada mudou.",
  "{cloud} didn't get your OK for Practice Lab's files, so nothing was connected. Try again, and press Allow or Continue there.":
    "O {cloud} não recebeu sua permissão para os arquivos do Practice Lab, então nada foi conectado. Tente de novo e toque em Permitir ou Continuar lá.",
  "That took too long, or it was started with another account. Try again.":
    "Demorou demais ou foi iniciado com outra conta. Tente de novo.",
  "{cloud} couldn't be connected. Try again.":
    "Não foi possível conectar o {cloud}. Tente de novo.",
  "{count} files stay in this browser": {
    one: "{count} arquivo fica neste navegador",
    other: "{count} arquivos ficam neste navegador",
  },
  "They aren't in {cloud} yet. Sign in here again to add them. Removing them can't be undone.":
    {
      one: "Ele ainda não está no {cloud}. Entre aqui de novo para adicioná-lo. Se você o remover, não dá para desfazer.",
      other:
        "Eles ainda não estão no {cloud}. Entre aqui de novo para adicioná-los. Se você os remover, não dá para desfazer.",
    },
  "{cloud} couldn't be reached, so some may not be there yet. Sign in here again to bring them up to date. Removing them can't be undone.":
    {
      one: "Não foi possível acessar o {cloud}, então ele talvez ainda não esteja lá. Entre aqui de novo para atualizá-lo. Se você o remover, não dá para desfazer.",
      other:
        "Não foi possível acessar o {cloud}, então alguns talvez ainda não estejam lá. Entre aqui de novo para atualizá-los. Se você os remover, não dá para desfazer.",
    },
  "They're from another account you connected before, so these may be the only copies. They're in My files when you sign in here again. Removing them can't be undone.":
    {
      one: "Ele é de outra conta que você conectou antes, então esta pode ser a única cópia. Ela estará em Meus arquivos quando você entrar aqui de novo. Se você a remover, não dá para desfazer.",
      other:
        "Eles são de outra conta que você conectou antes, então estas podem ser as únicas cópias. Elas estarão em Meus arquivos quando você entrar aqui de novo. Se você as remover, não dá para desfazer.",
    },
  "{cloud} isn't connected, so these may be the only copies. They're in My files when you sign in here again. Removing them can't be undone.":
    {
      one: "O {cloud} não está conectado, então esta pode ser a única cópia. Ela estará em Meus arquivos quando você entrar aqui de novo. Se você a remover, não dá para desfazer.",
      other:
        "O {cloud} não está conectado, então estas podem ser as únicas cópias. Elas estarão em Meus arquivos quando você entrar aqui de novo. Se você as remover, não dá para desfazer.",
    },
  "{cloud} is connected. Open My files to choose whether the files you already have go there too.":
    "O {cloud} está conectado. Abra Meus arquivos para escolher se os arquivos que você já tem também vão para lá.",
  "{name} was changed in two places. Both are in My files; the one from here is now {kept}.":
    "{name} foi alterado em dois lugares. Os dois estão em Meus arquivos; o daqui agora se chama {kept}.",
  "{count} files went from {cloud} at once. The copies here were kept.": {
    one: "{count} arquivo saiu de uma vez do {cloud}. A cópia daqui foi mantida.",
    other:
      "{count} arquivos saíram de uma vez do {cloud}. As cópias daqui foram mantidas.",
  },

  // files/usePick.ts
  "That folder couldn't be used. Try another one.":
    "Não foi possível usar essa pasta. Tente outra.",

  // guides/GuidesPage.tsx
  "By {site}. Updated {date}.": "Por {site}. Atualizado em {date}.",

  // guides/messages.ts
  "Learn how to build a custom practice tool, turn lesson notes into timed drills, and schedule your music practice with routines and the calendar.":
    "Aprenda a criar uma ferramenta de prática sob medida, transformar anotações de aula em exercícios cronometrados e organizar sua prática musical com rotinas e o calendário.",
  "How Practice Lab fits together": "Como o Practice Lab se encaixa",
  "Tools, then routines, then practice.":
    "Ferramentas, depois rotinas, depois prática.",
  "How do I use the practice tools?": "Como uso as ferramentas de prática?",
  "Words we use": "Palavras que usamos",
  "For developers": "Para desenvolvedores",
  "More guides": "Mais guias",
  "Guide not found | Practice Lab": "Guia não encontrado | Practice Lab",
  "Guide not found": "Guia não encontrado",
  "All guides": "Todos os guias",
  "Build a practice tool": "Crie uma ferramenta de prática",
  "Describe what you want to work on and get a working tool in about a minute.":
    "Descreva no que você quer trabalhar e receba uma ferramenta funcionando em cerca de um minuto.",
  'On the [Library](/), describe it in a sentence under *Build your own music tool*: "a metronome that drops out every fourth bar", "flashcards for notes on the bass clef up to two ledger lines", "trade fours with me over a blues in F".':
    'Na [Biblioteca](/), descreva a ferramenta em uma frase em *Crie sua própria ferramenta musical*: "um metrônomo que some a cada quatro compassos", "flashcards de notas na clave de fá até duas linhas suplementares", "reveze comigo solos de quatro compassos num blues em F".',
  "Press **Build tool**. Free AI tool builds need an account: sign in to use the free hosted AI allowance when available. Without signing in, add your own OpenRouter key. You can buy credits in [Plan & billing](/settings#billing) or add your own OpenRouter key in [AI settings](/settings#ai). Under *Options* you can pick the model and how hard it thinks, when you pay with your own key or credits.":
    "Aperte **Criar ferramenta**. Criar ferramentas com IA grátis exige uma conta: entre para usar a cota gratuita de IA hospedada quando houver. Sem entrar, adicione sua própria chave da OpenRouter. Você pode comprar créditos em [Plano e cobrança](/settings#billing) ou adicionar sua própria chave da OpenRouter nas [configurações de IA](/settings#ai). Em *Opções* você escolhe o modelo e o quanto ele pensa, quando paga com sua própria chave ou com créditos.",
  'The tool opens in the Workshop. Try it. If it isn\'t right, describe the change ("make the clicks louder, add a tempo slider") and press **Change this tool**. Then press **Keep change**, or **Undo** to go back.':
    'A ferramenta abre no Workshop. Experimente. Se não estiver certa, descreva a mudança ("deixe os cliques mais altos, adicione um controle de andamento") e aperte **Change this tool**. Depois aperte **Keep change**, ou **Desfazer** para voltar.',
  "If a tool shows an error, it goes back to the AI for up to two automatic fixes, or press **Fix with AI** in its console.":
    "Se uma ferramenta mostrar um erro, ela volta para a IA para até duas correções automáticas, ou aperte **Fix with AI** no console dela.",
  "Not sure what to ask for? Start from one of the ready-made templates (metronomes, ear training, rhythm, sight-reading, theory, play-along) and press **Customize with AI**.":
    "Não sabe o que pedir? Comece por um dos modelos prontos (metrônomos, percepção musical, ritmo, leitura à primeira vista, teoria, tocar junto) e aperte **Personalizar com IA**.",
  "Practice with routines and the calendar":
    "Pratique com rotinas e o calendário",
  "Put drills in order with timers and goals, plan them on days, and see what you did.":
    "Coloque exercícios em ordem com cronômetros e metas, planeje-os nos dias e veja o que você fez.",
  "A **routine** is a list of drills. Each drill is a tool opened for a set number of minutes, with a goal and, when the tool has them, preset settings (tempo, level, which intervals).":
    "Uma **rotina** é uma lista de exercícios. Cada exercício é uma ferramenta aberta por um número fixo de minutos, com uma meta e, quando a ferramenta tem, configurações predefinidas (andamento, nível, quais intervalos).",
  "On the [Calendar](/calendar), start the 10-minute warm-up, make a routine from scratch, or turn a lesson's plan into one.":
    "No [Calendário](/calendar), comece o aquecimento de 10 minutos, crie uma rotina do zero ou transforme o plano de uma aula numa rotina.",
  "**Start** walks through the drills with a timer. A chime says time's up; you decide when to move on.":
    "**Começar** percorre os exercícios com um cronômetro. Um sino avisa quando o tempo acaba; você decide quando seguir.",
  "The **recap** shows time spent and what each tool reported, and asks where to pick up next time. The calendar shows that note next time.":
    "O **resumo** mostra o tempo gasto e o que cada ferramenta registrou, e pergunta de onde continuar da próxima vez. O calendário mostra essa anotação da próxima vez.",
  'Drag routines onto days to plan a week, or ask the practice planner ("I have a recital in three weeks"). Nothing changes until you accept its suggestions.':
    'Arraste rotinas para os dias para planejar uma semana, ou pergunte ao planejador de prática ("tenho um recital daqui a três semanas"). Nada muda até você aceitar as sugestões.',
  "Quizzes remember what you missed and bring those items back in later sessions about half the time. Each drill can turn this off.":
    "Os testes lembram o que você errou e trazem esses itens de volta em sessões seguintes em cerca de metade das vezes. Cada exercício pode desligar isso.",
  "How to practice with a metronome that drops out":
    "Como praticar com um metrônomo que some",
  "Use silent bars to check whether you keep a steady beat, then make the gaps longer as your timing improves.":
    "Use compassos em silêncio para conferir se você mantém um pulso estável, e aumente as pausas conforme seu tempo melhora.",
  "How do I set up a gap click?": "Como configuro um clique com pausas?",
  "Open the [metronome](/practice/online-metronome) and set **Go silent** to 2 bars in 4. If the gap feels too long, choose 1 bar in 4. Pick a comfortable tempo and repeat a short phrase or clap quarter notes through the silence.":
    "Abra o [metrônomo](/practice/online-metronome) e ponha **Go silent** em 2 compassos a cada 4. Se a pausa parecer longa demais, escolha 1 compasso a cada 4. Escolha um andamento confortável e repita uma frase curta ou bata palmas em semínimas durante o silêncio.",
  "How can I tell if I rushed or slowed down?": "Como sei se corri ou atrasei?",
  "Listen for the first click after the gap. If you expected the downbeat before it sounded, you rushed. If it sounded before you expected it, you slowed down. Keep counting through the gap and try again with the same settings.":
    "Preste atenção no primeiro clique depois da pausa. Se você esperava o tempo forte antes de ele soar, correu. Se ele soou antes do que você esperava, atrasou. Continue contando durante a pausa e tente de novo com as mesmas configurações.",
  "Can I do this in two minutes?": "Dá para fazer isso em dois minutos?",
  "Set **80 BPM** and **Go silent** to 2 bars in 4, then press Play. Clap or play quarter notes for the two bars of clicks and keep going through the two silent bars. Check where you land when the click returns. Repeat three times, then try the same drill with a short phrase from a song you're learning.":
    "Ponha **80 BPM** e **Go silent** em 2 compassos a cada 4, depois aperte Play. Bata palmas ou toque semínimas nos dois compassos de clique e continue pelos dois compassos em silêncio. Veja onde você cai quando o clique volta. Repita três vezes e depois tente o mesmo exercício com uma frase curta de uma música que você está aprendendo.",
  "To see how early or late you are in milliseconds, use [Groove Pads](/practice/online-drum-machine): let the band drop out, and keep pressing **Tap the beat** until it comes back.":
    "Para ver em milissegundos o quanto você adianta ou atrasa, use o [Groove Pads](/practice/online-drum-machine): deixe a banda parar e continue apertando **Tap the beat** até ela voltar.",
  "Can the metronome drop beats at random?":
    "O metrônomo pode tirar tempos ao acaso?",
  "Yes. Under **Go silent**, choose 1 beat in 10, 1 beat in 4 or half the beats. The first beat of every bar always stays; any of the others can go missing, so you can't lean on the next click. Start with 1 beat in 10 at a tempo that feels easy, or [open it with 1 beat in 4 missing](/practice/online-metronome?settings=eyJzaWxlbnRCZWF0cyI6IjAuMjUifQ).":
    "Sim. Em **Go silent**, escolha 1 tempo a cada 10, 1 tempo a cada 4 ou metade dos tempos. O primeiro tempo de cada compasso sempre toca; qualquer um dos outros pode faltar, então não dá para se apoiar no próximo clique. Comece com 1 tempo a cada 10 num andamento fácil, ou [abra com 1 tempo a cada 4 em silêncio](/practice/online-metronome?settings=eyJzaWxlbnRCZWF0cyI6IjAuMjUifQ).",
  "When should I make it harder?": "Quando devo deixar mais difícil?",
  "Once you land with the click three times in a row, choose a longer gap, up to 4 bars in 8. When you can hold the pulse through it, turn on **Speed up** to build up to your target tempo.":
    "Quando você cair junto com o clique três vezes seguidas, escolha uma pausa mais longa, até 4 compassos a cada 8. Quando conseguir manter o pulso durante ela, ative **Speed up** para chegar aos poucos ao seu andamento-alvo.",
  "Send a student an exercise that is already set up":
    "Envie a um aluno um exercício já preparado",
  "Choose the tempo and settings, copy one link, and your student opens exactly that. No account needed.":
    "Escolha o andamento e as configurações, copie um link e seu aluno abre exatamente aquilo. Sem conta.",
  "Every ready-made tool with settings can open the way you set it. Your student opens the link on a phone, tablet or computer and starts. Neither of you needs an account.":
    "Toda ferramenta pronta que tem configurações pode abrir do jeito que você preparou. Seu aluno abre o link no celular, no tablet ou no computador e começa. Nenhum de vocês precisa de conta.",
  "How do I make the link?": "Como faço o link?",
  "Open a tool, such as the [metronome](/practice/online-metronome), and press **Share**.":
    "Abra uma ferramenta, como o [metrônomo](/practice/online-metronome), e aperte **Compartilhar**.",
  "Turn on **Choose settings for the link** and set the exercise there: the tempo, for example, or how many bars go silent. The link carries only the settings listed there, as you choose them there, not what is set in the tool at that moment.":
    "Ative **Escolher as configurações do link** e prepare o exercício ali: o andamento, por exemplo, ou quantos compassos ficam em silêncio. O link leva só as configurações que aparecem ali, do jeito que você escolhe ali, não o que está na ferramenta naquele momento.",
  "Press **Copy link** and send it in a message, an email or your lesson notes.":
    "Aperte **Copiar link** e envie por mensagem, por e-mail ou nas anotações da aula.",
  "Which exercises can I send right now?":
    "Quais exercícios posso enviar agora?",
  "Open one of these, try it, then copy its address.":
    "Abra um destes, experimente e copie o endereço.",
  "[Keep the beat through two silent bars](/practice/online-metronome?settings=eyJzaWxlbnRCYXJzIjoiMi0yIn0): two bars of clicks, two bars of nothing.":
    "[Mantenha o pulso por dois compassos em silêncio](/practice/online-metronome?settings=eyJzaWxlbnRCYXJzIjoiMi0yIn0): dois compassos de cliques, dois compassos de nada.",
  "[Read and tap quarters and eighths](/practice/rhythm-reading-practice?settings=eyJicG0iOjYwfQ) at 60 BPM, with each tap marked early, late or on time.":
    "[Leia e bata semínimas e colcheias](/practice/rhythm-reading-practice?settings=eyJicG0iOjYwfQ) a 60 BPM; cada toque aparece como adiantado, atrasado ou no tempo.",
  "[Name notes on the bass clef](/practice/note-reading-practice?settings=eyJjbGVmIjoiYmFzcyJ9), one at a time.":
    "[Diga o nome das notas na clave de fá](/practice/note-reading-practice?settings=eyJjbGVmIjoiYmFzcyJ9), uma por vez.",
  "[Hear seconds and thirds](/practice/interval-ear-training?settings=eyJmb2N1cyI6InNtYWxsIn0), each going up from a different starting note.":
    "[Ouça segundas e terças](/practice/interval-ear-training?settings=eyJmb2N1cyI6InNtYWxsIn0), ascendentes, com a nota inicial mudando.",
  "[Play Ode to Joy from the bass clef](/practice/sight-reading-practice?settings=eyJ0dW5lIjoib2RlLWJhc3MiLCJ0aW1pbmciOiJmcmVlIn0) at any pace, while the microphone checks the notes.":
    "[Toque a Ode à Alegria na clave de fá](/practice/sight-reading-practice?settings=eyJ0dW5lIjoib2RlLWJhc3MiLCJ0aW1pbmciOiJmcmVlIn0) no andamento que quiser, enquanto o microfone confere as notas.",
  "What does my student see?": "O que meu aluno vê?",
  "The tool, with a line that says it was opened with shared settings. The same link works every day, and **Use my own settings** goes back to theirs.":
    "A ferramenta, com uma linha dizendo que foi aberta com configurações compartilhadas. O mesmo link funciona todos os dias, e **Usar minhas configurações** volta às dele.",
  "Will I know if they did it?": "Vou saber se ele praticou?",
  "No, the link doesn't report back to you. Ask for something you can check at the next lesson: the fastest tempo that stayed steady, or the bar where the beat slipped.":
    "Não, o link não avisa você de nada. Peça algo que dê para conferir na próxima aula: o andamento mais rápido que ficou firme, ou o compasso em que o pulso escapou.",
  "How to play 3 against 2 with both hands":
    "Como tocar 3 contra 2 com as duas mãos",
  "Learn it as one rhythm, count six, then put your hands together slowly. The same way works for 4 against 3.":
    "Aprenda como um ritmo só, conte até seis e depois junte as mãos devagar. O mesmo jeito serve para 4 contra 3.",
  "In 3 against 2, one hand plays three even notes in the time the other plays two. It feels hard while you try to hear two rhythms at once. Learn it first as a single rhythm shared between your hands.":
    "Em 3 contra 2, uma mão toca três notas de mesma duração enquanto a outra toca duas. Parece difícil enquanto você tenta ouvir dois ritmos ao mesmo tempo. Aprenda primeiro como um único ritmo dividido entre as mãos.",
  "How do I count 3 against 2?": "Como conto 3 contra 2?",
  "Count a slow, even **1 2 3 4 5 6**. The hand with three notes plays on 1, 3 and 5. The hand with two plays on 1 and 4. So you play both hands together, then three, two, three: long, short, short, long.":
    "Conte devagar e por igual **1 2 3 4 5 6**. A mão com três notas toca em 1, 3 e 5. A mão com duas toca em 1 e 4. Ou seja, você toca as duas mãos juntas e depois a mão de três, a de duas e a de três: longo, curto, curto, longo.",
  "How do I practice it with both hands?": "Como pratico com as duas mãos?",
  "Open the [polyrhythm trainer with both voices on](/practice/polyrhythm-trainer?settings=eyJicG0iOjUwLCJwbGF5IjoiYm90aCJ9) at 50 BPM and press Play. Listen to the first cycle.":
    "Abra o [treino de polirritmia com as duas vozes](/practice/polyrhythm-trainer?settings=eyJicG0iOjUwLCJwbGF5IjoiYm90aCJ9) a 50 BPM e aperte Play. Escute o primeiro ciclo.",
  "Tap the high voice, which has three, with your left hand (**F** on a computer) and the low voice, which has two, with your right (**J**). Each tap tells you if it was early or late.":
    "Bata a voz aguda, que tem três notas, com a mão esquerda (**F** no computador) e a grave, que tem duas, com a direita (**J**). Cada toque diz se você adiantou ou atrasou.",
  "If it falls apart, choose one voice under **You play** and let the tool play the other. Do that for each hand, then go back to both.":
    "Se desandar, escolha uma voz só em **You play** e deixe a ferramenta tocar a outra. Faça isso com cada mão e depois volte para as duas.",
  "When a few cycles in a row score 90 or more, raise the tempo a little.":
    "Quando alguns ciclos seguidos chegarem a 90 pontos ou mais, aumente um pouco o andamento.",
  "Choose **2 against 3** to swap, so that your other hand has the three.":
    "Escolha **2 against 3** para trocar, de modo que a outra mão fique com as três notas.",
  "How do I play 4 against 3?": "Como toco 4 contra 3?",
  "The same way, counting twelve. The hand with four notes plays on 1, 4, 7 and 10, and the hand with three on 1, 5 and 9. [Open 4 against 3](/practice/polyrhythm-trainer?settings=eyJyYXRpbyI6IjQ6MyIsImJwbSI6NDAsInBsYXkiOiJib3RoIn0) at 40 BPM and learn it one hand at a time.":
    "Do mesmo jeito, contando até doze. A mão com quatro notas toca em 1, 4, 7 e 10, e a mão com três em 1, 5 e 9. [Abra 4 contra 3](/practice/polyrhythm-trainer?settings=eyJyYXRpbyI6IjQ6MyIsImJwbSI6NDAsInBsYXkiOiJib3RoIn0) a 40 BPM e aprenda uma mão de cada vez.",
  "Where will I use it?": "Onde vou usar isso?",
  "In piano music such as Debussy's Arabesque No. 1, where triplets in the right hand run over eighth notes in the left, and anywhere you want a triplet feel over a straight beat.":
    "Em músicas para piano como a Arabesque nº 1 de Debussy, em que as tercinas da mão direita correm sobre as colcheias da esquerda, e sempre que você quiser uma sensação de tercina sobre uma batida reta.",
  "How to solo over your own chord changes":
    "Como improvisar sobre seus próprios acordes",
  "Type the chords you're working on, let a band play them at your tempo, and practice landing on the right notes.":
    "Digite os acordes que você está estudando, deixe uma banda tocá-los no seu andamento e pratique cair nas notas certas.",
  "A backing track helps most when it has your chords in it. Enter the changes you're working on, and bass, drums and chords play them slowly.":
    "Uma base ajuda mais quando tem os seus acordes. Coloque a progressão que você está estudando, e baixo, bateria e acordes tocam tudo devagar.",
  "Open [Chord Play-Along](/practice/chord-progression-play-along) and press **Clear**. For Dm7 G7 Cmaj7, press **D**, **Minor**, **Dm7** and **Next chord**, then **G**, **G7** and **Next chord**, then **C** and **Cmaj7**. Or press **Type** and write them: `Dm7 G7 Cmaj7`.":
    "Abra o [acompanhamento de acordes](/practice/chord-progression-play-along) e aperte **Clear**. Para Dm7 G7 Cmaj7, aperte **D**, **Minor**, **Dm7** e **Next chord**; depois **G**, **G7** e **Next chord**; e depois **C** e **Cmaj7**. Ou aperte **Type** e escreva: `Dm7 G7 Cmaj7`.",
  "Choose a groove under **Band**, and a tempo slow enough to say each chord's name before it arrives. Press Play.":
    "Escolha um groove em **Band** e um andamento lento o bastante para dizer o nome de cada acorde antes de ele chegar. Aperte Play.",
  "Under **Show**, choose the scale on piano or guitar to see the notes that fit each chord.":
    "Em **Show**, escolha a escala no piano ou no violão para ver as notas que combinam com cada acorde.",
  "What should I practice first?": "O que devo praticar primeiro?",
  "**Landing notes.** Play only the third of each chord, on beat one: F on Dm7, B on G7, E on Cmaj7. Your line should tell a listener which chord it is, even without the band.":
    "**Notas-alvo.** Toque só a terça de cada acorde, no primeiro tempo: F em Dm7, B em G7, E em Cmaj7. Sua linha deve mostrar a quem ouve qual é o acorde, mesmo sem a banda.",
  "**One rhythm.** Keep one short rhythm and change only the notes as the chords move.":
    "**Um ritmo só.** Mantenha um ritmo curto e mude apenas as notas quando os acordes mudarem.",
  "**The hard spot.** Press **Loop bars**, then the first and last bar of the change that trips you up.":
    "**O trecho difícil.** Aperte **Loop bars** e depois o primeiro e o último compasso da troca de acordes que atrapalha você.",
  "How do I take it through all 12 keys?":
    "Como pratico isso em todos os 12 tons?",
  "In the tool's settings, under **Each time through**, set **Change key** to go up a 4th each time. [Open a ii–V–I that does this](/practice/chord-progression-play-along?settings=eyJwcm9ncmVzc2lvbiI6IkRtNyBHNyBDbWFqNyBDbWFqNyIsImRydW1zIjoic3dpbmciLCJrZXlzIjoiNSIsImJhc3MiOiJ3YWxraW5nIn0).":
    "Nas configurações da ferramenta, em **Each time through**, ajuste **Change key** para subir uma quarta a cada vez. [Abra um ii–V–I que faz isso](/practice/chord-progression-play-along?settings=eyJwcm9ncmVzc2lvbiI6IkRtNyBHNyBDbWFqNyBDbWFqNyIsImRydW1zIjoic3dpbmciLCJrZXlzIjoiNSIsImJhc3MiOiJ3YWxraW5nIn0).",
  "How to slow down and loop part of a song":
    "Como desacelerar e repetir um trecho de uma música",
  "Open a recording in your browser, loop the hard bars, slow them down without changing the pitch, and work back up to full speed.":
    "Abra uma gravação no navegador, repita os compassos difíceis, desacelere sem mudar o tom e volte aos poucos à velocidade original.",
  "Learning a part from a recording goes faster when you hear a few bars again and again, slowly. [Song Studio](/practice/song-chords-tempo-key-score) does that with an audio file you have, and finds the bars for you.":
    "Tirar uma parte de uma gravação é mais rápido quando você ouve alguns compassos várias vezes, devagar. O [Song Studio](/practice/song-chords-tempo-key-score) faz isso com um arquivo de áudio que você tem, e encontra os compassos para você.",
  "How do I loop the hard part?": "Como repito o trecho difícil?",
  "Press **Open a song** and choose a file. It listens for a few seconds and writes the chords bar by bar.":
    "Aperte **Open a song** e escolha um arquivo. O Song Studio escuta por alguns segundos e escreve os acordes compasso por compasso.",
  "Press **Chords**. On that page Play plays your recording. On the lead sheet and the full score, choose **The recording** to hear it instead of the written notes.":
    "Aperte **Chords**. Nessa página, Play toca a sua gravação. Na melodia cifrada e na partitura completa, escolha **The recording** para ouvi-la no lugar das notas escritas.",
  "Under **Loop**, choose 1, 2, 4 or 8 bars, or this section. Then press the bar where the loop should start.":
    "Em **Loop**, escolha 1, 2, 4 ou 8 compassos, ou a seção atual. Depois aperte o compasso em que a repetição deve começar.",
  "Under **Speed**, start at 50% or 60%. The pitch stays the same, so you can play along in tune.":
    "Em **Speed**, comece em 50% ou 60%. A altura das notas não muda, então você pode tocar junto na mesma afinação.",
  "How slow should I start?": "Em que velocidade devo começar?",
  "Slow enough to play the loop three times in a row without a mistake. Then go up one step: 60%, 70%, 75%, 80%, 90%, 100%. If a step falls apart, go back one and make the loop shorter.":
    "Devagar o bastante para tocar o trecho três vezes seguidas sem errar. Depois suba um passo: 60%, 70%, 75%, 80%, 90%, 100%. Se um passo desandar, volte um e encurte o trecho.",
  "What if the bars are in the wrong place?":
    "E se os compassos estiverem no lugar errado?",
  "A computer can't always tell 60 beats a minute from 120, or where a bar starts. Press **Fix timing** and choose half or double tempo, or move the bar line. The fix is kept for that song.":
    "Um computador nem sempre distingue 60 batidas por minuto de 120, nem sabe sempre onde um compasso começa. Aperte **Fix timing** e escolha a metade ou o dobro do andamento, ou mova a barra de compasso. A correção fica guardada para essa música.",
  "Can I change the key?": "Posso mudar o tom?",
  "Yes. **Key** moves the recording up or down by as many as 6 semitones, so you can play it where it suits your voice or instrument. The chords on the page are estimates: check them by ear.":
    "Sim. **Key** sobe ou desce a gravação em até 6 semitons, para você tocar onde for melhor para sua voz ou seu instrumento. Os acordes da página são estimativas: confira de ouvido.",
  "Save, export and share your tools":
    "Salve, exporte e compartilhe suas ferramentas",
  "Keep a practice tool as a file, publish it to the Community, or send someone a copy that runs in any browser.":
    "Guarde uma ferramenta de prática como arquivo, publique na Comunidade ou envie a alguém uma cópia que funciona em qualquer navegador.",
  "**Saved automatically.** Every tool is saved in this browser, or in your account when you're signed in, so it's on every device.":
    "**Salvo automaticamente.** Cada ferramenta é salva neste navegador, ou na sua conta quando você está conectado, então ela está em todos os seus aparelhos.",
  "**Export** a tool as one `.html` file to keep or send it. If you import a different version of a tool you already have, you choose: keep both, or replace yours.":
    "**Exporte** uma ferramenta como um único arquivo `.html` para guardá-la ou enviá-la. Se você importar uma versão diferente de uma ferramenta que já tem, você escolhe: manter as duas ou substituir a sua.",
  "**Publish** a tool to the [community](/community) under a name you choose. Anyone can use it, rate it out of 10, or add a copy to their own library to change. Your saved progress stays private. After you change the tool you can publish it again, or unpublish at any time.":
    "**Publique** uma ferramenta na [comunidade](/community) com o nome que você escolher. Qualquer pessoa pode usá-la, dar uma nota de 1 a 10 ou adicionar uma cópia à própria biblioteca para modificá-la. Seu progresso salvo continua privado. Depois de mudar a ferramenta, você pode publicá-la de novo, ou despublicar quando quiser.",
  "**Everything at once:** Settings → Your data exports every tool, lesson, routine and setting as one file you can import later. Importing brings back everything in it except the settings.":
    "**Tudo de uma vez:** Configurações → Seus dados exporta todas as ferramentas, aulas, rotinas e configurações num só arquivo que você pode importar depois. Ao importar, volta tudo o que está nele, menos as configurações.",
  "Turn a lesson into a routine": "Transforme uma aula numa rotina",
  "Paste a transcript or notes; get organized notes, a practice plan, tools and a routine.":
    "Cole uma transcrição ou anotações; receba notas organizadas, um plano de prática, ferramentas e uma rotina.",
  "**From lesson notes to a daily routine, in minutes.** Paste what your teacher told you, or describe one drill. Practice Lab builds the tools, times them into a routine and puts it on your practice calendar, then recaps how it went. Lessons and the calendar are in [Settings → Beta features](/settings#beta).":
    "**Das anotações de aula a uma rotina diária, em minutos.** Cole o que seu professor disse ou descreva um exercício. O Practice Lab cria as ferramentas, cronometra tudo numa rotina e a coloca no seu calendário de prática, depois resume como foi. As aulas e o calendário ficam em [Configurações → Recursos beta](/settings#beta).",
  "Open [Lessons → Add a lesson](/lessons/new). Paste a transcript (from Zoom, a voice recorder or a transcription app), open a `.txt`, `.vtt` or `.srt` file, or type your own notes.":
    "Abra [Aulas → Add a lesson](/lessons/new). Cole uma transcrição (do Zoom, de um gravador de voz ou de um app de transcrição), abra um arquivo `.txt`, `.vtt` ou `.srt`, ou digite suas próprias anotações.",
  '**Clean up with AI** fixes speech-to-text mistakes ("be flat" → B♭), drops small talk, and writes notes plus a practice plan of a few items with minutes and how to practice them.':
    '**Clean up with AI** corrige erros de reconhecimento de voz ("be flat" → B♭), tira a conversa fiada e escreve notas e um plano de prática com poucos itens, com minutos e como praticar cada um.',
  "Each plan item links to a template that fits, or offers **Build a tool** with the lesson's context already filled in.":
    "Cada item do plano leva a um modelo adequado, ou oferece **Criar uma ferramenta** com o contexto da aula já preenchido.",
  "Press **Make a practice routine** to turn the plan into a routine, then plan it on the calendar.":
    "Aperte **Make a practice routine** para transformar o plano numa rotina e depois planeje-a no calendário.",
  "The original transcript stays with the lesson, so you can redo the notes later. **Redo with AI** keeps plan items you checked off or built tools for, and replaces the notes and the rest of the plan.":
    "A transcrição original fica com a aula, então você pode refazer as notas depois. **Redo with AI** mantém os itens do plano que você marcou como feitos ou para os quais criou ferramentas, e substitui as notas e o resto do plano.",
  "Where your data goes": "Para onde vão seus dados",
  "What stays on your device, what syncs to your account, what goes to an AI provider, and how to remove it.":
    "O que fica no seu aparelho, o que sincroniza com sua conta, o que vai para um provedor de IA e como apagar.",
  "On this device": "Neste aparelho",
  "Without an account, your tools, versions, saved progress, lessons, routines and settings are stored in this browser (IndexedDB and local storage). Your OpenRouter key is always stored here only, encrypted, and is never sent to Practice Lab. Microphone timing (measured from the bar above tools that listen) is kept per device.":
    "Sem conta, suas ferramentas, versões, progresso salvo, aulas, rotinas e configurações ficam guardados neste navegador (IndexedDB e armazenamento local). Sua chave da OpenRouter fica sempre só aqui, criptografada, e nunca é enviada ao Practice Lab. O atraso do microfone (medido pela barra acima das ferramentas que escutam) é guardado por aparelho.",
  "In your account": "Na sua conta",
  "Sign in with Google and press Move to my account on the home page, and that data goes into your account (Google Firestore), so it follows you to other devices. Other musicians can't read it unless you share it. The person who runs Practice Lab can, to run the service. Your account record holds your name and when you were last active, for the admin dashboard; no email.":
    "Entre com o Google e toque em “Mover para minha conta” na página inicial, e esses dados vão para sua conta (Google Firestore), para que acompanhem você em outros aparelhos. Outros músicos não podem lê-los, a menos que você os compartilhe. A pessoa que administra o Practice Lab pode, para manter o serviço. O registro da sua conta guarda seu nome e quando você esteve ativo pela última vez, para o painel de administração; sem e-mail.",
  "In your Google Drive, if you connect it":
    "No seu Google Drive, se você conectar",
  "[My files](/files) can keep a copy, in your own Google Drive, of what you save. The files go directly between your device and Google: we don't receive or store them, and Practice Lab can see only the files it puts there.":
    "[Meus arquivos](/files) pode manter, no seu próprio Google Drive, uma cópia do que você salva. Os arquivos passam diretamente entre o seu dispositivo e o Google: nós não os recebemos nem armazenamos, e o Practice Lab só pode ver os arquivos que ele mesmo coloca lá.",
  "So you don't have to connect again each time, our server keeps an encrypted key for the connection. With it we keep your account ID, scrambled codes that stand for the connection and your Google account, when you connected, and when and how often it was last used, but not your Google email address or your files' names. A note of each time you press Connect is deleted within two days.":
    "Para você não precisar conectar de novo toda vez, nosso servidor guarda uma chave criptografada da conexão. Junto com ela, guardamos o ID da sua conta, códigos embaralhados que representam a conexão e a sua conta do Google, quando você conectou, e quando e com que frequência ela foi usada ultimamente, mas não o seu e-mail do Google nem os nomes dos seus arquivos. O registro de cada vez que você aperta Conectar é apagado em até dois dias.",
  "If you haven't picked a folder on your computer, your browser keeps a copy of the files too; signing out removes the ones that are safely in your Drive. You can disconnect at any time in My files: we delete the key and ask Google to cancel it, and your files stay where they are. Deleting your account also deletes the key and leaves the files in your Drive. A key nobody has used for six months is deleted too.":
    "Se você não escolheu uma pasta no computador, o seu navegador também guarda uma cópia dos arquivos; ao sair da conta, são removidos os que já estão salvos com segurança no seu Drive. Você pode desconectar quando quiser em Meus arquivos: apagamos a chave e pedimos ao Google para cancelá-la, e seus arquivos ficam onde estão. Excluir a sua conta também apaga a chave e deixa os arquivos no seu Drive. Uma chave que ninguém usa há seis meses também é apagada.",
  "Sent to an AI provider": "Enviado a um provedor de IA",
  "When you build or change a tool, clean up a lesson, or use the planner, what you typed (and the tool or lesson involved) goes to OpenRouter and the model you chose. With your own key it goes straight from your browser; with free hosted AI it goes through Practice Lab's server, which keeps the cost, whether it worked, and the new tool's title, not what you typed.":
    "Quando você cria ou muda uma ferramenta, organiza uma aula ou usa o planejador, o que você digitou (e a ferramenta ou aula em questão) vai para a OpenRouter e para o modelo que você escolheu. Com sua própria chave, vai direto do seu navegador; com a IA gratuita hospedada, passa pelo servidor do Practice Lab, que guarda o custo, se funcionou e o título da nova ferramenta, não o que você digitou.",
  "Sent from Song Studio": "O que é enviado do Song Studio",
  "A song you open in [Song Studio](/practice/song-chords-tempo-key-score) is played and analysed on your device. If you ask it to separate the instruments, or to write each instrument apart, that recording is sent to our processing service (Modal) for that one job. The service keeps no copy: the recording is deleted when the job is done.":
    "Uma música que você abre no [Song Studio](/practice/song-chords-tempo-key-score) é tocada e analisada no seu dispositivo. Se você pedir para separar os instrumentos ou escrever cada um à parte, essa gravação é enviada ao nosso serviço de processamento (Modal) só para essa tarefa. O serviço não guarda cópia: a gravação é apagada quando a tarefa termina.",
  Public: "Público",
  "Only what you publish to the community, and ratings and reviews you write, are public.":
    "Só é público o que você publica na comunidade e as avaliações e comentários que você escreve.",
  "Inside tools": "Dentro das ferramentas",
  "Tools run in a locked-down sandbox on a separate site. They can't reach the network, your account, your key or your other tools. A tool that listens gets pitch, timing and level from the app, never raw audio; MIDI notes stay on this device.":
    "As ferramentas rodam num ambiente isolado e fechado, em outro site. Elas não acessam a rede, sua conta, sua chave nem suas outras ferramentas. Uma ferramenta que escuta recebe do app a altura, o tempo e o volume, nunca o áudio bruto; as notas MIDI ficam neste aparelho.",
  "Removing it": "Como apagar",
  "[Settings → Your data](/settings) exports everything, deletes tools, lessons or routines in bulk, clears what this browser kept from before you signed in, and deletes your account with everything in it; tools you published to the Community stay up, without your name. The [privacy policy](/privacy) has the details.":
    "[Configurações → Seus dados](/settings) exporta tudo, apaga ferramentas, aulas ou rotinas em massa, limpa o que este navegador guardou de antes de você entrar e exclui sua conta com tudo o que há nela; as ferramentas que você publicou na comunidade continuam no ar, sem o seu nome. A [política de privacidade](/privacy) traz os detalhes.",
  "Developer guide": "Guia para desenvolvedores",
  "How the app, the sandbox, the SDK, storage, Firebase and OpenRouter fit together.":
    "Como o app, o sandbox, o SDK, o armazenamento, o Firebase e a OpenRouter se encaixam.",

  // history/BuildHistory.tsx
  "Your tool {title} is ready.": "Sua ferramenta {title} está pronta.",
  "Your tool is ready.": "Sua ferramenta está pronta.",
  Open: "Abrir",
  "A build failed: {error}": "Uma criação falhou: {error}",
  "A build failed.": "Uma criação falhou.",

  // legal/LegalPages.tsx
  "This page is in English. The English text is legally binding.":
    "Esta página está em inglês. O texto em inglês é o que vale.",

  // lessons/LessonPage.tsx
  "Couldn't save the lesson.": "Não foi possível salvar a aula.",
  "Back to your lessons": "Voltar às suas aulas",
  "This lesson may have been deleted.": "Esta aula pode ter sido excluída.",
  "Couldn't delete the lesson.": "Não foi possível excluir a aula.",

  // library/BuildOnWebsite.tsx
  "**Want a tool made just for you?** Describe a drill on practicelabmusic.com and Practice Lab builds it. Sign in with the same account and it shows up here under Your tools.":
    "**Quer uma ferramenta feita só para você?** Descreva um exercício em practicelabmusic.com e o Practice Lab cria. Entre com a mesma conta e ela aparece aqui em Suas ferramentas.",
  "Build your own on the website": "Crie a sua no site",

  // library/HomeIntro.tsx
  "What is {site}?": "O que é o {site}?",
  "{site} is a free, browser-based practice lab for musicians: metronomes, ear trainers, tuners, rhythm and reading drills you can open with no account, plus routines that give each drill a few minutes and a calendar to plan your week.":
    "O {site} é um laboratório de prática grátis para músicos, no navegador: metrônomos, treinos de percepção, afinadores e exercícios de ritmo e leitura que você abre sem conta, além de rotinas que dão alguns minutos a cada exercício e um calendário para planejar sua semana.",
  "When no ready-made tool fits, describe the drill and AI builds one for you.":
    "Quando nenhuma ferramenta pronta servir, descreva o exercício e a IA cria uma para você.",
  "More about Practice Lab": "Mais sobre o Practice Lab",
  "All {count} free tools": "Todas as {count} ferramentas grátis",

  // library/LibraryPage.tsx
  "{site}: start practicing": "{site}: comece a praticar",
  "Build your own music tool": "Crie sua própria ferramenta musical",
  "e.g. Practice switching between G, C and D chords with a countdown":
    "ex.: Praticar a troca entre os acordes G, C e D com contagem regressiva",
  "Speak your idea": "Diga a sua ideia em voz alta",
  "Build tool": "Criar ferramenta",
  "Paste lesson notes": "Colar anotações da aula",
  "{title} already does this.": "{title} já faz isso.",
  "Open it": "Abrir",
  "free, no sign-in": "grátis, sem login",
  "Build my own anyway": "Criar a minha mesmo assim",
  "Already in the community:": "Já na comunidade:",
  "Try one, or build your own.": "Experimente uma, ou crie a sua.",

  // library/PracticePage.tsx
  "That practice page doesn't exist.": "Essa página de prática não existe.",
  "See all tools": "Ver todas as ferramentas",
  "Couldn't add it to your tools.":
    "Não foi possível adicionar às suas ferramentas.",
  "Customize on the website": "Personalizar no site",
  "What it trains": "O que treina",
  "Related practice": "Prática relacionada",
  "The tool didn't load.": "A ferramenta não carregou.",

  // library/RecentlyDeleted.tsx
  'Couldn\'t restore "{title}".': "Não foi possível restaurar “{title}”.",
  'Delete "{title}" for good?': 'Apagar "{title}" para sempre?',
  "It and what it saved are deleted now, not in {count} days. This can't be undone.":
    "Ela e o que ela salvou são apagados agora, não daqui a {count} dias. Não é possível desfazer.",
  "Delete for good": "Apagar para sempre",
  "Recently deleted didn't load.":
    "A lista de apagadas recentemente não carregou.",
  "Recently deleted": "Apagadas recentemente",
  "Tools you delete wait here for {count} days, then they're gone for good. Restoring a tool doesn't publish it to the community again, even if it was published before.":
    "As ferramentas que você apaga ficam aqui por {count} dias e depois somem para sempre. Restaurar uma ferramenta não a publica de novo na comunidade, mesmo que ela estivesse publicada.",
  "Restored {tool}. It's back in your tools. If it was published, publish it again from its page to share it.":
    "{tool} foi restaurada. Ela voltou para suas ferramentas. Se estava publicada, publique de novo na página dela para compartilhar.",
  "Deleted {when}": "Apagada {when}",
  "Last day": "Último dia",
  "{count} days left": {
    one: "Resta {count} dia",
    other: "Restam {count} dias",
  },
  Restore: "Restaurar",
  "Delete now": "Apagar agora",

  // library/RelatedPractice.tsx
  "Free tools for the same practice": "Ferramentas grátis para a mesma prática",

  // library/TemplatesPage.tsx
  "Ready-made practice tools. Open one and press Start.":
    "Ferramentas de prática prontas. Abra uma e toque em Iniciar.",
  "Search templates": "Pesquisar modelos",
  "Search: metronome, ear training, theory…":
    "Pesquisar: metrônomo, percepção, teoria…",
  Categories: "Categorias",
  "Recently opened": "Abertas recentemente",
  "No templates match “{query}”.": "Nenhum modelo corresponde a “{query}”.",
  New: "Novo",
  "Practiced {when}": "Praticada {when}",
  "Opened {when}": "Aberta {when}",

  // library/ToolCard.tsx
  "Template copy": "Cópia de modelo",
  "From Community": "Da comunidade",
  TIME: "TEMP",
  PLAY: "TOCA",
  RHY: "RIT",
  EAR: "OUV",
  TECH: "TÉC",
  READ: "LER",
  THRY: "TEOR",
  "Pictures aren't available right now.":
    "As imagens não estão disponíveis no momento.",
  "No more pictures for now. Try again later.":
    "Não há mais imagens por enquanto. Tente de novo mais tarde.",
  "Can't draw a picture for this tool.":
    "Não é possível desenhar uma imagem para esta ferramenta.",
  "Couldn't draw a picture. Try again.":
    "Não foi possível desenhar a imagem. Tente de novo.",
  "Drawing a picture…": "Desenhando uma imagem…",
  "Couldn't remove the picture. Try again.":
    "Não foi possível remover a imagem. Tente de novo.",
  "The export didn't finish.": "A exportação não terminou.",
  "Made {date} · changed {when}": "Criada em {date} · alterada {when}",
  "Made {date}": "Criada em {date}",
  "Not practiced on this device yet": "Ainda não praticada neste dispositivo",
  "More actions for {title}": "Mais ações para {title}",
  "Publish to the community…": "Publicar na comunidade…",
  "Open in the community": "Abrir na comunidade",
  "Draw a different picture": "Desenhar outra imagem",
  "Draw a picture": "Desenhar uma imagem",
  "Remove the picture": "Remover a imagem",
  "Export tool file": "Exportar arquivo da ferramenta",
  "Delete…": "Apagar…",
  "Open it in the community": "Abra na comunidade",

  // library/YouTubeLibraryPage.tsx
  "YouTube library | Practice Lab": "Biblioteca do YouTube | Practice Lab",
  "Save YouTube videos and organize them for your lessons.":
    "Salve vídeos do YouTube e organize-os para suas aulas.",
  "Couldn't load your video library.":
    "Não foi possível carregar sua biblioteca de vídeos.",
  "This video is already in your library.":
    "Este vídeo já está na sua biblioteca.",
  "Remove saved video?": "Remover o vídeo salvo?",
  "Remove {title} from your library. Playlists, lessons and routines keep their copies of the link.":
    "Remove {title} da sua biblioteca. Playlists, aulas e rotinas mantêm suas cópias do link.",
  "Remove video": "Remover vídeo",
  "Couldn't remove the video. Try again.":
    "Não foi possível remover o vídeo. Tente de novo.",
  "Loading your videos…": "Carregando seus vídeos…",
  "Save a video to get started": "Salve um vídeo para começar",
  "Save a video": "Salvar um vídeo",
  "Saved videos": "Vídeos salvos",
  "Filter by category": "Filtrar por categoria",
  "Find a saved video": "Buscar um vídeo salvo",
  "No saved videos match.": "Nenhum vídeo salvo corresponde.",
  Uncategorized: "Sem categoria",
  Edit: "Editar",
  "Add to lesson or routine": "Adicionar a uma aula ou rotina",
  "Couldn't load your lessons.": "Não foi possível carregar suas aulas.",
  "Couldn't load your routines.": "Não foi possível carregar suas rotinas.",
  "This lesson is no longer available.": "Esta aula não está mais disponível.",
  "Couldn't attach the video.": "Não foi possível adicionar o vídeo.",
  Destination: "Destino",
  Lesson: "Aula",
  "Practice routine": "Rotina de prática",
  "Choose a lesson": "Escolha uma aula",
  "Choose a practice routine": "Escolha uma rotina de prática",
  "Choose…": "Escolha…",
  "No saved lessons": "Nenhuma aula salva",
  "No saved routines": "Nenhuma rotina salva",
  "Add video": "Adicionar vídeo",
  "Video added to the lesson.": "Vídeo adicionado à aula.",
  "Video added to the routine.": "Vídeo adicionado à rotina.",
  "Paste a valid YouTube video link.":
    "Cole um link válido de vídeo do YouTube.",
  "Enter a title for the video.": "Digite um título para o vídeo.",
  "Couldn't save the video.": "Não foi possível salvar o vídeo.",
  "YouTube link": "Link do YouTube",
  Title: "Título",
  "Category (optional)": "Categoria (opcional)",
  "Saving…": "Salvando…",
  "Save changes": "Salvar alterações",
  "Save video": "Salvar vídeo",

  // library/YourToolsPage.tsx
  "Your tools | Practice Lab": "Suas ferramentas | Practice Lab",
  "Every practice tool in your account.":
    "Todas as ferramentas de prática da sua conta.",
  "Every practice tool you've built, customized or imported.":
    "Todas as ferramentas de prática que você criou, personalizou ou importou.",
  "{shown} of {total}": "{shown} de {total}",
  "{count} tools": { one: "{count} ferramenta", other: "{count} ferramentas" },
  "Search your tools": "Pesquisar suas ferramentas",
  "Open a tool file (.html) someone shared, or one you exported":
    "Abra um arquivo de ferramenta (.html) que alguém compartilhou, ou um que você exportou",
  "Import tool file": "Importar arquivo de ferramenta",
  "Start from code you wrote or pasted":
    "Comece com código que você escreveu ou colou",
  "Paste code": "Colar código",
  "One zip of every tool. Each file opens on its own in a browser.":
    "Um zip com todas as ferramentas. Cada arquivo abre sozinho em um navegador.",
  "One zip of every tool. Each file opens on its own, and you can import it again.":
    "Um zip com todas as ferramentas. Cada arquivo abre sozinho, e você pode importá-lo de novo.",
  "Export all": "Exportar tudo",
  "Your tools didn't load.": "Suas ferramentas não carregaram.",
  "No tools yet": "Nenhuma ferramenta ainda",
  "Open a template": "Abrir um modelo",
  "Tools you save are kept here.": "As ferramentas que você salvar ficam aqui.",
  "No matches": "Nenhum resultado",
  "None of your tools match “{query}”. {action}":
    "Nenhuma das suas ferramentas corresponde a “{query}”. {action}",
  "Clear the search": "Limpar a pesquisa",

  // library/files.ts
  "The tool player didn't load. Try the export again.":
    "O player da ferramenta não carregou. Tente exportar de novo.",
  "There are no tools to export.": "Não há ferramentas para exportar.",
  "You already have {title}": "Você já tem {title}",
  "This file is a version of one of your tools. Keep both adds it as a new tool; Replace puts it in place of yours.":
    "Este arquivo é uma versão de uma das suas ferramentas. Manter as duas a adiciona como uma ferramenta nova; Substituir a coloca no lugar da sua.",
  "Keep both": "Manter as duas",
  Replace: "Substituir",
  "That file is too large to be a tool file.":
    "Esse arquivo é grande demais para ser um arquivo de ferramenta.",
  "Imported {name}": "Importado: {name}",
  "Imported from {name}": "Importado de {name}",
  "Replaced {title} with the file.": "{title} foi substituída pelo arquivo.",
  "just now": "agora mesmo",
  "{count} min ago": "há {count} min",
  "{count} h ago": "há {count} h",
  "{count} days ago": { one: "há {count} dia", other: "há {count} dias" },

  // library/home/AppHome.tsx
  "Go to the rest of your tools": "Ver o resto das suas ferramentas",
  "Recently deleted ({count}): restore a tool":
    "Apagadas recentemente ({count}): restaure uma ferramenta",

  // library/home/HomeSections.tsx
  Continue: "Continuar",
  "All tools": "Todas as ferramentas",
  "Couldn't save the routine. Try again.":
    "Não foi possível salvar a rotina. Tente de novo.",
  "Your routines": "Suas rotinas",
  "New routine": "Nova rotina",
  "Your routines didn't load.": "Suas rotinas não carregaram.",
  "A routine plays a few tools in a row, with minutes for each.":
    "Uma rotina abre algumas ferramentas em sequência, com minutos para cada uma.",
  "Try the 10-minute warm-up": "Experimente o aquecimento de 10 minutos",
  "{minutes} min": "{minutes} min",
  "{count} steps": { one: "{count} etapa", other: "{count} etapas" },
  "Start {routine}": "Começar {routine}",
  Start: "Começar",
  "New routine: pick its tools": "Nova rotina: escolha as ferramentas",
  "Create routine": "Criar rotina",

  // library/home/YourSetups.tsx
  "Your setups didn't load.": "Suas configurações não carregaram.",
  'Removed "{name}".': '"{name}" removido.',
  "Couldn't remove the setup. Try again.":
    "Não foi possível remover a configuração. Tente de novo.",
  "Your setups": "Suas configurações",
  "{count} setups": {
    one: "{count} configuração",
    other: "{count} configurações",
  },
  "{tool} · saved {when}": "{tool} · salva {when}",
  'Remove "{name}"': 'Remover "{name}"',

  // library/home/daily-five.ts
  "Any tempo and time signature, with accents.":
    "Qualquer andamento e fórmula de compasso, com acentos.",
  "Tune any instrument, or play long tones on a drone.":
    "Afine qualquer instrumento ou toque notas longas sobre um bordão.",
  "Choose the chords; a band plays them with you.":
    "Escolha os acordes e uma banda toca com você.",
  "Name intervals, chords, scales and progressions.":
    "Identifique intervalos, acordes, escalas e progressões.",
  "Record a loop and play over it.": "Grave um loop e toque por cima.",

  // library/template-update.ts
  "{title} (old copy)": "{title} (cópia antiga)",
  "Kept before updating to the latest {title}":
    "Guardada antes de atualizar para a mais recente {title}",
  "Updated to the latest {title}": "Atualizada para a mais recente {title}",

  // live/EchoNotice.tsx
  "Turn music mode off": "Desativar o modo música",
  "{name} hears an echo of themselves.": "{name} ouve o eco do próprio som.",
  "The other person hears an echo of themselves.":
    "A outra pessoa ouve o eco do próprio som.",
  "Your microphone is picking up your speakers. Headphones fix it. Turning music mode off helps most with talking, but can cut off long notes.":
    "Seu microfone está captando seus alto-falantes. Fones de ouvido resolvem. Desativar o modo música ajuda mais na conversa, mas pode cortar notas longas.",

  // live/LiveRoomPage.tsx
  "Lost the connection to the lesson.": "A conexão com a aula foi perdida.",
  "What was said after you saved the lesson isn't in it, because you changed its transcript. Copy it from here.":
    "O que foi dito depois de você salvar a aula não está nela, porque você mudou a transcrição. Copie daqui.",
  "Couldn't end the lesson.": "Não foi possível encerrar a aula.",
  "Back to live lessons": "Voltar às aulas ao vivo",
  "This live lesson doesn't exist. Check the link.":
    "Esta aula ao vivo não existe. Verifique o link.",

  // live/PreCallCheck.tsx
  "The test sound came out of your speakers and into your microphone, so the other person would hear themselves back. Put headphones on and play it again, or turn music mode off.":
    "O som de teste saiu dos seus alto-falantes e entrou no seu microfone, então a outra pessoa ouviria a si mesma. Coloque fones de ouvido e toque de novo, ou desative o modo música.",
  "Your microphone didn't pick up the test sound, so the other person won't hear themselves back. If you didn't hear it either, turn your volume up.":
    "Seu microfone não captou o som de teste, então a outra pessoa não vai ouvir a si mesma. Se você também não ouviu, aumente o volume.",
  "Couldn't tell whether your microphone heard it. Play it again while nothing else is sounding.":
    "Não deu para saber se seu microfone captou o som. Toque de novo quando não houver nenhum outro som.",

  // practice/PlayRoutinePage.tsx
  "This device's storage is full, so this practice can't be picked up again after a reload. Save it when you finish.":
    "O armazenamento deste dispositivo está cheio, então esta prática não poderá ser retomada depois de recarregar a página. Salve quando terminar.",
  "Back to the calendar": "Voltar ao calendário",
  "This routine may have been deleted.": "Esta rotina pode ter sido excluída.",
  "Couldn't save this practice.": "Não foi possível salvar esta prática.",
  "Picked up where you left off.": "Continuando de onde você parou.",
  "Start over": "Recomeçar",
  "Discard this session?": "Descartar esta sessão?",
  "What you just practiced won't be saved, and it won't count toward your history or your streak.":
    "O que você acabou de praticar não será salvo e não contará no seu histórico nem na sua sequência.",
  Discard: "Descartar",
  "Finish without sending": "Terminar sem enviar",
  "Couldn't load this drill's tool.":
    "Não foi possível carregar a ferramenta deste exercício.",

  // practice/RoutinePage.tsx
  'Removed "{title}" from the routine.': '"{title}" foi removido da rotina.',
  "A routine holds {count} steps. Take one out before bringing this one back.":
    "Uma rotina comporta {count} etapas. Remova uma antes de trazer esta de volta.",
  "Couldn't delete the routine.": "Não foi possível excluir a rotina.",
  "Add steps": "Adicionar etapas",
  "Add to the routine": "Adicionar à rotina",

  // practice/RoutinesSection.tsx
  "Couldn't save the routine.": "Não foi possível salvar a rotina.",

  // practice/SharePanel.tsx
  "Couldn't share the routine.": "Não foi possível compartilhar a rotina.",
  "Couldn't stop sharing.": "Não foi possível parar de compartilhar.",
  "Just “{title}” (has its own link)": "Só “{title}” (tem um link próprio)",

  // practice/SharedRoutinePage.tsx
  "Couldn't load the recaps.": "Não foi possível carregar os resumos.",
  "This link doesn't lead to a shared routine. Ask whoever sent it for a new one.":
    "Este link não leva a uma rotina compartilhada. Peça um novo a quem o enviou.",
  "Left out, because its tool isn't published any more: {titles}":
    "Deixado de fora porque a ferramenta não está mais publicada: {titles}",
  "Couldn't add it.": "Não foi possível adicionar.",

  // practice/StepPicker.tsx
  "Everyday tools": "Ferramentas do dia a dia",
  "More built-in tools": "Mais ferramentas incluídas",
  "Tick the tools to practice, in the order you want them.":
    "Marque as ferramentas para praticar, na ordem que quiser.",
  "Find a tool": "Encontrar uma ferramenta",
  "Find a tool…": "Encontrar uma ferramenta…",
  "No tool called “{query}”.": "Nenhuma ferramenta chamada “{query}”.",
  "{count} tools ticked": {
    one: "{count} ferramenta marcada",
    other: "{count} ferramentas marcadas",
  },
  "Nothing ticked yet": "Nada marcado ainda",

  // practice/deliver-recap.ts
  "Your practice is saved, but the recap didn't reach {teacher}.":
    "Sua prática foi salva, mas o resumo não chegou a {teacher}.",
  "Your recap hasn't reached {teacher} yet. It will be sent when this device is back online.":
    "Seu resumo ainda não chegou a {teacher}. Ele será enviado quando este dispositivo voltar a ter conexão.",

  // profiles/PostPages.tsx
  "Discover musicians": "Descobrir músicos",
  "This post may have been deleted, or it isn't public.":
    "Esta publicação pode ter sido excluída ou não é pública.",
  "Couldn't delete the comment.": "Não foi possível excluir o comentário.",
  "Couldn't delete the post.": "Não foi possível excluir a publicação.",
  "[Make a public profile](/profile) to comment: its name goes on your comments.":
    "[Crie um perfil público](/profile) para comentar: o nome dele aparece nos seus comentários.",
  "Couldn't send the comment.": "Não foi possível enviar o comentário.",
  "Deleted user": "Usuário excluído",
  "Couldn't save the post.": "Não foi possível salvar a publicação.",

  // profiles/ProfilePages.tsx
  "No one has the name @{username}.": "Ninguém tem o nome @{username}.",
  "Couldn't save your profile.": "Não foi possível salvar seu perfil.",
  "The musicians didn't load.": "Os músicos não carregaram.",

  // sandbox/LooperPanel.tsx
  "Looper checking the input": "Looper verificando a entrada",
  Stop: "Parar",
  "Looper records in a moment": "O looper grava em instantes",
  "Looper recording": "Looper gravando",
  "Looper overdubbing layer {layer}": "Looper sobrepondo a camada {layer}",
  empty: "vazio",
  waiting: "aguardando",
  recording: "gravando",
  overdubbing: "sobrepondo",
  playing: "tocando",
  stopped: "parado",
  Loop: "Loop",
  "{count} layers": { one: "{count} camada", other: "{count} camadas" },
  "half speed": "metade da velocidade",
  reversed: "invertido",
  "first layer in a moment": "primeira camada em instantes",
  "recording the first layer": "gravando a primeira camada",
  "Stop loop": "Parar loop",
  "Clear loop": "Apagar loop",
  "Got it": "Entendi",

  // sandbox/MarkerList.tsx
  Markers: "Marcadores",
  "Add marker": "Adicionar marcador",
  "Mark the intro, verse or solo to jump and loop between them.":
    "Marque a introdução, a estrofe ou o solo para pular entre eles e repeti-los em loop.",
  "New name for {name}": "Novo nome para {name}",
  "Jump to {name} at {time}": "Pular para {name} em {time}",
  "Loop {name} to {next}": "Repetir de {name} até {next}",
  "Loop {name} to the end": "Repetir de {name} até o fim",
  "Loop to {next}": "Repetir até {next}",
  "Loop to the end": "Repetir até o fim",
  "Rename {name}": "Renomear {name}",
  "Remove {name}": "Remover {name}",

  // sandbox/MediaPanel.tsx
  "Full mix": "Mix completo",
  "band\u0004Bass": "Graves",
  Middle: "Médios",
  "band\u0004Treble": "Agudos",
  Vocals: "Voz",
  Drums: "Bateria",
  "instrument\u0004Bass": "Baixo",
  "Other instruments": "Outros instrumentos",
  "Nothing was recorded. Check the microphone and try again.":
    "Nada foi gravado. Verifique o microfone e tente de novo.",
  "This tool plays audio files. Try an MP3, M4A, WAV or OGG.":
    "Esta ferramenta toca arquivos de áudio. Tente um MP3, M4A, WAV ou OGG.",
  "Videos can't be separated yet: open the song as audio.":
    "Ainda não é possível separar vídeos: abra a música como áudio.",
  "Songs up to six and a half minutes can be separated.":
    "É possível separar músicas de até seis minutos e meio.",
  "The song couldn't be separated.": "Não foi possível separar a música.",
  "This browser couldn't mix the separated parts.":
    "Este navegador não conseguiu mixar as partes separadas.",
  "Press Play to hear the change.": "Toque em Play para ouvir a mudança.",
  "This browser can't transpose or filter this file.":
    "Este navegador não consegue transpor nem filtrar este arquivo.",
  "Press Play to start; the browser needs a click first.":
    "Toque em Play para começar; o navegador precisa de um clique antes.",
  "This part couldn't be saved. Try again.":
    "Não foi possível salvar esta parte. Tente de novo.",
  "The tool didn't give a video link.":
    "A ferramenta não forneceu um link de vídeo.",
  "Audio player for this tool": "Player de áudio desta ferramenta",
  "Media player for this tool": "Player de mídia desta ferramenta",
  "Open a recording to practice with": "Abra uma gravação para praticar",
  "Open a song or video to practice with":
    "Abra uma música ou um vídeo para praticar",
  "The file stays on this device and plays here, unless you ask to separate its instruments or to write each one apart: then it is sent to Practice Lab's service for that. The tool only sees where it's playing.":
    "O arquivo fica neste dispositivo e toca aqui, a menos que você peça para separar os instrumentos ou escrever cada um à parte: aí ele é enviado ao serviço do Practice Lab que faz isso. A ferramenta só vê em que ponto ele está.",
  "The file stays on this device and plays here; the tool only sees where it's playing.":
    "O arquivo fica neste dispositivo e toca aqui; a ferramenta só vê em que ponto ele está.",
  Recording: "Gravação",
  "This browser can't record a video's sound: that works in Chrome or Edge on a computer. Play the video on another device or speaker and record it with the microphone instead.":
    "Este navegador não consegue gravar o som de um vídeo: isso funciona no Chrome ou no Edge em um computador. Toque o vídeo em outro dispositivo ou alto-falante e grave com o microfone.",
  "Record with the microphone": "Gravar com o microfone",
  "Open another file": "Abrir outro arquivo",
  "Open an audio file": "Abrir um arquivo de áudio",
  "Open a video": "Abrir um vídeo",
  "Open audio or video": "Abrir áudio ou vídeo",
  "Saved recordings": "Gravações salvas",
  "Record again": "Gravar de novo",
  "Record yourself": "Grave você mesmo",
  "or drop a file here. MP3, M4A, WAV, OGG, FLAC.":
    "ou solte um arquivo aqui. MP3, M4A, WAV, OGG, FLAC.",
  "or drop a file here. MP3, M4A, WAV, OGG, FLAC, MP4, MOV or WebM.":
    "ou solte um arquivo aqui. MP3, M4A, WAV, OGG, FLAC, MP4, MOV ou WebM.",
  "player\u0004Pause": "Pausar",
  "player\u0004Play": "Reproduzir",
  "{count} passes": { one: "{count} passada", other: "{count} passadas" },
  "This browser can't play that file. Try an MP3, M4A, WAV or OGG.":
    "Este navegador não consegue tocar esse arquivo. Tente um MP3, M4A, WAV ou OGG.",
  "This browser can't play that file. Try an MP3, M4A, WAV, MP4 or WebM.":
    "Este navegador não consegue tocar esse arquivo. Tente um MP3, M4A, WAV, MP4 ou WebM.",
  Position: "Posição",
  "{time} of {total}": "{time} de {total}",
  Speed: "Velocidade",
  Transpose: "Transpor",
  "Original key": "Tonalidade original",
  "{sign}{count} semitones": {
    one: "{sign}{count} semitom",
    other: "{sign}{count} semitons",
  },
  Hear: "Ouvir",
  Mirror: "Espelhar",
  "Mark A": "Marcar A",
  "Mark B": "Marcar B",
  Gap: "Pausa",
  "{seconds} s": "{seconds} s",
  "Whole file": "Arquivo inteiro",
  "Speed trainer: {from}% → {to}%, +{step}% a pass":
    "Treino de velocidade: {from}% → {to}%, +{step}% por passada",
  "Stop training": "Parar treino",
  Instruments: "Instrumentos",
  "All at full": "Tudo no máximo",
  "Separating the song. This takes about a minute, up to two for a long song; keep this page open.":
    "Separando a música. Leva cerca de um minuto, até dois para uma música longa; mantenha esta página aberta.",
  "Separate this song into vocals, drums, bass and the other instruments, to hear or silence each one. For this the song is sent to Practice Lab's separation service, which deletes it as soon as the parts come back. The parts are kept on this device.":
    "Separe esta música em voz, bateria, baixo e os outros instrumentos para ouvir ou silenciar cada um. Para isso, a música é enviada ao serviço de separação do Practice Lab, que a apaga assim que as partes voltam. As partes ficam guardadas neste dispositivo.",
  "Separate the instruments": "Separar os instrumentos",
  "Marker {number}": "Marcador {number}",
  'Removed the marker "{name}".': 'O marcador "{name}" foi removido.',
  "To send the song, press {button} in the player's Instruments.":
    "Para enviar a música, toque em “{button}” em “Instrumentos” no player.",
  "{left} of {of} free separations left today.":
    "Restam {left} de {of} separações grátis hoje.",
  "{left} of {of} free separations left today without an account.":
    "Restam {left} de {of} separações grátis hoje sem conta.",

  // sandbox/MicBlocked.tsx
  "Open Settings": "Abrir Ajustes",

  // sandbox/RecordInputPicker.tsx
  "That input isn't connected. Choose another one (or the built-in microphone) and try again.":
    "Essa entrada não está conectada. Escolha outra (ou o microfone integrado) e tente de novo.",
  "Default microphone": "Microfone padrão",
  "input {number}": "entrada {number}",
  "Recording from {input}": "Gravando de {input}",
  "Takes are recorded from this input. For a guitar, choose your audio interface and the input it's plugged into.":
    "Os takes são gravados desta entrada. Para uma guitarra, escolha sua interface de áudio e a entrada em que ela está ligada.",
  "Input device": "Dispositivo de entrada",
  "Show inputs": "Mostrar entradas",
  "Input channel": "Canal de entrada",
  "All inputs, mixed": "Todas as entradas, mixadas",
  "Input {number}": "Entrada {number}",
  "Stop checking": "Parar de verificar",
  "Check input": "Verificar entrada",
  "Input level": "Nível de entrada",
  "This input has {count} channels, so input {input} isn't there: all inputs are mixed instead.":
    {
      one: "Esta entrada tem {count} canal, então a entrada {input} não existe: todas as entradas são mixadas.",
      other:
        "Esta entrada tem {count} canais, então a entrada {input} não existe: todas as entradas são mixadas.",
    },
  "Too loud: turn down the gain on the interface.":
    "Alto demais: abaixe o ganho na interface.",
  "Play a few notes: set the gain so the bar moves well but doesn't reach the end.":
    "Toque algumas notas: ajuste o ganho para a barra se mover bem sem chegar ao fim.",

  // sandbox/RecordingNow.tsx
  "{time} recorded, at most {limit}": "{time} gravados, no máximo {limit}",

  // sandbox/SoundCheck.tsx
  "All set": "Tudo pronto",
  "Hold one side to the microphone": "Encoste um lado no microfone",
  "Checking your sound": "Verificando seu som",
  "Put your headphones back on.": "Coloque os fones de novo.",
  "Your timing will be judged by what you really hear.":
    "Seu tempo será avaliado pelo que você realmente ouve.",
  "On headphones, hold one side right against this device's microphone until this goes away. On speakers, turn the volume up.":
    "Com fones, encoste um lado no microfone deste aparelho até esta mensagem sumir. Com caixas de som, aumente o volume.",
  "You'll hear a few chirps. Stay quiet for a few seconds: nothing to tap.":
    "Você vai ouvir alguns bipes curtos. Fique em silêncio por alguns segundos: não precisa tocar em nada.",
  Skip: "Pular",
  "Timing uses this device's own figures, which can be a little off.":
    "O tempo usa os dados do próprio aparelho, que podem ter um pequeno erro.",
  Details: "Detalhes",
  "Timing is set for these speakers or headphones.":
    "O tempo está ajustado para estas caixas de som ou fones.",
  "Timing hasn't been checked on these speakers or headphones.":
    "O tempo ainda não foi verificado com estas caixas de som ou fones.",
  "Check again": "Verificar de novo",
  "Check now": "Verificar agora",
  "Bluetooth headphones play late, often by a quarter of a second. Check them once so your taps are judged fairly.":
    "Fones Bluetooth tocam com atraso, muitas vezes de um quarto de segundo. Verifique-os uma vez para que seus toques sejam avaliados direito.",
  "New speakers or headphones? Check them once so your taps are judged fairly.":
    "Caixas de som ou fones novos? Verifique-os uma vez para que seus toques sejam avaliados direito.",

  // sandbox/TakesPanel.tsx
  "That didn't work.": "Não funcionou.",
  "Your takes": "Seus takes",
  "({count}, kept on this device)": "({count}, guardados neste dispositivo)",
  "Name for {name}": "Nome para {name}",
  "{bpm} BPM": "{bpm} BPM",
  "Play {name}": "Tocar {name}",
  "Save {name}": "Salvar {name}",
  "Delete {name}": "Excluir {name}",
  "Recording starts in a moment": "A gravação começa em instantes",
  "Listening (not kept)": "Ouvindo (não é guardado)",
  "Recording a take": "Gravando um take",

  // sandbox/ToolFrame.tsx
  "This tool stopped responding": "Esta ferramenta parou de responder",
  "This tool tried to leave the sandbox":
    "Esta ferramenta tentou sair do ambiente isolado",
  "This tool couldn't start": "Esta ferramenta não conseguiu iniciar",
  "Practice Lab is asking to use the microphone. Choose Allow so this tool can hear the notes and beats you play. The sound stays on this device: the tool gets only the notes and beats, never the recording.":
    "O Practice Lab está pedindo para usar o microfone. Escolha Permitir para que esta ferramenta ouça as notas e os tempos que você toca. O som fica neste dispositivo: a ferramenta recebe só as notas e os tempos, nunca a gravação.",
  "Your browser is asking to use the microphone. Choose Allow so this tool can hear the notes and beats you play. The sound stays on this device: the tool gets only the notes and beats, never the recording.":
    "Seu navegador está pedindo para usar o microfone. Escolha Permitir para que esta ferramenta ouça as notas e os tempos que você toca. O som fica neste dispositivo: a ferramenta recebe só as notas e os tempos, nunca a gravação.",
  "Open a file in {tool}": "Abrir um arquivo em {tool}",
  "Reset {title}?": "Redefinir {title}?",
  "The tool starts over and forgets everything it saved: scores and streaks, the settings you chose, and what was due for review. Signed in, that clears it on all your devices, not just this one. Recorded takes, loops and what it keeps for you (like saved riffs or scores) stay; delete those in Settings.":
    "A ferramenta recomeça do zero e esquece tudo o que salvou: pontuações e sequências, as configurações que você escolheu e o que estava para revisar. Com a conta conectada, isso é apagado em todos os seus dispositivos, não só neste. Os takes gravados, os loops e o que ela guarda para você (como riffs ou partituras salvos) permanecem; apague-os em Configurações.",
  Reset: "Redefinir",
  "Listening to the microphone and MIDI": "Ouvindo o microfone e o MIDI",
  "Listening to the microphone": "Ouvindo o microfone",
  "Listening to MIDI": "Ouvindo o MIDI",
  "Stop mic": "Parar microfone",
  "Stop MIDI": "Parar MIDI",
  "How to use": "Como usar",
  "Open tuner": "Abrir afinador",
  "Allow the microphone to record this loop. The sound stays on this device. Choose an audio interface if your guitar is plugged into one.":
    "Permita o microfone para gravar este loop. O som fica neste dispositivo. Escolha uma interface de áudio se sua guitarra estiver ligada a uma.",
  "The loop was cleared.": "O loop foi limpo.",
  "Delete “{name}”?": "Excluir “{name}”?",
  "This take will be removed from this device. This can't be undone.":
    "Este take será removido deste dispositivo. Isso não pode ser desfeito.",
  "Restart tool": "Reiniciar ferramenta",

  // sandbox/ToolTrouble.tsx
  "This tool hit a problem while starting":
    "Esta ferramenta teve um problema ao iniciar",
  "Part of it may be missing or not work. Press Restart tool to start it again.":
    "Parte dela pode estar faltando ou não funcionar. Toque em Reiniciar ferramenta para iniciar de novo.",
  "Some instrument sounds didn't load, so a simpler sound is playing instead. Check your internet connection, then press Restart tool.":
    "Alguns sons de instrumentos não carregaram, então um som mais simples está tocando no lugar. Verifique sua conexão com a internet e toque em Reiniciar ferramenta.",

  // sandbox/TunerDialog.tsx
  Tuner: "Afinador",
  "The tuner couldn't be opened.": "Não foi possível abrir o afinador.",

  // sandbox/VideoPanel.tsx
  "{name} practice video": "Vídeo de prática do {name}",
  "Exit full page": "Sair da página inteira",
  "Loading this player connects to {name}.":
    "Carregar este player conecta ao {name}.",
  "Load {name} video": "Carregar vídeo do {name}",
  "Player size": "Tamanho do player",
  "Show the video across the whole window, with its practice controls under it":
    "Mostrar o vídeo na janela inteira, com os controles de prática embaixo",
  "Full page": "Página inteira",
  "Dismiss video": "Fechar vídeo",

  // sandbox/full-page.tsx
  "Exit full screen": "Sair da tela cheia",

  // sandbox/looper-tip.ts
  "Use headphones for clean overdubs: the speaker's sound gets into the microphone.":
    "Use fones de ouvido para sobreposições limpas: o som do alto-falante entra no microfone.",
  "Use headphones for clean layers: the microphone hears the speaker.":
    "Use fones para camadas limpas: o microfone ouve o alto-falante.",

  // sandbox/looper-undo.ts
  "Layer {number} was deleted.": "A camada {number} foi apagada.",

  // sandbox/media-recorder.ts
  "The microphone is blocked here. Allow it in the browser's (or phone's) settings, or open a recording instead.":
    "O microfone está bloqueado aqui. Permita-o nas configurações do navegador (ou do celular), ou abra uma gravação.",
  "No microphone found. Plug one in, or open a recording instead.":
    "Nenhum microfone encontrado. Conecte um ou abra uma gravação.",
  "Couldn't start recording on this device. Open a recording instead.":
    "Não foi possível começar a gravar neste dispositivo. Abra uma gravação.",

  // sandbox/open-handed.ts
  "{tool} didn't open {name}. Press “{button}” there and choose it.":
    "O {tool} não abriu {name}. Toque em “{button}” lá e escolha o arquivo.",

  // sandbox/sound-check.ts
  "The microphone was disconnected.": "O microfone foi desconectado.",
  "The microphone couldn't hear the test sound, so nothing was measured.":
    "O microfone não conseguiu ouvir o som de teste, então nada foi medido.",

  // sandbox/stems.ts
  "The separation service is busy right now, so your song wasn't separated. This didn't use one of today's songs. Try again in a few minutes.":
    "O serviço de separação está muito ocupado agora, então sua música não foi separada. Isso não contou como uma das músicas de hoje. Tente de novo em alguns minutos.",

  // sandbox/tool-bar.tsx
  "Full screen": "Tela cheia",

  // services/community.ts
  "piano and keys": "piano e teclados",
  guitar: "violão e guitarra",
  bass: "baixo",
  voice: "voz",
  strings: "cordas",
  "winds and brass": "sopros e metais",
  "drums and percussion": "bateria e percussão",
  beginner: "iniciante",
  intermediate: "intermediário",
  advanced: "avançado",
  "This tool can't be published: its file isn't valid or is too big. Open it in the workshop, fix it and try again.":
    "Esta ferramenta não pode ser publicada: o arquivo não é válido ou é grande demais. Abra-a na oficina, corrija e tente de novo.",

  // services/delete-account.ts
  "Nothing was deleted. Google needs you to sign in again before your account can be deleted. Try again and finish signing in; if no sign-in window opened, allow pop-ups for this site.":
    "Nada foi excluído. O Google precisa que você entre de novo antes de excluir sua conta. Tente de novo e conclua o login; se nenhuma janela abriu, permita pop-ups neste site.",
  "Your account isn't deleted yet: what was in it is gone, but we couldn't refund any unused credit, so the account was kept. Delete your account again to finish. If it keeps failing, use the contact form on the About page.":
    "Sua conta ainda não foi excluída: o conteúdo foi removido, mas não foi possível reembolsar os créditos não usados, por isso a conta foi mantida. Exclua a conta de novo para terminar. Se continuar falhando, use o formulário de contato da página Sobre.",
  "Your account isn't deleted yet: it took so long that you need to sign in again. Delete your account again to finish.":
    "Sua conta ainda não foi excluída: demorou tanto que você precisa entrar de novo. Exclua a conta de novo para terminar.",
  "Your account isn't deleted yet: some of what's in it couldn't be removed. Check your connection and delete your account again to finish.":
    "Sua conta ainda não foi excluída: parte do conteúdo não pôde ser removida. Verifique sua conexão e exclua a conta de novo para terminar.",

  // services/download.ts
  "{name} couldn't be saved.": "Não foi possível salvar {name}.",

  // services/keep-data.ts
  "Safari may clear recordings and progress kept on this device after seven days without a visit. To keep them, add Practice Lab to your Home Screen, or sign in so your progress is kept in your account.":
    "O Safari pode apagar as gravações e o progresso guardados neste dispositivo após sete dias sem visita. Para mantê-los, adicione o Practice Lab à tela de início ou entre para que seu progresso fique salvo na sua conta.",
  "This wasn't saved: this device's storage is full or blocked (a private window can block it). Free some space, or sign in to keep your progress in your account.":
    "Não foi salvo: o armazenamento deste dispositivo está cheio ou bloqueado (uma janela privada pode bloqueá-lo). Libere espaço ou entre para guardar seu progresso na sua conta.",

  // services/mic-access.ts
  "Settings › Practice Lab › Microphone": "Ajustes › Practice Lab › Microfone",
  "Practice Lab doesn't have permission to use the microphone. Turn it on in {setting}, then try again.":
    "O Practice Lab não tem permissão para usar o microfone. Ative em {setting} e tente de novo.",
  "Microphone access was blocked. To turn it back on, open the site settings (the icon left of the address) and allow the microphone, then try again.":
    "O acesso ao microfone foi bloqueado. Para ativá-lo de novo, abra as configurações do site (o ícone à esquerda do endereço), permita o microfone e tente de novo.",

  // services/output-device.ts
  "this device's speaker": "o alto-falante deste dispositivo",
  "wired headphones": "fones com fio",
  "Bluetooth headphones": "fones Bluetooth",
  "these speakers or headphones": "estes alto-falantes ou fones",

  // services/phone-sound.ts
  "Stopped because the phone needed the sound (a call, Siri or an alarm). Start again when you're ready.":
    "Parou porque o telefone precisou do som (uma chamada, a Siri ou um alarme). Comece de novo quando estiver pronto.",
  "Stopped when Practice Lab left the screen: it doesn't listen in the background. Start again when you're ready.":
    "Parou quando o Practice Lab saiu da tela: ele não ouve em segundo plano. Comece de novo quando estiver pronto.",

  // services/sign-in-handoff.ts
  "You're signed in here as {name}. Switch to the account you use in the Practice Lab app?":
    "Você entrou aqui como {name}. Mudar para a conta que você usa no app Practice Lab?",

  // tool/KeepScore.tsx
  "**Sign in to keep your score.** Signed out, it stays only in this browser.":
    "**Entre para guardar sua pontuação.** Sem login, ela fica só neste navegador.",

  // tool/PermissionBadges.tsx
  "Uses the microphone": "Usa o microfone",
  "Uses MIDI keyboards": "Usa teclados MIDI",
  "Offers YouTube videos": "Oferece vídeos do YouTube",
  "Plays your recordings": "Toca suas gravações",
  "Offers online videos": "Oferece vídeos online",
  "Plays your audio and video": "Toca seu áudio e vídeo",
  "Offers files to save": "Oferece arquivos para salvar",
  "Records takes": "Grava takes",
  "The player connects to YouTube when you choose to load it.":
    "O player se conecta ao YouTube quando você escolhe carregá-lo.",
  "The player connects to YouTube, TikTok, Facebook or Instagram when you choose to load it.":
    "O player se conecta ao YouTube, TikTok, Facebook ou Instagram quando você escolhe carregá-lo.",
  "You open a file on this device; it plays in the app and is never uploaded.":
    "Você abre um arquivo deste dispositivo; ele toca no app e nunca é enviado.",
  "You open a file on this device; it plays in the app. It stays on this device unless you ask to separate a song's instruments or to write each one apart: then the song is sent to Practice Lab's service for that.":
    "Você abre um arquivo deste dispositivo; ele toca no app. Ele fica neste dispositivo, a menos que você peça para separar os instrumentos de uma música ou escrever cada um à parte: aí a música é enviada ao serviço do Practice Lab que faz isso.",
  "A file is saved only when you press Save. For a tool that isn't Practice Lab's own, the app asks first and names the file and its kind.":
    "Um arquivo só é salvo quando você toca em Salvar. Se a ferramenta não é do próprio Practice Lab, o app pergunta antes e informa o nome e o tipo do arquivo.",
  "The app records and shows a red indicator while it does; takes stay on this device.":
    "O app grava e mostra um indicador vermelho enquanto isso; os takes ficam neste dispositivo.",
  "The app listens for the tool and sends it only musical events, never audio.":
    "O app escuta pela ferramenta e só envia eventos musicais, nunca áudio.",

  // tool/SaveSetup.tsx
  'Saved "{name}" in your Library.': '"{name}" foi salvo na sua biblioteca.',
  "Couldn't save the setup: {why}":
    "Não foi possível salvar a configuração: {why}",
  "Save setup": "Salvar configuração",
  "Open the tool without it": "Abrir a ferramenta sem ela",
  "That setup isn't in your Library any more, so the tool opened as you last left it.":
    "Essa configuração não está mais na sua biblioteca, então a ferramenta abriu como você a deixou.",
  "Couldn't rename the setup: {why}":
    "Não foi possível renomear a configuração: {why}",
  Setup: "Configuração",
  "Setup name": "Nome da configuração",

  // tool/SettingsLink.tsx
  "Use my own settings": "Usar minhas configurações",
  "Opened with shared settings": "Aberta com configurações compartilhadas",
  Link: "Link",
  "Choose settings for the link": "Escolher as configurações do link",
  "These start from the tool's usual settings, not what you have set in it now.":
    "Elas partem das configurações padrão da ferramenta, não das que você está usando agora.",
  "Whoever opens the link starts the tool with these settings, and can switch back to their own.":
    "Quem abrir o link começa a ferramenta com estas configurações e pode voltar às suas.",
  "Share…": "Compartilhar…",
  "Couldn't copy. Select the link above and copy it.":
    "Não foi possível copiar. Selecione o link acima e copie.",

  // tool/TemplateUpdateBar.tsx
  "Updated to the latest {title}. Your copy as it was is kept as {copy}.":
    "Atualizado para a versão mais recente de {title}. Sua cópia como estava fica guardada como {copy}.",
  "**Your copy may have your own changes.** Updating swaps them for the latest {title}. Your settings and saved progress stay.":
    "**Sua cópia pode ter mudanças suas.** Atualizar troca essas mudanças pela versão mais recente de {title}. Suas configurações e seu progresso salvo continuam.",
  "Update and keep my old copy": "Atualizar e manter minha cópia antiga",
  "Update without keeping it": "Atualizar sem manter",
  "Update to the latest version": "Atualizar para a versão mais recente",
  "The update didn't work. Check your connection and try again.":
    "A atualização não funcionou. Verifique sua conexão e tente de novo.",
  "{title} has improved since you saved this copy.":
    "{title} melhorou desde que você salvou esta cópia.",

  // tool/ToolAbout.tsx
  "About this tool": "Sobre esta ferramenta",

  // tool/ToolIntro.tsx
  "Microphone: the app listens on this device and passes the tool only pitch, note timing and level, never audio. Nothing is recorded or uploaded, and your browser asks first.":
    "Microfone: o app escuta neste dispositivo e passa para a ferramenta só a altura, o tempo das notas e o volume, nunca o áudio. Nada é gravado nem enviado, e seu navegador pergunta antes.",
  "MIDI: notes from a connected keyboard or controller go to the tool. They stay on this device, and your browser asks first.":
    "MIDI: as notas de um teclado ou controlador conectado vão para a ferramenta. Elas ficam neste dispositivo, e seu navegador pergunta antes.",
  "YouTube: nothing loads until you choose a video. Then the player connects to YouTube, which sees that request like any embedded video.":
    "YouTube: nada carrega até você escolher um vídeo. Então o player se conecta ao YouTube, que vê esse pedido como o de qualquer vídeo incorporado.",
  "Your audio: you choose a recording on this device; the app plays it and the tool sees only where it's playing and a rough waveform, never the file.":
    "Seu áudio: você escolhe uma gravação deste dispositivo; o app toca e a ferramenta só vê em que ponto está e uma forma de onda aproximada, nunca o arquivo.",
  "Online video: nothing loads until you choose to. Then the player connects to the video's site (YouTube, TikTok, Facebook or Instagram), which sees that request like any embedded video. Nothing is downloaded.":
    "Vídeo online: nada carrega até você escolher. Então o player se conecta ao site do vídeo (YouTube, TikTok, Facebook ou Instagram), que vê esse pedido como o de qualquer vídeo incorporado. Nada é baixado.",
  "Your audio and video: you open a file on this device; the app plays it and the tool sees only where it's playing and a rough waveform, never the file. It stays on this device unless you ask to separate a song's instruments or to write each one apart: then the song is sent to Practice Lab's service for that.":
    "Seu áudio e vídeo: você abre um arquivo deste dispositivo; o app toca e a ferramenta só vê em que ponto está e uma forma de onda aproximada, nunca o arquivo. Ele fica neste dispositivo, a menos que você peça para separar os instrumentos de uma música ou escrever cada um à parte: aí a música é enviada ao serviço do Practice Lab que faz isso.",
  "Saving files: the tool can offer a file it made (a MIDI file, a recording of its sound, a chart or a log). It is saved to this device only when you press Save: in Practice Lab's own tools that press is enough, and for any other tool the app asks you first. Nothing is uploaded.":
    "Salvar arquivos: a ferramenta pode oferecer um arquivo que criou (um arquivo MIDI, uma gravação do som, um gráfico ou um registro). Ele só é salvo neste dispositivo quando você toca em Salvar: nas ferramentas do próprio Practice Lab isso basta, e em qualquer outra o app pergunta antes. Nada é enviado.",
  "Recording takes: when you press record, the app records you and shows a red Recording sign with Stop. Takes stay on this device, listed under the tool, where you can play, rename, save or delete them; the tool never gets the sound and nothing is uploaded.":
    "Gravar takes: quando você toca em gravar, o app grava você e mostra um aviso vermelho de Gravando com Parar. Os takes ficam neste dispositivo, listados abaixo da ferramenta, onde você pode tocar, renomear, salvar ou apagar; a ferramenta nunca recebe o som e nada é enviado.",
  "How to practice": "Como praticar",
  "What this tool uses": "O que esta ferramenta usa",

  // tool/ToolMenu.tsx
  "More actions": "Mais ações",

  // tool/ToolPage.tsx
  "Tool | Practice Lab": "Ferramenta | Practice Lab",
  "A practice tool in your library.":
    "Uma ferramenta de prática da sua biblioteca.",
  "This tool is in your library, so the link opens it only for you. To share it, publish it to the community.":
    "Esta ferramenta está na sua biblioteca, então o link só abre para você. Para compartilhar, publique na comunidade.",
  '"{title}" is in Recently deleted': '"{title}" está em Apagadas recentemente',
  "You deleted it {when}. Restore it to use it again, or find it under [Recently deleted](/tools#recently-deleted) in your library.":
    "Você a apagou {when}. Restaure para usar de novo, ou encontre em [Apagadas recentemente](/tools#recently-deleted) na sua biblioteca.",
  "Couldn't restore it.": "Não foi possível restaurar.",
  "Restoring…": "Restaurando…",
  "This tool may have been deleted.": "Esta ferramenta pode ter sido excluída.",
  "{category} · Template": "{category} · Modelo",
  "{category} · saved {when}": "{category} · salva {when}",

  // tool/ToolPageLayout.tsx
  "Customize with AI": "Personalizar com IA",
  "Previous tool": "Ferramenta anterior",
  "Next tool": "Próxima ferramenta",

  // tool/add-template.ts
  "Added from Templates": "Adicionada de Modelos",

  // tool/useDeleteTool.tsx
  "Couldn't delete it": "Não foi possível apagar",
  OK: "OK",
  'Delete "{title}"?': 'Apagar "{title}"?',
  "It moves to **Recently deleted** in your library, with its saved progress. You can restore it there for {count} days; after that it's gone for good.":
    "Ela vai para **Apagadas recentemente** na sua biblioteca, com o progresso salvo. Você pode restaurá-la lá por {count} dias; depois disso, some para sempre.",
  "**It's published to the community.** Deleting it takes it out of the community now. Restoring it later won't publish it again; ratings stay attached in case you do. Copies other people added stay theirs.":
    "**Ela está publicada na comunidade.** Apagar tira ela da comunidade agora. Restaurar depois não publica de novo; as notas continuam ligadas caso você publique. As cópias que outras pessoas adicionaram continuam delas.",
  "Delete and unpublish": "Apagar e cancelar a publicação",
  'Deleted "{title}". It\'s in Recently deleted.':
    '"{title}" foi apagada. Está em Apagadas recentemente.',

  // ui/DataGrid.tsx
  "Loading table…": "Carregando tabela…",

  // ui/DataGridImpl.tsx
  "Search {what}": "Pesquisar {what}",

  // ui/Dictation.tsx
  "Allow the microphone for this site to speak instead of typing.":
    "Permita o microfone neste site para falar em vez de digitar.",
  "No microphone was found.": "Nenhum microfone foi encontrado.",
  "Speech needs an internet connection in this browser.":
    "Neste navegador, a voz precisa de conexão à internet.",
  "Couldn't hear that. Try again.": "Não deu para ouvir. Tente de novo.",
  "Couldn't start the microphone. Try again.":
    "Não foi possível iniciar o microfone. Tente de novo.",
  "Stop listening": "Parar de ouvir",
  "Speak instead of typing": "Falar em vez de digitar",

  // ui/PageHeader.tsx
  Breadcrumb: "Trilha de navegação",

  // videos/PlaylistLibrary.tsx
  "Couldn't update the playlist.": "Não foi possível atualizar a playlist.",
  "Delete this playlist?": "Apagar esta playlist?",
  "Delete {title} everywhere it’s linked. Videos saved individually will stay available.":
    "Apaga {title} em todos os lugares onde ela está vinculada. Os vídeos salvos individualmente continuam disponíveis.",
  "Delete playlist": "Apagar playlist",
  Playlists: "Playlists",
  "New playlist": "Nova playlist",
  "Couldn't load your playlists.": "Não foi possível carregar suas playlists.",
  "Loading playlists…": "Carregando playlists…",
  "Playlist name": "Nome da playlist",
  "Create playlist": "Criar playlist",
  "No playlists yet.": "Ainda não há playlists.",
  "{count} videos": { one: "{count} vídeo", other: "{count} vídeos" },
  "Done editing": "Concluir edição",
  "Edit playlist": "Editar playlist",
  "Rename playlist": "Renomear playlist",
  "Save name": "Salvar nome",
  "Add to playlist": "Adicionar à playlist",
  "Paste a YouTube link": "Colar um link do YouTube",
  "This playlist holds the maximum of {count} videos.":
    "Esta playlist já tem o máximo de {count} vídeos.",
  "Play playlist": "Tocar playlist",
  "Playlist videos": "Vídeos da playlist",
  "Move {title} up": "Mover {title} para cima",
  "Move {title} down": "Mover {title} para baixo",
  "Remove {title} from playlist": "Remover {title} da playlist",

  // videos/VideoForms.tsx
  "Video title (optional)": "Título do vídeo (opcional)",
  "Save to": "Salvar em",
  "Save video link": "Salvar link do vídeo",
  "No other saved videos to add.":
    "Não há outros vídeos salvos para adicionar.",
  "Saved video": "Vídeo salvo",
  "Choose a video": "Escolha um vídeo",

  // videos/VideoResources.tsx
  "Couldn't update the lesson. Try again.":
    "Não foi possível atualizar a aula. Tente de novo.",
  "Couldn't update the routine. Try again.":
    "Não foi possível atualizar a rotina. Tente de novo.",
  "Video saved to the playlist.": "Vídeo salvo na playlist.",
  "This lesson can hold up to {count} videos.":
    "Esta aula comporta até {count} vídeos.",
  "This routine can hold up to {count} videos.":
    "Esta rotina comporta até {count} vídeos.",
  "This video is already on the lesson.": "Este vídeo já está na aula.",
  "This video is already on the routine.": "Este vídeo já está na rotina.",
  "YouTube videos": "Vídeos do YouTube",
  "Add a saved video": "Adicionar um vídeo salvo",
  "Link a playlist": "Vincular uma playlist",
  "This lesson": "Esta aula",
  "This routine": "Esta rotina",
  "Couldn't load your saved videos.":
    "Não foi possível carregar seus vídeos salvos.",
  "Add to lesson": "Adicionar à aula",
  "Add to routine": "Adicionar à rotina",
  "All your playlists are linked here.":
    "Todas as suas playlists já estão vinculadas aqui.",
  "Create a playlist in the YouTube library first.":
    "Primeiro crie uma playlist na biblioteca do YouTube.",
  "The playlist limit has been reached.": "O limite de playlists foi atingido.",
  "Playlist linked to the lesson.": "Playlist vinculada à aula.",
  "Playlist linked to the routine.": "Playlist vinculada à rotina.",
  Playlist: "Playlist",
  "Choose a playlist": "Escolha uma playlist",
  "Link to lesson": "Vincular à aula",
  "Link to routine": "Vincular à rotina",
  "No videos attached.": "Nenhum vídeo adicionado.",
  "Individual videos": "Vídeos avulsos",
  "Video removed from the lesson.": "Vídeo removido da aula.",
  "Video removed from the routine.": "Vídeo removido da rotina.",
  "Remove from lesson": "Remover da aula",
  "Remove from routine": "Remover da rotina",
  "Linked playlists": "Playlists vinculadas",
  "Playlist unavailable": "Playlist indisponível",
  "Playlist unlinked from the lesson.": "Playlist desvinculada da aula.",
  "Playlist unlinked from the routine.": "Playlist desvinculada da rotina.",
  "Unlink playlist": "Desvincular playlist",
  "This playlist is empty.": "Esta playlist está vazia.",

  // videos/YouTubePlayer.tsx
  "{index} of {total}": "{index} de {total}",
  "Going to the next video…": "Indo para o próximo vídeo…",
  "Previous video": "Vídeo anterior",
  "Next video": "Próximo vídeo",
  "Auto-advance": "Avançar automaticamente",
  "Watch on YouTube": "Assistir no YouTube",

  // workshop/AiBar.tsx
  "Request and plan": "Pedido e plano",

  // workshop/ModelPicker.tsx
  "Search models": "Buscar modelos",
  "Use {id}": "Usar {id}",
  "No model matches.": "Nenhum modelo corresponde.",

  // workshop/PromptPictures.tsx
  "That isn't a picture.": "Isso não é uma imagem.",
  "Picture {number} for the AI": "Imagem {number} para a IA",
  "Remove picture {number}": "Remover imagem {number}",
  "Add another picture": "Adicionar outra imagem",
  "Add a picture": "Adicionar uma imagem",
  "Paste a picture of a tool into the box. The AI can see it.":
    "Cole a imagem de uma ferramenta na caixa. A IA consegue vê-la.",

  // workshop/WorkshopPage.tsx
  "Describe a change": "Descreva uma mudança",

  // workshop/model-choices.ts
  "Auto: picks a model for each request":
    "Auto: escolhe um modelo para cada pedido",

  // workshop/model-guide.ts
  "Best quality": "Melhor qualidade",
  Fastest: "O mais rápido",
  "Strong all-rounder": "Versátil e forte",
  Cheapest: "O mais barato",
  Balanced: "Equilibrado",
  "Small and cheap": "Pequeno e barato",
  "Newest Opus": "Opus mais novo",
  Premium: "Premium",
  Alternative: "Alternativa",
  "New · open weights": "Novo · pesos abertos",
  "Strong, cheap input": "Forte, entrada barata",
  "Lower cost": "Menor custo",

  // workshop/prompt-images.ts
  "Couldn't read that picture. Try a JPEG or PNG screenshot.":
    "Não foi possível ler essa imagem. Tente uma captura de tela em JPEG ou PNG.",
  "That picture is too large. Try a smaller one.":
    "Essa imagem é grande demais. Tente uma menor.",
  "You can attach up to 3 pictures. Remove one to add another.":
    "Você pode anexar até 3 imagens. Remova uma para adicionar outra.",

  // workshop/useGeneration.ts
  "“{title}” is ready. It's in Your tools.":
    "“{title}” está pronta. Ela está em Suas ferramentas.",

  // library/site-meta.ts
  "Practice Lab Music · Metronome, Tuner and Practice Tools":
    "Practice Lab Music · Metrônomo, afinador e ferramentas de prática",
  "Start practicing in one press: a free metronome, tuner, chord play-along and looper, with no account. When nothing fits, describe a tool and AI builds it.":
    "Comece a praticar com um toque: metrônomo, afinador, acompanhamento de acordes e looper grátis, sem conta. Se nada servir, descreva uma ferramenta e a IA a cria.",
  "Practice Lab Music · Music Practice Tools":
    "Practice Lab Music · Ferramentas de prática musical",
  "Free metronomes, ear trainers, rhythm and reading drills, plus practice tools shared by the community.":
    "Metrônomos, treinos de percepção e exercícios de ritmo e leitura grátis, além de ferramentas de prática compartilhadas pela comunidade.",
  "Free Music Practice Templates · Practice Lab Music":
    "Modelos grátis de prática musical · Practice Lab Music",
  "Browse free metronomes, ear trainers, rhythm and sight-reading drills, tuners and play-alongs. Open any tool in your browser without an account.":
    "Veja metrônomos, treinos de percepção, exercícios de ritmo e de leitura à primeira vista, afinadores e acompanhamentos grátis. Abra qualquer ferramenta no navegador sem conta.",

  // library/seo.ts
  Metronome: "Metrônomo",
  "Play-along": "Tocar junto",
  Rhythm: "Ritmo",
  "Ear training": "Percepção musical",
  Technique: "Técnica",
  "Sight-reading": "Leitura à primeira vista",
  Theory: "Teoria",
  Pitch: "Afinação",
  "Chords and harmony": "Acordes e harmonia",
  "Reading music": "Leitura musical",
  Guitar: "Violão e guitarra",
  "Piano and keyboard": "Piano e teclado",
  Intonation: "Afinação na execução",
  "Practice habits": "Hábitos de prática",
  "Loop a Video Lick or Transcribe by Ear":
    "Repita um trecho de vídeo ou transcreva de ouvido",
  "Play it, get the chords: record yourself or open a song for a chord chart with key and tempo. Or loop a lick from a YouTube, TikTok or Facebook video.":
    "Toque e descubra os acordes: grave você mesmo ou abra uma música para ter uma cifra com tonalidade e tempo. Ou repita em loop um trecho de um vídeo do YouTube, TikTok ou Facebook.",
  "Learning a lick or groove you found online. Repeating one short passage until it's clean builds accuracy faster than playing the whole clip. With your own recording it's ear training with real music: transcribing builds your ear, vocabulary and feel faster than drills alone.":
    "Aprender um trecho ou groove que você encontrou na internet. Repetir uma passagem curta até sair limpa traz precisão mais rápido que tocar o vídeo inteiro. Com a sua própria gravação, é percepção musical com música de verdade: transcrever desenvolve o ouvido, o vocabulário e o groove mais rápido que só fazer exercícios.",
  "Pick a short YouTube phrase. Use Mark start just before the first note and Mark end just after the last. Play along, counting a clean rep only when you get both the notes and the timing right.":
    "Escolha uma frase curta do YouTube. Use “Mark start” logo antes da primeira nota e “Mark end” logo depois da última. Toque junto e conte uma repetição limpa só quando acertar as notas e o tempo.",
  "Paste a video link or choose My recording to open a file.":
    "Cole um link de vídeo ou escolha “My recording” para abrir um arquivo.",
  "Loop a Video or Transcribe by Ear":
    "Repita um vídeo ou transcreva de ouvido",
  "Online Metronome – Any Time Signature, Free":
    "Metrônomo online – qualquer fórmula de compasso, grátis",
  "A free online metronome that can go silent for whole bars or drop beats at random, with tap tempo, 1/4 to 12/8, groove patterns and a speed trainer.":
    "Um metrônomo online grátis que pode silenciar compassos inteiros ou tirar tempos ao acaso, com tap tempo, de 1/4 a 12/8, padrões de groove e treino de velocidade.",
  "Steady time at any tempo and in any meter. Hear the beat you count, with the subdivisions between, and silence beats or whole bars to practise feeling the time rather than hearing every click.":
    "Pulso firme em qualquer andamento e em qualquer compasso. Ouça o tempo que você conta, com as subdivisões entre eles, e silencie tempos ou compassos inteiros para treinar sentir o tempo em vez de ouvir cada clique.",
  "Set 4/4 at 70 BPM. Count “one, two, three, four” and clap on two and four. Once that feels steady, keep clapping and say the numbers silently.":
    "Ajuste 4/4 a 70 BPM. Conte “um, dois, três, quatro” e bata palma no dois e no quatro. Quando estiver firme, continue batendo palma e diga os números em silêncio.",
  "Press Play and count one beat per click.":
    "Toque em “Play” e conte um tempo por clique.",
  "Online Metronome with Silent Bars":
    "Metrônomo online com compassos em silêncio",
  "Metronome with Silent Bars – Timing Trainer":
    "Metrônomo com compassos em silêncio – treino de pulso",
  "Keep time through two bars of silence and see where you land when the click comes back. Offbeat and three-tempo drills too. Free, no account needed.":
    "Mantenha o pulso por dois compassos de silêncio e veja onde você cai quando o clique volta. Também tem exercícios no contratempo e em três andamentos. Grátis, sem conta.",
  "Steady internal time. When the click drops out, keep playing and listen for whether you arrive early, late or in time when it returns. An optional tempo ramp helps you work up to a target speed. Two more drills: hold the beat while the click moves to the offbeats, and play one phrase at three shuffled tempos.":
    "Um pulso interno firme. Quando o clique some, continue tocando e ouça se você chega adiantado, atrasado ou no tempo quando ele volta. Um aumento gradual de andamento opcional ajuda a chegar à velocidade desejada. Mais dois exercícios: manter o pulso enquanto o clique vai para os contratempos, e tocar uma frase em três andamentos embaralhados.",
  "Try two bars with the click and two without at 70 BPM. Tap the pad on every beat after the count-in. If you come back early, give each beat a little more space on the next pass.":
    "Experimente dois compassos com clique e dois sem, a 70 BPM. Toque o pad em cada tempo depois da contagem. Se você voltar adiantado, dê um pouco mais de espaço a cada tempo na próxima vez.",
  "In Silent bars, press Play and keep tapping when the clicks stop.":
    "Em “Silent bars”, toque em “Play” e continue batendo quando os cliques pararem.",
  "Metronome with Silent Bars": "Metrônomo com compassos em silêncio",
  "Chord Progression Play-Along with Bass and Drums":
    "Acompanhamento de progressões de acordes com baixo e bateria",
  "Build any chord progression by pressing notes and play along with a band, see each chord's shape on guitar, ukulele or piano, or improvise in all 12 keys.":
    "Monte qualquer progressão de acordes pressionando notas e toque com uma banda, veja o desenho de cada acorde no violão, no ukulele ou no piano, ou improvise nos 12 tons.",
  "Clean chord changes in time, and improvising in every key. Seeing the next chord ahead and hearing a band keeps you changing on the downbeat; the chord shapes, chosen so your fingers move as little as possible, show a playable voicing for each chord, and the scale for each chord shows which notes to solo with.":
    "Trocas de acorde limpas e no tempo, e improviso em todos os tons. Ver o próximo acorde antes e ouvir uma banda ajuda você a trocar no tempo forte; os desenhos dos acordes, escolhidos para seus dedos se moverem o mínimo possível, mostram uma posição tocável para cada acorde, e a escala de cada acorde mostra quais notas usar no solo.",
  "Under Ready-made, choose Pop I–V–vi–IV in C. Play C, G, Am and F once each, counting four beats per chord. Press Loop bars, then the G bar and the Am bar, to repeat just that change.":
    "Em “Ready-made”, escolha “Pop I–V–vi–IV in C”. Toque C, G, Am e F uma vez cada, contando quatro tempos por acorde. Pressione “Loop bars” e depois o compasso de G e o de Am para repetir só essa troca.",
  "Press Play and change chords as each new bar lights up.":
    "Toque em “Play” e troque de acorde quando cada compasso novo acender.",
  "Chord Progression Play-Along": "Acompanhamento de progressões de acordes",
  "Online Drum Machine for Practice – 16-Step Grooves":
    "Bateria eletrônica online para praticar – grooves de 16 passos",
  "A free 16-step drum machine to practice along with. Start from a preset groove, make it up to four bars long, edit the steps, add swing and accents.":
    "Uma bateria eletrônica grátis de 16 passos para praticar junto. Comece com um groove pronto, deixe-o com até quatro compassos, edite os passos e acrescente swing e acentos.",
  "Playing in the pocket with a groove instead of a bare click, and hearing how kick, snare and hi-hat patterns shape a feel.":
    "Tocar no pocket com um groove em vez de um clique seco, e ouvir como os padrões de bumbo, caixa e chimbal moldam o groove.",
  "Start with the rock groove. Listen for the snare on beats two and four. Add a kick just before beat three and listen for how it changes the feel. Tap the same step again to accent it or turn it off.":
    "Comece com o groove de rock. Ouça a caixa nos tempos dois e quatro. Acrescente um bumbo logo antes do tempo três e ouça como o groove muda. Toque de novo no mesmo passo para acentuá-lo ou desligá-lo.",
  "Press Play, then tap a square to change the beat.":
    "Toque em “Play” e depois toque em um quadrado para mudar o ritmo.",
  "Online Drum Machine for Practice": "Bateria eletrônica online para praticar",
  "Rhythm Reading Practice with Timing Feedback":
    "Prática de leitura rítmica com retorno sobre o tempo",
  "Read a one-bar rhythm, hear it once, then tap, clap or play it with the click. Every note is scored in milliseconds, early or late.":
    "Leia um ritmo de um compasso, ouça uma vez e depois bata, bata palmas ou toque junto com o clique. Cada nota é avaliada em milissegundos, adiantada ou atrasada.",
  "Reading rhythms and placing every note accurately. The millisecond feedback shows whether you rush or drag, and on which notes.":
    "Ler ritmos e colocar cada nota com precisão. O retorno em milissegundos mostra se você corre ou arrasta, e em quais notas.",
  "Choose Eighths from the music menu. Count “one and two and three and four and” and tap only on the written notes. In bar two, tap twice on beat two. Choose Hear your timing to compare your taps with the score.":
    "Escolha “Eighths” no menu de música. Conte “um e dois e três e quatro e” e bata só nas notas escritas. No segundo compasso, bata duas vezes no tempo dois. Escolha “Hear your timing” para comparar suas batidas com a partitura.",
  "Press Play and tap along with the warm-up bar. Keep going for four more bars.":
    "Toque em “Play” e bata junto com o compasso de aquecimento. Continue por mais quatro compassos.",
  "Press Start, read ahead, then tap the notes after the count-in.":
    "Toque em “Start”, leia adiante e bata as notas depois da contagem.",
  "Rhythm Reading with Timing Feedback":
    "Leitura rítmica com retorno sobre o tempo",
  "Ear Training: Intervals, Chords, Scales and Progressions":
    "Percepção musical: intervalos, acordes, escalas e progressões",
  "Free ear training: name intervals, chord qualities, scales and modes, or a chord progression a band loops. Each tracks your accuracy.":
    "Percepção musical grátis: identifique intervalos, tipos de acorde, escalas e modos, ou uma progressão que uma banda repete. Cada um acompanha sua precisão.",
  "Hearing intervals, chord qualities, scales and progressions, the foundation for playing by ear, transcribing and singing in tune.":
    "Reconhecer de ouvido intervalos, tipos de acorde, escalas e progressões: a base para tocar de ouvido, transcrever e cantar afinado.",
  "Sing the two notes back before answering. Try singing from C up to F for a fourth, C up to G for a fifth, or C to the next C for an octave. Press Replay to check the jump.":
    "Cante as duas notas antes de responder. Tente cantar de C subindo até F para uma quarta, de C até G para uma quinta, ou de C até o próximo C para uma oitava. Toque em “Replay” para conferir o salto.",
  "In Intervals, press Start and name the distance between the notes.":
    "Em “Intervals”, toque em “Start” e diga a distância entre as notas.",
  "Interval and Chord Ear Training": "Percepção de intervalos e acordes",
  "Vocal Warm-Ups in Your Range – Sirens, Scales, Lip Trills":
    "Aquecimentos vocais no seu registro – sirenes, escalas e trilos com os lábios",
  "Sirens, five-note scales and lip trills played in your comfortable range, a half step higher each time up to the top and back down. Find your range by singing.":
    "Sirenes, escalas de cinco notas e trilos com os lábios no seu registro confortável, um semitom mais alto a cada vez até o topo e de volta. Encontre seu registro cantando.",
  "A voice that's warm and free before you sing: smooth register changes, an easy top, and patterns that stay where your voice is comfortable.":
    "Uma voz quente e solta antes de cantar: mudanças de registro suaves, um agudo fácil e padrões que ficam onde sua voz está confortável.",
  "Try the lip trill. Listen to the five notes, then follow the piano up and back down with a steady stream of air. Stop or lower the top note if it feels strained.":
    "Experimente o trilo com os lábios. Ouça as cinco notas e acompanhe o piano subindo e descendo, com um fluxo de ar constante. Pare ou abaixe a nota mais aguda se sentir tensão.",
  "Set a comfortable range, choose an exercise and press Start.":
    "Defina um registro confortável, escolha um exercício e toque em “Start”.",
  "Vocal Warm-Ups in Your Range": "Aquecimentos vocais no seu registro",
  "Chromatic Tuner and Tuning Drone": "Afinador cromático e bordão de afinação",
  "Tune guitar, bass, ukulele, strings or winds in cents with a steady needle, or play long tones against a drone tuned pure. Concert pitch from 415 to 466 Hz.":
    "Afine violão, guitarra, baixo, ukulele, cordas ou sopros em cents, com uma agulha estável, ou toque notas longas contra um bordão afinado puro. A afinação de concerto vai de 415 a 466 Hz.",
  "Landing on the pitch, whether that's an open string or any note: a steady needle shows the last little turn of the peg. The Drone trains playing in tune by listening, not looking: against it you hear the slow beating when you're slightly off, and adjust until it disappears.":
    "Acertar a afinação, seja uma corda solta ou qualquer nota: uma agulha estável mostra o último giro da tarraxa. O bordão treina tocar afinado ouvindo, não olhando: contra ele você ouve o batimento lento quando está um pouco fora, e ajusta até ele sumir.",
  "Pluck one string and let the needle settle. Left of center means flat, right means sharp. Adjust a little, pluck again and aim for zero. Mute the other strings if the note name jumps.":
    "Toque uma corda e deixe a agulha assentar. À esquerda do centro está baixa; à direita, alta. Ajuste um pouco, toque de novo e mire no zero. Abafe as outras cordas se o nome da nota pular.",
  "In Tuner, press Start listening and play one steady note.":
    "Em “Tuner”, toque em “Start listening” e toque uma nota estável.",
  "Chromatic Tuner and Drone": "Afinador cromático e bordão",
  "Staff Reader – Notes, Intervals, Scales and Chords":
    "Leitura na pauta – notas, intervalos, escalas e acordes",
  "Read the staff four ways: find a note on the keyboard, name an interval, name a written scale, or name a chord and its inversion. Any clef.":
    "Leia a pauta de quatro jeitos: ache uma nota no teclado, diga o nome de um intervalo, de uma escala escrita, ou de um acorde e sua inversão. Em qualquer clave.",
  "Reading notes, intervals, scales and chords on the staff quickly, the base of sight-reading and of harmony on the page.":
    "Ler notas, intervalos, escalas e acordes na pauta com rapidez: a base da leitura à primeira vista e da harmonia na página.",
  "In treble clef, the spaces from bottom to top spell F, A, C, E. Use the nearest space to work out a line note. For example, the line between F and A is G.":
    "Na clave de sol, os espaços de baixo para cima se leem F, A, C, E. Use o espaço mais próximo para achar uma nota de linha. Por exemplo, a linha entre F e A é G.",
  "In Notes, tap the piano key that matches the note on the staff.":
    "Em “Notes”, toque a tecla do piano que corresponde à nota na pauta.",
  "Note, Interval, Scale and Chord Reading":
    "Leitura de notas, intervalos, escalas e acordes",
  "Guitar and Bass Tab Riff Trainer":
    "Treino de riffs em tablatura de violão, guitarra e baixo",
  "Learn a riff from tab: each note falls onto its string and fret as it loops. Pick one, open a file, or write your own by pressing the neck.":
    "Aprenda um riff pela tablatura: cada nota cai na corda e na casa certas enquanto o trecho repete. Escolha um, abra um arquivo ou escreva o seu pressionando o braço.",
  "Reading tab and getting a riff under your fingers. Seeing the next note land on the neck, at a tempo you can play cleanly, builds accuracy before speed.":
    "Ler tablatura e colocar um riff nos dedos. Ver a próxima nota cair no braço, num andamento que você toca limpo, constrói precisão antes da velocidade.",
  "Choose Low E from the music menu and listen to the first loop. The bottom line is the thickest string. Play it open for 0, then use your index and ring fingers for frets 3 and 5. Aim for three even loops.":
    "Escolha “Low E” no menu de música e ouça o primeiro loop. A linha de baixo é a corda mais grossa. Toque solta para o 0 e use o indicador e o anelar nas casas 3 e 5. Mire em três loops uniformes.",
  "Press Start and play each fret on the string shown.":
    "Toque em “Start” e toque cada casa na corda indicada.",
  "Trade Fours – Rhythm Call and Response Trainer":
    "Trade fours – treino de pergunta e resposta rítmica",
  "Trade phrases with a virtual bandmate over a backing band. Echo its rhythm or its notes, or answer with your own, and see how each trade lines up.":
    "Troque frases com um parceiro virtual sobre uma banda de acompanhamento. Repita o ritmo ou as notas dele, ou responda com o seu, e veja como cada troca se encaixa.",
  "Hearing a rhythm and playing it straight back, and keeping your own ideas on the grid while the band keeps going, as in a jam or jazz solo trades.":
    "Ouvir um ritmo e devolvê-lo na hora, e manter suas ideias na grade enquanto a banda continua, como numa jam ou nos trades de um solo de jazz.",
  "Choose Echo the rhythm and 1 bar. Count four beats while you listen, then keep counting as you tap. Leave the same gaps you heard. Move to two bars when you can echo three phrases cleanly.":
    "Escolha “Echo the rhythm” e 1 compasso. Conte quatro tempos enquanto ouve e continue contando ao bater. Deixe os mesmos espaços que ouviu. Passe para dois compassos quando conseguir devolver três frases limpas.",
  "In Echo the rhythm, press Start, listen to the bandmate, then tap it back.":
    "Em “Echo the rhythm”, toque em “Start”, ouça o parceiro e bata de volta.",
  "Trade Fours Rhythm Trainer": "Treino rítmico de trade fours",
  "Polyrhythm Trainer – 3 Against 2, 4 Against 3":
    "Treino de polirritmia – 3 contra 2, 4 contra 3",
  "Hear two voices play 3 against 2, 4 against 3 or 5 against 4, then play one voice or both hands yourself. Every note is scored early or late.":
    "Ouça duas vozes tocarem 3 contra 2, 4 contra 3 ou 5 contra 4, e depois toque uma voz ou as duas mãos. Cada nota é avaliada adiantada ou atrasada.",
  "Feeling two pulses at once and keeping each hand independent. Seeing where both voices land on the shared grid makes the pattern easy to learn, and the scoring shows which voice drifts.":
    "Sentir dois pulsos ao mesmo tempo e manter cada mão independente. Ver onde as duas vozes caem na grade comum facilita aprender o padrão, e a avaliação mostra qual voz desvia.",
  "For 3 against 2, count six equal pulses. Tap the low part on 1 and 4 while the high part plays on 1, 3 and 5. Listen for both parts landing together on 1.":
    "Para 3 contra 2, conte seis pulsos iguais. Bata a parte grave no 1 e no 4 enquanto a aguda toca no 1, no 3 e no 5. Ouça as duas chegando juntas no 1.",
  "Press Play, listen for one cycle, then play the low part.":
    "Toque em “Play”, ouça um ciclo e depois toque a parte grave.",
  "Polyrhythm Trainer: 3:2, 4:3, 5:4": "Treino de polirritmia: 3:2, 4:3, 5:4",
  "One-Minute Chord Changes – Count Your Switches":
    "Trocas de acorde em um minuto – conte suas trocas",
  "Count how many clean changes you make between two chords in a minute, with the shapes shown for guitar, ukulele or keyboard. Your best for each pair is kept.":
    "Conte quantas trocas limpas você faz entre dois acordes em um minuto, com os desenhos para violão, guitarra, ukulele ou teclado. Seu melhor de cada par fica salvo.",
  "Fast, clean chord changes. A daily minute on the pairs that slow you down builds the finger memory that keeps songs flowing.":
    "Trocas de acorde rápidas e limpas. Um minuto por dia nos pares que te atrasam constrói a memória dos dedos que mantém as músicas fluindo.",
  "Start with C and G. When G appears, switch and strum. If every string you need rings clearly, tap the pad once. Do the same on the way back to C. Count changes in both directions.":
    "Comece com C e G. Quando G aparecer, troque e faça o strum. Se cada corda que você precisa soar clara, toque o pad uma vez. Faça o mesmo na volta para C. Conte as trocas nos dois sentidos.",
  "Hold the first chord during the count-in. Tap after each clean switch.":
    "Segure o primeiro acorde durante a contagem. Toque depois de cada troca limpa.",
  "One-Minute Chord Changes Trainer": "Treino de trocas de acorde em um minuto",
  "Sight-Reading Practice That Listens to You":
    "Prática de leitura à primeira vista que escuta você",
  "Play a tune from the music on any instrument or your voice. It listens, marks each note right or wrong, and plays the passage for you after a miss.":
    "Toque uma melodia a partir da partitura em qualquer instrumento ou com a voz. Ele escuta, marca cada nota certa ou errada e toca o trecho para você depois de um erro.",
  "Turning written notes into the right sounds on your own instrument, with feedback on every note and the music played back when you slip. Wait for me holds each note until you find it, one hand or both, before you play it in time.":
    "Transformar as notas escritas nos sons certos no seu instrumento, com retorno em cada nota e a música tocada quando você erra. “Wait for me” segura cada nota até você achá-la, com uma mão ou as duas, antes de tocar no tempo.",
  "Choose C steps from the music menu. Read the first bar as C, D, E, G. Play the four bars through without stopping, holding the final C for the whole bar. Try again at a slower speed if you miss the same note twice.":
    "Escolha “C steps” no menu de música. Leia o primeiro compasso como C, D, E, G. Toque os quatro compassos seguidos, sem parar, segurando o C final o compasso inteiro. Se errar a mesma nota duas vezes, tente de novo mais devagar.",
  "In Tunes, choose Hear it to listen or Start to play after the count-in.":
    "Em “Tunes”, escolha “Hear it” para ouvir ou “Start” para tocar depois da contagem.",
  "Play It as Written: Sight-Reading":
    "Toque como está escrito: leitura à primeira vista",
  "Sing-Back Ear Training – Intervals and Melodies":
    "Percepção de cantar de volta – intervalos e melodias",
  "Hear one note, an interval or a short melody and sing or play it back. The microphone checks every note in cents, and the level moves up or down with you.":
    "Ouça uma nota, um intervalo ou uma melodia curta e cante ou toque de volta. O microfone confere cada nota em cents, e o nível sobe ou desce com você.",
  "Hearing a melody in your head and singing it in tune: the link between ear and voice behind sight-singing, harmony singing and playing by ear.":
    "Ouvir uma melodia na cabeça e cantá-la afinada: o elo entre ouvido e voz por trás do canto à primeira vista, do canto em harmonia e de tocar de ouvido.",
  "Try One note with headphones. Hum the pitch and hold it steady for half a second. If the result is sharp, sing a little lower. If it’s flat, sing a little higher.":
    "Experimente “One note” com fones. Cantarole a afinação e segure firme por meio segundo. Se a nota sair alta, cante um pouco mais grave. Se sair baixa, cante um pouco mais agudo.",
  "Press Start, listen, then sing the note back in a comfortable octave.":
    "Toque em “Start”, ouça e cante a nota de volta numa oitava confortável.",
  "Sing-Back Intervals and Melodies": "Cantar de volta intervalos e melodias",
  "Online Looper Pedal – Record and Overdub Loops":
    "Pedal de looper online – grave e empilhe loops",
  "A looper pedal in the browser: record from a microphone or audio interface, a MIDI keyboard, or an audio file. Stack overdubs, undo layers, and save a WAV.":
    "Um pedal de looper no navegador: grave de um microfone ou interface de áudio, de um teclado MIDI ou de um arquivo de áudio. Empilhe overdubs, desfaça camadas e salve um WAV.",
  "Keeping time with yourself: a loop never drifts, so every rushed or dragged bar is heard on the next pass, and building parts over it trains steady rhythm and listening.":
    "Manter o tempo com você mesmo: um loop nunca desvia, então cada compasso corrido ou arrastado se ouve na volta seguinte, e montar partes por cima treina ritmo firme e escuta.",
  "Choose With a click and two bars. Clap on beats two and four of each bar. When recording stops, press Play and listen across the join. Put on headphones and use Overdub to add a low note on each downbeat.":
    "Escolha “With a click” e dois compassos. Bata palma nos tempos dois e quatro de cada compasso. Quando a gravação parar, toque em “Play” e ouça a emenda. Coloque fones e use “Overdub” para acrescentar uma nota grave em cada tempo forte.",
  "Press Record, play after the count-in, then press Play to hear the loop.":
    "Toque em “Record”, toque o instrumento depois da contagem e toque em “Play” para ouvir o loop.",
  "Online Looper Pedal": "Pedal de looper online",
  "MusicXML Score Player – Loop, Slow Down and Play Along":
    "Player de partituras MusicXML – repita, desacelere e toque junto",
  "Open a MusicXML score from MuseScore, Sibelius, Finale or Dorico. The notes light up as it plays: loop bars, slow down, mute a part, or let it wait for you.":
    "Abra uma partitura MusicXML do MuseScore, Sibelius, Finale ou Dorico. As notas acendem enquanto ela toca: repita compassos, desacelere, silencie uma parte ou deixe que ela espere por você.",
  "Learning a real piece from its score: hearing it, looping the hard bars slowly, and playing your part while the others sound.":
    "Aprender uma peça de verdade pela partitura: ouvi-la, repetir devagar os compassos difíceis e tocar sua parte enquanto as outras soam.",
  "In Ode to Joy, press Loop bars, then tap bar 1 and bar 2. Slow the music to 75% and play the melody along with it. Then switch off Melody under Hear and play it with just the bass.":
    "Em “Ode to Joy”, pressione “Loop bars” e toque nos compassos 1 e 2. Desacelere a música para 75% e toque a melodia junto. Depois desligue “Melody” em “Hear” e toque só com o baixo.",
  "Press Try a sample, pick one, then press Play: the notes light up as they sound.":
    "Toque em “Try a sample”, escolha uma e toque em “Play”: as notas acendem enquanto soam.",
  "MusicXML Score Player": "Player de partituras MusicXML",
  "Song Studio – Chords, Key, Tempo and a Score from a Recording":
    "Song Studio – acordes, tom, andamento e partitura a partir de uma gravação",
  "Open a song you have or record one. Get its key, tempo, sections and chord progression, loop any section, and write the melody and bass as a score.":
    "Abra uma música que você tem ou grave uma. Veja o tom, o andamento, as seções e a progressão de acordes, repita qualquer seção e escreva a melodia e o baixo em partitura.",
  "Learning a song from a recording: hearing its form, playing the chords in time, and working out the tune and the bass line.":
    "Aprender uma música a partir de uma gravação: ouvir a forma, tocar os acordes no tempo e tirar a melodia e a linha de baixo.",
  "Open a song you are learning. Press Chorus to loop it and slow the player to 75%. Play the chords along with the loop, then press Lead sheet and compare the melody with what you hear.":
    "Abra uma música que você está aprendendo. Toque em “Chorus” para repeti-lo e reduza a velocidade do player para 75%. Toque os acordes junto com o loop, depois toque em “Lead sheet” e compare a melodia com o que você ouve.",
  "Select “Open a song”, choose a file from your device, and wait a few seconds while it listens.":
    "Selecione “Open a song”, escolha um arquivo do seu aparelho e aguarde alguns segundos enquanto ele ouve.",
  "Song Chords, Key and Tempo Finder":
    "Localizador de acordes, tom e andamento de músicas",
  "Random Chord Progression and Rhythm":
    "Progressão de acordes e ritmo aleatórios",
  "Roll a chord progression that moves like a song, a rhythm to play it with, and a short lick in the key. Lock a chord and roll the rest.":
    "Sorteie uma progressão de acordes que anda como uma música, um ritmo para tocá-la e um trecho curto na tonalidade. Trave um acorde e sorteie o resto.",
  "Playing changes you didn't choose. The numerals show each chord's job, and the rhythm gives you a specific pattern to strum, clap or comp instead of the same four chords.":
    "Tocar mudanças que você não escolheu. Os numerais mostram a função de cada acorde, e o ritmo dá um padrão específico para fazer strum, bater palma ou acompanhar, em vez dos mesmos quatro acordes.",
  "Clap the rhythm for one pass, then play it on a single note. Keep that rhythm and choose New chords. Lock a chord you like before changing the others again.":
    "Bata o ritmo por uma passada e depois toque numa nota só. Mantenha esse ritmo e escolha “New chords”. Trave um acorde de que goste antes de mudar os outros de novo.",
  "Press Play, then strum on the filled squares and hold through the pale ones.":
    "Toque em “Play” e faça strum nos quadrados preenchidos; segure nos claros.",
  "Key Signature Practice – Read and Write Them":
    "Prática de armaduras – leia e escreva",
  "Name the key a signature stands for, or write the signature for a key: sharps and flats in order, in treble, bass, alto, tenor or the grand staff.":
    "Diga a tonalidade de uma armadura, ou escreva a armadura de uma tonalidade: sustenidos e bemóis em ordem, na clave de sol, de fá, de dó (alto ou tenor) ou na grande pauta.",
  "Knowing every key signature both ways: which major key and relative minor it means, and which sharps or flats to write, in what order.":
    "Conhecer cada armadura nos dois sentidos: qual tonalidade maior e qual relativo menor ela indica, e quais sustenidos ou bemóis escrever, em que ordem.",
  "For major keys, no sharps or flats means C. One sharp means G and one flat means F. For two or more flats, read the second-to-last flat to find the key.":
    "Nas tonalidades maiores, nenhum sustenido nem bemol significa C. Um sustenido significa G e um bemol significa F. Com dois ou mais bemóis, o penúltimo bemol indica a tonalidade.",
  "In Name the key, count the sharps or flats and pick the key.":
    "Em “Name the key”, conte os sustenidos ou bemóis e escolha a tonalidade.",
  "Key Signature Reading and Writing": "Leitura e escrita de armaduras",
  "Piano Intervals, Chords and Scales – Name the Shape":
    "Intervalos, acordes e escalas no piano – diga o nome da forma",
  "Name the interval, chord or scale lit on the piano keys, or build a named one on the keys or a MIDI keyboard. Spelled correctly from the root.":
    "Diga o nome do intervalo, acorde ou escala aceso nas teclas, ou monte um com nome nas teclas ou num teclado MIDI. Escrito certo a partir da fundamental.",
  "Seeing intervals, chords and scales as shapes on the keys, and naming them with the right spelling, so the shapes under your hands have names.":
    "Ver intervalos, acordes e escalas como formas nas teclas, e nomeá-los com a grafia certa, para que as formas sob suas mãos tenham nome.",
  "Try root-position triads. Count the half steps from the lowest lit key to the middle one, including black keys. C to E is four, a major third. C to E♭ is three, a minor third.":
    "Experimente tríades em posição fundamental. Conte os semitons da tecla acesa mais grave até a do meio, incluindo as pretas. De C a E são quatro, uma terça maior. De C a E♭ são três, uma terça menor.",
  "For chords in Name it, choose the root first, then the chord type.":
    "Para acordes em “Name it”, escolha primeiro a fundamental e depois o tipo de acorde.",
  "Name Piano Chords and Intervals":
    "Diga o nome de acordes e intervalos no piano",
  "Learn the Guitar Fretboard – Notes, Intervals, Chords":
    "Aprenda o braço – notas, intervalos e acordes",
  "Name the note, interval or chord marked on a guitar, bass, ukulele or banjo neck, or find a named note string by string. Misses come back.":
    "Diga o nome da nota, do intervalo ou do acorde marcado num braço de violão, guitarra, baixo, ukulele ou banjo, ou ache uma nota dada corda por corda. Os erros voltam.",
  "Knowing the notes on every string and fret, and turning the shapes under your fingers into intervals and chords you can name.":
    "Conhecer as notas de cada corda e casa, e transformar as formas sob seus dedos em intervalos e acordes que você sabe nomear.",
  "Choose intervals along one string. Count the frets between the two positions, starting at zero on the lower note. Three steps make a minor third and four make a major third.":
    "Escolha intervalos ao longo de uma corda. Conte as casas entre as duas posições, começando em zero na nota mais grave. Três passos fazem uma terça menor e quatro uma terça maior.",
  "In Shapes, press Play to hear the marked notes, then name the shape.":
    "Em “Shapes”, toque em “Play” para ouvir as notas marcadas e depois diga o nome da forma.",
  "Guitar Fretboard Notes and Shapes": "Notas e formas no braço",
  "Printable Staff Paper – Blank Sheet Music PDF":
    "Papel pautado para imprimir – PDF de partitura em branco",
  "Make blank manuscript paper to print: treble, bass or grand staves, guitar staff with tab, tab alone, or drum staves. Choose staff size, spacing and page.":
    "Faça papel de manuscrito em branco para imprimir: pautas em clave de sol, de fá ou grande pauta, pauta de guitarra com tablatura, só tablatura ou pautas de bateria. Escolha tamanho, espaçamento e página.",
  "Writing music out by hand: dictation, transcription, theory homework and composing, on paper laid out for your instrument.":
    "Escrever música à mão: ditado, transcrição, lição de teoria e composição, num papel feito para o seu instrumento.",
  "For a short melody, choose treble clef and set Bar lines to 4 bars a line. Two lines now hold an eight-bar phrase. Print at 100% to keep the staff size you chose.":
    "Para uma melodia curta, escolha clave de sol e defina “Bar lines” em 4 compassos por linha. Duas linhas passam a caber uma frase de oito compassos. Imprima a 100% para manter o tamanho de pauta que você escolheu.",
  "Choose a paper style, check the preview and press Save PDF.":
    "Escolha um estilo de papel, confira a prévia e toque em “Save PDF”.",
  "Printable Staff Paper PDF": "PDF de papel pautado para imprimir",
  "Write Intervals, Scales and Chords on the Staff":
    "Escreva intervalos, escalas e acordes na pauta",
  "Write the asked-for note, interval, scale or chord on the staff, in any clef or the grand staff. Checked note by note, spelling included.":
    "Escreva a nota, o intervalo, a escala ou o acorde pedido na pauta, em qualquer clave ou na grande pauta. A conferência é nota por nota, grafia incluída.",
  "Building intervals, scales and chords by letter name first, so D sharp and E flat stop being interchangeable and the spelling comes out right.":
    "Montar intervalos, escalas e acordes primeiro pelo nome da letra, para que D sharp e E flat parem de ser intercambiáveis e a grafia saia certa.",
  "Try Note in treble clef. Use the second line from the bottom as G4 and count up or down by letter. If you get stuck, choose Show me and compare the position with yours.":
    "Experimente “Note” na clave de sol. Use a segunda linha de baixo como G4 e conte para cima ou para baixo por letra. Se travar, escolha “Show me” e compare a posição com a sua.",
  "Tap the requested note onto the staff, then press Check.":
    "Toque a nota pedida na pauta e depois toque em “Check”.",
  "Write Intervals and Chords on the Staff":
    "Escreva intervalos e acordes na pauta",
  "Music Theory Calculator – Intervals, Chords, Numerals":
    "Calculadora de teoria musical – intervalos, acordes, numerais",
  "Press notes on a keyboard, guitar, bass or staff and see the chord, interval or scale and its keys. Or find any chord or scale on your instrument.":
    "Pressione notas em um teclado, violão, baixo ou pauta e veja o acorde, o intervalo ou a escala e seus tons. Ou encontre qualquer acorde ou escala no seu instrumento.",
  "Knowing what you play: what a set of notes is called, which keys it belongs to, its job in each, and where a chord or scale lies on your instrument.":
    "Saber o que você toca: como se chama um conjunto de notas, a que tons pertence, a função dele em cada um e onde um acorde ou escala fica no seu instrumento.",
  "Press C, E and G: C major. Press E again to take it off, then press E♭. Lowering just the middle note turns the major chord into C minor. Press Play to hear it.":
    "Pressione C, E e G: C maior. Pressione E de novo para tirá-la e depois pressione E♭. Baixar só a nota do meio transforma o acorde maior em C menor. Pressione “Play” para ouvir.",
  "Press a key to start your own chord, and read its name as you add notes.":
    "Pressione uma tecla para começar o seu próprio acorde e leia o nome dele conforme adiciona notas.",
  "Music Theory Calculator": "Calculadora de teoria musical",

  // app/public-faq.ts
  "Is Practice Lab Music free?": "O Practice Lab Music é grátis?",
  "The built-in practice tools are free to play without an account. Free AI tool builds need an account: sign in with Google to get them, while the shared free budget lasts. Without an account you can still build with your own OpenRouter key. Signed-in musicians can buy optional credits for more hosted AI.":
    "As ferramentas de prática incluídas são grátis e não pedem conta. As criações grátis com IA precisam de uma conta: entre com o Google para ganhá-las, enquanto durar o orçamento grátis compartilhado. Sem conta, você ainda pode criar com sua própria chave do OpenRouter. Quem está conectado pode comprar créditos opcionais para usar mais IA.",
  "Where is my practice data kept?":
    "Onde meus dados de prática ficam guardados?",
  "As a guest, your saved tools, lessons and routines stay in this browser. Sign in with Google to sync your practice data across devices. Prompts and lesson text you choose to send to AI go to OpenRouter and the selected model. If you ask Song Studio to separate the instruments or write each one apart, that recording is sent to our processing service for that one job and deleted when it's done.":
    "Como visitante, suas ferramentas, aulas e rotinas salvas ficam neste navegador. Entre com o Google para sincronizar seus dados de prática entre dispositivos. Os pedidos e textos de aula que você escolher enviar à IA vão para o OpenRouter e para o modelo selecionado. Se você pedir ao Song Studio para separar os instrumentos ou escrever cada um à parte, essa gravação é enviada ao nosso serviço de processamento só para essa tarefa e apagada quando ela termina.",
  "How do I turn lesson notes into a practice routine?":
    "Como transformo anotações de aula numa rotina de prática?",
  "Add a lesson, paste your notes or transcript, and select Clean up with AI to create a practice plan. Select Make a practice routine to turn the plan into timed drills you can schedule on the calendar.":
    "Adicione uma aula, cole suas anotações ou a transcrição e escolha Clean up with AI para criar um plano de prática. Escolha Make a practice routine para transformar o plano em exercícios cronometrados que você pode agendar no calendário.",
  "Can AI build a custom metronome drill?":
    "A IA consegue criar um exercício de metrônomo sob medida?",
  "Yes. Describe the drill in the Library, such as a metronome at 80 BPM that plays for two bars and goes silent for two bars. Select Build tool, then try it in the Workshop and ask for any changes you need.":
    "Sim. Descreva o exercício na Biblioteca, por exemplo um metrônomo a 80 BPM que toca dois compassos e fica em silêncio por dois. Escolha Criar ferramenta, experimente no Workshop e peça as mudanças que precisar.",

  // guides/glossary.ts
  "A small practice exercise that runs in the page: a metronome, an ear trainer, a play-along.":
    "Um pequeno exercício de prática que roda na página: um metrônomo, um treino de percepção, um acompanhamento.",
  Template: "Modelo",
  "A ready-made tool. Use it as it is, or press Customize to make your own copy.":
    "Uma ferramenta pronta. Use do jeito que está, ou aperte Personalizar para fazer sua própria cópia.",
  Routine: "Rotina",
  "A list of tools to practice in order, with minutes for each. Plan it on the calendar.":
    "Uma lista de ferramentas para praticar em ordem, com minutos para cada uma. Planeje no calendário.",
  Drill: "Exercício",
  "One step of a routine: a tool, how long to practice it and, if you like, a goal and preset settings.":
    "Um passo de uma rotina: uma ferramenta, por quanto tempo praticá-la e, se quiser, uma meta e configurações predefinidas.",
  Session: "Sessão",
  "One time through a routine. It's logged on the calendar with how long each drill took.":
    "Uma passada por uma rotina. Fica registrada no calendário com quanto tempo durou cada exercício.",
  Recap: "Resumo",
  "The summary at the end of a session: time per drill, results, and a note on where to pick up next time.":
    "O resumo no fim de uma sessão: tempo por exercício, resultados e uma anotação de onde continuar da próxima vez.",

  // templates/chord-change-minute.html
  "Count how many times you can switch cleanly between two chords in one minute. The shapes are shown on the neck or keyboard, and your best for each pair is kept so you can watch it climb.":
    "Conte quantas vezes você consegue trocar com limpeza entre dois acordes em um minuto. Os desenhos aparecem no braço ou no teclado, e seu recorde de cada par fica guardado para você ver ele subir.",
  "Start with C and G: press Start, hold C through the count-in, then change to the chord shown and tap the pad (or Space) each time it rings cleanly. Only clean changes count, so don't rush; do one minute a day on each hard pair and beat yesterday's number. Not sure a shape is right? Press Check my chord under it and strum.":
    "Comece com C e G: aperte “Start”, segure C durante a contagem, depois mude para o acorde mostrado e toque no pad (ou na barra de espaço) cada vez que ele soar limpo. Só as trocas limpas contam, então não se apresse; faça um minuto por dia em cada par difícil e supere o número de ontem. Não tem certeza de um formato? Aperte “Check my chord” embaixo dele e toque.",

  // templates/chord-play-along.html
  "Build a chord progression by pressing notes: root, kind and extension. A band plays it with you. Loop the hard bars, take it through the keys, see each chord's shape on guitar, ukulele or keyboard, or see the scale to improvise with.":
    "Monte uma progressão de acordes pressionando notas: fundamental, tipo e extensão. Uma banda toca junto com você. Repita em loop os compassos difíceis, passe por todas as tonalidades, veja o desenho de cada acorde no violão, no ukulele ou no teclado, ou veja a escala para improvisar.",
  "Press a note to add the next chord, then choose its kind, an extension such as 7 or 9, and another bass note if you want one. Press a chord in the chart to change it. Or pick a ready-made progression. Then press Play: the band counts you in, and you see each chord and the one after it. Press Loop bars, then the first and last bar of a hard spot, to repeat just that. Show puts each chord's shape, or the scale to improvise with, on an instrument. Type takes chords as text, and full charts with bars, sections and repeats (| Dm7 | G7 | Cmaj7 |). Settings has the bass line, the key changes, a tempo that climbs each time through a loop, and reading for a B♭, E♭ or F instrument.":
    "Pressione uma nota para adicionar o próximo acorde e depois escolha o tipo dele, uma extensão como 7 ou 9 e, se quiser, outra nota no baixo. Pressione um acorde na cifra para mudá-lo. Ou escolha uma progressão pronta. Depois pressione “Play”: a banda faz a contagem e você vê cada acorde e o seguinte. Pressione “Loop bars” e depois o primeiro e o último compasso de um trecho difícil para repetir só isso. “Show” coloca o desenho de cada acorde, ou a escala para improvisar, em um instrumento. “Type” aceita acordes como texto e cifras completas com compassos, seções e repetições (| Dm7 | G7 | Cmaj7 |). “Settings” tem a linha de baixo, as mudanças de tom, um andamento que sobe a cada volta do loop e a leitura para um instrumento em B♭, E♭ ou F.",

  // templates/chromatic-tuner.html
  "Tune any instrument, from guitar to horn in F, and read each note in cents, or play long tones against a steady drone with a fifth, third or chord tuned pure. Time a long tone in tune, or map how sharp or flat and how steady you hold each note.":
    "Afine qualquer instrumento, do violão à trompa em Fá, e leia cada nota em cents, ou toque notas longas sobre um bordão fixo com uma quinta, uma terça ou um acorde afinados puros. Cronometre por quanto tempo uma nota longa fica afinada, ou veja o quanto você segura cada nota alta ou baixa, e com que estabilidade.",
  "Pick Tuner or Drone at the top. Tuner: press Start listening and play one note; pick your instrument so the tuner locks to the nearest string, or leave it on Chromatic. Green means in tune. Turn on Hold a note to time a long tone and beat your best hold. Drone: start the drone and play long notes against it. When you're slightly out of tune you hear a slow pulsing (beating); adjust until it disappears. Added notes are tuned pure, so match your thirds to the drone. Turn on the long-tone timer to pace long tones, or Measure my notes (with headphones) to see, note by note, whether you sit sharp or flat and how steady you are. The A4 reference is shared; each keeps its own other settings.":
    "Escolha “Tuner” ou “Drone” no topo. “Tuner”: aperte “Start listening” e toque uma nota; escolha seu instrumento para o afinador travar na corda mais próxima, ou deixe em “Chromatic”. Verde significa afinado. Ligue “Hold a note” para cronometrar uma nota longa e bater seu recorde. “Drone”: inicie o bordão e toque notas longas sobre ele. Quando você está um pouco desafinado, ouve uma pulsação lenta (batimento); ajuste até ela sumir. As notas adicionadas são afinadas puras, então ajuste suas terças ao bordão. Ligue o cronômetro de notas longas para ditar o ritmo delas, ou “Measure my notes” (com fones) para ver, nota por nota, se você fica alto ou baixo e o quanto é estável. A referência do A4 é compartilhada; cada um mantém suas outras configurações.",

  // templates/fretboard-shapes.html
  "Learn the guitar, bass, ukulele or banjo neck: name the note, interval or chord the marked frets make, or find a named note string by string by tapping it or playing it on your instrument.":
    "Aprenda o braço do violão, do baixo, do ukulele ou do banjo: diga a nota, o intervalo ou o acorde que as casas marcadas formam, ou encontre uma nota pedida corda por corda, tocando na tela ou no seu instrumento.",
  "Pick Shapes or Find notes at the top. Shapes: look at the marked frets (press Play to hear them) and name the note, the interval from the lower note to the higher, or the chord's root and then its kind. Tick the ones you want to practise; a shape you miss comes back soon, and there's a 60-second challenge. Find notes: Name it asks for the marked fret's name; Find it asks you to tap a named note on a string, or press Listen and play it. Choose the strings under Settings; the strings you miss come up more often.":
    "Escolha “Shapes” ou “Find notes” no topo. “Shapes”: olhe as casas marcadas (aperte “Play” para ouvi-las) e diga a nota, o intervalo da nota mais grave para a mais aguda, ou a fundamental do acorde e depois o tipo. Marque os que quiser praticar; um formato que você erra volta logo, e há um desafio de 60 segundos. “Find notes”: “Name it” pede o nome da casa marcada; “Find it” pede que você toque uma nota numa corda, ou aperte “Listen” e toque-a. Escolha as cordas em “Settings”; as cordas que você erra aparecem com mais frequência.",

  // templates/gap-click-ramp.html
  "Three timing drills: a click that drops out for a few bars, a click that moves to the offbeats, and one phrase at three shuffled tempos. Tap or play along and see whether you rushed or dragged.":
    "Três exercícios de tempo: um clique que some por alguns compassos, um clique que vai para os contratempos e uma frase em três andamentos embaralhados. Toque junto ou bata no ritmo e veja se você correu ou atrasou.",
  "Pick Silent bars, Offbeats or Tempo switch at the top. Silent bars: press Play and tap the beat (or press Space) through the clicks and the silent bars; after each cycle you see whether you rushed or dragged and how far off you were when the click came back. Tap a beat dot to accent or silence it; more is under Settings, including silent bars at random. Offbeats: play quarter notes while the click moves to the &, e and a; a quiet wood click marks the beat in the first bar of each. Tempo switch: each attempt picks one of three tempos around your target and counts you in for a bar; play your phrase, then mark it Clean or Needs work. Each drill keeps its own tempo and settings.":
    "Escolha “Silent bars”, “Offbeats” ou “Tempo switch” no topo. “Silent bars”: aperte “Play” e marque o pulso (ou aperte a barra de espaço) durante os cliques e os compassos em silêncio; depois de cada ciclo você vê se correu ou arrastou e o quanto estava fora quando o clique voltou. Toque num ponto de tempo para acentuá-lo ou silenciá-lo; há mais em “Settings”, incluindo compassos em silêncio aleatórios. “Offbeats”: toque semínimas enquanto o clique vai para o “e”, o “i” e o “a”; um clique suave de madeira marca o tempo no primeiro compasso de cada um. “Tempo switch”: cada tentativa escolhe um de três andamentos em torno do seu alvo e faz a contagem de um compasso; toque sua frase e marque “Clean” ou “Needs work”. Cada exercício guarda seu próprio andamento e suas configurações.",

  // templates/groove-pads.html
  "A drum machine to practice along with. Start from one of 14 grooves (rock, funk, disco, reggae, samba, Motown and more), make it 1, 2 or 4 bars long, edit it, add swing, and let the band drop out for a few bars to check your inner time.":
    "Uma bateria eletrônica para praticar junto. Comece com um de 14 grooves (rock, funk, disco, reggae, samba, Motown e mais), deixe-o com 1, 2 ou 4 compassos, edite, adicione swing e deixe a banda parar por alguns compassos para testar seu tempo interno.",
  "Press Play and play along. Press a step to turn it on, accent it, or turn it off; your pattern saves itself. Choose 2 or 4 bars to make the pattern longer: the new bars start as copies, so change the ones you like. Pick a bar to see its steps, or tick Follow to see the bar that is playing. You can undo a groove load until you change a step. To test your time, let the band drop out for a few bars: keep pressing Tap the beat, and when it comes back you see how far you drifted. Settings copies one bar to all the others, and saves four bars as MIDI or audio.":
    "Aperte “Play” e toque junto. Aperte um passo para ligar, acentuar ou desligar; seu padrão é salvo sozinho. Escolha 2 ou 4 compassos para deixá-lo mais longo: os novos começam como cópias, então mude os que quiser. Escolha um compasso para ver seus passos, ou marque “Follow” para ver o que está tocando. Você pode desfazer o carregamento de um groove até mudar um passo. Para testar seu tempo, deixe a banda parar por alguns compassos: continue apertando “Tap the beat” e, quando ela voltar, você vê quanto se desviou. “Settings” copia um compasso para todos os outros e salva quatro compassos em MIDI ou áudio.",

  // templates/interval-ear.html
  "Train your ear four ways: name an interval, a chord's quality, a scale or mode, or a chord progression a band loops. Each keeps your accuracy and asks the ones you miss more often.":
    "Treine o ouvido de quatro jeitos: diga um intervalo, o tipo de um acorde, uma escala ou um modo, ou uma progressão de acordes que uma banda repete em loop. Cada um guarda sua precisão e pergunta com mais frequência o que você erra.",
  "Pick Intervals, Chords, Scales or Progressions at the top. Press Start (Play for Progressions), listen, and name what you hear; keys 1–9 work too, and Replay plays it again. After you answer, tap any other answer to hear it and compare. Intervals: start with the perfect ones, going up. Chords: begin with major and minor, broken then block, then add the rest. Scales: begin with major, Dorian and Mixolydian over the drone and listen for the note that changes. Progressions: stay on one style until you name ten in a row, and listen to the bass first. Each mode keeps its own scores; the ones you miss come up more often.":
    "Escolha “Intervals”, “Chords”, “Scales” ou “Progressions” no topo. Aperte “Start” (“Play” em “Progressions”), ouça e diga o que você ouviu; as teclas 1–9 também funcionam, e “Replay” toca de novo. Depois de responder, toque em qualquer outra resposta para ouvi-la e comparar. “Intervals”: comece pelos justos, ascendentes. “Chords”: comece com maior e menor, arpejados e depois em bloco, e então acrescente o resto. “Scales”: comece com maior, dórica e mixolídia sobre o bordão e ouça a nota que muda. “Progressions”: fique num estilo até acertar dez seguidas, e ouça primeiro o baixo. Cada modo guarda suas próprias pontuações; as que você erra aparecem com mais frequência.",

  // templates/key-signature-reader.html
  "Name the key a signature on the staff stands for, or write the signature for a key with sharps and flats in the right order and place. Major, minor or both, any clef, untimed or as a challenge.":
    "Diga a tonalidade que uma armadura na pauta indica, ou escreva a armadura de uma tonalidade com os sustenidos e bemóis na ordem e no lugar certos. Maior, menor ou ambas, qualquer clave, sem tempo ou como desafio.",
  "Choose the clef and which keys to practice. Name the key: with sharps, the major key is a half step above the last sharp; with flats, it's the second-to-last flat (one flat is F major). The relative minor is a minor 3rd below the major. You can type the letter, then # or - for a sharp or flat. Challenge is as many as you can name in 60 seconds. Write the signature: tap the staff to place each sharp or flat in the order you'd write it, then press Check. Keys you miss come back until you know them.":
    "Escolha a clave e quais tonalidades praticar. “Name the key”: com sustenidos, a tonalidade maior fica meio tom acima do último sustenido; com bemóis, é o penúltimo bemol (um bemol é F maior). A relativa menor fica uma terça menor abaixo da maior. Você pode digitar a letra e depois # ou - para sustenido ou bemol. “Challenge”: quantas você conseguir nomear em 60 segundos. “Write the signature”: toque na pauta para colocar cada sustenido ou bemol na ordem em que você o escreveria e aperte “Check”. As tonalidades que você errar voltam até você saber.",

  // templates/keyboard-shapes.html
  "Keys light up on the piano and you name what they make: an interval, a scale or a chord. Or turn it round and build the interval or chord on the keys yourself, by tapping or on a MIDI keyboard.":
    "Teclas do piano acendem e você diz o que elas formam: um intervalo, uma escala ou um acorde. Ou ao contrário: monte você mesmo o intervalo ou o acorde nas teclas, tocando na tela ou num teclado MIDI.",
  "Name it: look at the lit keys (press Play to hear them), pick the root, then the kind of interval, scale or chord. Build it: press the keys for what's asked, then Check (held on a MIDI keyboard or the computer keys, a chord is checked as soon as you hold enough notes). Start with a few shapes and widen the list as they get easy; the ones you miss come back more often. Try the 60-second challenge and beat your best.":
    "“Name it”: olhe as teclas acesas (aperte “Play” para ouvi-las), escolha a fundamental e depois o tipo de intervalo, escala ou acorde. “Build it”: aperte as teclas do que foi pedido e depois “Check” (segurando num teclado MIDI ou nas teclas do computador, um acorde é conferido assim que você segura notas suficientes). Comece com poucos formatos e amplie a lista conforme ficarem fáceis; os que você erra voltam com mais frequência. Experimente o desafio de 60 segundos e bata seu recorde.",

  // templates/looper.html
  "A looper like a pedal on the floor: loop to a click, or just start playing and it starts with you. Record a microphone, an audio interface, a MIDI keyboard or an audio file, stack overdubs, and save the mix as a WAV.":
    "Um looper como um pedal no chão: grave em loop com um clique, ou simplesmente comece a tocar e ele começa junto. Grave um microfone, uma interface de áudio, um teclado MIDI ou um arquivo de áudio, empilhe overdubs e salve a mixagem como WAV.",
  "Press Record, play after the count-in, and the loop closes by itself and stops: press Play to hear it. Press Overdub to add a layer: it counts you in with the click alone, then plays the loop from the top while you record one pass, and carries on playing every layer. Or choose Free to loop from your first note (it stops by itself after 3 seconds of quiet, or press again). Wear headphones so overdubs don't record the loop again, and say so under Settings to keep the click on while you record. An audio interface, MIDI keyboard or audio file goes under Input.":
    "Aperte “Record”, toque depois da contagem, e o loop se fecha e para sozinho: aperte “Play” para ouvi-lo. Aperte “Overdub” para adicionar uma camada: ele faz a contagem só com o clique, depois toca o loop desde o início enquanto você grava uma passada, e continua tocando todas as camadas. Ou escolha “Free” para fazer o loop a partir da sua primeira nota (ele para sozinho depois de 3 segundos de silêncio, ou aperte de novo). Use fones para que os overdubs não gravem o loop de novo, e indique isso em “Settings” para manter o clique enquanto grava. Uma interface de áudio, um teclado MIDI ou um arquivo de áudio ficam em “Input”.",

  // templates/note-reader.html
  "Read the staff four ways: find single notes on the keyboard, a MIDI keyboard or your instrument; name an interval; name a written scale's tonic and type; or name a chord's root, quality and inversion. Any clef, untimed or against the clock.":
    "Leia a pauta de quatro jeitos: encontre notas soltas no teclado, num teclado MIDI ou no seu instrumento; diga um intervalo; diga a tônica e o tipo de uma escala escrita; ou diga a fundamental, o tipo e a inversão de um acorde. Qualquer clave, sem tempo ou contra o relógio.",
  "Pick Notes, Intervals, Scales or Chords at the top, then the clef and what to read. Notes: play the key that matches the note; any octave counts. Intervals: count the letter names for the number, then the half steps for the quality. Scales: the first note is the tonic; where the half steps fall gives the type. Chords: stack the notes in thirds to find the root. Keys 1–9 answer too. Race and Challenge time 20 questions and keep your best. Settings has the rest: in Notes, a MIDI keyboard or the microphone.":
    "Escolha “Notes”, “Intervals”, “Scales” ou “Chords” no topo, e depois a clave e o que ler. “Notes”: toque a tecla que corresponde à nota; qualquer oitava vale. “Intervals”: conte os nomes das notas para o número, depois os semitons para a qualidade. “Scales”: a primeira nota é a tônica; onde caem os semitons indica o tipo. “Chords”: empilhe as notas em terças para achar a fundamental. As teclas 1–9 também respondem. “Race” e “Challenge” cronometram 20 perguntas e guardam seu recorde. “Settings” tem o resto: em “Notes”, um teclado MIDI ou o microfone.",

  // templates/polyrhythm-trainer.html
  "Two voices play a polyrhythm such as 3 against 2 or 4 against 3. Mute one and play it yourself, or play both with two hands, tapping or clapping into the microphone, and every note is scored early or late.":
    "Duas vozes tocam uma polirritmia como 3 contra 2 ou 4 contra 3. Silencie uma e toque você mesmo, ou toque as duas com as duas mãos, batendo na tela ou batendo palmas no microfone, e cada nota é avaliada como adiantada ou atrasada.",
  "Press play and listen to one cycle of 3 against 2, then play the low voice yourself while the tool plays the high one. On a phone, clap or play into the microphone; on a computer, tap the pad or Space. Switch to the high voice, or both (F with your left hand for high, J with your right for low). The choices at the top say which voice you play and how. Each clap counts for the nearest note, the tool's own notes coming back through the speaker are ignored, and headphones make it surest. Score 90 or more for a few cycles, then raise the tempo.":
    "Aperte play e ouça um ciclo de 3 contra 2, depois toque você a voz grave enquanto a ferramenta toca a aguda. No telefone, bata palmas ou toque no microfone; no computador, toque o pad ou a barra de espaço. Mude para a voz aguda, ou para as duas (F com a mão esquerda para a aguda, J com a direita para a grave). As escolhas no alto dizem qual voz você toca e como. Cada palma conta para a nota mais próxima, as notas da própria ferramenta que voltam pelo alto-falante são ignoradas, e com fones é mais garantido. Faça 90 ou mais por alguns ciclos e depois aumente o andamento.",

  // templates/practice-randomizer.html
  "Roll a chord progression that moves like a song, a one-bar rhythm to play it with, and a short lick in the key. Lock any chord and roll the rest.":
    "Sorteie uma progressão de acordes que anda como uma música, um ritmo de um compasso para tocá-la e um lick curto na tonalidade. Trave o acorde que quiser e sorteie o resto de novo.",
  "Press Play (or Space) and strum, clap or comp the rhythm while the chords go by; press Roll (or R) for a new progression, rhythm and lick. Tap Lock on a chord to keep it when you roll. For more of a stretch, change Chords to sevenths or a few from outside the key.":
    "Aperte “Play” (ou a barra de espaço) e toque, bata palmas ou acompanhe o ritmo enquanto os acordes passam; aperte “Roll” (ou R) para uma nova progressão, ritmo e lick. Toque em “Lock” num acorde para mantê-lo quando sortear de novo. Para um desafio maior, mude “Chords” para tétrades ou para alguns de fora da tonalidade.",

  // templates/rhythm-reading.html
  "Read rhythms and tap, clap or play them with the click: practice one bar until it's clean, or sight-read a fresh four-bar passage in one take. Every note is scored early or late in milliseconds, and you can hear your timing back.":
    "Leia ritmos e toque, bata palmas ou bata na tela junto com o clique: pratique um compasso até ficar limpo, ou leia à primeira vista um trecho novo de quatro compassos em um só take. Cada nota é avaliada como adiantada ou atrasada em milissegundos, e você pode ouvir seu tempo de volta.",
  "Press Play: after a bar of count-in the rhythm plays once as a warm-up. Tap along with it, then keep tapping for four bars, which are scored; tap the pad, or Space, F or J on a computer (two hands, if you like). A green circle around a written note means you got it; a dot shows a note that landed early (left) or late (right). When the circles come easily, raise the tempo. Your latest take stays on screen, and Earlier takes keeps the ones before it. The choices at the top set a harder level, the microphone instead of taps, and sight-reading: four new bars in one take, or a passage you import from MusicXML above the tool.":
    "Aperte “Play”: depois de um compasso de contagem, o ritmo toca uma vez como aquecimento. Toque junto com ele e depois continue por quatro compassos, que são pontuados; toque no pad, ou na barra de espaço, F ou J num computador (com as duas mãos, se quiser). Um círculo verde em volta de uma nota escrita significa que você acertou; um ponto mostra uma nota que caiu adiantada (à esquerda) ou atrasada (à direita). Quando os círculos saírem com facilidade, aumente o andamento. Sua última take fica na tela, e as anteriores ficam em “Earlier takes”. As escolhas no alto definem um nível mais difícil, o microfone no lugar dos toques e a leitura à primeira vista: quatro compassos novos numa só take, ou um trecho que você importar de MusicXML acima da ferramenta.",

  // templates/score-player.html
  "Open a MusicXML score from MuseScore, Sibelius, Finale or Dorico and play along: the notes light up as they sound, and you can slow it down, loop the bars you tap, and silence a part or a hand to play it yourself.":
    "Abra uma partitura MusicXML do MuseScore, Sibelius, Finale ou Dorico e toque junto: as notas acendem quando soam, e você pode desacelerar, repetir os compassos em que tocar na tela e silenciar uma parte ou uma mão para tocá-la você mesmo.",
  "Press Open a score and choose a .musicxml or .mxl file (in MuseScore: File, Export, MusicXML), or press Try a sample and pick one. Play, Stop and the speed are under the music; drag the slider to start from another bar, or press Pick start bar and tap that bar on the music. Press Loop bars, then tap the first and the last bar of the passage; Play once plays it a single time. Scroll the music to look ahead while it plays, and press Back to playing to follow it again. Under Hear, switch off the part or hand you want to play yourself. Tap a stave to see it on its own while everything still plays. Settings has the count-in, a click, a little faster each loop, the note size, and Wait for me, which holds the music until you play each note on a MIDI keyboard; after a run with wrong notes it offers to loop the bars you slipped on. Every score you open is kept under Your scores with its own speed and loop.":
    "Pressione “Open a score” e escolha um arquivo .musicxml ou .mxl (no MuseScore: File, Export, MusicXML), ou pressione “Try a sample” e escolha uma peça. “Play”, “Stop” e a velocidade ficam abaixo da música; arraste o controle para começar em outro compasso, ou pressione “Pick start bar” e toque nesse compasso na partitura. Pressione “Loop bars” e toque no primeiro e no último compasso do trecho; “Play once” toca o trecho uma única vez. Role a partitura para olhar adiante enquanto ela toca e pressione “Back to playing” para voltar a acompanhá-la. Em “Hear”, desligue a parte ou a mão que você quer tocar. Toque em uma pauta para vê-la sozinha enquanto tudo continua soando. “Settings” tem a contagem inicial, o clique, um pouco mais rápido a cada volta, o tamanho das notas e “Wait for me”, que espera você tocar cada nota em um teclado MIDI; depois de uma passagem com notas erradas, oferece repetir os compassos em que você errou. Cada partitura aberta fica em “Your scores” com sua própria velocidade e seu loop.",

  // templates/sight-reading-listen.html
  "Play from the music on your instrument or voice. Tunes: a short tune with a metronome, each note turning green as you play it right. Wait for me: the music waits until you play the right note, one hand or both.":
    "Toque a partitura no seu instrumento ou com a voz. Tunes: uma melodia curta com metrônomo, e cada nota fica verde quando você a toca certo. Wait for me: a música espera até você tocar a nota certa, com uma mão ou as duas.",
  "Tunes: pick a tune and read it through, then press Start and play it with the metronome after a bar of count-in. Each note turns green when right, amber when early, late or in another octave, red when wrong or missed. If it needs work you hear how it goes, then try again, or loop the bars you slipped on slower. No microphone or MIDI keyboard? Set Play with to Keys on screen and play it at your own pace: only the notes count. Wait for me: press Start and play each lit note, on your instrument or the keys on screen; the music waits for the right one while the other hand plays itself. The microphone hears one note at a time, and headphones help. An excerpt from a score you imported can be the music.":
    "“Tunes”: escolha uma melodia e leia tudo; depois toque em “Start” e toque com o metrônomo após um compasso de contagem. Cada nota fica verde se estiver certa, âmbar se vier cedo, tarde ou em outra oitava, e vermelha se estiver errada ou faltar. Se precisar melhorar, você ouve como é e tenta de novo, ou repete mais devagar os compassos em que errou. Sem microfone nem teclado MIDI? Coloque “Play with” em “Keys on screen” e toque no seu ritmo: só as notas contam. “Wait for me”: toque em “Start” e toque cada nota iluminada, no seu instrumento ou nas teclas na tela; a música espera a nota certa enquanto a outra mão toca sozinha. O microfone ouve uma nota por vez, e fones de ouvido ajudam. Um trecho de uma partitura importada também pode ser a música.",

  // templates/sing-back.html
  "Hear one note, an interval or a short melody, then sing or play it back. The microphone checks every note within the tolerance you choose, shows how many cents off each one was, and the level moves up or down with you.":
    "Ouça uma nota, um intervalo ou uma melodia curta, depois cante ou toque de volta. O microfone confere cada nota dentro da tolerância que você escolher, mostra quantos cents cada uma ficou fora, e o nível sobe ou desce com você.",
  "Pick what to sing back (start with One note) and press Start. Listen, then sing or play it back, holding each note for about half a second; any octave counts. Headphones help, so the microphone hears only you.":
    "Escolha o que cantar de volta (comece com “One note”) e aperte “Start”. Ouça, depois cante ou toque de volta, segurando cada nota por cerca de meio segundo; qualquer oitava vale. Fones ajudam, para que o microfone ouça só você.",

  // templates/song-studio.html
  "Open a song you have, or record one, and get it written down: its chords bar by bar, a lead sheet and a full score, with its key, tempo and sections. Separate the instruments to hear any part alone. Slow it down, loop any bars, change the key, and save as PDF, MusicXML or MIDI.":
    "Abra uma música que você tem, ou grave uma, e receba a música escrita: os acordes compasso a compasso, uma partitura de melodia e cifra e uma partitura completa, com a tonalidade, o andamento e as seções. Separe os instrumentos para ouvir qualquer parte sozinha. Deixe mais lenta, repita em loop os compassos que quiser, mude a tonalidade e salve como PDF, MusicXML ou MIDI.",
  "Press Open a song and choose a file, press Record yourself, or pick a saved recording. Song Studio listens and writes the song down: the chords first, then the notes, and the full score opens when it is ready. Chords follows the song bar by bar: press a bar to jump there or scroll to read ahead. Lead sheet is the melody with the chords above. For a full score with every instrument on its own staff, drums too, press Separate the instruments; in Stems each instrument has its own track to Solo, Mute or Save. Speed slows the song without changing its pitch, Key moves it to another key, and Loop repeats the bars from the one you press. A computer can't always tell 60 beats a minute from 120, or where a bar starts: Fix timing corrects that in one press, and the fix is kept for that song. Save gives a PDF, MusicXML or MIDI. Settings has the title, simpler chord names, a capo, the paper size and every player control. Chords and notes are estimates: check them by ear.":
    "Aperte “Open a song” e escolha um arquivo, aperte “Record yourself” ou escolha uma gravação salva. O Song Studio escuta e escreve a música: primeiro os acordes, depois as notas, e a partitura completa abre quando fica pronta. “Chords” acompanha a música compasso a compasso: toque num compasso para ir até ele, ou role para ler adiante. “Lead sheet” é a melodia com os acordes em cima. Para uma partitura completa com cada instrumento na sua própria pauta, a bateria também, aperte “Separate the instruments”; em “Stems” cada instrumento tem a sua própria faixa para “Solo”, “Mute” ou “Save”. “Speed” deixa a música mais lenta sem mudar a altura, “Key” passa para outra tonalidade e “Loop” repete os compassos a partir do que você tocar. Um computador nem sempre distingue 60 batidas por minuto de 120, ou onde começa um compasso: “Fix timing” corrige isso num toque, e a correção fica guardada para essa música. “Save” gera um PDF, MusicXML ou MIDI. “Settings” tem o título, nomes de acordes mais simples, um capotraste, o tamanho do papel e todos os controles do player. Acordes e notas são estimativas: confira de ouvido.",

  // templates/staff-paper.html
  "Make printable manuscript paper and save it as a PDF: plain staves or staves with a clef, piano grand staves, guitar staff with tab, tab alone, or drum and percussion staves, in the page size, staff size and spacing you want.":
    "Crie papel pautado para imprimir e salve como PDF: pautas simples ou com clave, sistemas de piano, pauta de violão com tablatura, só tablatura, ou pautas de bateria e percussão, no tamanho de página, tamanho de pauta e espaçamento que você quiser.",
  'Pick the paper, how many staves and how big; the preview shows the page as it will print. Add a title, name and date lines or bar lines if you like, then press Save PDF and print it at actual size (100%), not "fit to page".':
    "Escolha o papel, quantas pautas e de que tamanho; a prévia mostra a página como ela será impressa. Adicione um título, linhas para nome e data ou barras de compasso, se quiser, depois aperte “Save PDF” e imprima em tamanho real (100%), não “ajustar à página”.",

  // templates/staff-writer.html
  "Write notes, intervals, scales and chords on the staff, spelled the way they're written: D♯ is not E♭. A wrong answer shows the right one beside yours, and you can hear both.":
    "Escreva notas, intervalos, escalas e acordes na pauta, com a grafia certa: D♯ não é E♭. Uma resposta errada mostra a certa ao lado da sua, e você pode ouvir as duas.",
  "Pick Note, Interval, Scale or Chord, read what to write, tap it onto the staff (or type letters, # and - for sharps and flats) and press Check or Enter. Spelling counts: a note that sounds right but is spelled another way is wrong. The ones you miss come back more often; Challenge times a set of questions and keeps your best.":
    "Escolha “Note”, “Interval”, “Scale” ou “Chord”, leia o que escrever, toque na pauta para escrever (ou digite letras, # e - para sustenidos e bemóis) e aperte “Check” ou Enter. A grafia conta: uma nota que soa certa mas está escrita de outro jeito está errada. As que você erra voltam com mais frequência; “Challenge” cronometra uma série de perguntas e guarda seu recorde.",

  // templates/standard-metronome.html
  "An everyday metronome with everything in view: any tempo, time signatures from 1/4 to 12/8, eighths, triplets or sixteenths, and a tap on any beat to accent or silence it. Let it go silent for a few bars to test your time, speed up as you play, or click a groove.":
    "Um metrônomo do dia a dia com tudo à vista: qualquer andamento, fórmulas de compasso de 1/4 a 12/8, colcheias, tercinas ou semicolcheias, e um toque em qualquer tempo para acentuá-lo ou silenciá-lo. Deixe-o ficar mudo por alguns compassos para testar seu tempo, deixe-o acelerar enquanto você toca, ou use um groove como clique.",
  "Set the tempo with − / +, the slider, the number or Tap tempo, then press Play. Tap a dot to make that beat an accent, silent or normal. Go silent drops the click for whole bars, or for beats at random: keep playing, and hear whether you are still together when it comes back. Speed up raises the tempo every few bars until it reaches yours, and puts it back when you stop. Pattern clicks a groove in place of plain beats; to make your own, open Settings. In 2/2 the tempo counts half notes; in 6/8, 9/8 and 12/8 it counts dotted quarters; in 3/8, 5/8 and 7/8 it counts eighths.":
    "Defina o andamento com − / +, o controle deslizante, o número ou “Tap tempo”, depois aperte “Play”. Toque num ponto para deixar aquele tempo acentuado, silencioso ou normal. “Go silent” tira o clique por compassos inteiros, ou por tempos aleatórios: continue tocando e ouça se vocês ainda estão juntos quando ele volta. “Speed up” aumenta o andamento a cada poucos compassos até chegar ao seu, e o devolve quando você para. “Pattern” faz soar um groove no lugar dos tempos simples; para criar o seu, abra “Settings”. Em 2/2 o andamento conta mínimas; em 6/8, 9/8 e 12/8 conta semínimas pontuadas; em 3/8, 5/8 e 7/8 conta colcheias.",

  // templates/tab-riff-trainer.html
  "Learn a guitar or bass riff from tab: pick one, open your own file, or write one by pressing the notes on the neck. Loop the bars you need and let it speed up as you get it clean.":
    "Aprenda um riff de guitarra ou baixo pela tablatura: escolha um, abra seu próprio arquivo ou escreva um pressionando as notas no braço. Repita os compassos de que precisa e deixe acelerar quando sair limpo.",
  "Pick a riff and press Start: after a one-bar count-in each note falls onto its string and fret while the tab lights up. Tap a bar to loop it, tap another to loop the bars between, and choose a Speed up to raise the tempo as it loops. To write a riff, press Write my own, choose a note length and press the notes on the neck: each press adds the next note. Press a note in the tab to change its length, its fret or how it's played, or to delete it. Open a file takes Guitar Pro, MusicXML and text tab.":
    "Escolha um riff e aperte “Start”: após um compasso de contagem, cada nota cai na sua corda e casa enquanto a tablatura acende. Toque em um compasso para repeti-lo, toque em outro para repetir os que ficam entre eles e escolha um “Speed up” para o andamento subir a cada repetição. Para escrever um riff, aperte “Write my own”, escolha uma duração e pressione as notas no braço: cada toque adiciona a próxima nota. Pressione uma nota na tablatura para mudar a duração, a casa ou o jeito de tocar, ou para apagá-la. “Open a file” aceita Guitar Pro, MusicXML e tablatura em texto.",

  // templates/theory-calculator.html
  "Press the notes you're playing on a keyboard, guitar, bass or staff and see what they are: the chord, interval or scale, and the keys they belong to. Or pick a chord, scale, interval or Roman numeral and see where its notes lie on your instrument. Play it to hear it.":
    "Pressione as notas que você está tocando em um teclado, violão, baixo ou pauta e veja o que são: o acorde, o intervalo ou a escala, e os tons a que pertencem. Ou escolha um acorde, uma escala, um intervalo ou um numeral romano e veja onde ficam as notas no seu instrumento. Toque para ouvir.",
  "Name it: press some keys or frets (press one again to take it off) and read what they make. A guitar takes one note per string. Leave the key on Any to see every key the chord belongs to, or pick one to see the chord's job there and the chords that go with it. Find it: choose a chord, scale, interval or Roman numeral to see and hear its notes on your instrument. Use Staff, or type the notes, for written music, where F♯ and G♭ are different notes.":
    "“Name it”: pressione algumas teclas ou casas (pressione de novo para tirar a nota) e leia o que elas formam. O violão aceita uma nota por corda. Deixe o tom em “Any” para ver todos os tons que contêm o acorde, ou escolha um para ver a função dele ali e os acordes que combinam. “Find it”: escolha um acorde, uma escala, um intervalo ou um numeral romano para ver e ouvir as notas no seu instrumento. Use “Staff”, ou digite as notas, para música escrita, em que F♯ e G♭ são notas diferentes.",

  // templates/trade-fours.html
  "Trade phrases with a virtual bandmate over a band. It plays, then it's your turn: echo its rhythm, echo its notes, or answer with your own. Each trade is scored.":
    "Troque frases com um parceiro virtual sobre uma banda. Ele toca e depois é a sua vez: repita o ritmo, repita as notas ou responda com a sua ideia. Cada troca recebe uma pontuação.",
  "Choose what you do at the top, then press Start. The bandmate plays a phrase, then you get the same number of bars. The card says whose turn it is and counts you in. Echo the rhythm: tap or clap back exactly what you heard. Echo the notes: play the melody back on your instrument; it starts on the note you choose, and any octave counts. Your own answer: play any rhythm that stays in time. Start with 1 bar and Easy, then make the phrases longer or harder. 4 bars is trading fours, 8 is trading eights. With the microphone, wear headphones so it hears only you.":
    "Escolha em cima o que você faz e aperte “Start”. O parceiro toca uma frase e depois você tem o mesmo número de compassos. O cartão diz de quem é a vez e conta a sua entrada. “Echo the rhythm”: toque ou bata palmas exatamente como ouviu. “Echo the notes”: toque a melodia no seu instrumento; ela começa na nota que você escolher e qualquer oitava vale. “Your own answer”: toque qualquer ritmo que fique no tempo. Comece com 1 compasso e “Easy”, depois deixe as frases mais longas ou difíceis. 4 compassos é trading fours, 8 é trading eights. Com o microfone, use fones para que ele ouça só você.",

  // templates/video-loop-practice.html
  "Play it, get the chords: record yourself or open a song and get a chord chart with the key and tempo. Or loop a passage of a YouTube, TikTok or Facebook video or your own recording, count clean reps, speed up each pass and mark the phrases.":
    "Toque e veja os acordes: grave você mesmo ou abra uma música e receba uma cifra com a tonalidade e o andamento. Ou repita em loop um trecho de um vídeo do YouTube, TikTok ou Facebook ou da sua própria gravação, conte as repetições limpas, acelere a cada passada e marque as frases.",
  'Pick Online video or My recording at the top. My recording: press Record yourself and play, or open a song, solo or lesson from your device. When you stop recording the chords come by themselves; for a file press Find the chords. You get a chart, four bars a row, with the key and tempo; where it\'s unsure it says "C or Am?" and a tap picks the one you hear. Copy chart, or open it in Chord Play-Along. Drag across the waveform for a passage, add a marker at each phrase, and press Play to loop it slowed down; Speed up each pass gets a little faster every time. The − and + beside Loop move its start and end a little; on a computer, [ and ] set them where it is playing, the arrows skip 2 s, M adds a marker and 1 to 9 loop a phrase. Online video: paste a YouTube, TikTok or Facebook link and it loads above, or type a song and press Search YouTube. Set the passage with Mark start and Mark end and press Clean rep (or Space) each time you get it right. Each keeps its own settings.':
    "Escolha “Online video” ou “My recording” no topo. “My recording”: aperte “Record yourself” e toque, ou abra uma música, um solo ou uma aula do seu aparelho. Quando você para de gravar, os acordes aparecem sozinhos; para um arquivo, aperte “Find the chords”. Você recebe uma cifra, quatro compassos por linha, com a tonalidade e o andamento; onde não tem certeza, ela diz “C or Am?” e um toque escolhe o que você ouve. “Copy chart”, ou abra-a no Chord Play-Along. Arraste sobre a forma de onda para marcar um trecho, adicione um marcador em cada frase e aperte “Play” para repeti-lo em loop mais devagar; “Speed up each pass” fica um pouco mais rápido a cada volta. Os botões − e + ao lado de “Loop” movem um pouco o início e o fim; num computador, [ e ] os definem onde está tocando, as setas pulam 2 s, M adiciona um marcador e de 1 a 9 repetem uma frase. “Online video”: cole um link do YouTube, TikTok ou Facebook e ele carrega acima, ou digite uma música e aperte “Search YouTube”. Defina o trecho com “Mark start” e “Mark end” e aperte “Clean rep” (ou a barra de espaço) cada vez que acertar. Cada um guarda suas próprias configurações.",

  // templates/vocal-warm-ups.html
  "For singers: sirens, five-note scales and lip trills played in your own comfortable range, moving up a half step at a time to the top and back down.":
    "Para cantores: sirenes, escalas de cinco notas e vibração de lábios na sua própria extensão confortável, subindo meio tom de cada vez até o topo e descendo de volta.",
  "Choose your voice, or press Find my range and sing an easy low note, then an easy high one. Pick an exercise and press Start: you hear the key and the pattern, then sing it back, or sing along with the piano. The key moves up a half step each time to the top of your range, then back down. The arrows beside the key take you lower or higher. Never push: if a key feels strained, go lower or stop.":
    "Escolha sua voz, ou toque em “Find my range” e cante uma nota grave confortável, depois uma aguda confortável. Escolha um exercício e toque em “Start”: você ouve o tom e o padrão e canta em seguida, ou canta junto com o piano. O tom sobe meio tom a cada vez até o topo da sua extensão e depois desce de novo. As setas ao lado do tom levam você mais para baixo ou para cima. Nunca force: se um tom parecer cansativo, desça ou pare.",
};

export default catalog;
