import Link from "next/link";
import { SITE_URL } from "@/lib/site";
import { notFound } from "next/navigation";
import { ArrowRight, Heart } from "@phosphor-icons/react/ssr";
import { remindNoAnswer, removeMyPick, reopenRound, repeatLastPick, setAnswer } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { LiveRefresh, ShareButton } from "@/components/client-bits";
import { FavouriteButton } from "@/components/favourite-button";
import { LunchTable } from "@/components/lunch-table";
import { MembersPanel, type SuggestedRestaurant } from "@/components/members-panel";
import { ChatChime, QuickChatButton } from "@/components/quick-chat";
import { quickChat } from "@/lib/quick-chat";
import { SharesCard } from "@/components/organizer";
import { RestaurantFinder, type FinderItem } from "@/components/restaurant-finder";
import { RoundBar } from "@/components/round-bar";
import { Avatar, BrandLogo, Button, Card, DishPhoto, StickyBar, buttonStyles } from "@/components/ui";
import { PICK_COLUMNS, getFavourites, getGroupContext, getHalalData, getRestaurants, getUser } from "@/lib/data";
import { HalalBadge } from "@/components/halal-bits";
import { halalStatus } from "@/lib/halal";
import { buildShares, buildSummary, distanceMeters, formatDistance, formatKrw, formatTime, isDish, optionsLabel, restaurantsForRound, roundPhase, totalLabel } from "@/lib/round";
import { TONE_EDGE, cuisineLabel, kindTone, restaurantKinds } from "@/lib/restaurant-kind";
import { getT } from "@/lib/i18n";
import { dishName, restaurantName } from "@/lib/names";
import type { Group, Member, OrderPick, Round, Suggestion } from "@/lib/types";

export default async function GroupPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const context = await getGroupContext(code);
  if (!context) notFound();
  const { group, round, answers, counts, mine, suggestions, members, canAnswer, isLeader, fees, paid, userId } = context;
  const { lang, t } = await getT();
  const inviteUrl = `${SITE_URL}/g/${code}/now`;

  if (!round) {
    return (
      <>
        <LiveRefresh groupId={group.id} />
        <Card className="p-8 text-center text-muted">{t("The next lunch round will appear here.", "다음 점심 라운드가 여기에 표시됩니다.")}</Card>
      </>
    );
  }

  const phase = roundPhase(round);
  const summaries = round.status === "finalized" ? buildSummary(answers) : [];
  const shares = buildShares(summaries, fees, round.mode, members);
  const shareText = round.deadline
    ? t(`🍱 ${group.name}: pick your lunch by ${formatTime(round.deadline)}`, `🍱 ${group.name}: ${formatTime(round.deadline)}까지 점심 메뉴를 골라 주세요`)
    : t(`🍱 ${group.name}: pick your lunch`, `🍱 ${group.name}: 점심 메뉴를 골라 주세요`);

  const { supabase } = await getUser();
  const { data: chatRows } = await supabase.from("round_chats").select("user_id, message, created_at").eq("round_id", round.id).order("created_at");
  const chats = new Map((chatRows ?? []).map((c) => [c.user_id as string, c.message as string]));
  // Other people's lines, for the chime and pop-up when a new one arrives.
  const chatAlerts = (chatRows ?? []).filter((c) => c.user_id !== userId).flatMap((c) => {
    const line = quickChat(c.message as string);
    const name = members.find((m) => m.user_id === c.user_id)?.name;
    return line && name ? [{ key: `${c.user_id}@${c.created_at}`, text: `${name}: ${line.emoji} ${lang === "ko" ? line.ko : line.en}` }] : [];
  });

  const myDishes = mine.filter(isDish);
  const myTotal = myDishes.reduce((sum, p) => sum + (p.price_at_pick ?? 0) * p.qty, 0);
  const myUnpriced = myDishes.reduce((sum, p) => sum + (p.price_at_pick === null ? p.qty : 0), 0);
  const myCount = myDishes.reduce((sum, p) => sum + p.qty, 0);
  const answeredCount = counts.total - counts.noAnswer;

  return (
    <div className="has-bar space-y-5">
      <LiveRefresh groupId={group.id} roundId={round.id} />
      <ChatChime lines={chatAlerts} />
      <RoundBar round={round} counts={counts} />
      {(myDishes.length > 0 || isLeader) && (
        <StickyBar>
          <span aria-hidden className="text-2xl">{myDishes.length ? "🛒" : "📋"}</span>
          <a href="#my-answer" className="min-w-0 flex-1 leading-tight">
            {myDishes.length > 0 ? (
              <>
                <span className="block text-xs opacity-70">{t(`My picks · ${myCount}`, `내 메뉴 · ${myCount}개`)}</span>
                <span className="block truncate font-display text-lg font-extrabold">{totalLabel(myTotal, myUnpriced, lang)}</span>
              </>
            ) : (
              <>
                <span className="block text-xs opacity-70">{t("Answers so far", "지금까지 응답")}</span>
                <span className="block font-display text-lg font-extrabold">{t(`${answeredCount} of ${counts.total}`, `${counts.total}명 중 ${answeredCount}명`)}</span>
              </>
            )}
          </a>
          {isLeader
            ? <Link href={`/g/${code}/finalize`} className={`${buttonStyles.primary} min-h-12`}>{round.status === "open" ? t("Review & finalize", "확인하고 확정") : t("Order summary", "주문 요약")} <ArrowRight aria-hidden size={16} weight="bold" /></Link>
            : canAnswer && <Link href={`/g/${code}/my-pick`} className={`${buttonStyles.primary} min-h-12`}>{t("Edit my picks", "내 메뉴 수정")}</Link>}
        </StickyBar>
      )}
      <LunchTable answers={answers} round={round} userId={userId} />
      <div className="flex flex-wrap gap-2">
        <ShareButton title={group.name} text={shareText} url={inviteUrl} />
        {group.chat_link && (
          <a href={group.chat_link} target="_blank" rel="noreferrer" className={buttonStyles.secondary}><span aria-hidden>💬</span>{t("Open team chat", "팀 채팅 열기")}</a>
        )}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_460px] 2xl:grid-cols-[minmax(0,1fr)_540px]">
        <div className="space-y-5">
          {round.status === "finalized" && (
            <Card className="p-4 sm:p-5">
              <p className="font-display text-xl font-extrabold tracking-tight">{t("This round is finalized.", "이번 라운드는 확정되었습니다.")}</p>
              <p className="mt-1 text-sm text-muted">
                {isLeader ? t("Place the order, then mark it as ordered to open the next round.", "주문한 뒤 '주문 완료'를 누르면 다음 라운드가 열립니다.") : t("Your leader is placing the order. Want something else? Ask them to reopen the round.", "리더가 주문하고 있습니다. 메뉴를 바꾸고 싶다면 리더에게 다시 열어 달라고 하세요.")}
              </p>
              {isLeader && (
                <ActionForm action={reopenRound} hidden={{ code, round: round.id }}>
                  <Button look="secondary" className="mt-3"><span aria-hidden>↩️</span>{t("Reopen to change picks", "다시 열어 메뉴 바꾸기")}</Button>
                </ActionForm>
              )}
            </Card>
          )}
          {phase === "closed" && !canAnswer && (
            <Card className="p-4 sm:p-5">
              <p className="font-display text-xl font-extrabold tracking-tight"><span aria-hidden>🔒 </span>{t("Picks are closed.", "주문이 마감되었습니다.")}</p>
              <p className="mt-1 text-sm text-muted">
                {isLeader ? t("Finalize the round, or reopen it for someone who missed it.", "라운드를 확정하거나, 놓친 사람에게 다시 열어 주세요.")
                  : t(`The deadline was ${formatTime(round.deadline!)}. If you missed it, ask your leader to reopen it for you.`, `마감은 ${formatTime(round.deadline!)}였어요. 놓쳤다면 리더에게 다시 열어 달라고 하세요.`)}
              </p>
            </Card>
          )}
          <MyAnswer code={code} group={group} round={round} mine={mine} canAnswer={canAnswer} />
          {round.status === "finalized" && (
            <SharesCard code={code} round={round} shares={shares} summaries={summaries} paid={paid}
              paymentNote={group.payment_note} userId={userId} isLeader={isLeader} />
          )}
          {canAnswer && <FavouritesRow code={code} group={group} round={round} />}
          {canAnswer && <RestaurantList code={code} group={group} round={round} suggestions={suggestions} members={members} />}
        </div>
        <MembersPanel answers={answers} suggested={await suggestedRestaurants(code, suggestions, members)} paid={round.status === "finalized" ? paid : undefined}
          chats={chats} chatButton={round.status === "open" && <QuickChatButton code={code} round={round.id} current={chats.get(userId) ?? null} lang={lang} />}>
          {isLeader && round.status === "open" && counts.noAnswer > 0 && (
            <ActionForm action={remindNoAnswer} hidden={{ code, round: round.id }}>
              <Button look="secondary" className="mt-4 w-full"><span aria-hidden>🔔</span>{t(`Nudge ${counts.noAnswer} who haven't answered`, `미응답 ${counts.noAnswer}명에게 알림`)}</Button>
            </ActionForm>
          )}
          {isLeader && (
            <Link href={`/g/${code}/finalize`} className={`${buttonStyles.primary} mt-3 w-full`}>
              {round.status === "open" ? t("Review and finalize", "확인하고 확정하기") : t("Open summary", "주문 요약 보기")}
            </Link>
          )}
        </MembersPanel>
      </div>
    </div>
  );
}

/** Restaurants members suggested, the most suggested first, for the side panel. */
async function suggestedRestaurants(code: string, suggestions: Suggestion[], members: Member[]): Promise<SuggestedRestaurant[]> {
  if (suggestions.length === 0) return [];
  const restaurants = await getRestaurants();
  return [...new Set(suggestions.map((s) => s.restaurant_id))]
    .map((id) => ({
      restaurant: restaurants.find((r) => r.id === id)!,
      by: suggestions.filter((s) => s.restaurant_id === id).map((s) => members.find((m) => m.user_id === s.user_id)!).filter(Boolean),
      href: `/g/${code}/r/${id}`,
    }))
    .filter((s) => s.restaurant && s.by.length > 0)
    .sort((a, b) => b.by.length - a.by.length);
}

async function MyAnswer({ code, group, round, mine, canAnswer }: {
  code: string; group: Group; round: Round; mine: OrderPick[]; canAnswer: boolean;
}) {
  const hidden = { code, round: round.id };
  const { lang, t } = await getT();
  const dishes = mine.filter(isDish);
  const skipped = mine.some((p) => p.status === "skipped");
  const joining = mine.some((p) => p.status === "joining");
  const together = round.mode === "dine-in";
  const removed = dishes.length === 0 && mine.some((p) => p.status === "removed");

  if (!canAnswer && dishes.length === 0 && !skipped && !joining) return null;

  const last = canAnswer && dishes.length === 0 ? await lastPick(group.id, round.id) : null;
  return (
    <section id="my-answer" aria-label={t("Your answer", "내 응답")}>
      {removed && (
        <p role="alert" className="mb-3 rounded-xl bg-accent-soft p-3 text-sm font-semibold text-on-accent-soft">{t("Your leader removed your dish. Please pick again.", "리더가 메뉴를 뺐어요. 다시 골라 주세요.")}</p>
      )}
      {dishes.length > 0 ? (
        <Card className="border-accent! bg-accent! p-4 text-on-accent shadow-lift">
          <p className="text-xs font-bold tracking-wide text-brand-gold uppercase">{dishes.length === 1 ? t("Your pick", "내 메뉴") : t(`Your picks (${dishes.length})`, `내 메뉴 (${dishes.length})`)}</p>
          <ul className="mt-2 divide-y divide-on-accent/20">
            {dishes.map((pick) => (
              <li key={pick.id} className="flex items-center gap-4 py-2.5 first:pt-0 last:pb-0">
                <DishPhoto src={pick.menu_item!.photo} size={64} className="ring-2 ring-on-accent/30" />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg leading-snug font-bold tracking-tight">{dishName(pick.menu_item!, lang)}{pick.qty > 1 && ` x${pick.qty}`}</p>
                  <p className="text-sm text-on-accent/80">
                    {[restaurantName(pick.menu_item!.restaurant, lang), optionsLabel(pick.options), pick.note, totalLabel((pick.price_at_pick ?? 0) * pick.qty, pick.price_at_pick === null ? pick.qty : 0, lang)].filter(Boolean).join(", ")}
                  </p>
                </div>
                {canAnswer && (
                  <div className="flex shrink-0 flex-col items-end sm:flex-row sm:items-center">
                    <Link href={`/g/${code}/my-pick?line=${pick.id}`} className="inline-flex min-h-9 items-center rounded-full bg-brand-gold px-3 text-sm font-bold text-ink transition hover:brightness-95">{t("Change", "변경")}</Link>
                    <ActionForm action={removeMyPick} hidden={{ ...hidden, line: pick.id }}>
                      <button aria-label={t(`Remove ${pick.menu_item!.name}`, `${dishName(pick.menu_item!, lang)} 빼기`)} className="ml-2 min-h-9 cursor-pointer rounded-full bg-brand-red px-3 text-sm font-bold text-white transition hover:brightness-95">{t("Remove", "빼기")}</button>
                    </ActionForm>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {canAnswer && (
            <p className="mt-3 border-t border-on-accent/20 pt-3 text-sm text-on-accent/85">
              {t("Want something else too? Add more dishes from any restaurant below.", "더 드시고 싶나요? 아래 어느 식당에서든 메뉴를 추가하세요.")}
              {dishes.length > 1 && (() => {
                const total = dishes.reduce((sum, p) => sum + (p.price_at_pick ?? 0) * p.qty, 0);
                const unpriced = dishes.reduce((sum, p) => sum + (p.price_at_pick === null ? p.qty : 0), 0);
                return <span className="block font-semibold text-on-accent">{t("Your total", "내 합계")}: {totalLabel(total, unpriced, lang)}</span>;
              })()}
            </p>
          )}
        </Card>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="w-full text-sm text-muted sm:w-auto sm:flex-1">
            {skipped ? t("You are not joining today. Pick a dish if that changes.", "오늘은 불참입니다. 마음이 바뀌면 메뉴를 고르세요.")
              : joining ? t("🙋 You're coming to eat together. You can also pre-order a dish below.", "🙋 같이 먹기로 했어요. 아래에서 메뉴를 미리 골라도 돼요.")
              : together ? t("We're eating together today. Tell the group if you're coming, so the leader can book a table.", "오늘은 같이 먹어요. 리더가 자리를 잡을 수 있게 참석 여부를 알려 주세요.")
              : t("Choose a restaurant below, or tell the group you are out.", "아래에서 식당을 고르거나, 불참이라고 알려 주세요.")}
          </p>
          {canAnswer && together && !joining && (
            <ActionForm action={setAnswer} hidden={{ ...hidden, status: "joining" }}>
              <Button><span aria-hidden>🙋</span>{t("I'm coming", "참석할게요")}</Button>
            </ActionForm>
          )}
          {canAnswer && skipped && (
            <ActionForm action={setAnswer} hidden={{ ...hidden, status: "cancelled" }}>
              <Button><span aria-hidden>🙋</span>{t("I'm joining after all", "참석할게요")}</Button>
            </ActionForm>
          )}
          {canAnswer && !skipped && (
            <ActionForm action={setAnswer} hidden={{ ...hidden, status: "skipped" }}>
              <Button look="secondary">{t("Not joining today", "오늘은 불참")}</Button>
            </ActionForm>
          )}
          {last && (
            <ActionForm action={repeatLastPick} hidden={{ ...hidden, pick: last.id }}>
              <Button look="secondary" className="py-2 text-left whitespace-normal">{t("Same as last time", "지난번과 같이")}: {lang === "en" ? last.name_en ?? last.name : last.name}</Button>
            </ActionForm>
          )}
        </div>
      )}
    </section>
  );
}

async function lastPick(groupId: string, roundId: string) {
  const { supabase, user } = await getUser();
  const { data } = await supabase
    .from("order_items")
    .select(`${PICK_COLUMNS}, round:order_rounds!inner(group_id, created_at)`)
    .eq("user_id", user.id)
    .eq("status", "confirmed")
    .eq("round.group_id", groupId)
    .neq("round_id", roundId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const pick = data as unknown as OrderPick | null;
  return pick?.menu_item ? { id: pick.id, name: pick.menu_item.name, name_en: pick.menu_item.name_en } : null;
}

/** The visitor's hearted dishes from this round's restaurants, one tap from picking. */
async function FavouritesRow({ code, group, round }: { code: string; group: Group; round: Round }) {
  const { lang, t } = await getT();
  const allowed = new Set(restaurantsForRound(group, await getRestaurants(), round.allowed_restaurant_ids).map((r) => r.id));
  const dishes = (await getFavourites()).filter((d) => allowed.has(d.restaurant_id));
  if (dishes.length === 0) return null;
  return (
    <section aria-label={t("Your favourites", "내 즐겨찾기")}>
      <h2 className="mb-3 flex items-center gap-2 font-display text-2xl font-extrabold tracking-tight">
        <Heart aria-hidden size={24} weight="fill" className="text-accent" />{t("Your favourites", "내 즐겨찾기")}
      </h2>
      <ul className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:-mx-0 sm:px-0">
        {dishes.map((dish) => (
          <li key={dish.id} className="relative w-40 shrink-0 snap-start sm:w-44">
            <Link href={`/g/${code}/r/${dish.restaurant_id}?dish=${dish.id}`}
              className="group block h-full rounded-[20px] border border-line bg-surface p-2.5 transition duration-200 hover:-translate-y-0.5 hover:border-ink hover:shadow-lift">
              <DishPhoto src={dish.photo} alt="" sizes="176px" className="aspect-square w-full" />
              <span className="mt-2 line-clamp-2 leading-snug font-bold">{dishName(dish, lang)}</span>
              <span className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                <BrandLogo restaurant={dish.restaurant} size={22} /><span className="truncate">{restaurantName(dish.restaurant, lang)}</span>
              </span>
              <span className={`mt-1 block text-sm ${dish.price === null ? "text-muted" : "font-bold"}`}>{formatKrw(dish.price, lang)}</span>
            </Link>
            <span className="absolute top-4 right-4"><FavouriteButton code={code} dishId={dish.id} dishLabel={dishName(dish, lang)} on /></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// 4 photos on a phone, 5 up to a laptop, 7 on a wide screen. More would mean hundreds of brand
// photos per page, which slows the brands' servers and Vercel's monthly image allowance.
const SHOW_FROM: Record<number, string> = { 4: "hidden sm:block", 5: "hidden 2xl:block", 6: "hidden 2xl:block" };

async function RestaurantList({ code, group, round, suggestions, members }: {
  code: string; group: Group; round: Round; suggestions: Suggestion[]; members: Member[];
}) {
  const pinned = round.allowed_restaurant_ids;
  const { lang, t } = await getT();
  const suggesters = (id: string) => suggestions.filter((s) => s.restaurant_id === id)
    .map((s) => members.find((m) => m.user_id === s.user_id)!).filter(Boolean);
  // Suggested restaurants come first, the most suggested at the top; then ones with dish photos;
  // otherwise nearest first.
  const restaurants = restaurantsForRound(group, await getRestaurants(), pinned)
    .map((r, i) => ({ ...r, by: suggesters(r.id), pictured: r.menu_items.some((d) => d.photo) ? 1 : 0, i }))
    .sort((a, b) => b.by.length - a.by.length || b.pictured - a.pictured || a.i - b.i);
  // Halal places near the group: tagged or reported halal, or a cuisine that often is (each card
  // says which). One with a menu here gets the Halal type; one without is listed too, by distance.
  const { places, reports } = await getHalalData();
  const halal = places
    .map((place) => ({ place, status: halalStatus(place, reports), d: Math.round(distanceMeters(group, place)) }))
    .filter(({ status, d }) => status.kind !== "none" && status.level !== "not_halal" && d <= 3000);
  const halalMenus = new Set(halal.map((h) => h.place.restaurant_id).filter(Boolean));
  const listed = new Set(restaurants.map((r) => r.id));
  const withHalal = (items: FinderItem[]) => {
    const lead = (i: number) => restaurants[i].by.length > 0 || restaurants[i].pictured > 0;
    const rest = items.map((item, i) => ({ item, d: restaurants[i].distance ?? Infinity })).filter((_, i) => !lead(i));
    const extra = pinned.length ? [] : halal.filter((h) => !h.place.restaurant_id || !listed.has(h.place.restaurant_id)).map(({ place, status, d }) => ({ d, item: {
      id: place.id,
      text: [place.name, place.name_en, place.cuisine, "halal 할랄"].filter(Boolean).join(" ").toLowerCase(),
      kinds: ["halal" as const],
      card: (
        <Link href={`/places/${place.id}#halal`} className="group block rounded-[20px] border border-t-4 border-line border-t-brand-blue bg-surface p-4 transition duration-200 hover:-translate-y-0.5 hover:border-ink hover:shadow-lift">
          <span className="flex items-center gap-3">
            <span aria-hidden className="flex size-[52px] shrink-0 items-center justify-center rounded-2xl bg-brand-blue-soft text-2xl">🥙</span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-2xl leading-tight font-extrabold tracking-tight">{place.name_en ?? place.name}</span>
              <span className="block text-sm text-muted">
                {[place.cuisine, formatDistance(d), t("menu not on Bapgo yet, so call or visit", "아직 밥고에 메뉴가 없어요. 전화나 방문으로 주문")].filter(Boolean).join(", ")}
              </span>
              <span className="mt-1.5 block"><HalalBadge status={status} lang={lang} /></span>
            </span>
            <ArrowRight aria-hidden size={20} className="shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-1 group-hover:text-ink" />
          </span>
        </Link>
      ),
    } }));
    return [...items.filter((_, i) => lead(i)), ...[...rest, ...extra].sort((a, b) => a.d - b.d).map((x) => x.item)];
  };
  if (restaurants.length === 0) {
    return <Card className="p-4 sm:p-5 text-sm text-muted">{t(`We have no restaurants listed near ${group.location_label} yet.`, `${group.location_label} 근처에 등록된 식당이 아직 없습니다.`)}</Card>;
  }
  return (
    <section aria-label={t("Restaurants", "식당")}>
      <h2 className="mb-3 font-display text-2xl font-extrabold tracking-tight">{pinned.length ? t("Restaurants for this round", "이번 라운드 식당") : t("Where to order from", "어디서 주문할까요")}</h2>
      <RestaurantFinder code={code} items={withHalal(restaurants.map((r, i) => {
          const dishes = [...r.menu_items].sort((a, b) => a.sort_order - b.sort_order);
          // A dish listed twice (under "new" and in its own section) shows once.
          const pictured = dishes.filter((d, n) => d.photo && dishes.findIndex((x) => x.name === d.name) === n);
          // Up to 7, spread across the menu; a short menu shows all of them.
          const photos = pictured.filter((_, n) => pictured.length <= 7 || n % 5 === 0).slice(0, 7);
          const priced = dishes.some((d) => d.price !== null);
          const kinds = [...restaurantKinds(r), ...(halalMenus.has(r.id) ? ["halal" as const] : [])];
          return {
            id: r.id,
            text: [r.name, r.name_en, r.name_ko, r.cuisine, ...dishes.flatMap((d) => [d.name, d.name_en])].filter(Boolean).join(" ").toLowerCase(),
            kinds,
            card: (
            <div className="rise" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
              <Link href={`/g/${code}/r/${r.id}`} className={`group block rounded-[20px] border border-t-4 bg-surface p-4 ${kinds.length ? TONE_EDGE[kindTone(kinds[0])] : ""} transition duration-200 hover:-translate-y-0.5 hover:border-ink hover:shadow-lift ${r.by.length ? "border-accent" : "border-line"}`}>
                {r.by.length > 0 && (
                  <span className="mb-3 flex items-center gap-2 text-sm font-semibold text-on-accent-soft">
                    <span className="flex -space-x-2">
                      {r.by.slice(0, 4).map((m) => <span key={m.user_id} className="rounded-xl ring-2 ring-surface"><Avatar src={m.avatar} name={m.name} size={30} /></span>)}
                    </span>
                    <span>
                      {r.by.length === 1
                        ? t(`${r.by[0].name} suggests this`, `${r.by[0].name}님의 추천`)
                        : t(`${r.by.slice(0, -1).map((m) => m.name).join(", ")} and ${r.by.at(-1)!.name} suggest this`, `${r.by.map((m) => m.name).join(", ")}님의 추천`)}
                    </span>
                  </span>
                )}
                <span className="flex items-center gap-3">
                  <BrandLogo restaurant={r} size={52} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-2xl leading-tight font-extrabold tracking-tight">{restaurantName(r, lang)}</span>
                    <span className="block text-sm text-muted">
                      {cuisineLabel(r, lang)}, {t(`${dishes.length} items`, `메뉴 ${dishes.length}개`)}
                      {!priced && t(", prices not published", ", 가격 미공개")}
                      {r.distance !== null && `, ${formatDistance(r.distance)}`}
                    </span>
                  </span>
                  <ArrowRight aria-hidden size={20} className="shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-1 group-hover:text-ink" />
                </span>
                <span aria-hidden className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-5 2xl:grid-cols-7">
                  {photos.map((d, n) => (
                    <DishPhoto key={d.id} src={d.photo} sizes="(max-width: 640px) 25vw, 160px"
                      className={`aspect-square w-full ${SHOW_FROM[n] ?? ""}`} />
                  ))}
                </span>
              </Link>
            </div>
            ),
          };
        }))} />
    </section>
  );
}
