import { FileCode2, FileText, FileType2 } from "lucide-react";
import type { StatusVariant } from "@/components/ui/status-pill";
import type { SelectOption } from "@/components/ui/select";

export type AccessLevel = "public" | "restricted";

export const visibilityOptions: readonly SelectOption<AccessLevel>[] = [
  { value: "restricted", label: "Restreint" },
  { value: "public", label: "Public" },
];

export const documentStatuses: Record<string, { label: string; status: StatusVariant }> = {
  indexed: { label: "Indexé", status: "done" },
  uploaded: { label: "Importé", status: "idle" },
  processing: { label: "En cours", status: "running" },
  error: { label: "Erreur", status: "error" },
};

export function documentFormat(filename: string) {
  const extension = filename.match(/\.[^.]+$/)?.[0].toLowerCase();
  if (extension === ".pdf") return { extension, label: "PDF", icon: FileType2, tone: "amber" };
  if (extension === ".md") return { extension, label: "Markdown", icon: FileCode2, tone: "violet" };
  return { extension, label: extension === ".txt" ? "Texte" : "Document", icon: FileText, tone: "cyan" };
}

const fileNumber = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

export function fileSize(bytes: number) {
  if (bytes >= 1024 ** 2) return `${fileNumber.format(bytes / 1024 ** 2)} Mio`;
  if (bytes >= 1024) return `${fileNumber.format(bytes / 1024)} Kio`;
  return `${fileNumber.format(bytes)} octets`;
}
