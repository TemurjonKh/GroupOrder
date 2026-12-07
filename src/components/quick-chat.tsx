"use client";

import { useEffect, useRef, useState } from "react";
import { ChatCircleDots } from "@phosphor-icons/react";
import { setQuickChat } from "@/app/actions";
import { ActionForm } from "./action-form";
import { QUICK_CHATS, TONE_STYLE } from "@/lib/quick-chat";
import type { Lang } from "@/lib/names";

/** A chat button that opens the ready-made lines; tapping one posts it to the round for everyone. */
export function QuickChatButton({ code, round, current, lang }: { code: string; round: string; current: string | null; lang: Lang }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const t = (en: string, ko: string) => (lang === "ko" ? ko : en);
  return (
    <details ref={menu} className="group/chat relative">
      <summary aria-label={t("Quick chat", "빠른 채팅")}
        className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full bg-brand-gold text-ink shadow-sm transition hover:scale-110 hover:bg-accent hover:text-on-accent group-open/chat:bg-accent group-open/chat:text-on-accent [&::-webkit-details-marker]:hidden">
        <ChatCircleDots aria-hidden size={24} weight="fill" />
      </summary>
      {/* Closes as soon as a line is chosen; the page refreshes with it beside your name. */}
      <div onClickCapture={(e) => { if ((e.target as HTMLElement).closest("button")) { chime(); menu.current?.removeAttribute("open"); } }}
        className="absolute top-12 right-0 z-30 w-72 rounded-[20px] border border-line bg-surface p-2 shadow-lift">
        <p className="px-2 pt-1 pb-2 text-xs font-bold text-muted">{t("Say it to the group", "그룹에 한마디")}</p>
        <ActionForm action={setQuickChat} hidden={{ code, round }} className="flex flex-col gap-1">
          {QUICK_CHATS.map((c) => (
            <button key={c.key} name="message" value={c.key} aria-pressed={current === c.key}
              className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border-l-4 px-3 text-left text-sm font-semibold transition hover:brightness-95 aria-pressed:ring-2 aria-pressed:ring-ink ${TONE_STYLE[c.tone]}`}>
              <span aria-hidden className="text-lg">{c.emoji}</span>{lang === "ko" ? c.ko : c.en}
            </button>
          ))}
          {current && (
            <button name="message" value="" className="mt-1 min-h-10 cursor-pointer rounded-xl border border-line text-sm font-semibold text-muted transition hover:border-ink hover:text-ink">
              {t("Clear my message", "내 메시지 지우기")}
            </button>
          )}
        </ActionForm>
      </div>
    </details>
  );
}

// Browsers keep sound muted until the person taps or clicks the page. One shared audio context,
// woken by their first tap, lets later chimes for other people's messages actually play.
let shared: AudioContext | null = null;
function audioContext() {
  shared ??= new AudioContext();
  if (shared.state === "suspended") shared.resume().catch(() => {});
  return shared;
}

/** A soft two-note chime, made in the browser so there is no sound file to load. */
export function chime() {
  try {
    const audio = audioContext();
    [880, 1318.5].forEach((hz, i) => {
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      const start = audio.currentTime + i * 0.13;
      tone.frequency.value = hz;
      volume.gain.setValueAtTime(0.0001, start);
      volume.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);
      tone.connect(volume).connect(audio.destination);
      tone.start(start);
      tone.stop(start + 0.45);
    });
  } catch {
    // No sound before the person has touched the page, or no audio at all: the pop-up still shows.
  }
}

/** When someone else posts a quick-chat line, chimes and shows it in a pop-up for a few seconds. */
export function ChatChime({ lines }: { lines: { key: string; text: string }[] }) {
  const seen = useRef<Set<string> | null>(null);
  const [latest, setLatest] = useState<string | null>(null);
  const signature = lines.map((l) => l.key).join("|");
  // Wake the sound on the first tap anywhere, so a message that arrives later can chime.
  useEffect(() => {
    const wake = () => { try { audioContext(); } catch {} };
    window.addEventListener("pointerdown", wake, { once: true });
    window.addEventListener("keydown", wake, { once: true });
    return () => { window.removeEventListener("pointerdown", wake); window.removeEventListener("keydown", wake); };
  }, []);
  useEffect(() => {
    const before = seen.current;
    seen.current = new Set(lines.map((l) => l.key));
    const fresh = before ? lines.filter((l) => !before.has(l.key)) : [];
    if (fresh.length === 0) return;
    chime();
    setLatest(fresh[fresh.length - 1].text);
    const hide = setTimeout(() => setLatest(null), 6000);
    return () => clearTimeout(hide);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new set of lines matters
  }, [signature]);
  return (
    <div role="status" className="pointer-events-none fixed top-20 right-4 z-40 max-w-xs">
      {latest && (
        <p className="rise flex items-center gap-2 rounded-2xl border-l-4 border-l-brand-gold bg-surface px-4 py-3 text-sm font-semibold shadow-lift">
          <span aria-hidden>💬</span>{latest}
        </p>
      )}
    </div>
  );
}
