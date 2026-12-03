import type { Member, OrderPick, Restaurant, RestaurantFees, Round, RoundMode } from "./types";

const TIME_ZONE = "Asia/Seoul";

export type Answer =
  | { member: Member; kind: "picked"; picks: OrderPick[] }
  | { member: Member; kind: "joining" }
  | { member: Member; kind: "skipped" }
  | { member: Member; kind: "no_answer"; removed: boolean };

/** A dish someone is having: picked and not removed, cancelled or replaced by "not joining". */
export const isDish = (pick: OrderPick) => Boolean(pick.menu_item) && (pick.status === "draft" || pick.status === "confirmed");

/** A person can pick several dishes, from different restaurants; any one of them is an answer. */
export function memberAnswers(members: Member[], picks: OrderPick[]): Answer[] {
  return members.map((member): Answer => {
    const mine = picks.filter((p) => p.user_id === member.user_id);
    const dishes = mine.filter(isDish);
    if (dishes.length > 0) return { member, kind: "picked", picks: dishes };
    if (mine.some((p) => p.status === "joining")) return { member, kind: "joining" };
    if (mine.some((p) => p.status === "skipped")) return { member, kind: "skipped" };
    return { member, kind: "no_answer", removed: mine.some((p) => p.status === "removed") };
  });
}

export function answerCounts(answers: Answer[]) {
  const count = (kind: Answer["kind"]) => answers.filter((a) => a.kind === kind).length;
  return {
    picked: count("picked"),
    joining: count("joining"),
    skipped: count("skipped"),
    noAnswer: count("no_answer"),
    total: answers.length,
  };
}

// ------------------------------------------------------------------ deadlines

export type RoundPhase = "open" | "closing" | "closed" | "finalized" | "ordered";
export const CLOSING_SOON_MS = 30 * 60_000;

/** "Closing" is the last 30 minutes; "closed" is past the deadline but not yet finalized by the leader. */
export function roundPhase(round: Pick<Round, "status" | "deadline">, now = Date.now()): RoundPhase {
  if (round.status !== "open") return round.status;
  if (!round.deadline) return "open";
  const left = Date.parse(round.deadline) - now;
  return left <= 0 ? "closed" : left <= CLOSING_SOON_MS ? "closing" : "open";
}

/** Whether this person may still change their answer: the deadline locks everyone except those reopened or asked to repick. */
export function mayAnswer(round: Pick<Round, "status" | "deadline" | "reopened_for">, userId: string, mine: OrderPick[], now = Date.now()) {
  if (round.status !== "open") return false;
  if (roundPhase(round, now) !== "closed") return true;
  return round.reopened_for.includes(userId) || mine.some((p) => p.status === "removed");
}

/** "11:20" in Seoul. */
export const formatTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

/** A datetime-local value ("2026-12-05T11:20") for an instant, in Seoul time. */
export function toSeoulInput(iso: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour === "24" ? "00" : parts.hour}:${parts.minute}`;
}

/** The instant a datetime-local value means in Seoul (UTC+9 all year), or null when empty or malformed. */
export function fromSeoulInput(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+09:00`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export const MODE_LABELS: Record<RoundMode, [string, string, string]> = {
  delivery: ["🛵", "Delivery", "배달"],
  pickup: ["🛍️", "Pickup", "포장"],
  "dine-in": ["🍽️", "Eat together", "같이 먹기"],
};

export type SummaryLine = {
  dish: string;
  /** The English name for the screen; the copied order keeps the restaurant's own name. */
  dishEn: string | null;
  photo: string | null;
  options: string;
  qty: number;
  /** Sum of the known prices; `unpriced` counts the units without one. */
  amount: number;
  unpriced: number;
  notes: { who: string; note: string }[];
};
export type RestaurantSummary = {
  restaurant: Restaurant;
  lines: SummaryLine[];
  total: number;
  unpriced: number;
  people: { user_id: string; pick_id: string; name: string; amount: number | null; qty: number; dish: string; dishEn: string | null; options: string; note: string | null }[];
};

export const optionsLabel = (options: Record<string, string>) => Object.values(options).join(", ");

/** One list per restaurant: same dish with same options merges into one line. */
export function buildSummary(answers: Answer[]): RestaurantSummary[] {
  const summaries = new Map<string, RestaurantSummary>();
  for (const answer of answers) {
    if (answer.kind !== "picked") continue;
    const { member } = answer;
    for (const pick of answer.picks) {
      const dish = pick.menu_item!;
      let summary = summaries.get(dish.restaurant.id);
      if (!summary) {
        summary = { restaurant: dish.restaurant, lines: [], total: 0, unpriced: 0, people: [] };
        summaries.set(dish.restaurant.id, summary);
      }
      const options = optionsLabel(pick.options);
      const amount = pick.price_at_pick === null ? null : pick.price_at_pick * pick.qty;
      let line = summary.lines.find((l) => l.dish === dish.name && l.options === options);
      if (!line) {
        line = { dish: dish.name, dishEn: dish.name_en ?? null, photo: dish.photo, options, qty: 0, amount: 0, unpriced: 0, notes: [] };
        summary.lines.push(line);
      }
      line.qty += pick.qty;
      if (amount === null) {
        line.unpriced += pick.qty;
        summary.unpriced += pick.qty;
      } else {
        line.amount += amount;
        summary.total += amount;
      }
      if (pick.note) line.notes.push({ who: member.name, note: pick.note });
      summary.people.push({ user_id: member.user_id, pick_id: pick.id, name: member.name, amount, qty: pick.qty, dish: dish.name, dishEn: dish.name_en ?? null, options, note: pick.note });
    }
  }
  return [...summaries.values()].sort((a, b) => b.total - a.total || a.restaurant.name.localeCompare(b.restaurant.name));
}

export const PRICE_NOT_LISTED = "Price not listed";

/** "₩7,200" in English, "7,200원" in Korean. */
export const formatKrw = (amount: number | null, lang: "en" | "ko" = "en") =>
  amount === null ? (lang === "ko" ? "가격 미공개" : PRICE_NOT_LISTED)
    : lang === "ko" ? `${amount.toLocaleString("en-US")}원` : `₩${amount.toLocaleString("en-US")}`;

/** A total that never pretends to be complete when some prices are unknown. */
export function totalLabel(total: number, unpriced: number, lang: "en" | "ko" = "en") {
  if (unpriced === 0) return formatKrw(total, lang);
  if (lang === "ko") return total === 0 ? "가격 미공개" : `${formatKrw(total, lang)} + 가격 미공개 ${unpriced}개`;
  const items = unpriced === 1 ? "1 item" : `${unpriced} items`;
  return total === 0 ? "Prices not listed" : `${formatKrw(total)} + ${items} not priced`;
}

export const lineAmountLabel = (line: Pick<SummaryLine, "amount" | "unpriced">) => totalLabel(line.amount, line.unpriced);

/** Plain text for pasting into a delivery app, a phone call script or KakaoTalk. */
export function summaryText(summary: RestaurantSummary, roundTitle: string): string {
  const lines = summary.lines.flatMap((line) => [
    `${line.dish}${line.options ? ` (${line.options})` : ""} x${line.qty}  ${lineAmountLabel(line)}`,
    ...line.notes.map((n) => `  - ${n.who}: ${n.note}`),
  ]);
  return [`${summary.restaurant.name} · ${roundTitle}`, ...lines, `Total ${totalLabel(summary.total, summary.unpriced)}`].join("\n");
}

// ------------------------------------------------------------------ fees, minimums and shares

/** How far an order is below the store's minimum; null when it meets it or the minimum is unknown. */
export function minimumShortfall(summary: Pick<RestaurantSummary, "total">, fees: RestaurantFees | undefined) {
  if (fees?.min_order == null || summary.total >= fees.min_order) return null;
  return fees.min_order - summary.total;
}

/** Delivery fees only apply to delivery rounds. */
export const feeFor = (fees: RestaurantFees | undefined, mode: RoundMode) => (mode === "delivery" ? fees?.delivery_fee ?? 0 : 0);

export type Share = {
  user_id: string;
  name: string;
  department: string | null;
  /** Their dishes' known prices, and how many units have none. */
  dishes: number;
  unpriced: number;
  /** Their part of the delivery fees, split evenly between everyone ordering from each store, rounded up to 10 won. */
  fee: number;
  total: number;
};

/** What each person owes the organiser. */
export function buildShares(summaries: RestaurantSummary[], fees: RestaurantFees[], mode: RoundMode, members: Member[]): Share[] {
  const shares = new Map<string, Share>();
  for (const summary of summaries) {
    const people = [...new Set(summary.people.map((p) => p.user_id))];
    const fee = feeFor(fees.find((f) => f.restaurant_id === summary.restaurant.id), mode);
    const each = people.length && fee ? Math.ceil(fee / people.length / 10) * 10 : 0;
    for (const person of summary.people) {
      let share = shares.get(person.user_id);
      if (!share) {
        const member = members.find((m) => m.user_id === person.user_id);
        share = { user_id: person.user_id, name: person.name, department: member?.department ?? null, dishes: 0, unpriced: 0, fee: 0, total: 0 };
        shares.set(person.user_id, share);
      }
      if (person.amount === null) share.unpriced += person.qty;
      else share.dishes += person.amount;
    }
    for (const id of people) shares.get(id)!.fee += each;
  }
  return [...shares.values()]
    .map((s) => ({ ...s, total: s.dishes + s.fee }))
    .sort((a, b) => (a.department ?? "").localeCompare(b.department ?? "") || a.name.localeCompare(b.name));
}

/** Who owes what, for the team chat. */
export function sharesText(shares: Share[], roundTitle: string, paymentNote: string | null, paid: Set<string>) {
  return [
    `${roundTitle}: who owes what`,
    ...shares.map((s) => `${paid.has(s.user_id) ? "✅" : "⬜"} ${s.name}${s.department ? ` (${s.department})` : ""}  ${totalLabel(s.total, s.unpriced)}${s.fee ? ` incl. ₩${s.fee.toLocaleString("en-US")} delivery` : ""}`),
    ...(paymentNote ? [`Send to: ${paymentNote}`] : []),
  ].join("\n");
}

const csvCell = (value: string | number) => (/[",\n]/.test(String(value)) ? `"${String(value).replace(/"/g, '""')}"` : String(value));

/** A spreadsheet of the round: one row per dish, then the totals per person. */
export function roundCsv(summaries: RestaurantSummary[], shares: Share[], paid: Set<string>) {
  const rows: (string | number)[][] = [["Restaurant", "Person", "Department", "Dish", "Options", "Qty", "Amount (KRW)", "Note"]];
  for (const s of summaries) {
    for (const p of s.people) {
      const department = shares.find((x) => x.user_id === p.user_id)?.department ?? "";
      rows.push([s.restaurant.name, p.name, department, p.dish, p.options, p.qty, p.amount ?? "not listed", p.note ?? ""]);
    }
  }
  rows.push([], ["Person", "Department", "Dishes (KRW)", "Unpriced items", "Delivery share (KRW)", "Total (KRW)", "Paid"]);
  for (const s of shares) rows.push([s.name, s.department ?? "", s.dishes, s.unpriced, s.fee, s.total, paid.has(s.user_id) ? "yes" : "no"]);
  return rows.map((r) => r.map(csvCell).join(",")).join("\n");
}

// ------------------------------------------------------------------ pilot metrics

export type PilotMetrics = {
  rounds: number;
  weeksActive: number;
  /** Share of members who answered, averaged over rounds. */
  participation: number | null;
  dishesPerRound: number | null;
  /** Minutes from the first answer to the leader finalizing, the median over rounds. */
  minutesToFinalize: number | null;
};

/** The numbers the pilot is judged on, from finished rounds only. */
export function pilotMetrics(rounds: Pick<Round, "id" | "created_at" | "finalized_at" | "status">[], picks: OrderPick[], memberCount: number): PilotMetrics {
  const done = rounds.filter((r) => r.status !== "open");
  const weeks = new Set(done.map((r) => {
    const d = new Date(r.created_at);
    const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7)));
    return monday.toISOString().slice(0, 10);
  }));
  const per = done.map((r) => {
    const mine = picks.filter((p) => p.round_id === r.id);
    const answered = new Set(mine.filter((p) => isDish(p) || p.status === "skipped" || p.status === "joining").map((p) => p.user_id)).size;
    const first = mine.map((p) => p.created_at).filter(Boolean).sort()[0];
    const minutes = first && r.finalized_at ? (Date.parse(r.finalized_at) - Date.parse(first)) / 60_000 : null;
    return { answered, dishes: mine.filter(isDish).reduce((n, p) => n + p.qty, 0), minutes };
  });
  const average = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const minutes = per.map((p) => p.minutes).filter((m): m is number => m !== null && m >= 0).sort((a, b) => a - b);
  return {
    rounds: done.length,
    weeksActive: weeks.size,
    participation: memberCount ? average(per.map((p) => Math.min(1, p.answered / memberCount))) : null,
    dishesPerRound: average(per.map((p) => p.dishes)),
    minutesToFinalize: minutes.length ? minutes[Math.floor(minutes.length / 2)] : null,
  };
}

export function formatDistance(meters: number) {
  return meters < 1000 ? `${Math.round(meters / 10) * 10} m` : `${(meters / 1000).toFixed(1)} km`;
}

export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

const NEARBY_METERS = 3000;

/**
 * Restaurants for a round: the leader's pins if any, otherwise chains (which have no single
 * location) plus anything near the group, closest first.
 */
export function restaurantsForRound<R extends { id: string; lat: number | null; lng: number | null }>(
  group: { lat: number; lng: number },
  restaurants: R[],
  pinned: string[] = [],
) {
  return restaurants
    .map((r) => ({ ...r, distance: r.lat === null || r.lng === null ? null : distanceMeters(group, { lat: r.lat, lng: r.lng }) }))
    .filter((r) => (pinned.length ? pinned.includes(r.id) : r.distance === null || r.distance <= NEARBY_METERS))
    .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
}

// ------------------------------------------------------------------ synchronized arrival
// Orders from different restaurants should land at the same moment, so the hot food is not cold
// by the time the slowest store's arrives. Each store's lead time is its cooking time plus the
// trip; ordering from the slowest first, each at (arrival - lead), makes them arrive together.

/** A delivery rider through city traffic, stops included: about 15 km/h. */
export const RIDER_M_PER_MIN = 250;
/** Time for the delivery agency to assign a rider and for the rider to reach the store. */
export const RIDER_PICKUP_MIN = 8;
/** Walking pace, for pickup and eating in. */
export const WALK_M_PER_MIN = 70;
/** When a branch's distance is unknown, plan as if it were at the edge of the area. */
export const UNKNOWN_DISTANCE_M = 2000;

// Typical cooking times by kind of food. Estimates only: the leader can change each one to what
// the store or delivery app says.
const PREP_MINUTES: [RegExp, number][] = [
  [/chicken|치킨|pizza|피자/i, 25],
  [/coffee|cafe|café|카페|커피|dessert|디저트|ice cream|bubble tea/i, 7],
  [/burger|버거|sandwich|샌드위치|fast food|subway/i, 10],
  [/korean|한식|bunsik|분식|tteokbokki|떡볶이|dosirak|도시락/i, 15],
];
export function typicalPrepMinutes(cuisine: string | null | undefined) {
  return PREP_MINUTES.find(([re]) => re.test(cuisine ?? ""))?.[1] ?? 15;
}

export type ArrivalStop = { id: string; name: string; distance: number | null; prep: number };
export type ArrivalPlan = {
  id: string; name: string; prep: number;
  /** Minutes from the store to the table (rider or walk), and whether the distance was a guess. */
  travel: number; guessedDistance: boolean;
  /** Minutes after midnight, Seoul time. */
  orderAt: number; readyAt: number; arriveAt: number;
};

/**
 * When to order from each store so everything arrives at `target` (minutes after midnight).
 * Delivery: cook, then a rider brings it. Pickup: it is ready when you get to the store. Dine-in:
 * the pre-ordered food is ready as the team sits down.
 */
export function planArrival(stops: ArrivalStop[], mode: RoundMode, target: number): ArrivalPlan[] {
  return stops
    .map((stop) => {
      const meters = stop.distance ?? UNKNOWN_DISTANCE_M;
      const travel = mode === "delivery" ? RIDER_PICKUP_MIN + Math.ceil(meters / RIDER_M_PER_MIN) : 0;
      const prep = Math.max(0, Math.round(stop.prep));
      const readyAt = target - travel;
      return { id: stop.id, name: stop.name, prep, travel, guessedDistance: stop.distance === null, orderAt: readyAt - prep, readyAt, arriveAt: target };
    })
    .sort((a, b) => a.orderAt - b.orderAt);
}

/** Minutes to walk somewhere, for "leave the office at…". */
export const walkMinutes = (meters: number | null) => Math.ceil((meters ?? UNKNOWN_DISTANCE_M) / WALK_M_PER_MIN);

/** "HH:MM" to minutes after midnight, and back (wrapping around midnight). */
export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
export const fromMinutes = (minutes: number) => {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

// Seoul time always: the server runs in UTC, and server and browser must agree.
export function formatDate(iso: string, lang: "en" | "ko" = "en") {
  return new Intl.DateTimeFormat(lang === "ko" ? "ko-KR" : "en-GB", { timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short" }).format(new Date(iso));
}

const ERROR_MESSAGES: Record<string, [string, string]> = {
  leader_only: ["Only a group leader can do that.", "그룹 리더만 할 수 있습니다."],
  target_not_a_member: ["That person is no longer in this group.", "그 사람은 더 이상 이 그룹에 없습니다."],
  not_a_member: ["You are not a member of this group.", "이 그룹의 멤버가 아닙니다."],
  round_closed: ["This round is finalized, so answers can no longer change.", "라운드가 확정되어 응답을 더 바꿀 수 없습니다."],
  deadline_passed: ["The order deadline has passed. Ask your leader to reopen it for you.", "주문 마감 시간이 지났어요. 리더에게 다시 열어 달라고 하세요."],
  deadline_in_past: ["Please choose a deadline in the future.", "마감 시간은 미래로 정해 주세요."],
  date_in_past: ["Please choose a date from today on.", "오늘 이후 날짜를 골라 주세요."],
  round_not_open: ["This round has already been finalized.", "이미 확정된 라운드입니다."],
  round_not_finalized: ["Finalize the round first.", "먼저 라운드를 확정하세요."],
  restaurant_not_allowed: ["The leader did not allow this restaurant for this round.", "리더가 이번 라운드에 이 식당을 허용하지 않았습니다."],
  unknown_menu_item: ["That dish is no longer on the menu.", "더 이상 메뉴에 없는 음식입니다."],
  unknown_dish: ["That dish is no longer on the menu.", "더 이상 메뉴에 없는 음식입니다."],
  unknown_restaurant: ["That restaurant is no longer listed.", "더 이상 등록되지 않은 식당입니다."],
  invalid_invite_code: ["That invite code does not exist.", "없는 초대 코드입니다."],
  group_needs_a_leader: ["Promote another leader first: a group always needs one.", "먼저 다른 리더를 지정하세요. 그룹에는 리더가 꼭 있어야 합니다."],
};

/** Database functions raise short codes; turn them into a sentence for the user. */
export function friendlyError(message: string, lang: "en" | "ko" = "en") {
  const code = Object.keys(ERROR_MESSAGES).find((key) => message.includes(key));
  const [en, ko] = code ? ERROR_MESSAGES[code] : ["Something went wrong. Please try again.", "문제가 생겼습니다. 다시 시도해 주세요."];
  return lang === "ko" ? ko : en;
}
