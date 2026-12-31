import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export function Tooltip({ label, children, className }: { label?: string; children: ReactNode; className?: string }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  function show() {
    if (!label || !anchor.current) return;
    const rect = anchor.current.getBoundingClientRect();
    setPosition({ top: rect.top + rect.height / 2, left: rect.right + 8 });
  }

  useEffect(() => {
    if (!position) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape") setPosition(null);
    }
    function hide() {
      setPosition(null);
    }
    document.addEventListener("keydown", dismiss);
    window.addEventListener("resize", hide);
    window.addEventListener("scroll", hide, true);
    return () => {
      document.removeEventListener("keydown", dismiss);
      window.removeEventListener("resize", hide);
      window.removeEventListener("scroll", hide, true);
    };
  }, [position]);

  return (
    <span
      ref={anchor}
      className={cn("min-w-0", className)}
      onPointerEnter={show}
      onPointerLeave={() => setPosition(null)}
      onFocus={show}
      onBlur={() => setPosition(null)}
    >
      {children}
      {label && position && createPortal(
        <span className="aurora-tooltip" style={position} aria-hidden="true">{label}</span>,
        document.body,
      )}
    </span>
  );
}
