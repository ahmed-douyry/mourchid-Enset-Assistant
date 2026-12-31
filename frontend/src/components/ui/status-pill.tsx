import { cn } from "@/lib/utils";

const styles = {
  idle: "bg-surface-muted text-muted border-border",
  running: "bg-accent-soft text-accent border-accent/30",
  done: "bg-success/10 text-success border-success/30",
  error: "bg-danger/10 text-danger border-danger/30",
  warning: "bg-warning/10 text-warning border-warning/30",
} as const;

export type StatusVariant = keyof typeof styles;

export function StatusPill({
  label,
  status = "idle",
  className,
}: {
  label: string;
  status?: StatusVariant;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        styles[status],
        className,
      )}
    >
      {status === "running" ? (
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
      ) : null}
      {label}
    </span>
  );
}
