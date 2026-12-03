import { describe, expect, it } from "vitest";
import { fromMinutes, planArrival, toMinutes, typicalPrepMinutes, walkMinutes, RIDER_PICKUP_MIN } from "../src/lib/round";
import { halalStatus, type HalalReport } from "../src/lib/halal";

describe("synchronized arrival", () => {
  const stops = [
    { id: "subway", name: "Subway", distance: 500, prep: 8 },
    { id: "bbq", name: "BBQ", distance: 1500, prep: 25 },
  ];

  it("orders the slowest store first so both arrive at the target", () => {
    const plan = planArrival(stops, "delivery", toMinutes("12:00"));
    expect(plan.map((p) => p.id)).toEqual(["bbq", "subway"]);
    // BBQ: 25 cooking + 8 to reach a rider + 1500 m at 250 m/min = 6 -> 39 min before noon.
    expect(fromMinutes(plan[0].orderAt)).toBe("11:21");
    // Subway: 8 cooking + 8 + 2 -> 18 min before noon.
    expect(fromMinutes(plan[1].orderAt)).toBe("11:42");
    for (const p of plan) expect(p.orderAt + p.prep + p.travel).toBe(toMinutes("12:00"));
  });

  it("plans pickup and dine-in so the food is ready on arrival, with no ride", () => {
    for (const mode of ["pickup", "dine-in"] as const) {
      const plan = planArrival(stops, mode, toMinutes("12:00"));
      expect(plan.every((p) => p.travel === 0 && p.readyAt === toMinutes("12:00"))).toBe(true);
      expect(fromMinutes(plan[0].orderAt)).toBe("11:35");
    }
  });

  it("uses a cautious distance when a branch is unknown, and says so", () => {
    const [p] = planArrival([{ id: "x", name: "X", distance: null, prep: 10 }], "delivery", 720);
    expect(p.guessedDistance).toBe(true);
    expect(p.travel).toBe(RIDER_PICKUP_MIN + 8);
  });

  it("wraps times and guesses cooking time from the cuisine", () => {
    expect(fromMinutes(-15)).toBe("23:45");
    expect(typicalPrepMinutes("Chicken")).toBe(25);
    expect(typicalPrepMinutes("Coffee")).toBe(7);
    expect(typicalPrepMinutes(null)).toBe(15);
    expect(walkMinutes(700)).toBe(10);
  });
});

describe("halal status", () => {
  const place = { id: "p1", name: "Halal Kebab", name_en: null, cuisine: "kebab", diet_tags: [] as string[] };
  const report = (user: string, level: HalalReport["level"], note: string | null = null): HalalReport => ({ place_id: "p1", user_id: user, level, note, updated_at: "" });

  it("calls a kebab shop 'ask to confirm', never halal, with no tag or report", () => {
    expect(halalStatus(place, []).kind).toBe("maybe");
    expect(halalStatus({ ...place, name: "김밥천국", cuisine: "korean" }, []).kind).toBe("none");
  });

  it("keeps the map tag and member reports apart", () => {
    const tagged = { ...place, diet_tags: ["halal"] };
    expect(halalStatus(tagged, [])).toMatchObject({ kind: "tagged", tagged: true, level: null });
    const s = halalStatus(tagged, [report("a", "not_halal")]);
    expect(s).toMatchObject({ kind: "reported", tagged: true, level: "not_halal" });
  });

  it("takes the most reported level, the more careful one on a tie, and finds your own", () => {
    const s = halalStatus(place, [report("a", "certified", "KMF sign"), report("b", "certified"), report("c", "pork_free")], "c");
    expect(s.level).toBe("certified");
    expect(s.counts).toEqual({ certified: 2, pork_free: 1 });
    expect(s.notes).toEqual(["KMF sign"]);
    expect(s.mine?.level).toBe("pork_free");
    expect(halalStatus(place, [report("a", "certified"), report("b", "muslim_friendly")]).level).toBe("muslim_friendly");
  });
});
