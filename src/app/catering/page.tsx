import { saveCateringRequest, setCateringStatus } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { AppHeader } from "@/components/app-header";
import { CopyButton } from "@/components/client-bits";
import { Button, Card, Field, PageTitle, Tag, inputStyles, textLink } from "@/components/ui";
import { getUser } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { formatKrw, toSeoulInput } from "@/lib/round";
import type { CateringRequest } from "@/lib/types";

// The three steps take the logo colours in turn.
const EDGES = ["border-t-brand-blue", "border-t-brand-gold", "border-t-brand-red"];

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Bapgo Catering", "밥고 케이터링") };
}

// What the suppliers say on their own sites (read 5 Dec 2026). No prices: neither publishes package
// prices for group orders; they quote by phone.
const SUPPLIERS = [
  {
    name: "본도시락 Bon Dosirak",
    emoji: "🍱",
    phone: "1644-6288",
    facts: [
      ["Group orders of 100 boxes or more go through the online form and are confirmed by phone within 3 days.", "100개 이상 단체 주문은 온라인으로 신청하고, 3일 이내 전화 상담 후 확정됩니다."],
      ["Under 100 boxes: call the Bon Dosirak store nearest the delivery address.", "100개 미만은 배송지 근처 매장에 전화로 주문합니다."],
      ["Offers regular weekday delivery (정기식) and boxes for meetings and seminars; container pickup costs extra and depends on the address.", "정기식, 회의·세미나 도시락이 있고, 용기 수거는 별도 비용이며 지역에 따라 협의가 필요합니다."],
    ],
    links: [
      ["Group order page", "단체 주문 안내", "https://www.bonif.co.kr/group/info?brdCd=BF104"],
      ["Menu", "메뉴", "https://www.bonif.co.kr/brand/menu?brdCd=BF104"],
      ["Find a store", "매장 찾기", "https://www.bonif.co.kr/brand/store?brdCd=BF104"],
    ],
  },
  {
    name: "한솥도시락 Hansot",
    emoji: "🍙",
    phone: "1644-3288",
    facts: [
      ["Has a group-order line (단체주문 1644-3288) and a set of recommended group lunchboxes.", "단체주문 전용 번호(1644-3288)와 추천 단체도시락이 있습니다."],
      ["Lunchboxes are best eaten within an hour; spoons come only with bibimbap, rice bowls and stews (100 won each extra).", "1시간 이내에 먹는 것이 가장 맛있고, 숟가락은 비빔·덮밥·찌개류에만 제공됩니다 (추가 시 100원)."],
      ["Menu prices are recommended prices and can differ by store.", "메뉴 가격은 권장가격이며 매장마다 다를 수 있습니다."],
    ],
    links: [
      ["Group order page", "단체 주문 안내", "https://www.hsd.co.kr/menu/menu_order"],
      ["Menu", "메뉴", "https://www.hsd.co.kr/menu/menu_list"],
    ],
  },
] as const;

const STATUS: Record<CateringRequest["status"], [string, string, "neutral" | "accent" | "ink"]> = {
  planned: ["Planned", "계획", "neutral"],
  requested: ["Asked the supplier", "업체에 요청함", "accent"],
  confirmed: ["Confirmed", "확정", "ink"],
  cancelled: ["Cancelled", "취소", "neutral"],
};

/** The message to read out on the phone or paste into the supplier's form, in Korean since that is what they read. */
function requestMessage(r: CateringRequest, groupName: string) {
  return [
    `[단체 도시락 문의] ${groupName}`,
    `날짜: ${r.event_date} ${r.deliver_at.slice(0, 5)} 도착`,
    `수량: ${r.headcount}인분`,
    r.budget_per_person ? `1인 예산: ${r.budget_per_person.toLocaleString("en-US")}원` : null,
    `배송지: ${r.address}`,
    r.note ? `요청 사항: ${r.note}` : null,
    "견적과 가능 여부 알려 주세요. 감사합니다.",
  ].filter(Boolean).join("\n");
}

/** Tomorrow's date in Seoul, as a date input wants it. */
const tomorrowInSeoul = () => toSeoulInput(new Date(Date.now() + 86_400_000).toISOString()).slice(0, 10);

export default async function CateringPage() {
  const { supabase, user } = await getUser();
  const { lang, t } = await getT();
  const { data: rows } = await supabase
    .from("group_members")
    .select("role, group:groups(id, name, icon, location_label)")
    .eq("user_id", user.id);
  const groups = ((rows ?? []) as unknown as { role: string; group: { id: string; name: string; icon: string; location_label: string } }[]);
  const leading = groups.filter((g) => g.role === "leader").map((g) => g.group);
  const { data: requested } = await supabase
    .from("catering_requests")
    .select("*")
    .in("group_id", groups.map((g) => g.group.id))
    .order("event_date", { ascending: false })
    .limit(30);
  const requests = (requested ?? []) as (CateringRequest & { group_id: string })[];
  const nameOf = (id: string) => groups.find((g) => g.group.id === id)?.group;
  const canEdit = (id: string) => leading.some((g) => g.id === id);
  const tomorrow = tomorrowInSeoul();

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-5 sm:space-y-8 sm:py-8">
        <div>
          <p className="text-sm font-bold text-accent">{t("For meetings, workshops and team days", "회의, 워크숍, 팀 행사용")}</p>
          <PageTitle><span aria-hidden>🍱 </span>{t("Bapgo Catering", "밥고 케이터링")}</PageTitle>
          <p className="mt-3 max-w-[65ch] text-muted">
            {t("Compare dosirak and catering suppliers, book ahead, and send the supplier a ready-made request. Your group can follow it from planned to confirmed.",
              "도시락·케이터링 업체를 비교하고, 미리 예약하고, 준비된 요청서를 업체에 보내세요. 계획부터 확정까지 그룹이 함께 확인할 수 있어요.")}
          </p>
          <ol className="mt-4 grid grid-cols-3 gap-2 text-center text-xs font-semibold sm:max-w-lg sm:text-sm">
            {[["🔎", t("Compare", "비교")], ["📅", t("Book ahead", "미리 예약")], ["📨", t("Send request", "요청서 보내기")]].map(([icon, label], i) => (
              <li key={label} className={`rounded-2xl border-t-4 bg-surface px-2 py-3 shadow-lift ${EDGES[i]}`}><span aria-hidden className="block text-xl">{icon}</span><span className="text-muted">{i + 1}.</span> {label}</li>
            ))}
          </ol>
        </div>

        <section aria-label={t("Suppliers", "업체")} className="grid gap-4 md:grid-cols-2">
          {SUPPLIERS.map((s, i) => (
            <Card key={s.name} className={`border-t-4 p-5 ${EDGES[i + 1]}`}>
              <h2 className="font-display text-xl font-extrabold tracking-tight sm:text-2xl"><span aria-hidden>{s.emoji} </span>{s.name}</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {s.facts.map(([en, ko]) => <li key={en}>{lang === "ko" ? ko : en}</li>)}
              </ul>
              <div className="mt-3 flex flex-wrap gap-x-4">
                <a href={`tel:${s.phone}`} className={textLink}><span aria-hidden>📞</span>{s.phone}</a>
                {s.links.map(([en, ko, href]) => <a key={href} href={href} target="_blank" rel="noreferrer" className={textLink}>{lang === "ko" ? ko : en}</a>)}
              </div>
            </Card>
          ))}
        </section>
        <p className="-mt-4 text-xs text-muted">{t("From each brand's own site. Neither publishes group package prices: they quote on the phone, so set a budget below and ask.", "각 브랜드 공식 사이트 정보입니다. 단체 가격은 공개하지 않고 전화로 견적을 주므로, 아래에 예산을 적고 문의하세요.")}</p>

        {leading.length > 0 ? (
          <Card className="border-t-4 border-t-brand-blue p-4 sm:p-5">
            <h2 className="font-display text-xl font-extrabold tracking-tight sm:text-2xl">{t("Book a catering order", "케이터링 예약하기")}</h2>
            <p className="mb-4 text-sm text-muted">{t("Saved for your group, with a message you can paste into the supplier's form or read on the phone. Book at least 3 days ahead for 100+ boxes.", "그룹에 저장되고, 업체 신청서에 붙여 넣거나 전화로 읽을 메시지가 만들어져요. 100개 이상은 최소 3일 전에 예약하세요.")}</p>
            <ActionForm action={saveCateringRequest} className="grid gap-3 sm:grid-cols-2">
              <Field label={t("Group", "그룹")}>
                <select name="group" className={inputStyles}>
                  {leading.map((g) => <option key={g.id} value={g.id}>{g.icon} {g.name}</option>)}
                </select>
              </Field>
              <Field label={t("Supplier", "업체")}>
                <input name="supplier" required maxLength={80} list="suppliers" defaultValue={SUPPLIERS[0].name} className={inputStyles} />
                <datalist id="suppliers">{SUPPLIERS.map((s) => <option key={s.name} value={s.name} />)}</datalist>
              </Field>
              <Field label={t("Date", "날짜")}><input name="date" type="date" required min={tomorrow} defaultValue={tomorrow} className={inputStyles} /></Field>
              <Field label={t("Delivered by", "도착 시간")}><input name="time" type="time" required defaultValue="12:00" className={inputStyles} /></Field>
              <Field label={t("How many people", "인원")}><input name="headcount" type="number" required min={1} max={5000} defaultValue={20} className={inputStyles} /></Field>
              <Field label={t("Budget per person (₩, optional)", "1인 예산 (원, 선택)")}><input name="budget" inputMode="numeric" placeholder="10000" className={inputStyles} /></Field>
              <div className="sm:col-span-2">
                <Field label={t("Deliver to", "배송지")}><input name="address" required maxLength={200} defaultValue={leading[0].location_label} className={inputStyles} /></Field>
              </div>
              <div className="sm:col-span-2">
                <Field label={t("Notes (optional)", "요청 사항 (선택)")} hint={t("For example: 3 vegetarian, 1 no pork, 2 peanut allergy. Count needs here yourself: people's food lists stay private.", "예: 채식 3, 돼지고기 제외 1, 땅콩 알레르기 2. 개인 식단 정보는 비공개라 직접 세어 적어 주세요.")}>
                  <textarea name="note" rows={2} maxLength={500} className={`${inputStyles} py-2.5`} />
                </Field>
              </div>
              <div className="sm:col-span-2"><Button>{t("Save plan", "계획 저장")}</Button></div>
            </ActionForm>
          </Card>
        ) : (
          <Card className="p-4 sm:p-5 text-sm text-muted">{t("Group organizers can book catering here. Create a group, or ask your organizer.", "그룹 담당자가 여기서 케이터링을 예약할 수 있어요. 그룹을 만들거나 담당자에게 요청하세요.")}</Card>
        )}

        {requests.length > 0 && (
          <section aria-label={t("Your group's catering", "그룹 케이터링")}>
            <h2 className="mb-3 font-display text-xl font-extrabold tracking-tight sm:text-2xl">{t("Planned and booked", "계획·예약 목록")}</h2>
            <ul className="space-y-3">
              {requests.map((r) => {
                const group = nameOf(r.group_id);
                const [en, ko, tone] = STATUS[r.status];
                return (
                  <li key={r.id}>
                    <Card className="p-4 sm:p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-lg font-extrabold tracking-tight">{r.supplier}</h3>
                        <Tag tone={tone}>{lang === "ko" ? ko : en}</Tag>
                        <span className="text-sm text-muted">{group?.icon} {group?.name}</span>
                      </div>
                      <p className="mt-1 text-sm">
                        {r.event_date} {r.deliver_at.slice(0, 5)} · {t(`${r.headcount} people`, `${r.headcount}명`)}
                        {r.budget_per_person !== null && ` · ${t("budget", "예산")} ${formatKrw(r.budget_per_person, lang)}/${t("person", "인")}`}
                        {r.budget_per_person !== null && ` · ${t("total about", "총 약")} ${formatKrw(r.budget_per_person * r.headcount, lang)}`}
                      </p>
                      <p className="text-sm text-muted">{r.address}{r.note && ` · ${r.note}`}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <CopyButton text={requestMessage(r, group?.name ?? "")} label={t("Copy request (Korean)", "요청서 복사")} />
                        {canEdit(r.group_id) && (["requested", "confirmed", "cancelled"] as const).filter((s) => s !== r.status).map((s) => (
                          <ActionForm key={s} action={setCateringStatus} hidden={{ request: r.id, status: s }}>
                            <Button look={s === "cancelled" ? "danger" : "secondary"}>{t(`Mark ${STATUS[s][0].toLowerCase()}`, `${STATUS[s][1]}(으)로 표시`)}</Button>
                          </ActionForm>
                        ))}
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
