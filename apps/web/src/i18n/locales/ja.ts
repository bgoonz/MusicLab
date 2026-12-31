import type { Catalog } from "../translate";

/**
 * Japanese: です・ます for sentences, short labels for buttons. Keys are the English text in the code (t, tn, msg); see docs/plans/i18n.md for the
 * glossary and style. Written by scripts/i18n.ts apply, grouped by the file that first uses each text.
 */
const catalog: Catalog = {
  // accuracy/AccuracyLink.tsx
  "How accurate is this?": "精度はどのくらい？",

  // app/AboutPage.tsx
  "About Practice Lab": "Practice Lab について",
  "Practice Lab Music turns lessons and ideas into custom music practice tools. Try a free ear trainer and learn how your data is handled.":
    "Practice Lab Music は、レッスンやアイデアをあなた専用の練習ツールに変えます。無料のイヤートレーニングを試し、データの扱いについても確認できます。",
  "About {site}": "{site} について",
  "Practice Lab Music is a set of free music practice tools: metronomes, ear trainers, tuners and rhythm drills, with no account needed.":
    "Practice Lab Music は、メトロノーム、イヤートレーニング、チューナー、リズム練習などの無料練習ツール集です。アカウントは不要です。",
  "Practice Lab Music is a set of free music practice tools that run in your browser: metronomes, ear trainers, tuners and rhythm drills, with no account needed.":
    "Practice Lab Music は、ブラウザで動く無料の練習ツール集です。メトロノーム、イヤートレーニング、チューナー、リズム練習などがあり、アカウントは不要です。",
  "Keep the ones you like, put them in a routine, and plan it on your calendar.":
    "気に入ったものを保存してルーティンにまとめ、カレンダーで計画しましょう。",
  "When you need something more specific, describe it and AI builds a practice tool made for you.":
    "もっと具体的なものが必要なときは、内容を説明すれば AI があなた専用の練習ツールを作ります。",
  "Try a two-minute drill": "2分間のドリルを試す",
  "Browse {count} free tools": "{count} 個の無料ツールを見る",
  "Build your own tool": "自分のツールを作る",
  "Start practicing": "練習を始める",
  "Each tool opens straight away, free and without signing in. Your progress is saved on this device.":
    "どのツールもすぐに開け、無料でログインも不要です。進み具合はこのデバイスに保存されます。",
  "Each tool opens straight away, free and without signing in. Your progress is saved in this browser.":
    "どのツールもすぐに開け、無料でログインも不要です。進み具合はこのブラウザに保存されます。",
  "Wondering how far to trust the tuner and the timing tools? See {accuracy}, with the measured figures and what they leave out.":
    "チューナーやタイミング系ツールをどこまで信頼できるか気になりますか？ 測定値とその限界をまとめた{accuracy}をご覧ください。",
  "how accurate Practice Lab is": "Practice Lab の精度",
  "Try one right here": "ここで試してみる",
  "This is a real Practice Lab tool, running on this page: the Ear Trainer, on intervals. Press Start, listen, and pick the interval. No account needed.":
    "これはこのページ上で動いている本物の Practice Lab ツール、音程のイヤートレーニングです。「Start」を押して聴き、音程を選んでください。アカウントは不要です。",
  "Every tool works like this. Keep the ones you like, put them in a routine with a few minutes each, and plan the routine on your calendar. [How it all fits together](/guides) · [Open it full size](/practice/interval-ear-training)":
    "どのツールもこのように使えます。気に入ったものを保存し、それぞれ数分ずつルーティンに入れて、カレンダーで計画しましょう。[全体のしくみ](/guides) · [大きく開く](/practice/interval-ear-training)",
  "What you can do": "できること",
  "**Practice with ready-made tools** from the [templates](/templates).":
    "[テンプレート](/templates)の**すぐに使えるツールで練習**できます。",
  "**Find tools other musicians made** in the [community library](/community).":
    "[コミュニティライブラリ](/community)で**ほかの演奏者が作ったツールを探せます**。",
  "**Make your own** on practicelabmusic.com: sign in with the same account and it shows up in your library here.":
    "practicelabmusic.com で**自分のツールを作れます**。同じアカウントでログインすれば、ここのライブラリに表示されます。",
  "New here? The [guides](/guides) walk through [practicing with routines](/guides/practice-routines) and [saving and sharing](/guides/save-and-share).":
    "初めての方へ：[ガイド](/guides)で[ルーティンを使った練習](/guides/practice-routines)と[保存と共有](/guides/save-and-share)を説明しています。",
  "**Build a tool** from a sentence, or start from one of the [ready-made templates](/templates).":
    "**一文からツールを作る**か、[すぐ使えるテンプレート](/templates)から始められます。",
  "**Turn a lesson into a plan.** [Paste your notes or a transcript](/lessons/new) to get clean notes and drills.":
    "**レッスンを練習計画に。** [メモや書き起こしを貼り付ける](/lessons/new)と、整理されたメモとドリルができます。",
  "**Practice on a schedule** with routines and the [practice calendar](/calendar).":
    "ルーティンと[練習カレンダー](/calendar)で**計画的に練習**できます。",
  "**Share and find tools** in the [community library](/community).":
    "[コミュニティライブラリ](/community)で**ツールを共有したり探したり**できます。",
  "New here? The [guides](/guides) walk through [building a tool](/guides/build-a-tool), [practicing with routines](/guides/practice-routines), [turning a lesson into a routine](/guides/lessons-to-routines) and [saving and sharing](/guides/save-and-share). Developers: see the [developer guide](/guides/developers).":
    "初めての方へ：[ガイド](/guides)で[ツールの作り方](/guides/build-a-tool)、[ルーティンを使った練習](/guides/practice-routines)、[レッスンをルーティンにする方法](/guides/lessons-to-routines)、[保存と共有](/guides/save-and-share)を説明しています。開発者の方は[開発者ガイド](/guides/developers)をご覧ください。",
  "See pricing": "料金を見る",
  "Browse the free practice tools": "無料の練習ツールを見る",
  "Your data": "あなたのデータ",
  "If you use your own OpenRouter key, it is encrypted in your browser.":
    "ご自身の OpenRouter キーを使う場合、キーはブラウザ内で暗号化されます。",
  "Every tool runs in a locked-down sandbox on a separate site. It can't read your key, your account or your other tools. If a tool uses the microphone, it gets pitch and timing from the app, never the raw audio.":
    "各ツールは別のサイト上の隔離された環境（サンドボックス）で動きます。キー、アカウント、ほかのツールを読み取ることはできません。マイクを使うツールも、アプリから受け取るのは音の高さとタイミングだけで、録音そのものは受け取りません。",
  "You can export or delete everything from [Settings](/settings). [Where your data goes](/guides/your-data) explains each place it's kept, and the [privacy policy](/privacy) has the details.":
    "すべてのデータは[設定](/settings)からエクスポートまたは削除できます。[データの保存先](/guides/your-data)で保存場所を説明しており、詳細は[プライバシーポリシー](/privacy)にあります。",
  "Sound credits": "音源のクレジット",
  "All are recorded samples, trimmed and re-encoded to load quickly.":
    "いずれも録音されたサンプルで、すばやく読み込めるよう短くして再エンコードしています。",
  "Score credits": "楽譜のクレジット",
  "The scores and tabs in the library (Library… beside a tool's music, and in tools that open scores) are public domain or free to share with credit:":
    "ライブラリの楽譜とタブ譜（ツールの楽譜の横にある「ライブラリ…」や、楽譜を開くツールで使えるもの）は、パブリックドメインまたはクレジット表記で自由に共有できるものです：",
  "Every file, with its source and licence: [the full list]({url}).":
    "各ファイルの出典とライセンス：[一覧]({url})。",
  "Get in touch": "お問い合わせ",
  "Questions, ideas, bugs, or a tool you wish existed: it goes straight to the person who builds Practice Lab.":
    "質問、アイデア、不具合、欲しいツールなど、すべて Practice Lab の開発者に直接届きます。",
  "This form is also the private place to report a security problem. It is emailed and is not posted on GitHub. Don't include a live key or password.":
    "このフォームは、セキュリティの問題を非公開で報告する窓口でもあります。メールで送られ、GitHub には投稿されません。有効なキーやパスワードは書かないでください。",
  "Thanks! Your message was sent. You can send another below.":
    "ありがとうございます。メッセージを送信しました。下から続けて送れます。",

  // app/Account.tsx
  "Sign in": "ログイン",
  "Saved on this device": "このデバイスに保存済み",
  "Account: {name}": "アカウント：{name}",
  "Your tools are saved to your account.": "ツールはアカウントに保存されます。",
  Settings: "設定",
  "Send feedback": "フィードバックを送る",
  Admin: "管理",
  "Sign out": "ログアウト",

  // app/AiOptions.tsx
  "Your key": "自分のキー",
  Free: "無料",
  Credits: "クレジット",
  "{count} builds left, once. It does not reset.":
    "残り {count} 回（1回限り）。リセットされません。",
  "Once per account. It does not reset.":
    "アカウントごとに1回限り。リセットされません。",
  "{count} requests left, once. It does not reset.":
    "残り {count} リクエスト（1回限り）。リセットされません。",
  "Practice Lab's model": "Practice Lab のモデル",
  Effort: "推論レベル",
  "AI options": "AI オプション",
  Options: "オプション",
  "How this request runs": "このリクエストの実行方法",
  "Who pays": "支払い方法",
  "Your OpenRouter key": "自分の OpenRouter キー",
  "Saved on this device.": "このデバイスに保存されています。",
  "This computer's key.": "このコンピューターのキーです。",
  "Not added yet.": "まだ追加されていません。",
  "Free allowance": "無料枠",
  "Then your credits are used.": "その後はクレジットを使います。",
  "Paid credits": "有料クレジット",
  "Enough for a request.": "リクエスト1回分あります。",
  "Not enough for a request.": "リクエスト1回分に足りません。",
  "Plan & billing": "プランとお支払い",
  "Server key": "サーバーのキー",
  "Add API key": "API キーを追加",
  "Free builds use {model}. The allowance is once per account. Model and effort apply when you use your key or credits.":
    "無料の作成には {model} を使います。無料枠はアカウントごとに1回限りです。モデルと推論レベルの設定は、自分のキーかクレジットを使うときに適用されます。",
  "Free AI uses Auto: it picks the model for each request, or uses {model} if it can't. The allowance is once per account. Model and effort apply when you use your key or credits.":
    "無料の AI は Auto を使います。リクエストごとにモデルを選び、選べないときは {model} を使います。無料枠はアカウントごとに1回限りです。モデルと推論レベルの設定は、自分のキーかクレジットを使うときに適用されます。",
  Plan: "計画",
  "Skipped. You can turn it back on under More.":
    "省略しています。「その他」で元に戻せます。",
  "A short plan before each new tool. Auto uses Claude Sonnet 5.5.":
    "新しいツールを作る前の短い計画です。自動では Claude Sonnet 5.5 を使います。",
  "The plan has 8 seconds. A slower model, such as Opus or Fable, may miss that, and then your tool is built without a plan.":
    "計画にかけられる時間は 8 秒です。Opus や Fable のような遅めのモデルでは間に合わないことがあり、その場合は計画なしでツールを作ります。",
  Build: "作る",
  "Planner model": "プランナーのモデル",
  Model: "モデル",
  "Auto uses Claude Sonnet 5.5, or Claude Opus 5.5 for harder requests.":
    "自動では Claude Sonnet 5.5 を、難しいリクエストには Claude Opus 5.5 を使います。",
  "Plan step": "計画の手順",
  "Plan first": "先に計画する",
  "Skip the plan": "計画を省略",
  "Skipping it is quicker and costs a little less, but the tool may miss what you meant.":
    "省略すると速くなり、費用も少し下がりますが、意図と違うツールになることがあります。",
  "Example tools": "お手本のツール",
  "Auto, up to 3": "自動（最大 3 個）",
  None: "なし",
  "Finished tools the AI learns from when it writes a new one. Fewer cost less; more give it more to go by.":
    "AI が新しいツールを書くときに参考にする完成済みのツールです。少ないほど安く、多いほど手がかりが増えます。",
  Instructions: "説明書",
  Standard: "標準",
  Shorter: "短め",
  "What the AI reads about building tools. Shorter costs a little less, but the tool may need more fixing or fit a phone less well.":
    "ツールの作り方について AI が読む内容です。短めにすると費用が少し下がりますが、直しが増えたり、スマートフォンの画面に収まりにくくなったりすることがあります。",
  "Back to the defaults": "既定に戻す",
  "This version was made with: {choices}":
    "このバージョンの作成時の設定: {choices}",
  "Auto asks Claude Opus 5.5 (low effort) which model suits each request, weighing quality, speed and cost. That short check is paid like the request.":
    "Auto は Claude Opus 5.5（推論レベル：低）に、品質・速度・コストを考えてリクエストごとに適したモデルを尋ねます。この短い確認にもリクエストと同じく料金がかかります。",
  "Credits can use the recommended models.":
    "クレジットでは推奨モデルを使えます。",
  "{choice} (default)": "{choice}（既定）",
  More: "その他",
  Skipped: "省略",

  // app/AiProgress.tsx
  "Working…": "処理中…",
  "Choose a model": "モデルを選ぶ",

  // app/AnnouncementBanner.tsx
  "Dismiss announcement": "お知らせを閉じる",

  // app/App.tsx
  "On the website | Practice Lab": "ウェブサイトで | Practice Lab",
  "On the website": "ウェブサイトで",
  "Building and editing tools isn't part of the app. Your tools and the templates are all here to practise with. [Back to the library](/).":
    "ツールの作成と編集はアプリではできません。あなたのツールとテンプレートは、すべてここで練習に使えます。[ライブラリに戻る](/)。",
  "Live lessons are on the website, practicelabmusic.com. [Back to the library](/).":
    "ライブレッスンはウェブサイト（practicelabmusic.com）で利用できます。[ライブラリに戻る](/)。",
  About: "Practice Labについて",
  Guides: "ガイド",
  Templates: "テンプレート",
  Pricing: "料金",
  "Terms of use": "利用規約",
  "Privacy policy": "プライバシーポリシー",
  "Not found | Practice Lab": "ページが見つかりません | Practice Lab",
  "Skip to content": "コンテンツへ移動",
  "Skip to the tool": "ツールへ移動",

  // app/BannerText.tsx
  Less: "閉じる",

  // app/BuildingElsewhereNotice.tsx
  "Your tool is still being built. A note will show here when it's ready, and it will be in [Your tools](/tools).":
    "ツールはまだ作成中です。完成するとここにお知らせが表示され、[マイツール](/tools)に追加されます。",

  // app/BuyCredits.tsx
  "Buy credits": "クレジットを購入",
  "Checkout didn't open (the server answered {status}).":
    "購入画面を開けませんでした（サーバーの応答：{status}）。",
  "Opening checkout…": "購入画面を開いています…",
  "{label}: {credits} for {price}": "{label}：{credits}（{price}）",
  "Buy {credits} credits, {price}": "{credits} クレジットを購入（{price}）",
  "About {count} more builds. [Other packs](/settings#billing)":
    "あと約 {count} 回作成できます。[ほかのパック](/settings#billing)",

  // app/ConfirmDialog.tsx
  "Type {word} to confirm": "確認のため {word} と入力してください",
  Cancel: "キャンセル",

  // app/ContactForm.tsx
  "Speak your message": "メッセージを話す",
  Message: "メッセージ",
  Send: "送信",
  "The contact form isn't set up on this copy of Practice Lab.":
    "この Practice Lab では、お問い合わせフォームが設定されていません。",
  "Also filed as public GitHub issue #{number}.":
    "GitHub の公開 Issue #{number} としても登録しました。",
  "The public issue wasn't filed: {error} Your message was still delivered.":
    "公開 Issue は登録できませんでした：{error} メッセージは届いています。",
  "Filed as public GitHub issue #{number}. The email didn't send: {error}":
    "GitHub の公開 Issue #{number} として登録しました。メールは送信できませんでした：{error}",
  "Sending…": "送信中…",
  "Send the pictures again": "画像をもう一度送信",
  "Your message was sent, but not the pictures.":
    "メッセージは送信されましたが、画像は送信できませんでした。",
  "The pictures were sent.": "画像を送信しました。",
  "Picture {number}": "画像{number}",
  "Reading picture…": "画像を読み込み中…",
  "Add up to 3 pictures, such as screenshots: press the camera, or paste or drop them here.":
    "スクリーンショットなどの画像を3枚まで追加できます。カメラを押すか、ここに貼り付けるかドロップしてください。",
  "Your email": "メールアドレス",
  "(optional, if you'd like a reply)": "（任意。返信をご希望の場合）",
  "Couldn't send: {error}": "送信できませんでした：{error}",
  "This looks like a key or token. It will be emailed privately and will not be posted on GitHub. Take it out if you didn't mean to include it.":
    "キーまたはトークンのようです。メールで非公開に送られ、GitHub には投稿されません。含めるつもりがなければ削除してください。",
  "Sent with Formspree. Your message and email (if you give one) are only used to read and answer it.":
    "Formspree で送信されます。メッセージとメールアドレス（入力した場合）は、読んで返信するためだけに使われます。",
  "The same message, without your email, is also posted as an issue on Practice Lab's public GitHub page. The email and the issue are sent separately, so one can succeed if the other doesn't. Leave out anything private, including keys.":
    "同じメッセージが、メールアドレスを除いて Practice Lab の公開 GitHub ページにも Issue として投稿されます。メールと Issue は別々に送られるため、片方が失敗してももう片方は届くことがあります。キーなどの個人的な情報は書かないでください。",
  "Pictures are never posted. They are emailed privately to the person who builds Practice Lab, and only they see them.":
    "画像が公開されることはありません。Practice Lab の開発者にメールで非公開に送られ、ほかの人が見ることはありません。",

  // app/CopyButton.tsx
  Copied: "コピーしました",
  "Couldn't copy": "コピーできませんでした",
  Copy: "コピー",

  // app/Credits.messages.ts
  "What you have, what's left, and what you can buy. Questions about a payment? [Contact us](/feedback).":
    "持っているもの、残り、購入できるもの。支払いについての質問は[お問い合わせ](/feedback)ください。",
  "Your plan and credits belong to your account.":
    "プランとクレジットはアカウントに紐づいています。",
  "Sign in with Google": "Google でログイン",
  "Thanks for your purchase. Your credits appear below as soon as Stripe confirms the payment, usually within a few seconds. Reload if they don't.":
    "ご購入ありがとうございます。Stripe が支払いを確認すると、通常は数秒でクレジットが下に表示されます。表示されない場合は再読み込みしてください。",
  "Checkout was cancelled. You weren't charged.":
    "購入はキャンセルされました。請求はされていません。",
  "Your plan": "あなたのプラン",
  "You've added your own OpenRouter key, so AI requests use it and OpenRouter bills you directly. Your free allowance and credits aren't used.":
    "自分の OpenRouter キーを追加しているため、AI リクエストにはそのキーが使われ、OpenRouter から直接請求されます。無料枠とクレジットは使われません。",
  "Tool builds": "ツールの作成",
  "Lesson notes and planner requests": "レッスンメモとプランナーのリクエスト",
  "Includes free tool builds and AI requests to get you started.":
    "始めるための無料のツール作成と AI リクエストが含まれます。",
  "What the free plan includes": "無料プランの内容",
  "{left} of {total} left": "残り {left}/{total}",
  "About {builds} tool builds on Claude Opus 5.5 at medium effort. Credits never expire.":
    "Claude Opus 5.5（推論レベル：中）で約 {builds} 回のツール作成分です。クレジットに有効期限はありません。",
  "About 1 tool build on Claude Opus 5.5 at medium effort. Credits never expire.":
    "Claude Opus 5.5（推論レベル：中）で約 1 回のツール作成分です。クレジットに有効期限はありません。",
  "Too few to start a request: {needed} are set aside while one runs. They pay for page help, and never expire.":
    "リクエストを始めるには足りません。実行中は {needed} クレジットが確保されます。ページヘルプには使えます。有効期限はありません。",
  "Credits pay for AI once your free allowance is used. They never expire.":
    "無料枠を使い切った後は、クレジットで AI の費用を支払います。有効期限はありません。",
  "You're out of credits.": "クレジットがなくなりました。",
  Buy: "購入",
  "{credits} credits": "{credits} クレジット",
  "About {builds} tool builds": "約 {builds} 回のツール作成",
  "Credit packs": "クレジットパック",
  "Buying credits isn't open yet.": "クレジットはまだ購入できません。",
  "Includes applicable tax": "税込み",
  "Plus applicable tax": "別途税金がかかります",
  "Review your total in Stripe before paying. Stripe handles your card details.":
    "支払う前に Stripe で合計金額を確認してください。カード情報は Stripe が扱います。",
  "The server answered {status}": "サーバーの応答：{status}",
  "How credits are used": "クレジットの使われ方",
  "**Your own OpenRouter key comes first.** With one added, AI uses it and OpenRouter bills you; credits aren't touched.":
    "**最初に使われるのは自分の OpenRouter キーです。** 追加している場合は AI がそのキーを使い、OpenRouter から請求されます。クレジットは使われません。",
  "**Then your plan's free allowance.**": "**次にプランの無料枠です。**",
  "**Then credits**, for building and changing tools and drawing their pictures, lesson notes and the planner, page help (also with your own key), and the live-lesson relay when a direct call can't connect. Each request uses credits according to the model and how much work it does, and a request that fails uses none. If your credits run out part-way through a build, you pay for the part that was done, and can add credits to carry on.":
    "**その次にクレジットです。** ツールの作成と変更、ツールの絵の作成、レッスンメモとプランナー、ページヘルプ（ご自身のキーを使う場合も）、直接通話がつながらないときのライブレッスン中継に使われます。使用量はモデルと処理量によって決まり、失敗したリクエストでは消費されません。作成の途中でクレジットがなくなった場合は、そこまでの分が消費され、クレジットを追加すると続きから再開できます。",
  Activity: "履歴",
  Date: "日付",
  What: "内容",
  "Nothing yet. Purchases and the credits each request uses appear here.":
    "まだありません。購入と、リクエストごとに使ったクレジットがここに表示されます。",
  "Loading…": "読み込み中…",
  "Credit pack": "クレジットパック",
  "AI request": "AI リクエスト",
  "Live-lesson relay, 1 hour": "ライブレッスン中継（1時間）",
  "Page help question": "ページヘルプの質問",
  "Refund didn't go through; credits restored":
    "返金に失敗したため、クレジットを戻しました",
  "Refunded to your card": "カードに返金済み",
  "Added by Practice Lab": "Practice Lab が追加",
  Adjustment: "調整",
  "Refunds and cancellations": "返金とキャンセル",
  "**Credits:** refund the credits you haven't used whenever you like. It happens straight away, with nothing to approve: the money (including the sales tax you paid on it) goes back to the card you paid with, and banks usually show it within 5–10 business days. Credits you've used, and credits Practice Lab added for you, aren't refundable.":
    "**クレジット：** 未使用のクレジットはいつでも返金できます。承認は不要ですぐに処理され、代金（支払った税金を含む）は支払いに使ったカードに戻ります。銀行での反映には通常 5〜10 営業日かかります。使用済みのクレジットと、Practice Lab が追加したクレジットは返金できません。",
  "**Deleting your account** refunds your unused credits automatically.":
    "**アカウントを削除する**と、未使用のクレジットは自動的に返金されます。",
  "{credits} unused credits": "未使用 {credits} クレジット",
  "About {money}, based on what you originally paid":
    "当初の支払額に基づき約 {money}",
  "Refund unused credits": "未使用のクレジットを返金",
  "Refunding…": "返金中…",
  "Refunded {money} to your card. Banks usually show it within 5–10 business days. ":
    "{money} をカードに返金しました。銀行での反映には通常 5〜10 営業日かかります。",
  "We couldn't refund {credits} credits automatically, so we'll refund them to your card by hand within 10 days.":
    "{credits} クレジットを自動で返金できなかったため、10日以内に手作業でカードに返金します。",
  "Couldn't refund your credits. Try again, or use the contact form on the About page.":
    "クレジットを返金できませんでした。もう一度試すか、概要ページのお問い合わせフォームをご利用ください。",
  "Refund {credits} unused credits?":
    "未使用の {credits} クレジットを返金しますか？",
  "Your {credits} unused credits are removed from your balance, and about {money} goes back to the card you paid with. The refund is based on your original charge, including any sales tax you paid.":
    "未使用の {credits} クレジットが残高から引かれ、約 {money} が支払いに使ったカードに戻ります。返金額は、支払った税金を含む当初の請求額に基づきます。",
  "Credits you've already used, and credits Practice Lab added for you, can't be refunded. You can buy credits again any time.":
    "使用済みのクレジットと、Practice Lab が追加したクレジットは返金できません。クレジットはいつでも再度購入できます。",
  "Refund now": "今すぐ返金",

  // app/Credits.tsx
  "The credits you bought and haven't used are removed from your balance, and what you paid for them goes back to the card you paid with, including any sales tax.":
    "購入してまだ使っていないクレジットが残高から引かれ、支払った金額が税金を含めて、支払いに使ったカードに戻ります。",
  "Your credits didn't load.": "クレジットを読み込めませんでした。",
  "You don't have any unused purchased credits to refund.":
    "返金できる未使用の購入クレジットはありません。",
  "Only the credits you bought are refunded.":
    "返金されるのは購入したクレジットのみです。",

  // app/FeedbackPage.tsx
  "Feedback | Practice Lab": "フィードバック | Practice Lab",
  "Send feedback about Practice Lab.":
    "Practice Lab へのフィードバックを送る。",
  "Report the AI limit": "AI の上限を報告",
  "Paid AI stopped with a spending limit.\nWhat I was doing: ":
    "有料 AI が利用上限で止まりました。\nそのときしていたこと：",
  "Send report": "報告を送る",
  "Practice Lab is still in testing, so its AI spending has set limits. Tell us what you were doing when it stopped. Once we've read it, we'll add **$5 of credits (500)** to your account, usually within a day or two.":
    "Practice Lab はまだテスト中のため、AI の利用額に上限を設けています。止まったときに何をしていたか教えてください。読み次第、通常 1〜2 日以内に **5 ドル分のクレジット（500）** をアカウントに追加します。",
  "Thanks for the report! We'll add your $5 of credits once we've read it.":
    "ご報告ありがとうございます。読み次第、5 ドル分のクレジットを追加します。",
  "Back to practicing": "練習に戻る",
  "Share your feedback": "フィードバックを送る",
  "Tell us what's confusing, broken, slow or missing, and what you'd change. Specifics help most: which page, what you tried, what you expected.":
    "わかりにくい点、動かない点、遅い点、足りない点、そして変えたいところを教えてください。どのページで、何を試し、どうなると思ったのか、具体的だと助かります。",
  "If we use your feedback, we'll add **500 free credits** to your account for paid AI.":
    "フィードバックを採用した場合、有料 AI に使える **500 クレジット** を無料でアカウントに追加します。",
  "Thanks! We read every message. If we use yours, the credits will show up in your account. Got more? Write it below.":
    "ありがとうございます。すべてのメッセージを読んでいます。採用した場合はクレジットがアカウントに表示されます。ほかにもあれば下に書いてください。",
  "Ideas, bugs, a tool you wish existed: it all goes straight to the person who builds Practice Lab.":
    "アイデア、不具合、欲しいツールなど、すべて Practice Lab の開発者に直接届きます。",
  "Reporting a security problem? Use the [About page form](/about#contact) instead. That message is emailed privately and is not posted on GitHub.":
    "セキュリティの問題を報告する場合は、[概要ページのフォーム](/about#contact)をお使いください。そちらはメールで非公開に送られ、GitHub には投稿されません。",
  "Thanks! Your message was sent. Got another? Write it below.":
    "ありがとうございます。メッセージを送信しました。ほかにもあれば下に書いてください。",

  // app/GetAppBanner.tsx
  "Practice Lab for {device}": "{device} 版 Practice Lab",
  "Get the app": "アプリを入手",
  "Close the app banner": "アプリの案内を閉じる",

  // app/InstrumentSounds.tsx
  "Couldn't play that sound.": "その音を再生できませんでした。",

  // app/KeySettings.tsx
  "Checking with OpenRouter…": "OpenRouter で確認しています…",
  "That doesn't look like an OpenRouter key. OpenRouter keys start with sk-or-v1-.":
    "OpenRouter のキーではないようです。OpenRouter のキーは sk-or-v1- で始まります。",
  "Couldn't save the key.": "キーを保存できませんでした。",
  "Saved. AI requests still use your paid credits. To use your key, choose it in Options.":
    "保存しました。AIリクエストには引き続き有料クレジットが使われます。自分のキーを使うには、オプションで選んでください。",
  "Saved. Your free AI is used first, then your key. To use only your key, choose it in Options.":
    "保存しました。まず無料のAI、次に自分のキーが使われます。自分のキーだけを使うには、オプションで選んでください。",
  "Saved. Tools are now generated with your key.":
    "保存しました。これからはあなたのキーでツールを作成します。",
  "Key removed from this browser.": "このブラウザからキーを削除しました。",
  "Couldn't remove the key.": "キーを削除できませんでした。",
  "Using your key": "使用中のキー",
  Test: "テスト",
  Remove: "削除",
  "This server has its own key, so you can generate without one. Add yours to use your own OpenRouter account.":
    "このサーバーには独自のキーがあるため、キーなしでも作成できます。自分の OpenRouter アカウントを使うには、自分のキーを追加してください。",
  "Add a key to generate tools. You pay OpenRouter directly for what you use.":
    "ツールを作成するにはキーを追加してください。使った分を OpenRouter に直接支払います。",
  "How to get a key": "キーの取得方法",
  "Practice Lab uses OpenRouter, a service that gives one account access to many AI models. You pay OpenRouter for what you use, and you decide the limit.":
    "Practice Lab は、1つのアカウントで多くの AI モデルを使える OpenRouter というサービスを使っています。使った分を OpenRouter に支払い、上限は自分で決められます。",
  "**Create an account** at [openrouter.ai](https://openrouter.ai) with *Sign up*.":
    "[openrouter.ai](https://openrouter.ai) の *Sign up* から**アカウントを作成**します。",
  "**Add credits** on the [Credits page](https://openrouter.ai/settings/credits). A few dollars is plenty to start. OpenRouter adds a small fee to each purchase.":
    "[Credits ページ](https://openrouter.ai/settings/credits)で**クレジットを追加**します。始めるには数ドルで十分です。OpenRouter は購入ごとに少額の手数料を加算します。",
  '**Create a key** on the [Keys page](https://openrouter.ai/keys). Name it "Practice Lab" and set a **credit limit** (for example $5), so the key can never spend more than that.':
    "[Keys ページ](https://openrouter.ai/keys)で**キーを作成**します。名前を「Practice Lab」にし、**クレジット上限**（例：5 ドル）を設定すれば、それ以上使われることはありません。",
  "**Copy the key** (it starts with `sk-or-v1-`), paste it below and press *Save*. Practice Lab checks it with OpenRouter before saving.":
    "**キーをコピー**し（`sk-or-v1-` で始まります）、下に貼り付けて *保存* を押します。Practice Lab は保存前に OpenRouter でキーを確認します。",
  "Each build shows what it cost under the prompt box. Auto, the default, picks a model for each request; cheaper models in the model picker cost less per build.":
    "作成ごとの費用は入力欄の下に表示されます。既定の Auto はリクエストごとにモデルを選びます。モデル選択で安いモデルを選ぶと、作成1回あたりの費用が下がります。",
  "Replace with a new key": "新しいキーに置き換える",
  Save: "保存",
  "If a key leaks, delete it on the [Keys page](https://openrouter.ai/keys) and make a new one.":
    "キーが漏れた場合は、[Keys ページ](https://openrouter.ai/keys)で削除して新しいキーを作成してください。",
  "The key is encrypted in this browser with a key that can't be exported, and is only ever sent to openrouter.ai.":
    "キーはエクスポートできない鍵でこのブラウザ内に暗号化され、openrouter.ai 以外には送信されません。",
  "Tools can't read it: they run on a separate, sandboxed origin.":
    "ツールからは読み取れません。ツールは別の隔離された環境で動いています。",
  "Anyone using this browser profile can still use it. Remove it on shared computers.":
    "このブラウザのプロファイルを使う人は誰でもキーを使えます。共有のコンピューターでは削除してください。",
  "OpenRouter API key": "OpenRouter API キー",
  Close: "閉じる",

  // app/MissingItem.tsx
  "Still on this device": "まだこの端末にあります",
  "You saved this before you signed in, so it isn't in your account yet. Nothing is lost: press Move to my account.":
    "サインインする前に保存したため、まだアカウントに入っていません。失われたものはありません。「アカウントに移す」を押してください。",

  // app/NativeVersionGate.tsx
  "the App Store": "App Store",
  "Google Play": "Google Play",
  "Update Practice Lab": "Practice Lab をアップデート",
  "This version of Practice Lab Music is too old to keep working. Update it to the newest version to carry on practicing. Your tools, routines and progress are kept.":
    "この Practice Lab Music のバージョンは古いため、これ以上使えません。練習を続けるには最新バージョンにアップデートしてください。ツール、ルーティン、進み具合はそのまま残ります。",
  "Open {store}": "{store} を開く",
  "Open {store} on this phone, find Practice Lab Music and tap Update.":
    "このスマートフォンで {store} を開き、Practice Lab Music を探して「アップデート」をタップしてください。",
  "Practice Lab Music {version} is out. Update it from {store} when you can.":
    "Practice Lab Music {version} が公開されました。都合のよいときに {store} からアップデートしてください。",
  Update: "アップデート",
  Dismiss: "閉じる",

  // app/PageBack.tsx
  Back: "戻る",
  "Back to the previous page": "前のページに戻る",

  // app/PageErrorBoundary.tsx
  "Something went wrong": "問題が発生しました",
  "This page couldn't be shown. {reload} or go [back to the library](/).":
    "このページを表示できませんでした。{reload}するか、[ライブラリに戻って](/)ください。",
  Reload: "再読み込み",
  "Practice Lab was just updated": "Practice Lab が更新されました",
  "Loading the new version…": "新しいバージョンを読み込んでいます…",
  "This page needs the new version. {reload} to get it; anything you were building carries on.":
    "このページには新しいバージョンが必要です。{reload}して取得してください。作成中のものはそのまま続きます。",

  // app/PagePlaceholder.tsx
  "Loading page…": "ページを読み込んでいます…",

  // app/PageShare.tsx
  "Link copied": "リンクをコピーしました",
  "Couldn’t copy automatically": "自動でコピーできませんでした",
  "Share on {site}": "{site} で共有",
  "Text message": "SMS",
  Email: "メール",
  Share: "共有",
  "Share this page": "このページを共有",
  "Copy link": "リンクをコピー",
  "More sharing options": "その他の共有方法",
  "Page link": "ページのリンク",

  // app/PageTip.tsx
  "Tip for this page": "このページのヒント",
  "Ask about this page": "このページについて質問",
  "About this page: {title}": "このページについて：{title}",
  "Works well with": "相性のよいページ",
  "Ask about this page…": "このページについて質問…",
  "Speak your question": "質問を話して入力",
  Ask: "質問",
  "How everything fits together →": "全体のしくみ →",
  "Hide on this page": "このページでは表示しない",
  "Turn tips off in [Settings](/settings#appearance).":
    "ヒントは[設定](/settings#appearance)でオフにできます。",

  // app/PaidLimitNotice.tsx
  "Couldn't refund right now. Try again from Settings › Plan & billing, or report it below.":
    "今は返金できませんでした。設定 › プランとお支払いからもう一度お試しいただくか、下から報告してください。",
  "Refunded {amount} to your card. Banks usually show it within 5–10 business days.":
    "{amount} をカードに返金しました。銀行での反映には通常 5〜10 営業日かかります。",
  "Your refund is on its way; we'll finish it by hand within 10 days.":
    "返金を手続き中です。10日以内に手作業で完了します。",
  "We'll refund the rest by hand within 10 days.":
    "残りは10日以内に手作業で返金します。",
  "Paid AI reached a limit": "有料 AI が上限に達しました",
  "**Get a refund:** your unused purchased credits go straight back to your card, sales tax included.":
    "**返金を受ける：** 未使用の購入クレジットは、税込みでそのままカードに返金されます。",
  "**Or report it:** tell us what you were doing, and we'll add **$5 of credits** (500) to your account once we've read it.":
    "**または報告する：** そのとき何をしていたか教えてください。読み次第、**5 ドル分のクレジット**（500）をアカウントに追加します。",
  "Report it, get $5 of credits": "報告して 5 ドル分のクレジットを受け取る",

  // app/PricingPage.tsx
  "Practicing on Practice Lab Music is free. An account adds free AI tool builds, and optional credit packs pay for more. Your own OpenRouter key is free and unlimited.":
    "Practice Lab Music での練習は無料です。アカウントがあれば AI によるツール作成を無料で使え、さらに必要ならクレジットパックを購入できます。自分の OpenRouter キーなら無料で無制限です。",
  "{page} · Practice Lab Music": "{page} · Practice Lab Music",
  "Practicing is free. You only pay if you want more AI tool builds than your account's free ones, and you pay once, for credits that never expire.":
    "練習は無料です。アカウントの無料分を超えて AI でツールを作りたいときだけ、期限のないクレジットを1回払いで購入します。",
  "Free, no account": "無料・アカウントなし",
  "Every built-in practice tool and template":
    "内蔵のすべての練習ツールとテンプレート",
  "The community library": "コミュニティライブラリ",
  "Routines, the practice calendar and recaps":
    "ルーティン、練習カレンダー、振り返り",
  "Saved in this browser": "このブラウザに保存",
  "AI tool builds with your own OpenRouter key (free AI needs an account)":
    "自分の OpenRouter キーで AI ツール作成（無料の AI にはアカウントが必要）",
  "Free account": "無料アカウント",
  "Everything free, synced across your devices":
    "無料機能のすべてを、デバイス間で同期",
  "Free AI tool builds": "AI によるツール作成が無料",
  "{count} free AI requests for lesson notes and the practice planner":
    "レッスンメモと練習プランナー用の無料 AI リクエスト {count} 回",
  "Free AI requests for lesson notes and the practice planner":
    "レッスンメモと練習プランナー用の無料 AI リクエスト",
  "Free AI needs an account: once per account, while the shared free budget lasts":
    "無料の AI にはアカウントが必要です。アカウントごとに1回限りで、共有の無料予算がある間だけ使えます",
  "Build a tool": "ツールを作る",
  "From {price}": "{price} から",
  "Pay once": "1回払い",
  "**{price}**: {credits} credits, about {builds} tool builds on {model}":
    "**{price}**：{credits} クレジット、{model} で約 {builds} 回のツール作成",
  "Buy a pack of credits when your free builds run out":
    "無料の作成を使い切ったらクレジットパックを購入",
  "Any recommended model, at the effort you choose":
    "推奨モデルを好きな推論レベルで",
  "Credits never expire": "クレジットに有効期限なし",
  "Good to know": "知っておきたいこと",
  "**Prices include sales tax** where it applies.":
    "**価格には該当する税金が含まれます。**",
  "**Credits take over from free AI.** When your free AI is used up or paused, AI requests use the credits you have. Your own OpenRouter key, if you added one, comes first.":
    "**無料 AI の次はクレジットを使います。** 無料 AI を使い切ったとき、または一時停止中は、AI へのリクエストに手持ちのクレジットを使います。自分の OpenRouter キーを追加している場合は、それが最優先です。",
  "**A build that fails costs nothing.** Automatic fixes are part of the same build. If your credits run out part-way, you pay for the part that was done, and can add credits to carry on.":
    "**失敗した作成は無料です。** 自動修正も同じ作成に含まれます。途中でクレジットがなくなった場合は、そこまでの分が消費され、クレジットを追加すると続きから再開できます。",
  "**Unused credits are refundable.** Ask in Settings and the unused part goes back to your card straight away. Deleting your account refunds them too.":
    "**未使用のクレジットは返金できます。** 設定から申し込むと、未使用分がすぐにカードに戻ります。アカウントを削除した場合も返金されます。",
  "**Your own OpenRouter key is free and unlimited.** Add it in Settings and you pay OpenRouter directly; Practice Lab charges nothing.":
    "**自分の OpenRouter キーなら無料で無制限です。** 設定で追加すれば OpenRouter に直接支払い、Practice Lab からの請求はありません。",
  "**No subscriptions.** Nothing renews.":
    "**サブスクリプションはありません。** 自動更新もありません。",
  "**Credit packs are sold in the United States only for now.** Everything free works everywhere.":
    "**クレジットパックの販売は現在アメリカ国内のみです。** 無料の機能はどこでも使えます。",
  "Questions? [Get in touch](/about#contact), or read [how building a tool works](/guides/build-a-tool).":
    "ご質問は[お問い合わせ](/about#contact)ください。[ツール作成のしくみ](/guides/build-a-tool)もご覧いただけます。",

  // app/PromotionBanner.tsx
  "Give feedback": "フィードバックする",
  "Dismiss promotion": "キャンペーンを閉じる",

  // app/RequestError.tsx
  "Abort and start": "中止して開始",

  // app/RetryNotice.tsx
  "Some of this page didn't load.": "このページの一部を読み込めませんでした。",
  "Try again": "もう一度試す",

  // app/RewardFeedbackForm.tsx
  "Waiting to be read": "未読",
  "Used: credits added": "採用：クレジットを追加済み",
  "Read, not used this time": "既読（今回は不採用）",
  "Feedback rewards aren't set up on this copy of Practice Lab.":
    "この Practice Lab では、フィードバック特典が設定されていません。",
  "Sign in first, so the credits reach your account.":
    "クレジットをアカウントに届けるため、先にログインしてください。",
  "Sign in again, then send.": "もう一度ログインしてから送信してください。",
  "Your feedback": "あなたのフィードバック",
  "Your account is attached so the credits reach you. Only the people who run Practice Lab read it; it isn't posted anywhere.":
    "クレジットを届けるため、アカウント情報が添えられます。読むのは Practice Lab の運営者だけで、どこにも公開されません。",
  "Used: {count} credits added": "採用：{count} クレジットを追加済み",
  "Credits you're given show in [Settings › Plan & billing](/settings#billing).":
    "受け取ったクレジットは[設定 › プランとお支払い](/settings#billing)に表示されます。",

  // app/SettingsPage.messages.ts
  "Settings | Practice Lab": "設定 | Practice Lab",
  "Your Practice Lab preferences.": "Practice Lab の設定です。",
  "Saved in this browser.": "このブラウザに保存されます。",
  "Saved to your account, so they follow you to any device.":
    "アカウントに保存されるので、どのデバイスでも同じ設定になります。",
  "Changes save as you make them.": "変更はすぐに保存されます。",
  "← All settings": "← すべての設定",
  "Want something else here? [Send feedback](/feedback).":
    "ほかに欲しい設定があれば[フィードバックを送ってください](/feedback)。",
  "Settings sections": "設定のセクション",
  Account: "アカウント",
  Practice: "練習",
  Appearance: "表示",
  AI: "AI",
  "Instrument sounds": "楽器の音色",
  Timing: "タイミング",
  "Beta features": "ベータ機能",
  Delete: "削除",
  "Blocked in the Community": "コミュニティでブロック中",
  "You don't see their tools, posts, ratings, reviews or comments. They aren't told.":
    "その人のツール、投稿、評価、レビュー、コメントは表示されません。相手には通知されません。",
  Unblock: "ブロックを解除",
  "Pages that are still being finished. Turn one on and it appears in the sidebar under More.":
    "まだ仕上げ中のページです。オンにすると、サイドバーの「その他」に表示されます。",
  "Pages that are still being finished. Turn one on, then open it from here.":
    "まだ仕上げ中のページです。オンにしてから、ここから開いてください。",
  "Open {page}": "{page}を開く",
  Lessons: "レッスン",
  "Notes and a practice plan from a lesson transcript.":
    "レッスンの書き起こしから、メモと練習計画を作ります。",
  "Live lessons": "ライブレッスン",
  "Teach or take a lesson live, with video and a shared metronome.":
    "ビデオと共有メトロノームを使って、ライブでレッスンをしたり受けたりできます。",
  "YouTube library": "YouTubeライブラリ",
  "Save YouTube videos to loop, slow down and attach to lessons.":
    "YouTube 動画を保存して、ループ再生やスロー再生をしたり、レッスンに添付したりできます。",
  Calendar: "カレンダー",
  "Plan practice by the day and see what's due.":
    "日ごとに練習を計画し、予定を確認できます。",
  "You're using Practice Lab without an account.":
    "アカウントなしで Practice Lab を使っています。",
  "to keep your tools, lessons, routines and settings in your account and publish to the community.":
    "すると、ツール、レッスン、ルーティン、設定をアカウントに保存し、コミュニティに公開できます。",
  "Accounts aren't set up on this copy of Practice Lab, so everything stays in this browser.":
    "この Practice Lab ではアカウントが設定されていないため、すべてこのブラウザに保存されます。",
  "Your name and photo come from Apple or Google. Practice Lab doesn't keep a separate profile.":
    "名前と写真は Apple または Google から取得しています。Practice Lab は別にプロフィールを保存しません。",
  "Your name and photo come from Google. Practice Lab doesn't keep a separate profile.":
    "名前と写真は Google から取得しています。Practice Lab は別にプロフィールを保存しません。",
  "Delete your account…": "アカウントを削除…",
  "Applies the next time a tool opens (reload a tool that's already open). A routine's own presets take precedence.":
    "次にツールを開いたときに適用されます（開いているツールは再読み込みしてください）。ルーティン自身の設定が優先されます。",
  "Each tool's own": "ツールごとの設定",
  "Usual tempo": "いつものテンポ",
  "Start at…": "開始テンポ…",
  "Tempo in BPM": "テンポ（BPM）",
  Clef: "音部記号",
  Treble: "ト音記号",
  Bass: "ヘ音記号",
  Sound: "音色",
  Piano: "ピアノ",
  "Electric piano": "エレクトリックピアノ",
  Organ: "オルガン",
  "Nylon guitar": "ナイロン弦ギター",
  Strings: "ストリングス",
  Violin: "バイオリン",
  Flute: "フルート",
  "Alto sax": "アルトサックス",
  "Routine timer": "ルーティンのタイマー",
  "Counts down to zero": "ゼロまでカウントダウン",
  "Counts up": "カウントアップ",
  "**No AI.** Hide every AI feature: building and changing tools with AI, lesson cleanup and the practice planner. Templates, your tools, routines, the calendar, lessons and the community all keep working, and you can still edit a tool's code by hand. Nothing is sent to an AI provider while this is on.":
    "**AI なし。** AI 機能（AI によるツールの作成・変更、レッスンメモの整理、練習プランナー）をすべて非表示にします。テンプレート、自分のツール、ルーティン、カレンダー、レッスン、コミュニティはそのまま使え、ツールのコードも手で編集できます。オンの間は AI サービスに何も送信されません。",
  "Applies to your next build, change or AI request. Nothing already built changes.":
    "次の作成・変更・AI リクエストから適用されます。作成済みのものは変わりません。",
  "Free AI is once per account and uses its own models. It does not reset each month: once it is used up, your credits are used if you have any. The model, planner model and effort below apply when your key or credits pay.":
    "無料の AI はアカウントごとに1回限りで、専用のモデルを使います。毎月リセットされることはありません。使い切った後は、クレジットがあればそれを使います。下のモデル、プランナーのモデル、推論レベルは、自分のキーかクレジットで支払うときに適用されます。",
  "Your instrument": "あなたの楽器",
  "e.g. guitar, alto sax, voice": "例：ギター、アルトサックス、ボーカル",
  "Tell the AI about yourself": "AI に自己紹介",
  "e.g. Intermediate player working on jazz standards. I read treble clef and prefer tab for guitar parts.":
    "例：ジャズスタンダードを練習中の中級者。ト音記号が読め、ギターパートはタブ譜が好み。",
  "Added to every tool you build and every lesson you clean up. {left} characters left.":
    "作成するツールと整理するレッスンのすべてに添えられます。残り {left} 文字。",
  "OpenRouter key": "OpenRouter キー",
  "Your own AI key": "自分のAIキー",
  Language: "言語",
  "Same as my device ({language})": "デバイスと同じ（{language}）",
  Theme: "テーマ",
  Light: "ライト",
  Dark: "ダーク",
  "Same as my device": "デバイスと同じ",
  "Compact templates (a list instead of cards)":
    "テンプレートをコンパクトに表示（カードではなくリスト）",
  "Page tips (the ? in the page's corner: what the page is for and what it works with)":
    "ページのヒント（ページの隅の「?」：ページの目的と連携するページ）",
  "Show the {count} you hid again": "非表示にした {count} 件を再表示",
  "[How Practice Lab fits together](/guides)":
    "[Practice Lab 全体のしくみ](/guides)",
  "Which recording each instrument plays in every tool. Only the one you pick is downloaded, the first time a tool plays that instrument.":
    "各楽器がすべてのツールで鳴らす録音です。選んだものだけが、ツールがその楽器を初めて鳴らすときにダウンロードされます。",
  "Choose the sounds": "音色を選ぶ",
  "Loading the sounds…": "音色を読み込み中…",
  "The list of sounds couldn't be loaded. Check your connection, then close and open this list again.":
    "音色の一覧を読み込めませんでした。接続を確認してから、この一覧を閉じてもう一度開いてください。",
  "{label} (default)": "{label}（標準）",
  "Hear the {name}": "{name}を聴く",
  "Timing measurements": "タイミングの測定",
  "How late each of your speakers and headphones plays. Practice Lab measures it by itself, with a few chirps. Kept on this device only.":
    "スピーカーやヘッドホンごとの音の遅れです。Practice Lab が短い電子音を鳴らして自動で測ります。この端末だけに保存されます。",
  "Nothing measured yet. It happens the first time a rhythm tool listens to you on headphones.":
    "まだ測っていません。ヘッドホンでリズムのツールが初めて音を聞き取るときに測ります。",
  Forget: "削除",
  "Forget the timing for {name}": "{name} の測定結果を削除",
  "If a Looper recording or its count-in sounds wrong, copy this report and send it to us. It has timings and which microphone was used, never sound or names.":
    "Looper の録音やカウントインがおかしいときは、このレポートをコピーして送ってください。タイミングと使われたマイクの種類だけで、音や名前は含まれません。",
  "Copy the Looper sound report": "Looper のサウンドレポートをコピー",
  "Report copied. Paste it into a message.":
    "レポートをコピーしました。メッセージに貼り付けてください。",
  "The report couldn't be copied. Try again.":
    "レポートをコピーできませんでした。もう一度お試しください。",
  "My files": "マイファイル",
  "Everything you save, sorted into folders: takes, tool files, MIDI and score files, and backups. They're also in the Files app.":
    "保存したものはすべてフォルダに整理されます：テイク、ツールファイル、MIDI と楽譜のファイル、バックアップ。「ファイル」App にもあります。",
  "Choose a folder on this device, and everything you save goes into it, sorted into folders: takes, tool files, MIDI and score files, and backups.":
    "このデバイスのフォルダを選ぶと、保存したものはすべてそこにフォルダ別に整理されます：テイク、ツールファイル、MIDI と楽譜のファイル、バックアップ。",
  "Connect your own cloud storage, such as {cloud}, and everything you save goes there, sorted into folders.":
    "{cloud}などの自分のクラウドストレージを接続すると、保存したものがすべてフォルダに整理されてそこに入ります。",
  "Open My files": "マイファイルを開く",
  "Export everything": "すべてエクスポート",
  "One JSON file with every tool and version, saved progress, lessons and their scores, YouTube videos and playlists, routines, practice history and settings.":
    "すべてのツールとバージョン、保存した進み具合、レッスンとその楽譜、YouTube 動画と再生リスト、ルーティン、練習履歴、設定をまとめた1つの JSON ファイルです。",
  Export: "エクスポート",
  "Exporting…": "エクスポート中…",
  "Your export is downloading.": "エクスポートをダウンロードしています。",
  "Your export is in My files, in Backups.":
    "エクスポートはマイファイルの「バックアップ」にあります。",
  "Download your files": "ファイルをダウンロード",
  "The {count} files Practice Lab keeps in this browser, which the export can't hold ({size}): files tools kept, takes and lesson recordings, as one zip. Import doesn't read the zip back; keep it as a copy.":
    "Practice Lab がこのブラウザに保存している、エクスポートに含められない {count} 個のファイル（{size}）を、1つの zip にまとめます。ツールが保存したファイル、テイク、レッスンの録音が対象です。インポートでは zip を読み込まないので、控えとして保管してください。",
  "Download files (.zip)": "ファイルをダウンロード（.zip）",
  "Gathering your files…": "ファイルを集めています…",
  "Your files are downloading.": "ファイルをダウンロードしています。",
  "Your files are in My files, in Backups.":
    "ファイルはマイファイルの「バックアップ」にあります。",
  "Import an export": "エクスポートを読み込む",
  "Adds what's in the file, except its settings. Tools whose id you already use come in as copies; lessons and routines you already have are skipped.":
    "設定以外のファイルの内容を追加します。すでに使っている ID のツールはコピーとして追加され、すでにあるレッスンとルーティンはスキップされます。",
  "Import file": "ファイルを読み込む",
  "Reading the file…": "ファイルを読み込んでいます…",
  "Imported {tools} tools, {lessons} lessons, {routines} routines, {sessions} sessions, {weeks} planned weeks, {videos} YouTube videos and {playlists} playlists ({skipped} already here, skipped).":
    "ツール {tools} 件、レッスン {lessons} 件、ルーティン {routines} 件、セッション {sessions} 件、計画した週 {weeks} 件、YouTube 動画 {videos} 件、再生リスト {playlists} 件を読み込みました（{skipped} 件は既存のためスキップ）。",
  "Imported {tools} tools, {lessons} lessons, {routines} routines, {sessions} sessions, {weeks} planned weeks, {videos} YouTube videos and {playlists} playlists.":
    "ツール {tools} 件、レッスン {lessons} 件、ルーティン {routines} 件、セッション {sessions} 件、計画した週 {weeks} 件、YouTube 動画 {videos} 件、再生リスト {playlists} 件を読み込みました。",
  "Clear this device": "このデバイスのデータを消去",
  "Removes what this browser kept from before you signed in (after moving it into your account, you won't need it).":
    "ログイン前にこのブラウザが保存していたデータを削除します（アカウントに移した後は不要です）。",
  "Clear device data": "デバイスのデータを消去",
  "Clear this device's guest data?":
    "このデバイスのゲストデータを消去しますか？",
  "This removes {tools} tools, {lessons} lessons, {routines} routines, {passages} saved passages, {videos} YouTube videos and {playlists} playlists that this browser kept before you signed in. The practice history, calendar, saved scores, and your tools' setups and progress from then go too. It can't be undone.":
    "ログイン前にこのブラウザが保存していたツール {tools} 件、レッスン {lessons} 件、ルーティン {routines} 件、保存したパッセージ {passages} 件、YouTube 動画 {videos} 件、再生リスト {playlists} 件を削除します。そのころの練習履歴、カレンダー、保存した楽譜、ツールのセットアップと進み具合も削除されます。元に戻せません。",
  "Clearing…": "消去中…",
  "Cleared this device's guest data.":
    "このデバイスのゲストデータを消去しました。",
  "These can't be undone. Each one asks first and says exactly what goes.":
    "元に戻せません。どれも実行前に確認し、削除される内容をはっきり示します。",
  "Delete in bulk": "まとめて削除",
  "Clear one area and keep the rest.":
    "1つの分野だけを消去し、ほかは残します。",
  "all your tools and their saved progress": "すべてのツールと保存した進み具合",
  "Delete all tools": "すべてのツールを削除",
  "all your lessons": "すべてのレッスン",
  "Delete all lessons": "すべてのレッスンを削除",
  "all your routines, practice history and calendar":
    "すべてのルーティン、練習履歴、カレンダー",
  "Delete all routines": "すべてのルーティンを削除",
  "This deletes {what} from this browser. It can't be undone. Export first if you might want it back.":
    "このブラウザから{what}を削除します。元に戻せません。あとで必要になりそうなら、先にエクスポートしてください。",
  "This deletes {what} from your account on every device. It can't be undone. Export first if you might want it back.":
    "すべてのデバイスで、アカウントから{what}を削除します。元に戻せません。あとで必要になりそうなら、先にエクスポートしてください。",
  "Deleting…": "削除中…",
  "Deleted {what}.": "{what}を削除しました。",
  "Delete your account": "アカウントを削除",
  "Removes the account and everything in it. Tools you published to the Community stay up, without your name.":
    "アカウントとその中身をすべて削除します。コミュニティに公開したツールは、名前を外して残ります。",
  "Delete account…": "アカウントを削除…",
  "Delete your account?": "アカウントを削除しますか？",
  "This deletes your account and everything in it:":
    "アカウントとその中身をすべて削除します：",
  "{tools} tools with all their versions and saved progress":
    "ツール {tools} 件（すべてのバージョンと保存した進み具合を含む）",
  "{lessons} lessons, {routines} routines and {sessions} practice sessions":
    "レッスン {lessons} 件、ルーティン {routines} 件、練習セッション {sessions} 件",
  "{videos} saved YouTube videos and {playlists} playlists":
    "保存した YouTube 動画 {videos} 件と再生リスト {playlists} 件",
  "Your settings, and the ratings and reviews you wrote in the Community":
    "設定と、コミュニティで書いた評価やレビュー",
  "Routines you shared with students (their links stop working) and the recaps sent back":
    "生徒と共有したルーティン（リンクは無効になります）と、返ってきた振り返り",
  "Recaps you sent to a teacher, and live lessons you hosted":
    "先生に送った振り返りと、あなたが開いたライブレッスン",
  "Your public profile and posts, with the comments on them":
    "公開プロフィールと投稿(投稿へのコメントも含む)",
  "Tools you published to the Community stay up, shown as by a “Former member”: your name and account are taken off them. To take a tool down, unpublish it before you delete your account.":
    "コミュニティに公開したツールは「退会したメンバー」のものとして残り、名前とアカウントは外されます。ツールを取り下げたい場合は、アカウントを削除する前に公開を停止してください。",
  "Comments you wrote on other people's posts stay, shown as by a “Deleted user”.":
    "ほかの人の投稿に書いたコメントは「削除されたユーザー」として残ります。",
  "Google may ask you to sign in again first. Nothing is deleted until you do.":
    "先に Google から再ログインを求められることがあります。ログインするまで何も削除されません。",
  "It can't be undone. Your OpenRouter key stays in this browser until you remove it.":
    "元に戻せません。OpenRouter キーは、削除するまでこのブラウザに残ります。",
  "Any unused credits you bought are refunded to the card you paid with.":
    "購入した未使用のクレジットは、支払いに使ったカードに返金されます。",
  "You'll be asked to sign in again first. Nothing is deleted until you do.":
    "先に再ログインを求められます。ログインするまで何も削除されません。",
  "It can't be undone.": "元に戻せません。",
  "Delete my account": "アカウントを削除する",
  DELETE: "DELETE",
  "Deleting your account…": "アカウントを削除しています…",
  "Your account was deleted.": "アカウントを削除しました。",
  "Your plan, credits, purchases and refunds": "プラン、クレジット、購入、返金",
  "Something went wrong: {message}": "問題が発生しました：{message}",
  "Build {commit}, {date}": "ビルド {commit}、{date}",
  "Build {commit}": "ビルド {commit}",

  // app/SettingsPage.tsx
  Someone: "名前なし",

  // app/Sidebar.tsx
  "Close menu": "メニューを閉じる",
  "Open menu": "メニューを開く",
  Main: "メイン",
  "More beta features": "その他のベータ機能",
  "Turn on Calendar, Lessons and more": "カレンダー、レッスンなどをオンにする",
  Feedback: "フィードバック",
  "Switch between light, dark and your system's setting":
    "ライト、ダーク、システム設定を切り替える",
  "Theme: Auto": "テーマ：自動",
  "Theme: Dark": "テーマ：ダーク",
  "Theme: Light": "テーマ：ライト",

  // app/SignInCard.tsx
  "Build your first tool": "最初のツールを作る",
  "Free AI needs an account. Sign in to get {count} free AI tool builds. What you've already saved on this device comes with you once you press Move to my account on the home page. Or build without signing in, using your own OpenRouter key.":
    "無料の AI を使うにはアカウントが必要です。ログインすると AI によるツール作成が {count} 回無料になります。このデバイスに保存済みのものは、ホームで「アカウントに移す」を押すと引き継がれます。ログインせずに、ご自身の OpenRouter キーで作成することもできます。",
  "Free AI needs an account. Sign in to get free AI tool builds. What you've already saved on this device comes with you once you press Move to my account on the home page. Or build without signing in, using your own OpenRouter key.":
    "無料の AI を使うにはアカウントが必要です。ログインすると AI によるツール作成を無料で使えます。このデバイスに保存済みのものは、ホームで「アカウントに移す」を押すと引き継がれます。ログインせずに、ご自身の OpenRouter キーで作成することもできます。",
  "Use my own OpenRouter key": "自分の OpenRouter キーを使う",

  // app/SignInChooser.tsx
  "Your tools, lessons and routines follow you to your other devices. Already use Practice Lab on the website? Sign in the same way you did there.":
    "ツール、レッスン、ルーティンはほかのデバイスでも使えます。ウェブサイトで Practice Lab をお使いの場合は、そちらと同じ方法でログインしてください。",
  "Sign in with Apple": "Apple でログイン",
  "Not now": "今はしない",

  // app/SignInNudge.tsx
  "Keep this on all your devices:": "すべてのデバイスで使うには：",

  // app/StartPage.tsx
  "Pick tools": "ツールを選ぶ",
  "Ready to play": "すぐに使える",
  "Make a routine": "ルーティンを作る",
  "Minutes for each tool": "ツールごとに時間を決める",
  "Plan your week": "1週間を計画する",
  "Routines on your days": "ルーティンを日々に配置",
  Play: "練習する",
  "Timed and logged": "タイマーと記録つき",
  "Add more": "さらに追加する",
  "From the community": "コミュニティから",
  "Build your own": "自分で作る",
  "Describe it, AI makes it": "説明するとAIが作成",
  "With a timer": "タイマーつき",
  "How it fits together": "全体のつながり",
  "Beta features are on": "ベータ機能はオンです",
  "There's more in beta": "ベータにはほかにもあります",
  "Calendar, lessons and a YouTube library.":
    "カレンダー、レッスン、YouTubeライブラリ。",
  "Calendar, lessons, live lessons and a YouTube library.":
    "カレンダー、レッスン、ライブレッスン、YouTubeライブラリ。",
  "Change in Settings": "設定で変更",
  "Test beta features": "ベータ機能を試す",
  "Where should I start?": "どこから始めればいい？",
  "Sign in to use this: it shares things with other people.":
    "ほかの人と共有する機能のため、ログインが必要です。",
  "Needs an account.": "アカウントが必要です。",
  "Without an account everything is kept in this browser. **Sign in** (in the menu) to keep it in your account, use it on other devices, publish to the community and have live lessons.":
    "アカウントがない場合、すべてこのブラウザに保存されます。**ログイン**（メニューの中）すると、アカウントに保存してほかのデバイスで使えるほか、コミュニティへの公開やライブレッスンもできます。",
  "[Settings](/settings) apply everywhere: default tempo, sound and clef for tools, the routine timer and the theme.":
    "[設定](/settings)はどこにでも適用されます。ツールの既定のテンポ・音色・音部記号、ルーティンのタイマー、テーマを設定できます。",
  "[Settings](/settings) apply everywhere: default tempo, sound and clef for tools, the routine timer, your instrument for AI and the theme.":
    "[設定](/settings)はどこにでも適用されます。ツールの既定のテンポ・音色・音部記号、ルーティンのタイマー、AI に伝える楽器、テーマを設定できます。",
  "AI is off. Everything here works without it; turn it back on in [Settings](/settings#ai) any time.":
    "AI はオフです。ここにあるものはすべて AI なしで使えます。[設定](/settings#ai)でいつでもオンに戻せます。",
  "Rather not use AI? Turn on [No AI](/settings#ai) and the site works without any AI features.":
    "AI を使いたくない場合は、[AI なし](/settings#ai)をオンにすると、AI 機能なしでサイトを使えます。",
  "The **?** in the top-right corner of each page says what it's for and what it works with. You can turn these off in Settings.":
    "各ページ右上の **?** で、そのページの目的と連携するページを確認できます。設定でオフにできます。",

  // app/TabBar.tsx
  Tabs: "タブ",

  // app/ToolMemory.tsx
  "{count} items": "{count} 件",
  "{size} of files on this device": "このデバイスのファイル {size}",
  "A community tool": "コミュニティのツール",
  "Delete what {name} keeps?": "{name} が保存しているデータを削除しますか？",
  "{summary}. This can't be undone.": "{summary}。元に戻せません。",
  'Couldn\'t delete "{title}".': "「{title}」を削除できませんでした。",
  "Kept by tools": "ツールが保存しているデータ",
  "Things tools keep for you between visits, like saved riffs and scores you opened.":
    "保存したリフや開いた楽譜など、ツールが次回のために保存しているものです。",
  "They're on this device; sign in to keep the names and notes with your account.":
    "このデバイスに保存されています。名前とメモをアカウントに残すにはログインしてください。",
  "Names and notes follow your account; files stay on the device you added them on.":
    "名前とメモはアカウントに保存され、ファイルは追加したデバイスに残ります。",
  "Nothing yet.": "まだありません。",
  "Delete what {name} keeps": "{name} が保存しているデータを削除",

  // app/UndoMessage.tsx
  "Couldn't bring it back.": "元に戻せませんでした。",
  Undo: "元に戻す",

  // app/UpdateBanner.tsx
  "Practice Lab was just updated. Reload to get the new version; anything you were building carries on.":
    "Practice Lab が更新されました。再読み込みすると新しいバージョンになります。作成中のものはそのまま続きます。",
  "A new version of Practice Lab is available.":
    "Practice Lab の新しいバージョンがあります。",

  // app/action.tsx
  "Couldn't sign out.": "ログアウトできませんでした。",

  // app/ai-progress.ts
  Low: "低",
  Medium: "中",
  High: "高",
  "Low effort": "低い推論レベル",
  "Medium effort": "中程度の推論レベル",
  "High effort": "高い推論レベル",
  "{model} at low effort": "{model}（推論レベル：低）",
  "{model} at medium effort": "{model}（推論レベル：中）",
  "{model} at high effort": "{model}（推論レベル：高）",
  "Starting…": "開始しています…",
  "{count} seconds": "{count} 秒",
  "{count} minutes": "{count} 分",
  "{thousands}k characters written": "{thousands}k 文字を書きました",
  "Thinking before writing": "書き始める前に考えています",
  "Nothing new from the AI for {time}. Long requests can go quiet while the model thinks. You can keep waiting, or cancel and try again.":
    "{time}、AI から新しい応答がありません。長いリクエストでは、モデルが考えている間に応答が止まることがあります。このまま待つか、キャンセルしてやり直してください。",
  "Auto couldn't choose this time, so {model} is used.":
    "今回は Auto が選べなかったため、{model} を使います。",
  "Auto chose {model}: {reason}": "Auto が {model} を選びました：{reason}",

  // app/ai.tsx
  "Free AI is paused for your account because several of your free requests ended without a result. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep going. If something's wrong, send feedback.":
    "無料リクエストのいくつかが結果なしで終わったため、このアカウントの無料 AI は一時停止しています。続けるには、設定 › プランとお支払いでクレジットを購入するか、自分の OpenRouter キーを追加してください。問題があればフィードバックを送ってください。",
  "Free AI is paused for your account because several of your free requests ended without a result. Add your own OpenRouter key to keep going, or send feedback if something's wrong.":
    "無料リクエストのいくつかが結果なしで終わったため、このアカウントの無料 AI は一時停止しています。続けるには自分の OpenRouter キーを追加するか、問題があればフィードバックを送ってください。",
  "Add your OpenRouter key in Options.":
    "オプションで OpenRouter キーを追加してください。",
  "Paid credits can't cover a request right now. Buy credits in Settings › Plan & billing, or add your own OpenRouter key.":
    "今は有料クレジットが足りません。設定 › プランとお支払いでクレジットを購入するか、自分の OpenRouter キーを追加してください。",
  "Paid credits can't cover a request right now. Add your own OpenRouter key.":
    "今は有料クレジットが足りません。自分の OpenRouter キーを追加してください。",
  "Your free AI allowance couldn't be checked. {reason}":
    "無料 AI の残りを確認できませんでした。{reason}",
  "Other people have used up this month's shared free-AI budget. It comes back on {date}. Your own free allowance does not reset. Until then, use your key or paid credits.":
    "今月の無料 AI 共有予算はほかの利用者によって使い切られました。{date} に戻ります。あなた自身の無料枠はリセットされません。それまでは自分のキーか有料クレジットをお使いください。",
  "You've used your {count} free tool builds and their fixes. They're once per account and don't come back. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep building.":
    "無料のツール作成 {count} 回とその修正を使い切りました。アカウントごとに1回限りで、戻ることはありません。作成を続けるには、設定 › プランとお支払いでクレジットを購入するか、自分の OpenRouter キーを追加してください。",
  "You've used your {count} free tool builds and their fixes. They're once per account and don't come back. Add your own OpenRouter key to keep building.":
    "無料のツール作成 {count} 回とその修正を使い切りました。アカウントごとに1回限りで、戻ることはありません。作成を続けるには、自分の OpenRouter キーを追加してください。",
  "Free AI needs an account. Sign in to get {count} free AI tool builds, or add your own OpenRouter key (no sign-in needed).":
    "無料の AI を使うにはアカウントが必要です。ログインすると AI によるツール作成が {count} 回無料になります。ログインせずに、自分の OpenRouter キーを追加することもできます。",
  "You've used your {count} free AI requests for lesson notes and the planner. They're once per account and don't come back. Buy credits in Settings › Plan & billing, or add your own OpenRouter key to keep using them.":
    "レッスンメモとプランナー用の無料 AI リクエスト {count} 回を使い切りました。アカウントごとに1回限りで、戻ることはありません。引き続き使うには、設定 › プランとお支払いでクレジットを購入するか、自分の OpenRouter キーを追加してください。",
  "You've used your {count} free AI requests for lesson notes and the planner. They're once per account and don't come back. Add your own OpenRouter key to keep using them.":
    "レッスンメモとプランナー用の無料 AI リクエスト {count} 回を使い切りました。アカウントごとに1回限りで、戻ることはありません。引き続き使うには、自分の OpenRouter キーを追加してください。",
  "Free AI needs an account. Sign in to get {count} free AI requests for lesson notes and the planner, or add your own OpenRouter key (no sign-in needed).":
    "無料の AI を使うにはアカウントが必要です。ログインすると、レッスンメモとプランナー用の AI リクエストが {count} 回無料になります。ログインせずに、自分の OpenRouter キーを追加することもできます。",

  // app/free-ai.tsx
  "the first {count} on {model}": "最初の {count} 回は {model}",
  "then {count} on {model}": "その後の {count} 回は {model}",
  "{count} free AI tool builds on {model}":
    "{model} による AI ツール作成が {count} 回無料",
  "{count} free AI tool builds: {models}":
    "AI によるツール作成が {count} 回無料：{models}",
  "Every account gets {count} free AI tool builds on {model}. Building or changing a tool counts as one.":
    "どのアカウントでも {model} による AI ツール作成が {count} 回無料です。ツールの作成または変更1回で1回分になります。",
  "Every account gets {count} free AI tool builds: {models}. Building or changing a tool counts as one.":
    "どのアカウントでも AI によるツール作成が {count} 回無料です：{models}。ツールの作成または変更1回で1回分になります。",
  "Free AI needs an account: sign in with Google to use it. Without signing in, you can still build with your own OpenRouter key.":
    "無料の AI を使うにはアカウントが必要です。Google でログインしてください。ログインしなくても、自分の OpenRouter キーで作成できます。",
  "Fixing errors in a tool the free AI made for you is free: {count} fixes per build, on the model that built it. Fixing any other tool (a template, or one you've edited) counts as a build.":
    "無料の AI が作ったツールのエラー修正は無料です。作成1回につき {count} 回まで、作成したモデルで修正します。ほかのツール（テンプレートや自分で編集したもの）の修正は作成1回分になります。",
  "You also get {count} free AI requests for lesson notes and the practice planner, where AI picks the model for each one. They don't cover building: after your free builds, build with paid credits (packs from $5) or your own OpenRouter key.":
    "レッスンメモと練習プランナー用に、無料 AI リクエストも {count} 回使えます。モデルは毎回 AI が選びます。これはツール作成には使えません。無料の作成回数を使い切ったら、有料クレジット（5 ドルからのパック）か自分の OpenRouter キーで作成してください。",
  "Requests that fail don't use up anything, but after several, free AI pauses for your account.":
    "失敗したリクエストは回数に数えませんが、何度も続くとこのアカウントの無料 AI は一時停止します。",
  "Your free builds and requests are once per account. They do not come back next month, or ever.":
    "無料の作成とリクエストはアカウントごとに1回限りです。来月も、それ以降も戻りません。",
  "Free AI chooses the model, whatever you pick. Practice Lab pays for it from a monthly budget shared by everyone. That shared budget can come back next month for people who still have their own allowance. To choose the model yourself, use Options and pick your key or paid credits.":
    "無料の AI では、何を選んでもモデルは AI 側で決まります。費用は Practice Lab が全員共有の月間予算から支払います。共有予算は、自分の無料枠が残っている人向けに翌月また使えることがあります。モデルを自分で選ぶには、オプションで自分のキーか有料クレジットを選んでください。",
  "You have {count} free AI tool builds left,":
    "AI によるツール作成は残り {count} 回、",
  "and {count} free AI requests for lessons and the planner.":
    "レッスンとプランナー用の AI リクエストは残り {count} 回です。",
  "How free AI works": "無料 AI のしくみ",
  "Building tools": "ツールの作成",
  "Lesson notes and the planner": "レッスンメモとプランナー",
  "Uses your OpenRouter key: you pay OpenRouter for each request, at the model you choose.":
    "自分の OpenRouter キーを使います。リクエストごとに、選んだモデルの料金を OpenRouter に支払います。",
  "Uses this server's OpenRouter key.":
    "このサーバーの OpenRouter キーを使います。",
  "Uses your paid credits, at the model and effort in Options. [Plan & billing](/settings#billing) shows what's left.":
    "有料クレジットを、オプションで選んだモデルと推論レベルで使います。残りは[プランとお支払い](/settings#billing)で確認できます。",
  "Your free AI is used up, so this uses your credits. [Plan & billing](/settings#billing) shows what's left.":
    "無料の AI を使い切ったため、クレジットを使います。残りは[プランとお支払い](/settings#billing)で確認できます。",
  "Free build: {left} of {limit} left. Fixing a tool the free AI made is free ({fixes} per build).":
    "無料作成：残り {left}/{limit} 回。無料の AI が作ったツールの修正は無料です（作成1回につき {fixes} 回）。",
  "Your {limit} free tool builds are used. Fixing errors in them stays free ({left} left); for a new build or a change, buy credits or {addKey}.":
    "無料の作成 {limit} 回を使い切りました。そのエラー修正は引き続き無料です（残り {left} 回）。新しく作成・変更するには、クレジットを購入するか{addKey}してください。",
  "add your own key": "自分のキーを追加",
  "Free AI request: {left} of {limit} left for lesson notes and the planner.":
    "無料 AI リクエスト：レッスンメモとプランナー用に残り {left}/{limit} 回。",
  "{what} needs an OpenRouter API key.":
    "{what}には OpenRouter API キーが必要です。",
  "Add a key": "キーを追加",
  "Uses your paid credits": "有料クレジットを使用",
  "{left} of {limit} free tool builds left": "無料作成 残り {left}/{limit} 回",
  "Your {limit} free tool builds are used":
    "無料作成 {limit} 回を使い切りました",
  "[Buy credits](/settings#billing) to keep building":
    "作成を続けるには[クレジットを購入](/settings#billing)",
  "{left} of {limit} free AI requests left":
    "無料 AI リクエスト 残り {left}/{limit} 回",
  "Your free AI is used up, so building uses your credits":
    "無料の AI を使い切ったため、作成にはクレジットを使います",
  "{signIn} to get {count} free AI tool builds, or {addKey}.":
    "{signIn}すると AI によるツール作成が {count} 回無料になります。または{addKey}。",
  "{signIn} to get free AI tool builds, or {addKey}.":
    "{signIn}すると AI によるツール作成を無料で使えます。または{addKey}。",
  "Building tools needs an OpenRouter key.":
    "ツールの作成には OpenRouter キーが必要です。",
  "You've used all your free AI. Buy credits in {billing}, or {addKey}.":
    "無料の AI をすべて使い切りました。{billing}でクレジットを購入するか、{addKey}してください。",
  "You've used all your free AI. {addKey} to keep building.":
    "無料の AI をすべて使い切りました。作成を続けるには{addKey}してください。",
  "Add your own key": "自分のキーを追加",

  // app/leave-warning.tsx
  "Leave without saving?": "保存せずに離れますか？",
  "You have changes that aren't saved. If you leave now, you'll lose them.":
    "保存していない変更があります。今離れると失われます。",
  Leave: "離れる",

  // app/load-state.ts
  "You're offline. Connect to the internet, then try again.":
    "オフラインです。インターネットに接続してから、もう一度お試しください。",
  "Practice Lab couldn't be reached. Check your connection, then try again.":
    "Practice Lab に接続できませんでした。接続を確認してから、もう一度お試しください。",
  "You don't have access to this. It may be private, or you may need to sign in.":
    "これにはアクセスできません。非公開か、ログインが必要な可能性があります。",
  "Practice Lab is busy right now. Wait a minute, then try again.":
    "Practice Lab は現在混み合っています。1 分ほど待ってから、もう一度お試しください。",
  "This device's storage didn't answer. Try again; if it keeps happening, reload the page.":
    "この端末のストレージが応答しませんでした。もう一度お試しください。繰り返し起きる場合は、ページを再読み込みしてください。",
  "Something went wrong on our side. Try again; if it keeps happening, reload the page.":
    "こちら側で問題が起きました。もう一度お試しください。繰り返し起きる場合は、ページを再読み込みしてください。",

  // app/load.tsx
  "This is taking longer than it should.": "通常より時間がかかっています。",
  "Check your connection, then press Try again.":
    "接続を確認してから「もう一度試す」を押してください。",
  "This page didn't load": "このページを読み込めませんでした",
  "Back to the library": "ライブラリに戻る",
  "Not found": "ページが見つかりません",
  "That page doesn't exist.": "そのページは存在しません。",

  // app/move-to-account.tsx
  "Moving…": "移動中…",
  "Moving tool {done} of {total}…": "ツールを移動中（{done}/{total}）…",
  "Couldn't move everything: {error}": "すべては移動できませんでした：{error}",
  "Move to my account": "アカウントに移す",
  "{count} items are saved only on this device from before you signed in.":
    "ログイン前に保存した {count} 件が、このデバイスにだけ残っています。",

  // app/nav.ts
  "tab\u0004My files": "ファイル",
  Library: "ライブラリ",
  Community: "コミュニティ",
  "Your tools": "マイツール",
  Discover: "見つける",

  // app/offline.ts
  "Offline. Templates and your saved tools still work.":
    "オフラインです。テンプレートと保存したツールは引き続き使えます。",
  "{feature} needs a connection. Templates and your saved tools still work offline.":
    "{feature}を使うにはインターネット接続が必要です。テンプレートと保存したツールはオフラインでも使えます。",
  "This page needs a connection. It opens by itself when you're back online.":
    "このページを開くにはインターネット接続が必要です。接続が戻ると自動で開きます。",
  "This part needs a connection. Reload when you're back online to open it.":
    "この部分を開くにはインターネット接続が必要です。接続が戻ったら再読み込みしてください。",
  "Signing in needs a connection. You can keep practising without an account.":
    "ログインにはインターネット接続が必要です。アカウントなしでも練習を続けられます。",

  // app/public-feedback.ts
  "The form service answered {status}.":
    "フォームのサービスが {status} を返しました。",
  "The email couldn't be sent.": "メールを送信できませんでした。",
  "The public issue couldn't be filed.": "公開 Issue を登録できませんでした。",

  // app/sign-in-error.ts
  "Google can't sign you in inside another app. Open this page in Safari or Chrome, then press Sign in there.":
    "ほかのアプリの中では Google でログインできません。このページを Safari か Chrome で開いて、そこでログインしてください。",
  "Your browser blocked the sign-in window. Allow pop-ups for this site, then press Sign in again.":
    "ブラウザがログイン画面をブロックしました。このサイトのポップアップを許可してから、もう一度「ログイン」を押してください。",
  "Couldn't reach Google to sign in. Check your connection and try again.":
    "ログインのために Google に接続できませんでした。接続を確認して、もう一度お試しください。",
  "Google sign-in isn't enabled for this project yet.":
    "このプロジェクトでは、Google ログインがまだ有効になっていません。",
  "Signing in isn't available in this version of the app yet.":
    "このバージョンのアプリでは、まだログインできません。",
  "This address isn't allowed to sign in. Add it under Authentication → Settings → Authorized domains.":
    "このアドレスはログインを許可されていません。Authentication → Settings → Authorized domains で追加してください。",
  "Sign-in didn't work. Please try again.":
    "ログインできませんでした。もう一度お試しください。",

  // calendar/CalendarPage.tsx
  'Removed "{title}" from {day}.': "「{title}」を{day}から削除しました。",

  // calendar/DayCard.tsx
  "Routine no longer available": "ルーティンは利用できなくなりました",

  // community/CommunityPage.tsx
  "Community tools | Practice Lab": "コミュニティのツール | Practice Lab",
  "Free practice tools built and shared by other musicians. Filter by instrument and level, play one in your browser, or copy it and change it.":
    "ほかのミュージシャンが作って共有した無料の練習ツールです。楽器やレベルで絞り込み、ブラウザで使うか、コピーして自分用に変更できます。",
  'Take "{title}" out of the community?':
    "「{title}」をコミュニティから取り下げますか？",
  "Ratings stay attached in case you publish it again.":
    "再公開したときのために、評価はそのまま残ります。",
  Unpublish: "公開を取り消す",
  'Couldn\'t unpublish "{title}".': "「{title}」の公開を取り消せませんでした。",
  "Couldn't add it to your library.": "ライブラリに追加できませんでした。",
  "Practice tools other musicians built and shared.":
    "ほかのミュージシャンが作って共有した練習ツール。",
  "Open one and practice, or add a copy to your library.":
    "開いて練習するか、コピーをライブラリに追加しましょう。",
  "Accounts aren't set up here, so this catalog lives on this device.":
    "ここではアカウントが設定されていないため、このカタログはこの端末に保存されます。",
  "Publish one of your tools": "自分のツールを公開する",
  "Search community tools": "コミュニティのツールを検索",
  "Search: intervals, swing, bass clef…": "検索：音程、スウィング、ヘ音記号…",
  Category: "カテゴリ",
  "All categories": "すべてのカテゴリ",
  "More filters": "その他の絞り込み",
  Instrument: "楽器",
  "Any instrument": "すべての楽器",
  Level: "レベル",
  "Any level": "すべてのレベル",
  Sort: "並べ替え",
  Newest: "新しい順",
  "Top rated": "評価の高い順",
  "The community didn't load.": "コミュニティを読み込めませんでした。",
  "No tools here yet. Check back soon.":
    "まだツールがありません。また見に来てください。",
  "Nobody has published a tool yet. Open one of [your tools](/tools) and choose **Publish to community** to be the first.":
    "まだ誰もツールを公開していません。[自分のツール](/tools)を開き、**コミュニティに公開**を選んで最初の1人になりましょう。",
  "No tools match.": "一致するツールはありません。",
  "{count} tools match · {order}": "一致するツール {count} 件 · {order}",
  "top rated first": "評価の高い順",
  "newest first": "新しい順",
  "{count} tools · {order}": "ツール {count} 件 · {order}",
  '"{title}" isn\'t published any more.':
    "「{title}」はもう公開されていません。",
  "Show more ({count} more)": "さらに表示（あと {count} 件）",
  Yours: "自分のもの",
  "by {name} · v{version} · {time}": "{name} · v{version} · {time}",
  you: "あなた",
  "Manage {title}": "{title}を管理",
  "Edit your original": "元のツールを編集",
  "Unpublishing…": "取り下げ中…",
  "Add {title} to my library": "{title}をマイライブラリに追加",
  "Open {title}": "{title} を開く",
  "Rated {rating} out of {max} by {count} people":
    "{count} 人の評価：{max} 点中 {rating} 点",
  "{count} ratings": "評価 {count} 件",
  "Couldn't copy the link. Open the tool and copy its address instead.":
    "リンクをコピーできませんでした。ツールを開いて、そのアドレスをコピーしてください。",
  "Your published tools": "公開中のツール",
  "Sign in to publish a version of a tool you built.":
    "自分で作ったツールの版を公開するにはログインしてください。",
  "Version {version}": "バージョン {version}",
  Published: "公開中",
  "Your library has a newer version, v{version}.":
    "ライブラリに新しいバージョン v{version} があります。",
  "Publish v{version} from its page": "v{version} はそのページから公開",
  "View in community": "コミュニティで見る",
  "Publish a tool": "ツールを公開",
  "Your tools couldn't be read.": "ツールを読み込めませんでした。",
  "Loading your tools…": "ツールを読み込んでいます…",
  "Build or customize a tool in your [library](/) first, then publish it here.":
    "まず[ライブラリ](/)でツールを作るかカスタマイズしてから、ここで公開してください。",
  "Every tool of yours is published.": "自分のツールはすべて公開済みです。",
  Tool: "ツール",
  "Choose one of your tools…": "自分のツールを選択…",
  Preview: "プレビュー",
  "· version {version}, as others will see it":
    "· バージョン {version}（ほかの人に見える状態）",

  // community/CommunityToolPage.tsx
  "A copy is yours to change. The published original stays as its creator made it.":
    "コピーは自由に変更できます。公開された元のツールは作成者が作ったままです。",
  "{title} | Practice Lab community": "{title} | Practice Lab コミュニティ",
  "Practice Lab community": "Practice Lab コミュニティ",
  "It stays in your library. Ratings stay attached in case you publish it again.":
    "ライブラリには残ります。再公開したときのために、評価もそのまま残ります。",
  "Couldn't unpublish it.": "公開を取り消せませんでした。",
  "This tool isn't published any more.": "このツールはもう公開されていません。",
  "Back to the community": "コミュニティに戻る",
  "this creator": "この作成者",
  "You blocked this creator": "この作成者をブロックしました",
  "You blocked {name}, so their tools, posts and reviews are hidden from you. [Back to the community](/community).":
    "{name} をブロックしたため、そのツール、投稿、レビューは表示されません。[コミュニティに戻る](/community)。",
  "Unblock {name}": "{name} のブロックを解除",
  "Thanks. The report went to the people who run Practice Lab; they'll review the tool.":
    "ありがとうございます。報告は Practice Lab の運営者に届きました。ツールを確認します。",
  Customize: "カスタマイズ",
  "Open in your tools": "マイツールで開く",
  "Open your copy": "自分のコピーを開く",
  "Add another copy": "もう1つコピーを追加",
  "Add to your tools": "マイツールに追加",
  Report: "報告",
  "Block {name}": "{name}をブロック",
  "Reports come from an account, so we can follow up and stop misuse. Sign in and the report form opens. To stop seeing this creator's tools now, use Block {name}.":
    "報告はアカウントから行います。対応や不正利用の防止のためです。ログインすると報告フォームが開きます。この作成者のツールを今すぐ非表示にするには、「{name}をブロック」を使ってください。",
  "by {name} · version {version} · updated {date}":
    "{name} · バージョン {version} · 更新日 {date}",
  "Rated 13+": "13歳以上",
  "You published this. Edit your original, then choose which version is public from its page.":
    "これはあなたが公開したツールです。元のツールを編集し、そのページで公開するバージョンを選んでください。",
  "You published this, but its original isn't in your library any more (it was deleted). Unpublish takes it out of the community.":
    "これはあなたが公開したツールですが、元のツールはライブラリにもうありません（削除されました）。「公開を取り消す」でコミュニティから取り下げられます。",
  "This tool didn't load.": "このツールを読み込めませんでした。",
  "Loading the tool…": "ツールを読み込んでいます…",

  // community/PublishPanel.tsx
  "Your account can't publish to the community.":
    "このアカウントはコミュニティに公開できません。",
  "{signIn} to share this tool with the community.":
    "このツールをコミュニティで共有するには{signIn}。",
  "Couldn't check whether this tool is published.":
    "このツールが公開中かどうかを確認できませんでした。",
  "The admins have warned your account about something you published.":
    "公開した内容について、管理者からこのアカウントに警告が出ています。",
  "This tool can't be published: {reason} Change it and try again, or use the feedback page if you think this is wrong.":
    "このツールは公開できません：{reason} 変更してもう一度試すか、間違いだと思う場合はフィードバックのページからお知らせください。",
  "the automatic check found a problem.":
    "自動チェックで問題が見つかりました。",
  "Couldn't publish it.": "公開できませんでした。",
  "Take this tool out of the community?":
    "このツールをコミュニティから取り下げますか？",
  "Note from the admins: {warning}": "管理者からのお知らせ：{warning}",
  "{published} (version {version}) as {name}":
    "{name} として{published}（バージョン {version}）",
  "Publish version {version} instead": "代わりにバージョン {version} を公開",
  "Anyone will be able to open, use and copy version {version} of {title}: its title, description and code. Your saved progress and other versions stay private.":
    "{title} のバージョン {version} を、誰でも開いて使い、コピーできるようになります（タイトル、説明、コード）。保存した練習の記録とほかのバージョンは非公開のままです。",
  "Show my name as": "表示する名前",
  "For (optional)": "対象（任意）",
  "Level (optional)": "レベル（任意）",
  Publish: "公開",
  "Publish to community": "コミュニティに公開",
  "Not published. Share it in the Community so other musicians can use it.":
    "未公開です。コミュニティで共有すると、ほかのミュージシャンも使えます。",

  // community/Ratings.tsx
  "Your rating out of {max}": "あなたの評価（{max}点満点）",
  "{rating} out of {max}": "{max}点中{rating}点",
  "Couldn't save your review.": "レビューを保存できませんでした。",
  "Couldn't delete your review.": "レビューを削除できませんでした。",
  "Your review was deleted.": "レビューを削除しました。",
  "Ratings and reviews": "評価とレビュー",
  "No ratings yet": "まだ評価はありません",
  "The ratings couldn't be loaded.": "評価を読み込めませんでした。",
  "You wrote this post, so you can't rate it.":
    "自分の投稿なので評価できません。",
  "You published this tool, so you can't rate it.":
    "自分で公開したツールなので評価できません。",
  "Your rating": "あなたの評価",
  "Rate this post from 1 to {max}": "この投稿を1〜{max}で評価",
  "Rate this tool from 1 to {max}": "このツールを1〜{max}で評価",
  "Short review": "短いレビュー",
  "What did it help you practice? (optional)":
    "何の練習に役立ちましたか？（任意）",
  "Sign in to post": "ログインして投稿",
  "Update review": "レビューを更新",
  "Post review": "レビューを投稿",
  "Ratings are posted under your first name.":
    "評価は名（ファーストネーム）で投稿されます。",
  "Delete my review": "自分のレビューを削除",
  "Thanks! Your review is posted as {name}.":
    "ありがとうございます！レビューは {name} として投稿されました。",
  Block: "ブロック",

  // community/ReportForm.tsx
  "Doesn't work or is broken": "動かない・壊れている",
  "Harmful, offensive or inappropriate": "有害・不快・不適切",
  "Spam or misleading": "スパム・誤解を招く",
  "Copies someone else's work": "他人の作品のコピー",
  "Something else": "その他",
  "Couldn't send the report: {message}":
    "報告を送信できませんでした：{message}",
  "Report this tool": "このツールを報告",
  "What's wrong?": "どんな問題ですか？",
  "Details (optional)": "詳細（任意）",
  "Reports go privately to the people who run Practice Lab, not to the publisher. If the tool breaks the rules it is taken down; the publisher isn't told who reported it.":
    "報告は公開者ではなく、Practice Lab の運営者に非公開で届きます。ルール違反のツールは削除されます。誰が報告したかは公開者に知らされません。",

  // community/blocking.tsx
  "Blocked {who}. You won't see their tools, posts, ratings, reviews or comments; they aren't told. Unblock them any time in Settings.":
    "{who} をブロックしました。このユーザーのツール、投稿、評価、レビュー、コメントは表示されなくなります。相手には通知されません。ブロックはいつでも設定で解除できます。",
  "this person": "このユーザー",

  // files/ChooseFolder.tsx
  "Choose {folder} again": "{folder} をもう一度選ぶ",
  "Use a folder on this device": "このデバイスのフォルダを使う",

  // files/ConnectDrive.tsx
  "Your browser blocked the new tab, and this page stays as it is. Allow pop-ups for Practice Lab and try again, or connect {cloud} in My files.":
    "ブラウザが新しいタブをブロックしました。このページはそのままです。Practice Labのポップアップを許可してもう一度試すか、マイファイルで{cloud}を接続してください。",
  "{cloud} couldn't be opened. Try again.":
    "{cloud} を開けませんでした。もう一度お試しください。",
  "Connect again": "もう一度接続",
  "Connect {cloud}": "{cloud} を接続",

  // files/ConnectPage.tsx
  "My files | Practice Lab": "マイファイル | Practice Lab",
  "Open the app": "アプリを開く",
  "Going back to the Practice Lab app…": "Practice Lab アプリに戻っています…",
  "You're signed out here. Sign in to Practice Lab, then connect {cloud} in My files.":
    "ここではサインアウトしています。Practice Lab にサインインしてから、マイファイルで {cloud} を接続してください。",
  "You can close this tab and go on in the other one.":
    "このタブを閉じて、元のタブで続けられます。",
  "Connecting {cloud}…": "{cloud} に接続中…",

  // files/DriveBar.tsx
  "Uploading {count} files": "{count}個のファイルをアップロード中",
  "Syncing…": "同期中…",
  "Offline: {count} files wait to go up":
    "オフライン：{count}個のファイルがアップロード待ち",
  Offline: "オフライン",
  "Not connected any more": "接続が切れています",
  "Couldn't sync. It tries again by itself.":
    "同期できませんでした。自動的にもう一度試します。",
  "Not started": "未開始",
  "{count} files wait to go up": "{count}個のファイルがアップロード待ち",
  "Up to date": "最新の状態",
  "These files are only in this browser. Download the ones you want to keep: clearing browsing data deletes them. New saves go to your Downloads folder.":
    "これらのファイルはこのブラウザにしかありません。残したいものはダウンロードしてください。閲覧データを消去すると削除されます。新しく保存するものはダウンロードフォルダに入ります。",
  "Connect your own cloud storage to have these files on every device you sign in on.":
    "自分のクラウドストレージを接続すると、サインインするどのデバイスでもこれらのファイルを使えます。",
  "That didn't work. Try again.":
    "うまくいきませんでした。もう一度お試しください。",
  "{cloud} is disconnected. Your files stay there, and the ones on this device stay here.":
    "{cloud} の接続を解除しました。ファイルはそこに残り、このデバイスのファイルもここに残ります。",
  "{cloud} is disconnected, and your files stay in both places. {cloud} may still list Practice Lab among your connected apps. You can remove it there.":
    "{cloud} の接続を解除しました。ファイルは両方の場所に残ります。{cloud} の接続済みアプリに Practice Lab がまだ表示されることがあります。そこで削除できます。",
  Disconnect: "接続を解除",
  "Not everything is in {cloud} yet. Keep this page open until it is.":
    "まだすべてが{cloud}に入っていません。終わるまでこのページを開いたままにしてください。",
  "{cloud} is full. New files stay on this device until there is room.":
    "{cloud} の容量がいっぱいです。空きができるまで、新しいファイルはこのデバイスに残ります。",
  "Keep Practice Lab open while this uploads.":
    "アップロードが終わるまで Practice Lab を開いたままにしてください。",
  "Send now": "今すぐ送信",
  "{count} big files wait for Wi-Fi.":
    "{count}個の大きなファイルが Wi-Fi を待っています。",
  "Upload again": "もう一度アップロード",
  "{count} files went from {cloud} and were kept here.":
    "{count}個のファイルが {cloud} からなくなり、ここに残されました。",
  "Add them here": "ここに追加",
  "{count} files in this browser are from another account you connected before. They stay apart. If you add them here, they go to {cloud} too, whenever that is connected.":
    "このブラウザに、以前接続した別のアカウントのファイルが{count}件あります。別々に保管されています。ここに追加すると、接続中は{cloud}にもコピーされます。",
  "Sync them too": "これらも同期する",
  "Sync this folder too": "このフォルダも同期する",
  "My files here was synced with another account before.":
    "ここのマイファイルは以前、別のアカウントと同期されていました。",
  "This folder was synced with another account before.":
    "このフォルダは以前、別のアカウントと同期されていました。",
  "{count} files on this device go to {cloud}.":
    "このデバイスの{count}個のファイルが {cloud} に入ります。",
  "{count} files in this folder go to {cloud}.":
    "このフォルダの{count}個のファイルが {cloud} に入ります。",

  // files/FileList.tsx
  "{count} bytes": "{count} バイト",
  "{count} KB": "{count} KB",
  "{count} MB": "{count} MB",
  "Uploading, {count}%": "アップロード中、{count}%",
  "in {cloud}": "{cloud} にあります",
  "“{name}” couldn't be opened. It may have been moved.":
    "「{name}」を開けませんでした。移動された可能性があります。",
  "Opening…": "開いています…",
  "That isn't a valid tool file. {error}":
    "有効なツールファイルではありません。{error}",
  "This file is too big to open in a tool (over {count} MB).":
    "このファイルは大きすぎてツールで開けません（{count} MB超）。",
  "Delete {name}?": "{name} を削除しますか？",
  "It goes from My files on all your devices. It isn't in {cloud} as it is here, so this can't be undone.":
    "すべてのデバイスのマイファイルから消えます。いまの内容は {cloud} にないため、元に戻せません。",
  "It goes from My files on all your devices and from {cloud}, where you can still get it back for 30 days.":
    "すべてのデバイスのマイファイルと {cloud} から消えます。{cloud} では30日間は元に戻せます。",
  "It goes from My files and from the Files app. This can't be undone.":
    "マイファイルと「ファイル」App から削除されます。元に戻せません。",
  "It goes from this browser. This can't be undone.":
    "このブラウザから消えます。元に戻すことはできません。",
  "It goes from the folder on this computer. This can't be undone.":
    "このコンピュータのフォルダから削除されます。元に戻せません。",
  "Open in Library": "ライブラリで開く",
  "Open in {tool}": "{tool}で開く",
  "Open in a new tab": "新しいタブで開く",
  "Download a copy": "コピーをダウンロード",
  Rename: "名前を変更",
  Move: "移動",
  "New name": "新しい名前",
  "Move {name}": "{name} を移動",

  // files/MyFilesPage.tsx
  "Everything you save from Practice Lab, sorted into folders.":
    "Practice Lab で保存したものすべてを、フォルダ別に整理しています。",
  "This browser isn't letting Practice Lab keep files, so cloud storage such as Google Drive doesn't work here. That is usual in a private window: open Practice Lab in an ordinary one.":
    "このブラウザではPractice Labがファイルを保存できないため、Google ドライブなどのクラウドストレージはここでは使えません。プライベートウィンドウではよくあることです。通常のウィンドウでPractice Labを開いてください。",
  "your cloud storage": "クラウドストレージ",
  "Opening your files…": "ファイルを開いています…",
  "Everything you save from Practice Lab, sorted into folders. They're also in the Files app, under Practice Lab.":
    "Practice Lab で保存したものすべてを、フォルダ別に整理しています。「ファイル」App の「Practice Lab」にもあります。",
  "The folders Practice Lab makes": "Practice Lab が作るフォルダ",
  "Keep everything you save in Google Drive or Dropbox":
    "保存したものをすべて Google ドライブか Dropbox に残す",
  "Keep everything you save in {cloud}": "保存したものをすべて {cloud} に残す",
  "Connect it once. Every take, tool file, MIDI file and backup you save is then sorted into folders here and in a Practice Lab folder there, on every device you sign in on.":
    "接続は一度だけです。保存したテイク、ツールファイル、MIDI ファイル、バックアップは、ここと、接続先の Practice Lab フォルダに整理され、サインインするどのデバイスでも使えます。",
  "You're asked to allow it once. Practice Lab can't see anything else you keep there.":
    "許可を求められるのは一度だけです。そこにあるほかのものは Practice Lab からは見えません。",
  "You saved to {folder} before": "以前は {folder} に保存していました",
  "This browser has forgotten the folder, for example after clearing browsing data or on another computer. Browsers don't let a website keep a folder for you, so choose it again: pick {folder} in the window that opens, and Practice Lab carries on saving into the same Practice Lab folder.":
    "このブラウザーはフォルダーを忘れました（閲覧データを消去したときや、別のコンピューターの場合など）。ブラウザーはウェブサイトにフォルダーを保持させないため、もう一度選んでください。開いたウィンドウで {folder} を選ぶと、Practice Lab は同じ Practice Lab フォルダーへの保存を続けます。",
  "Until you choose it, saves go to your Downloads folder.":
    "選ぶまでは、保存したものはダウンロードフォルダーに入ります。",
  "Use a different folder": "別のフォルダーを使う",
  "Keep everything you save in a folder on this computer":
    "保存したものをすべてこのコンピュータのフォルダに",
  "Pick a folder once: Documents works well. Practice Lab makes a Practice Lab folder inside it and sorts every take, tool file, MIDI file and backup you save into folders you can open any time in Finder or File Explorer.":
    "フォルダを一度選ぶだけです（「書類」がおすすめ）。Practice Lab はその中に「Practice Lab」フォルダを作り、保存したテイク、ツールファイル、MIDI ファイル、バックアップをフォルダ別に整理します。Finder やエクスプローラーでいつでも開けます。",
  "Until you pick one, saves go to your Downloads folder as before.":
    "フォルダを選ぶまでは、これまでどおり「ダウンロード」に保存されます。",
  "Choose a folder": "フォルダを選ぶ",
  "Allow access to {folder}": "{folder} へのアクセスを許可",
  "Your browser asks again after it restarts before Practice Lab can save to {folder}. Until then, saves go to your Downloads folder.":
    "ブラウザは再起動後、Practice Lab が {folder} に保存する前にもう一度確認します。それまでは「ダウンロード」に保存されます。",
  "Allow access": "アクセスを許可",
  "Choose another folder": "別のフォルダを選ぶ",
  "The browser didn't allow it. Try again, or choose another folder.":
    "ブラウザに許可されませんでした。もう一度お試しいただくか、別のフォルダを選んでください。",
  "This browser saves each file to Downloads":
    "このブラウザではファイルは「ダウンロード」に保存されます",
  "Sign in to connect {cloud}": "ログインして{cloud}を接続",
  "Until then, each file you save is a download.":
    "それまでは、保存したファイルはそのつどダウンロードされます。",
  "To connect {cloud}, update your browser. It takes Safari 26 (on an iPhone or iPad, iOS 26), Chrome or Edge 109, Firefox 111, or a later version.":
    "{cloud}を接続するには、ブラウザを更新してください。Safari 26（iPhoneとiPadではiOS 26）、ChromeまたはEdge 109、Firefox 111、またはそれ以降のバージョンが必要です。",
  "To keep everything you save organized in a folder you choose, open Practice Lab in Chrome or Edge on a computer. Everything else works the same here.":
    "保存したものを選んだフォルダに整理するには、コンピュータの Chrome か Edge で Practice Lab を開いてください。ほかの機能はここでも同じように使えます。",
  "My files is coming to this app":
    "マイファイルはこのアプリにまもなく対応します",
  "For now, files you save open in the share sheet, as before.":
    "今のところ、保存したファイルはこれまでどおり共有シートで開きます。",
  "Folder:": "フォルダ：",
  "Change folder": "フォルダを変更",
  "The files stay in {folder} on this computer. New saves go to My files in this browser and to {cloud}.":
    "ファイルはこのコンピュータの {folder} に残ります。新しく保存したものは、このブラウザのマイファイルと {cloud} に入ります。",
  "The files stay in {folder} on this computer. New saves go to your Downloads folder until you choose a folder again.":
    "ファイルはこのコンピュータの {folder} に残ります。もう一度フォルダを選ぶまで、新しく保存したものは「ダウンロード」に入ります。",
  "Stop using": "使用をやめる",
  "Practice Lab can't open {folder} any more. It may have been moved or deleted.":
    "Practice Lab は {folder} を開けなくなりました。移動または削除された可能性があります。",
  "Your files couldn't be listed.": "ファイルの一覧を表示できませんでした。",
  "That folder couldn't be made. Try again.":
    "フォルダを作成できませんでした。もう一度お試しください。",
  "Adding…": "追加中…",
  "Add files": "ファイルを追加",
  "New folder": "新しいフォルダ",
  "Folder name": "フォルダ名",
  "Folder name, inside {folder}": "フォルダ名({folder} の中)",
  "Make folder": "フォルダを作成",
  "or drop files here: each goes in the folder for its kind.":
    "またはここにファイルをドロップ:種類ごとのフォルダに入ります。",
  "or drop files here, into {folder}.":
    "またはここにファイルをドロップして {folder} に追加。",
  "Search your files": "ファイルを検索",
  Name: "名前",
  "{count} files found": "{count} 件見つかりました",
  "No file matches that.": "一致するファイルはありません。",
  "Nothing saved yet": "まだ何も保存されていません",
  "When you save a take, a tool file, a MIDI file or a backup, it comes here, sorted into folders.":
    "テイク、ツールファイル、MIDI ファイル、バックアップを保存すると、ここにフォルダ別に整理されます。",
  "When you save a take, a tool file, a MIDI file or a backup, it goes into this folder, sorted into folders.":
    "テイク、ツールファイル、MIDI ファイル、バックアップを保存すると、このフォルダにフォルダ別に整理されます。",
  Folders: "フォルダ",
  Empty: "空",
  "{count} files": "{count} 件のファイル",
  Recent: "最近",
  Files: "ファイル",
  "This folder is empty.": "このフォルダは空です。",
  Folder: "フォルダ",
  "Added {name} to {folder}.": "{name} を {folder} に追加しました。",
  "Added {count} files.": "{count} 件のファイルを追加しました。",
  "{names} couldn't be added.": "{names} を追加できませんでした。",

  // files/MyFilesRow.tsx
  "Takes, tool files and backups you save":
    "保存したテイク、ツールファイル、バックアップ",

  // files/SavedToast.tsx
  "Saved to My files": "マイファイルに保存しました",
  "Saved to {folder}": "{folder} に保存しました",
  Show: "表示",
  "{name} couldn't be saved in My files":
    "{name} をマイファイルに保存できませんでした",
  "The share sheet opened instead.": "代わりに共有シートを開きました。",
  "It was downloaded instead.": "代わりにダウンロードしました。",
  "Keep what you save in your Google Drive?":
    "保存したものを Google ドライブに残しますか？",
  "Your files are then on every device you sign in on. Google asks you once; Practice Lab sees only the files it saves there.":
    "サインインするどのデバイスでもファイルを使えます。Google の確認は一度だけで、Practice Lab に見えるのは自分がそこに保存したファイルだけです。",
  "Downloaded {name}": "{name} をダウンロードしました",
  "It's in your Downloads folder. Connect your own cloud storage, and it goes there too, with what you save from now on.":
    "ダウンロードフォルダにあります。自分のクラウドストレージを接続すると、これから保存するものと一緒にそこにも入ります。",
  "{count} files were removed from this browser.":
    "このブラウザから{count}件のファイルを削除しました。",
  "Nothing was removed.": "何も削除されませんでした。",
  "The files couldn't all be removed.":
    "一部のファイルを削除できませんでした。",
  "Remove from this browser": "このブラウザから削除",
  Keep: "残す",
  "Keep everything you save in one organized folder on this computer.":
    "保存したものをすべて、このコンピュータの1つのフォルダに整理できます。",

  // files/account-files.ts
  "Your account wasn't deleted: we couldn't check for files that are only in this browser. Reload the page and try again.":
    "アカウントは削除されていません。このブラウザにしかないファイルがあるか確認できませんでした。ページを再読み込みして、もう一度お試しください。",
  "{count} files are only in this browser, not in your cloud storage. Download or delete them in My files first, then delete your account.":
    "{count}個のファイルはこのブラウザにしかなく、クラウドストレージにはありません。先にマイファイルでダウンロードするか削除してから、アカウントを削除してください。",

  // files/cloud-name.ts
  "Google Drive": "Google ドライブ",

  // files/directory-store.ts
  "That folder isn't there any more.": "そのフォルダはもうありません。",

  // files/layout.ts
  Recordings: "録音",
  "Sheet music & MIDI": "楽譜と MIDI",
  "Notes & data": "メモとデータ",
  Tools: "ツール",
  Backups: "バックアップ",
  Other: "その他",
  "Your audio": "マイオーディオ",

  // files/native-store.ts
  "That file is too big to save from the app (over 512 MB).":
    "このファイルは大きすぎてアプリから保存できません（512 MB 超）。",
  "That file couldn't be read.": "そのファイルを読み込めませんでした。",

  // files/pick.tsx
  "audio files": "音声ファイル",
  "video files": "動画ファイル",
  "image files": "画像ファイル",
  "text files": "テキストファイル",
  "Open a file": "ファイルを開く",
  "Opens {types}": "開ける形式: {types}",
  "From this device…": "このデバイスから…",
  "From My files": "マイファイルから",
  "Your browser wants your OK again before Practice Lab opens {folder}.":
    "Practice Lab が {folder} を開く前に、ブラウザが再度許可を求めています。",
  "The browser didn't allow it. Try again.":
    "ブラウザが許可しませんでした。もう一度お試しください。",
  "My files isn't set up in this browser.":
    "このブラウザではマイファイルが設定されていません。",
  "Your files couldn't be listed. Try again.":
    "ファイルを一覧表示できませんでした。もう一度お試しください。",
  "No files this can open yet": "まだ開けるファイルがありません",
  "Nothing in My files is a kind this opens ({types}). Add one on the My files page, or open one from this device.":
    "マイファイルに、ここで開ける形式 ({types}) のファイルがありません。マイファイルのページで追加するか、このデバイスから開いてください。",
  "Nothing in My files is a kind this opens. Add one on the My files page, or open one from this device.":
    "マイファイルに、ここで開ける形式のファイルがありません。マイファイルのページで追加するか、このデバイスから開いてください。",
  "My files is empty. Add files on the My files page.":
    "マイファイルは空です。マイファイルのページでファイルを追加してください。",
  "Files you can open": "開けるファイル",

  // files/store.ts
  "“{name}” can't be used as a name.": "「{name}」は名前に使えません。",

  // files/sync/drive-files.ts
  "{cloud} is connected. What you save now goes there too, on every device you sign in on.":
    "{cloud} を接続しました。これから保存するものは、サインインするどのデバイスでもそこに保存されます。",
  "{cloud} wasn't connected. Nothing changed.":
    "{cloud} は接続されませんでした。何も変わっていません。",
  "{cloud} didn't get your OK for Practice Lab's files, so nothing was connected. Try again, and press Allow or Continue there.":
    "{cloud} で Practice Lab のファイルへの許可が得られなかったため、接続されませんでした。もう一度試して、「許可」または「続行」を押してください。",
  "That took too long, or it was started with another account. Try again.":
    "時間がかかりすぎたか、別のアカウントで始められました。もう一度お試しください。",
  "{cloud} couldn't be connected. Try again.":
    "{cloud} を接続できませんでした。もう一度お試しください。",
  "{count} files stay in this browser":
    "{count}件のファイルがこのブラウザに残っています",
  "They aren't in {cloud} yet. Sign in here again to add them. Removing them can't be undone.":
    "まだ{cloud}に保存されていません。追加するには、ここで再度ログインしてください。削除すると元に戻せません。",
  "{cloud} couldn't be reached, so some may not be there yet. Sign in here again to bring them up to date. Removing them can't be undone.":
    "{cloud}に接続できなかったため、まだ保存されていないファイルがあるかもしれません。ここで再度ログインすると同期されます。削除すると元に戻せません。",
  "They're from another account you connected before, so these may be the only copies. They're in My files when you sign in here again. Removing them can't be undone.":
    "以前接続した別のアカウントのファイルなので、これが唯一のコピーかもしれません。ここで再度ログインすると「マイファイル」にあります。削除すると元に戻せません。",
  "{cloud} isn't connected, so these may be the only copies. They're in My files when you sign in here again. Removing them can't be undone.":
    "{cloud}に接続されていないため、これが唯一のコピーかもしれません。ここで再度ログインすると「マイファイル」にあります。削除すると元に戻せません。",
  "{cloud} is connected. Open My files to choose whether the files you already have go there too.":
    "{cloud} を接続しました。すでにあるファイルもそこに入れるかどうかは、マイファイルで選べます。",
  "{name} was changed in two places. Both are in My files; the one from here is now {kept}.":
    "{name} は2か所で変更されました。どちらもマイファイルにあり、ここのものは {kept} という名前になりました。",
  "{count} files went from {cloud} at once. The copies here were kept.":
    "{count}個のファイルが {cloud} から一度になくなりました。ここのコピーは残されました。",

  // files/usePick.ts
  "That folder couldn't be used. Try another one.":
    "そのフォルダは使えませんでした。別のフォルダをお試しください。",

  // guides/GuidesPage.tsx
  "By {site}. Updated {date}.": "{site} 作成。{date}更新。",

  // guides/messages.ts
  "Learn how to build a custom practice tool, turn lesson notes into timed drills, and schedule your music practice with routines and the calendar.":
    "自分専用の練習ツールの作り方、レッスンのメモを時間付きのドリルにする方法、ルーティンとカレンダーで音楽の練習を予定に組む方法を紹介します。",
  "How Practice Lab fits together": "Practice Lab のしくみ",
  "Tools, then routines, then practice.": "ツール、ルーティン、そして練習へ。",
  "How do I use the practice tools?": "練習ツールはどう使うの？",
  "Words we use": "用語集",
  "For developers": "開発者向け",
  "More guides": "ほかのガイド",
  "Guide not found | Practice Lab": "ガイドが見つかりません | Practice Lab",
  "Guide not found": "ガイドが見つかりません",
  "All guides": "すべてのガイド",
  "Build a practice tool": "練習ツールを作る",
  "Describe what you want to work on and get a working tool in about a minute.":
    "取り組みたいことを書くだけで、1分ほどで使えるツールができます。",
  'On the [Library](/), describe it in a sentence under *Build your own music tool*: "a metronome that drops out every fourth bar", "flashcards for notes on the bass clef up to two ledger lines", "trade fours with me over a blues in F".':
    "[ライブラリ](/)の *自分だけの音楽ツールを作る* で、作りたいツールを1文で説明します。例：「4小節ごとに1小節消えるメトロノーム」「ヘ音記号で加線2本までの音のフラッシュカード」「F のブルースで4小節ずつ掛け合いをして」。",
  "Press **Build tool**. Free AI tool builds need an account: sign in to use the free hosted AI allowance when available. Without signing in, add your own OpenRouter key. You can buy credits in [Plan & billing](/settings#billing) or add your own OpenRouter key in [AI settings](/settings#ai). Under *Options* you can pick the model and how hard it thinks, when you pay with your own key or credits.":
    "**ツールを作成**を押します。無料の AI でツールを作るにはアカウントが必要です。ログインすると、無料の AI 枠が使えるときに利用できます。ログインしない場合は、自分の OpenRouter キーを追加してください。クレジットは[プランとお支払い](/settings#billing)で購入でき、自分の OpenRouter キーは [AI 設定](/settings#ai)で追加できます。自分のキーやクレジットで支払う場合は、*オプション*でモデルと思考の深さを選べます。",
  'The tool opens in the Workshop. Try it. If it isn\'t right, describe the change ("make the clicks louder, add a tempo slider") and press **Change this tool**. Then press **Keep change**, or **Undo** to go back.':
    "ツールが Workshop で開きます。試してみましょう。思いどおりでなければ変更内容を書き（「クリックを大きく、テンポのスライダーを追加」）、**Change this tool** を押します。その後 **Keep change** を押すか、**元に戻す**で戻ります。",
  "If a tool shows an error, it goes back to the AI for up to two automatic fixes, or press **Fix with AI** in its console.":
    "ツールにエラーが出ると、最大2回まで AI が自動で修正します。コンソールの **Fix with AI** を押して直すこともできます。",
  "Not sure what to ask for? Start from one of the ready-made templates (metronomes, ear training, rhythm, sight-reading, theory, play-along) and press **Customize with AI**.":
    "何を頼めばいいかわからなければ、用意されたテンプレート（メトロノーム、イヤートレーニング、リズム、初見、理論、伴奏）から始めて **AIでカスタマイズ** を押しましょう。",
  "Practice with routines and the calendar": "ルーティンとカレンダーで練習する",
  "Put drills in order with timers and goals, plan them on days, and see what you did.":
    "タイマーと目標付きでドリルを並べ、日ごとに予定を組み、やったことを振り返ります。",
  "A **routine** is a list of drills. Each drill is a tool opened for a set number of minutes, with a goal and, when the tool has them, preset settings (tempo, level, which intervals).":
    "**ルーティン**はドリルのリストです。各ドリルは決まった時間だけ開くツールで、目標と、ツールにあればプリセット設定（テンポ、レベル、どの音程か）を持てます。",
  "On the [Calendar](/calendar), start the 10-minute warm-up, make a routine from scratch, or turn a lesson's plan into one.":
    "[カレンダー](/calendar)で10分のウォームアップを始めるか、ルーティンを一から作るか、レッスンの計画をルーティンにします。",
  "**Start** walks through the drills with a timer. A chime says time's up; you decide when to move on.":
    "**開始**を押すと、タイマー付きでドリルを順に進めます。時間になるとチャイムが鳴り、次へ進むタイミングは自分で決めます。",
  "The **recap** shows time spent and what each tool reported, and asks where to pick up next time. The calendar shows that note next time.":
    "**振り返り**には練習時間と各ツールの記録が表示され、次回どこから再開するかを聞かれます。そのメモは次回カレンダーに表示されます。",
  'Drag routines onto days to plan a week, or ask the practice planner ("I have a recital in three weeks"). Nothing changes until you accept its suggestions.':
    "ルーティンを日付にドラッグして1週間の予定を組むか、練習プランナーに相談します（「3週間後に発表会があります」）。提案を受け入れるまでは何も変わりません。",
  "Quizzes remember what you missed and bring those items back in later sessions about half the time. Each drill can turn this off.":
    "クイズは間違えたものを覚えていて、その後のセッションで半分ほどの割合でまた出題します。ドリルごとにオフにできます。",
  "How to practice with a metronome that drops out":
    "途中で消えるメトロノームでの練習法",
  "Use silent bars to check whether you keep a steady beat, then make the gaps longer as your timing improves.":
    "無音の小節で安定した拍を保てているか確かめ、タイミングが良くなってきたら無音を長くしていきます。",
  "How do I set up a gap click?": "無音入りクリックの設定方法は？",
  "Open the [metronome](/practice/online-metronome) and set **Go silent** to 2 bars in 4. If the gap feels too long, choose 1 bar in 4. Pick a comfortable tempo and repeat a short phrase or clap quarter notes through the silence.":
    "[メトロノーム](/practice/online-metronome)を開き、**Go silent** を「4小節のうち2小節」にします。無音が長すぎると感じたら、「4小節のうち1小節」にします。楽なテンポを選び、短いフレーズを繰り返すか、無音の間も4分音符で手拍子を続けます。",
  "How can I tell if I rushed or slowed down?":
    "走ったかもたったかはどうやってわかる？",
  "Listen for the first click after the gap. If you expected the downbeat before it sounded, you rushed. If it sounded before you expected it, you slowed down. Keep counting through the gap and try again with the same settings.":
    "無音の後の最初のクリックをよく聞きます。鳴る前に1拍目が来ると思っていたら、走っています。思ったより先に鳴ったら、もたっています。無音の間も数え続け、同じ設定でもう一度試しましょう。",
  "Can I do this in two minutes?": "2分でできる？",
  "Set **80 BPM** and **Go silent** to 2 bars in 4, then press Play. Clap or play quarter notes for the two bars of clicks and keep going through the two silent bars. Check where you land when the click returns. Repeat three times, then try the same drill with a short phrase from a song you're learning.":
    "**80 BPM** と **Go silent** を「4小節のうち2小節」に設定し、Play を押します。クリックの2小節は手拍子か4分音符で刻み、そのまま無音の2小節も続けます。クリックが戻ったときにどこにいるかを確認します。3回繰り返したら、練習中の曲の短いフレーズで同じドリルをやってみましょう。",
  "To see how early or late you are in milliseconds, use [Groove Pads](/practice/online-drum-machine): let the band drop out, and keep pressing **Tap the beat** until it comes back.":
    "何ミリ秒早い・遅いかを見るには、[Groove Pads](/practice/online-drum-machine)を使います。バンドを休ませ、戻ってくるまで **Tap the beat** を押し続けます。",
  "Can the metronome drop beats at random?":
    "メトロノームの拍をランダムに消せますか？",
  "Yes. Under **Go silent**, choose 1 beat in 10, 1 beat in 4 or half the beats. The first beat of every bar always stays; any of the others can go missing, so you can't lean on the next click. Start with 1 beat in 10 at a tempo that feels easy, or [open it with 1 beat in 4 missing](/practice/online-metronome?settings=eyJzaWxlbnRCZWF0cyI6IjAuMjUifQ).":
    "はい。**Go silent** で「10拍に1拍」「4拍に1拍」「半分の拍」を選びます。各小節の1拍目は必ず鳴りますが、それ以外の拍はどれも消える可能性があるので、次のクリックに頼れません。楽なテンポで「10拍に1拍」から始めるか、[4拍に1拍が消える設定で開きます](/practice/online-metronome?settings=eyJzaWxlbnRCZWF0cyI6IjAuMjUifQ)。",
  "When should I make it harder?": "いつ難しくすればいい？",
  "Once you land with the click three times in a row, choose a longer gap, up to 4 bars in 8. When you can hold the pulse through it, turn on **Speed up** to build up to your target tempo.":
    "3回続けてクリックとぴったり合ったら、もっと長い無音を選びます（最大で8小節のうち4小節）。その間も拍を保てるようになったら、**Speed up** をオンにして、目標テンポまで少しずつ上げていきましょう。",
  "Send a student an exercise that is already set up":
    "設定済みの練習を生徒に送る",
  "Choose the tempo and settings, copy one link, and your student opens exactly that. No account needed.":
    "テンポと設定を選んでリンクを1つコピーすれば、生徒はそのままの状態で開けます。アカウントは不要です。",
  "Every ready-made tool with settings can open the way you set it. Your student opens the link on a phone, tablet or computer and starts. Neither of you needs an account.":
    "設定のある既製のツールは、どれも選んだとおりの状態で開けます。生徒はスマートフォン、タブレット、パソコンでリンクを開いて始めるだけです。先生にも生徒にもアカウントは要りません。",
  "How do I make the link?": "リンクはどう作りますか？",
  "Open a tool, such as the [metronome](/practice/online-metronome), and press **Share**.":
    "[メトロノーム](/practice/online-metronome)などのツールを開き、**共有** を押します。",
  "Turn on **Choose settings for the link** and set the exercise there: the tempo, for example, or how many bars go silent. The link carries only the settings listed there, as you choose them there, not what is set in the tool at that moment.":
    "**リンクの設定を選ぶ** をオンにして、そこで練習を設定します。たとえばテンポや、無音にする小節の数です。リンクに入るのは、そこに表示される設定を、そこで選んだ内容だけで、その時点でツールに設定されている内容ではありません。",
  "Press **Copy link** and send it in a message, an email or your lesson notes.":
    "**リンクをコピー** を押し、メッセージ、メール、レッスンのメモなどで送ります。",
  "Which exercises can I send right now?": "今すぐ送れる練習はどれですか？",
  "Open one of these, try it, then copy its address.":
    "次のどれかを開いて試し、そのアドレスをコピーしてください。",
  "[Keep the beat through two silent bars](/practice/online-metronome?settings=eyJzaWxlbnRCYXJzIjoiMi0yIn0): two bars of clicks, two bars of nothing.":
    "[無音の2小節の間も拍を保つ](/practice/online-metronome?settings=eyJzaWxlbnRCYXJzIjoiMi0yIn0)：クリックが2小節、無音が2小節。",
  "[Read and tap quarters and eighths](/practice/rhythm-reading-practice?settings=eyJicG0iOjYwfQ) at 60 BPM, with each tap marked early, late or on time.":
    "[4分音符と8分音符を読んでタップする](/practice/rhythm-reading-practice?settings=eyJicG0iOjYwfQ)：60 BPM。タップごとに早い、遅い、ぴったりが表示されます。",
  "[Name notes on the bass clef](/practice/note-reading-practice?settings=eyJjbGVmIjoiYmFzcyJ9), one at a time.":
    "[ヘ音記号の音名を答える](/practice/note-reading-practice?settings=eyJjbGVmIjoiYmFzcyJ9)：1音ずつ。",
  "[Hear seconds and thirds](/practice/interval-ear-training?settings=eyJmb2N1cyI6InNtYWxsIn0), each going up from a different starting note.":
    "[2度と3度を聞き分ける](/practice/interval-ear-training?settings=eyJmb2N1cyI6InNtYWxsIn0)：上行形で、始まりの音は毎回変わります。",
  "[Play Ode to Joy from the bass clef](/practice/sight-reading-practice?settings=eyJ0dW5lIjoib2RlLWJhc3MiLCJ0aW1pbmciOiJmcmVlIn0) at any pace, while the microphone checks the notes.":
    "[ヘ音記号で「歓喜の歌」を弾く](/practice/sight-reading-practice?settings=eyJ0dW5lIjoib2RlLWJhc3MiLCJ0aW1pbmciOiJmcmVlIn0)：好きな速さで。マイクが音を確かめます。",
  "What does my student see?": "生徒には何が見えますか？",
  "The tool, with a line that says it was opened with shared settings. The same link works every day, and **Use my own settings** goes back to theirs.":
    "ツールと、共有された設定で開いているという表示です。同じリンクは毎日使えます。**自分の設定を使う** を押すと、生徒自身の設定に戻ります。",
  "Will I know if they did it?": "練習したかどうかはわかりますか？",
  "No, the link doesn't report back to you. Ask for something you can check at the next lesson: the fastest tempo that stayed steady, or the bar where the beat slipped.":
    "いいえ、リンクから報告は届きません。次のレッスンで確かめられることを課題にしましょう。たとえば、安定して弾けた最も速いテンポや、拍がずれた小節です。",
  "How to play 3 against 2 with both hands": "3対2を両手で演奏する方法",
  "Learn it as one rhythm, count six, then put your hands together slowly. The same way works for 4 against 3.":
    "まず1つのリズムとして覚え、6つ数え、それからゆっくり両手を合わせます。4対3も同じ方法で練習できます。",
  "In 3 against 2, one hand plays three even notes in the time the other plays two. It feels hard while you try to hear two rhythms at once. Learn it first as a single rhythm shared between your hands.":
    "3対2では、片手が均等な3つの音を弾く間に、もう片方の手が2つの音を弾きます。2つのリズムを同時に聞こうとすると難しく感じます。まずは両手で分け合う1つのリズムとして覚えましょう。",
  "How do I count 3 against 2?": "3対2はどう数えますか？",
  "Count a slow, even **1 2 3 4 5 6**. The hand with three notes plays on 1, 3 and 5. The hand with two plays on 1 and 4. So you play both hands together, then three, two, three: long, short, short, long.":
    "ゆっくり均等に **1 2 3 4 5 6** と数えます。3つの音の手は1、3、5で、2つの音の手は1と4で弾きます。つまり、両手同時のあと、3の手、2の手、3の手の順になり、長い、短い、短い、長い、というリズムです。",
  "How do I practice it with both hands?": "両手でどう練習しますか？",
  "Open the [polyrhythm trainer with both voices on](/practice/polyrhythm-trainer?settings=eyJicG0iOjUwLCJwbGF5IjoiYm90aCJ9) at 50 BPM and press Play. Listen to the first cycle.":
    "[両方の声部を選んだポリリズム練習](/practice/polyrhythm-trainer?settings=eyJicG0iOjUwLCJwbGF5IjoiYm90aCJ9)を50 BPMで開き、Play を押します。最初の1周は聞くだけにしましょう。",
  "Tap the high voice, which has three, with your left hand (**F** on a computer) and the low voice, which has two, with your right (**J**). Each tap tells you if it was early or late.":
    "3つの音の高い声部を左手（パソコンでは **F**）で、2つの音の低い声部を右手（**J**）でタップします。タップごとに早いか遅いかがわかります。",
  "If it falls apart, choose one voice under **You play** and let the tool play the other. Do that for each hand, then go back to both.":
    "崩れてしまうときは、**You play** で片方の声部だけを選び、もう片方はツールに任せます。左右それぞれで練習してから、両方に戻ります。",
  "When a few cycles in a row score 90 or more, raise the tempo a little.":
    "何周か続けて90点以上になったら、テンポを少し上げます。",
  "Choose **2 against 3** to swap, so that your other hand has the three.":
    "**2 against 3** を選ぶと入れ替わり、反対の手が3つの音になります。",
  "How do I play 4 against 3?": "4対3はどう演奏しますか？",
  "The same way, counting twelve. The hand with four notes plays on 1, 4, 7 and 10, and the hand with three on 1, 5 and 9. [Open 4 against 3](/practice/polyrhythm-trainer?settings=eyJyYXRpbyI6IjQ6MyIsImJwbSI6NDAsInBsYXkiOiJib3RoIn0) at 40 BPM and learn it one hand at a time.":
    "同じ方法で、12まで数えます。4つの音の手は1、4、7、10で、3つの音の手は1、5、9で弾きます。[4対3を開き](/practice/polyrhythm-trainer?settings=eyJyYXRpbyI6IjQ6MyIsImJwbSI6NDAsInBsYXkiOiJib3RoIn0)、40 BPMで片手ずつ覚えましょう。",
  "Where will I use it?": "どんなところで使いますか？",
  "In piano music such as Debussy's Arabesque No. 1, where triplets in the right hand run over eighth notes in the left, and anywhere you want a triplet feel over a straight beat.":
    "ドビュッシーの「アラベスク第1番」のように、右手の3連符が左手の8分音符の上を流れるピアノ曲や、ストレートなビートの上に3連符のノリがほしい場面で使います。",
  "How to solo over your own chord changes":
    "自分のコード進行でソロを練習する方法",
  "Type the chords you're working on, let a band play them at your tempo, and practice landing on the right notes.":
    "練習中のコードを入力し、自分のテンポでバンドに演奏させて、合う音に着地する練習をします。",
  "A backing track helps most when it has your chords in it. Enter the changes you're working on, and bass, drums and chords play them slowly.":
    "伴奏は、自分が練習しているコードが入っているときに最も役立ちます。練習中の進行を入力すれば、ベース、ドラム、コードがゆっくり演奏します。",
  "Open [Chord Play-Along](/practice/chord-progression-play-along) and press **Clear**. For Dm7 G7 Cmaj7, press **D**, **Minor**, **Dm7** and **Next chord**, then **G**, **G7** and **Next chord**, then **C** and **Cmaj7**. Or press **Type** and write them: `Dm7 G7 Cmaj7`.":
    "[コード進行の伴奏](/practice/chord-progression-play-along)を開き、**Clear** を押します。Dm7 G7 Cmaj7 なら、**D**、**Minor**、**Dm7**、**Next chord**、次に **G**、**G7**、**Next chord**、最後に **C**、**Cmaj7** の順に押します。または **Type** を押して `Dm7 G7 Cmaj7` のように入力します。",
  "Choose a groove under **Band**, and a tempo slow enough to say each chord's name before it arrives. Press Play.":
    "**Band** でグルーヴを選び、次のコードが来る前にコード名を言えるくらいゆっくりしたテンポにして、Play を押します。",
  "Under **Show**, choose the scale on piano or guitar to see the notes that fit each chord.":
    "**Show** でピアノまたはギターのスケールを選ぶと、各コードに合う音が見えます。",
  "What should I practice first?": "何から練習すればよいですか？",
  "**Landing notes.** Play only the third of each chord, on beat one: F on Dm7, B on G7, E on Cmaj7. Your line should tell a listener which chord it is, even without the band.":
    "**着地する音。** 各コードの3度だけを1拍目に弾きます。Dm7 では F、G7 では B、Cmaj7 では E です。バンドがなくても、どのコードかが伝わるラインを目指します。",
  "**One rhythm.** Keep one short rhythm and change only the notes as the chords move.":
    "**1つのリズム。** 短いリズムを1つ保ち、コードが変わるときは音だけを変えます。",
  "**The hard spot.** Press **Loop bars**, then the first and last bar of the change that trips you up.":
    "**難しいところ。** **Loop bars** を押し、つまずくコードチェンジの最初と最後の小節を押します。",
  "How do I take it through all 12 keys?": "12の調すべてで練習するには？",
  "In the tool's settings, under **Each time through**, set **Change key** to go up a 4th each time. [Open a ii–V–I that does this](/practice/chord-progression-play-along?settings=eyJwcm9ncmVzc2lvbiI6IkRtNyBHNyBDbWFqNyBDbWFqNyIsImRydW1zIjoic3dpbmciLCJrZXlzIjoiNSIsImJhc3MiOiJ3YWxraW5nIn0).":
    "ツールの設定の **Each time through** で、**Change key** を、毎回4度上がるように設定します。[そのように動く ii–V–I を開く](/practice/chord-progression-play-along?settings=eyJwcm9ncmVzc2lvbiI6IkRtNyBHNyBDbWFqNyBDbWFqNyIsImRydW1zIjoic3dpbmciLCJrZXlzIjoiNSIsImJhc3MiOiJ3YWxraW5nIn0)。",
  "How to slow down and loop part of a song":
    "曲の一部をゆっくり、くり返し練習する方法",
  "Open a recording in your browser, loop the hard bars, slow them down without changing the pitch, and work back up to full speed.":
    "ブラウザで録音を開き、難しい小節をループして、音の高さを変えずにテンポを落とし、少しずつ元の速さに戻します。",
  "Learning a part from a recording goes faster when you hear a few bars again and again, slowly. [Song Studio](/practice/song-chords-tempo-key-score) does that with an audio file you have, and finds the bars for you.":
    "録音からパートを覚えるときは、数小節をゆっくり何度も聞くほうが早く身につきます。[Song Studio](/practice/song-chords-tempo-key-score) は手持ちの音声ファイルでそれができ、小節も見つけてくれます。",
  "How do I loop the hard part?": "難しいところはどうループしますか？",
  "Press **Open a song** and choose a file. It listens for a few seconds and writes the chords bar by bar.":
    "**Open a song** を押してファイルを選びます。数秒間聞き取り、コードを1小節ずつ書き出します。",
  "Press **Chords**. On that page Play plays your recording. On the lead sheet and the full score, choose **The recording** to hear it instead of the written notes.":
    "**Chords** を押します。そのページでは Play で録音が再生されます。リードシートとフルスコアでは **The recording** を選ぶと、書かれた音符の代わりに録音が聞けます。",
  "Under **Loop**, choose 1, 2, 4 or 8 bars, or this section. Then press the bar where the loop should start.":
    "**Loop** で1、2、4、8小節、またはこのセクションを選びます。次に、ループを始めたい小節を押します。",
  "Under **Speed**, start at 50% or 60%. The pitch stays the same, so you can play along in tune.":
    "**Speed** は50%か60%から始めます。音の高さは変わらないので、チューニングを変えずに合わせて弾けます。",
  "How slow should I start?": "どのくらいの速さから始めればよいですか？",
  "Slow enough to play the loop three times in a row without a mistake. Then go up one step: 60%, 70%, 75%, 80%, 90%, 100%. If a step falls apart, go back one and make the loop shorter.":
    "ループを3回続けて間違えずに弾ける速さです。そこから1段ずつ上げます：60%、70%、75%、80%、90%、100%。崩れたら1段戻し、ループを短くします。",
  "What if the bars are in the wrong place?": "小節の位置が違うときは？",
  "A computer can't always tell 60 beats a minute from 120, or where a bar starts. Press **Fix timing** and choose half or double tempo, or move the bar line. The fix is kept for that song.":
    "コンピューターは、1分間に60拍と120拍の違いや、小節の始まりをいつも判断できるわけではありません。**Fix timing** を押し、テンポを半分か倍にするか、小節線を動かします。直した内容はその曲に保存されます。",
  "Can I change the key?": "キーは変えられますか？",
  "Yes. **Key** moves the recording up or down by as many as 6 semitones, so you can play it where it suits your voice or instrument. The chords on the page are estimates: check them by ear.":
    "はい。**Key** で録音を上下に最大6半音動かせるので、声や楽器に合う高さで弾けます。ページのコードは推定なので、耳で確かめてください。",
  "Save, export and share your tools": "ツールを保存・エクスポート・共有する",
  "Keep a practice tool as a file, publish it to the Community, or send someone a copy that runs in any browser.":
    "練習ツールをファイルとして保存したり、コミュニティに公開したり、どのブラウザでも動くコピーを誰かに送ったりできます。",
  "**Saved automatically.** Every tool is saved in this browser, or in your account when you're signed in, so it's on every device.":
    "**自動で保存。** ツールはすべてこのブラウザに、ログイン中はアカウントに保存されるので、どの端末でも使えます。",
  "**Export** a tool as one `.html` file to keep or send it. If you import a different version of a tool you already have, you choose: keep both, or replace yours.":
    "ツールを1つの `.html` ファイルとして**エクスポート**すれば、保管したり送ったりできます。すでに持っているツールの別の版を読み込むときは、両方残すか、自分のツールを置き換えるかを選べます。",
  "**Publish** a tool to the [community](/community) under a name you choose. Anyone can use it, rate it out of 10, or add a copy to their own library to change. Your saved progress stays private. After you change the tool you can publish it again, or unpublish at any time.":
    "好きな名前でツールを[コミュニティ](/community)に**公開**できます。誰でも使ったり、10点満点で評価したり、コピーを自分のライブラリに追加して変更したりできます。保存した練習の記録は非公開のままです。ツールを変更したら再公開でき、いつでも公開を取り消せます。",
  "**Everything at once:** Settings → Your data exports every tool, lesson, routine and setting as one file you can import later. Importing brings back everything in it except the settings.":
    "**まとめて：** 設定 → あなたのデータ から、ツール、レッスン、ルーティン、設定をすべて1つのファイルにエクスポートし、あとで読み込めます。読み込むと、設定以外の内容がすべて戻ります。",
  "Turn a lesson into a routine": "レッスンをルーティンにする",
  "Paste a transcript or notes; get organized notes, a practice plan, tools and a routine.":
    "文字起こしやメモを貼り付けると、整理されたノート、練習計画、ツール、ルーティンができます。",
  "**From lesson notes to a daily routine, in minutes.** Paste what your teacher told you, or describe one drill. Practice Lab builds the tools, times them into a routine and puts it on your practice calendar, then recaps how it went. Lessons and the calendar are in [Settings → Beta features](/settings#beta).":
    "**レッスンのメモから毎日のルーティンまで、数分で。** 先生に言われたことを貼り付けるか、ドリルを1つ書きます。Practice Lab がツールを作り、時間を割り振ってルーティンにし、練習カレンダーに入れて、終わったら振り返りを出します。レッスンとカレンダーは[設定 → ベータ機能](/settings#beta)にあります。",
  "Open [Lessons → Add a lesson](/lessons/new). Paste a transcript (from Zoom, a voice recorder or a transcription app), open a `.txt`, `.vtt` or `.srt` file, or type your own notes.":
    "[レッスン → Add a lesson](/lessons/new) を開きます。文字起こし（Zoom、ボイスレコーダー、文字起こしアプリから）を貼り付けるか、`.txt`・`.vtt`・`.srt` ファイルを開くか、自分でメモを入力します。",
  '**Clean up with AI** fixes speech-to-text mistakes ("be flat" → B♭), drops small talk, and writes notes plus a practice plan of a few items with minutes and how to practice them.':
    "**Clean up with AI** は音声認識の間違い（「be flat」→ B♭）を直し、雑談を省いて、ノートと、時間と練習方法付きの数項目の練習計画を書きます。",
  "Each plan item links to a template that fits, or offers **Build a tool** with the lesson's context already filled in.":
    "計画の各項目には合うテンプレートへのリンクが付くか、レッスンの内容が入力済みの**ツールを作る**が表示されます。",
  "Press **Make a practice routine** to turn the plan into a routine, then plan it on the calendar.":
    "**Make a practice routine** を押すと計画がルーティンになるので、カレンダーで予定を組みます。",
  "The original transcript stays with the lesson, so you can redo the notes later. **Redo with AI** keeps plan items you checked off or built tools for, and replaces the notes and the rest of the plan.":
    "元の文字起こしはレッスンに残るので、あとでノートを作り直せます。**Redo with AI** は、チェック済みの項目やツールを作った項目を残し、ノートとプランの残りの項目を置き換えます。",
  "Where your data goes": "データの行き先",
  "What stays on your device, what syncs to your account, what goes to an AI provider, and how to remove it.":
    "端末に残るもの、アカウントに同期されるもの、AI プロバイダーに送られるもの、そして削除方法。",
  "On this device": "この端末",
  "Without an account, your tools, versions, saved progress, lessons, routines and settings are stored in this browser (IndexedDB and local storage). Your OpenRouter key is always stored here only, encrypted, and is never sent to Practice Lab. Microphone timing (measured from the bar above tools that listen) is kept per device.":
    "アカウントがない場合、ツール、版、練習の記録、レッスン、ルーティン、設定はこのブラウザ（IndexedDB とローカルストレージ）に保存されます。OpenRouter キーは常にここだけに暗号化して保存され、Practice Lab に送られることはありません。マイクのタイミング（音を聞くツールの上のバーで測定）は端末ごとに保存されます。",
  "In your account": "アカウント",
  "Sign in with Google and press Move to my account on the home page, and that data goes into your account (Google Firestore), so it follows you to other devices. Other musicians can't read it unless you share it. The person who runs Practice Lab can, to run the service. Your account record holds your name and when you were last active, for the admin dashboard; no email.":
    "Google でログインし、ホームで「アカウントに移す」を押すと、そのデータがアカウント（Google Firestore）に移り、ほかの端末でも使えるようになります。あなたが共有しないかぎり、ほかのミュージシャンは読めません。Practice Lab の運営者は、サービスの運営のために見ることができます。アカウントの記録には、管理画面のために名前と最終利用日時が保存されます。メールアドレスは保存されません。",
  "In your Google Drive, if you connect it": "Google ドライブ（接続した場合）",
  "[My files](/files) can keep a copy, in your own Google Drive, of what you save. The files go directly between your device and Google: we don't receive or store them, and Practice Lab can see only the files it puts there.":
    "[マイファイル](/files)では、保存したもののコピーをご自分の Google ドライブに置けます。ファイルはお使いのデバイスと Google の間で直接やり取りされ、私たちが受け取ったり保存したりすることはありません。Practice Lab から見えるのは、Practice Lab がそこに置いたファイルだけです。",
  "So you don't have to connect again each time, our server keeps an encrypted key for the connection. With it we keep your account ID, scrambled codes that stand for the connection and your Google account, when you connected, and when and how often it was last used, but not your Google email address or your files' names. A note of each time you press Connect is deleted within two days.":
    "毎回接続し直さなくて済むように、私たちのサーバーは接続用の鍵を暗号化して保管します。あわせて、アカウント ID、接続と Google アカウントを表す判読できないコード、接続した日時、接続が最近いつ、どのくらいの頻度で使われたかを保管しますが、Google のメールアドレスやファイル名は保管しません。「接続」を押すたびに残る記録は、2日以内に削除されます。",
  "If you haven't picked a folder on your computer, your browser keeps a copy of the files too; signing out removes the ones that are safely in your Drive. You can disconnect at any time in My files: we delete the key and ask Google to cancel it, and your files stay where they are. Deleting your account also deletes the key and leaves the files in your Drive. A key nobody has used for six months is deleted too.":
    "パソコンのフォルダーを選んでいない場合は、ブラウザにもファイルのコピーが残ります。サインアウトすると、ドライブに確実に保存されているものはブラウザから削除されます。接続はマイファイルでいつでも解除できます。解除すると、私たちは鍵を削除し、Google に無効化を依頼します。ファイルは今ある場所にそのまま残ります。Practice Lab のアカウントを削除すると鍵も削除されますが、ファイルはドライブに残ります。6か月間使われなかった鍵も削除されます。",
  "Sent to an AI provider": "AI プロバイダーに送られるもの",
  "When you build or change a tool, clean up a lesson, or use the planner, what you typed (and the tool or lesson involved) goes to OpenRouter and the model you chose. With your own key it goes straight from your browser; with free hosted AI it goes through Practice Lab's server, which keeps the cost, whether it worked, and the new tool's title, not what you typed.":
    "ツールを作ったり変更したり、レッスンを整理したり、プランナーを使ったりすると、入力した内容（と対象のツールやレッスン）が OpenRouter と選んだモデルに送られます。自分のキーならブラウザから直接送られます。無料の AI では Practice Lab のサーバーを経由し、サーバーには費用、成功したかどうか、新しいツールのタイトルが残り、入力内容は残りません。",
  "Sent from Song Studio": "Song Studio から送られるもの",
  "A song you open in [Song Studio](/practice/song-chords-tempo-key-score) is played and analysed on your device. If you ask it to separate the instruments, or to write each instrument apart, that recording is sent to our processing service (Modal) for that one job. The service keeps no copy: the recording is deleted when the job is done.":
    "[Song Studio](/practice/song-chords-tempo-key-score) で開いた曲は、お使いのデバイスで再生・解析されます。楽器の分離や、楽器ごとの採譜を頼むと、その録音はその作業のためだけに処理サービス（Modal）へ送られます。サービスにコピーは残りません。録音は作業が終わると削除されます。",
  Public: "公開されるもの",
  "Only what you publish to the community, and ratings and reviews you write, are public.":
    "公開されるのは、コミュニティに公開したものと、自分が書いた評価とレビューだけです。",
  "Inside tools": "ツールの中",
  "Tools run in a locked-down sandbox on a separate site. They can't reach the network, your account, your key or your other tools. A tool that listens gets pitch, timing and level from the app, never raw audio; MIDI notes stay on this device.":
    "ツールは別サイトの閉じたサンドボックスで動きます。ネットワーク、アカウント、キー、ほかのツールにはアクセスできません。音を聞くツールがアプリから受け取るのは音の高さ、タイミング、音量だけで、生の音声は渡りません。MIDI の音はこの端末にとどまります。",
  "Removing it": "削除するには",
  "[Settings → Your data](/settings) exports everything, deletes tools, lessons or routines in bulk, clears what this browser kept from before you signed in, and deletes your account with everything in it; tools you published to the Community stay up, without your name. The [privacy policy](/privacy) has the details.":
    "[設定 → あなたのデータ](/settings)では、すべてのエクスポート、ツール・レッスン・ルーティンの一括削除、ログイン前にこのブラウザが保存していたデータの消去、すべてを含めたアカウントの削除ができます。コミュニティに公開したツールは名前を外して残ります。詳しくは[プライバシーポリシー](/privacy)をご覧ください。",
  "Developer guide": "開発者ガイド",
  "How the app, the sandbox, the SDK, storage, Firebase and OpenRouter fit together.":
    "アプリ、サンドボックス、SDK、ストレージ、Firebase、OpenRouter のつながり。",

  // history/BuildHistory.tsx
  "Your tool {title} is ready.": "ツール {title} ができました。",
  "Your tool is ready.": "ツールができました。",
  Open: "開く",
  "A build failed: {error}": "作成に失敗しました：{error}",
  "A build failed.": "作成に失敗しました。",

  // legal/LegalPages.tsx
  "This page is in English. The English text is legally binding.":
    "このページは英語です。法的に有効なのは英語の文面です。",

  // lessons/LessonPage.tsx
  "Couldn't save the lesson.": "レッスンを保存できませんでした。",
  "Back to your lessons": "レッスンに戻る",
  "This lesson may have been deleted.":
    "このレッスンは削除された可能性があります。",
  "Couldn't delete the lesson.": "レッスンを削除できませんでした。",

  // library/BuildOnWebsite.tsx
  "**Want a tool made just for you?** Describe a drill on practicelabmusic.com and Practice Lab builds it. Sign in with the same account and it shows up here under Your tools.":
    "**自分専用のツールが欲しいですか？** practicelabmusic.com でドリルを説明すると、Practice Lab が作ります。同じアカウントでログインすると、ここの「マイツール」に表示されます。",
  "Build your own on the website": "ウェブサイトで自分のツールを作る",

  // library/HomeIntro.tsx
  "What is {site}?": "{site} とは？",
  "{site} is a free, browser-based practice lab for musicians: metronomes, ear trainers, tuners, rhythm and reading drills you can open with no account, plus routines that give each drill a few minutes and a calendar to plan your week.":
    "{site} は、ブラウザで使える演奏者向けの無料練習ラボです。メトロノーム、イヤートレーニング、チューナー、リズムや読譜のドリルをアカウントなしで開けます。ドリルごとに数分を割り当てるルーティンと、1週間を計画するカレンダーもあります。",
  "When no ready-made tool fits, describe the drill and AI builds one for you.":
    "ぴったりのツールがなければ、ドリルを説明すると AI が作ります。",
  "More about Practice Lab": "Practice Lab について詳しく",
  "All {count} free tools": "{count} 個の無料ツールすべて",

  // library/LibraryPage.tsx
  "{site}: start practicing": "{site}：練習を始める",
  "Build your own music tool": "自分だけの音楽ツールを作る",
  "e.g. Practice switching between G, C and D chords with a countdown":
    "例：カウントダウン付きで G、C、D のコードチェンジを練習",
  "Speak your idea": "アイデアを話して入力",
  "Build tool": "ツールを作成",
  "Paste lesson notes": "レッスンメモを貼り付け",
  "{title} already does this.": "{title} でできます。",
  "Open it": "開く",
  "free, no sign-in": "無料・ログイン不要",
  "Build my own anyway": "それでも自分で作る",
  "Already in the community:": "コミュニティにあるもの：",
  "Try one, or build your own.": "試してみるか、自分で作りましょう。",

  // library/PracticePage.tsx
  "That practice page doesn't exist.": "その練習ページは存在しません。",
  "See all tools": "すべてのツールを見る",
  "Couldn't add it to your tools.": "マイツールに追加できませんでした。",
  "Customize on the website": "ウェブサイトでカスタマイズ",
  "What it trains": "鍛えられること",
  "Related practice": "関連する練習",
  "The tool didn't load.": "ツールを読み込めませんでした。",

  // library/RecentlyDeleted.tsx
  'Couldn\'t restore "{title}".': "「{title}」を復元できませんでした。",
  'Delete "{title}" for good?': "「{title}」を完全に削除しますか？",
  "It and what it saved are deleted now, not in {count} days. This can't be undone.":
    "{count} 日後ではなく、今すぐツールと保存内容を削除します。元に戻せません。",
  "Delete for good": "完全に削除",
  "Recently deleted didn't load.": "最近削除したものを読み込めませんでした。",
  "Recently deleted": "最近削除したもの",
  "Tools you delete wait here for {count} days, then they're gone for good. Restoring a tool doesn't publish it to the community again, even if it was published before.":
    "削除したツールはここで {count} 日間保管され、その後完全に消えます。復元しても、以前公開していたツールがコミュニティに再公開されることはありません。",
  "Restored {tool}. It's back in your tools. If it was published, publish it again from its page to share it.":
    "{tool} を復元しました。マイツールに戻っています。公開していた場合は、ツールのページから公開し直すと共有できます。",
  "Deleted {when}": "{when}に削除",
  "Last day": "最終日",
  "{count} days left": "残り {count} 日",
  Restore: "復元",
  "Delete now": "今すぐ削除",

  // library/RelatedPractice.tsx
  "Free tools for the same practice": "同じ練習に使える無料ツール",

  // library/TemplatesPage.tsx
  "Ready-made practice tools. Open one and press Start.":
    "すぐ使える練習ツールです。開いて「スタート」を押してください。",
  "Search templates": "テンプレートを検索",
  "Search: metronome, ear training, theory…":
    "検索：メトロノーム、イヤートレーニング、理論…",
  Categories: "カテゴリー",
  "Recently opened": "最近開いたもの",
  "No templates match “{query}”.":
    "「{query}」に一致するテンプレートはありません。",
  New: "新着",
  "Practiced {when}": "{when}に練習",
  "Opened {when}": "{when}に開きました",

  // library/ToolCard.tsx
  "Template copy": "テンプレートのコピー",
  "From Community": "コミュニティから",
  TIME: "テンポ",
  PLAY: "合奏",
  RHY: "リズム",
  EAR: "聴音",
  TECH: "技術",
  READ: "初見",
  THRY: "理論",
  "Pictures aren't available right now.": "現在、画像は利用できません。",
  "No more pictures for now. Try again later.":
    "今はこれ以上画像を作れません。あとでもう一度お試しください。",
  "Can't draw a picture for this tool.": "このツールの画像は描けません。",
  "Couldn't draw a picture. Try again.":
    "画像を描けませんでした。もう一度お試しください。",
  "Drawing a picture…": "画像を描いています…",
  "Couldn't remove the picture. Try again.":
    "画像を削除できませんでした。もう一度お試しください。",
  "The export didn't finish.": "エクスポートが完了しませんでした。",
  "Made {date} · changed {when}": "{date} に作成 · {when}に変更",
  "Made {date}": "{date} に作成",
  "Not practiced on this device yet": "このデバイスではまだ練習していません",
  "More actions for {title}": "{title} のその他の操作",
  "Publish to the community…": "コミュニティに公開…",
  "Open in the community": "コミュニティで開く",
  "Draw a different picture": "別の画像を描く",
  "Draw a picture": "画像を描く",
  "Remove the picture": "画像を削除",
  "Export tool file": "ツールファイルをエクスポート",
  "Delete…": "削除…",
  "Open it in the community": "コミュニティで開く",

  // library/YouTubeLibraryPage.tsx
  "YouTube library | Practice Lab": "YouTube ライブラリ | Practice Lab",
  "Save YouTube videos and organize them for your lessons.":
    "YouTube の動画を保存して、レッスン用に整理できます。",
  "Couldn't load your video library.": "動画ライブラリを読み込めませんでした。",
  "This video is already in your library.":
    "この動画はすでにライブラリにあります。",
  "Remove saved video?": "保存した動画を削除しますか？",
  "Remove {title} from your library. Playlists, lessons and routines keep their copies of the link.":
    "{title} をライブラリから削除します。プレイリスト、レッスン、ルーティンにあるリンクは残ります。",
  "Remove video": "動画を削除",
  "Couldn't remove the video. Try again.":
    "動画を削除できませんでした。もう一度お試しください。",
  "Loading your videos…": "動画を読み込み中…",
  "Save a video to get started": "動画を保存して始めましょう",
  "Save a video": "動画を保存",
  "Saved videos": "保存した動画",
  "Filter by category": "カテゴリで絞り込む",
  "Find a saved video": "保存した動画を検索",
  "No saved videos match.": "一致する動画はありません。",
  Uncategorized: "未分類",
  Edit: "編集",
  "Add to lesson or routine": "レッスンやルーティンに追加",
  "Couldn't load your lessons.": "レッスンを読み込めませんでした。",
  "Couldn't load your routines.": "ルーティンを読み込めませんでした。",
  "This lesson is no longer available.": "このレッスンはもう利用できません。",
  "Couldn't attach the video.": "動画を追加できませんでした。",
  Destination: "追加先",
  Lesson: "レッスン",
  "Practice routine": "練習ルーティン",
  "Choose a lesson": "レッスンを選択",
  "Choose a practice routine": "練習ルーティンを選択",
  "Choose…": "選択…",
  "No saved lessons": "保存したレッスンはありません",
  "No saved routines": "保存したルーティンはありません",
  "Add video": "動画を追加",
  "Video added to the lesson.": "動画をレッスンに追加しました。",
  "Video added to the routine.": "動画をルーティンに追加しました。",
  "Paste a valid YouTube video link.":
    "有効な YouTube 動画のリンクを貼り付けてください。",
  "Enter a title for the video.": "動画のタイトルを入力してください。",
  "Couldn't save the video.": "動画を保存できませんでした。",
  "YouTube link": "YouTube のリンク",
  Title: "タイトル",
  "Category (optional)": "カテゴリ（任意）",
  "Saving…": "保存しています…",
  "Save changes": "変更を保存",
  "Save video": "動画を保存",

  // library/YourToolsPage.tsx
  "Your tools | Practice Lab": "マイツール | Practice Lab",
  "Every practice tool in your account.": "アカウント内のすべての練習ツール。",
  "Every practice tool you've built, customized or imported.":
    "作成・カスタマイズ・読み込みしたすべての練習ツール。",
  "{shown} of {total}": "{total} 件中 {shown} 件",
  "{count} tools": "{count} 個のツール",
  "Search your tools": "マイツールを検索",
  "Open a tool file (.html) someone shared, or one you exported":
    "誰かが共有した、または自分でエクスポートしたツールファイル（.html）を開きます",
  "Import tool file": "ツールファイルを読み込む",
  "Start from code you wrote or pasted":
    "書いた、または貼り付けたコードから始める",
  "Paste code": "コードを貼り付け",
  "One zip of every tool. Each file opens on its own in a browser.":
    "すべてのツールを1つの zip にまとめます。各ファイルはブラウザで単独で開けます。",
  "One zip of every tool. Each file opens on its own, and you can import it again.":
    "すべてのツールを1つの zip にまとめます。各ファイルは単独で開け、もう一度読み込むこともできます。",
  "Export all": "すべてエクスポート",
  "Your tools didn't load.": "ツールを読み込めませんでした。",
  "No tools yet": "まだツールがありません",
  "Open a template": "テンプレートを開く",
  "Tools you save are kept here.": "保存したツールはここに残ります。",
  "No matches": "一致するものはありません",
  "None of your tools match “{query}”. {action}":
    "「{query}」に一致するツールはありません。{action}",
  "Clear the search": "検索をクリア",

  // library/files.ts
  "The tool player didn't load. Try the export again.":
    "ツールのプレーヤーを読み込めませんでした。もう一度エクスポートしてください。",
  "There are no tools to export.": "エクスポートするツールがありません。",
  "You already have {title}": "{title} はすでにあります",
  "This file is a version of one of your tools. Keep both adds it as a new tool; Replace puts it in place of yours.":
    "このファイルはあなたのツールの別バージョンです。「両方残す」は新しいツールとして追加し、「置き換える」はあなたのツールと入れ替えます。",
  "Keep both": "両方残す",
  Replace: "置き換える",
  "That file is too large to be a tool file.":
    "ツールファイルにしては大きすぎます。",
  "Imported {name}": "読み込み: {name}",
  "Imported from {name}": "{name} から読み込み",
  "Replaced {title} with the file.": "{title} をファイルで置き換えました。",
  "just now": "たった今",
  "{count} min ago": "{count}分前",
  "{count} h ago": "{count}時間前",
  "{count} days ago": "{count}日前",

  // library/home/AppHome.tsx
  "Go to the rest of your tools": "ほかのツールを見る",
  "Recently deleted ({count}): restore a tool":
    "最近削除したもの（{count}）：ツールを復元",

  // library/home/HomeSections.tsx
  Continue: "続ける",
  "All tools": "すべてのツール",
  "Couldn't save the routine. Try again.":
    "ルーティンを保存できませんでした。もう一度お試しください。",
  "Your routines": "マイルーティン",
  "New routine": "新しいルーティン",
  "Your routines didn't load.": "ルーティンを読み込めませんでした。",
  "A routine plays a few tools in a row, with minutes for each.":
    "ルーティンは、いくつかのツールを順番に、それぞれ決めた分数で練習します。",
  "Try the 10-minute warm-up": "10分のウォームアップを試す",
  "{minutes} min": "{minutes}分",
  "{count} steps": "{count}ステップ",
  "Start {routine}": "{routine}を開始",
  Start: "開始",
  "New routine: pick its tools": "新しいルーティン：ツールを選ぶ",
  "Create routine": "ルーティンを作成",

  // library/home/YourSetups.tsx
  "Your setups didn't load.": "セットアップを読み込めませんでした。",
  'Removed "{name}".': "「{name}」を削除しました。",
  "Couldn't remove the setup. Try again.":
    "セットアップを削除できませんでした。もう一度お試しください。",
  "Your setups": "あなたのセットアップ",
  "{count} setups": "{count} 件のセットアップ",
  "{tool} · saved {when}": "{tool} · {when}に保存",
  'Remove "{name}"': "「{name}」を削除",

  // library/home/daily-five.ts
  "Any tempo and time signature, with accents.":
    "どんなテンポ・拍子にも対応、アクセント付き。",
  "Tune any instrument, or play long tones on a drone.":
    "どんな楽器もチューニング。ドローンに合わせてロングトーンも。",
  "Choose the chords; a band plays them with you.":
    "コードを選ぶと、バンドが一緒に演奏します。",
  "Name intervals, chords, scales and progressions.":
    "音程、コード、スケール、コード進行を答えます。",
  "Record a loop and play over it.": "ループを録音して、その上で演奏。",

  // library/template-update.ts
  "{title} (old copy)": "{title}（古いコピー）",
  "Kept before updating to the latest {title}":
    "最新の {title} に更新する前に残したコピー",
  "Updated to the latest {title}": "最新の {title} に更新",

  // live/EchoNotice.tsx
  "Turn music mode off": "音楽モードをオフにする",
  "{name} hears an echo of themselves.":
    "{name}さんに自分の音がエコーで聞こえています。",
  "The other person hears an echo of themselves.":
    "相手に自分の音がエコーで聞こえています。",
  "Your microphone is picking up your speakers. Headphones fix it. Turning music mode off helps most with talking, but can cut off long notes.":
    "マイクがスピーカーの音を拾っています。ヘッドホンを使えば解決します。音楽モードをオフにすると会話には効果的ですが、長い音が途切れることがあります。",

  // live/LiveRoomPage.tsx
  "Lost the connection to the lesson.": "レッスンとの接続が切れました。",
  "What was said after you saved the lesson isn't in it, because you changed its transcript. Copy it from here.":
    "レッスンを保存した後の発言は、文字起こしを変更したため保存版に入っていません。ここからコピーしてください。",
  "Couldn't end the lesson.": "レッスンを終了できませんでした。",
  "Back to live lessons": "ライブレッスンに戻る",
  "This live lesson doesn't exist. Check the link.":
    "このライブレッスンは存在しません。リンクを確認してください。",

  // live/PreCallCheck.tsx
  "The test sound came out of your speakers and into your microphone, so the other person would hear themselves back. Put headphones on and play it again, or turn music mode off.":
    "テスト音がスピーカーから出てマイクに入りました。このままだと相手に自分の音が返って聞こえます。ヘッドホンを着けてもう一度再生するか、音楽モードをオフにしてください。",
  "Your microphone didn't pick up the test sound, so the other person won't hear themselves back. If you didn't hear it either, turn your volume up.":
    "マイクはテスト音を拾わなかったので、相手に自分の音が返ることはありません。あなたにも聞こえなかった場合は、音量を上げてください。",
  "Couldn't tell whether your microphone heard it. Play it again while nothing else is sounding.":
    "マイクが拾ったかどうか判断できませんでした。ほかに音が鳴っていないときに、もう一度再生してください。",

  // practice/PlayRoutinePage.tsx
  "This device's storage is full, so this practice can't be picked up again after a reload. Save it when you finish.":
    "この端末の保存領域がいっぱいのため、再読み込みするとこの練習の続きから再開できません。終わったら保存してください。",
  "Back to the calendar": "カレンダーに戻る",
  "This routine may have been deleted.":
    "このルーティンは削除された可能性があります。",
  "Couldn't save this practice.": "この練習を保存できませんでした。",
  "Picked up where you left off.": "前回の続きから再開しました。",
  "Start over": "最初からやり直す",
  "Discard this session?": "このセッションを破棄しますか？",
  "What you just practiced won't be saved, and it won't count toward your history or your streak.":
    "今練習した内容は保存されず、履歴や連続記録にも含まれません。",
  Discard: "破棄",
  "Finish without sending": "送信せずに終了",
  "Couldn't load this drill's tool.":
    "このドリルのツールを読み込めませんでした。",

  // practice/RoutinePage.tsx
  'Removed "{title}" from the routine.':
    "「{title}」をルーティンから削除しました。",
  "A routine holds {count} steps. Take one out before bringing this one back.":
    "ルーティンに入るステップは{count}個までです。戻す前にどれか1つ外してください。",
  "Couldn't delete the routine.": "ルーティンを削除できませんでした。",
  "Add steps": "ステップを追加",
  "Add to the routine": "ルーティンに追加",

  // practice/RoutinesSection.tsx
  "Couldn't save the routine.": "ルーティンを保存できませんでした。",

  // practice/SharePanel.tsx
  "Couldn't share the routine.": "ルーティンを共有できませんでした。",
  "Couldn't stop sharing.": "共有を停止できませんでした。",
  "Just “{title}” (has its own link)": "「{title}」だけ（専用リンクあり）",

  // practice/SharedRoutinePage.tsx
  "Couldn't load the recaps.": "振り返りを読み込めませんでした。",
  "This link doesn't lead to a shared routine. Ask whoever sent it for a new one.":
    "このリンクは共有ルーティンにつながっていません。送ってくれた人に新しいリンクを頼んでください。",
  "Left out, because its tool isn't published any more: {titles}":
    "ツールが公開されていないため除外しました：{titles}",
  "Couldn't add it.": "追加できませんでした。",

  // practice/StepPicker.tsx
  "Everyday tools": "毎日のツール",
  "More built-in tools": "そのほかの組み込みツール",
  "Tick the tools to practice, in the order you want them.":
    "練習するツールを、練習したい順にチェックしてください。",
  "Find a tool": "ツールを探す",
  "Find a tool…": "ツールを探す…",
  "No tool called “{query}”.": "「{query}」というツールはありません。",
  "{count} tools ticked": "{count}個のツールをチェック済み",
  "Nothing ticked yet": "まだ何もチェックしていません",

  // practice/deliver-recap.ts
  "Your practice is saved, but the recap didn't reach {teacher}.":
    "練習は保存されましたが、振り返りは{teacher}さんに届きませんでした。",
  "Your recap hasn't reached {teacher} yet. It will be sent when this device is back online.":
    "振り返りはまだ{teacher}さんに届いていません。この端末がオンラインに戻ると送信されます。",

  // profiles/PostPages.tsx
  "Discover musicians": "ミュージシャンを探す",
  "This post may have been deleted, or it isn't public.":
    "この投稿は削除されたか、公開されていない可能性があります。",
  "Couldn't delete the comment.": "コメントを削除できませんでした。",
  "Couldn't delete the post.": "投稿を削除できませんでした。",
  "[Make a public profile](/profile) to comment: its name goes on your comments.":
    "コメントするには[公開プロフィールを作成](/profile)してください。コメントにはその名前が表示されます。",
  "Couldn't send the comment.": "コメントを送信できませんでした。",
  "Deleted user": "削除されたユーザー",
  "Couldn't save the post.": "投稿を保存できませんでした。",

  // profiles/ProfilePages.tsx
  "No one has the name @{username}.": "@{username} という名前の人はいません。",
  "Couldn't save your profile.": "プロフィールを保存できませんでした。",
  "The musicians didn't load.": "ミュージシャンを読み込めませんでした。",

  // sandbox/LooperPanel.tsx
  "Looper checking the input": "ルーパーが入力を確認中",
  Stop: "停止",
  "Looper records in a moment": "ルーパーはまもなく録音します",
  "Looper recording": "ルーパー録音中",
  "Looper overdubbing layer {layer}": "ルーパーがレイヤー{layer}を重ね録り中",
  empty: "空",
  waiting: "待機中",
  recording: "録音中",
  overdubbing: "重ね録り中",
  playing: "再生中",
  stopped: "停止中",
  Loop: "ループ",
  "{count} layers": "{count}レイヤー",
  "half speed": "半速",
  reversed: "逆再生",
  "first layer in a moment": "まもなく最初のレイヤー",
  "recording the first layer": "最初のレイヤーを録音中",
  "Stop loop": "ループを停止",
  "Clear loop": "ループを消去",
  "Got it": "了解",

  // sandbox/MarkerList.tsx
  Markers: "マーカー",
  "Add marker": "マーカーを追加",
  "Mark the intro, verse or solo to jump and loop between them.":
    "イントロ、Aメロ、ソロなどに印を付けると、そこへジャンプしたりループしたりできます。",
  "New name for {name}": "{name}の新しい名前",
  "Jump to {name} at {time}": "{time}の{name}へジャンプ",
  "Loop {name} to {next}": "{name}から{next}までループ",
  "Loop {name} to the end": "{name}から最後までループ",
  "Loop to {next}": "{next}までループ",
  "Loop to the end": "最後までループ",
  "Rename {name}": "{name}の名前を変更",
  "Remove {name}": "{name}を削除",

  // sandbox/MediaPanel.tsx
  "Full mix": "フルミックス",
  "band\u0004Bass": "低域",
  Middle: "中域",
  "band\u0004Treble": "高域",
  Vocals: "ボーカル",
  Drums: "ドラム",
  "instrument\u0004Bass": "ベース",
  "Other instruments": "その他の楽器",
  "Nothing was recorded. Check the microphone and try again.":
    "何も録音されませんでした。マイクを確認して、もう一度お試しください。",
  "This tool plays audio files. Try an MP3, M4A, WAV or OGG.":
    "このツールは音声ファイルを再生します。MP3、M4A、WAV、OGG をお試しください。",
  "Videos can't be separated yet: open the song as audio.":
    "動画はまだ分離できません。曲を音声ファイルとして開いてください。",
  "Songs up to six and a half minutes can be separated.":
    "分離できるのは6分30秒までの曲です。",
  "The song couldn't be separated.": "曲を分離できませんでした。",
  "This browser couldn't mix the separated parts.":
    "このブラウザでは分離したパートをミックスできませんでした。",
  "Press Play to hear the change.": "再生を押すと変更が聞こえます。",
  "This browser can't transpose or filter this file.":
    "このブラウザではこのファイルの移調やフィルターができません。",
  "Press Play to start; the browser needs a click first.":
    "再生を押して開始してください。ブラウザは最初にクリックが必要です。",
  "This part couldn't be saved. Try again.":
    "このパートを保存できませんでした。もう一度お試しください。",
  "The tool didn't give a video link.":
    "ツールから動画のリンクが渡されませんでした。",
  "Audio player for this tool": "このツールの音声プレーヤー",
  "Media player for this tool": "このツールのメディアプレーヤー",
  "Open a recording to practice with": "練習に使う録音を開く",
  "Open a song or video to practice with": "練習に使う曲や動画を開く",
  "The file stays on this device and plays here, unless you ask to separate its instruments or to write each one apart: then it is sent to Practice Lab's service for that. The tool only sees where it's playing.":
    "ファイルはこの端末に残り、ここで再生されます。ただし、楽器の分離や、楽器ごとの採譜を頼んだときは、そのためにファイルを Practice Lab のサービスへ送信します。ツールが知るのは再生位置だけです。",
  "The file stays on this device and plays here; the tool only sees where it's playing.":
    "ファイルはこの端末に保存されたままここで再生されます。ツールが知るのは再生位置だけです。",
  Recording: "録音",
  "This browser can't record a video's sound: that works in Chrome or Edge on a computer. Play the video on another device or speaker and record it with the microphone instead.":
    "このブラウザでは動画の音を録音できません（パソコンの Chrome または Edge なら可能です）。代わりに別の端末やスピーカーで動画を再生し、マイクで録音してください。",
  "Record with the microphone": "マイクで録音",
  "Open another file": "別のファイルを開く",
  "Open an audio file": "音声ファイルを開く",
  "Open a video": "動画を開く",
  "Open audio or video": "音声または動画を開く",
  "Saved recordings": "保存した録音",
  "Record again": "もう一度録音",
  "Record yourself": "自分の演奏を録音",
  "or drop a file here. MP3, M4A, WAV, OGG, FLAC.":
    "またはここにファイルをドロップ。MP3、M4A、WAV、OGG、FLAC。",
  "or drop a file here. MP3, M4A, WAV, OGG, FLAC, MP4, MOV or WebM.":
    "またはここにファイルをドロップ。MP3、M4A、WAV、OGG、FLAC、MP4、MOV、WebM。",
  "player\u0004Pause": "一時停止",
  "player\u0004Play": "再生",
  "{count} passes": "{count}回",
  "This browser can't play that file. Try an MP3, M4A, WAV or OGG.":
    "このブラウザではそのファイルを再生できません。MP3、M4A、WAV、OGG をお試しください。",
  "This browser can't play that file. Try an MP3, M4A, WAV, MP4 or WebM.":
    "このブラウザではそのファイルを再生できません。MP3、M4A、WAV、MP4、WebM をお試しください。",
  Position: "再生位置",
  "{time} of {total}": "{time} / {total}",
  Speed: "速度",
  Transpose: "移調",
  "Original key": "原調",
  "{sign}{count} semitones": "{sign}{count}半音",
  Hear: "聴く",
  Mirror: "左右反転",
  "Mark A": "Aを設定",
  "Mark B": "Bを設定",
  Gap: "間隔",
  "{seconds} s": "{seconds}秒",
  "Whole file": "ファイル全体",
  "Speed trainer: {from}% → {to}%, +{step}% a pass":
    "スピードトレーナー：{from}% → {to}%、1回ごとに+{step}%",
  "Stop training": "トレーニングを停止",
  Instruments: "楽器",
  "All at full": "すべて最大",
  "Separating the song. This takes about a minute, up to two for a long song; keep this page open.":
    "曲を分離しています。約1分（長い曲は最大2分）かかります。このページを開いたままにしてください。",
  "Separate this song into vocals, drums, bass and the other instruments, to hear or silence each one. For this the song is sent to Practice Lab's separation service, which deletes it as soon as the parts come back. The parts are kept on this device.":
    "この曲をボーカル、ドラム、ベース、その他の楽器に分離して、それぞれを聴いたりミュートしたりできます。そのために曲を Practice Lab の分離サービスへ送信します。パートが戻るとすぐに曲は削除されます。パートはこの端末に保存されます。",
  "Separate the instruments": "楽器を分離",
  "Marker {number}": "マーカー{number}",
  'Removed the marker "{name}".': "マーカー「{name}」を削除しました。",
  "To send the song, press {button} in the player's Instruments.":
    "曲を送信するには、プレーヤーの「楽器」にある「{button}」を押してください。",
  "{left} of {of} free separations left today.":
    "今日の無料の分離は残り{left}回です（全{of}回）。",
  "{left} of {of} free separations left today without an account.":
    "アカウントなしでの今日の無料の分離は残り{left}回です（全{of}回）。",

  // sandbox/MicBlocked.tsx
  "Open Settings": "設定を開く",

  // sandbox/RecordInputPicker.tsx
  "That input isn't connected. Choose another one (or the built-in microphone) and try again.":
    "その入力は接続されていません。別の入力（または内蔵マイク）を選んで、もう一度お試しください。",
  "Default microphone": "既定のマイク",
  "input {number}": "入力{number}",
  "Recording from {input}": "録音元：{input}",
  "Takes are recorded from this input. For a guitar, choose your audio interface and the input it's plugged into.":
    "テイクはこの入力から録音されます。ギターの場合は、オーディオインターフェースと、ギターを接続している入力を選んでください。",
  "Input device": "入力デバイス",
  "Show inputs": "入力を表示",
  "Input channel": "入力チャンネル",
  "All inputs, mixed": "全入力をミックス",
  "Input {number}": "入力{number}",
  "Stop checking": "確認を停止",
  "Check input": "入力を確認",
  "Input level": "入力レベル",
  "This input has {count} channels, so input {input} isn't there: all inputs are mixed instead.":
    "この入力は{count}チャンネルなので、入力{input}はありません。代わりに全入力をミックスします。",
  "Too loud: turn down the gain on the interface.":
    "音が大きすぎます。インターフェースのゲインを下げてください。",
  "Play a few notes: set the gain so the bar moves well but doesn't reach the end.":
    "いくつか音を弾いてください。バーがよく動き、端まで届かないようにゲインを合わせます。",

  // sandbox/RecordingNow.tsx
  "{time} recorded, at most {limit}": "{time} 録音済み、最長 {limit}",

  // sandbox/SoundCheck.tsx
  "All set": "準備できました",
  "Hold one side to the microphone": "片側をマイクに近づけてください",
  "Checking your sound": "音を確認しています",
  "Put your headphones back on.": "ヘッドホンを着け直してください。",
  "Your timing will be judged by what you really hear.":
    "実際に聞こえる音に合わせてタイミングを判定します。",
  "On headphones, hold one side right against this device's microphone until this goes away. On speakers, turn the volume up.":
    "ヘッドホンの場合は、この表示が消えるまで片側をこの端末のマイクに当ててください。スピーカーの場合は音量を上げてください。",
  "You'll hear a few chirps. Stay quiet for a few seconds: nothing to tap.":
    "短い電子音が鳴ります。数秒間静かにしてください。タップは不要です。",
  Skip: "スキップ",
  "Timing uses this device's own figures, which can be a little off.":
    "タイミングにはこの端末の値を使います。少しずれることがあります。",
  Details: "詳細",
  "Timing is set for these speakers or headphones.":
    "タイミングはこのスピーカーまたはヘッドホンに合わせてあります。",
  "Timing hasn't been checked on these speakers or headphones.":
    "このスピーカーまたはヘッドホンではタイミングを確認していません。",
  "Check again": "もう一度確認",
  "Check now": "今すぐ確認",
  "Bluetooth headphones play late, often by a quarter of a second. Check them once so your taps are judged fairly.":
    "Bluetooth ヘッドホンは音が遅れ、0.25 秒ほどになることもあります。一度確認すると、タップが正しく判定されます。",
  "New speakers or headphones? Check them once so your taps are judged fairly.":
    "スピーカーやヘッドホンを変えましたか？ 一度確認すると、タップが正しく判定されます。",

  // sandbox/TakesPanel.tsx
  "That didn't work.": "うまくいきませんでした。",
  "Your takes": "あなたのテイク",
  "({count}, kept on this device)": "（{count}件、この端末に保存）",
  "Name for {name}": "{name}の名前",
  "{bpm} BPM": "{bpm} BPM",
  "Play {name}": "{name}を再生",
  "Save {name}": "{name}を保存",
  "Delete {name}": "{name}を削除",
  "Recording starts in a moment": "まもなく録音を開始します",
  "Listening (not kept)": "聞き取り中（保存しません）",
  "Recording a take": "テイクを録音中",

  // sandbox/ToolFrame.tsx
  "This tool stopped responding": "このツールが応答しなくなりました",
  "This tool tried to leave the sandbox":
    "このツールがサンドボックスの外に出ようとしました",
  "This tool couldn't start": "このツールを開始できませんでした",
  "Practice Lab is asking to use the microphone. Choose Allow so this tool can hear the notes and beats you play. The sound stays on this device: the tool gets only the notes and beats, never the recording.":
    "Practice Labがマイクの使用を求めています。このツールが演奏した音と拍を聞き取れるように、「許可」を選んでください。音はこのデバイスの中にとどまり、ツールが受け取るのは音と拍だけで、録音は渡りません。",
  "Your browser is asking to use the microphone. Choose Allow so this tool can hear the notes and beats you play. The sound stays on this device: the tool gets only the notes and beats, never the recording.":
    "ブラウザがマイクの使用を求めています。このツールが演奏した音と拍を聞き取れるように、「許可」を選んでください。音はこのデバイスの中にとどまり、ツールが受け取るのは音と拍だけで、録音は渡りません。",
  "Open a file in {tool}": "{tool} でファイルを開く",
  "Reset {title}?": "{title}をリセットしますか？",
  "The tool starts over and forgets everything it saved: scores and streaks, the settings you chose, and what was due for review. Signed in, that clears it on all your devices, not just this one. Recorded takes, loops and what it keeps for you (like saved riffs or scores) stay; delete those in Settings.":
    "ツールは最初からやり直し、保存したすべてを忘れます。スコアや連続記録、選んだ設定、復習の予定も消えます。ログインしている場合は、このデバイスだけでなくすべてのデバイスで消えます。録音したテイク、ループ、ツールがあなたのために保管しているもの（保存したリフや楽譜など）は残ります。それらは設定から削除できます。",
  Reset: "リセット",
  "Listening to the microphone and MIDI": "マイクとMIDIを聞いています",
  "Listening to the microphone": "マイクを聞いています",
  "Listening to MIDI": "MIDIを聞いています",
  "Stop mic": "マイクを止める",
  "Stop MIDI": "MIDIを止める",
  "How to use": "使い方",
  "Open tuner": "チューナーを開く",
  "Allow the microphone to record this loop. The sound stays on this device. Choose an audio interface if your guitar is plugged into one.":
    "このループを録音するために、マイクを許可してください。音はこのデバイスの中にとどまります。ギターをオーディオインターフェースにつないでいる場合は、そのインターフェースを選んでください。",
  "The loop was cleared.": "ループをクリアしました。",
  "Delete “{name}”?": "「{name}」を削除しますか？",
  "This take will be removed from this device. This can't be undone.":
    "このテイクはこのデバイスから削除されます。元に戻せません。",
  "Restart tool": "ツールを再起動",

  // sandbox/ToolTrouble.tsx
  "This tool hit a problem while starting":
    "このツールは開始時に問題が発生しました",
  "Part of it may be missing or not work. Press Restart tool to start it again.":
    "一部が欠けているか、動作しない可能性があります。「ツールを再起動」を押してもう一度開始してください。",
  "Some instrument sounds didn't load, so a simpler sound is playing instead. Check your internet connection, then press Restart tool.":
    "一部の楽器の音が読み込めなかったため、代わりに簡易的な音が鳴っています。インターネット接続を確認してから、「ツールを再起動」を押してください。",

  // sandbox/TunerDialog.tsx
  Tuner: "チューナー",
  "The tuner couldn't be opened.": "チューナーを開けませんでした。",

  // sandbox/VideoPanel.tsx
  "{name} practice video": "{name}の練習動画",
  "Exit full page": "全画面表示を終了",
  "Loading this player connects to {name}.":
    "このプレーヤーを読み込むと{name}に接続します。",
  "Load {name} video": "{name}の動画を読み込む",
  "Player size": "プレーヤーのサイズ",
  "Show the video across the whole window, with its practice controls under it":
    "動画をウィンドウ全体に表示し、その下に練習用の操作を表示します",
  "Full page": "全画面",
  "Dismiss video": "動画を閉じる",

  // sandbox/full-page.tsx
  "Exit full screen": "全画面を終了",

  // sandbox/looper-tip.ts
  "Use headphones for clean overdubs: the speaker's sound gets into the microphone.":
    "きれいに重ね録りするにはヘッドホンを使ってください。スピーカーの音がマイクに入ります。",
  "Use headphones for clean layers: the microphone hears the speaker.":
    "きれいに重ねるにはヘッドホンを。マイクはスピーカーの音も拾います。",

  // sandbox/looper-undo.ts
  "Layer {number} was deleted.": "レイヤー{number}を削除しました。",

  // sandbox/media-recorder.ts
  "The microphone is blocked here. Allow it in the browser's (or phone's) settings, or open a recording instead.":
    "ここではマイクがブロックされています。ブラウザ（またはスマートフォン）の設定で許可するか、代わりに録音を開いてください。",
  "No microphone found. Plug one in, or open a recording instead.":
    "マイクが見つかりません。マイクを接続するか、代わりに録音を開いてください。",
  "Couldn't start recording on this device. Open a recording instead.":
    "この端末では録音を開始できませんでした。代わりに録音を開いてください。",

  // sandbox/open-handed.ts
  "{tool} didn't open {name}. Press “{button}” there and choose it.":
    "{tool}で{name}を開けませんでした。ツールの「{button}」を押してファイルを選んでください。",

  // sandbox/sound-check.ts
  "The microphone was disconnected.": "マイクの接続が切れました。",
  "The microphone couldn't hear the test sound, so nothing was measured.":
    "マイクがテスト音を聞き取れなかったため、何も測っていません。",

  // sandbox/stems.ts
  "The separation service is busy right now, so your song wasn't separated. This didn't use one of today's songs. Try again in a few minutes.":
    "現在、分離サービスが混み合っているため、曲を分離できませんでした。今日の曲数には数えられていません。数分後にもう一度お試しください。",

  // sandbox/tool-bar.tsx
  "Full screen": "全画面",

  // services/community.ts
  "piano and keys": "ピアノ・キーボード",
  guitar: "ギター",
  bass: "ベース",
  voice: "ボーカル",
  strings: "弦楽器",
  "winds and brass": "木管・金管楽器",
  "drums and percussion": "ドラム・打楽器",
  beginner: "初級",
  intermediate: "中級",
  advanced: "上級",
  "This tool can't be published: its file isn't valid or is too big. Open it in the workshop, fix it and try again.":
    "このツールは公開できません。ファイルが正しくないか、大きすぎます。ワークショップで開いて修正し、もう一度お試しください。",

  // services/delete-account.ts
  "Nothing was deleted. Google needs you to sign in again before your account can be deleted. Try again and finish signing in; if no sign-in window opened, allow pop-ups for this site.":
    "何も削除されていません。アカウントを削除する前に、Google でもう一度ログインする必要があります。もう一度試してログインを完了してください。ログイン画面が開かなかった場合は、このサイトのポップアップを許可してください。",
  "Your account isn't deleted yet: what was in it is gone, but we couldn't refund any unused credit, so the account was kept. Delete your account again to finish. If it keeps failing, use the contact form on the About page.":
    "アカウントはまだ削除されていません。データは削除されましたが、未使用のクレジットを返金できなかったため、アカウントは残っています。もう一度アカウントを削除して完了してください。何度も失敗する場合は、概要ページのお問い合わせフォームをご利用ください。",
  "Your account isn't deleted yet: it took so long that you need to sign in again. Delete your account again to finish.":
    "アカウントはまだ削除されていません。時間がかかったため、もう一度ログインする必要があります。もう一度アカウントを削除して完了してください。",
  "Your account isn't deleted yet: some of what's in it couldn't be removed. Check your connection and delete your account again to finish.":
    "アカウントはまだ削除されていません。一部のデータを削除できませんでした。接続を確認し、もう一度アカウントを削除して完了してください。",

  // services/download.ts
  "{name} couldn't be saved.": "{name} を保存できませんでした。",

  // services/keep-data.ts
  "Safari may clear recordings and progress kept on this device after seven days without a visit. To keep them, add Practice Lab to your Home Screen, or sign in so your progress is kept in your account.":
    "Safariは、7日間アクセスがないと、このデバイスに保存された録音や進捗を消去することがあります。残すには、Practice Labをホーム画面に追加するか、ログインして進捗をアカウントに保存してください。",
  "This wasn't saved: this device's storage is full or blocked (a private window can block it). Free some space, or sign in to keep your progress in your account.":
    "保存されませんでした。このデバイスのストレージがいっぱいか、ブロックされています（プライベートウィンドウではブロックされることがあります）。空き容量を作るか、ログインして進捗をアカウントに保存してください。",

  // services/mic-access.ts
  "Settings › Practice Lab › Microphone": "設定 › Practice Lab › マイク",
  "Practice Lab doesn't have permission to use the microphone. Turn it on in {setting}, then try again.":
    "Practice Labにマイクの使用が許可されていません。{setting}でオンにしてから、もう一度お試しください。",
  "Microphone access was blocked. To turn it back on, open the site settings (the icon left of the address) and allow the microphone, then try again.":
    "マイクへのアクセスがブロックされました。再びオンにするには、サイトの設定（アドレスの左にあるアイコン）を開いてマイクを許可し、もう一度お試しください。",

  // services/output-device.ts
  "this device's speaker": "この端末のスピーカー",
  "wired headphones": "有線ヘッドホン",
  "Bluetooth headphones": "Bluetooth ヘッドホン",
  "these speakers or headphones": "このスピーカーまたはヘッドホン",

  // services/phone-sound.ts
  "Stopped because the phone needed the sound (a call, Siri or an alarm). Start again when you're ready.":
    "電話が音声を必要としたため停止しました（通話、Siri、アラームなど）。準備ができたらもう一度開始してください。",
  "Stopped when Practice Lab left the screen: it doesn't listen in the background. Start again when you're ready.":
    "Practice Labが画面を離れたため停止しました。バックグラウンドでは音を聞き取りません。準備ができたらもう一度開始してください。",

  // services/sign-in-handoff.ts
  "You're signed in here as {name}. Switch to the account you use in the Practice Lab app?":
    "ここでは {name} としてログインしています。Practice Lab アプリで使っているアカウントに切り替えますか？",

  // tool/KeepScore.tsx
  "**Sign in to keep your score.** Signed out, it stays only in this browser.":
    "**ログインするとスコアを残せます。** ログインしていない場合、スコアはこのブラウザにだけ残ります。",

  // tool/PermissionBadges.tsx
  "Uses the microphone": "マイクを使用",
  "Uses MIDI keyboards": "MIDI キーボードを使用",
  "Offers YouTube videos": "YouTube 動画を利用",
  "Plays your recordings": "録音を再生",
  "Offers online videos": "オンライン動画を利用",
  "Plays your audio and video": "音声と動画を再生",
  "Offers files to save": "ファイルの保存を提案",
  "Records takes": "テイクを録音",
  "The player connects to YouTube when you choose to load it.":
    "読み込むことを選んだときに、プレーヤーが YouTube に接続します。",
  "The player connects to YouTube, TikTok, Facebook or Instagram when you choose to load it.":
    "読み込むことを選んだときに、プレーヤーが YouTube、TikTok、Facebook、Instagram に接続します。",
  "You open a file on this device; it plays in the app and is never uploaded.":
    "このデバイスのファイルを開きます。アプリ内で再生され、アップロードされることはありません。",
  "You open a file on this device; it plays in the app. It stays on this device unless you ask to separate a song's instruments or to write each one apart: then the song is sent to Practice Lab's service for that.":
    "このデバイスのファイルを開き、アプリ内で再生します。ファイルはこのデバイスに残ります。ただし、曲の楽器の分離や、楽器ごとの採譜を頼んだときは、そのために曲を Practice Lab のサービスへ送信します。",
  "A file is saved only when you press Save. For a tool that isn't Practice Lab's own, the app asks first and names the file and its kind.":
    "ファイルは「保存」を押したときだけ保存されます。Practice Lab 自身のものではないツールでは、アプリが先に確認し、ファイル名と種類を示します。",
  "The app records and shows a red indicator while it does; takes stay on this device.":
    "録音中は赤い表示が出ます。テイクはこのデバイスに残ります。",
  "The app listens for the tool and sends it only musical events, never audio.":
    "アプリがツールの代わりに音を聞き、音声ではなく音楽的なイベントだけを渡します。",

  // tool/SaveSetup.tsx
  'Saved "{name}" in your Library.': "「{name}」をライブラリに保存しました。",
  "Couldn't save the setup: {why}": "セットアップを保存できませんでした：{why}",
  "Save setup": "セットアップを保存",
  "Open the tool without it": "セットアップなしでツールを開く",
  "That setup isn't in your Library any more, so the tool opened as you last left it.":
    "そのセットアップはライブラリにもうないため、ツールは前回の状態で開きました。",
  "Couldn't rename the setup: {why}":
    "セットアップの名前を変更できませんでした：{why}",
  Setup: "セットアップ",
  "Setup name": "セットアップ名",

  // tool/SettingsLink.tsx
  "Use my own settings": "自分の設定を使う",
  "Opened with shared settings": "共有された設定で開いています",
  Link: "リンク",
  "Choose settings for the link": "リンクの設定を選ぶ",
  "These start from the tool's usual settings, not what you have set in it now.":
    "ツールの標準設定から始まります。今ツールで使っている設定ではありません。",
  "Whoever opens the link starts the tool with these settings, and can switch back to their own.":
    "リンクを開いた人はこの設定でツールを始め、自分の設定に戻すこともできます。",
  "Share…": "共有…",
  "Couldn't copy. Select the link above and copy it.":
    "コピーできませんでした。上のリンクを選択してコピーしてください。",

  // tool/TemplateUpdateBar.tsx
  "Updated to the latest {title}. Your copy as it was is kept as {copy}.":
    "{title} を最新版に更新しました。更新前のコピーは {copy} として残しています。",
  "**Your copy may have your own changes.** Updating swaps them for the latest {title}. Your settings and saved progress stay.":
    "**コピーに自分の変更が含まれている可能性があります。** 更新すると、それらは最新の {title} に置き換わります。設定と保存した進み具合はそのまま残ります。",
  "Update and keep my old copy": "更新して古いコピーを残す",
  "Update without keeping it": "古いコピーを残さずに更新",
  "Update to the latest version": "最新版に更新",
  "The update didn't work. Check your connection and try again.":
    "更新できませんでした。接続を確認して、もう一度お試しください。",
  "{title} has improved since you saved this copy.":
    "このコピーを保存した後、{title} が改良されました。",

  // tool/ToolAbout.tsx
  "About this tool": "このツールについて",

  // tool/ToolIntro.tsx
  "Microphone: the app listens on this device and passes the tool only pitch, note timing and level, never audio. Nothing is recorded or uploaded, and your browser asks first.":
    "マイク：アプリがこのデバイスで音を聞き、ツールには音の高さ、タイミング、音量だけを渡します。音声そのものは渡しません。録音やアップロードはされず、ブラウザが先に許可を求めます。",
  "MIDI: notes from a connected keyboard or controller go to the tool. They stay on this device, and your browser asks first.":
    "MIDI：接続したキーボードやコントローラーの音がツールに届きます。データはこのデバイスに残り、ブラウザが先に許可を求めます。",
  "YouTube: nothing loads until you choose a video. Then the player connects to YouTube, which sees that request like any embedded video.":
    "YouTube：動画を選ぶまで何も読み込みません。選ぶとプレーヤーが YouTube に接続し、YouTube からは通常の埋め込み動画と同じように見えます。",
  "Your audio: you choose a recording on this device; the app plays it and the tool sees only where it's playing and a rough waveform, never the file.":
    "音声：このデバイスの録音を選ぶと、アプリが再生します。ツールに見えるのは再生位置とおおまかな波形だけで、ファイルそのものは見えません。",
  "Online video: nothing loads until you choose to. Then the player connects to the video's site (YouTube, TikTok, Facebook or Instagram), which sees that request like any embedded video. Nothing is downloaded.":
    "オンライン動画：選ぶまで何も読み込みません。選ぶとプレーヤーが動画のサイト（YouTube、TikTok、Facebook、Instagram）に接続し、そのサイトからは通常の埋め込み動画と同じように見えます。ダウンロードはしません。",
  "Your audio and video: you open a file on this device; the app plays it and the tool sees only where it's playing and a rough waveform, never the file. It stays on this device unless you ask to separate a song's instruments or to write each one apart: then the song is sent to Practice Lab's service for that.":
    "音声と動画：このデバイスのファイルを開くと、アプリが再生します。ツールに見えるのは再生位置とおおまかな波形だけで、ファイルそのものは見えません。ファイルはこのデバイスに残ります。ただし、曲の楽器の分離や、楽器ごとの採譜を頼んだときは、そのために曲を Practice Lab のサービスへ送信します。",
  "Saving files: the tool can offer a file it made (a MIDI file, a recording of its sound, a chart or a log). It is saved to this device only when you press Save: in Practice Lab's own tools that press is enough, and for any other tool the app asks you first. Nothing is uploaded.":
    "ファイルの保存：ツールは作ったファイル（MIDI ファイル、音の録音、表、ログなど）の保存を提案できます。「保存」を押したときだけこのデバイスに保存します。Practice Lab 自身のツールではそれだけで保存され、ほかのツールではアプリが先に確認します。アップロードはしません。",
  "Recording takes: when you press record, the app records you and shows a red Recording sign with Stop. Takes stay on this device, listed under the tool, where you can play, rename, save or delete them; the tool never gets the sound and nothing is uploaded.":
    "テイクの録音：録音を押すとアプリが録音し、赤い「録音中」の表示と停止ボタンが出ます。テイクはこのデバイスに残り、ツールの下に一覧表示されます。再生、名前の変更、保存、削除ができます。ツールが音を受け取ることはなく、アップロードもしません。",
  "How to practice": "練習のしかた",
  "What this tool uses": "このツールが使うもの",

  // tool/ToolMenu.tsx
  "More actions": "その他の操作",

  // tool/ToolPage.tsx
  "Tool | Practice Lab": "ツール | Practice Lab",
  "A practice tool in your library.": "ライブラリの練習ツール。",
  "This tool is in your library, so the link opens it only for you. To share it, publish it to the community.":
    "このツールはあなたのライブラリにあるため、リンクを開けるのはあなただけです。共有するにはコミュニティに公開してください。",
  '"{title}" is in Recently deleted': "「{title}」は最近削除したものにあります",
  "You deleted it {when}. Restore it to use it again, or find it under [Recently deleted](/tools#recently-deleted) in your library.":
    "{when}に削除しました。もう一度使うには復元するか、ライブラリの[最近削除したもの](/tools#recently-deleted)から探してください。",
  "Couldn't restore it.": "復元できませんでした。",
  "Restoring…": "復元しています…",
  "This tool may have been deleted.":
    "このツールは削除された可能性があります。",
  "{category} · Template": "{category} · テンプレート",
  "{category} · saved {when}": "{category} · {when}に保存",

  // tool/ToolPageLayout.tsx
  "Customize with AI": "AIでカスタマイズ",
  "Previous tool": "前のツール",
  "Next tool": "次のツール",

  // tool/add-template.ts
  "Added from Templates": "テンプレートから追加",

  // tool/useDeleteTool.tsx
  "Couldn't delete it": "削除できませんでした",
  OK: "OK",
  'Delete "{title}"?': "「{title}」を削除しますか？",
  "It moves to **Recently deleted** in your library, with its saved progress. You can restore it there for {count} days; after that it's gone for good.":
    "保存した進み具合とともに、ライブラリの**最近削除したもの**に移ります。{count} 日間はそこから復元でき、その後は完全に消えます。",
  "**It's published to the community.** Deleting it takes it out of the community now. Restoring it later won't publish it again; ratings stay attached in case you do. Copies other people added stay theirs.":
    "**コミュニティに公開中です。** 削除するとすぐにコミュニティから外れます。後で復元しても再公開はされませんが、再公開に備えて評価は残ります。ほかの人が追加したコピーはその人のものとして残ります。",
  "Delete and unpublish": "削除して公開を停止",
  'Deleted "{title}". It\'s in Recently deleted.':
    "「{title}」を削除しました。「最近削除したもの」にあります。",

  // ui/DataGrid.tsx
  "Loading table…": "表を読み込んでいます…",

  // ui/DataGridImpl.tsx
  "Search {what}": "{what}を検索",

  // ui/Dictation.tsx
  "Allow the microphone for this site to speak instead of typing.":
    "入力の代わりに話すには、このサイトでマイクを許可してください。",
  "No microphone was found.": "マイクが見つかりません。",
  "Speech needs an internet connection in this browser.":
    "このブラウザーでは音声入力にインターネット接続が必要です。",
  "Couldn't hear that. Try again.":
    "聞き取れませんでした。もう一度お試しください。",
  "Couldn't start the microphone. Try again.":
    "マイクを開始できませんでした。もう一度お試しください。",
  "Stop listening": "聞き取りを停止",
  "Speak instead of typing": "入力せずに話す",

  // ui/PageHeader.tsx
  Breadcrumb: "パンくずリスト",

  // videos/PlaylistLibrary.tsx
  "Couldn't update the playlist.": "プレイリストを更新できませんでした。",
  "Delete this playlist?": "このプレイリストを削除しますか？",
  "Delete {title} everywhere it’s linked. Videos saved individually will stay available.":
    "{title} をリンク先のすべてから削除します。個別に保存した動画は残ります。",
  "Delete playlist": "プレイリストを削除",
  Playlists: "プレイリスト",
  "New playlist": "新しいプレイリスト",
  "Couldn't load your playlists.": "プレイリストを読み込めませんでした。",
  "Loading playlists…": "プレイリストを読み込み中…",
  "Playlist name": "プレイリスト名",
  "Create playlist": "プレイリストを作成",
  "No playlists yet.": "プレイリストはまだありません。",
  "{count} videos": "動画 {count} 本",
  "Done editing": "編集を終了",
  "Edit playlist": "プレイリストを編集",
  "Rename playlist": "プレイリスト名を変更",
  "Save name": "名前を保存",
  "Add to playlist": "プレイリストに追加",
  "Paste a YouTube link": "YouTube のリンクを貼り付け",
  "This playlist holds the maximum of {count} videos.":
    "このプレイリストは上限の {count} 本に達しています。",
  "Play playlist": "プレイリストを再生",
  "Playlist videos": "プレイリストの動画",
  "Move {title} up": "{title} を上へ",
  "Move {title} down": "{title} を下へ",
  "Remove {title} from playlist": "{title} をプレイリストから削除",

  // videos/VideoForms.tsx
  "Video title (optional)": "動画のタイトル（任意）",
  "Save to": "保存先",
  "Save video link": "動画のリンクを保存",
  "No other saved videos to add.": "追加できるほかの保存済み動画はありません。",
  "Saved video": "保存した動画",
  "Choose a video": "動画を選択",

  // videos/VideoResources.tsx
  "Couldn't update the lesson. Try again.":
    "レッスンを更新できませんでした。もう一度お試しください。",
  "Couldn't update the routine. Try again.":
    "ルーティンを更新できませんでした。もう一度お試しください。",
  "Video saved to the playlist.": "動画をプレイリストに保存しました。",
  "This lesson can hold up to {count} videos.":
    "このレッスンに追加できる動画は {count} 本までです。",
  "This routine can hold up to {count} videos.":
    "このルーティンに追加できる動画は {count} 本までです。",
  "This video is already on the lesson.":
    "この動画はすでにレッスンにあります。",
  "This video is already on the routine.":
    "この動画はすでにルーティンにあります。",
  "YouTube videos": "YouTube の動画",
  "Add a saved video": "保存した動画を追加",
  "Link a playlist": "プレイリストをリンク",
  "This lesson": "このレッスン",
  "This routine": "このルーティン",
  "Couldn't load your saved videos.": "保存した動画を読み込めませんでした。",
  "Add to lesson": "レッスンに追加",
  "Add to routine": "ルーティンに追加",
  "All your playlists are linked here.":
    "すべてのプレイリストがここにリンク済みです。",
  "Create a playlist in the YouTube library first.":
    "まず YouTube ライブラリでプレイリストを作成してください。",
  "The playlist limit has been reached.": "プレイリストの上限に達しました。",
  "Playlist linked to the lesson.": "プレイリストをレッスンにリンクしました。",
  "Playlist linked to the routine.":
    "プレイリストをルーティンにリンクしました。",
  Playlist: "プレイリスト",
  "Choose a playlist": "プレイリストを選択",
  "Link to lesson": "レッスンにリンク",
  "Link to routine": "ルーティンにリンク",
  "No videos attached.": "動画はありません。",
  "Individual videos": "個別の動画",
  "Video removed from the lesson.": "動画をレッスンから削除しました。",
  "Video removed from the routine.": "動画をルーティンから削除しました。",
  "Remove from lesson": "レッスンから削除",
  "Remove from routine": "ルーティンから削除",
  "Linked playlists": "リンクしたプレイリスト",
  "Playlist unavailable": "プレイリストを利用できません",
  "Playlist unlinked from the lesson.":
    "プレイリストのリンクをレッスンから外しました。",
  "Playlist unlinked from the routine.":
    "プレイリストのリンクをルーティンから外しました。",
  "Unlink playlist": "プレイリストのリンクを外す",
  "This playlist is empty.": "このプレイリストは空です。",

  // videos/YouTubePlayer.tsx
  "{index} of {total}": "{index} / {total}",
  "Going to the next video…": "次の動画に進みます…",
  "Previous video": "前の動画",
  "Next video": "次の動画",
  "Auto-advance": "自動で次へ",
  "Watch on YouTube": "YouTube で見る",

  // workshop/AiBar.tsx
  "Request and plan": "リクエストとプラン",

  // workshop/ModelPicker.tsx
  "Search models": "モデルを検索",
  "Use {id}": "{id} を使う",
  "No model matches.": "一致するモデルがありません。",

  // workshop/PromptPictures.tsx
  "That isn't a picture.": "画像ではありません。",
  "Picture {number} for the AI": "AI用の画像{number}",
  "Remove picture {number}": "画像{number}を削除",
  "Add another picture": "画像をもう1枚追加",
  "Add a picture": "画像を追加",
  "Paste a picture of a tool into the box. The AI can see it.":
    "ツールの画像をボックスに貼り付けてください。AIが見ることができます。",

  // workshop/WorkshopPage.tsx
  "Describe a change": "変更内容を書く",

  // workshop/model-choices.ts
  "Auto: picks a model for each request":
    "自動：リクエストごとにモデルを選びます",

  // workshop/model-guide.ts
  "Best quality": "最高品質",
  Fastest: "最速",
  "Strong all-rounder": "万能で高性能",
  Cheapest: "最安",
  Balanced: "バランス型",
  "Small and cheap": "小型で低価格",
  "Newest Opus": "最新の Opus",
  Premium: "プレミアム",
  Alternative: "代替",
  "New · open weights": "新登場・オープンウェイト",
  "Strong, cheap input": "高性能・入力が安い",
  "Lower cost": "低コスト",

  // workshop/prompt-images.ts
  "Couldn't read that picture. Try a JPEG or PNG screenshot.":
    "その画像を読み込めませんでした。JPEG または PNG のスクリーンショットをお試しください。",
  "That picture is too large. Try a smaller one.":
    "その画像は大きすぎます。小さいものをお試しください。",
  "You can attach up to 3 pictures. Remove one to add another.":
    "画像は3枚まで添付できます。追加するには1枚削除してください。",

  // workshop/useGeneration.ts
  "“{title}” is ready. It's in Your tools.":
    "「{title}」ができました。「マイツール」にあります。",

  // library/site-meta.ts
  "Practice Lab Music · Metronome, Tuner and Practice Tools":
    "Practice Lab Music · メトロノーム、チューナーと練習ツール",
  "Start practicing in one press: a free metronome, tuner, chord play-along and looper, with no account. When nothing fits, describe a tool and AI builds it.":
    "ワンタップで練習を開始：無料のメトロノーム、チューナー、コード伴奏、ルーパー。アカウント不要。合うものがなければ、ツールを説明するとAIが作ります。",
  "Practice Lab Music · Music Practice Tools":
    "Practice Lab Music · 音楽の練習ツール",
  "Free metronomes, ear trainers, rhythm and reading drills, plus practice tools shared by the community.":
    "無料のメトロノーム、イヤートレーニング、リズムと読譜のドリルに加え、コミュニティが共有した練習ツールもあります。",
  "Free Music Practice Templates · Practice Lab Music":
    "無料の音楽練習テンプレート · Practice Lab Music",
  "Browse free metronomes, ear trainers, rhythm and sight-reading drills, tuners and play-alongs. Open any tool in your browser without an account.":
    "無料のメトロノーム、イヤートレーニング、リズムや初見のドリル、チューナー、伴奏ツールを見てみましょう。どのツールもアカウントなしでブラウザで開けます。",

  // library/seo.ts
  Metronome: "メトロノーム",
  "Play-along": "伴奏に合わせて演奏",
  Rhythm: "リズム",
  "Ear training": "イヤートレーニング",
  Technique: "テクニック",
  "Sight-reading": "初見",
  Theory: "理論",
  Pitch: "音程",
  "Chords and harmony": "コードとハーモニー",
  "Reading music": "読譜",
  Guitar: "ギター",
  "Piano and keyboard": "ピアノとキーボード",
  Intonation: "音程感",
  "Practice habits": "練習習慣",
  "Loop a Video Lick or Transcribe by Ear":
    "動画のフレーズをループ、または耳コピ",
  "Play it, get the chords: record yourself or open a song for a chord chart with key and tempo. Or loop a lick from a YouTube, TikTok or Facebook video.":
    "弾いてコードを知る：自分の演奏を録音するか曲を開くと、キーとテンポ付きのコード表ができます。YouTube、TikTok、Facebook の動画のフレーズをループ再生することもできます。",
  "Learning a lick or groove you found online. Repeating one short passage until it's clean builds accuracy faster than playing the whole clip. With your own recording it's ear training with real music: transcribing builds your ear, vocabulary and feel faster than drills alone.":
    "ネットで見つけたフレーズやグルーヴを覚える練習です。動画全体を弾くより、短い一節をきれいに弾けるまで繰り返すほうが早く正確になります。自分の録音を使えば、本物の音楽でのイヤートレーニングになります。耳コピは、ドリルだけより早く耳、語彙、ノリを育てます。",
  "Pick a short YouTube phrase. Use Mark start just before the first note and Mark end just after the last. Play along, counting a clean rep only when you get both the notes and the timing right.":
    "YouTube の短いフレーズを選びます。最初の音の直前で「Mark start」、最後の音の直後で「Mark end」を使います。一緒に弾き、音もタイミングも合ったときだけ、きれいな1回として数えましょう。",
  "Paste a video link or choose My recording to open a file.":
    "動画のリンクを貼り付けるか、「My recording」を選んでファイルを開きます。",
  "Loop a Video or Transcribe by Ear": "動画をループ・耳コピ",
  "Online Metronome – Any Time Signature, Free":
    "オンラインメトロノーム – あらゆる拍子に対応・無料",
  "A free online metronome that can go silent for whole bars or drop beats at random, with tap tempo, 1/4 to 12/8, groove patterns and a speed trainer.":
    "小節を丸ごと無音にしたり、拍をランダムに消したりできる無料のオンラインメトロノーム。タップテンポ、1/4〜12/8拍子、グルーヴのパターン、テンポを上げる練習にも対応。",
  "Steady time at any tempo and in any meter. Hear the beat you count, with the subdivisions between, and silence beats or whole bars to practise feeling the time rather than hearing every click.":
    "どんなテンポ、どんな拍子でも安定したタイム感を。数える拍とその間の細分化を聞き、拍や小節ごと無音にして、毎回のクリックに頼らずタイム感をつかむ練習をします。",
  "Set 4/4 at 70 BPM. Count “one, two, three, four” and clap on two and four. Once that feels steady, keep clapping and say the numbers silently.":
    "4/4、70 BPM に設定します。「1、2、3、4」と数え、2拍目と4拍目で手をたたきます。安定してきたら、手拍子を続けたまま数字を心の中で数えましょう。",
  "Press Play and count one beat per click.":
    "「Play」を押して、クリック1回につき1拍数えます。",
  "Online Metronome with Silent Bars": "無音小節つきオンラインメトロノーム",
  "Metronome with Silent Bars – Timing Trainer":
    "無音小節付きメトロノーム – タイミングトレーナー",
  "Keep time through two bars of silence and see where you land when the click comes back. Offbeat and three-tempo drills too. Free, no account needed.":
    "2小節の無音の間もテンポを保ち、クリックが戻ったときのずれを確かめます。裏拍や3つのテンポのドリルもあります。無料・アカウント不要。",
  "Steady internal time. When the click drops out, keep playing and listen for whether you arrive early, late or in time when it returns. An optional tempo ramp helps you work up to a target speed. Two more drills: hold the beat while the click moves to the offbeats, and play one phrase at three shuffled tempos.":
    "安定した内なるテンポ感を育てます。クリックが消えても弾き続け、戻ってきたときに早いか遅いか合っているかを聞き取ります。テンポを少しずつ上げる機能で目標の速さに近づけます。ほかに、クリックが裏拍に移っても拍を保つドリルと、1つのフレーズをランダムな3つのテンポで弾くドリルもあります。",
  "Try two bars with the click and two without at 70 BPM. Tap the pad on every beat after the count-in. If you come back early, give each beat a little more space on the next pass.":
    "70 BPM で、クリックありの2小節となしの2小節を試します。カウントの後、拍ごとにパッドをタップします。戻りが早かったら、次は1拍ずつ少しゆったり取りましょう。",
  "In Silent bars, press Play and keep tapping when the clicks stop.":
    "「Silent bars」で「Play」を押し、クリックが止まってもタップを続けます。",
  "Metronome with Silent Bars": "無音小節付きメトロノーム",
  "Chord Progression Play-Along with Bass and Drums":
    "ベースとドラム付きコード進行の伴奏",
  "Build any chord progression by pressing notes and play along with a band, see each chord's shape on guitar, ukulele or piano, or improvise in all 12 keys.":
    "音を押して好きなコード進行を作り、バンドと一緒に演奏したり、ギター・ウクレレ・ピアノでの各コードの押さえ方を見たり、12のキーすべてでアドリブしたりできます。",
  "Clean chord changes in time, and improvising in every key. Seeing the next chord ahead and hearing a band keeps you changing on the downbeat; the chord shapes, chosen so your fingers move as little as possible, show a playable voicing for each chord, and the scale for each chord shows which notes to solo with.":
    "タイミングの合ったきれいなコードチェンジと、すべてのキーでのアドリブを鍛えます。次のコードを先に見ながらバンドを聞くと、1拍目で切り替えられます。指の移動が最小になるよう選んだ押さえ方で各コードの弾きやすいボイシングがわかり、コードごとのスケールでソロに使える音がわかります。",
  "Under Ready-made, choose Pop I–V–vi–IV in C. Play C, G, Am and F once each, counting four beats per chord. Press Loop bars, then the G bar and the Am bar, to repeat just that change.":
    "「Ready-made」で「Pop I–V–vi–IV in C」を選びます。C、G、Am、F をそれぞれ4拍ずつ数えながら1回ずつ弾きます。「Loop bars」を押し、G の小節、次に Am の小節を押すと、そのチェンジだけをくり返せます。",
  "Press Play and change chords as each new bar lights up.":
    "「Play」を押し、新しい小節が光るたびにコードを切り替えます。",
  "Chord Progression Play-Along": "コード進行の伴奏",
  "Online Drum Machine for Practice – 16-Step Grooves":
    "練習用オンラインドラムマシン – 16ステップのグルーヴ",
  "A free 16-step drum machine to practice along with. Start from a preset groove, make it up to four bars long, edit the steps, add swing and accents.":
    "一緒に練習できる無料の16ステップドラムマシン。プリセットのグルーヴから始めて、最大4小節まで長くし、ステップを編集し、スウィングやアクセントを加えられます。",
  "Playing in the pocket with a groove instead of a bare click, and hearing how kick, snare and hi-hat patterns shape a feel.":
    "ただのクリックではなくグルーヴに乗って演奏し、キック、スネア、ハイハットのパターンがノリをどう作るかを聞き取ります。",
  "Start with the rock groove. Listen for the snare on beats two and four. Add a kick just before beat three and listen for how it changes the feel. Tap the same step again to accent it or turn it off.":
    "ロックのグルーヴから始めます。2拍目と4拍目のスネアを聞きましょう。3拍目の直前にキックを加えると、ノリがどう変わるかを聞きます。同じステップをもう一度タップするとアクセントが付き、さらにタップするとオフになります。",
  "Press Play, then tap a square to change the beat.":
    "「Play」を押してから、マスをタップしてビートを変えます。",
  "Online Drum Machine for Practice": "練習用オンラインドラムマシン",
  "Rhythm Reading Practice with Timing Feedback":
    "タイミング評価付きのリズム読み練習",
  "Read a one-bar rhythm, hear it once, then tap, clap or play it with the click. Every note is scored in milliseconds, early or late.":
    "1小節のリズムを読んで1回聞き、クリックに合わせてタップ、手拍子、または楽器で演奏します。各音が早いか遅いかをミリ秒単位で評価します。",
  "Reading rhythms and placing every note accurately. The millisecond feedback shows whether you rush or drag, and on which notes.":
    "リズムを読み、すべての音を正確な位置に置く練習です。ミリ秒単位の評価で、走っているのか遅れているのか、どの音でずれるのかがわかります。",
  "Choose Eighths from the music menu. Count “one and two and three and four and” and tap only on the written notes. In bar two, tap twice on beat two. Choose Hear your timing to compare your taps with the score.":
    "音楽メニューで「Eighths」を選びます。「いち と に と さん と し と」と数え、書かれた音符のところだけタップします。2小節目は2拍目で2回タップします。「Hear your timing」を選ぶと、タップを楽譜と比べられます。",
  "Press Play and tap along with the warm-up bar. Keep going for four more bars.":
    "「Play」を押し、ウォームアップの小節に合わせてタップします。そのまま4小節続けます。",
  "Press Start, read ahead, then tap the notes after the count-in.":
    "「Start」を押して先を読み、カウントの後で音符をタップします。",
  "Rhythm Reading with Timing Feedback": "タイミング評価付きリズム読み",
  "Ear Training: Intervals, Chords, Scales and Progressions":
    "イヤートレーニング：音程、コード、スケール、コード進行",
  "Free ear training: name intervals, chord qualities, scales and modes, or a chord progression a band loops. Each tracks your accuracy.":
    "無料のイヤートレーニング：音程、コードの種類、スケールとモード、バンドがループするコード進行を聞き分けます。どれも正答率を記録します。",
  "Hearing intervals, chord qualities, scales and progressions, the foundation for playing by ear, transcribing and singing in tune.":
    "音程、コードの種類、スケール、コード進行を聞き取る力を鍛えます。耳コピ、採譜、正しい音程で歌うための基礎です。",
  "Sing the two notes back before answering. Try singing from C up to F for a fourth, C up to G for a fifth, or C to the next C for an octave. Press Replay to check the jump.":
    "答える前に2つの音を歌ってみましょう。C から F へ上がると4度、C から G で5度、C から次の C でオクターブです。「Replay」を押して音の幅を確かめます。",
  "In Intervals, press Start and name the distance between the notes.":
    "「Intervals」で「Start」を押し、2つの音の間隔を答えます。",
  "Interval and Chord Ear Training": "音程とコードのイヤートレーニング",
  "Vocal Warm-Ups in Your Range – Sirens, Scales, Lip Trills":
    "声域に合わせたボーカルウォームアップ – サイレン、スケール、リップトリル",
  "Sirens, five-note scales and lip trills played in your comfortable range, a half step higher each time up to the top and back down. Find your range by singing.":
    "出しやすい声域で、サイレン、5音のスケール、リップトリルを半音ずつ上げて最高音まで行き、また戻ります。歌いながら自分の声域を見つけます。",
  "A voice that's warm and free before you sing: smooth register changes, an easy top, and patterns that stay where your voice is comfortable.":
    "歌う前に、温かく自由な声にしておきます。声区の移りをなめらかに、高音を楽に、パターンは出しやすい声域にとどめます。",
  "Try the lip trill. Listen to the five notes, then follow the piano up and back down with a steady stream of air. Stop or lower the top note if it feels strained.":
    "リップトリルを試します。5つの音を聞いてから、一定の息でピアノについて上がり、また下がります。無理を感じたら、最高音で止めるか音を下げましょう。",
  "Set a comfortable range, choose an exercise and press Start.":
    "出しやすい声域を設定し、エクササイズを選んで「Start」を押します。",
  "Vocal Warm-Ups in Your Range": "声域に合わせたボーカルウォームアップ",
  "Chromatic Tuner and Tuning Drone":
    "クロマチックチューナーとチューニングドローン",
  "Tune guitar, bass, ukulele, strings or winds in cents with a steady needle, or play long tones against a drone tuned pure. Concert pitch from 415 to 466 Hz.":
    "ギター、ベース、ウクレレ、弦楽器や管楽器を、安定した針でセント単位に合わせます。純正に合わせたドローンに長く音を乗せることもできます。基準音は 415〜466 Hz。",
  "Landing on the pitch, whether that's an open string or any note: a steady needle shows the last little turn of the peg. The Drone trains playing in tune by listening, not looking: against it you hear the slow beating when you're slightly off, and adjust until it disappears.":
    "開放弦でもどの音でも、音程に着地する練習です。安定した針がペグの最後のわずかな回しを示します。ドローンは、見ずに聞いて音程を合わせる練習です。少し外れるとゆっくりしたうなりが聞こえ、それが消えるまで合わせます。",
  "Pluck one string and let the needle settle. Left of center means flat, right means sharp. Adjust a little, pluck again and aim for zero. Mute the other strings if the note name jumps.":
    "弦を1本弾いて、針が落ち着くのを待ちます。中央より左はフラット、右はシャープです。少し合わせて、もう一度弾き、ゼロを狙います。音名が飛ぶときは他の弦をミュートします。",
  "In Tuner, press Start listening and play one steady note.":
    "「Tuner」で「Start listening」を押し、安定した音を1つ出します。",
  "Chromatic Tuner and Drone": "クロマチックチューナーとドローン",
  "Staff Reader – Notes, Intervals, Scales and Chords":
    "譜読み – 音符、音程、スケール、コード",
  "Read the staff four ways: find a note on the keyboard, name an interval, name a written scale, or name a chord and its inversion. Any clef.":
    "譜面の読み方は4つです。鍵盤で音を探す、音程を答える、書かれたスケールを答える、コードとその転回形を答える。どの音部記号でもできます。",
  "Reading notes, intervals, scales and chords on the staff quickly, the base of sight-reading and of harmony on the page.":
    "譜面の音符、音程、スケール、コードをすばやく読む力です。初見と、ページ上の和声の基礎になります。",
  "In treble clef, the spaces from bottom to top spell F, A, C, E. Use the nearest space to work out a line note. For example, the line between F and A is G.":
    "ト音記号では、下から上への間が F、A、C、E です。いちばん近い間を手がかりに、線上の音を求めます。たとえば F と A の間の線は G です。",
  "In Notes, tap the piano key that matches the note on the staff.":
    "「Notes」で、譜面の音符に合うピアノの鍵をタップします。",
  "Note, Interval, Scale and Chord Reading":
    "音符・音程・スケール・コードの読譜",
  "Guitar and Bass Tab Riff Trainer": "ギターとベースのタブ譜リフ練習",
  "Learn a riff from tab: each note falls onto its string and fret as it loops. Pick one, open a file, or write your own by pressing the neck.":
    "タブ譜からリフを覚えます。ループするあいだ、各音が弦とフレットに落ちてきます。リフを選ぶか、ファイルを開くか、指板を押して自分で書きます。",
  "Reading tab and getting a riff under your fingers. Seeing the next note land on the neck, at a tempo you can play cleanly, builds accuracy before speed.":
    "タブ譜を読んで、リフを指に覚えさせます。きれいに弾けるテンポで次の音がネックに落ちるのを見ると、速さより先に正確さが育ちます。",
  "Choose Low E from the music menu and listen to the first loop. The bottom line is the thickest string. Play it open for 0, then use your index and ring fingers for frets 3 and 5. Aim for three even loops.":
    "音楽メニューで「Low E」を選び、最初のループを聞きます。いちばん下の線がいちばん太い弦です。0 は開放、3と5フレットは人差し指と薬指で弾きます。均等なループを3回目指します。",
  "Press Start and play each fret on the string shown.":
    "「Start」を押して、示された弦の各フレットを弾きます。",
  "Trade Fours – Rhythm Call and Response Trainer":
    "トレードフォース – リズムのコール＆レスポンス練習",
  "Trade phrases with a virtual bandmate over a backing band. Echo its rhythm or its notes, or answer with your own, and see how each trade lines up.":
    "バッキングバンドの上で、バーチャルなバンド仲間とフレーズを交換します。相手のリズムや音をまねるか、自分のフレーズで応え、それぞれのやり取りがどう合っているかを確かめます。",
  "Hearing a rhythm and playing it straight back, and keeping your own ideas on the grid while the band keeps going, as in a jam or jazz solo trades.":
    "リズムを聞いてすぐ返し、バンドが続いているあいだ自分のアイデアをグリッドに乗せます。ジャムや、ジャズソロのトレードと同じ練習です。",
  "Choose Echo the rhythm and 1 bar. Count four beats while you listen, then keep counting as you tap. Leave the same gaps you heard. Move to two bars when you can echo three phrases cleanly.":
    "「Echo the rhythm」と1小節を選びます。聞いているあいだ4拍数え、タップしながら数え続けます。聞いたのと同じ空きを残します。3つのフレーズをきれいに返せたら、2小節に進みます。",
  "In Echo the rhythm, press Start, listen to the bandmate, then tap it back.":
    "「Echo the rhythm」で「Start」を押し、相方を聞いてからタップして返します。",
  "Trade Fours Rhythm Trainer": "トレードフォースのリズム練習",
  "Polyrhythm Trainer – 3 Against 2, 4 Against 3":
    "ポリリズム練習 – 3対2、4対3",
  "Hear two voices play 3 against 2, 4 against 3 or 5 against 4, then play one voice or both hands yourself. Every note is scored early or late.":
    "2つの声部が 3対2、4対3、5対4 を演奏するのを聞いてから、片方または両手を自分で弾きます。各音が早いか遅いか評価されます。",
  "Feeling two pulses at once and keeping each hand independent. Seeing where both voices land on the shared grid makes the pattern easy to learn, and the scoring shows which voice drifts.":
    "2つのパルスを同時に感じ、左右の手を独立させます。共通のグリッドで両方の声部がどこに着くかが見えると、パターンが覚えやすく、評価でどちらがずれるかがわかります。",
  "For 3 against 2, count six equal pulses. Tap the low part on 1 and 4 while the high part plays on 1, 3 and 5. Listen for both parts landing together on 1.":
    "3対2では、等しいパルスを6つ数えます。高いパートが 1、3、5 で鳴るあいだ、低いパートを 1 と 4 でタップします。両方のパートが 1 でそろうのを聞きましょう。",
  "Press Play, listen for one cycle, then play the low part.":
    "「Play」を押し、1周期聞いてから、低いパートを演奏します。",
  "Polyrhythm Trainer: 3:2, 4:3, 5:4": "ポリリズム練習：3:2、4:3、5:4",
  "One-Minute Chord Changes – Count Your Switches":
    "1分間のコードチェンジ – 切り替えを数える",
  "Count how many clean changes you make between two chords in a minute, with the shapes shown for guitar, ukulele or keyboard. Your best for each pair is kept.":
    "1分間に2つのコードを何回きれいに切り替えられるかを数えます。ギター、ウクレレ、キーボードの押さえ方が表示されます。組み合わせごとの自己ベストが残ります。",
  "Fast, clean chord changes. A daily minute on the pairs that slow you down builds the finger memory that keeps songs flowing.":
    "速くきれいなコードチェンジです。つまずく組み合わせを毎日1分やるうちに、曲を止めない指の記憶が育ちます。",
  "Start with C and G. When G appears, switch and strum. If every string you need rings clearly, tap the pad once. Do the same on the way back to C. Count changes in both directions.":
    "C と G から始めます。G が出たら切り替えてストロークします。必要な弦がすべてはっきり鳴ったら、パッドを1回タップします。C に戻るときも同じです。両方向のチェンジを数えます。",
  "Hold the first chord during the count-in. Tap after each clean switch.":
    "カウントのあいだ最初のコードを押さえたままにします。きれいに切り替えるたびにタップします。",
  "One-Minute Chord Changes Trainer": "1分間のコードチェンジ練習",
  "Sight-Reading Practice That Listens to You": "あなたの演奏を聞く初見練習",
  "Play a tune from the music on any instrument or your voice. It listens, marks each note right or wrong, and plays the passage for you after a miss.":
    "楽譜の曲を、どの楽器でも声でも演奏します。聞いて各音の正誤を付け、はずしたあとその一節を演奏してくれます。",
  "Turning written notes into the right sounds on your own instrument, with feedback on every note and the music played back when you slip. Wait for me holds each note until you find it, one hand or both, before you play it in time.":
    "書かれた音符を、自分の楽器の正しい音にします。各音への評価と、はずしたときの再生があります。「Wait for me」は、タイミングで弾く前に、片手または両手でその音を見つけるまで次へ進みません。",
  "Choose C steps from the music menu. Read the first bar as C, D, E, G. Play the four bars through without stopping, holding the final C for the whole bar. Try again at a slower speed if you miss the same note twice.":
    "音楽メニューで「C steps」を選びます。最初の小節は C、D、E、G です。4小節を止めずに弾き、最後の C は小節いっぱい伸ばします。同じ音を2回はずしたら、遅い速さでもう一度。",
  "In Tunes, choose Hear it to listen or Start to play after the count-in.":
    "「Tunes」で、聞くなら「Hear it」、カウントの後に弾くなら「Start」を選びます。",
  "Play It as Written: Sight-Reading": "書かれたとおりに弾く：初見",
  "Sing-Back Ear Training – Intervals and Melodies":
    "歌って返すイヤートレーニング – 音程とメロディ",
  "Hear one note, an interval or a short melody and sing or play it back. The microphone checks every note in cents, and the level moves up or down with you.":
    "1音、音程、または短いメロディを聞いて、歌ってまたは弾いて返します。マイクが各音をセント単位で確認し、レベルはあなたに合わせて上下します。",
  "Hearing a melody in your head and singing it in tune: the link between ear and voice behind sight-singing, harmony singing and playing by ear.":
    "頭の中でメロディを聞いて、正しい音程で歌う力です。初見視唱、ハモリ、耳コピの土台になる、耳と声のつながりです。",
  "Try One note with headphones. Hum the pitch and hold it steady for half a second. If the result is sharp, sing a little lower. If it’s flat, sing a little higher.":
    "ヘッドホンで「One note」を試します。音程をハミングして、0.5秒まっすぐ伸ばします。シャープと出たら少し低く、フラットと出たら少し高く歌います。",
  "Press Start, listen, then sing the note back in a comfortable octave.":
    "「Start」を押して聞き、出しやすいオクターブでその音を歌って返します。",
  "Sing-Back Intervals and Melodies": "音程とメロディを歌って返す",
  "Online Looper Pedal – Record and Overdub Loops":
    "オンラインルーパーペダル – ループを録音して重ねる",
  "A looper pedal in the browser: record from a microphone or audio interface, a MIDI keyboard, or an audio file. Stack overdubs, undo layers, and save a WAV.":
    "ブラウザのルーパーペダルです。マイクやオーディオインターフェース、MIDIキーボード、音声ファイルから録音できます。オーバーダブを重ね、レイヤーを取り消して、WAV を保存できます。",
  "Keeping time with yourself: a loop never drifts, so every rushed or dragged bar is heard on the next pass, and building parts over it trains steady rhythm and listening.":
    "自分自身とタイミングを合わせます。ループはずれないので、走った小節も遅れた小節も次の周回で聞こえます。その上にパートを重ねると、安定したリズムと聴く力が育ちます。",
  "Choose With a click and two bars. Clap on beats two and four of each bar. When recording stops, press Play and listen across the join. Put on headphones and use Overdub to add a low note on each downbeat.":
    "「With a click」と2小節を選びます。各小節の2拍目と4拍目で手をたたきます。録音が止まったら「Play」を押して、つなぎ目を聞きます。ヘッドホンをつけて「Overdub」で、各小節の1拍目に低い音を足します。",
  "Press Record, play after the count-in, then press Play to hear the loop.":
    "「Record」を押し、カウントの後に演奏して、「Play」を押すとループが聞こえます。",
  "Online Looper Pedal": "オンラインルーパーペダル",
  "MusicXML Score Player – Loop, Slow Down and Play Along":
    "MusicXML 楽譜プレーヤー – ループ、スロー、一緒に演奏",
  "Open a MusicXML score from MuseScore, Sibelius, Finale or Dorico. The notes light up as it plays: loop bars, slow down, mute a part, or let it wait for you.":
    "MuseScore、Sibelius、Finale、Dorico の MusicXML 楽譜を開きます。再生に合わせて音符が光り、小節のループ、スロー、パートのミュート、あなたを待つ再生ができます。",
  "Learning a real piece from its score: hearing it, looping the hard bars slowly, and playing your part while the others sound.":
    "本物の曲を楽譜から覚えます。聞いて、難しい小節をゆっくりループし、他のパートが鳴るなかで自分のパートを弾きます。",
  "In Ode to Joy, press Loop bars, then tap bar 1 and bar 2. Slow the music to 75% and play the melody along with it. Then switch off Melody under Hear and play it with just the bass.":
    "「Ode to Joy」で「Loop bars」を押し、1小節目と2小節目をタップします。音楽を75%に落としてメロディを一緒に弾きます。それから「Hear」の「Melody」をオフにして、ベースだけに合わせて弾きます。",
  "Press Try a sample, pick one, then press Play: the notes light up as they sound.":
    "「Try a sample」を押してサンプルを選び、「Play」を押します。音が鳴るのに合わせて音符が光ります。",
  "MusicXML Score Player": "MusicXML 楽譜プレーヤー",
  "Song Studio – Chords, Key, Tempo and a Score from a Recording":
    "Song Studio – 録音からコード、キー、テンポ、楽譜を作成",
  "Open a song you have or record one. Get its key, tempo, sections and chord progression, loop any section, and write the melody and bass as a score.":
    "手持ちの曲を開くか、自分で録音します。キー、テンポ、セクション、コード進行がわかり、好きなセクションをループして、メロディとベースを楽譜にできます。",
  "Learning a song from a recording: hearing its form, playing the chords in time, and working out the tune and the bass line.":
    "録音から曲を覚える練習：構成を聴き取り、コードをテンポに合わせて弾き、メロディとベースラインを聴き取ります。",
  "Open a song you are learning. Press Chorus to loop it and slow the player to 75%. Play the chords along with the loop, then press Lead sheet and compare the melody with what you hear.":
    "練習中の曲を開きます。「Chorus」を押してループし、プレーヤーの速度を75%に落とします。ループに合わせてコードを弾き、「Lead sheet」を押して、メロディを自分の耳と比べます。",
  "Select “Open a song”, choose a file from your device, and wait a few seconds while it listens.":
    "「Open a song」を選び、デバイスからファイルを選んで、聴き取りが終わるまで数秒待ちます。",
  "Song Chords, Key and Tempo Finder": "曲のコード・キー・テンポ検出",
  "Random Chord Progression and Rhythm": "ランダムなコード進行とリズム",
  "Roll a chord progression that moves like a song, a rhythm to play it with, and a short lick in the key. Lock a chord and roll the rest.":
    "曲のように進むコード進行、それに乗せるリズム、その調の短いフレーズを出します。1つのコードを固定して、残りを出し直せます。",
  "Playing changes you didn't choose. The numerals show each chord's job, and the rhythm gives you a specific pattern to strum, clap or comp instead of the same four chords.":
    "自分で選んでいないコード進行を弾きます。数字が各コードの役割を示し、リズムは、いつもの4つのコードではなく、ストローク、手拍子、コンピングのための具体的なパターンをくれます。",
  "Clap the rhythm for one pass, then play it on a single note. Keep that rhythm and choose New chords. Lock a chord you like before changing the others again.":
    "リズムを1周手拍子してから、単音で弾きます。そのリズムのまま「New chords」を選びます。気に入ったコードは、ほかを変える前に固定します。",
  "Press Play, then strum on the filled squares and hold through the pale ones.":
    "「Play」を押して、塗られたマスでストロークし、薄いマスでは音を伸ばします。",
  "Key Signature Practice – Read and Write Them": "調号の練習 – 読んで書く",
  "Name the key a signature stands for, or write the signature for a key: sharps and flats in order, in treble, bass, alto, tenor or the grand staff.":
    "調号が表す調を答えるか、調の調号を書きます。シャープとフラットを順番に、ト音、ヘ音、アルト、テノール、または大譜表で。",
  "Knowing every key signature both ways: which major key and relative minor it means, and which sharps or flats to write, in what order.":
    "すべての調号を両方向で知ります。どの長調と平行短調を表すか、どのシャープやフラットをどの順で書くかです。",
  "For major keys, no sharps or flats means C. One sharp means G and one flat means F. For two or more flats, read the second-to-last flat to find the key.":
    "長調では、シャープもフラットもなければ C です。シャープ1つは G、フラット1つは F です。フラットが2つ以上なら、最後から2番目のフラットが調です。",
  "In Name the key, count the sharps or flats and pick the key.":
    "「Name the key」で、シャープかフラットの数を数えて調を選びます。",
  "Key Signature Reading and Writing": "調号を読んで書く",
  "Piano Intervals, Chords and Scales – Name the Shape":
    "ピアノの音程、コード、スケール – 形に名前を付ける",
  "Name the interval, chord or scale lit on the piano keys, or build a named one on the keys or a MIDI keyboard. Spelled correctly from the root.":
    "鍵盤で光っている音程、コード、スケールの名前を答えるか、名前を指定して鍵盤か MIDI キーボードで作ります。ルートから正しい音名で書きます。",
  "Seeing intervals, chords and scales as shapes on the keys, and naming them with the right spelling, so the shapes under your hands have names.":
    "音程、コード、スケールを鍵盤の形として見て、正しい音名で呼びます。手の下の形に名前が付きます。",
  "Try root-position triads. Count the half steps from the lowest lit key to the middle one, including black keys. C to E is four, a major third. C to E♭ is three, a minor third.":
    "基本形の三和音を試します。光っているいちばん低い鍵から真ん中の鍵まで、黒鍵も含めて半音を数えます。C から E は4つで長3度。C から E♭ は3つで短3度です。",
  "For chords in Name it, choose the root first, then the chord type.":
    "「Name it」のコードでは、先にルート、次にコードの種類を選びます。",
  "Name Piano Chords and Intervals": "ピアノのコードと音程に名前を付ける",
  "Learn the Guitar Fretboard – Notes, Intervals, Chords":
    "ギターのフレットボードを覚える – 音、音程、コード",
  "Name the note, interval or chord marked on a guitar, bass, ukulele or banjo neck, or find a named note string by string. Misses come back.":
    "ギター、ベース、ウクレレ、バンジョーのネックに示された音、音程、コードを答えるか、指定された音を弦ごとに探します。はずした問題は戻ってきます。",
  "Knowing the notes on every string and fret, and turning the shapes under your fingers into intervals and chords you can name.":
    "すべての弦とフレットの音を知り、指の下の形を、名前の言える音程とコードにします。",
  "Choose intervals along one string. Count the frets between the two positions, starting at zero on the lower note. Three steps make a minor third and four make a major third.":
    "1本の弦に沿った音程を選びます。低い方の音をゼロとして、2つのポジションのあいだのフレットを数えます。3つで短3度、4つで長3度です。",
  "In Shapes, press Play to hear the marked notes, then name the shape.":
    "「Shapes」で「Play」を押して印の付いた音を聞き、それから形の名前を答えます。",
  "Guitar Fretboard Notes and Shapes": "フレットボードの音と形",
  "Printable Staff Paper – Blank Sheet Music PDF":
    "印刷できる五線紙 – 空白の楽譜 PDF",
  "Make blank manuscript paper to print: treble, bass or grand staves, guitar staff with tab, tab alone, or drum staves. Choose staff size, spacing and page.":
    "印刷用の空白の楽譜用紙を作ります。ト音、ヘ音、大譜表、タブ譜付きのギター譜、タブ譜だけ、ドラム譜から選べます。譜表の大きさ、間隔、用紙を指定します。",
  "Writing music out by hand: dictation, transcription, theory homework and composing, on paper laid out for your instrument.":
    "手で楽譜を書きます。聴音、採譜、理論の宿題、作曲を、自分の楽器向けに組んだ用紙でやります。",
  "For a short melody, choose treble clef and set Bar lines to 4 bars a line. Two lines now hold an eight-bar phrase. Print at 100% to keep the staff size you chose.":
    "短いメロディなら、ト音記号を選び、「Bar lines」を1行4小節にします。2行で8小節のフレーズが入ります。選んだ譜表の大きさを保つなら、100%で印刷します。",
  "Choose a paper style, check the preview and press Save PDF.":
    "用紙の種類を選び、プレビューを確認して「Save PDF」を押します。",
  "Printable Staff Paper PDF": "印刷できる五線紙の PDF",
  "Write Intervals, Scales and Chords on the Staff":
    "譜面に音程、スケール、コードを書く",
  "Write the asked-for note, interval, scale or chord on the staff, in any clef or the grand staff. Checked note by note, spelling included.":
    "求められた音、音程、スケール、コードを、どの音部記号でも大譜表でも譜面に書きます。1音ずつ、音名の書き方も含めて採点します。",
  "Building intervals, scales and chords by letter name first, so D sharp and E flat stop being interchangeable and the spelling comes out right.":
    "音程、スケール、コードを、まず音名の文字から作ります。D sharp と E flat を取り違えず、書き方が正しく出るようにします。",
  "Try Note in treble clef. Use the second line from the bottom as G4 and count up or down by letter. If you get stuck, choose Show me and compare the position with yours.":
    "ト音記号の「Note」を試します。下から2本目の線を G4 として、文字で上か下へ数えます。詰まったら「Show me」を選んで、位置を自分の答えと比べます。",
  "Tap the requested note onto the staff, then press Check.":
    "求められた音を譜面にタップしてから「Check」を押します。",
  "Write Intervals and Chords on the Staff": "譜面に音程とコードを書く",
  "Music Theory Calculator – Intervals, Chords, Numerals":
    "音楽理論電卓 – 音程、コード、数字",
  "Press notes on a keyboard, guitar, bass or staff and see the chord, interval or scale and its keys. Or find any chord or scale on your instrument.":
    "鍵盤、ギター、ベース、五線譜で音を押すと、コード、音程、スケールとそのキーがわかります。好きなコードやスケールを楽器上で探すこともできます。",
  "Knowing what you play: what a set of notes is called, which keys it belongs to, its job in each, and where a chord or scale lies on your instrument.":
    "自分が弾いているものを知る：音の集まりが何という名前か、どのキーに含まれるか、それぞれでの役割、そしてコードやスケールが楽器のどこにあるか。",
  "Press C, E and G: C major. Press E again to take it off, then press E♭. Lowering just the middle note turns the major chord into C minor. Press Play to hear it.":
    "C、E、G を押すと C メジャーです。もう一度 E を押して外し、E♭ を押します。真ん中の音だけを半音下げると、メジャーコードが C マイナーになります。「Play」を押して聞いてみましょう。",
  "Press a key to start your own chord, and read its name as you add notes.":
    "鍵を押して自分のコードを作り始め、音を足しながらその名前を読みます。",
  "Music Theory Calculator": "音楽理論電卓",

  // app/public-faq.ts
  "Is Practice Lab Music free?": "Practice Lab Music は無料ですか？",
  "The built-in practice tools are free to play without an account. Free AI tool builds need an account: sign in with Google to get them, while the shared free budget lasts. Without an account you can still build with your own OpenRouter key. Signed-in musicians can buy optional credits for more hosted AI.":
    "内蔵の練習ツールは、アカウントなしで無料で使えます。AI によるツール作成を無料で使うにはアカウントが必要で、Google でログインすると、共有の無料予算がある間使えます。アカウントがなくても、自分の OpenRouter キーで作成できます。ログインすると、オプションのクレジットを購入して AI をさらに使えます。",
  "Where is my practice data kept?": "練習データはどこに保存されますか？",
  "As a guest, your saved tools, lessons and routines stay in this browser. Sign in with Google to sync your practice data across devices. Prompts and lesson text you choose to send to AI go to OpenRouter and the selected model. If you ask Song Studio to separate the instruments or write each one apart, that recording is sent to our processing service for that one job and deleted when it's done.":
    "ゲストの場合、保存したツール、レッスン、ルーティンはこのブラウザに残ります。Google でログインすると、練習データをデバイス間で同期できます。AI に送ると決めた依頼文やレッスンのテキストは、OpenRouter と選んだモデルに送られます。Song Studio に楽器の分離や、楽器ごとの採譜を頼むと、その録音はその作業のためだけに処理サービスへ送られ、終わると削除されます。",
  "How do I turn lesson notes into a practice routine?":
    "レッスンのメモを練習ルーティンにするには？",
  "Add a lesson, paste your notes or transcript, and select Clean up with AI to create a practice plan. Select Make a practice routine to turn the plan into timed drills you can schedule on the calendar.":
    "レッスンを追加してメモや文字起こしを貼り付け、Clean up with AI を選ぶと練習計画ができます。Make a practice routine を選ぶと、カレンダーに入れられる時間付きのドリルになります。",
  "Can AI build a custom metronome drill?":
    "AI でメトロノームのドリルを作れる？",
  "Yes. Describe the drill in the Library, such as a metronome at 80 BPM that plays for two bars and goes silent for two bars. Select Build tool, then try it in the Workshop and ask for any changes you need.":
    "はい。ライブラリでドリルを説明します。たとえば「80 BPM で2小節鳴って2小節無音になるメトロノーム」。ツールを作成を選び、Workshop で試して、必要な変更を頼みましょう。",

  // guides/glossary.ts
  "A small practice exercise that runs in the page: a metronome, an ear trainer, a play-along.":
    "ページの中で動く小さな練習課題。メトロノーム、イヤートレーナー、伴奏など。",
  Template: "テンプレート",
  "A ready-made tool. Use it as it is, or press Customize to make your own copy.":
    "できあがったツール。そのまま使うか、カスタマイズを押して自分のコピーを作れます。",
  Routine: "ルーティン",
  "A list of tools to practice in order, with minutes for each. Plan it on the calendar.":
    "順番に練習するツールのリストで、ツールごとに時間を決めます。カレンダーで予定に組みます。",
  Drill: "ドリル",
  "One step of a routine: a tool, how long to practice it and, if you like, a goal and preset settings.":
    "ルーティンの1ステップ。ツール、練習時間、そして必要なら目標とプリセット設定。",
  Session: "セッション",
  "One time through a routine. It's logged on the calendar with how long each drill took.":
    "ルーティンを1回通すこと。各ドリルにかかった時間とともにカレンダーに記録されます。",
  Recap: "振り返り",
  "The summary at the end of a session: time per drill, results, and a note on where to pick up next time.":
    "セッションの最後のまとめ。ドリルごとの時間、結果、次回どこから再開するかのメモ。",

  // templates/chord-change-minute.html
  "Count how many times you can switch cleanly between two chords in one minute. The shapes are shown on the neck or keyboard, and your best for each pair is kept so you can watch it climb.":
    "1分間に2つのコードの間を何回きれいに持ち替えられるか数えます。押さえ方はネックや鍵盤に表示され、組み合わせごとの自己ベストが記録されるので、伸びていく様子が見られます。",
  "Start with C and G: press Start, hold C through the count-in, then change to the chord shown and tap the pad (or Space) each time it rings cleanly. Only clean changes count, so don't rush; do one minute a day on each hard pair and beat yesterday's number. Not sure a shape is right? Press Check my chord under it and strum.":
    "まず C と G から始めます。「Start」を押し、カウントイン中は C を押さえたまま、表示されたコードに持ち替えて、きれいに鳴るたびにパッド（またはスペースキー）をタップします。数えるのはきれいなチェンジだけなので、急がずに。苦手な組み合わせごとに1日1分ずつ練習し、前日の数を超えましょう。押さえ方に自信がないときは、その下の「Check my chord」を押して弾いてみます。",

  // templates/chord-play-along.html
  "Build a chord progression by pressing notes: root, kind and extension. A band plays it with you. Loop the hard bars, take it through the keys, see each chord's shape on guitar, ukulele or keyboard, or see the scale to improvise with.":
    "音を押してコード進行を作ります（ルート、種類、テンション）。バンドが一緒に演奏します。難しい小節をループしたり、全部の調で回したり、ギター、ウクレレ、鍵盤での各コードの押さえ方や、アドリブ用のスケールを見たりできます。",
  "Press a note to add the next chord, then choose its kind, an extension such as 7 or 9, and another bass note if you want one. Press a chord in the chart to change it. Or pick a ready-made progression. Then press Play: the band counts you in, and you see each chord and the one after it. Press Loop bars, then the first and last bar of a hard spot, to repeat just that. Show puts each chord's shape, or the scale to improvise with, on an instrument. Type takes chords as text, and full charts with bars, sections and repeats (| Dm7 | G7 | Cmaj7 |). Settings has the bass line, the key changes, a tempo that climbs each time through a loop, and reading for a B♭, E♭ or F instrument.":
    "音を押すと次のコードが加わるので、その種類、7 や 9 などのテンション、必要なら別のベース音を選びます。チャートのコードを押すと変更できます。用意された進行を選ぶこともできます。そのあと「Play」を押すと、バンドがカウントを入れ、各コードとその次のコードが表示されます。「Loop bars」を押し、難しい箇所の最初と最後の小節を押すと、そこだけをくり返します。「Show」は、各コードの押さえ方や、アドリブ用のスケールを楽器上に表示します。「Type」では、コードをテキストで入力でき、小節線・セクション・リピート付きの完全なチャートも入力できます（| Dm7 | G7 | Cmaj7 |）。「Settings」には、ベースライン、転調、ループを回るたびに上がるテンポ、B♭、E♭、F の移調楽器用の読み替えがあります。",

  // templates/chromatic-tuner.html
  "Tune any instrument, from guitar to horn in F, and read each note in cents, or play long tones against a steady drone with a fifth, third or chord tuned pure. Time a long tone in tune, or map how sharp or flat and how steady you hold each note.":
    "ギターからF管ホルンまで、どんな楽器でもチューニングでき、各音をセント単位で読めます。純正に調律した5度、3度、コードのドローンに合わせてロングトーンを吹くこともできます。ロングトーンが音程内に保てた時間を計ったり、各音がどれだけ高い・低いか、どれだけ安定しているかを記録したりできます。",
  "Pick Tuner or Drone at the top. Tuner: press Start listening and play one note; pick your instrument so the tuner locks to the nearest string, or leave it on Chromatic. Green means in tune. Turn on Hold a note to time a long tone and beat your best hold. Drone: start the drone and play long notes against it. When you're slightly out of tune you hear a slow pulsing (beating); adjust until it disappears. Added notes are tuned pure, so match your thirds to the drone. Turn on the long-tone timer to pace long tones, or Measure my notes (with headphones) to see, note by note, whether you sit sharp or flat and how steady you are. The A4 reference is shared; each keeps its own other settings.":
    "上で「Tuner」か「Drone」を選びます。「Tuner」：「Start listening」を押して音を1つ鳴らします。楽器を選ぶと一番近い弦に合わせて表示され、「Chromatic」のままでも使えます。緑なら合っています。「Hold a note」をオンにするとロングトーンの長さを計れるので、自己ベストを更新しましょう。「Drone」：ドローンを鳴らし、それに合わせて長い音を弾きます。わずかにずれていると、ゆっくりしたうなり（ビート）が聞こえるので、消えるまで調整します。追加した音は純正律で鳴るので、3度はドローンに合わせましょう。ロングトーン・タイマーをオンにすればペース配分ができ、「Measure my notes」（ヘッドホン使用）では1音ずつ、高め・低めの傾向と安定度がわかります。A4 の基準音は共通で、それ以外の設定はそれぞれ別に保存されます。",

  // templates/fretboard-shapes.html
  "Learn the guitar, bass, ukulele or banjo neck: name the note, interval or chord the marked frets make, or find a named note string by string by tapping it or playing it on your instrument.":
    "ギター、ベース、ウクレレ、バンジョーの指板を覚えましょう。印の付いたフレットが作る音名、音程、コードを答えたり、指定された音を弦ごとに探して、タップするか楽器で弾いて答えたりします。",
  "Pick Shapes or Find notes at the top. Shapes: look at the marked frets (press Play to hear them) and name the note, the interval from the lower note to the higher, or the chord's root and then its kind. Tick the ones you want to practise; a shape you miss comes back soon, and there's a 60-second challenge. Find notes: Name it asks for the marked fret's name; Find it asks you to tap a named note on a string, or press Listen and play it. Choose the strings under Settings; the strings you miss come up more often.":
    "上で「Shapes」か「Find notes」を選びます。「Shapes」：印の付いたフレットを見て（「Play」で音を聞けます）、音名、低い音から高い音への音程、またはコードのルートと種類を答えます。練習したいものにチェックを入れましょう。間違えた形はすぐにまた出てきます。60秒チャレンジもあります。「Find notes」：「Name it」は印の付いたフレットの音名を、「Find it」は指定された音を弦の上でタップするよう求めます。「Listen」を押して実際に弾くこともできます。弦は「Settings」で選び、間違えた弦ほどよく出題されます。",

  // templates/gap-click-ramp.html
  "Three timing drills: a click that drops out for a few bars, a click that moves to the offbeats, and one phrase at three shuffled tempos. Tap or play along and see whether you rushed or dragged.":
    "3つのタイミングのドリル：数小節だけ消えるクリック、裏拍に移るクリック、3つのテンポをシャッフルして弾く1つのフレーズ。タップするか一緒に弾いて、走ったかもたったかを確かめます。",
  "Pick Silent bars, Offbeats or Tempo switch at the top. Silent bars: press Play and tap the beat (or press Space) through the clicks and the silent bars; after each cycle you see whether you rushed or dragged and how far off you were when the click came back. Tap a beat dot to accent or silence it; more is under Settings, including silent bars at random. Offbeats: play quarter notes while the click moves to the &, e and a; a quiet wood click marks the beat in the first bar of each. Tempo switch: each attempt picks one of three tempos around your target and counts you in for a bar; play your phrase, then mark it Clean or Needs work. Each drill keeps its own tempo and settings.":
    "上で「Silent bars」「Offbeats」「Tempo switch」のどれかを選びます。「Silent bars」：「Play」を押し、クリックの間も無音の小節の間も拍をタップ（またはスペースキー）します。1周ごとに、走ったかもたったか、クリックが戻ったときにどれだけずれていたかがわかります。拍の点をタップするとアクセントやミュートになります。無音の小節をランダムにする設定など、ほかは「Settings」にあります。「Offbeats」：クリックが裏拍や16分の位置に移る間、4分音符を弾きます。それぞれの最初の小節では控えめなウッドの音が拍を示します。「Tempo switch」：毎回、目標の前後3つのテンポから1つが選ばれ、1小節のカウントインが入ります。フレーズを弾いたら「Clean」か「Needs work」を付けます。各ドリルはテンポと設定を別々に保存します。",

  // templates/groove-pads.html
  "A drum machine to practice along with. Start from one of 14 grooves (rock, funk, disco, reggae, samba, Motown and more), make it 1, 2 or 4 bars long, edit it, add swing, and let the band drop out for a few bars to check your inner time.":
    "一緒に練習できるドラムマシンです。14種類のグルーヴ（ロック、ファンク、ディスコ、レゲエ、サンバ、モータウンなど）から選び、1、2、4小節の長さにして、編集し、スウィングを加え、バンドを数小節休ませて自分の中のテンポを確かめられます。",
  "Press Play and play along. Press a step to turn it on, accent it, or turn it off; your pattern saves itself. Choose 2 or 4 bars to make the pattern longer: the new bars start as copies, so change the ones you like. Pick a bar to see its steps, or tick Follow to see the bar that is playing. You can undo a groove load until you change a step. To test your time, let the band drop out for a few bars: keep pressing Tap the beat, and when it comes back you see how far you drifted. Settings copies one bar to all the others, and saves four bars as MIDI or audio.":
    "「Play」を押して一緒に演奏します。ステップを押すと、オン、アクセント、オフが切り替わり、パターンは自動で保存されます。2小節か4小節を選ぶとパターンが長くなります。新しい小節は最初はコピーなので、好きな小節を変えてください。小節を選ぶとそのステップが表示され、「Follow」にチェックを入れると再生中の小節が表示されます。グルーヴの読み込みは、ステップを変えるまで元に戻せます。テンポ感を試すには、バンドを数小節休ませます。「Tap the beat」を押し続けると、バンドが戻ったときにどれだけずれたかがわかります。「Settings」では1小節をほかのすべての小節にコピーでき、4小節を MIDI かオーディオで保存できます。",

  // templates/interval-ear.html
  "Train your ear four ways: name an interval, a chord's quality, a scale or mode, or a chord progression a band loops. Each keeps your accuracy and asks the ones you miss more often.":
    "4つの方法で耳を鍛えます。音程、コードの種類、スケールやモード、バンドがループするコード進行を答えます。それぞれ正答率を記録し、間違えたものを多めに出題します。",
  "Pick Intervals, Chords, Scales or Progressions at the top. Press Start (Play for Progressions), listen, and name what you hear; keys 1–9 work too, and Replay plays it again. After you answer, tap any other answer to hear it and compare. Intervals: start with the perfect ones, going up. Chords: begin with major and minor, broken then block, then add the rest. Scales: begin with major, Dorian and Mixolydian over the drone and listen for the note that changes. Progressions: stay on one style until you name ten in a row, and listen to the bass first. Each mode keeps its own scores; the ones you miss come up more often.":
    "上で「Intervals」「Chords」「Scales」「Progressions」のどれかを選びます。「Start」（「Progressions」では「Play」）を押して聞き、聞こえたものを答えます。1〜9のキーでも答えられ、「Replay」でもう一度鳴ります。答えたあとは、ほかの答えをタップすると聞き比べられます。「Intervals」：まずは完全音程の上行から。「Chords」：メジャーとマイナーの分散和音から始めて同時和音へ、それから残りを加えます。「Scales」：ドローンの上でメジャー、ドリアン、ミクソリディアンから始め、変わる1音を聞き取ります。「Progressions」：10問続けて正解するまで1つのスタイルにとどまり、まずベースを聞きます。モードごとにスコアが保存され、間違えたものほどよく出題されます。",

  // templates/key-signature-reader.html
  "Name the key a signature on the staff stands for, or write the signature for a key with sharps and flats in the right order and place. Major, minor or both, any clef, untimed or as a challenge.":
    "五線上の調号が表す調を答えたり、調に合わせてシャープやフラットを正しい順番と位置で書いたりします。長調、短調、または両方。どの音部記号でも、時間制限なしでもチャレンジでもできます。",
  "Choose the clef and which keys to practice. Name the key: with sharps, the major key is a half step above the last sharp; with flats, it's the second-to-last flat (one flat is F major). The relative minor is a minor 3rd below the major. You can type the letter, then # or - for a sharp or flat. Challenge is as many as you can name in 60 seconds. Write the signature: tap the staff to place each sharp or flat in the order you'd write it, then press Check. Keys you miss come back until you know them.":
    "音部記号と練習する調を選びます。「Name the key」：シャープの調では、最後のシャープの半音上が長調の主音です。フラットの調では、最後から2番目のフラットが主音です（フラット1つは F メジャー）。平行短調は長調の短3度下です。文字を入力し、シャープは #、フラットは - を続けても答えられます。「Challenge」は60秒間でいくつ答えられるかに挑戦します。「Write the signature」：書く順に五線をタップしてシャープやフラットを置き、「Check」を押します。間違えた調は、覚えるまで出てきます。",

  // templates/keyboard-shapes.html
  "Keys light up on the piano and you name what they make: an interval, a scale or a chord. Or turn it round and build the interval or chord on the keys yourself, by tapping or on a MIDI keyboard.":
    "ピアノの鍵盤が光り、それが作る音程、スケール、コードを答えます。逆に、音程やコードを自分で鍵盤に作ることもできます。タップでも、MIDIキーボードでも。",
  "Name it: look at the lit keys (press Play to hear them), pick the root, then the kind of interval, scale or chord. Build it: press the keys for what's asked, then Check (held on a MIDI keyboard or the computer keys, a chord is checked as soon as you hold enough notes). Start with a few shapes and widen the list as they get easy; the ones you miss come back more often. Try the 60-second challenge and beat your best.":
    "「Name it」：光っている鍵盤を見て（「Play」で音を聞けます）、ルートを選び、次に音程・スケール・コードの種類を選びます。「Build it」：出題されたものの鍵盤を押してから「Check」を押します（MIDI キーボードやパソコンのキーで押さえた場合、必要な音がそろった時点でコードが判定されます）。少ない形から始めて、慣れたらリストを広げましょう。間違えたものほどよく出てきます。60秒チャレンジで自己ベストに挑戦しましょう。",

  // templates/looper.html
  "A looper like a pedal on the floor: loop to a click, or just start playing and it starts with you. Record a microphone, an audio interface, a MIDI keyboard or an audio file, stack overdubs, and save the mix as a WAV.":
    "足元のペダルのようなルーパー。クリックに合わせてループするか、弾き始めるだけで一緒にスタートします。マイク、オーディオインターフェイス、MIDIキーボード、オーディオファイルを録音し、オーバーダブを重ね、ミックスをWAVで保存できます。",
  "Press Record, play after the count-in, and the loop closes by itself and stops: press Play to hear it. Press Overdub to add a layer: it counts you in with the click alone, then plays the loop from the top while you record one pass, and carries on playing every layer. Or choose Free to loop from your first note (it stops by itself after 3 seconds of quiet, or press again). Wear headphones so overdubs don't record the loop again, and say so under Settings to keep the click on while you record. An audio interface, MIDI keyboard or audio file goes under Input.":
    "「Record」を押し、カウントインの後に弾くと、ループが自動で閉じて止まります。「Play」で再生します。「Overdub」を押すとパートを重ねられます。クリックだけでカウントインし、ループの頭から再生しながら1周分を録音し、その後は全パートを再生し続けます。最初の音からループするなら「Free」を選びます（3秒間無音になると自動で止まります。もう一度押しても止まります）。オーバーダブでループが再び録音されないようヘッドホンを使い、録音中もクリックを鳴らすには「Settings」でヘッドホン使用を設定します。オーディオインターフェース、MIDI キーボード、音声ファイルは「Input」で選びます。",

  // templates/note-reader.html
  "Read the staff four ways: find single notes on the keyboard, a MIDI keyboard or your instrument; name an interval; name a written scale's tonic and type; or name a chord's root, quality and inversion. Any clef, untimed or against the clock.":
    "4つの方法で譜読みをします。単音を鍵盤、MIDIキーボード、自分の楽器で探す。音程を答える。書かれたスケールの主音と種類を答える。コードのルート、種類、転回形を答える。どの音部記号でも、時間制限なしでもタイムアタックでもできます。",
  "Pick Notes, Intervals, Scales or Chords at the top, then the clef and what to read. Notes: play the key that matches the note; any octave counts. Intervals: count the letter names for the number, then the half steps for the quality. Scales: the first note is the tonic; where the half steps fall gives the type. Chords: stack the notes in thirds to find the root. Keys 1–9 answer too. Race and Challenge time 20 questions and keep your best. Settings has the rest: in Notes, a MIDI keyboard or the microphone.":
    "上で「Notes」「Intervals」「Scales」「Chords」のどれかを選び、次に音部記号と読む内容を選びます。「Notes」：音符に合う鍵盤を弾きます。オクターブは問いません。「Intervals」：音名を数えて度数を、半音を数えて種類を出します。「Scales」：最初の音が主音で、半音の位置で種類がわかります。「Chords」：音を3度で積み重ねてルートを見つけます。1〜9のキーでも答えられます。「Race」と「Challenge」は20問の時間を計り、自己ベストを保存します。その他は「Settings」にあります。「Notes」では MIDI キーボードやマイクも使えます。",

  // templates/polyrhythm-trainer.html
  "Two voices play a polyrhythm such as 3 against 2 or 4 against 3. Mute one and play it yourself, or play both with two hands, tapping or clapping into the microphone, and every note is scored early or late.":
    "2つの声部が3対2や4対3などのポリリズムを演奏します。片方をミュートして自分で演奏するか、両手で両方を演奏します。タップでもマイクに向けた手拍子でもよく、すべての音が早い・遅いで採点されます。",
  "Press play and listen to one cycle of 3 against 2, then play the low voice yourself while the tool plays the high one. On a phone, clap or play into the microphone; on a computer, tap the pad or Space. Switch to the high voice, or both (F with your left hand for high, J with your right for low). The choices at the top say which voice you play and how. Each clap counts for the nearest note, the tool's own notes coming back through the speaker are ignored, and headphones make it surest. Score 90 or more for a few cycles, then raise the tempo.":
    "Play を押して3対2を1周聞き、ツールが高いほうを鳴らしている間に、自分は低いほうを演奏します。スマートフォンではマイクに向かって手拍子するか演奏し、パソコンではパッドかスペースキーで叩きます。高いほう、または両方に切り替えることもできます（高いほうは左手で F、低いほうは右手で J）。上部の選択肢で、どちらの声部をどう演奏するかを決めます。手拍子は一番近い音として数えられ、スピーカーから返ってくるツール自身の音は無視されます。ヘッドホンを使うと最も確実です。数周続けて90以上を取れたらテンポを上げましょう。",

  // templates/practice-randomizer.html
  "Roll a chord progression that moves like a song, a one-bar rhythm to play it with, and a short lick in the key. Lock any chord and roll the rest.":
    "曲のように進むコード進行、それを弾く1小節のリズム、その調の短いリックをランダムに作ります。好きなコードを固定して、残りだけを振り直せます。",
  "Press Play (or Space) and strum, clap or comp the rhythm while the chords go by; press Roll (or R) for a new progression, rhythm and lick. Tap Lock on a chord to keep it when you roll. For more of a stretch, change Chords to sevenths or a few from outside the key.":
    "「Play」（またはスペースキー）を押し、コードが流れる間にストローク、手拍子、またはコンピングでリズムを刻みます。「Roll」（または R）を押すと、新しい進行・リズム・リックになります。コードの「Lock」をタップすると、次に振り直しても残ります。もっと難しくするなら、「Chords」をセブンスや調の外のコードに変えましょう。",

  // templates/rhythm-reading.html
  "Read rhythms and tap, clap or play them with the click: practice one bar until it's clean, or sight-read a fresh four-bar passage in one take. Every note is scored early or late in milliseconds, and you can hear your timing back.":
    "リズムを読み、クリックに合わせてタップ、手拍子、または楽器で演奏します。1小節をきれいになるまで練習するか、新しい4小節のフレーズを1テイクで初見演奏します。すべての音がミリ秒単位で早い・遅いと採点され、自分のタイミングを聴き返せます。",
  "Press Play: after a bar of count-in the rhythm plays once as a warm-up. Tap along with it, then keep tapping for four bars, which are scored; tap the pad, or Space, F or J on a computer (two hands, if you like). A green circle around a written note means you got it; a dot shows a note that landed early (left) or late (right). When the circles come easily, raise the tempo. Your latest take stays on screen, and Earlier takes keeps the ones before it. The choices at the top set a harder level, the microphone instead of taps, and sight-reading: four new bars in one take, or a passage you import from MusicXML above the tool.":
    "「Play」を押すと、1小節のカウントインの後、ウォームアップとしてリズムが1回鳴ります。一緒にタップし、そのまま4小節タップを続けると採点されます。パッドをタップするか、パソコンならスペースキー、F、J を使います（両手でも構いません）。書かれた音符を囲む緑の円は成功のしるしで、点は早かった音（左）や遅かった音（右）を示します。円が楽に出るようになったら、テンポを上げましょう。最新のテイクは画面に残り、それ以前のテイクは「Earlier takes」に残ります。上部の選択肢で、より難しいレベル、タップの代わりにマイク、初見演奏（新しい4小節を一発勝負で、またはツールの上で MusicXML から読み込んだ一節）を設定します。",

  // templates/score-player.html
  "Open a MusicXML score from MuseScore, Sibelius, Finale or Dorico and play along: the notes light up as they sound, and you can slow it down, loop the bars you tap, and silence a part or a hand to play it yourself.":
    "MuseScore、Sibelius、Finale、Dorico の MusicXML 楽譜を開いて一緒に演奏できます。鳴っている音符が光り、速度を落としたり、タップした小節をループしたり、パートや片手を消音して自分で弾いたりできます。",
  "Press Open a score and choose a .musicxml or .mxl file (in MuseScore: File, Export, MusicXML), or press Try a sample and pick one. Play, Stop and the speed are under the music; drag the slider to start from another bar, or press Pick start bar and tap that bar on the music. Press Loop bars, then tap the first and the last bar of the passage; Play once plays it a single time. Scroll the music to look ahead while it plays, and press Back to playing to follow it again. Under Hear, switch off the part or hand you want to play yourself. Tap a stave to see it on its own while everything still plays. Settings has the count-in, a click, a little faster each loop, the note size, and Wait for me, which holds the music until you play each note on a MIDI keyboard; after a run with wrong notes it offers to loop the bars you slipped on. Every score you open is kept under Your scores with its own speed and loop.":
    "「Open a score」を押して .musicxml か .mxl ファイルを選ぶか（MuseScore では File、Export、MusicXML）、「Try a sample」を押して曲を選びます。「Play」、「Stop」、速度は楽譜のすぐ下にあります。スライダーを動かすか、「Pick start bar」を押して楽譜の小節をタップすると、別の小節から始められます。「Loop bars」を押し、練習したい部分の最初と最後の小節をタップします。「Play once」はその部分を1回だけ再生します。再生中に楽譜をスクロールすると先を見られ、「Back to playing」を押すと演奏位置に戻ります。「Hear」で、自分で弾くパートや手をオフにします。譜表をタップすると、全体が鳴ったままその譜表だけを表示します。「Settings」には、カウントイン、クリック、ループごとに少し速くする設定、音符の大きさ、MIDI キーボードで各音を弾くまで音楽を待たせる「Wait for me」があります。間違えた音があった後は、つまずいた小節のループを提案します。開いた楽譜は、それぞれの速度とループと一緒に「Your scores」に残ります。",

  // templates/sight-reading-listen.html
  "Play from the music on your instrument or voice. Tunes: a short tune with a metronome, each note turning green as you play it right. Wait for me: the music waits until you play the right note, one hand or both.":
    "楽譜を見て楽器や声で演奏します。Tunes：メトロノーム付きの短い曲で、正しく弾けた音が緑になります。Wait for me：片手でも両手でも、正しい音を弾くまで音楽が待ってくれます。",
  "Tunes: pick a tune and read it through, then press Start and play it with the metronome after a bar of count-in. Each note turns green when right, amber when early, late or in another octave, red when wrong or missed. If it needs work you hear how it goes, then try again, or loop the bars you slipped on slower. No microphone or MIDI keyboard? Set Play with to Keys on screen and play it at your own pace: only the notes count. Wait for me: press Start and play each lit note, on your instrument or the keys on screen; the music waits for the right one while the other hand plays itself. The microphone hears one note at a time, and headphones help. An excerpt from a score you imported can be the music.":
    "「Tunes」：曲を選んで目を通し、「Start」を押して、1小節のカウントのあとメトロノームに合わせて弾きます。正しい音は緑、早い・遅い・オクターブ違いは黄色、間違いや弾き逃しは赤になります。練習が必要なときはお手本が流れるので、もう一度弾くか、つまずいた小節をゆっくり繰り返します。マイクもMIDIキーボードもない場合は、「Play with」を「Keys on screen」にして自分のペースで弾けます。このときは音の正しさだけを見ます。「Wait for me」：「Start」を押し、光った音を楽器か画面の鍵盤で弾きます。もう片方の手は自動で演奏され、正しい音を弾くまで音楽が待ちます。マイクが聞き取れるのは一度に1音です。ヘッドホンの使用をおすすめします。取り込んだ楽譜の一部を使うこともできます。",

  // templates/sing-back.html
  "Hear one note, an interval or a short melody, then sing or play it back. The microphone checks every note within the tolerance you choose, shows how many cents off each one was, and the level moves up or down with you.":
    "1つの音、音程、短いメロディーを聴いて、歌うか弾いて返します。選んだ許容範囲でマイクが各音をチェックし、それぞれ何セントずれたかを表示します。レベルはあなたに合わせて上下します。",
  "Pick what to sing back (start with One note) and press Start. Listen, then sing or play it back, holding each note for about half a second; any octave counts. Headphones help, so the microphone hears only you.":
    "歌い返す内容を選び（まずは「One note」から）、「Start」を押します。聞いてから、各音を0.5秒ほど伸ばして歌うか弾いて返します。オクターブは問いません。マイクが自分の声だけを拾えるよう、ヘッドホンがおすすめです。",

  // templates/song-studio.html
  "Open a song you have, or record one, and get it written down: its chords bar by bar, a lead sheet and a full score, with its key, tempo and sections. Separate the instruments to hear any part alone. Slow it down, loop any bars, change the key, and save as PDF, MusicXML or MIDI.":
    "手持ちの曲を開くか録音すると、曲が譜面になります。1小節ずつのコード、リードシート、フルスコアができ、キー、テンポ、セクションもわかります。楽器を分離すれば、どのパートも単独で聞けます。速度を落としたり、好きな小節をループしたり、キーを変えたりして、PDF、MusicXML、MIDI で保存できます。",
  "Press Open a song and choose a file, press Record yourself, or pick a saved recording. Song Studio listens and writes the song down: the chords first, then the notes, and the full score opens when it is ready. Chords follows the song bar by bar: press a bar to jump there or scroll to read ahead. Lead sheet is the melody with the chords above. For a full score with every instrument on its own staff, drums too, press Separate the instruments; in Stems each instrument has its own track to Solo, Mute or Save. Speed slows the song without changing its pitch, Key moves it to another key, and Loop repeats the bars from the one you press. A computer can't always tell 60 beats a minute from 120, or where a bar starts: Fix timing corrects that in one press, and the fix is kept for that song. Save gives a PDF, MusicXML or MIDI. Settings has the title, simpler chord names, a capo, the paper size and every player control. Chords and notes are estimates: check them by ear.":
    "「Open a song」を押してファイルを選ぶか、「Record yourself」を押すか、保存した録音を選びます。Song Studio が聞き取って曲を譜面にします。まずコード、次に音符で、できあがるとフルスコアが開きます。「Chords」は曲に合わせて1小節ずつ進み、小節を押すとそこへ移動します。スクロールすると先を読めます。「Lead sheet」はメロディの上にコードを載せたものです。ドラムも含めて楽器ごとに段を分けたフルスコアにするには、「Separate the instruments」を押します。そのあと「Stems」では、楽器ごとのトラックで「Solo」「Mute」「Save」が使えます。「Speed」は音の高さを変えずに曲を遅くし、「Key」は別のキーに移し、「Loop」は押した小節から繰り返します。コンピューターには1分間60拍と120拍の区別や小節の始まりがいつも正しくわかるとは限りません。「Fix timing」でワンタップで直せ、その修正はその曲に保存されます。「Save」では PDF、MusicXML、MIDI を作れます。「Settings」にはタイトル、簡単なコード名、カポ、用紙サイズ、プレーヤーのすべての操作があります。コードと音は推定なので、耳で確かめてください。",

  // templates/staff-paper.html
  "Make printable manuscript paper and save it as a PDF: plain staves or staves with a clef, piano grand staves, guitar staff with tab, tab alone, or drum and percussion staves, in the page size, staff size and spacing you want.":
    "印刷できる五線紙を作り、PDFで保存します。無地の五線、音部記号付きの五線、ピアノの大譜表、タブ譜付きのギター譜、タブ譜のみ、ドラム・パーカッション譜を、好きな用紙サイズ、五線の大きさ、間隔で作れます。",
  'Pick the paper, how many staves and how big; the preview shows the page as it will print. Add a title, name and date lines or bar lines if you like, then press Save PDF and print it at actual size (100%), not "fit to page".':
    "用紙、段の数と大きさを選びます。プレビューに印刷されるとおりのページが表示されます。必要ならタイトル、名前と日付の欄、小節線を加え、「Save PDF」を押して、「ページに合わせる」ではなく実寸（100%）で印刷します。",

  // templates/staff-writer.html
  "Write notes, intervals, scales and chords on the staff, spelled the way they're written: D♯ is not E♭. A wrong answer shows the right one beside yours, and you can hear both.":
    "音符、音程、スケール、コードを、正しい綴りで五線に書きます。D♯はE♭ではありません。間違えると正解があなたの答えの横に表示され、両方を聴き比べられます。",
  "Pick Note, Interval, Scale or Chord, read what to write, tap it onto the staff (or type letters, # and - for sharps and flats) and press Check or Enter. Spelling counts: a note that sounds right but is spelled another way is wrong. The ones you miss come back more often; Challenge times a set of questions and keeps your best.":
    "「Note」「Interval」「Scale」「Chord」のどれかを選び、書く内容を読んで五線にタップで書き込み（または文字と、シャープは #、フラットは - を入力し）、「Check」か Enter を押します。綴りも採点されます。音が合っていても別の書き方をした音は不正解です。間違えたものほどよく出てきます。「Challenge」は一連の問題の時間を計り、自己ベストを保存します。",

  // templates/standard-metronome.html
  "An everyday metronome with everything in view: any tempo, time signatures from 1/4 to 12/8, eighths, triplets or sixteenths, and a tap on any beat to accent or silence it. Let it go silent for a few bars to test your time, speed up as you play, or click a groove.":
    "すべてが見渡せる普段使いのメトロノーム。好きなテンポ、1/4から12/8までの拍子、8分・3連・16分、そして拍をタップしてアクセントや無音にできます。数小節だけ無音にして自分のタイム感を試したり、演奏しながら少しずつ速くしたり、グルーヴでクリックを鳴らしたりできます。",
  "Set the tempo with − / +, the slider, the number or Tap tempo, then press Play. Tap a dot to make that beat an accent, silent or normal. Go silent drops the click for whole bars, or for beats at random: keep playing, and hear whether you are still together when it comes back. Speed up raises the tempo every few bars until it reaches yours, and puts it back when you stop. Pattern clicks a groove in place of plain beats; to make your own, open Settings. In 2/2 the tempo counts half notes; in 6/8, 9/8 and 12/8 it counts dotted quarters; in 3/8, 5/8 and 7/8 it counts eighths.":
    "テンポを − / +、スライダー、数値、または「Tap tempo」で設定し、「Play」を押します。点をタップすると、その拍がアクセント、無音、通常に切り替わります。「Go silent」は、小節まるごと、またはランダムな拍でクリックを止めます。そのまま弾き続け、クリックが戻ったときにまだ合っているかを聞きます。「Speed up」は数小節ごとにテンポを上げ、自分のテンポに達するまで続け、止めると元に戻します。「Pattern」は普通の拍の代わりにグルーヴでクリックを鳴らします。自分のパターンを作るには「Settings」を開きます。2/2 では2分音符、6/8・9/8・12/8 では付点4分音符、3/8・5/8・7/8 では8分音符でテンポを数えます。",

  // templates/tab-riff-trainer.html
  "Learn a guitar or bass riff from tab: pick one, open your own file, or write one by pressing the notes on the neck. Loop the bars you need and let it speed up as you get it clean.":
    "タブ譜でギターやベースのリフを覚えましょう。リフを選ぶか、自分のファイルを開くか、指板の音を押して書きます。必要な小節をくり返し、きれいに弾けたら少しずつ速くできます。",
  "Pick a riff and press Start: after a one-bar count-in each note falls onto its string and fret while the tab lights up. Tap a bar to loop it, tap another to loop the bars between, and choose a Speed up to raise the tempo as it loops. To write a riff, press Write my own, choose a note length and press the notes on the neck: each press adds the next note. Press a note in the tab to change its length, its fret or how it's played, or to delete it. Open a file takes Guitar Pro, MusicXML and text tab.":
    "リフを選んで「Start」を押すと、1小節のカウントのあと、音がそれぞれの弦とフレットに落ち、タブ譜が光ります。小節をタップするとその小節を、別の小節もタップするとその間をくり返します。「Speed up」を選ぶと、くり返すたびにテンポが上がります。リフを書くには「Write my own」を押し、音の長さを選んで指板の音を押します。押すたびに次の音が加わります。タブ譜の音を押すと、長さ、フレット、弾き方を変えたり、削除したりできます。「Open a file」は Guitar Pro、MusicXML、テキストのタブ譜に対応しています。",

  // templates/theory-calculator.html
  "Press the notes you're playing on a keyboard, guitar, bass or staff and see what they are: the chord, interval or scale, and the keys they belong to. Or pick a chord, scale, interval or Roman numeral and see where its notes lie on your instrument. Play it to hear it.":
    "弾いている音を鍵盤、ギター、ベース、五線譜で押すと、それが何のコード、音程、スケールか、どのキーに含まれるかがわかります。コード、スケール、音程、ローマ数字を選んで、楽器のどこにその音があるかを見ることもできます。再生して音を確かめられます。",
  "Name it: press some keys or frets (press one again to take it off) and read what they make. A guitar takes one note per string. Leave the key on Any to see every key the chord belongs to, or pick one to see the chord's job there and the chords that go with it. Find it: choose a chord, scale, interval or Roman numeral to see and hear its notes on your instrument. Use Staff, or type the notes, for written music, where F♯ and G♭ are different notes.":
    "「Name it」：鍵盤やフレットをいくつか押すと（もう一度押すと消えます）、何になるかが表示されます。ギターは1本の弦に1音です。キーを「Any」のままにすると、そのコードを含むすべてのキーが表示されます。キーを選ぶと、その中での役割と、一緒に使えるコードがわかります。「Find it」：コード、スケール、音程、ローマ数字を選ぶと、楽器の上で音を見て聴けます。F♯ と G♭ を区別する楽譜では、「Staff」を使うか音名を入力します。",

  // templates/trade-fours.html
  "Trade phrases with a virtual bandmate over a band. It plays, then it's your turn: echo its rhythm, echo its notes, or answer with your own. Each trade is scored.":
    "バンドの演奏に乗せて、バーチャルなメンバーとフレーズを交わします。相手が弾いたら、次はあなたの番です。リズムをまねる、音をまねる、自分のフレーズで答える、から選べます。やりとりごとに点数が出ます。",
  "Choose what you do at the top, then press Start. The bandmate plays a phrase, then you get the same number of bars. The card says whose turn it is and counts you in. Echo the rhythm: tap or clap back exactly what you heard. Echo the notes: play the melody back on your instrument; it starts on the note you choose, and any octave counts. Your own answer: play any rhythm that stays in time. Start with 1 bar and Easy, then make the phrases longer or harder. 4 bars is trading fours, 8 is trading eights. With the microphone, wear headphones so it hears only you.":
    "上で何をするかを選び、「Start」を押します。相手がフレーズを弾いたあと、同じ小節数があなたの番です。カードに今どちらの番かが表示され、入るタイミングを数えてくれます。「Echo the rhythm」：聞いたとおりにタップか手拍子で返します。「Echo the notes」：メロディーを楽器で弾き返します。選んだ音から始まり、どのオクターブでもかまいません。「Your own answer」：テンポに合っていればどんなリズムでもかまいません。1小節と「Easy」から始め、だんだん長く、難しくしましょう。4小節はトレード・フォー、8小節はトレード・エイトです。マイクを使うときは、あなたの音だけが入るようにヘッドホンをつけてください。",

  // templates/video-loop-practice.html
  "Play it, get the chords: record yourself or open a song and get a chord chart with the key and tempo. Or loop a passage of a YouTube, TikTok or Facebook video or your own recording, count clean reps, speed up each pass and mark the phrases.":
    "弾けばコードがわかる：自分の演奏を録音するか曲を開くと、調とテンポ付きのコード譜ができます。YouTube、TikTok、Facebookの動画や自分の録音の一部をループし、きれいに弾けた回数を数え、1回ごとに速くし、フレーズに印を付けることもできます。",
  'Pick Online video or My recording at the top. My recording: press Record yourself and play, or open a song, solo or lesson from your device. When you stop recording the chords come by themselves; for a file press Find the chords. You get a chart, four bars a row, with the key and tempo; where it\'s unsure it says "C or Am?" and a tap picks the one you hear. Copy chart, or open it in Chord Play-Along. Drag across the waveform for a passage, add a marker at each phrase, and press Play to loop it slowed down; Speed up each pass gets a little faster every time. The − and + beside Loop move its start and end a little; on a computer, [ and ] set them where it is playing, the arrows skip 2 s, M adds a marker and 1 to 9 loop a phrase. Online video: paste a YouTube, TikTok or Facebook link and it loads above, or type a song and press Search YouTube. Set the passage with Mark start and Mark end and press Clean rep (or Space) each time you get it right. Each keeps its own settings.':
    "上で「Online video」か「My recording」を選びます。「My recording」：「Record yourself」を押して弾くか、端末から曲、ソロ、レッスンを開きます。録音を止めると自動でコードが出ます。ファイルの場合は「Find the chords」を押します。1行4小節で、キーとテンポ付きのコード表ができます。自信がない箇所には「C or Am?」と表示され、タップで聞こえたほうを選べます。「Copy chart」でコピーするか、Chord Play-Along で開きます。波形をドラッグして区間を選び、フレーズごとにマーカーを付け、「Play」を押すと遅くしてループします。「Speed up each pass」では1周ごとに少しずつ速くなります。「Loop」の横の − と + で始点と終点を少しずつ動かせます。パソコンでは [ と ] で再生位置に設定、矢印キーで2秒移動、M でマーカー追加、1〜9 でフレーズをループします。「Online video」：YouTube、TikTok、Facebook のリンクを貼ると上に読み込まれます。曲名を入力して「Search YouTube」を押すこともできます。「Mark start」と「Mark end」で区間を決め、うまく弾けるたびに「Clean rep」（またはスペースキー）を押します。設定はそれぞれ別に保存されます。",

  // templates/vocal-warm-ups.html
  "For singers: sirens, five-note scales and lip trills played in your own comfortable range, moving up a half step at a time to the top and back down.":
    "歌う人のために：サイレン、5音のスケール、リップロールを、自分の楽な音域で、半音ずつ上がって頂点まで行き、また下りてきます。",
  "Choose your voice, or press Find my range and sing an easy low note, then an easy high one. Pick an exercise and press Start: you hear the key and the pattern, then sing it back, or sing along with the piano. The key moves up a half step each time to the top of your range, then back down. The arrows beside the key take you lower or higher. Never push: if a key feels strained, go lower or stop.":
    "声の種類を選ぶか、「Find my range」を押して、楽に出る低い音、次に楽に出る高い音を歌います。練習を選んで「Start」を押すと、キーとパターンが流れます。そのあとに歌うか、ピアノと一緒に歌います。キーは毎回半音ずつ上がり、音域の一番上まで行くと下がっていきます。キーの横の矢印で低いキーや高いキーに移れます。無理は禁物です。きつく感じたら、キーを下げるか休みましょう。",
};

export default catalog;
