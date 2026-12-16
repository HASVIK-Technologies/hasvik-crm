import { isValidHttpUrl, normalizeHttpUrl } from "../business/url-validation.ts";

/** Only meetings carry a link. */
export function usesMeetingLink(type: string | undefined | null): boolean {
  return String(type ?? "").toUpperCase() === "MEETING";
}

/** The link as it is saved: trimmed, with https:// added when the person left it out. "" means no link. */
export function toMeetingLink(value: string | undefined | null): string {
  return normalizeHttpUrl(value ?? "");
}

/** The link is optional; anything typed must look like a web address. */
export function validateMeetingLink(value: string | undefined): true | string {
  const text = (value ?? "").trim();
  if (!text) return true;
  return !/\s/.test(text) && isValidHttpUrl(text) ? true : "Enter a valid link, for example https://meet.google.com/abc-defg-hij.";
}

/**
 * What an edit should send: the new link if it changed ("" removes it), otherwise nothing.
 * A follow-up that is no longer a meeting leaves the stored link alone.
 */
export function meetingLinkChange(type: string, value: string, original: string | undefined): string | undefined {
  if (!usesMeetingLink(type)) return undefined;
  const next = toMeetingLink(value);
  return next === toMeetingLink(original) ? undefined : next;
}

/** True when the server refused the request because it does not know the meeting link field. */
export function isUnsupportedMeetingLinkError(message: string): boolean {
  return /meetingLink.*(should not exist|not allowed|unknown|whitelist)/i.test(message);
}
