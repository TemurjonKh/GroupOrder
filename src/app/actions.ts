"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { LANG_COOKIE, type Lang } from "@/lib/names";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyError, fromSeoulInput } from "@/lib/round";
import { getLang, getT } from "@/lib/i18n";
import { inviteCodeFrom, safeNext } from "@/lib/url";

export type ActionState = { error?: string; ok?: string } | null;

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const groupPath = (form: FormData) => `/g/${encodeURIComponent(text(form, "code"))}`;

/** Calls a database function, then refreshes the group's pages. Returns an error for the form to show. */
async function call(form: FormData, fn: string, args: Record<string, unknown>): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) return { error: friendlyError(error.message, await getLang()) };
  revalidatePath(groupPath(form), "layout");
  return null;
}

// ------------------------------------------------------------------ accounts

export async function signIn(_: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await getT();
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: text(form, "email"),
    password: String(form.get("password") ?? ""),
  });
  if (error) {
    return { error: error.code === "email_not_confirmed" ? t("Please confirm your email first.", "먼저 이메일 인증을 완료해 주세요.") : t("Wrong email or password.", "이메일 또는 비밀번호가 틀렸습니다.") };
  }
  redirect(safeNext(form.get("next")));
}

export async function signUp(_: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await getT();
  const name = text(form, "name");
  if (!name) return { error: t("Please enter your name.", "이름을 입력해 주세요.") };
  const next = safeNext(form.get("next"));
  const head = await headers();
  const origin = `${head.get("x-forwarded-proto") ?? "http"}://${head.get("host")}`;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: text(form, "email"),
    password: String(form.get("password") ?? ""),
    options: {
      data: { name },
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) {
    if (error.code === "weak_password") return { error: t("Please use a longer password (at least 6 characters).", "비밀번호를 더 길게 해 주세요 (6자 이상).") };
    if (error.code === "user_already_exists") return { error: t("That email already has an account. Please log in.", "이미 가입된 이메일입니다. 로그인해 주세요.") };
    if (error.code === "validation_failed" || error.code === "email_address_invalid") {
      console.error("sign-up rejected", error.code, error.message);
      return { error: t(`Please check your email address. (${error.message})`, `이메일 주소를 확인해 주세요. (${error.message})`) };
    }
    // Shows up in the hosting logs (Vercel > Logs), with Supabase's own reason.
    console.error("sign-up failed", error.code, error.status, error.message);
    if (error.code === "over_email_send_rate_limit") {
      return { error: t("Too many confirmation emails were sent. Wait an hour, or turn off \"Confirm email\" in Supabase for testing.", "인증 메일을 너무 많이 보냈습니다. 1시간 기다리거나, 테스트 중이면 Supabase에서 \"Confirm email\"을 끄세요.") };
    }
    if (error.code === "email_address_not_authorized") {
      return { error: t("Supabase's built-in email only sends to its project team. Turn off \"Confirm email\" in Supabase, or set up your own SMTP.", "Supabase 기본 메일은 프로젝트 팀에게만 발송됩니다. Supabase에서 \"Confirm email\"을 끄거나 SMTP를 설정하세요.") };
    }
    // Supabase could not send the confirmation email (e.g. the address does not exist); its message is often empty or "<none>".
    if (/sending|smtp|email/i.test(error.message) || !error.message || error.message === "<none>") {
      return { error: t("Could not send the confirmation email. To sign up with any address, turn off \"Confirm email\" in Supabase (Authentication > Sign In / Providers > Email).", "인증 메일을 보내지 못했습니다. 아무 주소로나 가입하려면 Supabase에서 \"Confirm email\"을 끄세요 (Authentication > Sign In / Providers > Email).") };
    }
    if (error.code === "signup_disabled") return { error: t("Sign-up is turned off in Supabase (Authentication > Sign In / Providers).", "Supabase에서 가입이 꺼져 있습니다 (Authentication > Sign In / Providers).") };
    if (error.code === "unexpected_failure" || /database error/i.test(error.message)) {
      return { error: t("The database is not set up yet: run the files in supabase/migrations, then supabase/seed.sql.", "데이터베이스가 아직 준비되지 않았습니다: supabase/migrations 파일을 실행한 뒤 supabase/seed.sql을 실행하세요.") };
    }
    return { error: t(`Could not create the account: ${error.message}`, `계정을 만들지 못했습니다: ${error.message}`) };
  }
  if (!data.session) return { ok: t("Almost done: check your email and click the confirmation link.", "거의 끝났어요: 이메일에서 인증 링크를 눌러 주세요.") };
  redirect(`/account/food?welcome=1&next=${encodeURIComponent(next)}`);
}

export async function updateName(_: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await getT();
  const name = text(form, "name");
  if (!name) return { error: t("Please enter your name.", "이름을 입력해 주세요.") };
  if (name.length > 80) return { error: t("Please keep your name under 80 characters.", "이름은 80자 이내로 해 주세요.") };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: t("Please log in again.", "다시 로그인해 주세요.") };
  // Row-level security limits this to the caller's own profile.
  const { error } = await supabase.from("profiles").update({ name }).eq("id", user.id);
  if (error) return { error: t(`Could not save your name: ${error.message}`, `이름을 저장하지 못했습니다: ${error.message}`) };
  revalidatePath("/", "layout");
  return { ok: t("Saved. Your groups now see this name.", "저장했습니다. 이제 그룹에 이 이름이 보입니다.") };
}

/** Saves a profile photo (a small image made in the browser), or removes it when empty. */
export async function updateAvatar(_: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await getT();
  const avatar = String(form.get("avatar") ?? "");
  if (avatar && (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(avatar) || avatar.length > 200_000)) {
    return { error: t("That photo is too large or not an image. Please try another.", "사진이 너무 크거나 이미지가 아닙니다. 다른 사진을 골라 주세요.") };
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: t("Please log in again.", "다시 로그인해 주세요.") };
  const { error } = await supabase.from("profiles").update({ avatar: avatar || null }).eq("id", user.id);
  if (error) return { error: t(`Could not save your photo: ${error.message}`, `사진을 저장하지 못했습니다: ${error.message}`) };
  revalidatePath("/", "layout");
  return { ok: avatar ? t("Saved. Your groups now see your photo.", "저장했습니다. 이제 그룹에 내 사진이 보입니다.") : t("Photo removed.", "사진을 지웠습니다.") };
}

export async function saveFoodNeeds(_: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await getT();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_food_needs", {
    p_avoid: form.getAll("avoid").map(String),
    p_note: text(form, "note"),
  });
  if (error) {
    console.error("saving food needs failed", error.code, error.message);
    if (error.code === "PGRST202" || error.code === "42883") {
      return { error: t("The database is not set up yet: run the files in supabase/migrations in order, then supabase/seed.sql.", "데이터베이스가 아직 준비되지 않았습니다: supabase/migrations 파일을 순서대로 실행한 뒤 supabase/seed.sql을 실행하세요.") };
    }
    if (error.code === "23503") {
      return { error: t("Your account was made before the database was set up. Run supabase/migrations/20261109000000_backfill_profiles.sql in Supabase, then save again.", "데이터베이스 준비 전에 만든 계정입니다. Supabase에서 supabase/migrations/20261109000000_backfill_profiles.sql을 실행한 뒤 다시 저장하세요.") };
    }
    return { error: t(`Could not save your list: ${error.message}`, `목록을 저장하지 못했습니다: ${error.message}`) };
  }
  revalidatePath("/", "layout");
  if (form.get("next")) redirect(safeNext(form.get("next")));
  return { ok: t("Saved. Menus and the map now check against this list.", "저장했습니다. 이제 메뉴와 지도가 이 목록으로 확인합니다.") };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// ------------------------------------------------------------------ groups

export async function createGroup(_: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await getT();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_group", { p_name: text(form, "name"), p_icon: text(form, "icon") });
  if (error) return { error: t("Please enter a group name of up to 80 characters.", "그룹 이름을 80자 이내로 입력해 주세요.") };
  redirect(`/g/${data}`);
}

/** Sends the visitor to the invite page, which shows the group and a Join button. */
export async function goToInvite(_: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await getT();
  const code = inviteCodeFrom(text(form, "invite"));
  if (!code) return { error: t("Please enter an invite code.", "초대 코드를 입력해 주세요.") };
  redirect(`/g/${encodeURIComponent(code)}`);
}

export async function joinGroup(_: ActionState, form: FormData): Promise<ActionState> {
  const result = await call(form, "join_group", { p_code: text(form, "code") });
  if (result) return result;
  redirect(groupPath(form));
}

export async function updateGroup(_: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await getT();
  const restaurants = form.getAll("restaurants").map(String);
  if (restaurants.length > 3) return { error: t("Choose up to 3 default restaurants.", "기본 식당은 최대 3곳까지 고를 수 있습니다.") };
  const lat = Number(form.get("lat"));
  const lng = Number(form.get("lng"));
  if (!text(form, "lat") || !text(form, "lng") || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) {
    return { error: t("Please enter a valid latitude and longitude.", "올바른 위도와 경도를 입력해 주세요.") };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("groups")
    .update({
      name: text(form, "name"),
      icon: text(form, "icon"),
      default_restaurant_ids: restaurants,
      location_label: text(form, "location"),
      lat,
      lng,
    })
    .eq("id", text(form, "group"))
    .select("id");
  if (error || !data?.length) return { error: t("Could not save. Only leaders can change group settings.", "저장하지 못했습니다. 그룹 설정은 리더만 바꿀 수 있습니다.") };
  revalidatePath(groupPath(form), "layout");
  return { ok: t("Saved.", "저장했습니다.") };
}

/** Lunch days and closing time, set once; with "automatic" on, every round gets its deadline by itself. */
export async function saveSchedule(_: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await getT();
  const days = form.getAll("days").map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7);
  const time = text(form, "closes");
  if (!/^\d{2}:\d{2}$/.test(time)) return { error: t("Please enter a closing time.", "마감 시간을 입력해 주세요.") };
  const chat = text(form, "chat");
  if (chat && !/^https:\/\/\S+$/.test(chat)) return { error: t("The chat link must start with https://", "채팅 링크는 https://로 시작해야 합니다.") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_group_schedule", {
    p_group: text(form, "group"), p_days: days, p_deadline: time, p_auto: form.get("auto") === "on",
  });
  if (error) return { error: friendlyError(error.message, await getLang()) };
  const { error: other } = await supabase.from("groups")
    .update({ chat_link: chat || null, payment_note: text(form, "payment").slice(0, 200) || null })
    .eq("id", text(form, "group"));
  if (other) return { error: t(`Could not save: ${other.message}`, `저장하지 못했습니다: ${other.message}`) };
  revalidatePath(groupPath(form), "layout");
  return { ok: t("Saved. New rounds follow this schedule.", "저장했습니다. 새 라운드는 이 일정을 따릅니다.") };
}

export async function setDepartment(_: ActionState, form: FormData) {
  return call(form, "set_member_department", {
    p_group: text(form, "group"), p_user: text(form, "user"), p_department: text(form, "department").slice(0, 40),
  });
}

export async function setMemberRole(_: ActionState, form: FormData) {
  return call(form, "set_member_role", {
    p_group: text(form, "group"), p_user: text(form, "user"), p_role: text(form, "role"),
  });
}

export async function removeMember(_: ActionState, form: FormData) {
  return call(form, "remove_member", { p_group: text(form, "group"), p_user: text(form, "user") });
}

export async function leaveGroup(_: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const result = await call(form, "remove_member", { p_group: text(form, "group"), p_user: user?.id });
  if (result) return result;
  redirect("/");
}

// ------------------------------------------------------------------ rounds (leader)

export async function finalizeRound(_: ActionState, form: FormData) {
  return call(form, "finalize_round", { p_round: text(form, "round") });
}

/** The leader opens a finalized round again, so people can change or remove dishes. */
export async function reopenRound(_: ActionState, form: FormData) {
  return call(form, "reopen_round", { p_round: text(form, "round") });
}

export async function markOrdered(_: ActionState, form: FormData): Promise<ActionState> {
  const result = await call(form, "mark_ordered", { p_round: text(form, "round") });
  if (result) return result;
  redirect(`${groupPath(form)}/history`);
}

/** A leader takes one dish off someone's picks. */
export async function removePickLine(_: ActionState, form: FormData) {
  return call(form, "remove_pick_line", { p_line: text(form, "line") });
}

export async function remindNoAnswer(_: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await getT();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("remind_no_answer", { p_round: text(form, "round") });
  if (error) return { error: friendlyError(error.message, await getLang()) };
  revalidatePath(groupPath(form), "layout");
  return { ok: data === 1 ? t("Reminded 1 person.", "1명에게 알렸습니다.") : t(`Reminded ${data} people.`, `${data}명에게 알렸습니다.`) };
}

/** Title, deadline (entered in Seoul time) and delivery, pickup or eat-together. */
export async function saveRoundSettings(_: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await getT();
  const raw = text(form, "deadline");
  const deadline = raw ? fromSeoulInput(raw) : null;
  if (raw && !deadline) return { error: t("Please enter a valid date and time.", "올바른 날짜와 시간을 입력해 주세요.") };
  const result = await call(form, "set_round_settings", {
    p_round: text(form, "round"), p_title: text(form, "title").slice(0, 80), p_deadline: deadline, p_mode: text(form, "mode"),
  });
  return result ?? { ok: t("Saved.", "저장했습니다.") };
}

export async function reopenFor(_: ActionState, form: FormData) {
  return call(form, "reopen_for", { p_round: text(form, "round"), p_user: text(form, "user") });
}

/** A store's delivery fee and minimum order, as the leader sees them in the delivery app. Empty means unknown. */
export async function saveFees(_: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await getT();
  const won = (key: string) => {
    const value = text(form, key).replace(/[,\s원₩]/g, "");
    return value === "" ? null : Number(value);
  };
  const fee = won("fee");
  const min = won("min");
  if ([fee, min].some((n) => n !== null && (!Number.isInteger(n) || n < 0 || n > 1_000_000))) {
    return { error: t("Please enter amounts in won, like 3000.", "금액을 원 단위로 입력해 주세요. 예: 3000") };
  }
  return call(form, "set_restaurant_fees", { p_group: text(form, "group"), p_restaurant: text(form, "restaurant"), p_fee: fee, p_min: min });
}

export async function setPaid(_: ActionState, form: FormData) {
  return call(form, "set_paid", { p_round: text(form, "round"), p_user: text(form, "user"), p_paid: form.get("paid") === "1" });
}

// ------------------------------------------------------------------ halal

const HALAL_VALUES = ["certified", "self_certified", "muslim_friendly", "pork_free", "not_halal"];

/** Add, change or take back (level "none") what you know about a place being halal. */
export async function setHalalReport(_: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await getT();
  const level = text(form, "level");
  if (level !== "none" && !HALAL_VALUES.includes(level)) return { error: t("Please choose what you know about this place.", "이 식당에 대해 아는 것을 골라 주세요.") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_halal_report", {
    p_place: text(form, "place"), p_level: level === "none" ? null : level, p_note: text(form, "note").slice(0, 200) || null,
  });
  if (error) return { error: friendlyError(error.message, await getLang()) };
  revalidatePath("/halal");
  revalidatePath(`/places/${text(form, "place")}`);
  return { ok: level === "none" ? t("Taken back.", "취소했어요.") : t("Thanks! Saved for everyone. 🙏", "고마워요! 모두에게 공유됐어요. 🙏") };
}

// ------------------------------------------------------------------ catering

export async function saveCateringRequest(_: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await getT();
  const headcount = Number(text(form, "headcount"));
  const budget = text(form, "budget") ? Number(text(form, "budget").replace(/[,\s원₩]/g, "")) : null;
  if (!Number.isInteger(headcount) || headcount < 1 || headcount > 5000) return { error: t("Please enter how many people, from 1 to 5000.", "인원을 1~5000명 사이로 입력해 주세요.") };
  if (budget !== null && (!Number.isInteger(budget) || budget < 0)) return { error: t("Please enter the budget in won, like 9000.", "예산을 원 단위로 입력해 주세요. 예: 9000") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_catering_request", {
    p_group: text(form, "group"), p_supplier: text(form, "supplier").slice(0, 80), p_date: text(form, "date"), p_time: text(form, "time"),
    p_headcount: headcount, p_budget: budget, p_address: text(form, "address").slice(0, 200), p_note: text(form, "note").slice(0, 500),
  });
  if (error) return { error: friendlyError(error.message, await getLang()) };
  revalidatePath("/catering");
  return { ok: t("Saved. Copy the message below and send it to the supplier.", "저장했습니다. 아래 메시지를 복사해 업체에 보내세요.") };
}

export async function setCateringStatus(_: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_catering_status", { p_request: text(form, "request"), p_status: text(form, "status") });
  if (error) return { error: friendlyError(error.message, await getLang()) };
  revalidatePath("/catering");
  return null;
}

// ------------------------------------------------------------------ picks (member)

function pickArgs(form: FormData) {
  // A choice with several ticks (a coffee's extras) arrives as several values under one name.
  const options: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (!key.startsWith("option:") || !String(value)) continue;
    const name = key.slice("option:".length);
    options[name] = options[name] ? `${options[name]} + ${value}` : String(value);
  }
  return {
    p_round: text(form, "round"),
    p_menu_item: text(form, "item"),
    p_qty: Math.min(20, Math.max(1, Number(form.get("qty")) || 1)),
    p_options: options,
    p_note: text(form, "note").slice(0, 200),
  };
}

export async function setPick(_: ActionState, form: FormData): Promise<ActionState> {
  // "Replace" swaps all of the person's dishes for this one; anything else adds it.
  const result = await call(form, form.get("mode") === "replace" ? "replace_my_picks" : "set_my_pick", pickArgs(form));
  if (result) return result;
  redirect(groupPath(form));
}

export async function leaderSetPick(_: ActionState, form: FormData): Promise<ActionState> {
  const result = await call(form, "leader_set_pick", { ...pickArgs(form), p_user: text(form, "user") });
  if (result) return result;
  redirect(`${groupPath(form)}/finalize`);
}

/** Suggests a restaurant to the group for this round, or takes the caller's own suggestion back. */
export async function suggestRestaurant(_: ActionState, form: FormData) {
  return call(form, form.get("undo") ? "unsuggest_restaurant" : "suggest_restaurant",
    { p_round: text(form, "round"), p_restaurant: text(form, "restaurant") });
}

/** Posts one of the quick-chat lines to the round, or clears the caller's line. */
export async function setQuickChat(_: ActionState, form: FormData) {
  return call(form, "set_round_chat", { p_round: text(form, "round"), p_message: text(form, "message") || null });
}

/** Hearts a dish, or takes the heart off. */
export async function toggleFavourite(_: ActionState, form: FormData) {
  return call(form, "toggle_favourite", { p_menu_item: text(form, "dish") });
}

/** Takes one dish off the caller's own picks. */
export async function removeMyPick(_: ActionState, form: FormData) {
  return call(form, "remove_my_pick", { p_line: text(form, "line") });
}

export async function setAnswer(_: ActionState, form: FormData) {
  return call(form, "set_my_answer", { p_round: text(form, "round"), p_status: text(form, "status") });
}

export async function repeatLastPick(_: ActionState, form: FormData) {
  const { t } = await getT();
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("order_items")
    .select("id, menu_item_id, qty, options, note")
    .eq("id", text(form, "pick"))
    .maybeSingle();
  if (!last) return { error: t("That order could not be found.", "그 주문을 찾을 수 없습니다.") };
  return call(form, "set_my_pick", {
    p_round: text(form, "round"),
    p_menu_item: last.menu_item_id,
    p_qty: last.qty,
    p_options: last.options,
    p_note: last.note,
  });
}

// ------------------------------------------------------------------ notifications

export async function dismissNotification(_: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", text(form, "id"));
  revalidatePath("/");
  return null;
}

// ------------------------------------------------------------------ language

/** Remembers the KOR/ENG choice for a year. Setting a cookie in an action re-renders the page. */
export async function setLanguage(lang: Lang) {
  (await cookies()).set(LANG_COOKIE, lang === "ko" ? "ko" : "en", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
