"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Link2,
  List,
  ListOrdered,
  Redo2,
  Underline,
  Undo2,
  Unlink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  isRichTextEmpty,
  normalizeLinkUrl,
  richTextToEditableHtml,
  richTextToPlainText,
} from "@/lib/notes/rich-text";
import { cn } from "@/lib/utils";

export interface RichTextEditorProps {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  minHeightClassName?: string;
  maxCharacters?: number;
  className?: string;
  autoFocus?: boolean;
}

interface ToolbarButtonProps {
  active?: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}

function ToolbarButton({
  active = false,
  disabled = false,
  label,
  onClick,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      disabled={disabled}
      onMouseDown={(event) => {
        // Keep the editor selection intact while toggling marks/blocks.
        event.preventDefault();
      }}
      onClick={onClick}
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/30 disabled:pointer-events-none disabled:opacity-40",
        active
          ? "border-brand-blue/30 bg-blue-50 text-brand-blue"
          : "border-transparent text-slate-600 hover:bg-slate-200/70 hover:text-slate-900",
      )}
    >
      {children}
    </button>
  );
}

function ToolbarDivider() {
  return <span aria-hidden="true" className="mx-0.5 h-4 w-px shrink-0 bg-slate-200" />;
}

function getHeadingValue(editor: Editor): string {
  if (editor.isActive("heading", { level: 1 })) return "h1";
  if (editor.isActive("heading", { level: 2 })) return "h2";
  if (editor.isActive("heading", { level: 3 })) return "h3";
  return "p";
}

function EditorToolbar({
  editor,
  disabled,
}: {
  editor: Editor;
  disabled: boolean;
}) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const linkInputId = useId();
  const savedSelectionRef = useRef<{ from: number; to: number } | null>(null);

  const state = useEditorState({
    editor,
    selector: ({ editor: instance }) => ({
      heading: getHeadingValue(instance),
      bold: instance.isActive("bold"),
      italic: instance.isActive("italic"),
      underline: instance.isActive("underline"),
      bulletList: instance.isActive("bulletList"),
      orderedList: instance.isActive("orderedList"),
      alignLeft: instance.isActive({ textAlign: "left" }),
      alignCenter: instance.isActive({ textAlign: "center" }),
      alignRight: instance.isActive({ textAlign: "right" }),
      alignJustify: instance.isActive({ textAlign: "justify" }),
      link: instance.isActive("link"),
      currentHref: (instance.getAttributes("link").href as string | undefined) ?? "",
      canUndo: instance.can().chain().focus().undo().run(),
      canRedo: instance.can().chain().focus().redo().run(),
    }),
  });

  const handleHeadingChange = (nextValue: string) => {
    const chain = editor.chain().focus();
    if (nextValue === "h1") {
      chain.setHeading({ level: 1 }).run();
    } else if (nextValue === "h2") {
      chain.setHeading({ level: 2 }).run();
    } else if (nextValue === "h3") {
      chain.setHeading({ level: 3 }).run();
    } else {
      chain.setParagraph().run();
    }
  };

  const handleLinkOpenChange = (open: boolean) => {
    if (open) {
      const { from, to } = editor.state.selection;
      savedSelectionRef.current = { from, to };
      setLinkUrl(state.currentHref);
      setLinkError(null);
    }
    setLinkOpen(open);
  };

  const applyLink = () => {
    const trimmed = linkUrl.trim();
    const saved = savedSelectionRef.current;

    if (!trimmed) {
      const chain = editor.chain().focus();
      if (saved) chain.setTextSelection(saved);
      chain.extendMarkRange("link").unsetLink().run();
      setLinkError(null);
      setLinkOpen(false);
      return;
    }

    const normalized = normalizeLinkUrl(trimmed);
    if (!normalized) {
      setLinkError("Enter a valid http(s), mailto:, or tel: link.");
      return;
    }

    const chain = editor.chain().focus();
    if (saved) {
      chain.setTextSelection(saved);
    }

    const hasSelection = saved ? saved.from !== saved.to : !editor.state.selection.empty;
    if (hasSelection || state.link) {
      chain.extendMarkRange("link").setLink({ href: normalized }).run();
    } else {
      chain
        .insertContent({
          type: "text",
          text: trimmed,
          marks: [{ type: "link", attrs: { href: normalized } }],
        })
        .run();
    }

    setLinkError(null);
    setLinkOpen(false);
  };

  const removeLink = () => {
    const saved = savedSelectionRef.current;
    const chain = editor.chain().focus();
    if (saved) chain.setTextSelection(saved);
    chain.extendMarkRange("link").unsetLink().run();
    setLinkUrl("");
    setLinkError(null);
    setLinkOpen(false);
  };

  return (
    <div
      role="toolbar"
      aria-label="Text formatting toolbar"
      className="flex flex-wrap items-center gap-0.5 border-b border-slate-200 bg-slate-50/90 px-2 py-1.5"
    >
      <select
        aria-label="Text style"
        title="Text style"
        disabled={disabled}
        value={state.heading}
        onChange={(event) => handleHeadingChange(event.target.value)}
        className="h-7 max-w-[7.25rem] border border-slate-200 bg-white px-1.5 text-xs font-medium text-slate-700 outline-none transition-colors hover:border-slate-300 focus:border-brand-blue disabled:cursor-not-allowed disabled:opacity-50"
      >
        <option value="p">Normal</option>
        <option value="h1">Heading 1</option>
        <option value="h2">Heading 2</option>
        <option value="h3">Heading 3</option>
      </select>

      <ToolbarDivider />

      <ToolbarButton
        label="Bold (Ctrl+B)"
        active={state.bold}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        label="Italic (Ctrl+I)"
        active={state.italic}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        label="Underline (Ctrl+U)"
        active={state.underline}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <Underline className="size-3.5" />
      </ToolbarButton>

      <ToolbarDivider />

      <ToolbarButton
        label="Bullet list"
        active={state.bulletList}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <List className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        label="Numbered list"
        active={state.orderedList}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <ListOrdered className="size-3.5" />
      </ToolbarButton>

      <ToolbarDivider />

      <ToolbarButton
        label="Align left"
        active={state.alignLeft}
        disabled={disabled}
        onClick={() => editor.chain().focus().setTextAlign("left").run()}
      >
        <AlignLeft className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        label="Align center"
        active={state.alignCenter}
        disabled={disabled}
        onClick={() => editor.chain().focus().setTextAlign("center").run()}
      >
        <AlignCenter className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        label="Align right"
        active={state.alignRight}
        disabled={disabled}
        onClick={() => editor.chain().focus().setTextAlign("right").run()}
      >
        <AlignRight className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        label="Justify"
        active={state.alignJustify}
        disabled={disabled}
        onClick={() => editor.chain().focus().setTextAlign("justify").run()}
      >
        <AlignJustify className="size-3.5" />
      </ToolbarButton>

      <ToolbarDivider />

      <Popover open={linkOpen} onOpenChange={handleLinkOpenChange}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={state.link ? "Edit link" : "Insert link"}
            aria-pressed={state.link}
            title={state.link ? "Edit link" : "Insert link"}
            disabled={disabled}
            className={cn(
              "inline-flex size-7 shrink-0 items-center justify-center border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/30 disabled:pointer-events-none disabled:opacity-40",
              state.link
                ? "border-brand-blue/30 bg-blue-50 text-brand-blue"
                : "border-transparent text-slate-600 hover:bg-slate-200/70 hover:text-slate-900",
            )}
          >
            <Link2 className="size-3.5" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="z-[60] w-72 border border-slate-200 bg-white p-3 shadow-xl"
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.stopPropagation();
              applyLink();
            }
          }}
        >
          <div className="space-y-2.5">
            <label
              htmlFor={linkInputId}
              className="block text-xs font-semibold text-slate-700"
            >
              Link URL
            </label>
            <Input
              id={linkInputId}
              type="url"
              value={linkUrl}
              onChange={(event) => {
                setLinkUrl(event.target.value);
                if (linkError) setLinkError(null);
              }}
              placeholder="https://example.com"
              className="h-9 text-xs"
              autoFocus
            />
            {linkError && (
              <p role="alert" className="text-xs text-red-600">
                {linkError}
              </p>
            )}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              {state.link ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={removeLink}
                  className="gap-1 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  <Unlink className="size-3.5" />
                  Remove
                </Button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setLinkOpen(false)}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={applyLink}
                  className="bg-brand-blue text-xs text-white hover:bg-[#0662ad]"
                >
                  Apply
                </Button>
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      <ToolbarDivider />

      <ToolbarButton
        label="Undo (Ctrl+Z)"
        disabled={disabled || !state.canUndo}
        onClick={() => editor.chain().focus().undo().run()}
      >
        <Undo2 className="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        label="Redo (Ctrl+Y)"
        disabled={disabled || !state.canRedo}
        onClick={() => editor.chain().focus().redo().run()}
      >
        <Redo2 className="size-3.5" />
      </ToolbarButton>
    </div>
  );
}

export default function RichTextEditor({
  id,
  value,
  onChange,
  placeholder = "Write an update or capture an important detail...",
  disabled = false,
  ariaLabel = "Note editor",
  minHeightClassName = "min-h-28",
  maxCharacters,
  className,
  autoFocus = false,
}: RichTextEditorProps) {
  const [initialHtml] = useState(() => richTextToEditableHtml(value));
  const lastEmittedRef = useRef<string>(initialHtml);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    autofocus: autoFocus ? "end" : false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        underline: {},
        link: {
          openOnClick: false,
          autolink: true,
          linkOnPaste: true,
          defaultProtocol: "https",
          HTMLAttributes: {
            rel: "noopener noreferrer nofollow",
            target: "_blank",
          },
          isAllowedUri: (url, ctx) =>
            ctx.defaultValidate(url) &&
            !/^(?:javascript|vbscript|data|file|blob):/i.test(url.trim()) &&
            Boolean(normalizeLinkUrl(url)),
        },
      }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: initialHtml,
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": ariaLabel,
        class: cn(
          "rich-text-content w-full px-3 py-2.5 text-sm leading-6 text-slate-900 focus:outline-none",
          minHeightClassName,
        ),
      },
    },
    onUpdate: ({ editor: instance }) => {
      const html = instance.getHTML();
      const nextValue = isRichTextEmpty(html) ? "" : html;
      lastEmittedRef.current = nextValue;
      onChangeRef.current(nextValue);
    },
  });

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (editor.options.editable !== !disabled) {
      // Pass emitUpdate=false so toggling disabled during submit never fires
      // a stale onUpdate that overwrites a parent form reset (e.g. setContent("")).
      editor.setEditable(!disabled, false);
    }
  }, [editor, disabled]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const normalizedIncoming = richTextToEditableHtml(value);
    const normalizedLast = richTextToEditableHtml(lastEmittedRef.current);
    if (value === lastEmittedRef.current || normalizedIncoming === normalizedLast) {
      return;
    }
    lastEmittedRef.current = normalizedIncoming;
    editor.commands.setContent(normalizedIncoming, { emitUpdate: false });
  }, [editor, value]);

  const plainLength = useMemo(
    () => (maxCharacters ? richTextToPlainText(value).length : 0),
    [value, maxCharacters],
  );
  const isOverLimit = Boolean(maxCharacters && plainLength > maxCharacters);

  return (
    <div
      className={cn(
        "overflow-hidden border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors focus-within:border-brand-blue focus-within:ring-2 focus-within:ring-brand-blue/15",
        isOverLimit && "border-red-400 focus-within:border-red-500 focus-within:ring-red-100",
        disabled && "bg-slate-50 opacity-80",
        className,
      )}
    >
      {editor ? (
        <>
          <EditorToolbar editor={editor} disabled={disabled} />
          <EditorContent editor={editor} />
        </>
      ) : (
        <>
          <div
            aria-hidden="true"
            className="h-10 border-b border-slate-200 bg-slate-50/90 px-2 py-1.5"
          />
          <div
            aria-hidden="true"
            className={cn("px-3 py-2.5 text-sm text-slate-400", minHeightClassName)}
          >
            {placeholder}
          </div>
        </>
      )}
      {maxCharacters !== undefined && (
        <div
          aria-live="polite"
          className={cn(
            "flex items-center justify-end border-t border-slate-100 px-3 py-1 text-[11px]",
            isOverLimit ? "font-semibold text-red-600" : "text-slate-400",
          )}
        >
          {plainLength} / {maxCharacters}
        </div>
      )}
    </div>
  );
}
