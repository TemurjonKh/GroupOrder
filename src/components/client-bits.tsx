"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { Button, Field, inputStyles } from "./ui";
import { useT } from "./lang";

// Live updates come over Supabase Realtime; this refresh is the safety net if that connection
// drops or never starts, so changes show within seconds either way.
const FALLBACK_REFRESH_MS = 10_000;
// npm run dev:local has no Realtime server, so it polls quickly instead.
const LOCAL_MODE = process.env.NEXT_PUBLIC_LOCAL_BACKEND === "1";
const LOCAL_REFRESH_MS = 3_000;

/** Reloads server data when picks change, so everyone's panel updates live. */
export function LiveRefresh({ groupId, roundId }: { groupId: string; roundId?: string }) {
  const router = useRouter();
  useEffect(() => {
    let last = 0;
    const refresh = () => {
      if (Date.now() - last < 1000) return;
      last = Date.now();
      router.refresh();
    };
    const whenVisible = () => { if (document.visibilityState === "visible") refresh(); };
    // A phone that was locked or a tab that was hidden catches up as soon as it is back.
    document.addEventListener("visibilitychange", whenVisible);
    window.addEventListener("focus", whenVisible);
    const timer = setInterval(whenVisible, LOCAL_MODE ? LOCAL_REFRESH_MS : FALLBACK_REFRESH_MS);

    let stopped = false;
    let stopChannel = () => {};
    if (!LOCAL_MODE) {
      const supabase = createClient();
      (async () => {
        // Realtime only sends rows this person may read, so it needs their login before it
        // subscribes; otherwise it joins as an anonymous visitor and receives nothing.
        const { data } = await supabase.auth.getSession();
        if (stopped) return;
        if (data.session) await supabase.realtime.setAuth(data.session.access_token);
        const channel = supabase.channel(`group-${groupId}`).on(
          "postgres_changes",
          { event: "*", schema: "public", table: "order_rounds", filter: `group_id=eq.${groupId}` },
          refresh,
        );
        if (roundId) {
          channel.on(
            "postgres_changes",
            { event: "*", schema: "public", table: "order_items", filter: `round_id=eq.${roundId}` },
            refresh,
          );
          channel.on(
            "postgres_changes",
            { event: "*", schema: "public", table: "restaurant_suggestions", filter: `round_id=eq.${roundId}` },
            refresh,
          );
          channel.on(
            "postgres_changes",
            { event: "*", schema: "public", table: "payments", filter: `round_id=eq.${roundId}` },
            refresh,
          );
          channel.on(
            "postgres_changes",
            { event: "*", schema: "public", table: "round_chats", filter: `round_id=eq.${roundId}` },
            refresh,
          );
        }
        channel.subscribe();
        stopChannel = () => { supabase.removeChannel(channel); };
        if (stopped) stopChannel();
      })();
    }
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", whenVisible);
      window.removeEventListener("focus", whenVisible);
      stopChannel();
    };
  }, [router, groupId, roundId]);
  return null;
}

export function CopyButton({ text, label }: { text: string; label?: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <Button
      look="secondary"
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      <span aria-live="polite">{copied ? t("Copied", "복사됨") : label ?? t("Copy summary", "요약 복사")}</span>
    </Button>
  );
}

/** Time left until the deadline, updated every few seconds; reloads the page when it passes so picks lock. */
export function Countdown({ deadline, className = "" }: { deadline: string; className?: string }) {
  const t = useT();
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // The server cannot know the visitor's clock, so the time left first renders in the browser.
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 5_000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, []);
  const left = now === null ? null : Date.parse(deadline) - now;
  const passed = left !== null && left <= 0;
  useEffect(() => { if (passed) router.refresh(); }, [passed, router]);
  if (left === null) return <span className={className}>&nbsp;</span>;
  if (passed) return <span className={className}>{t("Closed", "마감됨")}</span>;
  const minutes = Math.ceil(left / 60_000);
  const label = minutes >= 120 ? t(`${Math.floor(minutes / 60)} h left`, `${Math.floor(minutes / 60)}시간 남음`)
    : minutes >= 60 ? t(`1 h ${minutes - 60} min left`, `1시간 ${minutes - 60}분 남음`)
    : t(`${minutes} min left`, `${minutes}분 남음`);
  return <span role="timer" aria-live="off" className={className}>{label}</span>;
}

/** Opens the phone's share sheet (KakaoTalk, Line, messages…), or copies the text where there is none. */
export function ShareButton({ title, text, url, label }: { title: string; text: string; url: string; label?: string }) {
  const t = useT();
  const [done, setDone] = useState("");
  return (
    <Button
      look="secondary"
      type="button"
      onClick={async () => {
        if (navigator.share) {
          try { await navigator.share({ title, text, url }); return; } catch (error) {
            if ((error as Error).name === "AbortError") return;
          }
        }
        await navigator.clipboard.writeText(`${text}\n${url}`);
        setDone(t("Copied: paste it in KakaoTalk", "복사됨: 카카오톡에 붙여 넣으세요"));
        setTimeout(() => setDone(""), 3000);
      }}
    >
      <span aria-live="polite">{done || (label ?? t("Share to KakaoTalk", "카카오톡으로 공유"))}</span>
    </Button>
  );
}

/** Saves text as a file, such as the round as a spreadsheet. */
export function DownloadButton({ filename, text, type = "text/csv", label }: { filename: string; text: string; type?: string; label: string }) {
  return (
    <Button
      look="secondary"
      type="button"
      onClick={() => {
        // The byte-order mark makes Excel read Korean names correctly.
        const blob = new Blob(["﻿", text], { type: `${type};charset=utf-8` });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }}
    >
      {label}
    </Button>
  );
}

export function PrintButton() {
  const t = useT();
  return <Button look="secondary" type="button" onClick={() => window.print()}>{t("Print QR", "QR 인쇄")}</Button>;
}

/** The main links in the header, with the current page marked. */
export function HeaderNav({ links, className = "" }: { links: { href: string; label: string; icon: ReactNode }[]; className?: string }) {
  const pathname = usePathname();
  const t = useT();
  return (
    <nav aria-label={t("Main", "메인")} className={`flex gap-1 ${className}`}>
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={pathname === link.href ? "page" : undefined}
          className={`flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold whitespace-nowrap transition-colors ${
            pathname === link.href ? "bg-ink text-page" : "text-muted hover:bg-soft hover:text-ink"
          }`}
        >
          {link.icon} {link.label}
        </Link>
      ))}
    </nav>
  );
}

/** The phone's bottom tab bar, as in delivery apps: always one thumb away. */
/** A search box and filter chips over a list the server already rendered. */
export function FilterList({ items, filters, placeholder, empty }: {
  items: { id: string; text: string; tags: string[]; node: ReactNode }[];
  filters: { key: string; label: string }[];
  placeholder: string;
  empty: string;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(filters[0]?.key ?? "");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter((item) => (!filter || item.tags.includes(filter)) && words.every((w) => item.text.includes(w)));
  return (
    <div>
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} aria-label={placeholder}
        className="min-h-12 w-full rounded-full border border-line bg-surface px-5 text-base outline-none transition-colors placeholder:text-muted focus:border-ink" />
      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {filters.map((f) => {
          const count = items.filter((item) => !f.key || item.tags.includes(f.key)).length;
          return (
            <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}
              className={`min-h-10 shrink-0 cursor-pointer rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors ${filter === f.key ? "bg-ink text-page" : "border border-line bg-surface hover:border-ink"}`}>
              {f.label} <span className="opacity-60">{count}</span>
            </button>
          );
        })}
      </div>
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {shown.map((item) => <li key={item.id}>{item.node}</li>)}
      </ul>
      {shown.length === 0 && <p className="mt-6 rounded-[20px] border border-dashed border-line p-8 text-center text-muted">{empty}</p>}
    </div>
  );
}

const CONFETTI =["🍗", "🍕", "🍜", "🍣", "🍔", "🥟", "🍱", "🎉", "🥳", "🍙", "🌮", "🧋"];

/** A shower of food, once per moment (`id`) per browser tab, for "everyone's in" and "ordered". */
export function Celebrate({ id }: { id: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const key = `celebrated:${id}`;
    if (sessionStorage.getItem(key) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    sessionStorage.setItem(key, "1");
    const start = setTimeout(() => setShow(true), 0);
    const end = setTimeout(() => setShow(false), 4_500);
    return () => { clearTimeout(start); clearTimeout(end); };
  }, [id]);
  if (!show) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {Array.from({ length: 36 }, (_, i) => (
        <span key={i} className="fall absolute top-0 text-3xl sm:text-4xl" style={{
          left: `${(i * 37 + 11) % 100}%`,
          "--delay": `${(i % 9) * 0.12}s`,
          "--dur": `${2.4 + (i % 5) * 0.35}s`,
          "--spin": `${i % 2 ? 300 : -280}deg`,
        } as React.CSSProperties}>{CONFETTI[i % CONFETTI.length]}</span>
      ))}
    </div>
  );
}

export function BottomTabs({ tabs }: { tabs: { href: string; label: string; emoji: string }[] }) {
  const pathname = usePathname();
  const active = [...tabs].reverse().find((tab) => (tab.href === "/" ? pathname === "/" || pathname.startsWith("/g/") : pathname.startsWith(tab.href)))?.href;
  return (
    <nav aria-label="Tabs" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden print:hidden">
      <ul className="grid grid-cols-5">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link href={tab.href} aria-current={tab.href === active ? "page" : undefined}
              className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${tab.href === active ? "text-accent" : "text-muted"}`}>
              <span aria-hidden className={`text-2xl leading-none transition-transform ${tab.href === active ? "scale-110" : "grayscale-[60%]"}`}>{tab.emoji}</span>
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function GroupTabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const pathname = usePathname();
  // The Lunch tab is the group root, so it also covers the pages reached from it.
  const active = [...tabs].reverse().find((tab) => pathname.startsWith(tab.href))?.href;
  return (
    <nav aria-label="Group" className="no-scrollbar mt-3 flex gap-1 overflow-x-auto">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.href === active ? "page" : undefined}
          className={`flex min-h-10 items-center rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors ${
            tab.href === active ? "bg-ink text-page" : "text-muted hover:bg-soft hover:text-ink"
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

/** A native modal dialog, so focus handling and Escape come from the browser. */
export function Sheet({ closeHref, label, children }: { closeHref: string; label: string; children: ReactNode }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className="sheet"
      onClose={() => router.push(closeHref, { scroll: false })}
      onClick={(event) => { if (event.target === ref.current) ref.current?.close(); }}
    >
      {children}
    </dialog>
  );
}

export function LocationFields({ lat, lng }: { lat: number; lng: number }) {
  const [coords, setCoords] = useState({ lat: String(lat), lng: String(lng) });
  const [message, setMessage] = useState("");
  const t = useT();
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Latitude", "위도")}>
          <input name="lat" inputMode="decimal" required value={coords.lat} onChange={(e) => setCoords({ ...coords, lat: e.target.value })} className={inputStyles} />
        </Field>
        <Field label={t("Longitude", "경도")}>
          <input name="lng" inputMode="decimal" required value={coords.lng} onChange={(e) => setCoords({ ...coords, lng: e.target.value })} className={inputStyles} />
        </Field>
      </div>
      <Button
        look="secondary"
        type="button"
        onClick={() => {
          setMessage(t("Finding your location…", "위치를 찾는 중…"));
          navigator.geolocation.getCurrentPosition(
            ({ coords: c }) => {
              setCoords({ lat: c.latitude.toFixed(5), lng: c.longitude.toFixed(5) });
              setMessage(t("Location filled in. Press Save to keep it.", "위치를 채웠습니다. 저장을 눌러 주세요."));
            },
            () => setMessage(t("Could not get your location. You can type the coordinates instead.", "위치를 가져올 수 없습니다. 좌표를 직접 입력해도 됩니다.")),
          );
        }}
      >
        {t("Use my current location", "현재 위치 사용")}
      </Button>
      {message && <p role="status" className="text-sm text-muted">{message}</p>}
    </>
  );
}
