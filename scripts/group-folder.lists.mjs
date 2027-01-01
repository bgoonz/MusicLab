// Where each crowded folder's files go (docs/plans/folder-grouping.md says why). Names are without endings: a test,
// styles and texts go with their file. "top" stays. `edits` are the paths a rule can't see: [file, old, new].
// "a|b" is whichever of the two is there. The change log's patterns take both places, as older commits keep theirs.
/** @type {Record<string, { groups: Record<string, string>, edits?: [string, string, string][] }>} */
export const LISTS = {
  "apps/web/src/services": {
    groups: {
      "firestore": "firestore firestore-rest firestore-tools public-docs batch-writes queued-write",
      "kept-edits": "keeping-edits kept-edits kept-edits-key list-over",
      "top": "firebase records worker-request protected-requests after-startup data firestore-rules kept-database device-id",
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
      "top": "MyFilesPage MyFilesRow FileList size-text store layout flags useFiles useMyFilesHere empty-folders folder-names",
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
      "top": "LibraryPage HomeIntro BuildOnWebsite SearchField search ToolCard card-art shelf published-ids",
      "your-tools": "YourToolsPage RecentlyDeleted YouTubeLibraryPage useLastPracticed",
      "templates": "template-details TemplatesPage TemplateAdminControls TemplateGate templates template-added template-match template-status template-update useTemplate useTemplateStatus PopularTools",
      "practice-pages": "PracticePage practice-art practice-routes RelatedPractice search-details seo site-meta",
      "export": "export-all import-tool move-again files standalone-document standalone-file zip",
    },
    edits: [
      [
        "apps/web/src/admin/change-log.ts|apps/web/src/admin/system/change-log.ts",
        "library\\/YouTubeLibraryPage\\b",
        "library\\/(your-tools\\/)?YouTubeLibraryPage\\b",
      ],
      [
        "apps/web/src/admin/change-log.ts|apps/web/src/admin/system/change-log.ts",
        "library\\/YourToolsPage\\b",
        "library\\/(your-tools\\/)?YourToolsPage\\b",
      ],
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
      "agents": "who board claim claim-hook resume-status coordination",
      "machine": "shared-dir lockf windows workflow-metrics",
      "cloud": "cloud",
      "top": "heavy land deploy checks build-prod build-standalone lean-zod status plans tool i18n golden-path daily-five grant-credits add-paid-key check-doc-links one-retry push-check push-check-run push-check-main push-check-what push-check-where group-folder group-folder.lists group-folder-redo old-safari",
      "release": "land-docs land-merge land-pending land-queue land-tools deploy-guard deploy-parts deploy-release rollback-row carry-live-assets carry-sandbox-assets warm-sandbox website-bundle worker-settings indexnow-changes offline-sandbox",
      "checks": "release-select spec-files e2e-hosted e2e-changed e2e-rerun e2e-run e2e-v8-guard e2e-workers verify-servers github-browser github-browser-known-faults github-browser-limits github-browser-times layout-shift-site csp-sweep measure-home-js measure-journeys measure-ready speed-budget speed-serve",
      "sounds": "render-alt-samples render-band-samples render-chord-fixtures render-drums render-new-samples render-orchestra-samples render-piano render-sounds render-vsco-samples sample-io shape-samples retune-samples sound-review build-bass-phrases build-chord-shapes build-comping build-grooves band-measure measure-sound-load song-chord-demo chart-glyphs chart-render score-library",
      "bench": "a25-compare acceptance-bench acceptance-report acceptance-review accuracy-data bench-arms bench-fixtures bench-judge bench-plan bench-savings bench-savings-run bench-score benchmark chord-accuracy",
      "pictures": "card-thumbs page-pictures social-images template-images picture-style-sheet",
    },
    edits: [
      [
        "scripts/heavy.sh",
        "metrics=\"$here/workflow-metrics.mjs\"",
        "metrics=\"$here/machine/workflow-metrics.mjs\"",
      ],
      [
        "scripts/heavy.sh",
        "\"$here/lockf.mjs\"",
        "\"$here/machine/lockf.mjs\"",
      ],
      // Two for one place: from before any grouping, and from the first grouping, on main since 31 December.
      [
        "vitest.config.ts",
        "\"scripts/*.test.ts\"",
        "\"scripts/**/*.test.ts\"",
      ],
      [
        "scripts/release-select.mjs|scripts/checks/release-select.mjs",
        "/^scripts\\/(e2e-run|e2e-workers|e2e-v8-guard|e2e-rerun|e2e-hosted|verify-servers|build-[\\w-]+|checks|release-select|e2e-changed|spec-files|heavy|shared-dir)\\.(mjs|ts|sh)$/",
        "/^scripts\\/(checks\\/(browser\\/(e2e-run|e2e-workers|e2e-v8-guard|e2e-rerun|e2e-hosted|verify-servers|e2e-changed)|release-select|spec-files)|build-[\\w-]+|checks|heavy|machine\\/shared-dir)\\.(mjs|ts|sh)$/",
        "may be missing",
      ],
      [
        "scripts/release-select.test.ts|scripts/checks/release-select.test.ts",
        "\"scripts/e2e-run.mjs\"",
        "\"scripts/checks/browser/e2e-run.mjs\"",
        "may be missing",
      ],
      [
        "scripts/release-select.test.ts|scripts/checks/release-select.test.ts",
        "\"scripts/e2e-workers.mjs\"",
        "\"scripts/checks/browser/e2e-workers.mjs\"",
        "may be missing",
      ],
      [
        "scripts/release-select.test.ts|scripts/checks/release-select.test.ts",
        "\"scripts/e2e-v8-guard.mjs\"",
        "\"scripts/checks/browser/e2e-v8-guard.mjs\"",
        "may be missing",
      ],
      [
        "scripts/release-select.test.ts|scripts/checks/release-select.test.ts",
        "\"scripts/e2e-rerun.mjs\"",
        "\"scripts/checks/browser/e2e-rerun.mjs\"",
        "may be missing",
      ],
      [
        "scripts/release-select.test.ts|scripts/checks/release-select.test.ts",
        "\"scripts/release-select.mjs\"",
        "\"scripts/checks/release-select.mjs\"",
      ],
      [
        "scripts/github-browser.test.ts|scripts/checks/github-browser.test.ts",
        "\"scripts/github-browser.mjs\"",
        "\"scripts/checks/github/github-browser.mjs\"",
        "may be missing",
      ],
      [
        "scripts/github-browser.test.ts|scripts/checks/github-browser.test.ts",
        "\"scripts/github-browser-limits.json\"",
        "\"scripts/checks/github/github-browser-limits.json\"",
        "may be missing",
      ],
      [
        "scripts/github-browser.test.ts|scripts/checks/github-browser.test.ts",
        "\"scripts/github-browser-known-faults.json\"",
        "\"scripts/checks/github/github-browser-known-faults.json\"",
        "may be missing",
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
      [
        "scripts/release-select.mjs|scripts/checks/release-select.mjs",
        "/^scripts\\/(checks\\/(e2e-run|e2e-workers|e2e-v8-guard|e2e-rerun|e2e-hosted|verify-servers|release-select|e2e-changed|spec-files)|build-[\\w-]+|checks|heavy|shared-dir)\\.(mjs|ts|sh)$/",
        "/^scripts\\/(checks\\/(browser\\/(e2e-run|e2e-workers|e2e-v8-guard|e2e-rerun|e2e-hosted|verify-servers|e2e-changed)|release-select|spec-files)|build-[\\w-]+|checks|heavy|machine\\/shared-dir)\\.(mjs|ts|sh)$/",
        "may be missing",
      ],
      [
        "scripts/release-select.test.ts|scripts/checks/release-select.test.ts",
        "\"scripts/checks/e2e-run.mjs\"",
        "\"scripts/checks/browser/e2e-run.mjs\"",
        "may be missing",
      ],
      [
        "scripts/release-select.test.ts|scripts/checks/release-select.test.ts",
        "\"scripts/checks/e2e-workers.mjs\"",
        "\"scripts/checks/browser/e2e-workers.mjs\"",
        "may be missing",
      ],
      [
        "scripts/release-select.test.ts|scripts/checks/release-select.test.ts",
        "\"scripts/checks/e2e-v8-guard.mjs\"",
        "\"scripts/checks/browser/e2e-v8-guard.mjs\"",
        "may be missing",
      ],
      [
        "scripts/release-select.test.ts|scripts/checks/release-select.test.ts",
        "\"scripts/checks/e2e-rerun.mjs\"",
        "\"scripts/checks/browser/e2e-rerun.mjs\"",
        "may be missing",
      ],
      [
        "scripts/github-browser.test.ts|scripts/checks/github-browser.test.ts",
        "\"scripts/checks/github-browser.mjs\"",
        "\"scripts/checks/github/github-browser.mjs\"",
        "may be missing",
      ],
      [
        "scripts/github-browser.test.ts|scripts/checks/github-browser.test.ts",
        "\"scripts/checks/github-browser-limits.json\"",
        "\"scripts/checks/github/github-browser-limits.json\"",
        "may be missing",
      ],
      [
        "scripts/github-browser.test.ts|scripts/checks/github-browser.test.ts",
        "\"scripts/checks/github-browser-known-faults.json\"",
        "\"scripts/checks/github/github-browser-known-faults.json\"",
        "may be missing",
      ],
      [
        "scripts/checks/e2e-hosted.test.ts",
        "\"scripts/checks/e2e-hosted.mjs\"",
        "\"scripts/checks/browser/e2e-hosted.mjs\"",
        "may be missing",
      ],
    ],
  },
  "tests/e2e": {
    groups: {
      "phone": "iphone mobile phone-fit e12-phone get-app",
      "offline": "offline offline-page offline-page-webkit stale-chunk recovery",
      "layout": "layout-shift page-shimmer page-polish components shared-parts",
      "presses-and-sound": "press-sound mute-webkit held-presses-webkit timing",
      "public-pages": "about public page-share legacy-links exposure languages",
      "top": "helpers listen origins golden-path usability guidance forgiveness ux-decisions",
      "tools/looper": "looper looper-background looper-bleed looper-level looper-messages looper-overdub looper-round2 looper-seam looper-trim-end stop-silence",
      "tools/songs": "song-studio transcribe chord-chart media media-open sound-check takes open-song-webkit video-loop-practice video-panel-layout video-paste-load youtube-library open-link",
      "tools/scores": "score-library score-player score-player-cursor score-player-loop score-player-practice score-stave-isolate notation note-reader staff-reading staff-input-webkit sight-reading-listen sight-reading-live wait-mode-mic excerpts excerpts-mobile writing-and-analysis print-and-rows tab-riff-phone tab-riff-trainer tab-riff-write",
      "tools/rhythm": "standard-metronome standard-metronome-phone metronomes metronome-samples polyrhythm-clap polyrhythm-trainer rhythm-reading trade-fours groove-pads gap-click-ramp jam-clicks clock-start-webkit chord-change-minute chord-play-along",
      "tools/ear-and-theory": "interval-ear ear-review dictation sing-back chromatic-tuner template-quality-tuner shapes-and-ear theory-hints flashcards-webkit practice-randomizer computer-keys",
      "tool-page": "sandbox first-visit play-after-stop tool-failures b1-load-fail tool-navigation tool-export tools-export settings settings-layout settings-link setups full-screen shelf-phone input hands-free adaptive-practice listening-clock listening-latency mic-errors-phone mic-permissions-phone audio-session-phone instrument-sounds first-key-webkit accuracy save-burst",
      "library": "library templates template-polish template-update template-visibility competitor-templates retired-carried your-tools delete-restore my-files my-files-drive tool-picture",
      "ai": "generate models ai-auto-model ai-progress-phone ai-stream-cut build-cost plain-ai-settings unsaved-build while-you-wait delivery-events resume credits-resume pricing help help-snapshot build-pool",
      "practice": "calendar today first-practice free-play practice-milestone lessons lesson-echo lesson-scores",
      "people": "community community-block sign-in-handoff feedback admin-docs admin-grids admin-panel",
    },
    edits: [],
  },
  "apps/web/src/services/ai": {
    groups: {
      "top": "help planner admin-chat secrets free-then-key free-auto open-request post-stream after-cancel",
      "builds": "generation browser-generation build-choices build-history build-pool paused-build unsaved-build run-recovery",
    },
    edits: [],
  },
  "apps/web/src/services/practice": {
    groups: {
      "top": "practiced free-play review drill-timer",
      "routines": "routines routine-progress routine-edits routine-edits-key shared-routines shared-links completion-codes",
      "calendar": "calendar calendar-ics firestore-calendar",
    },
    edits: [],
  },
  "apps/web/src/files/sync": {
    groups: {
      "top": "cloud-store open-cloud-store drive-files folder-owner sha256 sync sync-engine sync-harness sync-index sync-locks",
      "clouds": "cloud-service google-drive dropbox drive-account own-names send-with-progress upload-sender",
      "fakes": "fake-drive fake-dropbox fake-service",
      "moving": "change-over cloud-move move-harness move-records mover",
    },
    edits: [],
  },
  "apps/web/src/app/interaction": {
    groups: {
      "top": "action one-press classes CopyButton motion menu-keys keep-place",
      "dialogs": "Modal Popover ConfirmDialog confirm-queue cover",
      "undo-and-retry": "UndoMessage undo RetryNotice retry-notice",
    },
    edits: [],
  },
  "apps/web/src/sandbox/media": {
    groups: {
      "top": "MediaPanel mediaGraph media-kit media-closed offers open-handed choose-now pass-gap",
      "recording": "media-recorder media-recorder-types keep-recording tab-audio LinkCapture RecordingNow",
      "markers": "MarkerList Markers markerStore",
      "video": "VideoPanel video-layout",
      "stems": "stems local-stems stored-songs stored-zip",
    },
    edits: [],
  },
  "apps/web/src/sandbox/tool-view": {
    groups: {
      "top": "full-page frame-height page-keys tool-bar StatusPill wake-lock video-closed",
      "starting": "tool-starting late-settings load-again reset-tool Interrupted ToolTrouble",
    },
    edits: [],
  },
  "apps/web/src/live": {
    groups: {
      "top": "Live LivePage LiveRoomPage this-tab side-names useNow",
      "call": "useCall call-parts call-peer call-stats peer-media useIceServers useStaleSync RelayNote StatusLine Stage FloatingCall CallSettings CopyLink useFullScreen",
      "mic-and-camera": "PreCallCheck MicLevel open-media camera-page test-sound audio",
      "echo": "EchoNotice echo-listen echo-match echo-worker useEchoWatch",
      "metronome": "BeatLight click-track useSharedMetronome",
      "recording": "RecordingPanel recording remove-recording useRecorder useTranscriber auto-save",
    },
    edits: [
      [
        "tests/e2e/lesson-echo.spec.ts|tests/e2e/practice/lesson-echo.spec.ts",
        "live\\/useEchoWatch\\.ts",
        "live\\/echo\\/useEchoWatch\\.ts",
        "may be missing",
      ],
    ],
  },
  "apps/web/src/tool": {
    groups: {
      "top": "ToolPage ToolPageLayout ToolRoute ToolMenu ToolAbout ToolIntro PermissionBadges commands tool-events useDeleteTool useThumbnailCapture",
      "settings": "SaveSetup save-setup MissingSetup SettingsLink settings-link",
      "templates": "TemplateUpdateBar add-template open-template",
      "practice": "KeepScore keep-score use-free-play useCountOpened",
    },
    edits: [],
  },
  "apps/web/src/workshop": {
    groups: {
      "top": "WorkshopPage WhileYouWait useLessonLink useToolRun useToolVersions",
      "request": "AiBar PromptPictures prompt-images typed-request",
      "models": "ModelPicker ModelPicker-keys model-choices model-guide",
      "build": "useGeneration delivery one-at-a-time run-cost run-watch collect-builds tool-collected watch-builds",
    },
    edits: [],
  },
  "packages/sdk/src/ui": {
    groups: {
      "top": "announce panel range-fill styles tap-tempo timing-dialog",
      "keys": "keys keys-overlay computer-keys typing",
      "elements/notation": "score-layout score-notes staff-input-model tab-model",
      "elements/playing": "highway-layout lanes-layout trace-layout",
    },
    edits: [],
  },
  "packages/sdk/src/ui/elements": {
    groups: {
      "top": "shared attributes",
      "notation": "score sheet staff staff-input tab",
      "instruments": "keyboard fretboard pads tuner",
      "playing": "accuracy beats beats-accuracy lanes note-highway pitch-trace",
      "controls": "play-button slider tempo timing shelf shelf-delete",
    },
    edits: [
      [
        "packages/sdk/src/reference-examples.test.ts",
        "const elements = new URL(\"./ui/elements/\", import.meta.url);",
        "const file = (name: string) => {\n    const folder = /^(slider|tempo)$/.test(name) ? \"controls\" : name === \"beats\" ? \"playing\" : \"instruments\";\n    return new URL(`./ui/elements/${folder}/${name}.ts`, import.meta.url);\n  };",
      ],
      [
        "packages/sdk/src/reference-examples.test.ts",
        "new URL(`${name}.ts`, elements)",
        "file(name)",
      ],
      [
        "packages/sdk/src/reference-examples.test.ts",
        "new URL(\"tempo.ts\", elements)",
        "file(\"tempo\")",
      ],
    ],
  },
  "packages/sdk/src/song": {
    groups: {
      "top": "index types song score form key instruments musicxml",
      "chart": "chart chart-draw chart-fixtures chart-font chart-glyphs chart-glyphs-LICENSE chart-music load-chart",
      "rhythm": "rhythm ring taps reduce lines notation-pieces performance band-performance",
    },
    edits: [],
  },
  "packages/sdk/src/music": {
    groups: {
      "top": "index music arrange band band-feel band-loop feel meters players parts parts-renew patterns phrase",
      "bass": "bass bass-lines walking-phrases",
      "drums": "drummer recorded",
      "comping": "voicing recorded-comp",
    },
    edits: [],
  },
  "scripts/checks": {
    groups: {
      "top": "release-select spec-files csp-sweep",
      "browser": "e2e-changed e2e-hosted e2e-rerun e2e-run e2e-v8-guard e2e-workers verify-servers",
      "github": "github-browser github-browser-known-faults github-browser-limits github-browser-times",
      "speed": "layout-shift-site measure-home-js measure-journeys measure-ready speed-budget speed-serve",
    },
    edits: [],
  },
  "scripts/release": {
    groups: {
      "top": "deploy-guard deploy-parts deploy-release rollback-row worker-settings website-bundle indexnow-changes",
      "landing": "land-docs land-merge land-pending land-queue land-tools",
      "assets": "carry-live-assets carry-sandbox-assets warm-sandbox offline-sandbox",
    },
    edits: [],
  },
  "scripts/sounds": {
    groups: {
      "samples": "render-sounds render-alt-samples render-band-samples render-drums render-new-samples render-orchestra-samples render-piano render-vsco-samples retune-samples sample-io shape-samples measure-sound-load",
      "band": "band-measure build-bass-phrases build-comping build-grooves",
      "scores": "build-chord-shapes chart-glyphs chart-render render-chord-fixtures song-chord-demo score-library",
      "top": "sound-review",
    },
    edits: [],
  },
  "tests/e2e/tool-page": {
    groups: {
      "top": "sandbox tool-failures b1-load-fail tool-navigation tool-export tools-export first-visit first-key-webkit full-screen shelf-phone accuracy adaptive-practice hands-free play-after-stop",
      "settings": "settings settings-layout settings-link setups save-burst",
      "mic-and-sound": "audio-session-phone input instrument-sounds listening-clock listening-latency mic-errors-phone mic-permissions-phone",
    },
    edits: [],
  },
  "docs/plans": {
    groups: {
      "top": "README follow-ups pickup-2026-12-28 pickup-2026-12-30",
      "product": "professional-tool professionalization-pass-3 practice-improvements routine-editor-and-lesson-context my-files-sync my-files move-between-clouds page-help-chat i18n image-style-test",
      "songs-and-scores": "song-studio-transcription song-chord-map-robust score-player aria-sheet-music",
      "ai-and-money": "monthly-build-pool ai-build-cost-and-speed build-reliability builds-outlive-the-page finish-from-free-budget live-thinking credit-reconciliation",
      "phone-apps": "professional-phone-app capacitor-app app-review-risks app-store-listing mobile-offline iphone-mic-audio-checklist app-to-web-sign-in",
      "code": "refactor-plan folder-grouping code-reuse-2026-12-15 performance-next dev-environment bug-hunt-2026-12-06 bug-hunt-2026-12-15 bug-hunt-2026-12-25 bug-hunt-2026-12-30",
      "reaching-musicians": "adoption-plan adoption-research competition-and-monetization",
    },
    edits: [
      [
        "docs/proposals/README.md",
        "(plan: `../plans/score-player.md`)",
        "(plan: `../plans/songs-and-scores/score-player.md`)",
      ],
      [
        "docs/proposals/README.md",
        "(see `../plans/capacitor-app.md`)",
        "(see `../plans/phone-apps/capacitor-app.md`)",
      ],
      [
        "apps/mobile/ios/App/App/PrivacyInfo.xcprivacy",
        "docs/plans/app-store-listing.md",
        "docs/plans/phone-apps/app-store-listing.md",
      ],
    ],
  },
  "docs/proposals": {
    groups: {
      "top": "README",
      "sdk": "sdk-listening-and-analysis sdk-media-and-recording sdk-notation-and-scores sdk-timing-and-sound sdk-tool-data-and-host-bridge",
      "tools": "templates-and-tool-ideas better-listening live-band-rhythm looper-bleed gear-midi-and-pedals open-music-theory note-models translating-the-tools browser-daw score-scanning-and-import score-transpose-edit-and-video",
      "practice-and-lessons": "practice-planning-and-progress teaching-and-lessons teaching-assignments-and-reminders lesson-recording-cleanup community-and-social",
      "ai-and-money": "ai-call-savings billing-and-plans pro-and-teacher-pricing workshop-and-ai-generation policies-minors-and-tax",
      "website-and-phone": "ux-and-accessibility speed-after-first-load modern-web-2027 android-launch iphone-and-ipad-next security-and-privacy",
      "operations": "admin-and-operations admin-panel operations-open-questions cloud-sessions branch-tests-on-github release-tests-on-github open-source-inspiration",
    },
    edits: [],
  },
  "docs/features": {
    groups: {
      "tools": "band-sound looper-flow play-it-as-written score-library setups song-studio tab-riff-trainer template-updates tool-memory tool-pictures listening-bench sound-review",
      "app": "my-files live-lessons ios-settings practice-time credits ai-material-rule feedback-pictures welcome-email",
      "operations": "admin-alerts health-check google-ads search-and-indexing edit-tools-with-claude-code",
    },
    edits: [
      [
        ".prettierignore",
        "docs/features/credits.md",
        "docs/features/app/credits.md",
      ],
      [
        ".prettierignore",
        "docs/features/search-and-indexing.md",
        "docs/features/operations/search-and-indexing.md",
      ],
      [
        ".prettierignore",
        "docs/features/live-lessons.md",
        "docs/features/app/live-lessons.md",
      ],
      [
        "apps/web/src/admin/money/advertising.ts",
        "docs/features/google-ads.md",
        "docs/features/operations/google-ads.md",
      ],
      [
        "apps/web/src/admin/system/services.ts",
        "docs/features/search-and-indexing.md`",
        "docs/features/operations/search-and-indexing.md`",
      ],
      [
        "apps/web/src/admin/system/services.ts",
        "docs/features/search-and-indexing.md#",
        "docs/features/operations/search-and-indexing.md#",
      ],
      // The developers' guide names one of these docs: its words' fingerprint, not a new day.
      [
        "apps/web/src/guides/guide-dates.test.ts",
        "developers: \"16308263\"",
        "developers: \"edcea0e1\"",
        "may be missing",
      ],
    ],
  },
  "docs/archive/plans": {
    groups: {
      "tools-and-templates": "intuitive-app home-page-simplification friction-review friction-review-leftovers ux-decisions-2026-12-07 ui-polish template-reduction template-reduction-tasks-1-12 template-reduction-2 template-reduction-3 template-dedupe template-polish template-quality template-first-use template-competitor-research musictheory-net-gaps looper-seamless latency-and-accuracy band-players music-intelligence-plan music-intelligence-plan-original sound-fixes-round-1",
      "songs-and-scores": "song-studio song-studio-2 song-studio-3 song-studio-architecture score-player tab-riff-trainer sight-reading-listen score-library alphatab-spike tab-import-release sdk-wave-1-release",
      "website": "performance-next mobile-performance mobile-performance-follow-up layout-shift-e1 ai-search-discoverability community-a1 page-help-chat ag-grid-tables",
      "phone-apps": "iphone-review iphone-interruptions-check iphone-lock-screen-check iphone-shortcuts-check iphone-small-finish-check iphone-text-size-check ipad-check capacitor-phases mobile-app mobile-app-research app-store-age-labels app-store-legal-draft",
      "ai-builds": "build-reliability builder-prompt-capabilities reduce-ai-token-spend",
      "reaching-musicians": "exposure-plan tester-outreach growth-and-search first-practice-and-retention reddit-post",
      "code": "bug-hunt-2026-12-06 bug-hunt-2026-12-10 bug-hunt-decisions-2026-12-10 bug-hunt-2026-12-15 codebase-survey reusability-audit reuse-next easy-wins large-modules faster-checks workflow test-trim agent-coordination",
    },
    edits: [],
  },
  "docs/archive/resume/done": {
    groups: {
      "tools-and-templates": "adaptive-practice six-moves template-first-use template-first-use-final template-sdk-easy-wins u0-standard u1-quick-fixes u2-one-tool-page u3-stage-a u3-stage-b u4-home u5-forgiveness u6-plain-ai u7-keep-it-that-way u8-one-press b1-load-fail keystroke-numbers narrow-320 my-files",
      "songs-and-sound": "song-lab-audit song-studio-2 song-studio-3 e27-stems stems-paywall score-player-fixes rhythm-input output-time press-sound-now",
      "code": "archive-rehydrate bug-hunt-e25 build-usefulness bundle-measure code-architecture dependencies faster-checks i1-security investigation-plans pnpm-switch resume-ledger security-alerts spend test-reliability workflow",
      "releases": "release-2026-12-16 ios-39 ios-settings",
    },
    edits: [],
  },
  "docs/log": {
    groups: {
      "top": "README archive-to-2026-12-16",
      "releases": "2026-12-16-codex-sdk-and-sign-in-release 2026-12-16-combined-release 2026-12-16-i18n-release 2026-12-16-ios-build-38 2026-12-17-android-discovery 2026-12-17-android-preview 2026-12-17-ios-build-39 2026-12-17-ios-build-40 2026-12-18-ios-1-0-2-submitted 2026-12-18-orchestrator-release 2026-12-19-ios-build-41 2026-12-21-ios-build-42 2026-12-28-ios-build-43 2026-12-29-ios-build-44 2026-12-30-ios-build-45",
      "songs-and-sound": "2026-12-16-looper-iphone-overdub-trim 2026-12-16-output-time 2026-12-16-trade-fours-difficulty 2026-12-17-e27-stems 2026-12-17-song-studio 2026-12-17-song-studio-2 2026-12-17-stems-paywall 2026-12-18-audio-skills 2026-12-18-looper-countin-phone-mic 2026-12-18-note-reader-staff-height 2026-12-18-song-lab-audit 2026-12-18-song-studio-3 2026-12-19-adaptive-practice 2026-12-19-rhythm-input 2026-12-19-score-player-notes 2026-12-21-looper-four-fixes 2026-12-28-looper-airpods 2026-12-28-looper-speaker-bleed",
      "tools": "2026-12-16-narrow-320 2026-12-16-template-quality 2026-12-16-template-sdk-easy-wins 2026-12-17-b1-load-fail 2026-12-17-interaction-standard 2026-12-17-u1-quick-fixes 2026-12-17-u2-one-tool-page 2026-12-17-u3-stage-a 2026-12-17-u3-stage-b 2026-12-18-six-moves-on-start 2026-12-18-tool-navigation 2026-12-18-u8-one-press 2026-12-19-named-setups 2026-12-20-template-refactor-state",
      "website": "2026-12-16-bug-hunt-e25 2026-12-16-keystroke-numbers 2026-12-16-my-files 2026-12-17-i18n-group2 2026-12-17-i18n-pass2-template-descriptions 2026-12-17-ios-settings-page 2026-12-17-u4-home 2026-12-17-u5-forgiveness 2026-12-17-u6-plain-ai-settings 2026-12-17-u7-keep-it-that-way 2026-12-17-usability-investigation 2026-12-18-home-builder-first 2026-12-18-i18n-pass3 2026-12-19-home-builder-look 2026-12-19-recovery 2026-12-29-phone-nine-items",
      "ways-of-working": "2026-12-16-agent-coordination-research-filed 2026-12-16-archive-rehydrate 2026-12-16-code-architecture 2026-12-16-handoff-split 2026-12-16-multi-agent-token-strategy 2026-12-16-token-economics-rules 2026-12-16-waiting-on-bryan 2026-12-17-build-usefulness 2026-12-17-bundle-measurement 2026-12-17-dependencies 2026-12-17-faster-checks 2026-12-17-github-wiki 2026-12-17-i1-security 2026-12-17-investigation-plans 2026-12-17-pnpm-switch 2026-12-17-security-alerts 2026-12-17-workflow 2026-12-18-test-reliability 2026-12-19-simpler-rules 2026-12-19-spend",
    },
    edits: [],
  },
};
