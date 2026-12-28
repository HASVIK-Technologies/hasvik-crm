"use client";

import { useState } from "react";
import { FileText, Loader2, Pencil } from "lucide-react";
import OutlinedButton from "@/components/common/OutlinedButton";
import SaveButton from "@/components/common/SaveButton";
import { Textarea } from "@/components/ui/textarea";
import { useUpdateBusinessDescription } from "@/hooks/use-businesses";

interface InlineDescriptionProps {
  businessId: string;
  description: string;
  editable: boolean;
}

/** The lead's description, editable in place on the details page. */
export default function InlineDescription({ businessId, description, editable }: InlineDescriptionProps) {
  const mutation = useUpdateBusinessDescription();
  // null while reading; the text being typed while editing.
  const [draft, setDraft] = useState<string | null>(null);
  const editing = editable && draft !== null;
  const unchanged = (draft ?? "").trim() === description.trim();

  const save = async () => {
    if (draft === null || unchanged || mutation.isPending) return;
    try {
      await mutation.mutateAsync({ id: businessId, description: draft.trim() });
      setDraft(null);
    } catch {
      // The error is already shown; keep the editor open so nothing typed is lost.
    }
  };

  return (
    <div className="flex items-start gap-3 border-t border-slate-100 px-5 py-4 sm:px-7">
      <FileText className="mt-0.5 size-4 shrink-0 text-slate-400" />
      <div className="min-w-0 flex-1">
        <div className="flex min-h-7 items-center justify-between gap-3">
          <p id="lead-description-label" className="text-xs font-medium text-slate-500">Description</p>
          {editable && !editing && (
            <OutlinedButton size="sm" className="h-7 gap-1.5 px-2.5 text-xs" onClick={() => setDraft(description)}>
              <Pencil className="size-3" /> {description ? "Edit description" : "Add description"}
            </OutlinedButton>
          )}
        </div>

        {editing ? (
          <form
            className="mt-2"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <Textarea
              autoFocus
              rows={4}
              value={draft}
              disabled={mutation.isPending}
              aria-labelledby="lead-description-label"
              placeholder="Enter a short description..."
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setDraft(null);
                if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault();
                  void save();
                }
              }}
            />
            <div className="mt-2 flex flex-col-reverse justify-end gap-2 sm:flex-row">
              <OutlinedButton type="button" className="h-10" disabled={mutation.isPending} onClick={() => setDraft(null)}>
                Cancel
              </OutlinedButton>
              <SaveButton type="submit" disabled={unchanged || mutation.isPending}>
                {mutation.isPending ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="size-4 animate-spin" /> Saving...
                  </span>
                ) : (
                  "Save description"
                )}
              </SaveButton>
            </div>
          </form>
        ) : (
          <p className="mt-1 whitespace-pre-line break-words text-sm leading-6 text-slate-700">
            {description || "-"}
          </p>
        )}
      </div>
    </div>
  );
}
