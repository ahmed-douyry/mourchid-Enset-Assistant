import {
  ArrowRight, BookOpen, FileText, GitBranch, GraduationCap, ListChecks,
  MessageSquare, Scale, Shield, Upload,
} from "lucide-react";
import { Link } from "react-router-dom";
import { PageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const features = [
  { icon: MessageSquare, tone: "blue", title: "Recherche académique IA", desc: "Questions en langage naturel avec réponses sourcées sur l’ENSET." },
  { icon: FileText, tone: "cyan", title: "Documentation pédagogique", desc: "Filières, inscriptions, bourses et règlements indexés localement." },
  { icon: GitBranch, tone: "violet", title: "Workflow multi-agent", desc: "Transparence sur l’orchestration LangGraph." },
  { icon: Scale, tone: "amber", title: "Comparaison de filières", desc: "Différences entre cursus, débouchés et conditions d’accès." },
  { icon: BookOpen, tone: "violet", title: "Résumés structurés", desc: "Points clés, démarches et échéances extraits des documents." },
  { icon: Shield, tone: "mint", title: "Déploiement local", desc: "Code ouvert et déploiement sur site pour maîtriser les données." },
];

const quickActions = [
  { to: "/chat", label: "Poser une question", icon: MessageSquare, tone: "blue", adminOnly: false },
  { to: "/documents", label: "Importer un document", icon: Upload, tone: "cyan", adminOnly: true },
  { to: "/workflow", label: "Voir le workflow", icon: GitBranch, tone: "violet", adminOnly: true },
  { to: "/quiz", label: "Préparer un concours", icon: ListChecks, tone: "amber", adminOnly: false },
  { to: "/summary", label: "Résumer un texte", icon: BookOpen, tone: "mint", adminOnly: false },
];

export function Home({ role }: { role: "admin" | "student" }) {
  return (
    <PageContainer className="space-y-5">
      <div className="home-grid grid gap-4">
        <section className="aurora-hero home-hero">
          <div className="aurora-hero-content">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary">
              <GraduationCap className="h-5 w-5" aria-hidden="true" /> ENSET Mohammedia
            </p>
            <h2 className="text-[clamp(1.875rem,3.1vw,3rem)] font-bold leading-[1.08] tracking-[-0.045em] text-foreground">
              Votre assistant <span className="text-primary">académique</span>
            </h2>
            <p className="mt-3 max-w-[44ch] text-sm leading-relaxed text-muted sm:text-base">
              Explorez les filières, les inscriptions, les bourses et la vie étudiante à partir des sources de l’ENSET.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild className="gap-2">
                <Link to="/chat">
                  Commencer le chat <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              {role === "admin" && (
                <Button asChild variant="outline" className="gap-2">
                  <Link to="/documents"><FileText className="h-4 w-4" aria-hidden="true" /> Corpus</Link>
                </Button>
              )}
            </div>
            <p className="mt-3 flex max-w-md items-start gap-2 text-xs leading-relaxed text-muted">
              <Shield className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              Démo pédagogique. Informations à confirmer auprès de l’ENSET.
            </p>
          </div>
          <div className="aurora-hero-art" aria-hidden="true">
            <img src="/aurora-academic.webp" width={800} height={600} alt="" />
          </div>
        </section>

        <Card className="flex flex-col p-3 sm:p-4">
          <h2 className="mb-2 text-base font-bold tracking-tight">Actions rapides</h2>
          <div className="grid flex-1 auto-rows-fr gap-1.5">
            {quickActions.filter((action) => role === "admin" || !action.adminOnly).map(({ to, label, icon: Icon, tone }) => (
              <Link key={to} to={to} className="quick-action group">
                <span className="aurora-icon h-8 w-8 rounded-lg" data-tone={tone}>
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="flex-1">{label}</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted transition-colors group-hover:text-primary" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </Card>
      </div>

      <section className="home-feature-section" aria-labelledby="home-feature-title">
        <h2 id="home-feature-title" className="mb-3 text-lg font-bold tracking-tight">Fonctionnalités</h2>
        <div className="home-features grid gap-3">
          {features.map(({ icon: Icon, title, desc, tone }) => (
            <Card key={title} className="aurora-feature h-full" data-tone={tone}>
              <CardContent className="flex min-h-24 items-start gap-3 p-4">
                <span className="aurora-icon h-10 w-10 rounded-xl" data-tone={tone}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-bold leading-snug">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{desc}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </PageContainer>
  );
}
