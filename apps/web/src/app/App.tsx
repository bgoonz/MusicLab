import { PagePlaceholder } from "./frame/PagePlaceholder";
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { PageBack } from "./frame/PageBack";
import { ChunkBoundary, PageErrorBoundary } from "./PageErrorBoundary";
import { NotFoundPage, PageLoading, useSlow } from "./load";
import { useFeaturePage, type UnfinishedFeature } from "./features";
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  matchPath,
  useParams,
  useLocation,
  useNavigationType,
} from "react-router";
import { ToolRoute } from "../tool/ToolRoute";
import { TemplateGate } from "../library/templates/TemplateGate";
import {
  practiceFile,
  toolGuideFile,
} from "../library/practice-pages/practice-routes";
import { LEGACY_LINKS, legacyLink } from "./legacy-links";
import { loadTemplate } from "../library/templates/templates";
import type { Tool } from "@practice-lab/protocol";
import { FEEDBACK_FORM } from "./feedback/feedback-form";
import { lazyRoute, type LazyRoute } from "./lazy-route";
import {
  isNewerBuildLive,
  lazyChunk,
  recoverFromStaleChunk,
} from "./chunk-recovery";
import { BuildNotice } from "../history/BuildHistory";
import { ClosedPageBuilds } from "../history/ClosedPageBuilds";
import { Sidebar } from "./frame/Sidebar";
import { TabBar } from "./frame/TabBar";
import { AiProvider } from "./ai/ai";
import { DatabaseRoute, ServicesProvider, type Platform } from "./services";
import { InLanguage } from "./settings/language";
import {
  LiveDockHost,
  LiveDockProvider,
  liveCallInProgress,
} from "./frame/live-dock";
import { SettingsProvider } from "./settings/settings";
import { ThemeProvider } from "./settings/theme";
import { usePageMeta } from "./page-meta";
import { classes } from "./interaction/classes";
import { PageHeader } from "../ui";
import styles from "./App.module.css";
import { UpdateBanner } from "./banners/UpdateBanner";
import { PaidLimitNotice } from "./credits/PaidLimitNotice";
import { FilesSync } from "../files/connect/FilesSync";
import { SavedToast } from "../files/saving/SavedToast";
import { UndoMessage } from "./interaction/undo-and-retry/UndoMessage";
import { AnnouncementBanner } from "./banners/AnnouncementBanner";
import { PromotionBanner } from "./banners/PromotionBanner";
import { GetAppBanner } from "./banners/GetAppBanner";
import { OfflineNote, OnlineOnlyGate } from "./banners/OfflineNote";
import { PageTip } from "./frame/PageTip";
import { PageShare } from "./frame/PageShare";
import { PageShimmer } from "./frame/PageShimmer";
import { useHelp } from "../help/store";
import { IS_NATIVE } from "../platform";
import { pageHeld } from "../services/tools/tool-busy";
import { t } from "../i18n";
import { Text } from "./text/RichText";
import { buildScene } from "../art/scenes";

const c = classes(styles);

/**
 * In the iOS and Android apps, pages that stay on the website (the Workshop, where tools are built and
 * edited, and Admin) open this instead, and their code is left out of the app's bundle altogether
 * (docs/plans/phone-apps/capacitor-app.md, "What the app ships").
 */
function WebOnlyPage() {
  usePageMeta(t("On the website | Practice Lab"), "", { index: false });
  return (
    <main className={c("page narrow")}>
      <PageHeader
        art={buildScene}
        title={t("On the website")}
        lede={
          <Text>
            {t(
              "Building and editing tools isn't part of the app. Your tools and the templates are all here to practise with. [Back to the library](/).",
            )}
          </Text>
        }
      />
    </main>
  );
}
const WEB_ONLY: LazyRoute = Object.assign(WebOnlyPage, {
  preload: () => Promise.resolve(),
});

// Every page loads its code when it's opened; when a visit lands on one, main.tsx loads it before the first
// render (preloadPage), and the pre-rendered page names its files (apps/web/prerender.ts, pageScripts).
const LibraryPage = lazyRoute(
  () => import("../library/LibraryPage"),
  (m) => m.LibraryPage,
);
const TemplatesPage = lazyRoute(
  () => import("../library/templates/TemplatesPage"),
  (m) => m.TemplatesPage,
);
const PracticePage = lazyRoute(
  () => import("../library/practice-pages/PracticePage"),
  (m) => m.PracticePage,
);
const WorkshopPage = IS_NATIVE
  ? WEB_ONLY
  : lazyRoute(
      () => import("../workshop/WorkshopPage"),
      (m) => m.WorkshopPage,
    );
const CalendarPage = lazyRoute(
  () => import("../calendar/CalendarPage"),
  (m) => m.CalendarPage,
);
const RoutinePage = lazyRoute(
  () => import("../practice/RoutinePage"),
  (m) => m.RoutinePage,
);
const PlayRoutinePage = lazyRoute(
  () => import("../practice/PlayRoutinePage"),
  (m) => m.PlayRoutinePage,
);
const SharedRoutinePage = lazyRoute(
  () => import("../practice/SharedRoutinePage"),
  (m) => m.SharedRoutinePage,
);
const LessonsPage = lazyRoute(
  () => import("../lessons/LessonsPage"),
  (m) => m.LessonsPage,
);
const YouTubeLibraryPage = lazyRoute(
  () => import("../library/your-tools/YouTubeLibraryPage"),
  (m) => m.YouTubeLibraryPage,
);
const YourToolsPage = lazyRoute(
  () => import("../library/your-tools/YourToolsPage"),
  (m) => m.YourToolsPage,
);
const NewLessonPage = lazyRoute(
  () => import("../lessons/NewLessonPage"),
  (m) => m.NewLessonPage,
);
const LessonPage = lazyRoute(
  () => import("../lessons/LessonPage"),
  (m) => m.LessonPage,
);
/** Live lessons (a video call with chat) are left out of the apps (Bryan, 10 December 2026). */
function LiveOnWebsitePage() {
  usePageMeta(t("On the website | Practice Lab"), "", { index: false });
  return (
    <main className={c("page narrow")}>
      <PageHeader
        art={buildScene}
        title={t("On the website")}
        lede={
          <Text>
            {t(
              "Live lessons are on the website, practicelabmusic.com. [Back to the library](/).",
            )}
          </Text>
        }
      />
    </main>
  );
}
const LIVE_ON_WEBSITE: LazyRoute = Object.assign(LiveOnWebsitePage, {
  preload: () => Promise.resolve(),
});
const LivePage = IS_NATIVE
  ? LIVE_ON_WEBSITE
  : lazyRoute(
      () => import("../live/LivePage"),
      (m) => m.LivePage,
    );
const LiveRoomPage = IS_NATIVE
  ? LIVE_ON_WEBSITE
  : lazyRoute(
      () => import("../live/LiveRoomPage"),
      (m) => m.LiveRoomPage,
    );
const ToolPage = lazyRoute(
  () => import("../tool/ToolPage"),
  (m) => m.ToolPage,
);
const ConnectPage = lazyRoute(
  () => import("../files/connect/ConnectPage"),
  (m) => m.ConnectPage,
);
const MyFilesPage = lazyRoute(
  () => import("../files/MyFilesPage"),
  (m) => m.MyFilesPage,
);
const FeedbackPage = lazyRoute(
  () => import("./feedback/FeedbackPage"),
  (m) => m.FeedbackPage,
);
const AboutPage = lazyRoute(
  () => import("./public/AboutPage"),
  (m) => m.AboutPage,
);
const AccuracyPage = lazyRoute(
  () => import("../accuracy/AccuracyPage"),
  (m) => m.AccuracyPage,
);
const PricingPage = IS_NATIVE
  ? WEB_ONLY
  : lazyRoute(
      () => import("./credits/PricingPage"),
      (m) => m.PricingPage,
    );
const GuidesPage = lazyRoute(
  () => import("../guides/GuidesPage"),
  (m) => m.GuidesPage,
);
const GuidePage = lazyRoute(
  () => import("../guides/GuidesPage"),
  (m) => m.GuidePage,
);
const ToolGuidePage = lazyRoute(
  () => import("../guides/tools/ToolGuidePage"),
  (m) => m.ToolGuidePage,
);
/** A tool's own guide runs the tool, so it has a page of its own; every other guide is words. */
function AnyGuide() {
  const { slug = "" } = useParams();
  return toolGuideFile(slug) ? <ToolGuidePage key={slug} /> : <GuidePage />;
}
const TermsPage = lazyRoute(
  () => import("../legal/LegalPages"),
  (m) => m.TermsPage,
);
const PrivacyPage = lazyRoute(
  () => import("../legal/LegalPages"),
  (m) => m.PrivacyPage,
);
const CommunityPage = lazyRoute(
  () => import("../community/CommunityPage"),
  (m) => m.CommunityPage,
);
const CommunityToolPage = lazyRoute(
  () => import("../community/CommunityToolPage"),
  (m) => m.CommunityToolPage,
);
const DiscoverPage = lazyRoute(
  () => import("../profiles/ProfilePages"),
  (m) => m.DiscoverPage,
);
const ProfilePage = lazyRoute(
  () => import("../profiles/ProfilePages"),
  (m) => m.ProfilePage,
);
const EditProfilePage = lazyRoute(
  () => import("../profiles/ProfilePages"),
  (m) => m.EditProfilePage,
);
const PostEditorPage = lazyRoute(
  () => import("../profiles/PostPages"),
  (m) => m.PostEditorPage,
);
const PostPage = lazyRoute(
  () => import("../profiles/PostPages"),
  (m) => m.PostPage,
);
const SettingsPage = lazyRoute(
  () => import("./settings/SettingsPage"),
  (m) => m.SettingsPage,
);
const AdminPage = IS_NATIVE
  ? WEB_ONLY
  : lazyRoute(
      () => import("../admin/AdminPage"),
      (m) => m.AdminPage,
    );

/** Which lazy page each address opens, for preloading the landing page's code (same paths as <Routes>). */
const LAZY_PAGES: [string, LazyRoute][] = [
  ["/", LibraryPage],
  ["/templates", TemplatesPage],
  ["/practice/:slug", PracticePage],
  ["/new", WorkshopPage],
  ["/calendar", CalendarPage],
  ["/routines/:routineId", RoutinePage],
  ["/routines/:routineId/play", PlayRoutinePage],
  ["/shared/:shareId", SharedRoutinePage],
  ["/lessons", LessonsPage],
  ["/videos", YouTubeLibraryPage],
  ["/tools", YourToolsPage],
  ["/lessons/new", NewLessonPage],
  ["/lessons/:lessonId", LessonPage],
  ["/live", LivePage],
  ["/live/:roomId", LiveRoomPage],
  ["/files", MyFilesPage],
  ["/files/connect", ConnectPage],
  ["/t/:id", ToolPage],
  ["/t/:id/edit", WorkshopPage],
  ["/feedback", FeedbackPage],
  ["/about", AboutPage],
  ["/accuracy", AccuracyPage],
  ["/pricing", PricingPage],
  ["/guides", GuidesPage],
  ["/guides/:slug", GuidePage],
  ["/terms", TermsPage],
  ["/privacy", PrivacyPage],
  ["/community", CommunityPage],
  ["/community/:publishedId", CommunityToolPage],
  ["/discover", DiscoverPage],
  ["/u/:username", ProfilePage],
  ["/profile", EditProfilePage],
  ["/posts/new", PostEditorPage],
  ["/posts/:postId", PostPage],
  ["/posts/:postId/edit", PostEditorPage],
  ["/settings", SettingsPage],
  ["/admin", AdminPage],
  ["/admin/:group", AdminPage],
  ["/admin/:group/:uid", AdminPage],
  ["/templates/:file", ToolPage],
  ["/templates/:file/edit", WorkshopPage],
];

/** The tool a tool's guide is about, if the page is one. */
const guideFileOf = (pathname: string) =>
  toolGuideFile(matchPath("/guides/:slug", pathname)?.params.slug ?? "");

/** The template a page runs, if it runs one, so its HTML can load with the page. */
function templateOf(pathname: string): string | null {
  const practice = matchPath("/practice/:slug", pathname);
  if (practice) return practiceFile(practice.params.slug ?? "") ?? null;
  const guide = guideFileOf(pathname);
  if (guide) return guide;
  const template =
    matchPath("/templates/:file", pathname) ??
    matchPath("/templates/:file/edit", pathname);
  if (template) return template.params.file ?? null;
  return pathname === "/about" ? "interval-ear" : null;
}

/**
 * Load what the page at `pathname` needs before it can draw itself: its code, if it loads on demand,
 * and the template it runs, if any. main.tsx waits for this before the first render.
 */
/** What the landing tool's page loads for its permissions, so the page doesn't find it out a round trip later. */
async function preloadToolParts(tool: Tool | null) {
  if (!tool) return;
  const { preloadFrame } = await import("../sandbox/ToolFrame");
  await Promise.all([
    tool.manifest.excerpt
      ? import("../excerpts/passage-slot").then((m) => m.preloadPassagePicker())
      : null,
    preloadFrame(tool),
  ]);
}

export function preloadPage(pathname: string): Promise<void> {
  // "/lessons/new" before "/lessons/:lessonId": the first exact match wins.
  const found = LAZY_PAGES.find(([pattern]) => matchPath(pattern, pathname));
  const file = templateOf(pathname);
  const guide = guideFileOf(pathname);
  return Promise.all([
    guide
      ? import("../guides/tools/ToolGuidePage").then(({ loadToolGuide }) =>
          Promise.all([ToolGuidePage.preload(), loadToolGuide(guide)]),
        )
      : found?.[1].preload(),
    file ? loadTemplate(file).then(preloadToolParts) : null,
  ]).then(() => {});
}

// Local development only; left out of the live site's build.
const DevModelsPage = import.meta.env.DEV
  ? lazy(() => import("../admin/models/DevModelsPage"))
  : null;
const DevGridsPage = import.meta.env.DEV
  ? lazy(() => import("../admin/DevGridsPage"))
  : null;
const DevAdminPage = import.meta.env.DEV
  ? lazy(() => import("../admin/DevAdminPage"))
  : null;

// The app's Sign in with Apple or Google choice (sign-in-method.ts); the website signs in with Google.
const SignInChooser = IS_NATIVE
  ? lazy(() =>
      import("./account/SignInChooser").then((m) => ({
        default: m.SignInChooser,
      })),
    )
  : null;

// The app's version check (NativeVersionGate.tsx): "Update Practice Lab" over everything, or a quiet note.
// A module that fails to load shows nothing, like a failed check.
const versionGate = () =>
  import("./banners/NativeVersionGate").catch(
    (): typeof import("./banners/NativeVersionGate") => ({
      NativeVersionGate: () => null,
      AppUpdateNote: () => null,
    }),
  );
const NativeVersionGate = IS_NATIVE
  ? lazy(() => versionGate().then((m) => ({ default: m.NativeVersionGate })))
  : null;
const AppUpdateNote = IS_NATIVE
  ? lazy(() => versionGate().then((m) => ({ default: m.AppUpdateNote })))
  : null;

function Footer() {
  const location = useLocation();
  return (
    <footer className={c("app-footer")} data-testid="app-footer">
      <span>Practice Lab</span>
      <Link to="/about">{t("About")}</Link>
      <Link to="/guides">{t("Guides")}</Link>
      <Link to="/templates">{t("Templates")}</Link>
      <Link to="/accuracy">{t("How accurate is this?")}</Link>
      {!IS_NATIVE && <Link to="/pricing">{t("Pricing")}</Link>}
      <Link to="/terms">{t("Terms of use")}</Link>
      <Link to="/privacy">{t("Privacy policy")}</Link>
      {FEEDBACK_FORM && (
        <Link to="/feedback" state={{ from: location.pathname }}>
          {t("Send feedback")}
        </Link>
      )}
    </footer>
  );
}

/**
 * A link or button that opens another page starts it at the top, as a normal website would; without
 * this, a page opened from far down a long one (routine Play from the Calendar, on a phone) kept the
 * old scroll position. Back and forward ("POP") are left to the browser, which restores the position,
 * and so are links to a part of a page (a hash) and changes to the same page's query.
 */
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  useEffect(() => {
    if (navigationType !== "POP" && !hash) window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new page counts, not a new hash or query on the same one
  }, [pathname]);
  return null;
}

/**
 * Once UpdateBanner knows a newer deploy is live, the next page change loads the new version with a
 * full page load (same address, same router state) instead of asking the old app for page code the
 * deploy removed. Runs before paint, so the old app never draws the new page.
 */
function ReloadOnNavigate() {
  const { pathname } = useLocation();
  const first = useRef(pathname);
  useLayoutEffect(() => {
    // Not during a live lesson: the reload would hang up the call that follows you around the site.
    if (
      pathname !== first.current &&
      isNewerBuildLive() &&
      !liveCallInProgress() &&
      // Nor while a song is being finished behind the page (sandbox/media/song-work): it would be lost.
      !pageHeld()
    )
      recoverFromStaleChunk();
  }, [pathname]);
  return null;
}

const HelpPanel = lazyChunk(
  () => import("../help/HelpPanel"),
  (m) => m.HelpPanel,
);

/** Page help's panel, loaded the first time it's opened. */
function Help() {
  const { open } = useHelp();
  const [wanted, setWanted] = useState(open);
  useEffect(() => {
    if (open) setWanted(true);
  }, [open]);
  return wanted ? (
    <ChunkBoundary>
      <Suspense fallback={null}>
        <HelpPanel />
      </Suspense>
    </ChunkBoundary>
  ) : null;
}

/**
 * A page of an unfinished feature: "Not found" until its flag is switched on (app/features.ts), and the
 * loading sketch while that isn't known yet.
 */
function Unfinished({
  feature,
  children,
}: {
  feature: UnfinishedFeature;
  children: ReactNode;
}) {
  const state = useFeaturePage(feature);
  const slow = useSlow(state === "waiting");
  if (state === "on") return <>{children}</>;
  if (state === "off") return <NotFound />;
  return <PageLoading slow={slow} onRetry={() => location.reload()} />;
}

/** An old practice or template address goes on to where it lives now (K-2, legacy-links.ts). */
function LegacyLink() {
  const { pathname, search, hash } = useLocation();
  return <Navigate to={legacyLink(pathname, search, hash) ?? "/"} replace />;
}

/** Any address the app doesn't have: the one Not-found page (load.tsx), kept out of search. */
function NotFound() {
  usePageMeta(t("Not found | Practice Lab"), "", { index: false });
  return <NotFoundPage />;
}

/**
 * The first thing Tab reaches: jumps past the sidebar and page header to the tool (when the page has
 * one) or to the page's content. Hidden until it has keyboard focus.
 */
function SkipLink() {
  const [label, setLabel] = useState(() => t("Skip to content"));
  const target = () =>
    document.querySelector<HTMLElement>('iframe[data-testid="tool-iframe"]') ??
    document.querySelector<HTMLElement>("main");
  return (
    <a
      href="#"
      className={c("skip-link")}
      data-testid="skip-link"
      onFocus={() =>
        setLabel(
          document.querySelector('iframe[data-testid="tool-iframe"]')
            ? t("Skip to the tool")
            : t("Skip to content"),
        )
      }
      onClick={(event) => {
        event.preventDefault();
        const to = target();
        if (!to) return;
        if (to.tagName !== "IFRAME" && !to.hasAttribute("tabindex"))
          to.setAttribute("tabindex", "-1");
        to.scrollIntoView({ block: "start" });
        // Just after the press: Firefox won't move the focus into the tool's frame while a key is being handled.
        setTimeout(() => to.focus());
      }}
    >
      {label}
    </a>
  );
}

export function App({ platform }: { platform: Platform }) {
  // The app only: below the minimum version nothing else is drawn, so a page (and its sound) stops.
  const [appBlocked, setAppBlocked] = useState(false);
  return (
    <ServicesProvider platform={platform}>
      <SettingsProvider>
        <ThemeProvider>
          <AiProvider>
            <BrowserRouter>
              <LiveDockProvider>
                {/* A new language draws all of this again, except LiveDockHost, which holds the call. */}
                <InLanguage>
                  <ScrollToTop />
                  {!IS_NATIVE && <ReloadOnNavigate />}
                  {/* Not while the app needs an update: its dialog would sit above the update screen. */}
                  {SignInChooser && !appBlocked && (
                    <Suspense fallback={null}>
                      <SignInChooser />
                    </Suspense>
                  )}
                  {NativeVersionGate && (
                    <Suspense fallback={null}>
                      <NativeVersionGate
                        onBlockedChange={setAppBlocked}
                        covering={appBlocked}
                      />
                    </Suspense>
                  )}
                </InLanguage>
                {!appBlocked && (
                  <div className={`${c("app")} app`}>
                    <InLanguage>
                      <SkipLink />
                      <PageShimmer />
                      <Sidebar />
                    </InLanguage>
                    <div className={c("app-main")}>
                      <InLanguage>
                        {!IS_NATIVE && <UpdateBanner />}
                        {AppUpdateNote && (
                          <Suspense fallback={null}>
                            <AppUpdateNote />
                          </Suspense>
                        )}
                        <AnnouncementBanner />
                        {/* The phone apps have no AI builder, so they never offer credits (App Review 3.1.1; M-1). */}
                        {!IS_NATIVE && <PromotionBanner />}
                        {/* iPhone and iPad browsers other than Safari (which shows Apple's own banner). */}
                        {!IS_NATIVE && <GetAppBanner />}
                        <OfflineNote />
                        <BuildNotice />
                        <ClosedPageBuilds />
                        {/* Share and ? sit on the page, below any banner, so they never cover a banner's text. */}
                        <div className={c("page-area")}>
                          <PageBack />
                          <div className="page-actions">
                            <PageShare />
                            <PageTip />
                          </div>
                          <PageErrorBoundary>
                            <Suspense fallback={<PagePlaceholder />}>
                              <OnlineOnlyGate>
                                <Routes>
                                  <Route path="/" element={<LibraryPage />} />
                                  <Route
                                    path="/tools"
                                    element={<YourToolsPage />}
                                  />
                                  <Route
                                    path="/files/connect"
                                    element={<ConnectPage />}
                                  />
                                  <Route
                                    path="/files"
                                    element={<MyFilesPage />}
                                  />
                                  {/* The Workshop stands in the same gate at all three addresses: saving a template's copy moves to
                                      the copy's, and a page built anew there would lose what was typed meanwhile. */}
                                  <Route
                                    path="/new"
                                    element={
                                      <TemplateGate by="file">
                                        <WorkshopPage />
                                      </TemplateGate>
                                    }
                                  />
                                  <Route
                                    path="/history"
                                    element={<Navigate to="/" replace />}
                                  />
                                  <Route
                                    path="/calendar"
                                    element={<CalendarPage />}
                                  />
                                  {/* The Today page became part of the calendar. */}
                                  <Route
                                    path="/today"
                                    element={
                                      <Navigate to="/calendar" replace />
                                    }
                                  />
                                  <Route
                                    path="/routines/:routineId"
                                    element={<RoutinePage />}
                                  />
                                  <Route
                                    path="/routines/:routineId/play"
                                    element={<PlayRoutinePage />}
                                  />
                                  <Route
                                    path="/shared/:shareId"
                                    element={
                                      <DatabaseRoute>
                                        <SharedRoutinePage />
                                      </DatabaseRoute>
                                    }
                                  />
                                  <Route
                                    path="/lessons"
                                    element={<LessonsPage />}
                                  />
                                  <Route
                                    path="/videos"
                                    element={<YouTubeLibraryPage />}
                                  />
                                  <Route
                                    path="/lessons/new"
                                    element={<NewLessonPage />}
                                  />
                                  <Route
                                    path="/lessons/:lessonId"
                                    element={<LessonPage />}
                                  />
                                  <Route
                                    path="/live"
                                    element={
                                      <DatabaseRoute>
                                        <LivePage />
                                      </DatabaseRoute>
                                    }
                                  />
                                  <Route
                                    path="/live/:roomId"
                                    element={
                                      <DatabaseRoute>
                                        <LiveRoomPage />
                                      </DatabaseRoute>
                                    }
                                  />
                                  {/* "Your audio" is retired: My files replaces it. */}
                                  <Route
                                    path="/audio"
                                    element={<Navigate to="/files" replace />}
                                  />
                                  <Route
                                    path="/t/:id"
                                    element={
                                      <ToolRoute>
                                        <ToolPage />
                                      </ToolRoute>
                                    }
                                  />
                                  <Route
                                    path="/t/:id/edit"
                                    element={
                                      <TemplateGate by="file">
                                        <WorkshopPage />
                                      </TemplateGate>
                                    }
                                  />
                                  <Route
                                    path="/practice/:slug"
                                    element={
                                      <TemplateGate by="slug">
                                        <ToolRoute>
                                          <PracticePage />
                                        </ToolRoute>
                                      </TemplateGate>
                                    }
                                  />
                                  <Route
                                    path="/feedback"
                                    element={<FeedbackPage />}
                                  />
                                  <Route
                                    path="/about"
                                    element={<AboutPage />}
                                  />
                                  <Route
                                    path="/accuracy"
                                    element={<AccuracyPage />}
                                  />
                                  <Route
                                    path="/pricing"
                                    element={<PricingPage />}
                                  />
                                  <Route
                                    path="/start"
                                    element={<Navigate to="/guides" replace />}
                                  />
                                  <Route
                                    path="/guides"
                                    element={<GuidesPage />}
                                  />
                                  <Route
                                    path="/guides/:slug"
                                    element={<AnyGuide />}
                                  />
                                  <Route
                                    path="/terms"
                                    element={<TermsPage />}
                                  />
                                  <Route
                                    path="/privacy"
                                    element={<PrivacyPage />}
                                  />
                                  <Route
                                    path="/community"
                                    element={<CommunityPage />}
                                  />
                                  <Route
                                    path="/community/:publishedId"
                                    element={
                                      <ToolRoute>
                                        <CommunityToolPage />
                                      </ToolRoute>
                                    }
                                  />
                                  <Route
                                    path="/discover"
                                    element={
                                      <Unfinished feature="profiles">
                                        <DatabaseRoute>
                                          <DiscoverPage />
                                        </DatabaseRoute>
                                      </Unfinished>
                                    }
                                  />
                                  <Route
                                    path="/u/:username"
                                    element={
                                      <Unfinished feature="profiles">
                                        <DatabaseRoute>
                                          <ProfilePage />
                                        </DatabaseRoute>
                                      </Unfinished>
                                    }
                                  />
                                  <Route
                                    path="/profile"
                                    element={
                                      <Unfinished feature="profiles">
                                        <DatabaseRoute>
                                          <EditProfilePage />
                                        </DatabaseRoute>
                                      </Unfinished>
                                    }
                                  />
                                  <Route
                                    path="/posts/new"
                                    element={
                                      <Unfinished feature="profiles">
                                        <DatabaseRoute>
                                          <PostEditorPage />
                                        </DatabaseRoute>
                                      </Unfinished>
                                    }
                                  />
                                  <Route
                                    path="/posts/:postId"
                                    element={
                                      <Unfinished feature="profiles">
                                        <DatabaseRoute>
                                          <PostPage />
                                        </DatabaseRoute>
                                      </Unfinished>
                                    }
                                  />
                                  <Route
                                    path="/posts/:postId/edit"
                                    element={
                                      <Unfinished feature="profiles">
                                        <DatabaseRoute>
                                          <PostEditorPage />
                                        </DatabaseRoute>
                                      </Unfinished>
                                    }
                                  />
                                  <Route
                                    path="/settings"
                                    element={<SettingsPage />}
                                  />
                                  <Route
                                    path="/admin"
                                    element={<AdminPage />}
                                  />
                                  <Route
                                    path="/admin/:group"
                                    element={<AdminPage />}
                                  />
                                  <Route
                                    path="/admin/:group/:uid"
                                    element={<AdminPage />}
                                  />
                                  {DevModelsPage && (
                                    <Route
                                      path="/dev/models"
                                      element={
                                        <Suspense fallback={null}>
                                          <DatabaseRoute>
                                            <DevModelsPage />
                                          </DatabaseRoute>
                                        </Suspense>
                                      }
                                    />
                                  )}
                                  {DevGridsPage && (
                                    <Route
                                      path="/dev/grids"
                                      element={
                                        <Suspense fallback={null}>
                                          <DevGridsPage />
                                        </Suspense>
                                      }
                                    />
                                  )}
                                  {DevAdminPage && (
                                    <Route
                                      path="/dev/admin"
                                      element={
                                        <Suspense fallback={null}>
                                          <DevAdminPage />
                                        </Suspense>
                                      }
                                    />
                                  )}
                                  <Route
                                    path="/templates"
                                    element={<TemplatesPage />}
                                  />
                                  <Route
                                    path="/templates/:file"
                                    element={
                                      <TemplateGate by="file">
                                        <ToolRoute>
                                          <ToolPage />
                                        </ToolRoute>
                                      </TemplateGate>
                                    }
                                  />
                                  <Route
                                    path="/templates/:file/edit"
                                    element={
                                      <TemplateGate by="file">
                                        <WorkshopPage />
                                      </TemplateGate>
                                    }
                                  />
                                  {/* Old practice and template addresses (K-2): a fixed path outranks /practice/:slug. */}
                                  {[...LEGACY_LINKS.keys()].map((path) => (
                                    <Route
                                      key={path}
                                      path={path}
                                      element={<LegacyLink />}
                                    />
                                  ))}
                                  <Route path="*" element={<NotFound />} />
                                </Routes>
                              </OnlineOnlyGate>
                            </Suspense>
                          </PageErrorBoundary>
                        </div>
                        <PaidLimitNotice />
                        <SavedToast />
                        <FilesSync />
                        <UndoMessage />
                      </InLanguage>
                      <LiveDockHost />
                      <InLanguage>
                        <Help />
                        {!IS_NATIVE && <Footer />}
                      </InLanguage>
                    </div>
                    <InLanguage>{IS_NATIVE && <TabBar />}</InLanguage>
                  </div>
                )}
              </LiveDockProvider>
            </BrowserRouter>
          </AiProvider>
        </ThemeProvider>
      </SettingsProvider>
    </ServicesProvider>
  );
}
