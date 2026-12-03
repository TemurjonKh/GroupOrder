// Runs the real migration and seed on embedded Postgres, with a stand-in for what
// Supabase provides (roles, auth schema, default grants), then checks the rules
// as real client roles rather than as the superuser.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { leftOut } from "../scripts/menu-helpers.mjs";

const LEADER = "00000000-0000-0000-0000-000000000001";
const MINJI = "00000000-0000-0000-0000-000000000002";
const DANA = "00000000-0000-0000-0000-000000000003";
const OUTSIDER = "00000000-0000-0000-0000-000000000004";

let db: PGlite;

async function as<T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) {
  await db.exec(user ? `set role authenticated; set request.jwt.claim.sub = '${user}'`
    : `set role anon; set request.jwt.claim.sub = ''`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec("reset role");
  }
}

const hoursFromNow = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();

let groupId: string;
let code: string;
let dish: { id: string; price: number; restaurant_id: string };

// Every group has an open round from the moment it exists; tests only adjust it.
async function startRound(deadline: string | null = null, allowed: string[] = []) {
  const { rows } = await db.query<{ id: string }>(
    "update order_rounds set deadline = $2, allowed_restaurant_ids = $3 where group_id = $1 and status = 'open' returning id",
    [groupId, deadline, allowed]);
  return rows[0].id;
}
const pick = (user: string, round: string) =>
  as(user, "select set_my_pick($1, $2, 1, '{}', null)", [round, dish.id]);
async function pickStatus(user: string, round: string) {
  const rows = await db.query<{ status: string }>(
    "select status from order_items where round_id = $1 and user_id = $2", [round, user]);
  return rows.rows[0]?.status;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync("supabase/local/bootstrap.sql", "utf8"));
  // pg_cron only exists on hosted Supabase.
  for (const file of readdirSync("supabase/migrations").filter((f) => !f.endsWith("_cron.sql")).sort()) {
    await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  }
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values
    ('${LEADER}', 'leader@x.co', '{"name":"Temur"}'), ('${MINJI}', 'minji@x.co', '{"name":"Minji"}'),
    ('${DANA}', 'dana@x.co', '{}'), ('${OUTSIDER}', 'out@x.co', '{"name":"Out"}')`);
  dish = (await db.query<typeof dish>("select id, price, restaurant_id from menu_items where price is not null limit 1")).rows[0];
});

beforeEach(async () => {
  await db.exec("delete from groups; delete from notifications;");
  [{ code }] = await as<{ code: string }>(LEADER, "select create_group('Team', '🍱') as code");
  await as(MINJI, "select join_group($1)", [code]);
  await as(DANA, "select join_group($1)", [code]);
  groupId = (await db.query<{ id: string }>("select id from groups")).rows[0].id;
});

describe("accounts and groups", () => {
  it("creates a profile on sign up, falling back to the email name", async () => {
    const { rows } = await db.query<{ name: string }>("select name from profiles where id = $1", [DANA]);
    expect(rows[0].name).toBe("dana");
  });

  it("makes the creator a leader and joiners members", async () => {
    const rows = await as<{ user_id: string; role: string }>(LEADER,
      "select user_id, role from group_members order by user_id");
    expect(rows.map((r) => r.role)).toEqual(["leader", "member", "member"]);
  });

  it("rejects a wrong invite code", async () => {
    await expect(as(OUTSIDER, "select join_group('nope')")).rejects.toThrow("invalid_invite_code");
  });

  it("keeps groups, members and picks away from outsiders", async () => {
    const round = await startRound();
    await pick(MINJI, round);
    for (const table of ["groups", "group_members", "order_rounds", "order_items"]) {
      expect(await as(OUTSIDER, `select * from ${table}`), table).toEqual([]);
    }
    expect(await as(OUTSIDER, "select * from profiles where id = $1", [MINJI])).toEqual([]);
  });

  it("shows anonymous visitors menus and nothing else", async () => {
    for (const table of ["groups", "group_members", "profiles", "order_rounds", "order_items", "notifications"]) {
      expect(await as(null, `select * from ${table}`), table).toEqual([]);
    }
    expect((await as(null, "select * from menu_items")).length).toBeGreaterThan(0);
    await expect(as(null, "select group_preview($1)", [code])).rejects.toThrow("permission denied");
  });

  it("does not let a user move themselves into a company or edit others", async () => {
    await expect(as(MINJI, "update profiles set company_id = null where id = $1", [MINJI]))
      .rejects.toThrow("permission denied");
    await as(MINJI, "update profiles set name = 'hacked' where id = $1", [DANA]);
    const { rows } = await db.query<{ name: string }>("select name from profiles where id = $1", [DANA]);
    expect(rows[0].name).toBe("dana");
  });

  it("does not let a member promote themselves", async () => {
    await expect(as(MINJI, "select set_member_role($1, $2, 'leader')", [groupId, MINJI]))
      .rejects.toThrow("leader_only");
    await expect(as(MINJI, "update group_members set role = 'leader' where user_id = $1", [MINJI]))
      .resolves.toEqual([]);
    const { rows } = await db.query<{ role: string }>(
      "select role from group_members where user_id = $1", [MINJI]);
    expect(rows[0].role).toBe("member");
  });

  it("always keeps one leader", async () => {
    await expect(as(LEADER, "select remove_member($1, $2)", [groupId, LEADER]))
      .rejects.toThrow("group_needs_a_leader");
    await expect(as(LEADER, "select set_member_role($1, $2, 'member')", [groupId, LEADER]))
      .rejects.toThrow("group_needs_a_leader");
  });

  it("cancels a member's open pick when they leave", async () => {
    const round = await startRound();
    await pick(MINJI, round);
    await as(MINJI, "select remove_member($1, $2)", [groupId, MINJI]);
    expect(await pickStatus(MINJI, round)).toBe("cancelled");
  });
});

describe("picks", () => {
  it("takes the price from the menu and ignores direct writes", async () => {
    const round = await startRound();
    await pick(MINJI, round);
    const { rows } = await db.query<{ price_at_pick: number }>("select price_at_pick from order_items");
    expect(rows[0].price_at_pick).toBe(dish.price);
    await expect(as(MINJI, "update order_items set price_at_pick = 1")).resolves.toEqual([]);
    await expect(as(MINJI,
      "insert into order_items (round_id, user_id, menu_item_id, price_at_pick) values ($1, $2, $3, 1)",
      [round, DANA, dish.id])).rejects.toThrow("row-level security");
    expect((await db.query<{ price_at_pick: number }>("select price_at_pick from order_items")).rows)
      .toEqual([{ price_at_pick: dish.price }]);
  });

  it("keeps a finalized price when the menu changes later", async () => {
    const round = await startRound();
    await pick(MINJI, round);
    await as(LEADER, "select finalize_round($1)", [round]);
    await db.query("update menu_items set price = price + 5000 where id = $1", [dish.id]);
    const { rows } = await db.query<{ price_at_pick: number }>("select price_at_pick from order_items");
    expect(rows[0].price_at_pick).toBe(dish.price);
    await db.query("update menu_items set price = $2 where id = $1", [dish.id, dish.price]);
  });

  it("allows one answer per person, which can change", async () => {
    const round = await startRound();
    await pick(MINJI, round);
    await as(MINJI, "select set_my_answer($1, 'skipped')", [round]);
    expect(await pickStatus(MINJI, round)).toBe("skipped");
    await pick(MINJI, round);
    const { rows } = await db.query("select * from order_items where round_id = $1", [round]);
    expect(rows).toHaveLength(1);
  });

  it("lets a person pick several dishes from different restaurants, each once", async () => {
    const round = await startRound();
    const other = (await db.query<{ id: string }>(
      "select id from menu_items where restaurant_id <> $1 and price is not null limit 1", [dish.restaurant_id])).rows[0].id;
    await pick(MINJI, round);
    await as(MINJI, "select set_my_pick($1, $2, 2, '{}', 'no ice')", [round, other]);
    // The same dish again changes it instead of adding a second line.
    await as(MINJI, "select set_my_pick($1, $2, 3, '{}', null)", [round, dish.id]);
    const lines = await db.query<{ menu_item_id: string; qty: number; status: string }>(
      "select menu_item_id, qty, status from order_items where round_id = $1 and user_id = $2 order by qty", [round, MINJI]);
    expect(lines.rows).toEqual([
      { menu_item_id: other, qty: 2, status: "draft" },
      { menu_item_id: dish.id, qty: 3, status: "draft" },
    ]);
    // Removing one dish keeps the other; "not joining" replaces them all with one answer.
    const [line] = (await db.query<{ id: string }>("select id from order_items where menu_item_id = $1 and user_id = $2", [other, MINJI])).rows;
    await expect(as(DANA, "select remove_my_pick($1)", [line.id])).rejects.toThrow();
    await as(MINJI, "select remove_my_pick($1)", [line.id]);
    expect((await db.query("select 1 from order_items where round_id = $1 and user_id = $2", [round, MINJI])).rows).toHaveLength(1);
    await as(MINJI, "select set_my_answer($1, 'skipped')", [round]);
    expect((await db.query<{ status: string }>("select status from order_items where round_id = $1 and user_id = $2", [round, MINJI])).rows)
      .toEqual([{ status: "skipped" }]);
  });

  it("replaces all of a person's dishes with a new one when asked", async () => {
    const round = await startRound();
    const other = (await db.query<{ id: string }>(
      "select id from menu_items where restaurant_id <> $1 limit 1", [dish.restaurant_id])).rows[0].id;
    await pick(MINJI, round);
    await as(MINJI, "select replace_my_picks($1, $2, 2, '{}', null)", [round, other]);
    expect((await db.query<{ menu_item_id: string; qty: number }>(
      "select menu_item_id, qty from order_items where round_id = $1 and user_id = $2", [round, MINJI])).rows)
      .toEqual([{ menu_item_id: other, qty: 2 }]);
  });

  it("lets members suggest a restaurant, which only the suggester can take back", async () => {
    const round = await startRound();
    await as(MINJI, "select suggest_restaurant($1, $2)", [round, dish.restaurant_id]);
    await as(MINJI, "select suggest_restaurant($1, $2)", [round, dish.restaurant_id]);
    const seen = await as<{ user_id: string }>(DANA, "select user_id from restaurant_suggestions where round_id = $1", [round]);
    expect(seen).toEqual([{ user_id: MINJI }]);
    expect(await as(OUTSIDER, "select * from restaurant_suggestions")).toEqual([]);
    await expect(as(OUTSIDER, "select suggest_restaurant($1, $2)", [round, dish.restaurant_id])).rejects.toThrow("not_a_member");
    // Someone else cannot remove it, directly or through the function.
    await as(DANA, "select unsuggest_restaurant($1, $2)", [round, dish.restaurant_id]);
    await expect(as(DANA, "delete from restaurant_suggestions")).rejects.toThrow();
    expect((await db.query("select 1 from restaurant_suggestions")).rows).toHaveLength(1);
    await as(MINJI, "select unsuggest_restaurant($1, $2)", [round, dish.restaurant_id]);
    expect((await db.query("select 1 from restaurant_suggestions")).rows).toHaveLength(0);
  });

  it("keeps favourite dishes private and toggles them on and off", async () => {
    expect((await as<{ toggle_favourite: boolean }>(MINJI, "select toggle_favourite($1)", [dish.id]))[0].toggle_favourite).toBe(true);
    expect(await as(MINJI, "select menu_item_id from favourite_dishes")).toEqual([{ menu_item_id: dish.id }]);
    expect(await as(DANA, "select * from favourite_dishes")).toEqual([]);
    await expect(as(DANA, "insert into favourite_dishes (user_id, menu_item_id) values ($1, $2)", [MINJI, dish.id])).rejects.toThrow();
    await expect(as(DANA, "delete from favourite_dishes")).rejects.toThrow();
    expect((await as<{ toggle_favourite: boolean }>(MINJI, "select toggle_favourite($1)", [dish.id]))[0].toggle_favourite).toBe(false);
    expect((await db.query("select 1 from favourite_dishes")).rows).toHaveLength(0);
  });

  it("sends one ordered notice per person and lets a leader remove one dish at a time", async () => {
    const round = await startRound();
    const other = (await db.query<{ id: string }>(
      "select id from menu_items where restaurant_id <> $1 limit 1", [dish.restaurant_id])).rows[0].id;
    await pick(MINJI, round);
    await as(MINJI, "select set_my_pick($1, $2)", [round, other]);
    const [line] = (await db.query<{ id: string }>("select id from order_items where menu_item_id = $1 and user_id = $2", [other, MINJI])).rows;
    await expect(as(DANA, "select remove_pick_line($1)", [line.id])).rejects.toThrow("leader_only");
    await as(LEADER, "select remove_pick_line($1)", [line.id]);
    // One dish is left, so this is a change, not a request to pick again.
    expect(await as<{ type: string }>(MINJI, "select type from notifications")).toEqual([{ type: "pick_edited" }]);
    await as(MINJI, "select set_my_pick($1, $2)", [round, other]);
    await as(LEADER, "select finalize_round($1)", [round]);
    await as(LEADER, "select mark_ordered($1)", [round]);
    expect(await as<{ type: string }>(MINJI, "select type from notifications where type = 'ordered'")).toEqual([{ type: "ordered" }]);
  });

  it("blocks outsiders, and locks picks at the deadline unless the leader reopens for that person", async () => {
    const round = await startRound();
    await expect(pick(OUTSIDER, round)).rejects.toThrow("not_a_member");
    await db.query("update order_rounds set deadline = now() - interval '1 minute' where id = $1", [round]);
    await expect(pick(MINJI, round)).rejects.toThrow("deadline_passed");
    await expect(as(MINJI, "select reopen_for($1, $2)", [round, MINJI])).rejects.toThrow("leader_only");
    await as(LEADER, "select reopen_for($1, $2)", [round, MINJI]);
    await pick(MINJI, round);
    expect(await pickStatus(MINJI, round)).toBe("draft");
    await expect(pick(DANA, round)).rejects.toThrow("deadline_passed");
    expect(await as(MINJI, "select type from notifications")).toEqual([{ type: "reopened" }]);
  });

  it("accepts dishes whose brand publishes no price", async () => {
    const round = await startRound();
    const { rows } = await db.query<{ id: string }>("select id from menu_items where price is null limit 1");
    await as(MINJI, "select set_my_pick($1, $2)", [round, rows[0].id]);
    const picked = await db.query("select price_at_pick from order_items where user_id = $1", [MINJI]);
    expect(picked.rows).toEqual([{ price_at_pick: null }]);
  });

  it("enforces the leader's restaurant limit", async () => {
    const { rows } = await db.query<{ id: string }>(
      "select id from restaurants where id <> $1 limit 1", [dish.restaurant_id]);
    const round = await startRound(hoursFromNow(2), [rows[0].id]);
    await expect(pick(MINJI, round)).rejects.toThrow("restaurant_not_allowed");
  });

  it("tells a removed member to repick, and the repick counts", async () => {
    const round = await startRound();
    await pick(MINJI, round);
    await as(LEADER, "select remove_pick($1, $2)", [round, MINJI]);
    expect(await pickStatus(MINJI, round)).toBe("removed");
    expect(await as<{ type: string }>(MINJI, "select type from notifications")).toEqual([{ type: "repick" }]);
    await pick(MINJI, round);
    expect(await pickStatus(MINJI, round)).toBe("draft");
  });
});

describe("leader editing picks", () => {
  const edit = (who: string, round: string, target: string) =>
    as(who, "select leader_set_pick($1, $2, $3, 2, '{}', 'from leader')", [round, target, dish.id]);

  it("lets a leader set a member's pick after the deadline, and tells the member", async () => {
    const round = await startRound();
    await db.query("update order_rounds set deadline = now() - interval '1 minute' where id = $1", [round]);
    await edit(LEADER, round, DANA);
    expect(await pickStatus(DANA, round)).toBe("draft");
    expect(await as(DANA, "select type from notifications")).toEqual([{ type: "pick_edited" }]);
    const { rows } = await db.query<{ price_at_pick: number; qty: number }>("select price_at_pick, qty from order_items");
    expect(rows).toEqual([{ price_at_pick: dish.price, qty: 2 }]);
  });

  it("refuses non-leaders, outsiders as targets, and finalized rounds", async () => {
    const round = await startRound();
    await expect(edit(MINJI, round, DANA)).rejects.toThrow("leader_only");
    await expect(edit(LEADER, round, OUTSIDER)).rejects.toThrow("target_not_a_member");
    await as(LEADER, "select finalize_round($1)", [round]);
    await expect(edit(LEADER, round, DANA)).rejects.toThrow("round_not_open");
  });
});

describe("group location", () => {
  it("can be changed by leaders only, within valid coordinates", async () => {
    await as(LEADER, "update groups set lat = 35.1, lng = 129.0, location_label = 'Busan office'");
    const read = await as<{ lat: number }>(LEADER, "select lat from groups");
    expect(read[0].lat).toBe(35.1);
    await as(MINJI, "update groups set lat = 1");
    expect((await as<{ lat: number }>(LEADER, "select lat from groups"))[0].lat).toBe(35.1);
    await expect(as(LEADER, "update groups set lat = 500")).rejects.toThrow("groups_lat_range");
  });
});

describe("round lifecycle", () => {
  it("allows only leaders to run a round", async () => {
    const round = await startRound();
    for (const fn of ["finalize_round", "mark_ordered", "remind_no_answer"]) {
      await expect(as(MINJI, `select ${fn}($1)`, [round]), fn).rejects.toThrow("leader_only");
    }
    await expect(as(MINJI, "select remove_pick($1, $2)", [round, DANA])).rejects.toThrow("leader_only");
  });

  it("gives every new group exactly one open round", async () => {
    const rows = await as<{ title: string; status: string; deadline: string | null }>(MINJI,
      "select title, status, deadline from order_rounds");
    expect(rows).toEqual([{ title: "Lunch", status: "open", deadline: null }]);
    await expect(db.query("insert into order_rounds (group_id, title) values ($1, 'x')", [groupId]))
      .rejects.toThrow("one_open_round_per_group");
    await expect(as(LEADER, "select open_round($1, $2)", [groupId, LEADER])).rejects.toThrow("permission denied");
  });

  it("goes open, finalized, ordered and notifies people who ordered", async () => {
    const round = await startRound();
    await pick(MINJI, round);
    await as(DANA, "select set_my_answer($1, 'skipped')", [round]);
    await expect(as(LEADER, "select mark_ordered($1)", [round])).rejects.toThrow("round_not_finalized");
    await as(LEADER, "select finalize_round($1)", [round]); // before the deadline
    expect(await pickStatus(MINJI, round)).toBe("confirmed");
    expect(await pickStatus(DANA, round)).toBe("skipped");
    await expect(pick(MINJI, round)).rejects.toThrow("round_closed");
    await as(LEADER, "select mark_ordered($1)", [round]);
    expect(await as(MINJI, "select type from notifications")).toEqual([{ type: "ordered" }]);
    expect(await as(DANA, "select type from notifications")).toEqual([]);
    const open = await as<{ id: string }>(MINJI, "select id from order_rounds where status = 'open'");
    expect(open).toHaveLength(1); // the next round opens by itself
    expect(open[0].id).not.toBe(round);
  });
});

describe("reminders", () => {
  const queue = () => db.query("select queue_reminders()");
  const typesFor = async (user: string) => (await db.query<{ type: string }>(
    "select type from notifications where user_id = $1 order by sent_at", [user])).rows.map((r) => r.type);

  it("reminds only people with no answer, once per window", async () => {
    const round = await startRound(hoursFromNow(0.4));
    await pick(MINJI, round);
    await as(LEADER, "select set_my_answer($1, 'skipped')", [round]);
    await queue();
    await queue();
    expect(await typesFor(DANA)).toEqual(["reminder_30"]);
    expect(await typesFor(MINJI)).toEqual([]);
    expect(await typesFor(LEADER)).toEqual([]);
    await db.query("update order_rounds set deadline = now() + interval '10 minutes' where id = $1", [round]);
    await queue();
    expect(await typesFor(DANA)).toEqual(["reminder_30"]);
    await db.query("update order_rounds set deadline = now() + interval '4 minutes' where id = $1", [round]);
    await queue();
    await queue();
    expect(await typesFor(DANA)).toEqual(["reminder_30", "reminder_5"]);
  });

  it("stays quiet far from the deadline and after it", async () => {
    const round = await startRound(hoursFromNow(2));
    await queue();
    await db.query("update order_rounds set deadline = now() - interval '1 minute' where id = $1", [round]);
    await queue();
    expect(await typesFor(DANA)).toEqual([]);
  });

  it("cannot be triggered by clients", async () => {
    await expect(as(LEADER, "select queue_reminders()")).rejects.toThrow("permission denied");
    await expect(as(LEADER, "select handle_new_user()")).rejects.toThrow();
  });

  it("lets the leader remind no-answers and a user read only their own", async () => {
    const round = await startRound();
    await pick(MINJI, round);
    const [{ n }] = await as<{ n: number }>(LEADER, "select remind_no_answer($1) as n", [round]);
    expect(n).toBe(2); // leader and Dana
    await as(MINJI, "update notifications set read_at = now()");
    const { rows } = await db.query("select * from notifications where read_at is not null");
    expect(rows).toEqual([]);
    await expect(as(DANA, "update notifications set user_id = $1", [MINJI])).rejects.toThrow("permission denied");
  });
});

describe("business plan features", () => {
  it("lets only the leader set a round's title, deadline and mode", async () => {
    const round = await startRound();
    const args = [round, "Friday lunch", hoursFromNow(1), "dine-in"];
    await expect(as(MINJI, "select set_round_settings($1, $2, $3, $4)", args)).rejects.toThrow("leader_only");
    await expect(as(LEADER, "select set_round_settings($1, $2, $3, $4)", [round, "x", hoursFromNow(-1), "delivery"])).rejects.toThrow("deadline_in_past");
    await as(LEADER, "select set_round_settings($1, $2, $3, $4)", args);
    const [row] = await as<{ title: string; mode: string }>(MINJI, "select title, mode from order_rounds where id = $1", [round]);
    expect(row).toEqual({ title: "Friday lunch", mode: "dine-in" });
  });

  it("counts people coming to eat together, without a dish", async () => {
    const round = await startRound();
    await as(MINJI, "select set_my_answer($1, 'joining')", [round]);
    expect(await pickStatus(MINJI, round)).toBe("joining");
    const noAnswer = await db.query<{ user_id: string }>("select user_id from no_answer_members($1) order by user_id", [round]);
    expect(noAnswer.rows.map((r) => r.user_id)).toEqual([LEADER, DANA]);
    await pick(MINJI, round); // picking a dish replaces "coming"
    expect(await pickStatus(MINJI, round)).toBe("draft");
  });

  it("keeps fees and minimums per group, set by leaders only", async () => {
    await expect(as(MINJI, "select set_restaurant_fees($1, $2, 3000, 15000)", [groupId, dish.restaurant_id])).rejects.toThrow("leader_only");
    await as(LEADER, "select set_restaurant_fees($1, $2, 3000, 15000)", [groupId, dish.restaurant_id]);
    expect(await as(MINJI, "select delivery_fee, min_order from group_restaurant_fees")).toEqual([{ delivery_fee: 3000, min_order: 15000 }]);
    expect(await as(OUTSIDER, "select * from group_restaurant_fees")).toEqual([]);
    await as(LEADER, "select set_restaurant_fees($1, $2, null, null)", [groupId, dish.restaurant_id]);
    expect(await as(MINJI, "select * from group_restaurant_fees")).toEqual([]);
  });

  it("lets people mark themselves paid, and only a leader mark someone else", async () => {
    const round = await startRound();
    await as(MINJI, "select set_paid($1, $2, true)", [round, MINJI]);
    await expect(as(MINJI, "select set_paid($1, $2, true)", [round, DANA])).rejects.toThrow("leader_only");
    await as(LEADER, "select set_paid($1, $2, true)", [round, DANA]);
    await expect(as(OUTSIDER, "select set_paid($1, $2, true)", [round, OUTSIDER])).rejects.toThrow("not_a_member");
    expect((await as<{ user_id: string }>(DANA, "select user_id from payments order by user_id")).map((r) => r.user_id)).toEqual([MINJI, DANA]);
    await expect(as(MINJI, "insert into payments (round_id, user_id) values ($1, $2)", [round, DANA])).rejects.toThrow("permission denied");
  });

  it("sets each new round's deadline from the lunch schedule", async () => {
    await expect(as(MINJI, "select set_group_schedule($1, '{1,2,3,4,5,6,7}', '23:59', true)", [groupId])).rejects.toThrow("leader_only");
    await as(LEADER, "select set_group_schedule($1, '{1,2,3,4,5,6,7}', '23:59', true)", [groupId]);
    const [row] = await as<{ deadline: string | null }>(MINJI, "select deadline from order_rounds where status = 'open'");
    expect(row.deadline).not.toBeNull();
    expect(new Date(row.deadline!).getTime()).toBeGreaterThan(Date.now());
  });

  it("lets a person label their own department, and a leader anyone's", async () => {
    await as(MINJI, "select set_member_department($1, $2, ' Design ')", [groupId, MINJI]);
    await expect(as(MINJI, "select set_member_department($1, $2, 'x')", [groupId, DANA])).rejects.toThrow("leader_only");
    await as(LEADER, "select set_member_department($1, $2, 'Sales')", [groupId, DANA]);
    const rows = await as<{ department: string }>(LEADER, "select department from group_members where department is not null order by department");
    expect(rows.map((r) => r.department)).toEqual(["Design", "Sales"]);
  });

  it("keeps catering requests to the group, written by leaders", async () => {
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    const args = [groupId, "Bon Dosirak", tomorrow, "12:00", 30, 10000, "Inha Univ. Hi-Tech 101", null];
    await expect(as(MINJI, "select save_catering_request($1, $2, $3, $4, $5, $6, $7, $8)", args)).rejects.toThrow("leader_only");
    const [{ id }] = await as<{ id: string }>(LEADER, "select save_catering_request($1, $2, $3, $4, $5, $6, $7, $8) as id", args);
    await as(LEADER, "select set_catering_status($1, 'requested')", [id]);
    expect(await as(MINJI, "select supplier, status, headcount from catering_requests")).toEqual([{ supplier: "Bon Dosirak", status: "requested", headcount: 30 }]);
    expect(await as(OUTSIDER, "select * from catering_requests")).toEqual([]);
  });

  it("tells the Hub the round's state by invite code, with counts but no names", async () => {
    const round = await startRound(hoursFromNow(1));
    await pick(MINJI, round);
    await as(DANA, "select set_my_answer($1, 'skipped')", [round]);
    const [status] = await as<Record<string, unknown>>(null, "select * from hub_status($1)", [code]);
    expect(status).toMatchObject({ group_name: "Team", round_status: "open", answered: 1, not_joining: 1, no_answer: 1, members: 3 });
    expect(await as(null, "select * from hub_status('nope')")).toEqual([]);
  });
});

describe("food needs", () => {
  beforeEach(() => db.exec("delete from food_needs"));

  it("are saved and changed through the function", async () => {
    await as(MINJI, "select set_food_needs($1, $2)", [["pork", "vegan"], " kiwi "]);
    expect(await as(MINJI, "select avoid, note from food_needs")).toEqual([{ avoid: ["pork", "vegan"], note: "kiwi" }]);
    await as(MINJI, "select set_food_needs($1, $2)", [[], ""]);
    expect(await as(MINJI, "select avoid, note from food_needs")).toEqual([{ avoid: [], note: null }]);
  });
  it("stay private, even from a leader in the same group", async () => {
    await as(MINJI, "select set_food_needs($1)", [["peanut"]]);
    expect(await as(LEADER, "select * from food_needs where user_id = $1", [MINJI])).toEqual([]);
    expect(await as(OUTSIDER, "select * from food_needs")).toEqual([]);
    await expect(as(null, "select * from food_needs")).rejects.toThrow(/permission denied/);
    await expect(as(null, "select set_food_needs('{}')")).rejects.toThrow(/permission denied/);
  });
  it("cannot be written directly or filled with unknown values", async () => {
    await expect(as(MINJI, "insert into food_needs (user_id) values ($1)", [MINJI])).rejects.toThrow(/permission denied/);
    await as(MINJI, "select set_food_needs($1)", [["pork"]]);
    await expect(as(MINJI, "update food_needs set avoid = '{}'")).rejects.toThrow(/permission denied/);
    await expect(as(MINJI, "select set_food_needs($1)", [["pork", "<script>"]])).rejects.toThrow(/unknown_food_need/);
    await expect(as(MINJI, "select set_food_needs($1, $2)", [[], "x".repeat(301)])).rejects.toThrow();
  });
});

describe("local menus", () => {
  it("belong to one place each, say where they came from, and carry no allergen data", async () => {
    const rows = await as<{ menus: number; unlinked: number; no_source: number; allergens: number; prices: number; dishes: number }>(MINJI, `select
      count(distinct r.id)::int as menus,
      count(distinct r.id) filter (where p.restaurant_id is distinct from r.id)::int as unlinked,
      count(distinct r.id) filter (where r.menu_source not like 'https://%' or r.menu_source_name not in ('Daangn', 'Polle'))::int as no_source,
      count(*) filter (where m.contains is not null)::int as allergens,
      count(*) filter (where m.price is not null)::int as prices,
      count(*)::int as dishes
      from restaurants r join places p on p.id = r.place_id join menu_items m on m.restaurant_id = r.id
      -- Branch menus (data/restaurants/) are tested below; they take allergen data from their brand.
      where r.external_id is null`);
    expect(rows[0].menus).toBeGreaterThan(50);
    expect(rows[0]).toMatchObject({ unlinked: 0, no_source: 0, allergens: 0 });
    expect(rows[0].prices / rows[0].dishes).toBeGreaterThan(0.9);
  });

  it("add the places OpenStreetMap misses, still within 2 km", async () => {
    const rows = await as<{ source: string; count: number; furthest: number }>(MINJI,
      "select source, count(*)::int as count, max(distance_m) as furthest from places where source in ('daangn', 'polle') group by source order by source");
    expect(rows.map((r) => r.source)).toEqual(["daangn", "polle"]);
    for (const row of rows) expect(row.furthest).toBeLessThanOrEqual(2000);
  });

  it("cannot be changed by members", async () => {
    const dish = (await db.query<{ id: string }>("select m.id from menu_items m join restaurants r on r.id = m.restaurant_id where r.place_id is not null limit 1")).rows[0].id;
    await expect(as(MINJI, "update menu_items set price = 1 where id = $1 returning id", [dish])).resolves.toEqual([]);
    await expect(as(MINJI, "select save_member_dish(null, null, 'x', null, null, null, null, null, null, null)")).rejects.toThrow(/does not exist/);
    await expect(as(MINJI, "insert into menu_items (restaurant_id, name) select id, 'x' from restaurants limit 1")).rejects.toThrow();
  });
});

describe("places", () => {
  it("are everywhere to eat within 2 km of campus, for logged-in people only", async () => {
    const rows = await as<{ count: number; furthest: number }>(MINJI, "select count(*)::int as count, max(distance_m) as furthest from places");
    expect(rows[0].count).toBeGreaterThan(200);
    expect(rows[0].furthest).toBeLessThanOrEqual(2000);
    expect(await as(null, "select * from places")).toEqual([]);
    await expect(as(MINJI, "insert into places (source, source_id, name, kind, lat, lng, distance_m) values ('brand', 'x', 'x', 'x', 0, 0, 0)")).rejects.toThrow(/row-level security/);
  });
  it("link the chains' branches to their menus", async () => {
    const rows = await as<{ name: string; count: number }>(MINJI, `select r.name, count(*)::int as count from places p join restaurants r on r.id = p.restaurant_id group by r.name order by r.name`);
    expect(rows).toEqual(expect.arrayContaining([{ name: "BBQ", count: 1 }, { name: "버거킹 인하대역점", count: 3 }, { name: "Subway", count: 1 }]));
    expect(rows.length).toBeGreaterThan(10);
  });
  it("take halal reports: one per member, changeable, taken back with no level, never written directly", async () => {
    const [{ id }] = await as<{ id: string }>(MINJI, "select id from places where name = 'Halal Kebab'");
    await as(MINJI, "select set_halal_report($1, 'certified', ' KMF sign ')", [id]);
    await as(MINJI, "select set_halal_report($1, 'self_certified', null)", [id]);
    await as(DANA, "select set_halal_report($1, 'certified', null)", [id]);
    const rows = await as<{ user_id: string; level: string; note: string | null }>(LEADER, "select user_id, level, note from halal_reports where place_id = $1 order by level", [id]);
    expect(rows).toEqual([{ user_id: DANA, level: "certified", note: null }, { user_id: MINJI, level: "self_certified", note: null }]);
    await as(DANA, "select set_halal_report($1, null)", [id]);
    expect(await as(LEADER, "select 1 from halal_reports where place_id = $1", [id])).toHaveLength(1);
    await expect(as(MINJI, "select set_halal_report($1, 'probably')", [id])).rejects.toThrow(/check/);
    await expect(as(MINJI, "insert into halal_reports (place_id, user_id, level) values ($1, $2, 'certified')", [id, MINJI])).rejects.toThrow(/permission denied/);
    expect(await as(null, "select * from halal_reports").catch((e) => String(e))).toMatch(/permission denied/);
  });
});

describe("seed", () => {
  it("keeps unknown allergens unknown instead of empty", async () => {
    const { rows } = await db.query<{ unknown: number; empty_with_no_gaps: number; no_source: number }>(`select
      (select count(*)::int from menu_items where contains is null) as unknown,
      (select count(*)::int from menu_items where contains = '{}' and may_contain = '{}') as empty_with_no_gaps,
      (select count(*)::int from menu_items where contains is not null and allergen_source is null) as no_source`);
    expect(rows[0].unknown).toBeGreaterThan(0);
    expect(rows[0]).toMatchObject({ no_source: 0 });
    await expect(db.query("update menu_items set allergen_source = null where contains is not null")).rejects.toThrow(/allergen_data_has_a_source/);
  });

  it("holds real menus with a photo for every dish, except where the brand's robots.txt rules it out", async () => {
    const names = await db.query<{ name: string }>("select name from restaurants order by name");
    expect(names.rows.map((r) => r.name)).toEqual(expect.arrayContaining(["BBQ", "버거킹 인하대역점", "Subway"]));
    const { rows } = await db.query<{ dishes: number; no_photo: number; no_menu: number }>(`select
      (select count(*)::int from menu_items) as dishes,
      (select count(*)::int from menu_items m join restaurants r on r.id = m.restaurant_id where photo is null and r.name not in ('Isaac Toast', 'Gong Cha') and r.menu_source_name is null) as no_photo,
      (select count(*)::int from restaurants r where not exists (select 1 from menu_items m where m.restaurant_id = r.id)) as no_menu`);
    expect(rows[0].dishes).toBeGreaterThan(300);
    expect(rows[0]).toMatchObject({ no_photo: 0, no_menu: 0 });
  });
});

describe("branch menu import (data/restaurants/)", () => {
  const branch = () => db.query<{ restaurants: number; dishes: number; price: number; photo: string; places: number }>(`select
    (select count(*)::int from restaurants where external_id = 'naver-949880') as restaurants,
    (select count(*)::int from menu_items m join restaurants r on r.id = m.restaurant_id where r.external_id = 'naver-949880') as dishes,
    (select m.price from menu_items m join restaurants r on r.id = m.restaurant_id where r.external_id = 'naver-949880' and m.external_id = 'item-001') as price,
    (select m.photo from menu_items m join restaurants r on r.id = m.restaurant_id where r.external_id = 'naver-949880' and m.external_id = 'item-001') as photo,
    (select count(*)::int from places p join restaurants r on r.id = p.restaurant_id where r.external_id = 'naver-949880') as places`);

  it("loads all 122 Burger King dishes with their prices and our own photos, and updates in place when run again", async () => {
    const expected = { restaurants: 1, dishes: 122, price: 7200, photo: "/restaurants/burger-king-inha/item-001.webp", places: 3 };
    expect((await branch()).rows[0]).toEqual(expected);
    await db.exec(readFileSync("supabase/seed.sql", "utf8"));
    expect((await branch()).rows[0]).toEqual(expected);
  });

  it("loads every branch in full except alcohol, with photos that exist, in place of the menus they replace", async () => {
    for (const slug of readdirSync("data/restaurants")) {
      const { restaurant, menu } = JSON.parse(readFileSync(`data/restaurants/${slug}/menu.json`, "utf8"));
      const { rows } = await db.query<{ dishes: number; place: string | null }>(`select count(m.id)::int as dishes, r.place_id as place
        from restaurants r join menu_items m on m.restaurant_id = r.id where r.external_id = $1 group by r.id`, [restaurant.id]);
      expect(rows[0], slug).toEqual({ dishes: menu.filter((d: { category: string; name: string }) => !leftOut(d)).length, place: expect.any(String) });
    }
    const photos = await db.query<{ photo: string }>("select photo from menu_items where external_id is not null and photo is not null");
    expect(photos.rows.filter((r) => !existsSync(`public${r.photo}`))).toEqual([]);
    const names = await db.query<{ name: string }>("select name from restaurants where name in ('Burger King', 'Starbucks', 'Popeyes', '치즈웨이브', '이모떡')");
    expect(names.rows).toEqual([]);
  });
});
