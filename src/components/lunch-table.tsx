import { Avatar, DishPhoto } from "./ui";
import { Celebrate } from "./client-bits";
import { getT } from "@/lib/i18n";
import { dishName } from "@/lib/names";
import type { Answer } from "@/lib/round";
import type { Round } from "@/lib/types";

/**
 * Everyone seated around one table: a dish on your plate once you pick, a thought bubble while
 * you decide. It turns "who still hasn't answered" into something friendly to look at.
 */
export async function LunchTable({ answers, round, userId }: { answers: Answer[]; round: Round; userId: string }) {
  const { lang, t } = await getT();
  const eating = answers.filter((a) => a.kind === "picked" || a.kind === "joining");
  const deciding = answers.filter((a) => a.kind === "no_answer").length;
  const everyoneIn = answers.length > 1 && deciding === 0 && eating.length > 1;
  // Seats alternate above and below the table, so it reads like people facing each other.
  const top = answers.filter((_, i) => i % 2 === 0);
  const bottom = answers.filter((_, i) => i % 2 === 1);

  const mood = round.status === "ordered" ? t("🛵 Food is on the way. Enjoy lunch together!", "🛵 음식이 오고 있어요. 맛점하세요!")
    : round.status === "finalized" ? t("🥢 Order's locked in. Almost time to eat!", "🥢 주문 확정! 곧 밥 먹을 시간이에요")
    : everyoneIn ? t(`🎉 Everyone's in! ${eating.length} of you eating together`, `🎉 모두 모였어요! ${eating.length}명이 함께 먹어요`)
    : eating.length === 0 ? t("🍽️ The table is set. Who's hungry?", "🍽️ 상이 차려졌어요. 배고픈 사람?")
    : t(`😋 ${eating.length} at the table, ${deciding} still thinking…`, `😋 ${eating.length}명 착석, ${deciding}명 고민 중…`);

  const seat = (answer: Answer, i: number, side: "top" | "bottom") => {
    const me = answer.member.user_id === userId;
    const dish = answer.kind === "picked" ? answer.picks[0] : null;
    const extra = answer.kind === "picked" ? answer.picks.length - 1 : 0;
    const plate = (
      <span className="relative">
        {dish ? (
          <span className="plate block rounded-full bg-surface p-1 shadow-lift" style={{ "--i": i } as React.CSSProperties}>
            <DishPhoto src={dish.menu_item!.photo} alt={dishName(dish.menu_item!, lang)} size={56} round />
            {extra > 0 && <span className="absolute -top-1 -right-1 rounded-full bg-accent px-1.5 text-xs font-bold text-on-accent">+{extra}</span>}
          </span>
        ) : (
          <span className={`flex size-16 items-center justify-center rounded-full border-2 border-dashed text-3xl ${answer.kind === "no_answer" ? "border-table-edge" : "border-transparent bg-surface/70"}`}>
            <span aria-hidden className={answer.kind === "no_answer" ? "think" : ""} style={{ "--i": i } as React.CSSProperties}>
              {answer.kind === "joining" ? "🙋" : answer.kind === "skipped" ? "👋" : "💭"}
            </span>
          </span>
        )}
      </span>
    );
    const person = (
      <span className="flex flex-col items-center gap-0.5">
        <span className={`rounded-xl ${me ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""} ${answer.kind === "skipped" ? "opacity-50 grayscale" : ""}`}>
          <Avatar src={answer.member.avatar} name={answer.member.name} size={34} />
        </span>
        <span className={`max-w-20 truncate text-xs font-semibold ${answer.kind === "skipped" ? "text-muted" : ""}`}>{me ? t("You", "나") : answer.member.name}</span>
        <span className="text-[11px] text-muted">
          {answer.kind === "picked" ? t("😋 ready", "😋 골랐어요") : answer.kind === "joining" ? t("coming", "참석") : answer.kind === "skipped" ? t("next time", "다음에") : t("thinking…", "고민 중…")}
        </span>
      </span>
    );
    return (
      <li key={answer.member.user_id} className="flex w-24 shrink-0 flex-col items-center gap-2">
        {side === "top" ? <>{person}{plate}</> : <>{plate}{person}</>}
      </li>
    );
  };

  return (
    <section aria-label={t("Lunch table", "점심 테이블")} className="overflow-hidden rounded-[24px] border border-brand-gold/50 bg-brand-gold-soft">
      {everyoneIn && round.status === "open" && <Celebrate id={`all-in-${round.id}`} />}
      {round.status === "ordered" && <Celebrate id={`ordered-${round.id}`} />}
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4">
        <h2 className="font-display text-xl font-extrabold tracking-tight">{t("Lunch table", "점심 테이블")}</h2>
        <p className="text-sm font-semibold">{mood}</p>
      </div>
      <div className="no-scrollbar overflow-x-auto px-3 pt-3 pb-5">
        <div className="mx-auto w-max min-w-[min(100%,28rem)]">
          <ul className="relative z-10 flex justify-center gap-1 px-4">{top.map((a, i) => seat(a, i * 2, "top"))}</ul>
          {/* The table itself, with a little place setting at each end; the plates rest on its edges. */}
          <div aria-hidden className="relative -my-8 flex h-32 items-center justify-between rounded-[48px] border-[6px] border-table-edge bg-table px-6 shadow-inner">
            <span className="text-2xl">🥢</span>
            <span className="text-2xl">🍚</span>
            <span className="hidden text-2xl sm:inline">🥗</span>
            <span className="text-2xl">🥤</span>
          </div>
          <ul className="relative z-10 flex justify-center gap-1 px-4">{bottom.map((a, i) => seat(a, i * 2 + 1, "bottom"))}</ul>
        </div>
      </div>
    </section>
  );
}
