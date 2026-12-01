import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useLocation } from "react-router";
import { LessonPage } from "../lessons/LessonPage";
import { LessonsPage } from "../lessons/LessonsPage";
import { NewLessonPage } from "../lessons/NewLessonPage";
import { LivePage } from "../live/LivePage";
import { LiveRoomPage } from "../live/LiveRoomPage";
import { AudioPracticePage } from "../audio/AudioPracticePage";
import { LibraryPage } from "../library/LibraryPage";
import { PracticePage } from "../library/PracticePage";
import { CommunityPage } from "../community/CommunityPage";
import { CommunityToolPage } from "../community/CommunityToolPage";
import { DiscoverPage, EditProfilePage, ProfilePage } from "../profiles/ProfilePages";
import { PostEditorPage, PostPage } from "../profiles/PostPages";
import { SettingsPage } from "./SettingsPage";
import { AdminPage } from "../admin/AdminPage";
import { useIsAdmin } from "../admin/access";
import { PlayRoutinePage } from "../practice/PlayRoutinePage";
import { RoutinePage } from "../practice/RoutinePage";
import { SharedRoutinePage } from "../practice/SharedRoutinePage";
import { CalendarPage } from "../calendar/CalendarPage";
import { PiecePage, RepertoirePage } from "../repertoire/RepertoirePages";
import { FEEDBACK_FORM, FeedbackPage } from "./FeedbackPage";
import { AboutPage } from "./AboutPage";
import { GuidePage, GuidesPage } from "../guides/GuidesPage";
import { PrivacyPage, TermsPage } from "../legal/LegalPages";
import { ToolPage } from "../tool/ToolPage";
import { WorkshopPage } from "../workshop/WorkshopPage";
import { BuildHistoryPage, BuildNotice } from "../history/BuildHistory";
import { AccountButton } from "./Account";
import { AiProvider } from "./ai";
import { ServicesProvider, type Platform } from "./services";
import { SettingsProvider, useAiOff } from "./settings";
import { ThemeProvider, useTheme } from "./theme";
import { usePageMeta } from "./page-meta";
import { classes } from "./classes";
import styles from "./App.module.css";
import { UpdateBanner } from "./UpdateBanner";
import { AnnouncementBanner } from "./AnnouncementBanner";
import { PageTip } from "./PageTip";
import { StartPage } from "./StartPage";

const c = classes(styles);

function Header() {
  const { mode, cycle } = useTheme();
  const isAdmin = useIsAdmin();
  const aiOff = useAiOff();
  const location = useLocation();
  // On narrow screens the nav and theme toggle live in a menu under the header.
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [location.pathname]);

  return (
    <header className={c(`app-header${menuOpen ? " menu-open" : ""}`)} data-testid="app-header">
      <Link to="/" className={c("brand")}>
        <span className={c("brand-mark")}>♪</span>
        <span>Practice Lab</span>
      </Link>
      <button
        type="button"
        className={c("menu-button")}
        aria-expanded={menuOpen}
        aria-controls="main-menu"
        data-testid="menu-button"
        onClick={() => setMenuOpen(!menuOpen)}
        onKeyDown={(event) => { if (event.key === "Escape") setMenuOpen(false); }}
      >
        {menuOpen ? "Close" : "Menu"}
      </button>
      <div className={c("header-menu")} id="main-menu" onKeyDown={(event) => { if (event.key === "Escape") setMenuOpen(false); }}>
        <nav className={c("app-nav")} aria-label="Main">
          <NavLink to="/" end>Library</NavLink>
          <NavLink to="/calendar">Calendar</NavLink>
          <NavLink to="/lessons">Lessons</NavLink>
          <NavLink to="/community">Community</NavLink>
          {isAdmin && <NavLink to="/admin" data-testid="nav-admin">Admin</NavLink>}
          {!aiOff && <NavLink to="/new">New tool</NavLink>}
        </nav>
        <AllPages isAdmin={isAdmin === true} aiOff={aiOff} />
        <button type="button" className={c("theme-button")} onClick={cycle} title="Switch between light, dark and your system's setting">
          Theme: {mode === "system" ? "Auto" : mode === "dark" ? "Dark" : "Light"}
        </button>
        <NavLink to="/settings" className={c("settings-link")}>Settings</NavLink>
      </div>
      <AccountButton />
    </header>
  );
}

/** Every page, grouped. The header shows the main ones; this lists them all ("All" on wide screens, the whole menu on phones). */
function AllPages({ isAdmin, aiOff }: { isAdmin: boolean; aiOff: boolean }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    const onClick = (event: MouseEvent) => { if (!(event.target as Element).closest?.("[data-all-pages]")) setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("click", onClick); };
  }, [open]);
  const groups: [string, [string, string, boolean?][]][] = [
    ["Practice", [["/", "Library", true], ["/calendar", "Calendar"], ["/repertoire", "Repertoire"], ["/audio", "Your audio"]]],
    ["Lessons", [["/lessons", "Lessons"], ["/live", "Live lessons"]]],
    ["Community", [["/community", "Community"], ["/discover", "Discover"]]],
    ["Make", aiOff ? [] : [["/new", "New tool"], ["/history", "Build history"]]],
    ["Help", [["/start", "How it works"], ["/guides", "Guides"], ...(isAdmin ? [["/admin", "Admin"] as [string, string]] : [])]],
  ];
  return (
    <div className={c(`all-pages${open ? " open" : ""}`)} data-all-pages>
      <button type="button" className={c("all-button")} aria-expanded={open} aria-controls="all-pages-panel" data-testid="all-pages-button" onClick={() => setOpen(!open)}>
        <span aria-hidden="true">☰</span> All
      </button>
      <nav id="all-pages-panel" className={c("all-panel")} aria-label="All pages" data-testid="all-pages">
        {groups.filter(([, links]) => links.length).map(([title, links]) => (
          <div key={title} className={c("all-group")}>
            <span className={c("all-title")}>{title}</span>
            {links.map(([to, label, end]) => <NavLink key={to} to={to} end={end}>{label}</NavLink>)}
          </div>
        ))}
      </nav>
    </div>
  );
}

// Local development only; left out of the live site's build.
const DevModelsPage = import.meta.env.DEV ? lazy(() => import("../admin/DevModelsPage")) : null;

function Footer() {
  const location = useLocation();
  return (
    <footer className={c("app-footer")} data-testid="app-footer">
      <span>Practice Lab</span>
      <Link to="/start">How it works</Link>
      <Link to="/about">About</Link>
      <Link to="/guides">Guides</Link>
      <Link to="/terms">Terms of use</Link>
      <Link to="/privacy">Privacy policy</Link>
      {FEEDBACK_FORM && <Link to="/feedback" state={{ from: location.pathname }}>Send feedback</Link>}
    </footer>
  );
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
            <div className={c("app")}>
              <Header />
              <UpdateBanner />
              <AnnouncementBanner />
              <BuildNotice />
              <PageTip />
              <Routes>
                <Route path="/" element={<LibraryPage />} />
                <Route path="/new" element={<WorkshopPage />} />
                <Route path="/history" element={<BuildHistoryPage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/repertoire" element={<RepertoirePage />} />
                <Route path="/repertoire/:pieceId" element={<PiecePage />} />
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
                <Route path="/audio" element={<AudioPracticePage />} />
                <Route path="/t/:id" element={<ToolPage />} />
                <Route path="/t/:id/edit" element={<WorkshopPage />} />
                <Route path="/practice/:slug" element={<PracticePage />} />
                <Route path="/feedback" element={<FeedbackPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/start" element={<StartPage />} />
                <Route path="/guides" element={<GuidesPage />} />
                <Route path="/guides/:slug" element={<GuidePage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/community" element={<CommunityPage />} />
                <Route path="/community/:publishedId" element={<CommunityToolPage />} />
                <Route path="/discover" element={<DiscoverPage />} />
                <Route path="/u/:username" element={<ProfilePage />} />
                <Route path="/profile" element={<EditProfilePage />} />
                <Route path="/posts/new" element={<PostEditorPage />} />
                <Route path="/posts/:postId" element={<PostPage />} />
                <Route path="/posts/:postId/edit" element={<PostEditorPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/admin" element={<AdminPage />} />
                {DevModelsPage && <Route path="/dev/models" element={<Suspense fallback={null}><DevModelsPage /></Suspense>} />}
                <Route path="/templates/:file" element={<ToolPage />} />
                <Route path="/templates/:file/edit" element={<WorkshopPage />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
              <Footer />
            </div>
          </BrowserRouter>
        </AiProvider>
      </ThemeProvider>
      </SettingsProvider>
    </ServicesProvider>
  );
}
