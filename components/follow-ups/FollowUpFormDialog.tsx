"use client";

import { useBusinessQuery } from "@/hooks/use-businesses";
import { isFollowUpReadOnly } from "@/lib/follow-ups/actions";
import { isRecordInactive } from "@/lib/records/activity";
import { toFollowUpUpdatePayload } from "@/lib/follow-ups/update-payload";

import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";
import AssigneeAutocomplete from "@/components/common/AssigneeAutocomplete";
import DateTimePicker from "@/components/common/DateTimePicker";
import FollowUpReminderSelect from "@/components/common/FollowUpReminderSelect";
import FollowUpTypeSelect from "@/components/common/FollowUpTypeSelect";
import FollowUpAutocomplete from "@/components/follow-ups/FollowUpAutocomplete";
import MeetingLinkField from "@/components/follow-ups/MeetingLinkField";
import { meetingLinkChange, toMeetingLink, usesMeetingLink } from "@/lib/follow-ups/meeting-link";
import { confirmMeetingLink, meetingLinkErrorMessage } from "@/components/follow-ups/meeting-link-feedback";
import SaveButton from "@/components/common/SaveButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import TagSelectionField from "@/components/tags/TagSelectionField";
import { useCreateFollowUp, useUpdateFollowUp } from "@/hooks/use-follow-ups";
import {
  fromDateTimeLocalValue,
  toDateTimeLocalValue,
  validateFutureDateTime,
  validateEditedDateTime,
} from "@/lib/forms/date-time";
import { minutesToReminder, parseReminderToMinutes } from "@/lib/follow-ups/api";
import {
  FOLLOW_UP_REMINDER_OPTIONS,
  type FollowUpItem,
  type FollowUpOption,
  type FollowUpType,
} from "@/types/follow-up";

interface FollowUpFormDialogProps {
  mode: "create" | "edit";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialBusiness?: FollowUpOption;
  initialScheduledAt?: string;
  followUp?: FollowUpItem;
}

interface FormValues {
  business: FollowUpOption | null;
  assignee: FollowUpOption | null;
  scheduledAt: string;
  type: FollowUpType | "";
  reminder: string;
  tagIds: string[];
  meetingLink: string;
}

const emptyValues: FormValues = {
  business: null,
  assignee: null,
  scheduledAt: "",
  type: "",
  reminder: "",
  tagIds: [],
  meetingLink: "",
};

function getDefaultValues(
  mode: "create" | "edit",
  initialBusiness?: FollowUpOption,
  followUp?: FollowUpItem,
  initialScheduledAt?: string,
): FormValues {
  if (mode === "edit" && followUp) {
    return {
      business: { id: followUp.businessId, label: followUp.businessName },
      assignee: followUp.assignedToId
        ? { id: followUp.assignedToId, label: followUp.assignedToName }
        : null,
      scheduledAt: toDateTimeLocalValue(followUp.scheduledAt),
      type: (followUp.type as FollowUpType) || "CALL",
      reminder: followUp.reminder ?? minutesToReminder(followUp.reminderInMinutes) ?? "",
      tagIds: followUp.tagIds?.length ? followUp.tagIds : followUp.tags?.map((tag) => tag.id) ?? [],
      meetingLink: followUp.meetingLink ?? "",
    };
  }
  return {
    ...emptyValues,
    business: initialBusiness ?? null,
    scheduledAt: initialScheduledAt
      ? toDateTimeLocalValue(initialScheduledAt)
      : "",
  };
}

export default function FollowUpFormDialog({
  mode,
  open,
  onOpenChange,
  initialBusiness,
  initialScheduledAt,
  followUp,
}: FollowUpFormDialogProps) {
  const createMutation = useCreateFollowUp();
  const updateMutation = useUpdateFollowUp();
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: getDefaultValues(mode, initialBusiness, followUp, initialScheduledAt),
    mode: "onChange",
  });

  const selectedBusiness = useWatch({ control, name: "business" });
  const selectedTagIds = useWatch({ control, name: "tagIds" }) ?? [];
  const selectedType = useWatch({ control, name: "type" });
  const businessQuery = useBusinessQuery(open ? followUp?.businessId ?? initialBusiness?.id ?? selectedBusiness?.id : undefined);
  const inactiveSelection = isRecordInactive(businessQuery.data) || Boolean(followUp && isFollowUpReadOnly(followUp));
  const readOnly = !businessQuery.data || inactiveSelection;

  useEffect(() => {
    if (open) reset(getDefaultValues(mode, initialBusiness, followUp, initialScheduledAt));
  }, [mode, open, initialBusiness, initialScheduledAt, followUp, reset]);

  const submit = async (values: FormValues) => {
    if (readOnly) { toast.error("Select an active lead before saving a follow-up."); return; }
    const scheduledAt = fromDateTimeLocalValue(values.scheduledAt);
    const business = mode === "edit"
      ? followUp && { id: followUp.businessId, label: followUp.businessName }
      : initialBusiness ?? values.business;

    if (!scheduledAt || !business?.id || !values.assignee?.id || !values.type) {
      return;
    }

    try {
      if (mode === "edit") {
        if (!followUp) return;
        const updates = toFollowUpUpdatePayload({
          assignedTo: values.assignee.id,
          type: values.type,
          reminderInMinutes: parseReminderToMinutes(values.reminder) ?? 0,
          scheduledAt: values.scheduledAt,
        }, {
          assignedTo: followUp.assignedToId ?? "",
          type: followUp.type,
          scheduledAt: followUp.scheduledAt,
          reminderInMinutes: followUp.reminderInMinutes ?? parseReminderToMinutes(followUp.reminder) ?? 0,
        });
        const originalTagIds = followUp.tagIds?.length ? followUp.tagIds : (followUp.tags ?? []).map((tag) => tag.id);
        const tagsChanged = JSON.stringify([...values.tagIds].sort()) !== JSON.stringify([...originalTagIds].sort());
        const meetingLink = meetingLinkChange(values.type, values.meetingLink, followUp.meetingLink);
        if (Object.keys(updates).length || tagsChanged || meetingLink !== undefined) await updateMutation.mutateAsync({ id: followUp.id, ...updates, tagIds: tagsChanged ? values.tagIds : undefined, meetingLink, highlightScheduledAt: scheduledAt });
        toast.success("Follow-up updated successfully.");
        if (meetingLink !== undefined) void confirmMeetingLink(followUp.id, meetingLink);
      } else {
        const meetingLink = usesMeetingLink(values.type) ? toMeetingLink(values.meetingLink) : "";
        const created = await createMutation.mutateAsync({
          meetingLink: meetingLink || undefined,
          businessId: business.id,
          assignedTo: values.assignee.id,
          type: values.type,
          scheduledAt,
          reminder: values.reminder || undefined,
          tagIds: values.tagIds,
        });
        toast.success("Follow-up created successfully.");
        if (meetingLink) void confirmMeetingLink(created.id, meetingLink);
      }
      onOpenChange(false);
      reset(getDefaultValues(mode, initialBusiness, followUp, initialScheduledAt));
    } catch (error: unknown) {
      toast.error(meetingLinkErrorMessage(error));
    }
  };

  const isPending =
    isSubmitting || createMutation.isPending || updateMutation.isPending;
  const isEdit = mode === "edit";

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#0f172a]/35 backdrop-blur-[2px]" />
        <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-slate-200 bg-white shadow-2xl outline-none">
          <header className="sticky top-0 z-10 mb-5 flex items-start justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-6">
            <div>
              <DialogPrimitive.Title className="text-lg font-bold text-[#0f172a]">
                {isEdit ? "Edit follow-up" : "Add Follow-up"}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-1 text-xs text-[#64748b]">
                {isEdit
                  ? "Update the schedule, assignee, and reminder."
                  : "Schedule the next touchpoint for a lead."}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="Close dialog"
                className="border border-transparent p-1.5 text-[#64748b] hover:border-slate-200 hover:bg-[#f1f5f9]"
              >
                <X className="size-4" />
              </button>
            </DialogPrimitive.Close>
          </header>
          {inactiveSelection && <p role="status" className="mx-5 mb-4 border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">This lead is inactive. Activate it from lead details before making changes.</p>}
          {!inactiveSelection && <form onSubmit={handleSubmit(submit)} noValidate className="space-y-5 px-5 sm:px-6">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#475569]">
                Lead {!isEdit && !initialBusiness && <span className="text-red-500">*</span>}
              </label>
              {isEdit || initialBusiness ? (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-3 size-4 text-[#94a3b8]" />
                  <Input
                    readOnly
                    tabIndex={-1}
                    value={isEdit ? followUp?.businessName ?? "" : initialBusiness?.label ?? ""}
                    className="h-10 w-full cursor-not-allowed border-[#e2e8f0] bg-[#f8fafc] pl-9 text-xs font-medium text-[#0f172a] select-none focus-visible:ring-0"
                  />
                </div>
              ) : (
                <>
                  <Controller
                    control={control}
                    name="business"
                    rules={{ validate: (value) => Boolean(value?.id) || "Lead is required." }}
                    render={({ field }) => (
                      <FollowUpAutocomplete
                        kind="business"
                        value={field.value?.id}
                        label={field.value?.label}
                        onChange={(option) => field.onChange(option ?? null)}
                        placeholder="Select lead"
                        invalid={Boolean(errors.business)}
                      />
                    )}
                  />
                  {errors.business && <p role="alert" className="mt-1 text-xs text-red-600">{errors.business.message}</p>}
                </>
              )}
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#475569]">
                  Date &amp; Time <span className="text-red-500">*</span>
                </label>
                <Controller
                  control={control}
                  name="scheduledAt"
                  rules={{
                    required: "Follow-up date and time is required.",
                    validate: (value) => mode === "edit" ? validateEditedDateTime(value, followUp?.scheduledAt) : validateFutureDateTime(value),
                  }}
                  render={({ field }) => (
                    <DateTimePicker
                      value={field.value}
                      onChange={field.onChange}
                      minDate={new Date()}
                      invalid={Boolean(errors.scheduledAt)}
                    />
                  )}
                />
                {errors.scheduledAt && <p role="alert" className="mt-1 text-xs text-red-600">{errors.scheduledAt.message}</p>}
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#475569]">
                  Assigned to <span className="text-red-500">*</span>
                </label>
                <Controller
                  control={control}
                  name="assignee"
                  rules={{ validate: (value) => Boolean(value?.id) || "Assignee is required." }}
                  render={({ field }) => (
                    <AssigneeAutocomplete
                      value={field.value?.id}
                      label={field.value?.label}
                      onChange={(option) => field.onChange(option ?? null)}
                      invalid={Boolean(errors.assignee)}
                    />
                  )}
                />
                {errors.assignee && <p role="alert" className="mt-1 text-xs text-red-600">{errors.assignee.message}</p>}
              </div>
            </div>
            <div><label className="mb-1.5 block text-xs font-semibold text-[#475569]">Tags <span className="font-normal text-slate-400">(optional)</span></label><TagSelectionField entity="FOLLOW_UP" value={selectedTagIds} onChange={(tagIds) => setValue("tagIds", tagIds, { shouldDirty: true })} /></div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#475569]">
                  Type <span className="text-red-500">*</span>
                </label>
                <Controller
                  control={control}
                  name="type"
                  rules={{ required: "Follow-up type is required." }}
                  render={({ field }) => (
                    <FollowUpTypeSelect
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Select type"
                      invalid={Boolean(errors.type)}
                    />
                  )}
                />
                {errors.type && <p role="alert" className="mt-1 text-xs text-red-600">{errors.type.message}</p>}
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#475569]">Reminder</label>
                <Controller
                  control={control}
                  name="reminder"
                  render={({ field }) => (
                    <FollowUpReminderSelect
                      value={field.value || "none"}
                      options={FOLLOW_UP_REMINDER_OPTIONS.map((option) => ({ value: option, label: option }))}
                      emptyOption={{ value: "none", label: "No reminder" }}
                      placeholder="No reminder"
                      showIcon
                      onChange={(value) => field.onChange(value === "none" ? "" : value)}
                    />
                  )}
                />
              </div>
            </div>
            {usesMeetingLink(selectedType) && <MeetingLinkField control={control} name="meetingLink" />}
            <footer className="sticky bottom-0 z-10 -mx-5 flex flex-col-reverse justify-end gap-2 border-t border-slate-200 bg-white px-5 py-4 sm:-mx-6 sm:flex-row sm:px-6">
              <DialogPrimitive.Close asChild>
                <Button type="button" variant="outline">Cancel</Button>
              </DialogPrimitive.Close>
              <SaveButton type="submit" disabled={isPending || readOnly}>
                {isPending ? (
                  <><Loader2 className="mr-2 size-4 animate-spin" />{isEdit ? "Saving..." : "Adding..."}</>
                ) : isEdit ? "Save changes" : "Add Follow-up"}
              </SaveButton>
            </footer>
          </form>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
