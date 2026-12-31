import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatCard({ label, value, detail, icon: Icon, tone = "blue" }: {
  label: string;
  value: string | number;
  detail?: string;
  icon: LucideIcon;
  tone?: string;
}) {
  return (
    <Card data-tone={tone} className="aurora-feature h-full">
      <CardContent className="flex h-full min-h-20 items-center gap-3 p-3 sm:px-4">
        <span className="aurora-icon h-11 w-11 rounded-xl">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-muted">{label}</p>
          <p className={cn("mt-1 font-bold leading-tight tracking-tight text-foreground [overflow-wrap:anywhere]", detail ? "text-base" : "text-[1.75rem] tabular-nums")} title={detail}>
            {value}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
