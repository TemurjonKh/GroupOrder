import { headers } from "next/headers";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { leaveGroup, removeMember, saveSchedule, setDepartment, setMemberRole, updateGroup } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { CopyButton, LocationFields, PrintButton, ShareButton } from "@/components/client-bits";
import { Button, Card, Field, Tag, inputStyles } from "@/components/ui";
import { getGroupContext, getRestaurants } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { restaurantName } from "@/lib/names";

const WEEKDAYS = [[1, "Mon", "월"], [2, "Tue", "화"], [3, "Wed", "수"], [4, "Thu", "목"], [5, "Fri", "금"], [6, "Sat", "토"], [7, "Sun", "일"]] as const;

export default async function SettingsPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const context = await getGroupContext(code);
  if (!context) notFound();
  const { group, members, isLeader, userId } = context;

  const head = await headers();
  const origin = `${head.get("x-forwarded-proto") ?? "http"}://${head.get("host")}`;
  const link = `${origin}/g/${code}/now`;
  const hubUrl = `${origin}/api/hub/${code}`;
  const qr = await QRCode.toString(link, { type: "svg", margin: 1 });
  const restaurants = isLeader ? await getRestaurants() : [];
  const groupFields = { code, group: group.id };
  const { lang, t } = await getT();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card className="p-4 sm:p-5 print:border-0">
        <h2 className="font-display text-xl font-extrabold tracking-tight">{t("Invite people", "멤버 초대")}</h2>
        <p className="mb-3 text-sm text-muted">{t("Anyone with this link or QR can join. It always opens the current round.", "이 링크나 QR이 있으면 누구나 참여할 수 있습니다. 항상 현재 라운드가 열립니다.")}</p>
        <div className="flex flex-wrap items-center gap-4">
          {/* The SVG comes from the qrcode library and only encodes this group's link. */}
          <div className="size-36 shrink-0 overflow-hidden rounded-xl bg-white print:size-72" dangerouslySetInnerHTML={{ __html: qr }} />
          <div className="min-w-0 space-y-2">
            <p className="text-sm">{group.name}</p>
            <p className="text-sm break-all text-muted">{link}</p>
            <div className="flex flex-wrap gap-2 print:hidden">
              <ShareButton title={group.name} text={t(`🍱 Join "${group.name}" to order lunch together`, `🍱 "${group.name}"에 들어와서 같이 점심 주문해요`)} url={link} />
              <CopyButton text={link} label={t("Copy link", "링크 복사")} />
              <PrintButton />
            </div>
          </div>
        </div>
      </Card>

      {isLeader && (
        <Card className="p-4 sm:p-5 print:hidden">
          <h2 className="font-display text-xl font-extrabold tracking-tight"><span aria-hidden>🗓️ </span>{t("Lunch schedule", "점심 일정")}</h2>
          <p className="mb-3 text-sm text-muted">{t("Set this once. Each new round then closes on the next lunch day at this time, with reminders 30 and 5 minutes before.", "한 번만 정하면 돼요. 새 라운드는 다음 점심 날 이 시간에 마감되고, 30분 전과 5분 전에 알림이 가요.")}</p>
          <ActionForm action={saveSchedule} hidden={groupFields} className="space-y-4">
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">{t("Lunch days", "점심 요일")}</legend>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAYS.map(([day, en, ko]) => (
                  <label key={day} className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface text-sm font-semibold transition-colors hover:border-ink has-checked:border-accent has-checked:bg-accent-soft">
                    <input type="checkbox" name="days" value={day} defaultChecked={group.lunch_days.includes(day)} className="sr-only" />
                    {lang === "ko" ? ko : en}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 items-end gap-3">
              <Field label={t("Picks close at", "주문 마감 시간")}>
                <input name="closes" type="time" required defaultValue={group.default_deadline.slice(0, 5)} className={inputStyles} />
              </Field>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
                <input type="checkbox" name="auto" defaultChecked={group.auto_deadline} className="size-5 accent-(--accent)" />
                {t("Set deadlines automatically", "마감 자동 설정")}
              </label>
            </div>
            <Field label={t("Team chat link (optional)", "팀 채팅 링크 (선택)")} hint={t("A KakaoTalk open chat or any https link. Members get a button to open it.", "카카오톡 오픈채팅 등 https 링크. 멤버에게 열기 버튼이 보여요.")}>
              <input name="chat" type="url" maxLength={300} defaultValue={group.chat_link ?? ""} placeholder="https://open.kakao.com/o/…" className={inputStyles} />
            </Field>
            <Field label={t("Where to send money (optional)", "송금처 (선택)")} hint={t("Shown next to who owes what, for example: Kakao Bank 3333-01-…, Temur", "누가 얼마 내는지 옆에 보여요. 예: 카카오뱅크 3333-01-…, 홍길동")}>
              <input name="payment" maxLength={200} defaultValue={group.payment_note ?? ""} className={inputStyles} />
            </Field>
            <Button>{t("Save schedule", "일정 저장")}</Button>
          </ActionForm>
        </Card>
      )}

      <Card className="p-4 sm:p-5 print:hidden">
        <h2 className="mb-2 font-display text-xl font-extrabold tracking-tight">{t("Members", "멤버")} ({members.length})</h2>
        <ul className="space-y-1">
          {members.map((member) => (
            <li key={member.user_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="flex items-center gap-2 text-sm font-medium">
                {member.name}{member.user_id === userId && t(" (you)", " (나)")}
                {member.role === "leader" && <Tag tone="accent">{t("Organizer", "주문 담당")}</Tag>}
              </span>
              {(isLeader || member.user_id === userId) ? (
                <ActionForm action={setDepartment} hidden={{ ...groupFields, user: member.user_id }} className="flex items-center gap-1.5">
                  <input name="department" maxLength={40} defaultValue={member.department ?? ""} placeholder={t("Department", "부서")}
                    aria-label={t(`${member.name}'s department`, `${member.name}님의 부서`)} className={`${inputStyles} min-h-9 w-36 py-1 text-sm`} />
                  <Button look="secondary" className="min-h-9 px-3!">{t("Save", "저장")}</Button>
                </ActionForm>
              ) : member.department && <span className="text-sm text-muted">{member.department}</span>}
              {isLeader && member.user_id !== userId && (
                <span className="flex flex-wrap gap-2">
                  <ActionForm action={setMemberRole} hidden={{ ...groupFields, user: member.user_id, role: member.role === "leader" ? "member" : "leader" }}>
                    <Button look="secondary">{member.role === "leader" ? t("Remove as organizer", "주문 담당 해제") : t("Make co-organizer", "공동 주문 담당 지정")}</Button>
                  </ActionForm>
                  <ActionForm action={removeMember} hidden={{ ...groupFields, user: member.user_id }}>
                    <Button look="danger">{t("Remove", "내보내기")}</Button>
                  </ActionForm>
                </span>
              )}
            </li>
          ))}
        </ul>
      </Card>

      {isLeader && (
        <Card className="p-4 sm:p-5 print:hidden">
          <h2 className="mb-3 font-display text-xl font-extrabold tracking-tight">{t("Group settings", "그룹 설정")}</h2>
          <ActionForm action={updateGroup} hidden={groupFields} className="space-y-4">
            <div className="grid grid-cols-[1fr_5rem] gap-3">
              <Field label={t("Name", "이름")}><input name="name" required maxLength={80} defaultValue={group.name} className={inputStyles} /></Field>
              <Field label={t("Icon", "아이콘")}><input name="icon" required maxLength={8} defaultValue={group.icon} className={inputStyles} /></Field>
            </div>
            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">{t("Location", "위치")}</legend>
              <p className="text-sm text-muted">{t("Chains are always listed. Local restaurants show if they are within 3 km of here.", "프랜차이즈는 항상 표시됩니다. 동네 식당은 여기서 3km 이내일 때 표시됩니다.")}</p>
              <Field label={t("Place name", "장소 이름")}><input name="location" required maxLength={120} defaultValue={group.location_label} className={inputStyles} /></Field>
              <LocationFields lat={group.lat} lng={group.lng} />
            </fieldset>
            <fieldset>
              <legend className="text-sm font-medium">{t("Default restaurants", "기본 식당")}</legend>
              <p className="mb-2 text-sm text-muted">{t("Limits where people can order from the next round on. Up to 3, or none for all.", "다음 라운드부터 주문할 수 있는 식당을 제한합니다. 최대 3곳, 선택하지 않으면 전체입니다.")}</p>
              {restaurants.map((r) => (
                <label key={r.id} className="flex min-h-11 items-center gap-3 text-sm">
                  <input type="checkbox" name="restaurants" value={r.id} defaultChecked={group.default_restaurant_ids.includes(r.id)} className="size-5" />
                  {restaurantName(r, lang)}
                </label>
              ))}
            </fieldset>
            <Button>{t("Save", "저장")}</Button>
          </ActionForm>
        </Card>
      )}

      <Card className="p-4 sm:p-5 print:hidden">
        <h2 className="font-display text-xl font-extrabold tracking-tight"><span aria-hidden>📡 </span>{t("Hub status (NFC / QR stand)", "허브 상태 (NFC / QR 스탠드)")}</h2>
        <p className="mt-1 text-sm text-muted">{t("A Hub on the desk reads this address every minute and lights up: green while picks are open, amber in the last 30 minutes, red when closed, blue once ordered. It shows counts only, never names or dishes.",
          "책상 위 허브가 1분마다 이 주소를 읽고 불을 켭니다: 주문 중이면 초록, 마감 30분 전엔 노랑, 마감되면 빨강, 주문 완료면 파랑. 인원 수만 보여 주고 이름이나 메뉴는 보여 주지 않아요.")}</p>
        <p className="mt-2 text-sm break-all"><code className="rounded bg-soft px-1.5 py-0.5">{hubUrl}</code></p>
        <div className="mt-2 flex flex-wrap gap-2"><CopyButton text={hubUrl} label={t("Copy Hub address", "허브 주소 복사")} /></div>
      </Card>

      <div className="print:hidden">
        <ActionForm action={leaveGroup} hidden={groupFields}>
          <Button look="danger">{t("Leave this group", "그룹 나가기")}</Button>
        </ActionForm>
      </div>
    </div>
  );
}
