"use client";

import { Loader2 } from "lucide-react";
import AssigneeAutocomplete from "@/components/common/AssigneeAutocomplete";
import { useAssignBusiness } from "@/hooks/use-businesses";
import type { BusinessItem } from "@/types/business";

/** Reassigns the lead's owner straight from the details page; choosing a person saves it. */
export default function InlineAssignee({ business }: { business: BusinessItem }) {
  const mutation = useAssignBusiness();
  // While saving, show the person just picked rather than the old owner.
  const pending = mutation.isPending ? mutation.variables : undefined;
  const assigneeId = pending?.assigneeId ?? business.assignedToId ?? "";
  const assigneeName = assigneeId
    ? pending?.assigneeName ?? business.assignedToName ?? business.assignedTo ?? ""
    : "";

  return (
    <div className="mt-1 max-w-64">
      <AssigneeAutocomplete
        value={assigneeId}
        label={assigneeName}
        clearable={false}
        disabled={mutation.isPending}
        onChange={(option) => {
          if (!option || option.id === business.assignedToId) return;
          // The mutation shows its own success and error messages.
          mutation.mutate({ id: business.id, assigneeId: option.id, assigneeName: option.label });
        }}
      />
      {mutation.isPending && (
        <p role="status" className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
          <Loader2 className="size-3 animate-spin" /> Saving...
        </p>
      )}
    </div>
  );
}
