import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from "react-router";
import { LessonPage } from "../lessons/LessonPage";
import { LessonsPage } from "../lessons/LessonsPage";
import { NewLessonPage } from "../lessons/NewLessonPage";
import { LibraryPage } from "../library/LibraryPage";
import { PracticePage } from "../library/PracticePage";
import { PlayRoutinePage } from "../practice/PlayRoutinePage";
import { RoutinePage } from "../practice/RoutinePage";
import { TodayPage } from "../practice/TodayPage";
import { FEEDBACK_FORM, FeedbackPage } from "./FeedbackPage";
import { ToolPage } from "../tool/ToolPage";
import { WorkshopPage } from "../workshop/WorkshopPage";
import { AccountButton } from "./Account";
import { AiProvider } from "./ai";
import { ServicesProvider, type Platform } from "./services";
import { ThemeProvider, useTheme } from "./theme";

function Header() {
  const { theme, toggle } = useTheme();
  return (
    <header className="app-header">
      <Link to="/" className="brand">
        <span className="brand-mark">♪</span>
        <span>Practice Lab</span>
      </Link>
      <nav className="app-nav" aria-label="Main">
        <NavLink to="/" end>Library</NavLink>
        <NavLink to="/today">Today</NavLink>
        <NavLink to="/lessons">Lessons</NavLink>
        <NavLink to="/new">New tool</NavLink>
      </nav>
      <button type="button" onClick={toggle}>{theme === "dark" ? "Light" : "Dark"} theme</button>
      <AccountButton />
    </header>
  );
}

function Footer() {
  const location = useLocation();
  return (
    <footer className="app-footer">
      <span>Practice Lab</span>
      {FEEDBACK_FORM && <Link to="/feedback" state={{ from: location.pathname }}>Send feedback</Link>}
    </footer>
  );
}

function NotFound() {
  return (
    <main className="page narrow">
      <h1>Not found</h1>
      <p className="muted">That page doesn't exist. <Link to="/">Back to the library</Link>.</p>
    </main>
  );
}

export function App({ platform }: { platform: Platform }) {
  return (
    <ServicesProvider platform={platform}>
      <ThemeProvider>
        <AiProvider>
          <BrowserRouter>
            <div className="app">
              <Header />
              <Routes>
                <Route path="/" element={<LibraryPage />} />
                <Route path="/new" element={<WorkshopPage />} />
                <Route path="/today" element={<TodayPage />} />
                <Route path="/routines/:routineId" element={<RoutinePage />} />
                <Route path="/routines/:routineId/play" element={<PlayRoutinePage />} />
                <Route path="/lessons" element={<LessonsPage />} />
                <Route path="/lessons/new" element={<NewLessonPage />} />
                <Route path="/lessons/:lessonId" element={<LessonPage />} />
                <Route path="/t/:id" element={<ToolPage />} />
                <Route path="/t/:id/edit" element={<WorkshopPage />} />
                <Route path="/practice/:slug" element={<PracticePage />} />
                <Route path="/feedback" element={<FeedbackPage />} />
                <Route path="/templates/:file" element={<ToolPage />} />
                <Route path="/templates/:file/edit" element={<WorkshopPage />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
              <Footer />
            </div>
          </BrowserRouter>
        </AiProvider>
      </ThemeProvider>
    </ServicesProvider>
  );
}
