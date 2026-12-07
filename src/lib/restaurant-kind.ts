// Food types for the restaurant filter, Coupang Eats style. A restaurant's cuisine comes from its
// brand ("Chicken") or from Daangn and Polle in Korean ("일반 분식", "중식당"), so each type
// matches both. A restaurant can fall under more than one ("디저트카페" is coffee and desserts).
// In the order people order them most: chicken and burgers first, like a delivery app.
export const RESTAURANT_KINDS = [
  { key: "chicken", tone: "red", label: "Chicken", korean: "치킨", match: /chicken|치킨|닭강정/i },
  { key: "burger", tone: "red", label: "Burgers", korean: "버거", match: /burger|버거|패스트푸드|fast ?food/i },
  { key: "korean", tone: "blue", label: "Korean", korean: "한식", match: /한식|국밥|해장국|곰탕|칼국수|두부|고기|고깃집|갈비|곱창|찜닭|오리|샤브|만두|수산물|해산물|횟집|보쌈|족발|죽/ },
  { key: "halal", tone: "blue", label: "Halal", korean: "할랄", match: /(?!)/ },
  { key: "pizza", tone: "red", label: "Pizza", korean: "피자", match: /pizza|피자/i },
  { key: "snack", tone: "gold", label: "Bunsik", korean: "분식", match: /분식|떡볶이|김밥|toast|토스트/i },
  { key: "tonkatsu", tone: "gold", label: "Tonkatsu", korean: "돈까스", match: /돈까스|돈가스|카츠|katsu|cutlet/i },
  { key: "asian", tone: "blue", label: "Asian", korean: "아시안", match: /중식|짬뽕|짜장|마라|훠궈|양꼬치|베트남|쌀국수|태국|인도|포케|asian|chinese|pho|curry/i },
  { key: "japanese", tone: "blue", label: "Japanese", korean: "일식", match: /초밥|스시|일식|우동|소바|라멘|유부|돈부리|규동|이자카야|japanese|sushi|ramen|udon/i },
  { key: "grilled", tone: "red", label: "Grilled", korean: "구이", match: /고기|고깃집|구이|삼겹|갈비|불고기|곱창|막창/ },
  { key: "jokbal", tone: "red", label: "Jokbal", korean: "족발·보쌈", match: /족발|보쌈|jokbal|bossam/i },
  { key: "western", tone: "gold", label: "Western", korean: "양식", match: /파스타|브런치|스테이크|경양식|pasta|steak|brunch|western/i },
  { key: "cafe", tone: "gold", label: "Coffee", korean: "카페", match: /coffee|커피|카페|bubble tea|cafe/i },
  { key: "dessert", tone: "gold", label: "Desserts", korean: "디저트", match: /ice ?cream|아이스크림|dessert|디저트|빙수|bakery|베이커리|빵/i },
  { key: "sandwich", tone: "gold", label: "Sandwiches", korean: "샌드위치", match: /sandwich|샌드위치|샐러드|salad/i },
  { key: "mexican", tone: "red", label: "Tacos & kebab", korean: "타코·케밥", match: /mexic(?!ana)|멕시(?!카나)|타코|부리또|kebab|케밥|taco|burrito/i },
] as const;

export type RestaurantKind = (typeof RESTAURANT_KINDS)[number]["key"];

// The logo's colours by food type: red for chicken, burgers and meat, gold for snacks, cutlets and
// cafés, blue for Korean and Asian meals. A type's circle and its restaurants' cards share it.
export const TONE_FILL = { red: "bg-brand-red-soft", gold: "bg-brand-gold-soft", blue: "bg-brand-blue-soft" } as const;
export const TONE_EDGE = { red: "border-t-brand-red", gold: "border-t-brand-gold", blue: "border-t-brand-blue" } as const;
export const kindTone = (kind: RestaurantKind) => RESTAURANT_KINDS.find((k) => k.key === kind)!.tone;

export function restaurantKinds(restaurant: { name: string; cuisine: string }): RestaurantKind[] {
  const text = `${restaurant.cuisine} ${restaurant.name}`;
  return RESTAURANT_KINDS.filter((kind) => kind.match.test(text)).map((kind) => kind.key);
}

// Each food type's picture: a dish cut out of a free photo (Pexels or Wikimedia Commons, see public/kinds/CREDITS.txt).
export const kindPicture = (kind: RestaurantKind) => `/kinds/${kind}.webp`;

const HANGUL = /[가-힣]/;
/** The cuisine in the chosen language: brands give it in English, Daangn and Polle in Korean. */
export function cuisineLabel(restaurant: { name: string; cuisine: string }, lang: "en" | "ko"): string {
  const korean = HANGUL.test(restaurant.cuisine);
  if ((lang === "ko") === korean) return restaurant.cuisine;
  const kinds = restaurantKinds(restaurant).map((key) => RESTAURANT_KINDS.find((k) => k.key === key)!);
  if (kinds.length === 0) return restaurant.cuisine;
  return kinds.map((k) => (lang === "ko" ? k.korean : k.label)).join(", ");
}
