import { describe, expect, it } from "vitest";
import {
  answerCounts, buildShares, buildSummary, distanceMeters, formatDistance, formatTime, fromSeoulInput,
  friendlyError, mayAnswer, memberAnswers, minimumShortfall, pilotMetrics, restaurantsForRound, roundCsv,
  roundPhase, sharesText, summaryText, toSeoulInput, totalLabel,
} from "../src/lib/round";
import type { Member, OrderPick, PickStatus, Restaurant } from "../src/lib/types";

const place = (id: string): Restaurant => ({
  id, name: `Place ${id}`, name_en: null, name_ko: null, cuisine: "Korean", logo: null, logo_bg: null, address: null, lat: 0, lng: 0, phone: null, delivery_link: null, place_id: null, menu_source: null, menu_source_name: null, menu_note: null, menu_updated: null, menu_checked: null,
});
const member = (id: string): Member => ({ user_id: id, role: "member", name: id, avatar: null });
function pick(user: string, status: PickStatus, rest: Partial<OrderPick> & { dish?: string; at?: string } = {}): OrderPick {
  const { dish = "Bibimbap", at: where = "a", ...fields } = rest;
  const hasDish = !["skipped", "cancelled", "removed", "joining"].includes(status);
  return {
    id: user, round_id: "r", user_id: user, qty: 1, options: {}, note: null, price_at_pick: 9000, status,
    menu_item: hasDish
      ? { id: dish, restaurant_id: where, name: dish, name_en: null, category_en: null, photo: null, price: 9000, category: "Menu", description: null, sort_order: 0, options: [], contains: null, may_contain: null, ingredients: [], allergen_source: null, allergen_note: null, allergen_gaps: [], restaurant: place(where) }
      : null,
    ...fields,
  };
}

describe("memberAnswers", () => {
  it("sorts everyone into picked, skipped or no answer", () => {
    const answers = memberAnswers(["a", "b", "c", "d", "e"].map(member), [
      pick("a", "draft"), pick("b", "skipped"), pick("c", "removed"), pick("d", "cancelled"),
    ]);
    expect(answers.map((x) => x.kind)).toEqual(["picked", "skipped", "no_answer", "no_answer", "no_answer"]);
    expect(answers[2]).toMatchObject({ removed: true });
    expect(answers[3]).toMatchObject({ removed: false });
    expect(answerCounts(answers)).toEqual({ picked: 1, joining: 0, skipped: 1, noAnswer: 3, total: 5 });
  });

  it("counts someone coming to eat together without a dish", () => {
    const answers = memberAnswers(["a", "b"].map(member), [pick("a", "joining"), pick("b", "draft")]);
    expect(answers.map((x) => x.kind)).toEqual(["joining", "picked"]);
    expect(answerCounts(answers)).toMatchObject({ picked: 1, joining: 1, noAnswer: 0 });
  });

  it("keeps every dish a person picked, across restaurants, and leaves out removed ones", () => {
    const [a] = memberAnswers([member("a")], [
      pick("a", "draft", { id: "a1", dish: "Burger", at: "a" }),
      pick("a", "draft", { id: "a2", dish: "Latte", at: "b", price_at_pick: 4500 }),
      pick("a", "removed", { id: "a3", dish: "Fries", at: "a" }),
    ]);
    expect(a.kind).toBe("picked");
    expect(a.kind === "picked" && a.picks.map((p) => p.menu_item!.name)).toEqual(["Burger", "Latte"]);
    const summaries = buildSummary([a]);
    expect(summaries.map((s) => [s.restaurant.id, s.total, s.people.map((p) => p.pick_id)])).toEqual([["a", 9000, ["a1"]], ["b", 4500, ["a2"]]]);
  });

  it("ignores picks from people who left the group", () => {
    expect(memberAnswers([member("a")], [pick("gone", "draft")]).map((x) => x.kind)).toEqual(["no_answer"]);
  });
});

describe("buildSummary", () => {
  const answers = memberAnswers(["a", "b", "c", "d"].map(member), [
    pick("a", "confirmed", { qty: 2, options: { Spicy: "Hot" }, note: "no egg" }),
    pick("b", "confirmed", { options: { Spicy: "Hot" } }),
    pick("c", "confirmed", { options: { Spicy: "Mild" } }),
    pick("d", "confirmed", { dish: "Chicken", at: "b", price_at_pick: 19000, qty: 2 }),
  ]);
  const [chicken, bibimbap] = buildSummary(answers);

  it("makes one list per restaurant with merged lines and totals", () => {
    expect(chicken.total).toBe(38000);
    expect(bibimbap.total).toBe(36000);
    expect(bibimbap.lines.map((l) => [l.options, l.qty, l.amount])).toEqual([["Hot", 3, 27000], ["Mild", 1, 9000]]);
    expect(bibimbap.people.find((p) => p.name === "a")?.amount).toBe(18000);
  });

  it("produces text ready to paste", () => {
    expect(summaryText(bibimbap, "Friday lunch")).toBe(
      "Place a · Friday lunch\nBibimbap (Hot) x3  ₩27,000\n  - a: no egg\nBibimbap (Mild) x1  ₩9,000\nTotal ₩36,000");
  });
});

describe("dishes without a published price", () => {
  const answers = memberAnswers(["a", "b", "c"].map(member), [
    pick("a", "draft", { price_at_pick: null, qty: 2 }),
    pick("b", "draft", { price_at_pick: 9000 }),
    pick("c", "draft", { dish: "Sub", at: "b", price_at_pick: null }),
  ]);
  const [mixed, none] = buildSummary(answers);

  it("never counts an unknown price as zero", () => {
    expect(mixed.total).toBe(9000);
    expect(mixed.unpriced).toBe(2);
    expect(totalLabel(mixed.total, mixed.unpriced)).toBe("₩9,000 + 2 items not priced");
    expect(totalLabel(none.total, none.unpriced)).toBe("Prices not listed");
    expect(totalLabel(7200, 0, "ko")).toBe("7,200원");
    expect(mixed.people.find((p) => p.name === "a")?.amount).toBeNull();
  });

  it("says so in the text for the restaurant", () => {
    expect(summaryText(none, "Lunch")).toBe("Place b · Lunch\nSub x1  Prices not listed\nTotal Prices not listed");
  });
});

describe("distance", () => {
  it("measures walking-scale distances sensibly", () => {
    const meters = distanceMeters({ lat: 37.503, lng: 127.0436 }, { lat: 37.5026, lng: 127.0402 });
    expect(meters).toBeGreaterThan(280);
    expect(meters).toBeLessThan(320);
    expect(formatDistance(347)).toBe("350 m");
    expect(formatDistance(1250)).toBe("1.3 km");
  });
});

describe("restaurantsForRound", () => {
  const office = { lat: 37.503, lng: 127.0436 };
  const near = { id: "near", lat: 37.5026, lng: 127.0402 };
  const nearer = { id: "nearer", lat: 37.5031, lng: 127.044 };
  const busan = { id: "busan", lat: 35.1, lng: 129.0 };

  it("lists nearby places, closest first", () => {
    expect(restaurantsForRound(office, [near, busan, nearer]).map((r) => r.id)).toEqual(["nearer", "near"]);
  });

  it("always includes chains, which have no single location", () => {
    const chain = { id: "chain", lat: null, lng: null };
    expect(restaurantsForRound(office, [chain, busan, near]).map((r) => [r.id, r.distance === null])).toEqual([["near", false], ["chain", true]]);
  });

  it("uses the leader's pins whatever the distance", () => {
    expect(restaurantsForRound(office, [near, busan], ["busan"]).map((r) => r.id)).toEqual(["busan"]);
  });
});

describe("deadlines", () => {
  const now = Date.parse("2026-12-07T02:00:00Z"); // 11:00 in Seoul
  const round = (deadline: string | null, status: "open" | "finalized" = "open") => ({ status, deadline, reopened_for: [] as string[] });

  it("is open, closing in the last 30 minutes, then closed", () => {
    expect(roundPhase(round(null), now)).toBe("open");
    expect(roundPhase(round("2026-12-07T03:00:00Z"), now)).toBe("open");
    expect(roundPhase(round("2026-12-07T02:20:00Z"), now)).toBe("closing");
    expect(roundPhase(round("2026-12-07T01:59:00Z"), now)).toBe("closed");
    expect(roundPhase(round("2026-12-07T01:59:00Z", "finalized"), now)).toBe("finalized");
  });

  it("locks everyone after the deadline except people reopened or asked to repick", () => {
    const closed = { ...round("2026-12-07T01:00:00Z"), reopened_for: ["b"] };
    expect(mayAnswer(closed, "a", [], now)).toBe(false);
    expect(mayAnswer(closed, "b", [], now)).toBe(true);
    expect(mayAnswer(closed, "c", [pick("c", "removed")], now)).toBe(true);
  });

  it("reads and writes Seoul time for the deadline field", () => {
    expect(fromSeoulInput("2026-12-07T11:20")).toBe("2026-12-07T02:20:00.000Z");
    expect(toSeoulInput("2026-12-07T02:20:00.000Z")).toBe("2026-12-07T11:20");
    expect(formatTime("2026-12-07T02:20:00.000Z")).toBe("11:20");
    expect(fromSeoulInput("soon")).toBeNull();
  });
});

describe("shares, fees and minimums", () => {
  const people = ["a", "b", "c"].map(member);
  people[0].department = "Design";
  const answers = memberAnswers(people, [
    pick("a", "draft", { id: "a1", price_at_pick: 9000 }),
    pick("b", "draft", { id: "b1", price_at_pick: 8000 }),
    pick("b", "draft", { id: "b2", dish: "Latte", at: "b", price_at_pick: null }),
    pick("c", "draft", { id: "c1", dish: "Latte", at: "b", price_at_pick: 4500 }),
  ]);
  const summaries = buildSummary(answers);
  const fees = [{ restaurant_id: "a", delivery_fee: 3000, min_order: 20000 }, { restaurant_id: "b", delivery_fee: null, min_order: 10000 }];

  it("splits each store's delivery fee between the people ordering from it, rounded up to 10 won", () => {
    const shares = buildShares(summaries, fees, "delivery", people);
    expect(shares.map((s) => [s.name, s.dishes, s.unpriced, s.fee, s.total])).toEqual([
      ["b", 8000, 1, 1500, 9500], ["c", 4500, 0, 0, 4500], ["a", 9000, 0, 1500, 10500],
    ]);
    expect(shares.find((s) => s.name === "a")?.department).toBe("Design");
  });

  it("charges no delivery fee for pickup or eating together", () => {
    expect(buildShares(summaries, fees, "pickup", people).every((s) => s.fee === 0)).toBe(true);
  });

  it("flags an order below the store's minimum, and only when the minimum is known", () => {
    const [a, b] = ["a", "b"].map((id) => summaries.find((s) => s.restaurant.id === id)!);
    expect(minimumShortfall(a, fees[0])).toBe(3000);
    expect(minimumShortfall(b, fees[1])).toBe(5500);
    expect(minimumShortfall(a, undefined)).toBeNull();
  });

  it("writes who owes what for the chat, and a spreadsheet", () => {
    const shares = buildShares(summaries, fees, "delivery", people);
    const text = sharesText(shares, "Lunch", "Kakao Bank 3333", new Set(["c"]));
    expect(text).toContain("✅ c  ₩4,500");
    expect(text).toContain("⬜ a (Design)  ₩10,500 incl. ₩1,500 delivery");
    expect(text).toContain("Send to: Kakao Bank 3333");
    const csv = roundCsv(summaries, shares, new Set(["c"]));
    expect(csv.split("\n")[0]).toBe("Restaurant,Person,Department,Dish,Options,Qty,Amount (KRW),Note");
    expect(csv).toContain("c,,4500,0,0,4500,yes");
  });
});

describe("pilot metrics", () => {
  it("counts rounds, weeks, participation and the time to an order", () => {
    const rounds = [
      { id: "r", created_at: "2026-12-01T00:00:00Z", finalized_at: "2026-12-01T02:30:00Z", status: "ordered" as const },
      { id: "s", created_at: "2026-12-09T00:00:00Z", finalized_at: null, status: "open" as const },
    ];
    const picks = [pick("a", "confirmed", { created_at: "2026-12-01T02:00:00Z" }), pick("b", "skipped", { created_at: "2026-12-01T02:10:00Z" })];
    expect(pilotMetrics(rounds, picks, 4)).toEqual({ rounds: 1, weeksActive: 1, participation: 0.5, dishesPerRound: 1, minutesToFinalize: 30 });
  });
});

it("translates database error codes and hides unknown errors", () => {
  expect(friendlyError("round_closed")).toContain("finalized");
  expect(friendlyError('duplicate key on table "secret"')).toBe("Something went wrong. Please try again.");
});
