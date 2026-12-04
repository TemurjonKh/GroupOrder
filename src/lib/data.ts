import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient as createPublicClient } from "@supabase/supabase-js";
import { createClient } from "./supabase/server";
import { compactDish } from "./map-dish";
import type { HalalReport } from "./halal";
import { answerCounts, distanceMeters, mayAnswer, memberAnswers } from "./round";
import { MAP_DISH_COLUMNS, type FoodNeeds, type Group, type MapDish, type Member, type MenuItem, type OrderPick, type Suggestion, type Place, type Restaurant, type RestaurantFees, type Round } from "./types";

export const PICK_COLUMNS =
  "id, round_id, user_id, qty, options, note, price_at_pick, status, created_at, menu_item:menu_items(*, restaurant:restaurants(*))";

export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
});

export const getPicks = cache(async (roundIds: string[]) => {
  if (roundIds.length === 0) return [];
  const { supabase } = await getUser();
  const { data } = await supabase.from("order_items").select(PICK_COLUMNS).in("round_id", roundIds);
  return (data ?? []) as unknown as OrderPick[];
});

/** Everything the group pages share. Null when the visitor is not a member (row-level security hides the group). */
export const getGroupContext = cache(async (code: string) => {
  const { supabase, user } = await getUser();
  const { data: group, error } = await supabase.from("groups").select("*").eq("invite_code", code).maybeSingle<Group>();
  // A failed read is not "not a member": showing the Join page then loops, so surface the cause.
  if (error) throw new Error(`Could not read the group: ${error.message} (${error.code})`);
  if (!group) return null;

  const { data: rows } = await supabase
    .from("group_members")
    .select("user_id, role, department, profile:profiles(name, avatar)")
    .eq("group_id", group.id);
  const members = ((rows ?? []) as unknown as { user_id: string; role: Member["role"]; department: string | null; profile: { name: string; avatar: string | null } }[])
    .map((r): Member => ({ user_id: r.user_id, role: r.role, name: r.profile.name, avatar: r.profile.avatar, department: r.department }))
    .sort((a, b) => a.name.localeCompare(b.name));

  // The current round is the newest one not yet ordered, so the Hub and share links always land on it.
  const { data: round } = await supabase
    .from("order_rounds")
    .select("*")
    .eq("group_id", group.id)
    .neq("status", "ordered")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<Round>();

  const [picks, { data: suggested }, fees, paid] = await Promise.all([
    getPicks(round ? [round.id] : []),
    round
      ? supabase.from("restaurant_suggestions").select("restaurant_id, user_id, created_at").eq("round_id", round.id).order("created_at")
      : Promise.resolve({ data: [] }),
    getFees(group.id),
    getPaid(round ? [round.id] : []),
  ]);
  // Only current members count; someone who left takes their suggestion with them.
  const suggestions = ((suggested ?? []) as Suggestion[]).filter((s) => members.some((m) => m.user_id === s.user_id));
  const answers = memberAnswers(members, picks);
  // Everything of the caller's in this round: their dishes, or a "not joining" or "removed" row.
  const mine = picks.filter((p) => p.user_id === user.id);
  const state = round?.status ?? null;

  return {
    group,
    members,
    userId: user.id,
    isLeader: members.some((m) => m.user_id === user.id && m.role === "leader"),
    round,
    state,
    answers,
    counts: answerCounts(answers),
    mine,
    suggestions,
    fees,
    /** Who has paid in the current round. */
    paid: new Set(paid.map((p) => p.user_id)),
    canAnswer: round ? mayAnswer(round, user.id, mine) : false,
  };
});

/** The delivery fees and minimum orders the group's leaders entered. */
export const getFees = cache(async (groupId: string) => {
  const { supabase } = await getUser();
  const { data } = await supabase.from("group_restaurant_fees").select("restaurant_id, delivery_fee, min_order").eq("group_id", groupId);
  return (data ?? []) as RestaurantFees[];
});

/** Who has paid, for the given rounds. */
export const getPaid = cache(async (roundIds: string[]) => {
  if (roundIds.length === 0) return [];
  const { supabase } = await getUser();
  const { data } = await supabase.from("payments").select("round_id, user_id").in("round_id", roundIds);
  return (data ?? []) as { round_id: string; user_id: string }[];
});

export type RestaurantWithMenu = Restaurant & {
  menu_items: Pick<MenuItem, "id" | "name" | "name_en" | "photo" | "price" | "category" | "sort_order">[];
};

// Menus are public and read-only, and every group page needs all ~4,500 dishes, so the server
// keeps them for an hour instead of asking the database on each page load and live refresh.
// ponytail: per-server memory, so each new Vercel instance fetches once; reseeded menus show
// within the hour. Move to unstable_cache if the cold fetch ever matters.
const MENU_TTL_MS = 60 * 60 * 1000;
let menuCache: { at: number; rows: RestaurantWithMenu[] } | undefined;

export const getRestaurants = cache(async () => {
  if (menuCache && Date.now() - menuCache.at < MENU_TTL_MS) return menuCache.rows;
  // No login cookies: anyone may read menus, and the rows are shared between visitors.
  const supabase = createPublicClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { data } = await supabase
    .from("restaurants")
    .select("*, menu_items(id, name, name_en, photo, price, category, sort_order)")
    .order("name");
  if (data) menuCache = { at: Date.now(), rows: data as RestaurantWithMenu[] };
  return (data ?? []) as RestaurantWithMenu[];
});

/** Full facts (allergens included) for a few dishes, for the public front page. */
export async function getPublicDishes(ids: string[]) {
  if (ids.length === 0) return [];
  const supabase = createPublicClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { data } = await supabase.from("menu_items").select("*").in("id", ids);
  return (data ?? []) as MenuItem[];
}

/** Real dishes for decoration, taken in turn from each restaurant so all of them show. */
export async function getShowcase(count: number) {
  const restaurants = await getRestaurants();
  const pools = restaurants.map((r) =>
    [...r.menu_items].sort((a, b) => a.sort_order - b.sort_order).filter((d) => d.photo));
  const dishes: { name: string; photo: string | null }[] = [];
  for (let i = 0; dishes.length < count && pools.some((pool) => pool[i]); i++) {
    // Each name once: different menus can share one ("치즈스틱"), and pages key the showcase by name.
    for (const pool of pools) {
      const dish = pool[i * 3];
      if (dish && dishes.length < count && !dishes.some((d) => d.name === dish.name)) dishes.push(dish);
    }
  }
  return dishes;
}

export async function getRestaurantMenu(id: string) {
  const { supabase } = await getUser();
  const { data } = await supabase.from("restaurants").select("*, menu_items(*)").eq("id", id).maybeSingle();
  if (!data) return null;
  const restaurant = data as Restaurant & { menu_items: MenuItem[] };
  restaurant.menu_items.sort((a, b) => a.sort_order - b.sort_order);
  return restaurant;
}

/** The visitor's hearted dishes, newest first, each with its restaurant. Only their own are readable. */
export const getFavourites = cache(async () => {
  const { supabase } = await getUser();
  const { data } = await supabase
    .from("favourite_dishes")
    .select("menu_item:menu_items(*, restaurant:restaurants(*))")
    .order("created_at", { ascending: false });
  return ((data ?? []) as unknown as { menu_item: MenuItem & { restaurant: Restaurant } | null }[])
    .map((row) => row.menu_item).filter((dish) => dish !== null);
});

/** What the visitor avoids. Null until they have answered, which is different from avoiding nothing. */
export const getFoodNeeds = cache(async () => {
  const { supabase, user } = await getUser();
  const { data } = await supabase.from("food_needs").select("avoid, note").eq("user_id", user.id).maybeSingle<FoodNeeds>();
  return data;
});

export async function getMapData() {
  const { supabase } = await getUser();
  const [{ data: places }, { data: restaurants }] = await Promise.all([
    supabase.from("places").select("*").order("distance_m"),
    // The page carries every dish to the browser, so only the columns the map uses, in menu order.
    supabase.from("restaurants").select(`*, menu_items(${MAP_DISH_COLUMNS})`).order("name")
      .order("sort_order", { referencedTable: "menu_items" }),
  ]);
  const menus = (restaurants ?? []) as (Restaurant & { menu_items: MapDish[] })[];
  return { places: (places ?? []) as Place[], restaurants: menus.map((r) => ({ ...r, menu_items: r.menu_items.map(compactDish) })) };
}

const BRANCH_MAX_M = 3000;

/**
 * How far each restaurant is from the group: its own location, or for a chain its nearest branch
 * on the map. Null when neither is known.
 */
export async function getRestaurantDistances(group: { lat: number; lng: number }, restaurants: Pick<Restaurant, "id" | "lat" | "lng">[]) {
  const { supabase } = await getUser();
  const chains = restaurants.filter((r) => r.lat === null || r.lng === null).map((r) => r.id);
  const { data } = chains.length
    ? await supabase.from("places").select("restaurant_id, lat, lng").in("restaurant_id", chains)
    : { data: [] };
  const branches = (data ?? []) as { restaurant_id: string; lat: number; lng: number }[];
  return Object.fromEntries(restaurants.map((r) => {
    if (r.lat !== null && r.lng !== null) return [r.id, Math.round(distanceMeters(group, { lat: r.lat, lng: r.lng }))];
    const near = branches.filter((b) => b.restaurant_id === r.id).map((b) => distanceMeters(group, b));
    const nearest = near.length ? Math.min(...near) : Infinity;
    // A chain's branch far away is not the one the team orders from; a closer one we don't know is.
    return [r.id, nearest <= BRANCH_MAX_M ? Math.round(nearest) : null];
  })) as Record<string, number | null>;
}

/** Every place near campus with what members reported about it being halal. */
export async function getHalalData() {
  const { supabase, user } = await getUser();
  const [{ data: places }, { data: reports }] = await Promise.all([
    supabase.from("places").select("*").order("distance_m"),
    supabase.from("halal_reports").select("place_id, user_id, level, note, updated_at"),
  ]);
  return { places: (places ?? []) as Place[], reports: (reports ?? []) as HalalReport[], userId: user.id };
}

/** What members reported about one place. */
export async function getHalalReports(placeId: string) {
  const { supabase, user } = await getUser();
  const { data } = await supabase.from("halal_reports").select("place_id, user_id, level, note, updated_at").eq("place_id", placeId);
  return { reports: (data ?? []) as HalalReport[], userId: user.id };
}

/** One place on the map, with the menu it serves: a brand's, one members typed in, or none. */
export async function getPlace(id: string) {
  const { supabase } = await getUser();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data: place } = await supabase.from("places").select("*").eq("id", id).maybeSingle<Place>();
  if (!place) return null;
  const menu = place.restaurant_id ? await getRestaurantMenu(place.restaurant_id) : null;
  return { place, menu };
}
