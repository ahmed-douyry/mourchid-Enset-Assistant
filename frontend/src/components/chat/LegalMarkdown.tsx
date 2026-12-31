import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AlertCircle, FileText } from "lucide-react";
import { prepareLegalMarkdown } from "@/lib/markdown";
import { cn } from "@/lib/utils";

function SectionTitle({ children }: { children?: React.ReactNode }) {
  const text = String(children ?? "").replace(/:$/, "");
  return (
    <h3 className="mb-2 mt-5 flex items-center gap-2 text-sm font-semibold text-violet-brand first:mt-0">
      <span className="h-1.5 w-1.5 rounded-full bg-gradient-brand" />
      {text}
    </h3>
  );
}

const components = {
  h1: ({ children }: { children?: React.ReactNode }) => (
    <h2 className="mb-3 text-lg font-bold tracking-tight text-foreground">{children}</h2>
  ),
  h2: ({ children }: { children?: React.ReactNode }) => (
    <h2 className="mb-2 mt-4 text-base font-bold text-foreground">{children}</h2>
  ),
  h3: SectionTitle,
  p: ({ children }: { children?: React.ReactNode }) => (
    <p className="mb-3 text-[15px] leading-relaxed text-foreground/95 last:mb-0">{children}</p>
  ),
  ul: ({ children }: { children?: React.ReactNode }) => (
    <ul className="legal-list mb-3 space-y-1.5 text-[15px] text-foreground/95">{children}</ul>
  ),
  ol: ({ children }: { children?: React.ReactNode }) => (
    <ol className="mb-3 list-decimal space-y-1.5 pl-5 text-[15px] text-foreground/95">{children}</ol>
  ),
  li: ({ children }: { children?: React.ReactNode }) => (
    <li className="leading-relaxed">{children}</li>
  ),
  strong: ({ children }: { children?: React.ReactNode }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  em: ({ children }: { children?: React.ReactNode }) => <em className="italic text-muted">{children}</em>,
  blockquote: ({ children }: { children?: React.ReactNode }) => (
    <blockquote className="my-3 flex gap-2 rounded-r-xl border-l-2 border-primary/50 bg-accent-soft/45 px-3 py-2.5 text-sm text-foreground">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-violet-brand" />
      <div className="min-w-0 leading-relaxed [&>p]:mb-0">{children}</div>
    </blockquote>
  ),
  a: ({ href, children }: { href?: string; children?: React.ReactNode }) => (
    href && /^https?:\/\//i.test(href) ? <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="break-words font-semibold text-primary underline decoration-primary/45 underline-offset-2"
    >
      <FileText className="mr-1 inline h-3 w-3" aria-hidden="true" />
      {children}
    </a> : <span>{children}</span>
  ),
  code: ({ children }: { children?: React.ReactNode }) => (
    <code className="rounded-md bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-violet-brand">{children}</code>
  ),
  pre: ({ children }: { children?: React.ReactNode }) => (
    <pre tabIndex={0} aria-label="Bloc de code" className="my-3 max-w-full overflow-x-auto rounded-xl border bg-background p-3 text-xs leading-relaxed text-foreground [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-inherit">
      {children}
    </pre>
  ),
  hr: () => <hr className="my-4 border-border/60" />,
  table: ({ children }: { children?: React.ReactNode }) => (
    <div role="region" aria-label="Tableau de la réponse" tabIndex={0} className="my-3 max-w-full overflow-x-auto rounded-xl border">
      <table className="w-full min-w-[22rem] border-collapse text-left text-sm [&_tbody_tr:nth-child(odd)]:bg-surface">{children}</table>
    </div>
  ),
  th: ({ children }: { children?: React.ReactNode }) => <th scope="col" className="border-b bg-surface-muted px-3 py-2 font-semibold">{children}</th>,
  td: ({ children }: { children?: React.ReactNode }) => <td className="border-b px-3 py-2 align-top leading-relaxed">{children}</td>,
};

export function LegalMarkdown({
  content,
  className,
  streaming,
}: {
  content: string;
  className?: string;
  streaming?: boolean;
}) {
  if (streaming) {
    return (
      <div className={cn("text-[15px] leading-relaxed text-foreground [overflow-wrap:anywhere]", className)}>
        <p className="cursor-blink whitespace-pre-wrap">{stripStreamingDisplay(content)}</p>
      </div>
    );
  }

  const prepared = prepareLegalMarkdown(content);

  return (
    <div className={cn("legal-markdown min-w-0 max-w-none [overflow-wrap:anywhere]", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {prepared}
      </ReactMarkdown>
    </div>
  );
}

function stripStreamingDisplay(text: string): string {
  return text
    .replace(/\|/g, " ")
    .replace(/^[-:]+$/gm, "")
    .replace(/\*\*/g, "")
    .replace(/<br\s*\/?>/gi, "\n");
}
