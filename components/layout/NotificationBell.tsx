"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellRing, Building2, CalendarCheck2, CheckCheck, ChevronLeft, ChevronRight, RefreshCw, X } from "lucide-react";
import { onMessage } from "firebase/messaging";
import { toast } from "sonner";
import PlainButton from "@/components/common/PlainButton";
import { apiClient } from "@/lib/api/api-client";
import { groupByDay, leadWording, notificationKind, notificationTarget, relativeTime, type NotificationKind } from "@/lib/notifications/format";
import { disablePush, enablePush, messagingInstance } from "@/lib/push";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";

type Item = { _id: string; title: string; body: string; isRead: boolean; actionUrl?: string; businessName?: string; templateCode?: string; createdAt?: string };
type Inbox = { items: Item[]; unread: number };
type PushState = "on" | "off" | "blocked" | "unsupported";

const PAGE_SIZE = 20;
const KIND = {
  "follow-up": { icon: CalendarCheck2, tile: "bg-brand-green/10 text-brand-green-strong" },
  lead: { icon: Building2, tile: "bg-brand-blue/10 text-brand-blue" },
  general: { icon: Bell, tile: "bg-slate-100 text-slate-500" },
} satisfies Record<NotificationKind, { icon: typeof Bell; tile: string }>;

function readPushState(): PushState {
  if (typeof Notification === "undefined") return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  return Notification.permission === "granted" && localStorage.getItem("hasvik-push-device") ? "on" : "off";
}

const PUSH_TEXT: Record<PushState, string> = {
  on: "On for this device",
  off: "Get alerts even when the CRM is closed",
  blocked: "Blocked in your browser settings",
  unsupported: "Not supported by this browser",
};

export default function NotificationBell() {
  const user = useAuthStore((state) => state.user);
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [deviceBusy, setDeviceBusy] = useState(false);
  const [push, setPush] = useState<PushState>("off");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const qc = useQueryClient();
  const router = useRouter();
  const key = ["push-inbox", user?.tenantId, user?.userId];
  const enabled = process.env.NEXT_PUBLIC_PUSH_NOTIFICATION_ENABLED === "true" && !!user?.tenantId && !!user?.userId;
  const q = useQuery({
    queryKey: [...key, page],
    queryFn: async () => (await apiClient.get<Inbox>("/notifications/list", { params: { page } })).data,
    enabled,
    refetchInterval: 30000,
  });

  useEffect(() => {
    if (!enabled) return;
    let stop = false;
    let unsubscribe: (() => void) | undefined;
    void messagingInstance()
      .then((messaging) => {
        if (!stop) unsubscribe = onMessage(messaging, () => {
          void qc.invalidateQueries({ queryKey: ["push-inbox"] });
          toast.info("New CRM notification");
        });
      })
      .catch(() => {});
    return () => { stop = true; unsubscribe?.(); };
  }, [enabled, qc]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);

  if (!enabled) return null;

  const unread = q.data?.unread ?? 0;
  const items = q.data?.items ?? [];
  const hasNext = items.length >= PAGE_SIZE && page < 1000;

  const toggle = () => {
    setOpen(!open);
    if (!open) {
      setPage(1);
      setPush(readPushState());
      void qc.invalidateQueries({ queryKey: key });
    }
  };
  const markRead = async (id?: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await apiClient.patch(id ? `/notifications/${encodeURIComponent(id)}/read` : "/notifications/read-all", {});
      await qc.invalidateQueries({ queryKey: key });
    } catch {
      toast.error("Unable to update notification");
    } finally {
      setBusy(false);
    }
  };
  const openItem = (item: Item) => {
    if (!item.isRead) void markRead(item._id);
    const target = notificationTarget(item.actionUrl);
    if (target) {
      setOpen(false);
      router.push(target);
    }
  };
  const togglePush = async () => {
    const enable = push !== "on";
    setDeviceBusy(true);
    try {
      await (enable ? enablePush() : disablePush());
      toast.success(enable ? "Push enabled" : "Push disabled");
    } catch {
      toast.error("Unable to update push settings");
    } finally {
      setPush(readPushState());
      setDeviceBusy(false);
    }
  };

  return (
    <div ref={root} className="relative">
      <PlainButton
        ref={trigger}
        size="icon"
        aria-label={`Notifications, ${unread} unread`}
        aria-expanded={open}
        onClick={toggle}
        className={cn("relative size-10 text-slate-600 hover:bg-slate-100 hover:text-[#102b46]", open && "bg-slate-100 text-[#102b46]")}
      >
        <Bell className="size-5" aria-hidden />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-white bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </PlainButton>

      {open && (
        <section
          aria-label="Notifications"
          className="fixed inset-x-2 top-16 z-[60] flex max-h-[calc(100dvh-4.5rem)] flex-col border border-slate-200 bg-white text-left shadow-[0_16px_40px_rgba(15,23,42,0.18)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+0.5rem)] sm:max-h-[min(36rem,80dvh)] sm:w-[24rem]"
        >
          <header className="flex items-center justify-between gap-3 border-b border-slate-200 border-t-2 border-t-brand-blue px-4 py-3">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#102b46]">
              Notifications
              {unread > 0 && <span className="rounded-full bg-brand-blue/10 px-2 py-0.5 text-[11px] font-semibold text-brand-blue">{unread} new</span>}
            </h2>
            <div className="flex items-center">
              <PlainButton size="icon-sm" aria-label="Refresh notifications" title="Refresh" disabled={q.isFetching} onClick={() => void q.refetch()} className="text-slate-500">
                <RefreshCw className={cn("size-4", q.isFetching && "animate-spin")} />
              </PlainButton>
              <PlainButton size="icon-sm" aria-label="Close notifications" title="Close" onClick={() => { setOpen(false); trigger.current?.focus(); }} className="text-slate-500">
                <X className="size-4" />
              </PlainButton>
            </div>
          </header>

          {unread > 0 && (
            <div className="flex justify-end border-b border-slate-100 px-3 py-1">
              <PlainButton size="sm" disabled={busy} onClick={() => void markRead()} className="h-7 gap-1.5 px-2 text-xs font-semibold text-brand-blue hover:text-brand-blue">
                <CheckCheck className="size-3.5" /> Mark all as read
              </PlainButton>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-busy={q.isFetching}>
            {q.isPending ? (
              <div role="status" aria-label="Loading notifications" className="divide-y divide-slate-100">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="flex animate-pulse gap-3 px-4 py-3.5">
                    <div className="size-9 shrink-0 bg-slate-100" />
                    <div className="flex-1 space-y-2 py-1"><div className="h-3 w-2/3 bg-slate-100" /><div className="h-3 w-full bg-slate-100" /></div>
                  </div>
                ))}
              </div>
            ) : q.isError ? (
              <div className="px-6 py-10 text-center text-sm text-slate-500">
                <p>Unable to load notifications.</p>
                <button type="button" onClick={() => void q.refetch()} className="mt-2 font-semibold text-brand-blue underline underline-offset-2">Try again</button>
              </div>
            ) : !items.length ? (
              <div className="flex flex-col items-center px-6 py-10 text-center">
                <span className="grid size-12 place-items-center bg-brand-green/10 text-brand-green-strong"><CheckCheck className="size-6" aria-hidden /></span>
                <p className="mt-3 text-sm font-semibold text-[#102b46]">{page > 1 ? "Nothing more to show" : "You're all caught up"}</p>
                <p className="mt-1 text-xs text-slate-500">New leads and follow-up reminders will appear here.</p>
              </div>
            ) : (
              groupByDay(items).map((group) => (
                <div key={group.label}>
                  <h3 className="sticky top-0 z-10 border-b border-slate-100 bg-[#f8fafc] px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">{group.label}</h3>
                  <ul className="divide-y divide-slate-100">
                    {group.items.map((item) => {
                      const { icon: Icon, tile } = KIND[notificationKind(item)];
                      const target = notificationTarget(item.actionUrl);
                      return (
                        <li key={item._id}>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openItem(item)}
                            aria-label={`${leadWording(item.title)}${item.isRead ? ", read" : ", unread"}`}
                            className={cn(
                              "flex w-full items-start gap-3 border-l-2 px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-blue",
                              item.isRead ? "border-l-transparent" : "border-l-brand-blue bg-[#eaf4fc]/60",
                            )}
                          >
                            <span className={cn("grid size-9 shrink-0 place-items-center", tile)}><Icon className="size-4" aria-hidden /></span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-baseline justify-between gap-2">
                                <span className={cn("truncate text-[13px] text-[#102b46]", item.isRead ? "font-semibold" : "font-bold")}>{leadWording(item.title)}</span>
                                {item.createdAt && <time dateTime={item.createdAt} title={new Date(item.createdAt).toLocaleString("en-IN")} className="shrink-0 text-[11px] text-slate-400">{relativeTime(item.createdAt)}</time>}
                              </span>
                              {item.businessName && <span className="mt-0.5 block truncate text-xs font-semibold text-brand-blue">{item.businessName}</span>}
                              <span className="mt-0.5 line-clamp-2 text-xs leading-5 text-slate-500 [overflow-wrap:anywhere]">{leadWording(item.body)}</span>
                            </span>
                            {target && <ChevronRight className="mt-2.5 size-4 shrink-0 text-slate-300" aria-hidden />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            )}
          </div>

          {(page > 1 || hasNext) && (
            <nav aria-label="Notification pages" className="flex items-center justify-between border-t border-slate-200 px-3 py-1.5 text-xs text-slate-500">
              <PlainButton size="sm" disabled={page === 1 || q.isFetching} onClick={() => setPage((p) => p - 1)} className="h-7 gap-1 px-2 text-xs"><ChevronLeft className="size-3.5" /> Newer</PlainButton>
              <span>Page {page}</span>
              <PlainButton size="sm" disabled={!hasNext || q.isFetching} onClick={() => setPage((p) => p + 1)} className="h-7 gap-1 px-2 text-xs">Older <ChevronRight className="size-3.5" /></PlainButton>
            </nav>
          )}

          <footer className="flex items-center gap-3 border-t border-slate-200 bg-[#f8fafc] px-4 py-2.5">
            <BellRing className={cn("size-4 shrink-0", push === "on" ? "text-brand-green-strong" : "text-slate-400")} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#102b46]">Browser notifications</p>
              <p className="text-[11px] text-slate-500">{PUSH_TEXT[push]}</p>
            </div>
            {(push === "on" || push === "off") && (
              <button
                type="button"
                role="switch"
                aria-checked={push === "on"}
                aria-label="Browser notifications"
                disabled={deviceBusy}
                onClick={() => void togglePush()}
                className="shrink-0 disabled:opacity-50"
              >
                {/* The track is a span: buttons are square throughout the app, a switch is not. */}
                <span className={cn("relative block h-5 w-9 rounded-full transition-colors", push === "on" ? "bg-brand-green" : "bg-slate-300")}>
                  <span className={cn("absolute top-0.5 size-4 rounded-full bg-white shadow transition-all", push === "on" ? "left-[18px]" : "left-0.5")} />
                </span>
              </button>
            )}
          </footer>
        </section>
      )}
    </div>
  );
}
