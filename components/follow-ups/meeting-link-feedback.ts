import axios from "axios";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/lib/api/api-error";
import { wasMeetingLinkKept } from "@/lib/follow-ups/api";
import { isUnsupportedMeetingLinkError } from "@/lib/follow-ups/meeting-link";

/** Warns, after a successful save, if the server did not keep the meeting link. */
export async function confirmMeetingLink(followUpId: string, link: string) {
  if (await wasMeetingLinkKept(followUpId, link)) return;
  toast.warning("The follow-up was saved, but the meeting link was not.", {
    description: "The server does not store meeting links yet. Keep the link in a note for now.",
    duration: 10_000,
  });
}

/** A clearer message when the server rejects the save because of the link field. */
export function meetingLinkErrorMessage(error: unknown) {
  // Validation details arrive as a list that the general message hides, so look at the raw response too.
  const raw = axios.isAxiosError(error) ? JSON.stringify(error.response?.data ?? "") : "";
  return isUnsupportedMeetingLinkError(raw)
    ? "The server does not accept meeting links yet. Clear the Meeting link to save this follow-up."
    : getApiErrorMessage(error);
}
