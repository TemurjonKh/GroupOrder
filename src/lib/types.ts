export type Restaurant = {
  id: string;
  name: string;
  /** The other language's name for the KOR/ENG switch; null shows `name`. */
  name_en: string | null;
  name_ko: string | null;
  cuisine: string;
  logo: string | null;
  logo_bg: string | null;
  address: string | null;
  /** Null for a chain with no single location: available anywhere. */
  lat: number | null;
  lng: number | null;
  phone: string | null;
  delivery_link: string | null;
  /** Set for one independent restaurant's menu; null for a chain's menu, shared by its branches. */
  place_id: string | null;
  /** The page the menu was imported from. */
  menu_source: string | null;
  /** "Daangn" or "Polle" for a local menu; null for a chain's own site. */
  menu_source_name: string | null;
  menu_note: string | null;
  /** When the source last changed the menu, if it says. */
  menu_updated: string | null;
  menu_checked: string | null;
};

export type MenuOption = { name: string; choices: string[] };

export type MenuItem = {
  id: string;
  restaurant_id: string;
  name: string;
  /** English name and section for the language switch; null shows the original. */
  name_en: string | null;
  category_en: string | null;
  photo: string | null;
  /** Null when the brand does not publish a price. */
  price: number | null;
  category: string;
  description: string | null;
  sort_order: number;
  options: MenuOption[];
  /** Null when the brand publishes no allergen data for this dish. That means unknown, never "free from". */
  contains: string[] | null;
  may_contain: string[] | null;
  ingredients: string[];
  allergen_source: string | null;
  allergen_note: string | null;
  /** Parts of a set with no published data, so the set can never read as clear. */
  allergen_gaps: string[];
};

/** A dish as the food map gets it: everything it shows or searches, nothing it does not. */
export type MapDish = Omit<MenuItem, "restaurant_id" | "sort_order" | "options">;
export const MAP_DISH_COLUMNS = "id, name, name_en, category_en, photo, price, category, description, contains, may_contain, ingredients, allergen_source, allergen_note, allergen_gaps";

/** What a person avoids. Only they can read it. */
export type FoodNeeds = { avoid: string[]; note: string | null };

export type Place = {
  id: string;
  source: "openstreetmap" | "brand" | "daangn" | "polle";
  name: string;
  name_en: string | null;
  kind: string;
  cuisine: string | null;
  lat: number;
  lng: number;
  distance_m: number;
  address: string | null;
  phone: string | null;
  opening_hours: string | null;
  website: string | null;
  /** Tags added by OpenStreetMap volunteers, such as "vegan". */
  diet_tags: string[];
  /** The chain whose menu this branch serves, when it is in the database. */
  restaurant_id: string | null;
};

export type Group = {
  id: string;
  name: string;
  icon: string;
  lat: number;
  lng: number;
  location_label: string;
  invite_code: string;
  default_restaurant_ids: string[];
  /** "HH:MM:SS" in Seoul time: when picks close on a lunch day. */
  default_deadline: string;
  /** ISO weekdays, 1 = Monday. */
  lunch_days: number[];
  /** Each new round gets the next lunch day's deadline by itself. */
  auto_deadline: boolean;
  /** The team's KakaoTalk (or other) chat, to post the round in. */
  chat_link: string | null;
  /** Where to send money, e.g. "Kakao Bank 3333-…, Temur". */
  payment_note: string | null;
};

export type Role = "member" | "leader";
export type Member = { user_id: string; role: Role; name: string; avatar: string | null; department?: string | null };

export type RoundStatus = "open" | "finalized" | "ordered";
export type RoundMode = "delivery" | "pickup" | "dine-in";
export type Round = {
  id: string;
  group_id: string;
  title: string;
  deadline: string | null;
  mode: RoundMode;
  status: RoundStatus;
  allowed_restaurant_ids: string[];
  /** People the leader let answer after the deadline. */
  reopened_for: string[];
  created_at: string;
  finalized_at: string | null;
  ordered_at: string | null;
};

/** A store's delivery fee and minimum order for this group, as the leader entered them. Null is unknown. */
export type RestaurantFees = { restaurant_id: string; delivery_fee: number | null; min_order: number | null };

export type CateringRequest = {
  id: string;
  supplier: string;
  event_date: string;
  deliver_at: string;
  headcount: number;
  budget_per_person: number | null;
  address: string;
  note: string | null;
  status: "planned" | "requested" | "confirmed" | "cancelled";
  created_at: string;
};

/** A member suggesting a restaurant to their group for one round. */
export type Suggestion = { restaurant_id: string; user_id: string; created_at: string };

export type PickStatus = "draft" | "skipped" | "joining" | "confirmed" | "removed" | "cancelled";

/** An order_items row with its dish and restaurant attached. */
export type OrderPick = {
  id: string;
  round_id: string;
  user_id: string;
  qty: number;
  options: Record<string, string>;
  note: string | null;
  price_at_pick: number | null;
  status: PickStatus;
  created_at?: string;
  menu_item: (MenuItem & { restaurant: Restaurant }) | null;
};
