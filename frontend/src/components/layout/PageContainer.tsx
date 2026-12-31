import { cn } from "@/lib/utils";

export function PageContainer({
  children,
  className,
  flush,
}: {
  children: React.ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return (
    <div
      className={cn(
        "w-full",
        flush
          ? "flex h-full min-h-0 flex-1 flex-col overflow-hidden"
          : "min-h-0 min-w-0 flex-1 flex-col overflow-auto",
        !flush && "pb-4 md:pb-6",
        !flush && "mx-auto",
        className,
      )}
    >
      {children}
    </div>
  );
}
