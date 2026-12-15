import type { Catalog } from "../translate";

/**
 * Japanese: です・ます for sentences, short labels for buttons. Keys are the English text in the code (t, tn, msg); see docs/plans/i18n.md for the
 * glossary and style. Written by scripts/i18n.ts apply, grouped by the file that first uses each text.
 */
const catalog: Catalog = {
  // app/App.tsx
  "On the website | Practice Lab": "ウェブサイトで | Practice Lab",
  "On the website": "ウェブサイトで",
  "Building and editing tools isn't part of the app. Your tools and the templates are all here to practise with. [Back to the library](/).": "ツールの作成と編集はアプリではできません。あなたのツールとテンプレートは、すべてここで練習に使えます。[ライブラリに戻る](/)。",
  "Live lessons are on the website, practicelabmusic.com. [Back to the library](/).": "ライブレッスンはウェブサイト（practicelabmusic.com）で利用できます。[ライブラリに戻る](/)。",
  "About": "Practice Labについて",
  "Guides": "ガイド",
  "Terms of use": "利用規約",
  "Privacy policy": "プライバシーポリシー",
  "Send feedback": "フィードバックを送る",
  "Not found | Practice Lab": "ページが見つかりません | Practice Lab",
  "Not found": "ページが見つかりません",
  "That page doesn't exist. [Back to the library](/).": "このページは存在しません。[ライブラリに戻る](/)。",
  "Skip to content": "コンテンツへ移動",
  "Skip to the tool": "ツールへ移動",

  // app/PageBack.tsx
  "Back": "戻る",
  "Back to the previous page": "前のページに戻る",

  // app/Sidebar.tsx
  "Close menu": "メニューを閉じる",
  "Open menu": "メニューを開く",
  "Main": "メイン",
  "More": "その他",
  "More beta features": "その他のベータ機能",
  "Turn on Calendar, Lessons and more": "カレンダー、レッスンなどをオンにする",
  "Feedback": "フィードバック",
  "Switch between light, dark and your system's setting": "ライト、ダーク、システム設定を切り替える",
  "Theme: Auto": "テーマ：自動",
  "Theme: Dark": "テーマ：ダーク",
  "Theme: Light": "テーマ：ライト",
  "Settings": "設定",
  "Admin": "管理",

  // app/TabBar.tsx
  "Tabs": "タブ",

  // app/nav.ts
  "Library": "ライブラリ",
  "Community": "コミュニティ",
  "Templates": "テンプレート",
  "Calendar": "カレンダー",
  "Lessons": "レッスン",
  "YouTube library": "YouTubeライブラリ",
  "Live lessons": "ライブレッスン",
  "Your audio": "マイオーディオ",
  "Discover": "見つける",
};

export default catalog;
