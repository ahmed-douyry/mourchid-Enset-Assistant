import { motion } from "framer-motion";
import { Bot } from "lucide-react";
import { LegalMarkdown } from "@/components/chat/LegalMarkdown";
import { ResponseMeta } from "@/components/chat/ResponseMeta";
import { cn } from "@/lib/utils";
import type { ChatResponse } from "@/types";

export function MessageCard({
  role,
  content,
  response,
  streaming,
}: {
  role: "user" | "assistant";
  content: string;
  response?: ChatResponse | null;
  streaming?: boolean;
}) {
  const isUser = role === "user";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("flex min-w-0 gap-2 sm:gap-3", isUser ? "flex-row-reverse" : "flex-row")}
    >
      {!isUser && (
        <span className="aurora-icon h-8 w-8 rounded-xl sm:h-9 sm:w-9" data-tone="violet">
          <Bot className="h-4 w-4" aria-hidden="true" />
        </span>
      )}

      <div className={cn("flex min-w-0 flex-col gap-1.5", isUser ? "max-w-[88%] items-end" : "max-w-[calc(100%-2.5rem)] items-start sm:max-w-[calc(100%-3rem)]")}>
        <span className="px-1 text-xs font-semibold text-muted">{isUser ? "Vous" : "Mourchid"}</span>
        <div
          className={cn(
            "w-full rounded-2xl border px-3 py-3 [overflow-wrap:anywhere] sm:px-5",
            isUser
              ? "rounded-tr-md border-transparent bg-gradient-user text-white"
              : "rounded-tl-md bg-surface-muted/65",
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{content}</p>
          ) : (
            <LegalMarkdown content={content} streaming={streaming} />
          )}
        </div>
        {response && !isUser && !streaming ? <ResponseMeta data={response} /> : null}
      </div>
    </motion.div>
  );
}
