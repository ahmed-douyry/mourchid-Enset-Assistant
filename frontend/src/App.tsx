import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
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
  "/": { title: "Accueil", subtitle: "Espace de recherche académique IA" },
  "/chat": { title: "Chat académique", subtitle: "Assistant multi-agent avec sources ENSET" },
  "/documents": { title: "Documents", subtitle: "Corpus académique et indexation RAG" },
  "/workflow": { title: "Workflow", subtitle: "Orchestration multi-agent" },
  "/dashboard": { title: "Dashboard", subtitle: "Vue d'ensemble du système" },
  "/quiz": { title: "Quiz concours", subtitle: "Entraînement par filière pour le concours d'accès" },
  "/summary": { title: "Résumé docs", subtitle: "Synthèse structurée de documents académiques" },
};

function pageMeta(path: string) {
  const key = Object.keys(PAGE_META).find((k) => (k === "/" ? path === "/" : path.startsWith(k)));
  return PAGE_META[key || "/"] || PAGE_META["/"];
}

function Shell({ role, onLogout }: { role: "admin" | "student"; onLogout: () => void }) {
  const loc = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const meta = pageMeta(loc.pathname);

  return (
    <div className="shell-app flex h-full gap-3 p-3 md:gap-4 md:p-4">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} role={role} onLogout={onLogout} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 md:gap-4">
        <Topbar title={meta.title} subtitle={meta.subtitle} />
        <main className="main-surface flex min-h-0 flex-1 flex-col overflow-hidden">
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
    <ThemeProvider>
      {auth.status === "ready" ? (
        <BrowserRouter>
          <Shell role={auth.role} onLogout={() => { setAuth({ status: "loading" }); void logout(); }} />
        </BrowserRouter>
      ) : auth.status === "error" ? (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center">
          <p className="text-sm text-red-500" role="alert">{auth.message}</p>
          <button className="rounded-lg bg-accent px-5 py-3 text-white" type="button" onClick={() => window.location.reload()}>Réessayer</button>
        </div>
      ) : (
        <div className="flex min-h-screen items-center justify-center bg-background" aria-label="Chargement de Mourchid">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" aria-hidden="true" />
        </div>
      )}
    </ThemeProvider>
  );
}
