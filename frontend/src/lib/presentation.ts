const queryTypes: Record<string, string> = {
  legal_question: "Question académique",
  procedure: "Démarche administrative",
  summary: "Résumé",
  comparison: "Comparaison",
  out_of_scope: "Hors périmètre",
  obligations: "Obligations",
  compliance_check: "Vérification de conformité",
};

const domains: Record<string, string> = {
  filieres: "Filières",
  scolarite: "Scolarité",
  bourses: "Bourses",
  admission: "Admission",
  stages: "Stages",
  vie_etudiante: "Vie étudiante",
};

export function categoryLabel(id: string) {
  if (Object.hasOwn(queryTypes, id)) return queryTypes[id];
  if (Object.hasOwn(domains, id)) return domains[id];
  const readable = id.replace(/[_-]+/g, " ").trim();
  return readable ? readable.charAt(0).toUpperCase() + readable.slice(1) : "Non renseigné";
}

export function documentName(filename: string) {
  return filename.replace(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}_(?=.)/i, "") || "Document sans nom";
}

export function plural(count: number, singular: string, pluralForm: string) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

const workflowSteps: Record<string, string> = {
  classifyQuery: "Classification de la demande",
  retrieveDocuments: "Recherche dans le corpus",
  rerankDocuments: "Sélection des passages pertinents",
  routeToSpecializedAgent: "Orientation vers l’agent spécialisé",
  academicAnswer: "Rédaction de la réponse académique",
  procedureAnalysis: "Analyse de la démarche",
  summaryAnalysis: "Synthèse du document",
  comparisonAnalysis: "Comparaison des filières ou documents",
  citationGeneration: "Préparation des citations",
  verification: "Vérification de la réponse",
  finalResponse: "Réponse finale",
};

export function workflowStepLabel(step: string) {
  return Object.hasOwn(workflowSteps, step) ? workflowSteps[step] : step;
}

export function apiMessage(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : error;
  if (typeof message === "string") {
    try {
      const data: { detail?: unknown } | null = JSON.parse(message);
      if (typeof data?.detail === "string" && data.detail.trim()) return data.detail;
    } catch {
      // Le message de repli reste accessible si la réponse n’est pas structurée.
    }
  }
  return fallback;
}
