"use client";

import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";
import { Video } from "lucide-react";
import { Input } from "@/components/ui/input";
import { validateMeetingLink } from "@/lib/follow-ups/meeting-link";

/** The "Meeting link" input shown while a follow-up's type is Meeting. */
export default function MeetingLinkField<T extends FieldValues>({ control, name }: { control: Control<T>; name: Path<T> }) {
  return (
    <Controller
      control={control}
      name={name}
      // Removed from the form (and its validation) as soon as the type is no longer a meeting; the text is kept.
      shouldUnregister={false}
      rules={{ validate: (value) => validateMeetingLink(value as string) }}
      render={({ field, fieldState }) => (
        <div>
          <label htmlFor="follow-up-meeting-link" className="mb-1.5 block text-xs font-semibold text-[#475569]">
            Meeting link <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <div className="relative">
            <Video className="pointer-events-none absolute left-3 top-3 size-4 text-[#94a3b8]" aria-hidden />
            <Input
              id="follow-up-meeting-link"
              // Plain text: the browser's own "url" check would flag an address typed without https://.
              type="text"
              inputMode="url"
              autoComplete="off"
              placeholder="https://meet.google.com/..."
              className="h-10 w-full pl-9 text-xs font-medium"
              aria-invalid={Boolean(fieldState.error)}
              {...field}
              value={(field.value as string) ?? ""}
            />
          </div>
          {fieldState.error ? (
            <p role="alert" className="mt-1 text-xs text-red-600">{fieldState.error.message}</p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">Google Meet, Zoom or Teams. It adds a join button to the follow-up.</p>
          )}
        </div>
      )}
    />
  );
}
