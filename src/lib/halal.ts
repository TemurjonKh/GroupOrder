import type { Place } from "./types";

/** Korea Tourism Organization's levels for Muslim-friendly restaurants, plus "not halal". */
export const HALAL_LEVELS = {
  certified: { emoji: "✅", en: "Halal certified", ko: "할랄 인증", hint: ["Certified by the Korea Muslim Federation (KMF) or another certifier.", "한국이슬람교중앙회(KMF) 등 인증 기관의 인증."] },
  self_certified: { emoji: "🟢", en: "Self-certified halal", ko: "자가 인증 할랄", hint: ["The owner says the meat is halal, without a certificate.", "인증서는 없지만 사장님이 할랄 고기라고 밝힘."] },
  muslim_friendly: { emoji: "🟡", en: "Muslim friendly", ko: "무슬림 프렌들리", hint: ["Some halal dishes, but alcohol may be served.", "할랄 메뉴가 있지만 주류를 팔 수 있음."] },
  pork_free: { emoji: "🐷🚫", en: "Pork free", ko: "돼지고기 없음", hint: ["No pork, but the other meat is not halal.", "돼지고기는 없지만 다른 고기는 할랄이 아님."] },
  not_halal: { emoji: "⛔", en: "Not halal", ko: "할랄 아님", hint: ["Someone checked: not halal.", "확인 결과 할랄 아님."] },
} as const;
export type HalalLevel = keyof typeof HALAL_LEVELS;
export const HALAL_LEVEL_KEYS = Object.keys(HALAL_LEVELS) as HalalLevel[];

export type HalalReport = { place_id: string; user_id: string; level: HalalLevel; note: string | null; updated_at: string };

// Cuisines that are often halal near Inha (Central Asian, Middle Eastern, South Asian). Often is not
// always, so these places are listed as "ask to confirm", never as halal.
export const OFTEN_HALAL = /kebab|kebob|케밥|uzbek|우즈벡|samarkand|사마르칸트|tashkent|타슈켄트|plov|kazakh|turk|튀르키예|터키|arab|아랍|lebanese|persian|afghan|pakistan|파키스탄|bangla|indian|인도|nepal|네팔|indonesia|인도네시아|malay|말레이|shawarma|샤와르마|halal|할랄/i;

export type HalalStatus = {
  /** "tagged": OpenStreetMap volunteers tagged it halal; "reported": members said so; "maybe": the cuisine is often halal. */
  kind: "tagged" | "reported" | "maybe" | "none";
  /** OpenStreetMap has diet:halal on it, whatever members said. */
  tagged: boolean;
  /** The level most members reported, if any. */
  level: HalalLevel | null;
  counts: Partial<Record<HalalLevel, number>>;
  notes: string[];
  mine: HalalReport | null;
};

/** What we can honestly say about one place: map tags and member reports, kept apart. */
export function halalStatus(place: Pick<Place, "id" | "name" | "name_en" | "cuisine" | "diet_tags">, reports: HalalReport[], userId?: string): HalalStatus {
  const own = reports.filter((r) => r.place_id === place.id);
  const counts: Partial<Record<HalalLevel, number>> = {};
  for (const r of own) counts[r.level] = (counts[r.level] ?? 0) + 1;
  // The most reported level wins; a tie goes to the more careful (later in the list) level.
  const level = (HALAL_LEVEL_KEYS.slice().reverse().sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0))[0]);
  const reported = own.length > 0 ? level : null;
  const tagged = place.diet_tags.includes("halal");
  const maybe = OFTEN_HALAL.test([place.name, place.name_en, place.cuisine].filter(Boolean).join(" "));
  return {
    kind: reported ? "reported" : tagged ? "tagged" : maybe ? "maybe" : "none",
    tagged,
    level: reported,
    counts,
    notes: own.map((r) => r.note).filter((n): n is string => Boolean(n)),
    mine: own.find((r) => r.user_id === userId) ?? null,
  };
}
