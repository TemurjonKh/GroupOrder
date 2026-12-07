"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellRinging, X } from "@phosphor-icons/react";
import type { PopupNote } from "@/lib/notifications";
import { useT } from "./lang";

const CHECK_MS = 15_000;
// A notice older than this when the app opens is already on the home page; it does not pop up.
const FRESH_MS = 3 * 60_000;
const SHOWN_KEY = "grouporder-popped";
const ASKED_KEY = "grouporder-asked-alerts";

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* private mode */ } };
const supported = () => typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator;
// Asking is a click away, never automatic, and only until the person answers once.
const askable = () => supported() && Notification.permission === "default" && !read(ASKED_KEY);
const noSubscription = () => () => {};

/** Pops up new notices, such as "lunch is ordered", inside the app and as a phone or computer notification. */
export function NotificationPopups() {
  const [toasts, setToasts] = useState<PopupNote[]>([]);
  const t = useT();
  const pathname = usePathname();
  const [answered, setAnswered] = useState(false);
  // Asked on the home page only, so it never sits over a page someone is using.
  const canAsk = useSyncExternalStore(noSubscription, askable, () => false) && !answered && pathname === "/";
  const shown = useRef<Set<string>>(new Set());

  useEffect(() => {
    shown.current = new Set(JSON.parse(read(SHOWN_KEY) ?? "[]") as string[]);
    if (supported()) navigator.serviceWorker.register("/sw.js").catch(() => {});

    let stopped = false;
    async function check() {
      if (stopped) return;
      const response = await fetch("/api/notifications", { cache: "no-store" }).catch(() => null);
      if (!response?.ok) return;
      const notes = (await response.json()) as PopupNote[];
      const fresh = notes.filter((n) => !shown.current.has(n.id) && Date.now() - Date.parse(n.sentAt) < FRESH_MS);
      for (const note of notes) shown.current.add(note.id);
      write(SHOWN_KEY, JSON.stringify([...shown.current].slice(-100)));
      if (fresh.length === 0) return;
      setToasts((current) => [...fresh, ...current].slice(0, 3));
      if (supported() && Notification.permission === "granted") {
        const registration = await navigator.serviceWorker.ready.catch(() => null);
        for (const note of fresh) {
          registration?.showNotification(note.title, { body: note.body, tag: note.id, data: { href: note.href }, icon: "/icon.svg" });
        }
      }
    }
    check();
    const timer = setInterval(check, CHECK_MS);
    const whenVisible = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", whenVisible);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", whenVisible);
    };
  }, []);

  async function turnOn() {
    write(ASKED_KEY, "1");
    setAnswered(true);
    await Notification.requestPermission().catch(() => "denied");
  }
  const dismiss = (id: string) => setToasts((current) => current.filter((t) => t.id !== id));

  if (toasts.length === 0 && !canAsk) return null;
  return (
    <>
    <div aria-live="polite" className="fixed inset-x-3 top-3 z-40 mx-auto flex max-w-sm flex-col gap-2 sm:inset-x-auto sm:top-20 sm:right-4 print:hidden">
      {toasts.map((toast) => (
        <div key={toast.id} role="status" className="rise flex items-start gap-3 rounded-[20px] border border-line bg-surface p-4 shadow-lift">
          <BellRinging aria-hidden size={22} weight="fill" className="mt-0.5 shrink-0 text-accent" />
          <Link href={toast.href} onClick={() => dismiss(toast.id)} className="min-w-0 flex-1 text-sm">
            <span className="block font-semibold">{toast.title}</span>
            <span className="text-muted">{toast.body}</span>
          </Link>
          <button type="button" aria-label={t("Dismiss", "닫기")} onClick={() => dismiss(toast.id)}
            className="-m-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-soft hover:text-ink">
            <X aria-hidden size={16} />
          </button>
        </div>
      ))}
    </div>
    {canAsk && (
      <div className="rise fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center gap-3 rounded-[20px] border border-line bg-surface py-2 pr-2 pl-4 text-sm shadow-lift md:inset-x-auto md:right-4 md:bottom-5 print:hidden">
        <BellRinging aria-hidden size={22} weight="fill" className="shrink-0 text-accent" />
        <p className="min-w-0 flex-1 leading-snug">
          <span className="block font-semibold">{t("Get a pop-up when lunch is ordered?", "점심 주문 알림을 받을까요?")}</span>
          <span className="hidden text-muted sm:block">{t("Also reminders and changes to your picks.", "리마인더와 메뉴 변경도 알려 드려요.")}</span>
        </p>
        <button type="button" onClick={turnOn} className="min-h-10 shrink-0 cursor-pointer rounded-full bg-accent px-4 font-semibold text-on-accent">{t("Turn on", "켜기")}</button>
        <button type="button" aria-label={t("Not now", "나중에")} onClick={() => { write(ASKED_KEY, "1"); setAnswered(true); }}
          className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-soft hover:text-ink">
          <X aria-hidden size={16} />
        </button>
      </div>
    )}
    </>
  );
}
