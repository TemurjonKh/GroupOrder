import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CaretDown, Check } from "@phosphor-icons/react/ssr";
import { FoodBadge } from "./dish-facts";
import { LangSwitch } from "./lang";
import { BrandLogo, DishPhoto, Logo, buttonStyles } from "./ui";
import { getPublicDishes, getRestaurants } from "@/lib/data";
import type { MenuItem } from "@/lib/types";
import { checkDish } from "@/lib/diet";
import { getT } from "@/lib/i18n";
import { dishName, restaurantName, type Lang, type T } from "@/lib/names";
import { formatKrw } from "@/lib/round";

const SIGN_UP = "/signup?next=%2Fgroups%2Fnew";

type Restaurants = Awaited<ReturnType<typeof getRestaurants>>;
type Example = { restaurant: Restaurants[number]; dish: Restaurants[number]["menu_items"][number] };

/**
 * The front page for visitors who are not logged in, in the style of a delivery app's site: a real
 * photo of coworkers up top, then one feature per row, each with what it looks like in the app.
 * Photos: Pexels (free licence). Every dish, price and allergen check shown is real menu data.
 */
export async function Landing() {
  const { lang, t } = await getT();
  const restaurants = await getRestaurants();
  const dishCount = restaurants.reduce((sum, r) => sum + r.menu_items.length, 0);
  // Real dishes for the screens: one photographed, priced dish per restaurant, brands first.
  const examples: Example[] = [...restaurants]
    .sort((a, b) => Number(Boolean(b.logo)) - Number(Boolean(a.logo)))
    .map((r) => ({ restaurant: r, dish: [...r.menu_items].sort((a, b) => a.sort_order - b.sort_order).find((d) => d.photo && d.price)! }))
    .filter((x) => x.dish)
    .slice(0, 6);
  // For the allergy row: dishes whose brand publishes allergen data, checked for real.
  const facts = await getPublicDishes(examples.map((x) => x.dish.id));
  const checked = examples
    .map((x) => ({ restaurant: x.restaurant, dish: facts.find((f) => f.id === x.dish.id) }))
    .filter((x): x is { restaurant: Example["restaurant"]; dish: MenuItem } => Boolean(x.dish && x.dish.contains !== null))
    .slice(0, 3);

  return (
    <div className="overflow-x-clip bg-surface">
      <header className="sticky top-0 z-30 border-b border-line/60 bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link href="/" aria-label="Bapgo home"><Logo className="text-xl sm:text-2xl" /></Link>
          <nav className="flex items-center gap-1 sm:gap-2">
            <a href="#features" className="hidden min-h-11 items-center px-3 text-sm font-bold md:inline-flex">{t("Features", "기능 소개")}</a>
            <a href="#services" className="hidden min-h-11 items-center px-3 text-sm font-bold md:inline-flex">{t("Services", "서비스")}</a>
            <LangSwitch />
            <Link href="/login" className="hidden min-h-11 items-center rounded-full px-4 text-sm font-semibold text-muted transition-colors hover:bg-soft hover:text-ink sm:inline-flex">{t("Log in", "로그인")}</Link>
            <Link href={SIGN_UP} className={buttonStyles.primary}>{t("Start free", "무료로 시작")}</Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero: real coworkers, the promise, and the app in their hands. */}
        <section className="relative flex min-h-[calc(100svh-4rem)] flex-col justify-end bg-page md:justify-center">
          <div className="absolute inset-0">
            <Image src="/photos/team-cheers.jpg" alt={t("Coworkers cheering over a takeout lunch together", "테이크아웃 점심을 함께 먹으며 환호하는 동료들")}
              fill priority sizes="100vw" className="object-cover object-[70%_30%]" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-page via-page/90 to-transparent md:bg-gradient-to-r md:via-page/85" />
          </div>
          <div className="relative mx-auto w-full max-w-6xl px-4 pt-40 pb-16 sm:px-6 sm:pb-20 md:py-24">
            <div className="rise max-w-xl">
              <p className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-xs font-bold text-on-accent-soft sm:px-3.5 sm:py-1.5 sm:text-sm">
                🍱 {t("For office teams, clubs and classmates near Inha", "인하대 근처 직장인·동아리·친구들을 위해")}
              </p>
              <h1 className="mt-4 font-display text-[2.6rem] leading-[1.02] font-extrabold tracking-tight sm:mt-5 sm:text-6xl lg:text-7xl">
                {t("Lunch is better", "점심은 같이")}<br /><span className="text-brand-blue">{t("together.", "먹어야")}</span> <span className="text-brand-red">{t("밥고!", "맛있죠!")}</span>
              </h1>
              <p className="mt-4 leading-relaxed text-muted sm:mt-5 sm:text-lg md:text-ink/80">
                {t("Share one link. Everyone picks their own dish from any restaurant nearby, allergies checked. You get one tidy order, and it all arrives at the same time.",
                  "링크 하나만 공유하세요. 각자 근처 어느 식당에서든 메뉴를 고르고, 알레르기도 확인돼요. 리더는 깔끔한 주문서 하나를 받고, 음식은 같은 시간에 도착해요.")}
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-2.5 sm:mt-8 sm:gap-3">
                <Link href={SIGN_UP} className={`${buttonStyles.primary} min-h-12! px-6! text-base! sm:min-h-13! sm:px-7!`}>
                  {t("Start a free group", "무료로 그룹 만들기")} <ArrowRight aria-hidden size={18} weight="bold" />
                </Link>
                <Link href="/login" className={`${buttonStyles.secondary} min-h-12! px-5! text-base! sm:min-h-13! sm:px-6!`}>{t("I have an invite", "초대받았어요")}</Link>
              </div>
              <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
                {[t("Free", "무료"), t("No app to install", "앱 설치 없음"), t(`${dishCount.toLocaleString("en-US")} real dishes`, `실제 메뉴 ${dishCount.toLocaleString("en-US")}개`)].map((item) => (
                  <li key={item} className="flex items-center gap-1.5"><Check aria-hidden size={16} weight="bold" className="text-accent" />{item}</li>
                ))}
              </ul>
            </div>
          </div>
          {/* The app, held up over the photo. */}
          <div className="absolute right-[6%] bottom-[10%] z-10 hidden w-[270px] rotate-[4deg] lg:block xl:right-[12%]">
            <PhoneFrame><BoardScreen t={t} lang={lang} examples={examples.slice(0, 3)} /></PhoneFrame>
          </div>
          <a href="#features" aria-label={t("Scroll down", "아래로 스크롤")} className="absolute bottom-4 left-1/2 z-10 flex size-11 -translate-x-1/2 items-center justify-center rounded-full bg-surface/80 shadow-lift backdrop-blur">
            <CaretDown aria-hidden size={20} weight="bold" className="bob" />
          </a>
        </section>

        {/* The big promise, delivery-app style. */}
        <section id="features" className="reveal mx-auto max-w-6xl scroll-mt-20 px-4 pt-14 pb-2 sm:px-6 sm:pt-24 sm:pb-6 md:pt-32">
          <h2 className="font-display text-[2rem] leading-tight font-extrabold tracking-tight sm:text-4xl md:text-6xl">
            {t("Forty group-chat messages?", "점심 하나에 단톡방 40개?")}<br />
            <span className="text-brand-blue">{t("One link", "링크 하나")}</span>{t(" is enough.", "면 충분해요!")}
          </h2>
        </section>

        <Feature
          kicker={t("A Bapgo first", "밥고가 처음")}
          title={t("Two restaurants, one arrival time", "식당이 달라도 같은 시간에 도착")}
          text={t("Chicken from one place, sandwiches from another. Bapgo works out cooking time plus distance for each and tells the organizer when to order, slowest first, so nobody's food goes cold.",
            "치킨은 이 집, 샌드위치는 저 집. 밥고가 식당마다 조리 시간과 거리를 계산해서 언제 주문할지 알려 줘요. 오래 걸리는 곳부터 주문하니 누구 음식도 식지 않아요.")}
          visual={<PhoneFrame><ArrivalScreen t={t} lang={lang} examples={examples.slice(0, 2)} /></PhoneFrame>}
        />
        <Feature
          flip
          kicker={t("Live board", "실시간 보드")}
          title={t("See who's eating what, as it happens", "누가 뭘 먹는지 한눈에")}
          text={t("Every pick appears with its photo and price. Who's coming, who's out and who hasn't answered yet, without a single refresh. One tap nudges the people still deciding.",
            "고른 메뉴가 사진과 가격과 함께 바로 보여요. 누가 오고, 빠지고, 아직 답이 없는지 새로고침 없이. 고민 중인 사람에게는 한 번에 알림을.")}
          visual={<ExampleBoard t={t} lang={lang} examples={examples.slice(0, 3)} />}
        />
        {checked.length > 0 && (
          <Feature
            kicker={t("Allergies, checked honestly", "알레르기 확인, 정직하게")}
            title={t("Dishes you can eat come first", "먹을 수 있는 메뉴가 먼저")}
            text={t("Tell Bapgo once what you avoid. Allergen data comes from each brand, and when a brand doesn't publish it, Bapgo says “no data”, never “safe”. Here: real dishes, checked for someone avoiding milk.",
              "피하는 음식을 한 번만 알려 주세요. 알레르기 정보는 브랜드 자료이고, 공개하지 않으면 “안전”이 아니라 “정보 없음”으로 보여 줘요. 아래는 우유를 피하는 사람 기준으로 확인한 실제 메뉴예요.")}
            visual={<AllergyCards lang={lang} examples={checked} />}
          />
        )}
        <Feature
          flip
          kicker={t("No more chasing money", "정산 스트레스 끝")}
          title={t("Who owes what, worked out for you", "누가 얼마 내는지 자동 계산")}
          text={t("Each person's dishes plus an even share of the delivery fee. People mark themselves paid, and the organizer copies the list to KakaoTalk in one tap.",
            "각자 메뉴에 배달비를 똑같이 나눠 더해요. 송금하면 각자 표시하고, 리더는 한 번에 카카오톡으로 복사해요.")}
          visual={<SplitCard t={t} lang={lang} examples={examples.slice(0, 3)} />}
        />

        {/* The three services from the business plan: one web platform, nothing to install. */}
        <section id="services" className="reveal mx-auto max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6 sm:py-20">
          <p className="text-base font-extrabold text-[#0b9ef2] sm:text-lg">{t("One web platform, no download", "다운로드 없는 하나의 웹 플랫폼")}</p>
          <h2 className="mt-2 font-display text-[2rem] leading-tight font-extrabold tracking-tight sm:text-4xl md:text-5xl">
            {t("Three services,", "세 가지 서비스,")} <span className="text-brand-blue">{t("one Bapgo.", "하나의 밥고.")}</span>
          </h2>
          <div className="mt-8 grid gap-4 sm:mt-10 sm:gap-5 md:grid-cols-3">
            <PhotoCard src="/photos/team-table.jpg" alt={t("A team sharing lunch around an office table", "사무실 테이블에서 함께 점심을 먹는 팀")}
              kicker={t("Bapgo Together · every day", "밥고 투게더 · 매일")} title={t("One link, everyone's own meal", "링크 하나로 각자 원하는 메뉴")}
              text={t("Any team, club or group gets one link or QR code. Everyone picks their own meal from nearby restaurants, for delivery, pickup or a dine-in pre-order, and pays their own share.",
                "팀, 동아리, 모임 누구나 링크나 QR 하나로 시작해요. 각자 근처 식당에서 배달, 포장, 매장 식사 사전 주문 중 원하는 메뉴를 고르고 자기 몫만 내요.")} />
            <PhotoCard src="/photos/desk-lunch.jpg" alt={t("A coworker eating a lunchbox at her desk", "자리에서 도시락을 먹는 동료")}
              kicker={t("Bapgo Catering", "밥고 케이터링")} title={t("Dosirak and catering, booked ahead", "도시락·케이터링, 미리 예약")}
              text={t("For meetings and team days: compare dosirak and catering suppliers such as Bon Dosirak and Hansot, book ahead, and send a ready-made request in Korean.",
                "회의와 팀 행사에: 본도시락, 한솥 같은 도시락·케이터링 업체를 비교하고, 미리 예약하고, 바로 보낼 요청서를 받아요.")} />
            <div className="flex flex-col overflow-hidden rounded-[24px] bg-[#0c1f4a] text-white">
              <div className="relative flex h-48 items-center justify-center gap-3 sm:h-56">
                <Image src="/emoji/clipboard.png" alt="" width={140} height={140} className="bob w-28 drop-shadow-xl sm:w-32" />
                <span className="absolute top-4 right-4 rounded-full bg-brand-gold px-3 py-1 text-xs font-extrabold text-[#2a1f00]">{t("Coming soon", "출시 예정")}</span>
              </div>
              <div className="p-5 sm:p-6">
                <p className="text-sm font-bold text-[#8fb3ff]">{t("Company billing · free", "회사 정산 · 무료")}</p>
                <h3 className="mt-1 font-display text-xl font-extrabold tracking-tight sm:text-2xl">{t("Per-person budgets, one monthly statement", "1인 예산, 월 1회 정산서")}</h3>
                <p className="mt-2 leading-relaxed opacity-85">{t("Pay with the company budget instead of your own card: per-person limits, one monthly statement and tax invoices. Business Plus will add a multi-team dashboard and approval rules.",
                  "개인 카드 대신 회사 예산으로: 1인 한도, 월 1회 정산서, 세금계산서. Business Plus에서는 여러 팀 대시보드와 승인 규칙이 추가돼요.")}</p>
              </div>
            </div>
          </div>
          {/* Halal, a strip under the three services. */}
          <Link href="/halal" className="mt-4 flex items-center gap-4 overflow-hidden rounded-[24px] bg-[#0f5b46] p-4 text-white transition duration-200 hover:-translate-y-0.5 hover:shadow-lift sm:mt-5 sm:p-5">
            <Image src="/emoji/stuffed-flatbread.png" alt="" width={72} height={72} className="w-14 shrink-0 sm:w-16" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-[#9fe3c6]">{t("Halal near Inha", "인하대 근처 할랄")}</span>
              <span className="block font-display text-lg font-extrabold tracking-tight sm:text-xl">{t("Halal food, labelled honestly", "할랄 음식, 정직하게 표시")}</span>
              <span className="hidden text-sm opacity-85 sm:block">{t("Search halal places and see where each label comes from.", "할랄 식당을 찾고 표시의 출처를 확인해요.")}</span>
            </span>
            <ArrowRight aria-hidden size={20} weight="bold" className="shrink-0" />
          </Link>
        </section>

        {/* Proof: real, checkable numbers rather than invented quotes. */}
        <section aria-label={t("Bapgo in numbers", "숫자로 보는 밥고")} className="border-y border-line bg-page">
          <dl className="reveal mx-auto grid max-w-6xl grid-cols-2 gap-5 px-4 py-8 sm:gap-6 sm:px-6 sm:py-10 md:grid-cols-4">
            {[
              [String(restaurants.length), t("restaurants with real menus", "실제 메뉴가 있는 식당")],
              [dishCount.toLocaleString("en-US"), t("dishes to pick from", "고를 수 있는 메뉴")],
              ["2 km", t("around Inha University", "인하대 주변")],
              ["KOR · ENG", t("every screen in both", "모든 화면 두 언어")],
            ].map(([value, label]) => (
              <div key={label}>
                <dt className="sr-only">{label}</dt>
                <dd className="font-display text-2xl font-extrabold tracking-tight text-brand-blue sm:text-3xl md:text-5xl">{value}</dd>
                <dd className="mt-1 text-sm font-semibold text-muted">{label}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* How it works: three steps. */}
        <section id="how" className="reveal mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <h2 className="font-display text-[2rem] font-extrabold tracking-tight sm:text-4xl md:text-5xl">{t("Three steps to lunch", "점심까지 세 단계")}</h2>
          <ol className="mt-8 grid gap-3 sm:mt-10 sm:gap-5 md:grid-cols-3">
            {[
              ["/emoji/link.png", t("Make a group, share the link", "그룹을 만들고 링크 공유"), t("Takes a minute. Drop the link or QR in your team chat; it always opens today's lunch.", "1분이면 돼요. 링크나 QR을 단톡방에 올리면 항상 오늘 점심이 열려요.")],
              ["/emoji/plate.png", t("Everyone picks their own", "각자 메뉴 고르기"), t("Any restaurant nearby, more than one dish, even from two places. Dishes you can eat come first.", "근처 어느 식당이든, 여러 개도, 다른 두 곳에서도. 먹을 수 있는 메뉴가 먼저 보여요.")],
              ["/emoji/motor-scooter.png", t("Order once, arrive together", "한 번에 주문, 같이 도착"), t("One clean list per restaurant with totals and the time to order each. Everyone gets a pop-up when it's ordered.", "식당별 합계와 주문 시간까지 정리된 목록. 주문하면 모두에게 알림이 가요.")],
            ].map(([icon, title, text], i) => (
              <li key={title} className="relative flex gap-4 rounded-[24px] bg-page p-5 sm:block sm:rounded-[28px] sm:p-7">
                <span aria-hidden className="absolute top-6 right-7 hidden font-display text-5xl font-extrabold text-line sm:block">{i + 1}</span>
                <Image src={icon} alt="" width={72} height={72} className="size-14 shrink-0 sm:size-[72px]" />
                <span className="block"><h3 className="font-display text-xl font-bold tracking-tight sm:mt-5 sm:text-2xl">{title}</h3>
                <p className="mt-1 leading-relaxed text-muted sm:mt-2">{text}</p></span>
              </li>
            ))}
          </ol>
        </section>

        {/* FAQ: the objections people actually have. */}
        <section className="reveal mx-auto max-w-3xl px-4 pb-14 sm:px-6 sm:pb-20">
          <h2 className="text-center font-display text-[2rem] font-extrabold tracking-tight sm:text-4xl md:text-5xl">{t("Questions", "자주 묻는 질문")}</h2>
          <div className="mt-6 divide-y divide-line rounded-[24px] border border-line bg-surface sm:mt-10">
            {[
              [t("Is it free?", "무료인가요?"), t("Yes. Creating a group, inviting people and picking lunch are all free.", "네. 그룹 만들기, 초대, 메뉴 고르기 모두 무료예요.")],
              [t("Do we need to install an app?", "앱을 설치해야 하나요?"), t("No. It works in any phone or computer browser. Open the link and pick.", "아니요. 휴대폰이나 컴퓨터 브라우저에서 바로 돼요. 링크를 열고 고르면 끝.")],
              [t("Does Bapgo pay for or deliver the food?", "결제나 배달도 해 주나요?"), t("Not yet. It collects everyone's picks and gives the organizer a clean list per restaurant, with when to order each, to order by phone, in person or in a delivery app.", "아직은 아니에요. 모두의 메뉴를 모아 식당별로, 언제 주문할지까지 정리해 드리면 리더가 전화나 방문, 배달앱으로 주문해요.")],
              [t("How reliable is the allergy check?", "알레르기 확인은 얼마나 믿을 수 있나요?"), t("It uses each brand's published allergen list. Missing data is shown as “no data”, never as safe, so always ask the store if it matters.", "각 브랜드가 공개한 알레르기 표를 사용해요. 정보가 없으면 안전이 아니라 “정보 없음”으로 보여 주니, 중요하다면 꼭 매장에 확인하세요.")],
              [t("Which area does it cover?", "어느 지역에서 쓸 수 있나요?"), t("For now, restaurants within about 2 km of Inha University in Incheon. Chains work anywhere.", "지금은 인천 인하대 주변 약 2km 식당이에요. 프랜차이즈는 어디서든 쓸 수 있어요.")],
              [t("Who can see what I can't eat?", "내가 못 먹는 음식은 누가 볼 수 있나요?"), t("Only you. Your diet and allergies are private; your group just sees your dishes.", "나만 볼 수 있어요. 식단 정보는 비공개이고, 그룹에는 고른 메뉴만 보여요.")],
            ].map(([q, a]) => (
              <details key={q} className="group px-4 sm:px-6">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-display text-base font-bold tracking-tight sm:min-h-16 sm:py-4 sm:text-lg [&::-webkit-details-marker]:hidden">
                  {q}<CaretDown aria-hidden size={20} weight="bold" className="shrink-0 text-muted transition-transform group-open:rotate-180" />
                </summary>
                <p className="-mt-1 pb-5 leading-relaxed text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Final call to action over a real photo. */}
        <section className="relative overflow-hidden">
          <Image src="/photos/phone-order.jpg" alt="" fill sizes="100vw" className="object-cover object-[50%_35%]" />
          <div aria-hidden className="absolute inset-0 bg-[#0c1f4a]/75" />
          <div className="reveal relative mx-auto max-w-6xl px-4 py-16 text-center text-white sm:px-6 sm:py-24 md:py-32">
            <h2 className="font-display text-[2rem] leading-tight font-extrabold tracking-tight sm:text-4xl md:text-6xl">{t("Tomorrow's lunch, sorted today.", "내일 점심, 오늘 정해 두세요.")}</h2>
            <p className="mx-auto mt-3 max-w-xl opacity-90 sm:text-lg">{t("Make a group in a minute and send the link to your team.", "1분 만에 그룹을 만들고 팀에 링크를 보내세요.")}</p>
            <Link href={SIGN_UP} className="mt-8 inline-flex min-h-13 items-center gap-2 rounded-full bg-white px-8 text-base font-bold text-[#1747a6] transition duration-200 hover:-translate-y-0.5 hover:shadow-lift active:scale-[0.97]">
              {t("Start a free group", "무료로 그룹 만들기")} <ArrowRight aria-hidden size={18} weight="bold" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="flex items-center gap-2"><Logo className="text-lg" /> · {t("Lunch is better together.", "점심은 같이 먹어야 맛있죠.")}</p>
          <p className="text-xs">{t("Photos: Pexels · Map © OpenStreetMap contributors · Illustrations: Microsoft Fluent Emoji (MIT)", "사진: Pexels · 지도 © OpenStreetMap 기여자 · 일러스트: Microsoft Fluent Emoji (MIT)")}</p>
        </div>
      </footer>
    </div>
  );
}

/** One feature: a blue kicker, a big title and a sentence, beside what it looks like. */
function Feature({ kicker, title, text, visual, flip = false }: { kicker: string; title: string; text: string; visual: React.ReactNode; flip?: boolean }) {
  return (
    <section className="reveal mx-auto grid max-w-6xl items-center gap-6 px-4 py-10 sm:gap-10 sm:px-6 sm:py-14 md:grid-cols-2 md:gap-16 md:py-20">
      <div className={`min-w-0 ${flip ? "md:order-last" : ""}`}>
        <p className="text-base font-extrabold text-[#0b9ef2] sm:text-lg">{kicker}</p>
        <h3 className="mt-2 font-display text-[1.75rem] leading-tight font-extrabold tracking-tight sm:text-3xl md:text-5xl">{title}</h3>
        <p className="mt-3 max-w-md leading-relaxed text-muted sm:mt-4 sm:text-lg">{text}</p>
      </div>
      <div className="flex min-w-0 items-center justify-center rounded-[24px] bg-page px-3 py-8 sm:min-h-[420px] sm:rounded-[28px] sm:px-6 sm:py-10">{visual}</div>
    </section>
  );
}

function PhotoCard({ src, alt, kicker, title, text }: { src: string; alt: string; kicker: string; title: string; text: string }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-[24px] bg-page">
      <div className="relative h-48 sm:h-56"><Image src={src} alt={alt} fill sizes="(max-width: 768px) 100vw, 380px" className="object-cover" /></div>
      <div className="p-5 sm:p-6">
        <p className="text-sm font-bold text-[#0b9ef2]">{kicker}</p>
        <h3 className="mt-1 font-display text-xl font-extrabold tracking-tight sm:text-2xl">{title}</h3>
        <p className="mt-2 leading-relaxed text-muted">{text}</p>
      </div>
    </div>
  );
}

/** A phone, drawn in CSS, around one of the app's screens. */
function PhoneFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative w-[270px] rounded-[44px] border-[10px] border-[#16171c] bg-surface shadow-[0_30px_60px_-20px_rgb(0_0_0/0.45)]">
      <span aria-hidden className="absolute top-2 left-1/2 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-[#16171c]" />
      <div className="overflow-hidden rounded-[34px] pt-8">{children}</div>
    </div>
  );
}

/** The group's lunch screen, with real dishes. */
function BoardScreen({ t, lang, examples }: { t: T; lang: Lang; examples: Example[] }) {
  const total = examples.reduce((sum, x) => sum + (x.dish.price ?? 0), 0);
  return (
    <div className="px-4 pb-5 text-ink">
      <p className="text-xs font-bold text-muted">🏢 {t("Design team", "디자인팀")}</p>
      <p className="font-display text-xl font-extrabold tracking-tight">{t("Today's lunch", "오늘 점심")}</p>
      <p className="mt-1 inline-flex rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-bold text-on-accent-soft">⏰ {t("Picks close 11:30", "11:30 마감")}</p>
      <ul className="mt-3 space-y-2.5">
        {examples.map(({ restaurant, dish }, i) => (
          <li key={dish.id} className="flex items-center gap-2.5">
            <DishPhoto src={dish.photo} size={44} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-[11px] font-semibold text-muted">{["Minji", "Jisoo", "Hyun"][i]} · {restaurantName(restaurant, lang)}</span>
              <span className="block truncate text-xs font-bold">{dishName(dish, lang)}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-center justify-between rounded-2xl bg-ink px-3.5 py-2.5 text-page">
        <span className="text-xs font-bold">{formatKrw(total, lang)}</span>
        <span className="rounded-full bg-accent px-3 py-1 text-xs font-bold text-on-accent">{t("Finalize", "확정하기")}</span>
      </div>
    </div>
  );
}

/** "Arrive together", drawn like a delivery tracker. */
function ArrivalScreen({ t, lang, examples }: { t: T; lang: Lang; examples: Example[] }) {
  const [a, b] = examples;
  const steps: [string, string, "done" | "now" | "next"][] = [
    ["11:21", t(`Order ${a ? restaurantName(a.restaurant, lang) : "BBQ"} (slowest)`, `${a ? restaurantName(a.restaurant, lang) : "BBQ"} 주문 (가장 오래 걸림)`), "done"],
    ["11:42", t(`Order ${b ? restaurantName(b.restaurant, lang) : "Subway"}`, `${b ? restaurantName(b.restaurant, lang) : "Subway"} 주문`), "done"],
    ["11:54", t("Riders on the way", "배달 중"), "now"],
    ["12:00", t("Everything arrives 🎉", "모두 함께 도착 🎉"), "next"],
  ];
  return (
    <div className="text-ink">
      <div className="relative h-36 bg-[#e7eef9]">
        <svg aria-hidden viewBox="0 0 250 144" className="absolute inset-0 size-full">
          <path d="M0 40 H250 M0 100 H250 M70 0 V144 M180 0 V144" stroke="#fff" strokeWidth="10" />
          <path d="M40 30 C 90 40, 110 80, 125 95" stroke="#1747a6" strokeWidth="3" strokeDasharray="6 5" fill="none" />
          <path d="M215 35 C 180 60, 150 80, 128 95" stroke="#d7263d" strokeWidth="3" strokeDasharray="6 5" fill="none" />
        </svg>
        {a && <span className="absolute top-3 left-5"><BrandLogo restaurant={a.restaurant} size={34} round /></span>}
        {b && <span className="absolute top-3 right-5"><BrandLogo restaurant={b.restaurant} size={34} round /></span>}
        <span className="absolute top-[78px] left-1/2 flex size-10 -translate-x-1/2 items-center justify-center rounded-full bg-surface text-xl shadow-lift">🏢</span>
      </div>
      <div className="px-4 pt-3 pb-5">
        <p className="flex items-baseline justify-between"><span className="font-display text-3xl font-extrabold">12:00</span><span className="text-[11px] text-muted">{t("everyone's food arrives", "모두의 음식 도착")}</span></p>
        <ol className="mt-3 space-y-2.5">
          {steps.map(([time, label, state]) => (
            <li key={time} className="flex items-center gap-2.5 text-xs">
              <span className={`size-3 shrink-0 rounded-full ${state === "done" ? "bg-ink" : state === "now" ? "bg-[#0b9ef2] ring-4 ring-[#0b9ef2]/25" : "bg-line"}`} />
              <span className={`flex-1 font-semibold ${state === "now" ? "text-[#0b9ef2]" : state === "next" ? "text-muted" : ""}`}>{label}</span>
              <span className="text-muted tabular-nums">{time}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** Real dishes checked against "avoids milk", using the brands' own allergen data. */
function AllergyCards({ lang, examples }: { lang: Lang; examples: { restaurant: Example["restaurant"]; dish: MenuItem }[] }) {
  return (
    <ul className="grid w-full max-w-md grid-cols-[minmax(0,1fr)] gap-3">
      {examples.map(({ restaurant, dish }) => {
        const check = checkDish(dish, ["milk"]);
        return (
          <li key={dish.id} className="flex items-center gap-3 rounded-[20px] bg-surface p-3 shadow-lift">
            <DishPhoto src={dish.photo} sizes="72px" className="size-16 sm:size-[72px]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">{dishName(dish, lang)}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted"><BrandLogo restaurant={restaurant} size={18} />{restaurantName(restaurant, lang)}</span>
              {check && <span className="mt-1.5 block"><FoodBadge check={check} lang={lang} /></span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Who owes the organizer what. */
function SplitCard({ t, lang, examples }: { t: T; lang: Lang; examples: Example[] }) {
  const fee = 1000;
  return (
    <div className="w-full max-w-sm rounded-[24px] bg-surface p-4 shadow-lift sm:p-5">
      <div className="flex items-center justify-between">
        <p className="font-display text-lg font-extrabold">💸 {t("Who owes what", "누가 얼마 내나요")}</p>
        <span className="rounded-full bg-ok-soft px-2.5 py-1 text-xs font-bold text-on-ok-soft">{t("2 of 3 paid", "3명 중 2명 송금")}</span>
      </div>
      <span className="mt-3 block h-2 overflow-hidden rounded-full bg-line"><span className="block h-full w-2/3 rounded-full bg-on-ok-soft" /></span>
      <ul className="mt-3 divide-y divide-line">
        {examples.map(({ dish }, i) => (
          <li key={dish.id} className="flex items-center gap-3 py-2.5 text-sm">
            <span className="flex size-8 items-center justify-center rounded-xl bg-soft text-xs font-bold text-muted">{["M", "J", "H"][i]}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{["Minji", "Jisoo", "Hyun"][i]}</span>
              <span className="block text-xs text-muted">🛵 {t(`incl. ${formatKrw(fee)} delivery`, `배달비 ${formatKrw(fee, "ko")} 포함`)}</span>
            </span>
            <span className="font-bold tabular-nums">{formatKrw((dish.price ?? 0) + fee, lang)}</span>
            <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${i < 2 ? "bg-ok-soft text-on-ok-soft" : "border border-line"}`}>{i < 2 ? t("✅ Paid", "✅ 송금") : t("Not yet", "아직")}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 rounded-xl bg-[#fee500] px-3 py-2 text-center text-xs font-bold text-[#191600]">💬 {t("Copy for KakaoTalk", "카카오톡으로 복사")}</p>
    </div>
  );
}

/** A picture of the live board, built from real dishes so it matches the app. */
function ExampleBoard({ t, lang, examples }: { t: T; lang: Lang; examples: Example[] }) {
  const people = ["Minji", "Jisoo", "Hyun"];
  const total = examples.reduce((sum, x) => sum + (x.dish.price ?? 0), 0);
  return (
    <div className="w-full max-w-md rounded-[24px] bg-surface p-4 shadow-lift sm:rounded-[28px] sm:p-5">
      <div className="flex items-center justify-between">
        <p className="font-display text-xl font-extrabold tracking-tight">{t("Today's picks", "오늘의 메뉴")}</p>
        <span className="flex items-center gap-1.5 rounded-full bg-ok-soft px-2.5 py-1 text-xs font-bold text-on-ok-soft">
          <span className="size-2 animate-pulse rounded-full bg-current" /> {t("Live", "실시간")}
        </span>
      </div>
      <ul className="mt-3 divide-y divide-line">
        {examples.map(({ restaurant, dish }, i) => (
          <li key={dish.id} className="flex items-center gap-3 py-2.5">
            <DishPhoto src={dish.photo} sizes="64px" className="size-14 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-muted">{people[i]}</span>
              <span className="block truncate text-sm font-bold">{dishName(dish, lang)}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted"><BrandLogo restaurant={restaurant} size={20} />{restaurantName(restaurant, lang)}</span>
            </span>
            <span className="shrink-0 text-sm font-bold tabular-nums">{formatKrw(dish.price, lang)}</span>
          </li>
        ))}
        <li className="flex items-center gap-3 py-2.5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-soft text-sm font-bold text-muted">S</span>
          <span className="text-xs font-semibold text-muted">Seo-yeon</span>
          <span className="ml-auto inline-flex items-center gap-1 rounded-lg bg-warn-soft px-2 py-1 text-xs font-bold text-on-warn-soft">💭 {t("Still deciding", "고민 중")}</span>
        </li>
      </ul>
      <p className="mt-1 flex items-baseline justify-between border-t-2 border-ink pt-3 font-display">
        <span className="font-bold">{t("Total so far", "지금까지 합계")}</span>
        <span className="text-xl font-extrabold tabular-nums">{formatKrw(total, lang)}</span>
      </p>
    </div>
  );
}
