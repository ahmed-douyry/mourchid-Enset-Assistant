import {
  BookOpen, Braces, CheckCheck, FileSearch, GitBranch, ListFilter, ListTree, MessageSquare, Quote, ShieldCheck, type LucideIcon,
} from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusPill, type StatusVariant } from "@/components/ui/status-pill";
import { workflowStepLabel } from "@/lib/presentation";
import type { WorkflowTraceItem } from "@/types";

const styles: Record<string, { icon: LucideIcon; tone: string }> = {
  classifyQuery: { icon: ListFilter, tone: "blue" },
  retrieveDocuments: { icon: FileSearch, tone: "cyan" },
  rerankDocuments: { icon: ListTree, tone: "cyan" },
  routeToSpecializedAgent: { icon: GitBranch, tone: "violet" },
  academicAnswer: { icon: MessageSquare, tone: "violet" },
  procedureAnalysis: { icon: ListTree, tone: "violet" },
  summaryAnalysis: { icon: BookOpen, tone: "violet" },
  comparisonAnalysis: { icon: BookOpen, tone: "violet" },
  citationGeneration: { icon: Quote, tone: "amber" },
  verification: { icon: ShieldCheck, tone: "mint" },
  finalResponse: { icon: CheckCheck, tone: "mint" },
};

const verificationStatuses: Record<string, { label: string; status: StatusVariant }> = {
  passed: { label: "Vérifiée", status: "done" },
  partial: { label: "Partielle", status: "warning" },
  failed: { label: "Non vérifiée", status: "error" },
};

export function WorkflowViewer({ trace }: { trace: WorkflowTraceItem[] }) {
  if (!trace.length) {
    return <EmptyState className="min-h-44 py-5" icon={ListTree} title="Aucune étape à afficher" description="Sélectionnez une trace pour consulter les étapes enregistrées." />;
  }

  return (
    <ol className="ml-1">
      {trace.map((item, index) => {
        const { icon: Icon, tone } = Object.hasOwn(styles, item.step) ? styles[item.step] : { icon: Braces, tone: "blue" };
        const verification = item.step === "verification" && item.detail && Object.hasOwn(verificationStatuses, item.detail)
          ? verificationStatuses[item.detail] : null;
        return (
          <li key={`${item.step}-${index}`} className="relative flex items-start gap-3 pb-3 last:pb-0">
            {index < trace.length - 1 && <span className="absolute bottom-0 left-[17px] top-8 w-0.5 rounded-full bg-gradient-to-b from-primary/45 to-border" aria-hidden="true" />}
            <span className="aurora-icon relative z-10 mt-1 h-9 w-9 rounded-xl" data-tone={tone}>
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div className="aurora-feature min-w-0 flex-1 rounded-xl border p-3" data-tone={tone}>
              <div className="flex flex-wrap items-start justify-between gap-1.5">
                <h3 className="text-[15px] font-bold [overflow-wrap:anywhere]">{workflowStepLabel(item.step)}</h3>
                <StatusPill {...(verification ?? { label: `Étape ${index + 1}` })} />
              </div>
              {item.detail && !verification && <p className="mt-1 text-sm leading-relaxed text-muted [overflow-wrap:anywhere]">{item.detail}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
