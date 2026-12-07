import type { RestaurantWithMenu } from "./data";

// Sample lunch deals for the demo. No restaurant runs these: each takes a real dish, with its real
// price and photo from the menu, and shows what a deal would look like. The page labels every one
// "Sample". Replace with real offers (or delete this list) before launch.
export const SAMPLE_DEALS = [
  { restaurant: "BBQ", dish: "황금올리브치킨™", off: 15, en: "Lunch only, 11:00 to 14:00", ko: "점심 11:00~14:00 한정" },
  { restaurant: "핵밥", dish: "고기듬뿍덮밥", off: 10, en: "Weekdays at lunch", ko: "평일 점심" },
  { restaurant: "역전우동", dish: "역전돈까스", off: 12, en: "Orders of 4 or more", ko: "4인분 이상 주문 시" },
  { restaurant: "두찜", dish: "빨간찜닭", off: 20, en: "For team orders of 3+", ko: "3인 이상 단체 주문" },
  { restaurant: "Mom's Touch", dish: "싸이버거", off: 10, en: "Lunch only, 11:00 to 14:00", ko: "점심 11:00~14:00 한정" },
  { restaurant: "Pizza School", dish: "", off: 15, en: "Pickup at lunch", ko: "점심 포장 주문" },
];

/** The sample deals whose dish is on a menu here with a price and a photo, at their sample price. */
export function sampleDeals(restaurants: RestaurantWithMenu[]) {
  return SAMPLE_DEALS.flatMap((deal) => {
    const restaurant = restaurants.find((r) => r.name === deal.restaurant);
    const dish = restaurant?.menu_items.find((d) => d.name.includes(deal.dish) && d.price !== null && d.photo);
    if (!restaurant || !dish || dish.price === null) return [];
    // Rounded to 100 won, like a real menu price.
    return [{ ...deal, restaurant, dish, price: dish.price, dealPrice: Math.round((dish.price * (100 - deal.off)) / 10000) * 100 }];
  });
}
