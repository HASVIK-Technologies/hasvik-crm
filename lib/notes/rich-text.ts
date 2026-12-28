import sanitizeHtml from "sanitize-html";

export const ALLOWED_RICH_TEXT_TAGS = [
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "h1",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "blockquote",
  "a",
  "hr",
  "code",
  "pre",
] as const;

const HTML_TAG_PATTERN =
  /<\/?(?:p|br|div|span|strong|b|em|i|u|s|del|strike|h[1-6]|ul|ol|li|blockquote|a|hr|pre|code|script|style|iframe|img|svg|object|embed|form|input|button|textarea|select|link|meta|table|thead|tbody|tr|th|td)\b[^>]*>/i;

const SAFE_LINK_SCHEME_PATTERN = /^(?:https?:|mailto:|tel:)/i;
const DANGEROUS_SCHEME_PATTERN = /^(?:javascript|vbscript|data|file|blob):/i;
const TEXT_ALIGN_PATTERN = /^(left|center|right|justify)$/;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_match, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    });
}

export function isRichTextHtml(value?: string | null): boolean {
  if (!value || typeof value !== "string") return false;
  return HTML_TAG_PATTERN.test(value);
}

export function sanitizeRichTextHtml(value?: string | null): string {
  if (!value || typeof value !== "string") return "";

  return sanitizeHtml(value, {
    allowedTags: [...ALLOWED_RICH_TEXT_TAGS],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      p: ["style"],
      h1: ["style"],
      h2: ["style"],
      h3: ["style"],
      h4: ["style"],
      blockquote: ["style"],
      li: ["style"],
    },
    allowedStyles: {
      "*": {
        "text-align": [TEXT_ALIGN_PATTERN],
      },
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesAppliedToAttributes: ["href"],
    allowProtocolRelative: false,
    disallowedTagsMode: "discard",
    transformTags: {
      a: (tagName, attribs): sanitizeHtml.Tag => {
        const href = attribs.href?.trim();
        if (!href || DANGEROUS_SCHEME_PATTERN.test(href) || !SAFE_LINK_SCHEME_PATTERN.test(href)) {
          return { tagName, attribs: {} };
        }
        const isWebLink = /^https?:/i.test(href);
        if (isWebLink) {
          return {
            tagName,
            attribs: {
              href,
              target: "_blank",
              rel: "noopener noreferrer nofollow",
            },
          };
        }
        return {
          tagName,
          attribs: {
            href,
            rel: "noopener noreferrer",
          },
        };
      },
    },
  }).trim();
}

export function plainTextToHtml(value?: string | null): string {
  if (!value || typeof value !== "string") return "";
  const normalized = value.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return "";

  const paragraphs = normalized.split(/\n{2,}/);
  return paragraphs
    .map((paragraph) => {
      const escaped = escapeHtml(paragraph).replace(/\n/g, "<br />");
      return `<p>${escaped}</p>`;
    })
    .join("");
}

/**
 * Produces safe, deterministic HTML for both SSR and client display.
 * Supports existing plain-text notes by preserving paragraphs and line breaks.
 */
export function richTextToRenderableHtml(value?: string | null): string {
  if (!value || typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (isRichTextHtml(trimmed)) {
    return sanitizeRichTextHtml(trimmed);
  }
  return plainTextToHtml(trimmed);
}

/**
 * Produces sanitized HTML suitable for loading into the Tiptap editor.
 */
export function richTextToEditableHtml(value?: string | null): string {
  return richTextToRenderableHtml(value);
}

/**
 * Extracts readable plain text from either HTML or legacy plain-text notes.
 */
export function richTextToPlainText(value?: string | null): string {
  if (!value || typeof value !== "string") return "";
  if (!isRichTextHtml(value)) {
    return value.replace(/\s+/g, " ").trim();
  }

  const withSpacing = value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(?:p|div|li|h[1-6]|blockquote|tr|pre)>/gi, " ")
    .replace(/<(?:li|hr)\b[^>]*\/?>/gi, " ");

  const stripped = sanitizeHtml(withSpacing, {
    allowedTags: [],
    allowedAttributes: {},
    disallowedTagsMode: "discard",
  });

  return decodeHtmlEntities(stripped)
    .replace(/[\u00a0\s]+/g, " ")
    .trim();
}

export function isRichTextEmpty(value?: string | null): boolean {
  return richTextToPlainText(value).length === 0;
}

export function normalizeNoteContentForSave(value?: string | null): string {
  if (!value || typeof value !== "string") return "";
  if (!isRichTextHtml(value)) {
    const trimmed = value.trim();
    return trimmed ? plainTextToHtml(trimmed) : "";
  }
  const sanitized = sanitizeRichTextHtml(value);
  return isRichTextEmpty(sanitized) ? "" : sanitized;
}

/**
 * Validates and normalizes user-entered URLs for the link toolbar control.
 * Prepends https:// for bare domains and blocks unsafe schemes.
 */
export function normalizeLinkUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (DANGEROUS_SCHEME_PATTERN.test(trimmed)) return null;
  if (/^\/\//.test(trimmed)) return null;
  if (/\s/.test(trimmed)) return null;

  if (SAFE_LINK_SCHEME_PATTERN.test(trimmed)) {
    if (/^https?:/i.test(trimmed)) {
      try {
        const parsed = new URL(trimmed);
        return parsed.protocol === "http:" || parsed.protocol === "https:"
          ? parsed.toString()
          : null;
      } catch {
        return null;
      }
    }
    return trimmed;
  }

  if (/^[a-z][a-z\d+.-]*:/i.test(trimmed)) {
    return null;
  }

  if (/^[^\s.]+\.[^\s]+/.test(trimmed)) {
    try {
      const parsed = new URL(`https://${trimmed}`);
      return parsed.protocol === "https:" ? parsed.toString() : null;
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Formats an activity log note from LogFollowUpActivityModal.
 * Preserves legacy plain-text output when notes are empty or unformatted,
 * and emits sanitized HTML when formatted rich-text notes are present.
 */
export function formatActivityLogNote({
  title,
  outcome,
  intent,
  notesHtml,
}: {
  title: string;
  outcome: string;
  intent?: string;
  notesHtml?: string;
}): string {
  const sanitizedNotes = notesHtml ? sanitizeRichTextHtml(notesHtml) : "";
  const hasNotes = !isRichTextEmpty(sanitizedNotes);
  const hasRichFormatting =
    hasNotes &&
    /<(?:strong|b|em|i|u|s|h[1-6]|ul|ol|li|blockquote|a|hr|code|pre)\b|text-align:|<\/p>\s*<p|<br\b/i.test(
      sanitizedNotes,
    );

  if (!hasRichFormatting) {
    const lines: string[] = [];
    lines.push(`[${title}] Outcome: ${outcome}`);
    if (intent) {
      lines.push(`Customer Intent: ${intent}`);
    }
    if (hasNotes) {
      lines.push(`Notes: ${richTextToPlainText(sanitizedNotes)}`);
    }
    return lines.join("\n");
  }

  const htmlParts: string[] = [
    `<p><strong>[${escapeHtml(title)}] Outcome:</strong> ${escapeHtml(outcome)}</p>`,
  ];
  if (intent) {
    htmlParts.push(`<p><strong>Customer Intent:</strong> ${escapeHtml(intent)}</p>`);
  }
  htmlParts.push(`<p><strong>Notes:</strong></p>${sanitizedNotes}`);
  return sanitizeRichTextHtml(htmlParts.join(""));
}
