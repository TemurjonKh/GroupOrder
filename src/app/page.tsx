import { noteText } from "@/lib/notifications";
import { getT } from "@/lib/i18n";
import { translator, type Lang } from "@/lib/names";
import Link from "next/link";
import { ArrowRight, X } from "@phosphor-icons/react/ssr";
import { dismissNotification } from "./actions";
import { ActionForm } from "@/components/action-form";
import { AppHeader } from "@/components/app-header";
import { DishPhoto, buttonStyles } from "@/components/ui";
import { formatTime } from "@/lib/round";
import { Landing } from "@/components/landing";
import Image from "next/image";
import { getFoodNeeds, getShowcase, getUser } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

// Shortcut tiles: a solid logo colour under each photo (words in white, or ink on gold).
const TILE = { blue: "sm:bg-brand-blue sm:text-white sm:border-brand-blue", red: "sm:bg-brand-red sm:text-white sm:border-brand-red", gold: "sm:bg-brand-gold sm:text-ink sm:border-brand-gold" } as const;

type GroupRow = {
  id: string; name: string; icon: string; invite_code: string;
  group_members: { count: number }[];
  order_rounds: {
    title: string;
    deadline: string | null;
    order_items: { user_id: string; status: string; menu_item: { name: string; photo: string | null } | null }[];
  }[];
};
type Note = {
  id: string; type: string;
  round: { title: string; group: { name: string; invite_code: string } | null } | null;
};


/** The hour in Seoul, for a greeting that fits the moment. Kept out of the component, which must render the same each time. */
function seoulHour() {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", hour: "numeric", hourCycle: "h23" }).format(new Date()));
}
function greeting(hour: number, t: (en: string, ko: string) => string) {
  if (hour < 10) return [t("Good morning! ☀️", "좋은 아침이에요! ☀️"), t("Lunch plans start here.", "점심 약속은 여기서부터."), t("Who's in for lunch today?", "오늘 점심 같이 할 사람?")];
  if (hour < 11) return [t("Almost lunch time ⏰", "곧 점심시간 ⏰"), t("What's for lunch?", "오늘 점심 뭐 먹지?"), t("Pick now, eat together at noon.", "지금 고르고, 12시에 같이 먹어요.")];
  if (hour < 14) return [t("It's lunch o'clock! 🍜", "점심시간이에요! 🍜"), t("Let's go eat!", "밥 먹으러 고!"), t("Grab your coworkers. 맛점하세요!", "동료들과 함께, 맛점하세요!")];
  if (hour < 18) return [t("Afternoon slump? ☕", "오후 졸음엔 ☕"), t("Coffee run, anyone?", "커피 한 잔 어때요?"), t("Or get tomorrow's lunch sorted early.", "아니면 내일 점심을 미리 정해요.")];
  return [t("Good evening 🌙", "좋은 저녁이에요 🌙"), t("Tomorrow's lunch, sorted tonight.", "내일 점심, 오늘 정해요."), t("Your team will thank you.", "팀원들이 고마워할 거예요.")];
}
const MAX_THUMBS = 5;

export default async function HomePage() {
  // Logged-out visitors get the front page instead of being sent to log in.
  const { data: { user: visitor } } = await (await createClient()).auth.getUser();
  if (!visitor) return <Landing />;
  const { supabase, user } = await getUser();
  const [{ data: groups }, { data: notes }, { data: profile }, dishes, needs] = await Promise.all([
    supabase
      .from("groups")
      .select("id, name, icon, invite_code, group_members(count), order_rounds(title, deadline, order_items(user_id, status, menu_item:menu_items(name, photo)))")
      .eq("order_rounds.status", "open")
      .order("created_at"),
    supabase
      .from("notifications")
      .select("id, type, round:order_rounds(title, group:groups(name, invite_code))")
      .is("read_at", null)
      .order("sent_at", { ascending: false })
      .limit(10),
    supabase.from("profiles").select("name").eq("id", user.id).maybeSingle(),
    getShowcase(5),
    getFoodNeeds(),
  ]);
  const notifications = ((notes ?? []) as unknown as Note[]).filter((n) => n.round?.group);
  const { lang, t } = await getT();
  const rows = (groups ?? []) as unknown as GroupRow[];
  const [hello, headline, sub] = greeting(seoulHour(), t);

  return (
    <>
      <AppHeader />
      <main className="w-full space-y-6 px-4 py-4 sm:space-y-8 sm:px-6 sm:py-6 lg:px-8">
        <section className="relative overflow-hidden rounded-[24px] bg-accent text-on-accent sm:rounded-[28px] md:flex md:min-h-[440px] md:items-center">
          {/* A real team at lunch, filling the right side and fading into the blue. Photo: Pexels. */}
          <div className="relative h-44 sm:h-60 md:absolute md:inset-y-0 md:right-0 md:h-auto md:w-[58%]">
            <Image src="/photos/team-lunch.jpg" alt={t("Coworkers sharing lunch around an office table", "사무실 테이블에서 함께 점심을 먹는 동료들")}
              fill priority sizes="(max-width: 768px) 100vw, 58vw" className="object-cover object-[60%_40%]" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-accent to-transparent to-60% md:bg-gradient-to-r md:to-40%" />
            {dishes.length > 0 && (
              <p className="absolute right-3 bottom-3 flex items-center gap-1.5 rounded-full bg-surface/95 py-1 pr-3 pl-1 text-xs font-bold text-ink shadow-lift sm:right-5 sm:bottom-5">
                <span className="flex -space-x-2">
                  {dishes.slice(0, 4).map((d) => <DishPhoto key={d.name} src={d.photo} size={32} round className="ring-2 ring-surface" />)}
                </span>
                {t("Real menus near Inha", "인하대 근처 실제 메뉴")}
              </p>
            )}
          </div>
          <div className="relative z-10 px-5 pt-1 pb-6 sm:px-6 sm:pb-9 md:max-w-[50%] md:px-12 md:py-14">
            <p className="text-sm font-semibold sm:text-base">{t(`Hi ${profile?.name}! ${hello}`, `${profile?.name}님, ${hello}`)}</p>
            <h1 className="mt-1 font-display text-[2.1rem] leading-[1] font-extrabold tracking-tight sm:text-5xl md:text-7xl">{headline}</h1>
            <p className="mt-2 font-semibold opacity-90 sm:mt-3 sm:text-lg">{sub}</p>
          </div>
        </section>

        {notifications.length > 0 && (
          <section aria-label={t("Notifications", "알림")} className="space-y-2">
            {notifications.map((note) => (
              <div key={note.id} className="rise flex items-center justify-between gap-3 rounded-[20px] bg-accent-soft py-2 pr-2 pl-5 text-sm text-on-accent-soft">
                <Link href={`/g/${note.round!.group!.invite_code}`} className="underline-offset-4 hover:underline">
                  <strong>{note.round!.group!.name}: {note.round!.title}</strong> {noteText(note.type, lang)}
                </Link>
                <ActionForm action={dismissNotification} hidden={{ id: note.id }}>
                  <button aria-label={t("Dismiss", "닫기")} className="flex size-11 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-surface"><X aria-hidden size={18} /></button>
                </ActionForm>
              </div>
            ))}
          </section>
        )}

        <section aria-label={t("Shortcuts", "바로가기")} className="grid grid-cols-4 gap-x-1 gap-y-4 rounded-[24px] bg-surface px-2 py-4 sm:grid-cols-7 sm:gap-2.5 sm:bg-transparent sm:p-0">
          {[
            ["/map", "/photos/tile-map.jpg", "blue", "🗺️", t("Food map", "푸드맵"), t("Near Inha", "인하대 근처")],
            ["/account/food", "/photos/tile-diet.jpg", "gold", "🥗", t("My diet", "내 식단"), needs === null ? t("Set it up!", "설정하기!") : needs.avoid.length || needs.note ? t(`${needs.avoid.length + (needs.note ? 1 : 0)} items`, `${needs.avoid.length + (needs.note ? 1 : 0)}개 항목`) : t("Nothing to avoid", "없음")],
            ["/catering", "/photos/tile-catering.jpg", "red", "🍱", t("Catering", "케이터링"), t("Dosirak & events", "도시락·행사")],
            ["/halal", "/photos/tile-halal.jpg", "blue", "🥙", t("Halal", "할랄"), t("Near Inha", "인하대 근처")],
            ["/deals", "/photos/tile-deals.jpg", "red", "🏷️", t("Deals", "특가"), t("Lunch offers", "점심 할인")],
            ["/groups/new", "/photos/team-cheers.jpg", "gold", "➕", t("New group", "그룹 만들기"), t("For your team", "팀용")],
            ["/groups/join", "/photos/phone-order.jpg", "blue", "🔗", t("Join group", "그룹 참여"), t("With a code", "초대 코드로")],
          ].map(([href, photo, tone, emoji, title, sub], i) => (
            <Link key={href} href={href} style={{ "--i": i } as React.CSSProperties}
              className={`rise group relative flex flex-col items-center gap-1 text-center transition duration-200 sm:items-stretch sm:gap-0 sm:overflow-hidden sm:rounded-[22px] sm:border sm:text-left ${TILE[tone as keyof typeof TILE]} sm:hover:-translate-y-1 sm:hover:shadow-lift ${href === "/account/food" && needs === null ? "sm:ring-3 sm:ring-ink sm:ring-offset-2" : ""}`}>
              {/* A real photo (Pexels) on top, the words and the shortcut's sticker underneath. */}
              <span aria-hidden className="relative block size-16 overflow-hidden rounded-[18px] sm:aspect-[16/10] sm:size-auto sm:w-full sm:rounded-none">
                <Image src={photo} alt="" fill sizes="(max-width: 640px) 64px, 260px" className="object-cover transition-transform duration-300 group-hover:scale-110" />
              </span>
              {href === "/account/food" && needs === null && <span aria-hidden className="absolute top-0 right-[18%] size-2.5 rounded-full bg-brand-red ring-2 ring-surface sm:hidden" />}
              <span className="flex items-center gap-1 text-xs font-bold sm:px-3 sm:pt-2.5 sm:text-[15px]">
                {title} <span aria-hidden className="hidden text-lg leading-none transition-transform duration-200 group-hover:scale-125 group-hover:rotate-6 sm:inline">{emoji}</span>
              </span>
              <span className={`hidden px-3 pb-3 text-xs sm:block ${href === "/account/food" && needs === null ? "font-bold" : "sm:opacity-80"}`}>{sub}</span>
            </Link>
          ))}
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between gap-3 rounded-[20px] bg-brand-red px-5 py-3.5 text-white sm:mb-4 sm:py-4">
            <div>
              <p className="text-sm font-bold text-brand-gold">{t("Bapgo Together", "밥고 투게더")}</p>
              <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{t("My groups", "내 그룹")} <span aria-hidden>👥</span></h2>
            </div>
            <Link href="/groups/new" className="inline-flex min-h-10 shrink-0 items-center rounded-full bg-brand-gold px-4 text-sm font-bold text-ink transition hover:brightness-95">+ {t("New group", "새 그룹")}</Link>
          </div>
          {rows.length ? (
            <ul className="grid gap-3 lg:grid-cols-2">
              {rows.map((group, i) => <GroupRowItem key={group.id} group={group} index={i} lang={lang} />)}
            </ul>
          ) : (
            <div className="rounded-[20px] border border-dashed border-line px-6 py-12 text-center">
              <p className="font-display text-2xl font-extrabold tracking-tight">{t("No groups yet", "아직 그룹이 없어요")}</p>
              <p className="mt-2 mb-5 text-muted">{t("Create one for your team, or join with an invite code.", "팀 그룹을 만들거나 초대 코드로 참여하세요.")}</p>
              <Link href="/groups/new" className={buttonStyles.primary}>{t("Create group", "그룹 만들기")}</Link>
            </div>
          )}
        </section>
      </main>
    </>
  );
}

const GROUP_TONES = [
  { edge: "border-t-brand-blue", soft: "bg-brand-blue-soft", bar: "bg-brand-blue" },
  { edge: "border-t-brand-gold", soft: "bg-brand-gold-soft", bar: "bg-brand-gold" },
  { edge: "border-t-brand-red", soft: "bg-brand-red-soft", bar: "bg-brand-red" },
];

function GroupRowItem({ group, index, lang }: { group: GroupRow; index: number; lang: Lang }) {
  const t = translator(lang);
  const round = group.order_rounds[0];
  const members = group.group_members[0]?.count ?? 0;
  const items = round?.order_items ?? [];
  const picks = items.filter((p) => p.menu_item && p.status === "draft");
  // Everyone who answered, with a dish, "coming" or "not joining"; each person counts once.
  const answered = new Set(items.filter((p) => ["draft", "skipped", "joining"].includes(p.status)).map((p) => p.user_id)).size;
  const share = members ? Math.min(100, Math.round((answered / members) * 100)) : 0;
  // Each card takes the next logo colour in turn: blue, gold, red.
  const tone = GROUP_TONES[index % GROUP_TONES.length];
  return (
    <li className="rise" style={{ "--i": index } as React.CSSProperties}>
      <Link href={`/g/${group.invite_code}`} className={`group block h-full overflow-hidden rounded-[24px] border border-t-[6px] border-line bg-surface transition duration-200 hover:-translate-y-1 hover:border-ink hover:shadow-lift ${tone.edge}`}>
        <span className="flex items-center gap-3 p-4 sm:gap-4 md:p-5">
          <span aria-hidden className={`flex size-12 shrink-0 items-center justify-center rounded-[16px] text-3xl sm:size-16 sm:rounded-[20px] sm:text-4xl ${tone.soft}`}>{group.icon}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-xl font-extrabold tracking-tight sm:text-2xl">{group.name}</span>
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              <span>👥 {t(`${members} ${members === 1 ? "member" : "members"}`, `${members}명`)}</span>
              {round?.deadline && <span className="font-semibold text-accent">⏰ {t(`closes ${formatTime(round.deadline)}`, `${formatTime(round.deadline)} 마감`)}</span>}
              {!round && <span>📦 {t("Waiting for the order", "주문 대기 중")}</span>}
            </span>
          </span>
          <span aria-hidden className="hidden -space-x-4 sm:flex">
            {picks.slice(0, MAX_THUMBS).map((pick, i) => (
              <DishPhoto key={i} src={pick.menu_item!.photo} size={56} round className="border-[3px] border-surface" />
            ))}
          </span>
        </span>
        {round && (
          <span className={`flex items-center gap-3 border-t border-line px-4 py-3 md:px-5 ${tone.soft}`}>
            <span className="min-w-0 flex-1">
              <span className="flex justify-between text-xs font-semibold">
                <span>{t(`${answered} of ${members} answered`, `${members}명 중 ${answered}명 응답`)}</span>
                <span className="text-muted">{share}%</span>
              </span>
              <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-line">
                <span className={`block h-full rounded-full transition-all ${tone.bar}`} style={{ width: `${share}%` }} />
              </span>
            </span>
            <span className={`${buttonStyles.primary} pointer-events-none min-h-10 px-4!`}>{t("Pick lunch", "메뉴 고르기")} <ArrowRight aria-hidden size={16} weight="bold" /></span>
          </span>
        )}
      </Link>
    </li>
  );
}
