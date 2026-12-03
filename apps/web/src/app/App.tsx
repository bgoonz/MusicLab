import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { useFeature, type UnfinishedFeature } from "./features";
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigationType } from "react-router";
import { LessonPage } from "../lessons/LessonPage";
import { LessonsPage } from "../lessons/LessonsPage";
import { NewLessonPage } from "../lessons/NewLessonPage";
import { LivePage } from "../live/LivePage";
import { LiveRoomPage } from "../live/LiveRoomPage";
import { AudioPracticePage } from "../audio/AudioPracticePage";
import { LibraryPage } from "../library/LibraryPage";
import { TemplatesPage } from "../library/TemplatesPage";
import { PracticePage } from "../library/PracticePage";
import { CommunityPage } from "../community/CommunityPage";
import { CommunityToolPage } from "../community/CommunityToolPage";
import { DiscoverPage, EditProfilePage, ProfilePage } from "../profiles/ProfilePages";
import { PostEditorPage, PostPage } from "../profiles/PostPages";
import { SettingsPage } from "./SettingsPage";
import { AdminPage } from "../admin/AdminPage";
import { PlayRoutinePage } from "../practice/PlayRoutinePage";
import { RoutinePage } from "../practice/RoutinePage";
import { SharedRoutinePage } from "../practice/SharedRoutinePage";
import { CalendarPage } from "../calendar/CalendarPage";
import { FEEDBACK_FORM, FeedbackPage } from "./FeedbackPage";
import { AboutPage } from "./AboutPage";
import { GuidePage, GuidesPage } from "../guides/GuidesPage";
import { PrivacyPage, TermsPage } from "../legal/LegalPages";
import { ToolPage } from "../tool/ToolPage";
import { WorkshopPage } from "../workshop/WorkshopPage";
import { BuildNotice } from "../history/BuildHistory";
import { Sidebar } from "./Sidebar";
import { AiProvider } from "./ai";
import { ServicesProvider, type Platform } from "./services";
import { SettingsProvider } from "./settings";
import { ThemeProvider } from "./theme";
import { usePageMeta } from "./page-meta";
import { classes } from "./classes";
import styles from "./App.module.css";
import { UpdateBanner } from "./UpdateBanner";
import { PaidLimitNotice } from "./PaidLimitNotice";
import { AiOffRibbon } from "./AiOffRibbon";
import { AnnouncementBanner } from "./AnnouncementBanner";
import { PageTip } from "./PageTip";
import { HelpPanel } from "../help/HelpPanel";

const c = classes(styles);

// Local development only; left out of the live site's build.
const DevModelsPage = import.meta.env.DEV ? lazy(() => import("../admin/DevModelsPage")) : null;

function Footer() {
  const location = useLocation();
  return (
    <footer className={c("app-footer")} data-testid="app-footer">
      <span>Practice Lab</span>
      <Link to="/about">About</Link>
      <Link to="/guides">Guides</Link>
      <Link to="/terms">Terms of use</Link>
      <Link to="/privacy">Privacy policy</Link>
      {FEEDBACK_FORM && <Link to="/feedback" state={{ from: location.pathname }}>Send feedback</Link>}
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
    // Only a new page counts, not a new hash or query on the same one.
  }, [pathname]);
  return null;
}

/** A page of an unfinished feature: "Not found" until its flag is switched on (app/features.ts). */
function Unfinished({ feature, children }: { feature: UnfinishedFeature; children: ReactNode }) {
  return useFeature(feature) ? <>{children}</> : <NotFound />;
}

function NotFound() {
  usePageMeta("Not found | Practice Lab", "", { index: false });
  return (
    <main className={c("page narrow")}>
      <h1>Not found</h1>
      <p className={c("muted")}>That page doesn't exist. <Link to="/">Back to the library</Link>.</p>
    </main>
  );
}

export function App({ platform }: { platform: Platform }) {
  return (
    <ServicesProvider platform={platform}>
      <SettingsProvider>
      <ThemeProvider>
        <AiProvider>
          <BrowserRouter>
            <ScrollToTop />
            <div className={`${c("app")} app`}>
              <Sidebar />
              <div className={c("app-main")}>
              <UpdateBanner />
              <AnnouncementBanner />
              <BuildNotice />
              <PageTip />
              <Routes>
                <Route path="/" element={<LibraryPage />} />
                <Route path="/new" element={<WorkshopPage />} />
                <Route path="/history" element={<Navigate to="/" replace />} />
                <Route path="/calendar" element={<CalendarPage />} />
                {/* The Today page became part of the calendar. */}
                <Route path="/today" element={<Navigate to="/calendar" replace />} />
                <Route path="/routines/:routineId" element={<RoutinePage />} />
                <Route path="/routines/:routineId/play" element={<PlayRoutinePage />} />
                <Route path="/shared/:shareId" element={<SharedRoutinePage />} />
                <Route path="/lessons" element={<LessonsPage />} />
                <Route path="/lessons/new" element={<NewLessonPage />} />
                <Route path="/lessons/:lessonId" element={<LessonPage />} />
                <Route path="/live" element={<LivePage />} />
                <Route path="/live/:roomId" element={<LiveRoomPage />} />
                <Route path="/audio" element={<Unfinished feature="audio"><AudioPracticePage /></Unfinished>} />
                <Route path="/t/:id" element={<ToolPage />} />
                <Route path="/t/:id/edit" element={<WorkshopPage />} />
                <Route path="/practice/:slug" element={<PracticePage />} />
                <Route path="/feedback" element={<FeedbackPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/start" element={<Navigate to="/guides" replace />} />
                <Route path="/guides" element={<GuidesPage />} />
                <Route path="/guides/:slug" element={<GuidePage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/community" element={<CommunityPage />} />
                <Route path="/community/:publishedId" element={<CommunityToolPage />} />
                <Route path="/discover" element={<Unfinished feature="profiles"><DiscoverPage /></Unfinished>} />
                <Route path="/u/:username" element={<Unfinished feature="profiles"><ProfilePage /></Unfinished>} />
                <Route path="/profile" element={<Unfinished feature="profiles"><EditProfilePage /></Unfinished>} />
                <Route path="/posts/new" element={<Unfinished feature="profiles"><PostEditorPage /></Unfinished>} />
                <Route path="/posts/:postId" element={<Unfinished feature="profiles"><PostPage /></Unfinished>} />
                <Route path="/posts/:postId/edit" element={<Unfinished feature="profiles"><PostEditorPage /></Unfinished>} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/admin" element={<AdminPage />} />
                {DevModelsPage && <Route path="/dev/models" element={<Suspense fallback={null}><DevModelsPage /></Suspense>} />}
                <Route path="/templates" element={<TemplatesPage />} />
                <Route path="/templates/:file" element={<ToolPage />} />
                <Route path="/templates/:file/edit" element={<WorkshopPage />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
              <PaidLimitNotice />
              <HelpPanel />
              <AiOffRibbon />
              <Footer />
              </div>
            </div>
          </BrowserRouter>
        </AiProvider>
      </ThemeProvider>
      </SettingsProvider>
    </ServicesProvider>
  );
}
