import Image from "next/image";
import { DishPhoto } from "./ui";

// Coworkers seated behind the table, left to right: [picture, left %, size %, lean].
const PEOPLE: [string, number, number, string][] = [
  ["/people/woman-office.png", 2, 22, "-6deg"],
  ["/people/man-tech.png", 21, 21, "3deg"],
  ["/people/headscarf.png", 39.5, 22, "-2deg"],
  ["/people/man-office.png", 58, 21, "5deg"],
  ["/people/woman-tech.png", 76, 22, "-4deg"],
];

/**
 * The picture for "lunch is better together": five coworkers around one table, each with a real
 * dish from the menus on their plate. Illustrations: Microsoft Fluent Emoji (MIT).
 */
export function LunchScene({ dishes, bubbles, className = "" }: {
  /** Photos of real dishes, one per plate. */
  dishes: (string | null)[];
  /** What two of the coworkers are saying. */
  bubbles: [string, string, string];
  className?: string;
}) {
  return (
    <div aria-hidden className={`relative aspect-[6/5] w-full select-none ${className}`}>
      <div className="absolute inset-x-[4%] top-[6%] bottom-[10%] rounded-full bg-accent-soft blur-2xl" />

      {/* Speech bubbles over their heads. */}
      <span className="bob absolute top-[2%] left-[2%] z-20 rounded-2xl rounded-bl-sm bg-surface px-3 py-1.5 text-xs font-bold shadow-lift sm:text-sm" style={{ "--d": 0 } as React.CSSProperties}>{bubbles[0]}</span>
      <span className="bob absolute top-[0%] left-[40%] z-20 rounded-2xl rounded-bl-sm bg-surface px-3 py-1.5 text-xs font-bold shadow-lift sm:text-sm" style={{ "--d": 1 } as React.CSSProperties}>{bubbles[1]}</span>
      <span className="bob absolute top-[4%] right-[0%] z-20 rounded-2xl rounded-br-sm bg-ink px-3 py-1.5 text-xs font-bold text-page shadow-lift sm:text-sm" style={{ "--d": 2 } as React.CSSProperties}>{bubbles[2]}</span>

      {/* The coworkers, behind the table. */}
      {PEOPLE.map(([src, left, size, lean], i) => (
        <span key={src} className="settle absolute top-[12%]" style={{ left: `${left}%`, width: `${size}%`, "--i": i, "--turn": lean } as React.CSSProperties}>
          <Image src={src} alt="" width={256} height={256} className="h-auto w-full drop-shadow-md" priority={i < 2} />
        </span>
      ))}

      {/* The table and what's on it. */}
      <div className="absolute inset-x-0 top-[36%] bottom-[8%] z-10 rounded-[40px] border-[6px] border-table-edge bg-table shadow-lift">
        <div className="absolute inset-x-[3%] top-[14%] flex justify-between">
          {PEOPLE.map(([src], i) => (
            <span key={src} className="plate w-[18%] rounded-full bg-surface p-[3%] shadow-md" style={{ "--i": i + 3 } as React.CSSProperties}>
              <DishPhoto src={dishes[i % Math.max(dishes.length, 1)] ?? null} sizes="120px" round className="aspect-square w-full" />
            </span>
          ))}
        </div>
        <Image src="/emoji/bubble-tea.png" alt="" width={64} height={64} className="absolute bottom-[8%] left-[6%] w-[9%] drop-shadow" />
        <Image src="/emoji/rice.png" alt="" width={64} height={64} className="absolute bottom-[6%] left-[30%] w-[10%] drop-shadow" />
        <Image src="/emoji/chopsticks.png" alt="" width={64} height={64} className="absolute bottom-[8%] left-[52%] w-[9%] -rotate-12 drop-shadow" />
        <Image src="/emoji/stuffed-flatbread.png" alt="" width={64} height={64} className="absolute right-[6%] bottom-[6%] w-[10%] drop-shadow" />
      </div>
      <Image src="/emoji/yum.png" alt="" width={96} height={96} className="bob absolute -right-[2%] bottom-[0%] z-20 w-[14%] drop-shadow-lg" style={{ "--d": 3 } as React.CSSProperties} />
    </div>
  );
}
