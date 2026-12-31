// Where each crowded folder's files go (docs/plans/folder-grouping.md says why). Names are without endings: a test,
// styles and texts go with their file. "top" stays. `edits` are the paths a rule can't see: [file, old, new].
// "a|b" is whichever of the two is there. The change log's patterns take both places, as older commits keep theirs.
/** @type {Record<string, { groups: Record<string, string>, edits?: [string, string, string][] }>} */
export const LISTS = {
  "apps/web/src/services": {
    groups: {
      "top": "firebase firestore firestore-rest public-docs records batch-writes queued-write worker-request protected-requests after-startup data firestore-rules firestore-tools kept-database",
      "sign-in": "auth firebase-auth firebase-auth-handoff sign-in-handoff sign-in-method native-sign-in app-check",
      "account": "account-cache delete-account move keep-data user-settings welcome-email profiles",
      "ai": "generation browser-generation build-choices build-history run-recovery unsaved-build paused-build free-auto help planner admin-chat secrets post-stream free-then-key open-request",
      "credits": "billing paid-limit checkout-measurement purchase-measurement reward-feedback",
      "community": "community community-rules community-suggest rank moderation publish-check report-alert public-profiles announcement public-profiles-names",
      "tools": "tools tool-busy setups memory progress offline-progress recent drawings thumbnail youtube-library",
      "practice": "routines routine-progress shared-routines shared-links completion-codes drill-timer calendar calendar-ics practiced free-play review firestore-calendar",
      "lessons": "lessons live live-rooms recordings scores excerpts speech",
      "sound": "audio-session raw-mic phone-mic mic-access record-input output-device output-route phone-sound latency instrument-sounds haptics",
      "recordings": "takes tool-takes saved-recordings decode-audio makeup-gain peaks looper-report",
      "files": "download device-files",
      "analytics": "analytics failures funnel gap-click-measurement practice-days practice-milestone practice-milestone-off",
    },
    edits: [
      [
        "apps/mobile/ios-project.test.ts",
        "../web/src/services/audio-session.ts",
        "../web/src/services/sound/audio-session.ts",
      ],
      [
        "tests/funnel/build-checkout.spec.ts",
        "services\\/funnel\\.ts",
        "services\\/analytics\\/funnel\\.ts",
      ],
      [
        "tests/e2e/delivery-events.spec.ts|tests/e2e/ai/delivery-events.spec.ts",
        "services\\/funnel\\.ts",
        "services\\/analytics\\/funnel\\.ts",
      ],
      // Not in the main from before 30 December.
      [
        "tests/e2e/my-files-drive.spec.ts|tests/e2e/library/my-files-drive.spec.ts",
        "services\\/auth\\.ts",
        "services\\/sign-in\\/auth\\.ts",
        "may be missing",
      ],
      [
        "tests/e2e/lesson-echo.spec.ts|tests/e2e/practice/lesson-echo.spec.ts",
        "services\\/live\\.ts",
        "services\\/lessons\\/live\\.ts",
      ],
    ],
  },
  "apps/web/src/files": {
    groups: {
      "top": "MyFilesPage MyFilesRow FileList size-text store layout flags useFiles useMyFilesHere empty-folders",
      "storage": "location browser-storage directory-store native-store remembered ChooseFolder usePick fake-directory fake-library",
      "connect": "ConnectDrive ConnectPage DriveBar FilesSync cloud-name drive-return just-signed-in account-files",
      "saving": "save offer announce SavedToast",
      "opening": "open-in pick eligible read-entry show-in-tab",
    },
    edits: [],
  },
  "apps/web/src/app": {
    groups: {
      "top": "App services features flags load lazy-route load-state chunk-recovery nav page-meta legacy-links hosted-routes held-start slow-start PageErrorBoundary",
      "frame": "Sidebar TabBar PageBack PageTip tour PageShare PageShare-copy PagePlaceholder PageShimmer icons live-dock leave-warning",
      "banners": "AnnouncementBanner BannerText SiteBanner PromotionBanner GetAppBanner get-app UpdateBanner BuildingElsewhereNotice OfflineNote offline NativeVersionGate app-versions use-app-version",
      "account": "Account SignInButton SignInCard SignInChooser SignInNudge sign-in-error useWarmAppCheck account-deleted move-to-account MissingItem missing-item",
      "settings": "SettingsPage settings settings-sync InstrumentSounds instrument-sound-choices OutputTimings ToolMemory language theme",
      "credits": "Billing BuyCredits Credits credit-math PricingPage public-faq PaidLimitNotice checkout-measurement-deps credits-refund",
      "ai": "ai AiOptions AiProgress ai-payer ai-progress free-ai free-ai-wording KeySettings RequestError free-ai-sign-in build-pool ai-options-left ai-provider free-ai-blocked",
      "feedback": "feedback-form ContactForm FeedbackPage RewardFeedbackForm public-feedback",
      "public": "AboutPage StartPage NotesCredits",
      "interaction": "Modal Popover ConfirmDialog confirm-queue action one-press RetryNotice retry-notice UndoMessage undo classes cover CopyButton motion menu-keys",
      "text": "RichText rich-text markdown markdown-links",
    },
    edits: [
      [
        "apps/web/src/admin/system/change-log.ts|apps/web/src/admin/change-log.ts",
        "app\\/SettingsPage\\b",
        "app\\/(settings\\/)?SettingsPage\\b",
      ],
      [
        "apps/web/src/admin/system/change-log.ts|apps/web/src/admin/change-log.ts",
        "app\\/AboutPage\\b",
        "app\\/(public\\/)?AboutPage\\b",
      ],
      [
        "apps/web/src/admin/system/change-log.ts|apps/web/src/admin/change-log.ts",
        "app\\/FeedbackPage\\b",
        "app\\/(feedback\\/)?FeedbackPage\\b",
      ],
      [
        "apps/web/src/admin/system/change-log.ts|apps/web/src/admin/change-log.ts",
        "app\\/StartPage\\b",
        "app\\/(public\\/)?StartPage\\b",
      ],
      [
        "apps/mobile/ios-review-blockers.test.ts",
        "../web/src/app/sign-in-error.ts",
        "../web/src/app/account/sign-in-error.ts",
      ],
    ],
  },
  "apps/web/src/sandbox": {
    groups: {
      "top": "ToolFrame controller input input-broker head-start offline-sandbox local-origin save-file",
      "tool-view": "tool-starting load-again frame-height full-page tool-bar ToolTrouble Interrupted StatusPill page-keys wake-lock",
      "looper": "looper looper-bleed looper-clean-worker looper-dsp looper-fft looper-tip LooperPanel looper-undo",
      "media": "media-kit open-handed MediaPanel mediaGraph choose-now media-recorder tab-audio LinkCapture RecordingNow offers pass-gap MarkerList Markers markerStore VideoPanel video-layout stems local-stems stored-zip media-recorder-types media-closed",
      "chord-chart": "chord-analysis chord-features chord-spectrum chord-worker drum-hits",
      "transcription": "media-transcribe model-pieces note-lines note-lines-struck struck-score song-studio-taps transcribe transcribe-worker hosted-parts local-parts part-loudness",
      "recording": "takes TakesPanel record-kit RecordInputPicker input-check SavedRecordingsDialog",
      "sound-check": "SoundCheck sound-check sound-check-start probe LevelMeter MicBlocked midi-support TunerDialog tuner-offer",
    },
    edits: [
      [
        "tests/bench/bleed/versions.mjs",
        "\"../../../apps/web/src/sandbox/\"",
        "\"../../../apps/web/src/sandbox/looper/\"",
      ],
    ],
  },
  "packages/sdk/src": {
    groups: {
      "top": "index lab lean optional source source-scan stand-in standalone standalone-memory reference-coverage view activity",
      "optional": "optional-band optional-hint optional-numerals optional-song optional-song-map optional-tonal",
      "sound": "sound sound-catalog sound-sets sound-renew sound-recovery sound-dispose sound-retired soft-clip samples effects drone-loop render tone-stand-in audio-session interruptions",
      "timing": "clock position timing cancelable count-in remote lock-screen",
      "music": "band band-feel bass parts parts-renew patterns",
      "chords": "chord-names chord-shapes chord-symbol chord-tones charts voicings fretting harmony-rules",
      "theory": "theory theory-full numerals note-names spelling hints random randomizer tone-row tuning tuner-instruments",
      "score": "notation sheet sheet-sounds sheet-staves sheet-timing sheet-standalone-stub tab-padding excerpt library midi-file pdf",
      "recordings": "audio media markers video youtube open-link looper takes chord-beats chord-timeline wav",
      "saving": "save memory files zip spaced tally",
    },
    edits: [
      [
        "packages/sdk/package.json",
        "\"./src/wav.ts\"",
        "\"./src/recordings/wav.ts\"",
      ],
      [
        "packages/sdk/package.json",
        "\"./src/spaced.ts\"",
        "\"./src/saving/spaced.ts\"",
      ],
      [
        "packages/sdk/package.json",
        "\"./src/zip.ts\"",
        "\"./src/saving/zip.ts\"",
      ],
      [
        "packages/sdk/package.json",
        "\"./src/sheet.ts\"",
        "\"./src/score/sheet.ts\"",
      ],
      [
        "packages/sdk/package.json",
        "\"./src/sound-sets.ts\"",
        "\"./src/sound/sound-sets.ts\"",
      ],
    ],
  },
  "apps/web/src/admin": {
    groups: {
      "top": "AdminPage AdminNav AdminHome home AdminGrids admin-grids access fresh-sign-in audit-log since DevAdminPage DevGridsPage home-tiles",
      "people": "AdminAccount Users Admins Moderation FeedbackRewards Announcements",
      "money": "AdminMoney BuildUsage Usage Analytics AdvertisingPanel advertising",
      "system": "Health FlagsSection ServicesSection services SetupStatus SearchEngines Changelog change-log",
      "docs": "AdminDocs docs dev-docs AdminChat",
      "pictures": "TemplatesAdmin CommunityPictures PictureSwaps picture-swap",
      "models": "ModelLab DevModelsPage PromptComparison prompt-bench bench-config bench-store",
      "sound-review": "SoundReview sound-review sound-review-clips sound-review-store sound-checks",
    },
    edits: [
      [
        "apps/web/src/admin/sound-review-clips.ts",
        "`./sound-review/clips/${file}`",
        "`./clips/${file}`",
      ],
    ],
  },
  "apps/web/src/library": {
    groups: {
      "top": "LibraryPage HomeIntro BuildOnWebsite SearchField ToolCard card-art shelf YourToolsPage RecentlyDeleted YouTubeLibraryPage published-ids useLastPracticed",
      "templates": "template-details TemplatesPage TemplateAdminControls TemplateGate templates template-added template-match template-status template-update useTemplate useTemplateStatus PopularTools",
      "practice-pages": "PracticePage practice-art practice-routes RelatedPractice search-details seo site-meta",
      "export": "export-all import-tool move-again files standalone-document standalone-file zip",
    },
    edits: [
      [
        "apps/web/src/admin/system/change-log.ts|apps/web/src/admin/change-log.ts",
        "library\\/TemplatesPage\\b",
        "library\\/(templates\\/)?TemplatesPage\\b",
      ],
    ],
  },
  "packages/protocol/src": {
    groups: {
      "top": "index manifest tool-file messages json-size settings user-settings lint retry secrets zod-config protocol app-1.0 issues enter-key",
      "ai": "generate lesson planner help",
      "media": "audio media video youtube open-link markers stems transcribe takes looper excerpt",
      "storage": "memory export file-pick",
      "guide": "guide glossary tool-swipe",
    },
    edits: [],
  },
  "packages/generator/src": {
    groups: {
      "top": "index generate generator attempts ask-again edits brief errors error-kinds",
      "prompt": "prompt lean-prompt prompt-variants example-picker material build-choices",
      "checks": "extract structure html-scan sdk-check sdk-names",
      "models": "openrouter pick-model",
      "assistants": "help lesson planner",
    },
    edits: [],
  },
  "scripts": {
    groups: {
      "top": "heavy land deploy checks build-prod build-standalone status who plans tool i18n board claim claim-hook golden-path daily-five grant-credits add-paid-key check-doc-links shared-dir lockf windows resume-status workflow-metrics cloud coordination one-retry push-check push-check-run push-check-main push-check-what push-check-where group-folder group-folder.lists group-folder-redo old-safari",
      "release": "land-docs land-merge land-pending land-queue land-tools deploy-guard deploy-parts deploy-release rollback-row carry-live-assets carry-sandbox-assets warm-sandbox website-bundle worker-settings indexnow-changes offline-sandbox",
      "checks": "release-select spec-files e2e-hosted e2e-changed e2e-rerun e2e-run e2e-v8-guard e2e-workers verify-servers github-browser github-browser-known-faults github-browser-limits github-browser-times layout-shift-site csp-sweep measure-home-js measure-journeys measure-ready speed-budget speed-serve",
      "sounds": "render-alt-samples render-band-samples render-chord-fixtures render-drums render-new-samples render-orchestra-samples render-piano render-sounds render-vsco-samples sample-io shape-samples retune-samples sound-review build-bass-phrases build-chord-shapes build-comping build-grooves band-measure measure-sound-load song-chord-demo chart-glyphs chart-render score-library",
      "bench": "a25-compare acceptance-bench acceptance-report acceptance-review accuracy-data bench-arms bench-fixtures bench-judge bench-plan bench-savings bench-savings-run bench-score benchmark chord-accuracy",
      "pictures": "card-thumbs page-pictures social-images template-images picture-style-sheet",
    },
    edits: [
      [
        "vitest.config.ts",
        "\"scripts/*.test.ts\"",
        "\"scripts/**/*.test.ts\"",
      ],
      [
        "scripts/release-select.mjs",
        "/^scripts\\/(e2e-run|e2e-workers|e2e-v8-guard|e2e-rerun|e2e-hosted|verify-servers|build-[\\w-]+|checks|release-select|e2e-changed|spec-files|heavy|shared-dir)\\.(mjs|ts|sh)$/",
        "/^scripts\\/(checks\\/(e2e-run|e2e-workers|e2e-v8-guard|e2e-rerun|e2e-hosted|verify-servers|release-select|e2e-changed|spec-files)|build-[\\w-]+|checks|heavy|shared-dir)\\.(mjs|ts|sh)$/",
      ],
      [
        "scripts/release-select.test.ts",
        "\"scripts/e2e-run.mjs\"",
        "\"scripts/checks/e2e-run.mjs\"",
      ],
      [
        "scripts/release-select.test.ts",
        "\"scripts/e2e-workers.mjs\"",
        "\"scripts/checks/e2e-workers.mjs\"",
      ],
      [
        "scripts/release-select.test.ts",
        "\"scripts/e2e-v8-guard.mjs\"",
        "\"scripts/checks/e2e-v8-guard.mjs\"",
      ],
      [
        "scripts/release-select.test.ts",
        "\"scripts/e2e-rerun.mjs\"",
        "\"scripts/checks/e2e-rerun.mjs\"",
      ],
      [
        "scripts/release-select.test.ts",
        "\"scripts/release-select.mjs\"",
        "\"scripts/checks/release-select.mjs\"",
      ],
      [
        "scripts/github-browser.test.ts",
        "\"scripts/github-browser.mjs\"",
        "\"scripts/checks/github-browser.mjs\"",
      ],
      [
        "scripts/github-browser.test.ts",
        "\"scripts/github-browser-limits.json\"",
        "\"scripts/checks/github-browser-limits.json\"",
      ],
      [
        "scripts/github-browser.test.ts",
        "\"scripts/github-browser-known-faults.json\"",
        "\"scripts/checks/github-browser-known-faults.json\"",
      ],
      [
        "scripts/sound-review.test.ts",
        "\"../apps/web/src/admin/sound-review/manifest.json\"",
        "\"../../apps/web/src/admin/sound-review/manifest.json\"",
      ],
      [
        "scripts/sound-review.test.ts",
        "\"../templates/chromatic-tuner.html\"",
        "\"../../templates/chromatic-tuner.html\"",
      ],
      [
        "apps/mobile/ios-project.test.ts",
        "../../scripts/website-bundle.mjs",
        "../../scripts/release/website-bundle.mjs",
      ],
    ],
  },
  "tests/e2e": {
    groups: {
      "top": "helpers listen origins about golden-path mobile iphone phone-fit usability public layout-shift page-shimmer page-share languages offline offline-page offline-page-webkit stale-chunk recovery components shared-parts exposure guidance forgiveness ux-decisions e12-phone get-app legacy-links press-sound mute-webkit held-presses-webkit timing page-polish",
      "tools/looper": "looper looper-background looper-bleed looper-level looper-messages looper-overdub looper-round2 looper-seam looper-trim-end stop-silence",
      "tools/songs": "song-studio transcribe chord-chart media media-open sound-check takes open-song-webkit video-loop-practice video-panel-layout video-paste-load youtube-library open-link",
      "tools/scores": "score-library score-player score-player-cursor score-player-loop score-player-practice score-stave-isolate notation note-reader staff-reading staff-input-webkit sight-reading-listen sight-reading-live wait-mode-mic excerpts excerpts-mobile writing-and-analysis print-and-rows tab-riff-phone tab-riff-trainer tab-riff-write",
      "tools/rhythm": "standard-metronome standard-metronome-phone metronomes metronome-samples polyrhythm-clap polyrhythm-trainer rhythm-reading trade-fours groove-pads gap-click-ramp jam-clicks clock-start-webkit chord-change-minute chord-play-along",
      "tools/ear-and-theory": "interval-ear ear-review dictation sing-back chromatic-tuner template-quality-tuner shapes-and-ear theory-hints flashcards-webkit practice-randomizer computer-keys",
      "tool-page": "sandbox first-visit play-after-stop tool-failures b1-load-fail tool-navigation tool-export tools-export settings settings-layout settings-link setups full-screen shelf-phone input hands-free adaptive-practice listening-clock listening-latency mic-errors-phone mic-permissions-phone audio-session-phone instrument-sounds first-key-webkit accuracy save-burst",
      "library": "library templates template-polish template-update template-visibility competitor-templates retired-carried your-tools delete-restore my-files my-files-drive tool-picture",
      "ai": "generate models ai-auto-model ai-progress-phone ai-stream-cut build-cost plain-ai-settings unsaved-build closed-page-builds while-you-wait delivery-events resume credits-resume pricing help help-snapshot build-pool",
      "practice": "calendar today first-practice free-play practice-milestone lessons lesson-echo lesson-scores",
      "people": "community community-block sign-in-handoff feedback admin-docs admin-grids admin-panel",
    },
    edits: [],
  },
};
