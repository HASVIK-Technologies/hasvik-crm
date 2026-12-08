"use client";
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, CheckCheck, ChevronLeft, ChevronRight, X, RefreshCw } from 'lucide-react';
import { onMessage } from 'firebase/messaging';
import { apiClient } from '@/lib/api/api-client';
import { enablePush, disablePush, messagingInstance } from '@/lib/push';
import { useAuthStore } from '@/store/auth-store';
import { toast } from 'sonner';
import styles from './NotificationBell.module.css';

type Item = { _id: string; title: string; body: string; isRead: boolean; actionUrl?: string; businessName?: string; templateCode?: string; createdAt?: string };
type Inbox = { items: Item[]; unread: number };
const PAGE_SIZE = 20;
function timestamp(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
export default function NotificationBell() {
  const user = useAuthStore(s => s.user);
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [deviceBusy, setDeviceBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const qc = useQueryClient();
  const router = useRouter();
  const key = ['push-inbox', user?.tenantId, user?.userId];
  const enabled = process.env.NEXT_PUBLIC_PUSH_NOTIFICATION_ENABLED === 'true' && !!user?.tenantId && !!user?.userId;
  const q = useQuery({ queryKey: [...key, page], queryFn: async () => (await apiClient.get<Inbox>('/notifications/list', { params: { page } })).data, enabled, refetchInterval: 30000 });
  useEffect(() => {
    if (!enabled) return;
    let stop = false;
    let unsubscribe: (() => void) | undefined;
    void messagingInstance().then(m => {
      if (!stop) unsubscribe = onMessage(m, () => {
        void qc.invalidateQueries({ queryKey: ['push-inbox'] });
        toast.info('New CRM notification');
      });
    }).catch(() => {});
    return () => { stop = true; unsubscribe?.(); };
  }, [enabled, qc]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  if (!enabled) return null;
  const unread = q.data?.unread ?? 0;
  const read = async (id?: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await apiClient.patch(id ? `/notifications/${encodeURIComponent(id)}/read` : '/notifications/read-all', {});
      await qc.invalidateQueries({ queryKey: key });
    } catch { toast.error('Unable to update notification'); }
    finally { setBusy(false); }
  };
  const openItem = (item: Item) => {
    if (!item.isRead) void read(item._id);
    if (item.actionUrl && /^\/(follow-ups|businesses)\/[a-f0-9]{24}$/i.test(item.actionUrl)) {
      setOpen(false);
      router.push(item.actionUrl);
    }
  };
  const changeDevice = async (enable: boolean) => {
    setDeviceBusy(true);
    try { await (enable ? enablePush() : disablePush()); toast.success(enable ? 'Push enabled' : 'Push disabled'); }
    catch { toast.error('Unable to update push settings'); }
    finally { setDeviceBusy(false); }
  };
  return <div ref={root} className={styles.root}>
    <button ref={trigger} type="button" className={styles.trigger} aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => { setOpen(!open); if (!open) { setPage(1); void qc.invalidateQueries({ queryKey: key }); } }}>
      <Bell size={21} aria-hidden="true" />{unread > 0 && <span className={styles.badge}>{unread > 99 ? '99+' : unread}</span>}
    </button>
    {open && <section className={styles.panel} aria-label="Notifications">
      <header className={styles.header}><div><h2>Notifications</h2><p>{unread ? `${unread} unread notifications` : 'You are all caught up'}</p></div><button type="button" className={styles.iconButton} aria-label="Close notifications" onClick={() => { setOpen(false); trigger.current?.focus(); }}><X size={18}/></button></header>
      <div className={styles.toolbar}><button type="button" disabled={!unread || busy} onClick={() => void read()}><CheckCheck size={16}/> Mark all as read</button><button type="button" aria-label="Refresh notifications" disabled={q.isFetching} onClick={() => void q.refetch()}><RefreshCw size={16}/></button></div>
      <div className={styles.list} aria-busy={q.isFetching}>
        {q.isPending ? <div className={styles.empty}>Loading notifications…</div> : q.isError ? <div className={styles.empty}><p>Unable to load notifications.</p><button type="button" onClick={() => void q.refetch()}>Try again</button></div> : !q.data?.items.length ? <div className={styles.empty}><BellOff size={28}/><strong>No notifications on this page</strong><p>New updates will appear here.</p></div> : q.data.items.map(item => <button type="button" key={item._id} className={`${styles.item} ${!item.isRead ? styles.unread : ''}`} disabled={busy} onClick={() => openItem(item)} aria-label={`${item.title}${item.isRead ? ', read' : ', mark as read'}`}>
          <span className={styles.itemIcon}><Bell size={17}/></span><span className={styles.content}><strong>{item.title.replace(/\bBusiness\b/g, 'Lead')}</strong>{item.businessName && <span className={styles.leadName}>{item.businessName}</span>}<span>{item.body.replace(/\bbusiness\b/gi, 'lead')}</span>{item.createdAt && <time dateTime={item.createdAt}>{timestamp(item.createdAt)}</time>}</span>{!item.isRead && <span className={styles.dot} aria-hidden="true"/>}{item.actionUrl && /^\/(follow-ups|businesses)\/[a-f0-9]{24}$/i.test(item.actionUrl) && <ChevronRight size={16} aria-hidden="true"/>}
        </button>)}
      </div>
      <footer className={styles.footer}><button type="button" disabled={page === 1 || q.isFetching} onClick={() => setPage(p => p - 1)}><ChevronLeft size={16}/> Previous</button><span>Page {page}</span><button type="button" disabled={q.isFetching || (q.data?.items.length ?? 0) < PAGE_SIZE || page >= 1000} onClick={() => setPage(p => p + 1)}>Next <ChevronRight size={16}/></button></footer>
      <div className={styles.settings}><span>Browser push</span><button type="button" disabled={deviceBusy} onClick={() => void changeDevice(true)}>Enable</button><button type="button" disabled={deviceBusy} onClick={() => void changeDevice(false)}>Disable</button></div>
    </section>}
  </div>;
}
