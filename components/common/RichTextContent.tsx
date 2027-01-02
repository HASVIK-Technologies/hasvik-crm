"use client";

import { useMemo } from "react";
import { richTextToRenderableHtml } from "@/lib/notes/rich-text";
import { cn } from "@/lib/utils";

interface RichTextContentProps {
  content?: string | null;
  className?: string;
}

export default function RichTextContent({ content, className }: RichTextContentProps) {
  const html = useMemo(() => richTextToRenderableHtml(content), [content]);

  if (!html) return null;

  return (
    <div
      className={cn(
        "rich-text-content min-w-0 break-words text-sm leading-6 text-slate-700 [overflow-wrap:anywhere]",
        className,
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
