import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { Button } from "@/components/ui/button";
import { PageTransition } from "@/components/ui/page-transition";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { Chat } from "@/pages/Chat";
import { Quiz } from "@/pages/Quiz";
import { Dashboard } from "@/pages/Dashboard";
import { Documents } from "@/pages/Documents";
import { Home } from "@/pages/Home";
import { Summary } from "@/pages/Summary";
import { Workflow } from "@/pages/Workflow";
import { getCurrentRole, initializeAuth, logout } from "@/services/auth";

const PAGE_META: Record<string, { title: string; subtitle?: string }> = {
  "/": { title: "Accueil", subtitle: "Espace académique ENSET" },
  "/chat": { title: "Assistant académique", subtitle: "Questions et réponses sourcées" },
  "/documents": { title: "Documents", subtitle: "Bibliothèque et indexation du corpus" },
  "/workflow": { title: "Workflow multi-agent", subtitle: "Traces et étapes d’exécution" },
  "/dashboard": { title: "Tableau de bord", subtitle: "Statistiques et état des services" },
  "/quiz": { title: "Quiz concours", subtitle: "Entraînement par filière" },
  "/summary": { title: "Résumé de documents", subtitle: "Synthèse de textes académiques" },
};

function pageMeta(path: string) {
  const key = Object.keys(PAGE_META).find((k) => (k === "/" ? path === "/" : path.startsWith(k)));
  return PAGE_META[key || "/"] || PAGE_META["/"];
}

function Shell({ role, onLogout }: { role: "admin" | "student"; onLogout: () => void }) {
  const loc = useLocation();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("mourchid.sidebar.collapsed") === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("mourchid.sidebar.collapsed", String(collapsed));
    } catch {
      // Local storage can be disabled by the browser.
    }
  }, [collapsed]);
  const meta = pageMeta(loc.pathname);

  return (
    <div className="shell-app" data-rail-collapsed={collapsed}>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2">
        Aller au contenu
      </a>
      <Topbar title={meta.title} subtitle={meta.subtitle} />
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} role={role} onLogout={onLogout} />
      <main id="contenu" tabIndex={-1} className="main-surface flex min-h-0 min-w-0 flex-col">
        <AnimatePresence mode="wait">
          <PageTransition key={loc.pathname}>
            <Routes location={loc}>
              <Route path="/" element={<Home role={role} />} />
              <Route path="/chat" element={<Chat />} />
              <Route path="/documents" element={role === "admin" ? <Documents role={role} /> : <Navigate to="/" replace />} />
              <Route path="/workflow" element={role === "admin" ? <Workflow /> : <Navigate to="/" replace />} />
              <Route path="/dashboard" element={role === "admin" ? <Dashboard /> : <Navigate to="/" replace />} />
              <Route path="/quiz" element={<Quiz />} />
              <Route path="/summary" element={<Summary />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </PageTransition>
        </AnimatePresence>
      </main>
    </div>
  );
}

export default function App() {
  const [auth, setAuth] = useState<
    { status: "loading" } | { status: "ready"; role: "admin" | "student" } | { status: "error"; message: string }
  >({ status: "loading" });

  useEffect(() => {
    let active = true;
    initializeAuth()
      .then((authenticated) => {
        if (!authenticated) throw new Error("Connexion requise");
        const role = getCurrentRole();
        if (!role) throw new Error("Votre compte ne possède pas de rôle Mourchid.");
        if (active) setAuth({ status: "ready", role });
      })
      .catch((error: unknown) => {
        if (active) setAuth({ status: "error", message: error instanceof Error ? error.message : "Authentification indisponible." });
      });
    return () => { active = false; };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        {auth.status === "ready" ? (
          <BrowserRouter>
            <Shell role={auth.role} onLogout={() => { setAuth({ status: "loading" }); void logout(); }} />
          </BrowserRouter>
        ) : auth.status === "error" ? (
          <div className="shell-app flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
            <p className="rounded-xl border bg-surface p-4 text-sm text-danger" role="alert">{auth.message}</p>
            <Button type="button" onClick={() => window.location.reload()}>Réessayer</Button>
          </div>
        ) : (
          <div className="shell-app flex min-h-screen items-center justify-center" aria-label="Chargement de Mourchid">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" aria-hidden="true" />
          </div>
        )}
      </ThemeProvider>
    </MotionConfig>
  );
}
