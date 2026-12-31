import { motion } from "framer-motion";
import { Bot, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const phaseLabels: Record<string, string> = {
  analyze: "Analyse en cours",
  search: "Recherche dans les documents",
  agents: "Coordination des agents",
  verify: "Vérification des sources",
  synth: "Préparation de la réponse",
};

export function AgentTypingIndicator({ phase, label, className }: {
  phase?: string | null;
  label?: string;
  className?: string;
}) {
  const message = (phase && phaseLabels[phase]) || label || "En attente de la réponse…";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={cn("flex items-center gap-2 sm:gap-3", className)}
    >
      <span className="aurora-icon h-8 w-8 rounded-lg sm:h-9 sm:w-9" data-tone="violet">
        <Bot className="h-4 w-4" aria-hidden="true" />
      </span>
      <p className="flex items-center gap-2 rounded-xl border bg-surface-muted px-3 py-2 text-sm text-foreground" role="status">
        <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-primary" aria-hidden="true" />
        {message}
      </p>
    </motion.div>
  );
}
