/** Pure helpers for the notification panel. */

export type NotificationKind = "follow-up" | "lead" | "general";

const RECORD_PATH = /^\/(follow-ups|businesses)\/[a-f0-9]{24}$/i;

/** Only in-app record pages may be opened from a notification. */
export function notificationTarget(actionUrl?: string): string | undefined {
  return actionUrl && RECORD_PATH.test(actionUrl) ? actionUrl : undefined;
}

export function notificationKind(item: { actionUrl?: string; templateCode?: string; title?: string }): NotificationKind {
  const target = notificationTarget(item.actionUrl);
  const text = `${item.templateCode ?? ""} ${item.title ?? ""}`;
  if (target?.startsWith("/follow-ups/") || /follow[\s_-]?up|meeting|reminder/i.test(text)) return "follow-up";
  if (target?.startsWith("/businesses/") || /lead|business/i.test(text)) return "lead";
  return "general";
}

/** The product calls them leads, whatever the server's message says. */
export function leadWording(text: string): string {
  return text.replace(/\bBusiness\b/g, "Lead").replace(/\bbusiness\b/gi, "lead");
}

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** "Just now", "5 min ago", "3 hr ago", "Yesterday", then the date. */
export function relativeTime(value: string | undefined, now = new Date()): string {
  const date = new Date(value ?? "");
  if (Number.isNaN(date.getTime())) return "";
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (days === 0) return `${Math.floor(minutes / 60)} hr ago`;
  if (days === 1) return "Yesterday";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) }).format(date);
}

/** Splits a newest-first list into "Today" and "Earlier", leaving out empty groups. */
export function groupByDay<T extends { createdAt?: string }>(items: readonly T[], now = new Date()) {
  const today = startOfDay(now);
  const isToday = (item: T) => {
    const date = new Date(item.createdAt ?? "");
    return !Number.isNaN(date.getTime()) && startOfDay(date) === today;
  };
  return [
    { label: "Today", items: items.filter(isToday) },
    { label: "Earlier", items: items.filter((item) => !isToday(item)) },
  ].filter((group) => group.items.length);
}
