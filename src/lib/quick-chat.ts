// Ready-made lines a member can post to the round with one tap; the keys match the check in
// supabase/migrations/20261208000200_quick_chat.sql.
export const QUICK_CHATS = [
  { key: "try_new", tone: "gold", emoji: "🌟", en: "Let's try something new!", ko: "새로운 거 먹어 봐요!" },
  { key: "suggest", tone: "blue", emoji: "🤔", en: "Can you guys suggest something?", ko: "추천해 줄 사람?" },
  { key: "anything", tone: "blue", emoji: "👍", en: "I'm fine with anything", ko: "아무거나 좋아요" },
  { key: "light", tone: "gold", emoji: "🥗", en: "Something light today", ko: "오늘은 가볍게 먹고 싶어요" },
  { key: "spicy", tone: "red", emoji: "🌶️", en: "Craving something spicy", ko: "매운 게 당겨요" },
  { key: "hungry", tone: "red", emoji: "😋", en: "Let's order soon, I'm hungry", ko: "배고파요, 빨리 주문해요" },
  { key: "late", tone: "blue", emoji: "🙏", en: "Running late, pick for me", ko: "늦어요, 대신 골라 주세요" },
] as const;

export type QuickChatKey = (typeof QUICK_CHATS)[number]["key"];
/** Bubble colours: the logo's gold, blue and red, each with a solid edge so the line stands out. */
export const TONE_STYLE = {
  gold: "bg-brand-gold-soft border-l-brand-gold",
  blue: "bg-brand-blue-soft border-l-brand-blue",
  red: "bg-brand-red-soft border-l-brand-red",
} as const;

export const quickChat = (key: string) => QUICK_CHATS.find((c) => c.key === key);
