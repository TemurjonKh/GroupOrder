// Each chain's logo, kept in public/logos (from the brand's own site icon or header logo, robots.txt
// respected), on the background it reads on. Isaac Toast's sits in a folder robots.txt disallows, and
// Compose Coffee's site refuses bots, so those two show their initial.
const LOGO_BG = { sulbing: "#5b3527" };
const WITH_LOGO = ["baskin", "bbq", "burgerking", "gongcha", "kyochon", "mammoth", "mcdonalds", "mega", "momstouch", "paik",
  "pizzaschool", "popeyes", "puradak", "starbucks", "subway", "sulbing", "venti"];
export const logoOf = (slug) => WITH_LOGO.includes(slug)
  ? { logo: `/logos/${slug}.png`, logo_bg: LOGO_BG[slug] ?? "#ffffff" }
  : { logo: null, logo_bg: null };

// Branches of the chains whose menus are in the database.
export const CHAINS = [
  { restaurant: "BBQ", match: /bbq|비비큐|bb\.q/i },
  { restaurant: "Burger King", match: /버거킹|burger ?king/i },
  { restaurant: "Subway", match: /써브웨이|subway/i },
  { restaurant: "Starbucks", match: /스타벅스|starbucks/i },
  { restaurant: "Mega MGC Coffee", match: /메가\s?mgc|메가커피|mega ?(mgc|coffee)/i },
  { restaurant: "Paik's Coffee", match: /빽다방|paik/i },
  { restaurant: "Baskin-Robbins", match: /배스킨|baskin/i },
  { restaurant: "Sulbing", match: /설빙|sulbing/i },
  { restaurant: "Kyochon Chicken", match: /교촌|kyochon/i },
  { restaurant: "The Venti", match: /더벤티|the ?venti/i },
  { restaurant: "Mammoth Coffee", match: /매머드|mammoth/i },
  { restaurant: "Puradak Chicken", match: /푸라닭|puradak/i },
  { restaurant: "Popeyes", match: /파파이스|popeyes/i },
  { restaurant: "Isaac Toast", match: /이삭토스트|isaac/i },
  { restaurant: "Pizza School", match: /피자스쿨|pizza ?school/i },
  { restaurant: "Mom's Touch", match: /맘스터치|mom'?s ?touch/i },
  { restaurant: "Gong Cha", match: /공차|gong ?cha/i },
  { restaurant: "Compose Coffee", match: /컴포즈|compose/i },
  { restaurant: "McDonald's", match: /맥도날드|mcdonald/i },
];
