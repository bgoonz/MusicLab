import { BrowserRouter, Link, NavLink, Route, Routes } from "react-router";
import { LibraryPage } from "../library/LibraryPage";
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
        <NavLink to="/new">New tool</NavLink>
      </nav>
      <button type="button" onClick={toggle}>{theme === "dark" ? "Light" : "Dark"} theme</button>
      <AccountButton />
    </header>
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
                <Route path="/t/:id" element={<ToolPage />} />
                <Route path="/t/:id/edit" element={<WorkshopPage />} />
                <Route path="/templates/:file" element={<ToolPage />} />
                <Route path="/templates/:file/edit" element={<WorkshopPage />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </div>
          </BrowserRouter>
        </AiProvider>
      </ThemeProvider>
    </ServicesProvider>
  );
}
