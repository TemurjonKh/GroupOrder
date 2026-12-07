import Image from "next/image";
import type { ComponentProps } from "react";
import type { Restaurant } from "@/lib/types";

// Shape rule: buttons are pills, cards 20px, inputs 12px, photos 14-16px.
const buttonBase =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold whitespace-nowrap transition duration-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60";
export const buttonStyles = {
  primary: `${buttonBase} bg-accent text-on-accent hover:bg-accent-hover`,
  secondary: `${buttonBase} border border-brand-gold bg-brand-gold text-ink hover:border-ink`,
  danger: `${buttonBase} border border-line bg-surface text-danger hover:border-danger`,
};
export const textLink = "inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-on-accent-soft underline-offset-4 hover:underline";

export function Button({ look = "primary", className = "", ...props }: ComponentProps<"button"> & { look?: keyof typeof buttonStyles }) {
  return <button {...props} className={`${buttonStyles[look]} ${className}`} />;
}

export const inputStyles =
  "min-h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-base text-ink placeholder:text-muted transition-colors focus:border-accent";

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-sm text-muted">{hint}</span>}
    </label>
  );
}

export function Card({ className = "", ...props }: ComponentProps<"div">) {
  return <div {...props} className={`rounded-[20px] border border-line bg-surface ${className}`} />;
}

/** A person's initial, or their avatar when they have one. */
export function Avatar({ src, name, size = 36 }: { src?: string | null; name: string; size?: number }) {
  const style = { width: size, height: size };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- user avatars come from any host
    return <img src={src} alt="" style={style} className="shrink-0 rounded-xl object-cover" />;
  }
  // No photo: one of eight cartoon faces (public/avatars), always the same one for the same name.
  const face = [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 8;
  // eslint-disable-next-line @next/next/no-img-element -- a small local SVG
  return <img src={`/avatars/${face}.svg`} alt="" style={style} className="shrink-0 rounded-xl" />;
}

/**
 * A dish photo on its light tile, from the brand's own servers and resized on the way.
 * Cut-out product shots (PNG) sit inside the tile with some air; full-frame photos (JPG) fill it.
 */
export function DishPhoto({ src, alt = "", size, sizes, round = false, className = "" }: {
  src?: string | null;
  alt?: string;
  /** A circle instead of a rounded tile. */
  round?: boolean;
  /** Fixed size in pixels. Leave out when the class sets the size, and pass `sizes` instead. */
  size?: number;
  sizes?: string;
  className?: string;
}) {
  const style = size ? { width: size, height: size } : undefined;
  // A circle cuts the corners off, so cut-outs get more air in one.
  const fit = src && /\.jpe?g/i.test(src) ? "object-cover" : round ? "object-contain p-[13%]" : "object-contain p-[6%]";
  return (
    <span style={style} className={`relative block shrink-0 overflow-hidden bg-tile ${round ? "rounded-full" : "rounded-[14px]"} ${className}`}>
      {src
        ? <Image src={src} alt={alt} fill sizes={size ? `${size}px` : (sizes ?? "(max-width: 768px) 50vw, 260px")} className={fit} />
        // No photo published (Gong Cha's and Isaac's are off-limits to bots): a faint plate, not a fake dish.
        : <Image src="/emoji/plate.png" alt="" fill sizes="96px" className="object-contain p-[28%] opacity-35 grayscale" />}
    </span>
  );
}

export function BrandLogo({ restaurant, size = 40, round = false }: { restaurant: Pick<Restaurant, "name" | "logo" | "logo_bg">; size?: number; round?: boolean }) {
  const { name, logo, logo_bg } = restaurant;
  return (
    <span
      style={{ width: size, height: size, padding: Math.round(size * 0.12), backgroundColor: logo_bg ?? undefined }}
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-line bg-surface ${round ? "rounded-full" : "rounded-xl"}`}
    >
      {logo
        // eslint-disable-next-line @next/next/no-img-element -- small files from public/logos; a member-added restaurant may link its own
        ? <img src={logo} alt={`${name} logo`} loading="lazy" referrerPolicy="no-referrer" className="size-full object-contain" />
        : <span className="text-xs font-bold text-ink">{name.charAt(0)}</span>}
    </span>
  );
}

export function Tag({ tone = "neutral", children }: { tone?: "neutral" | "accent" | "ink"; children: React.ReactNode }) {
  const tones = { neutral: "bg-soft text-muted", accent: "bg-accent-soft text-on-accent-soft", ink: "bg-ink text-page" };
  return <span className={`inline-block rounded-lg px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}

/** The delivery-app cart bar: pinned to the bottom, above the phone's tab bar. */
export function StickyBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 px-3 md:bottom-5 print:hidden">
      <div className="rise pointer-events-auto mx-auto flex max-w-2xl items-center gap-3 rounded-[22px] bg-ink p-2 pl-5 text-page shadow-lift">
        {children}
      </div>
    </div>
  );
}

/**
 * The Bapgo mark: a blue speech bubble ("let's go eat!") holding 고 in 오방색 colours, a white ㄱ
 * over a gold ㅗ. `app` is the app-icon version: a white bubble with a blue ㄱ and a red ㅗ.
 */
export function LogoMark({ size = 32, app = false, className = "" }: { size?: number; app?: boolean; className?: string }) {
  const bubble = app ? "#ffffff" : "#1747a6";
  const top = app ? "#1747a6" : "#ffffff";
  const bottom = app ? "#d7263d" : "#f6b800";
  return (
    <svg aria-hidden viewBox="0 0 64 64" width={size} height={size} className={`shrink-0 ${className}`}>
      <rect x="4" y="5" width="56" height="45" rx="13" fill={bubble} />
      <path d="M11 44 L7 60 L25 48 Z" fill={bubble} strokeLinejoin="round" />
      <path d="M19 15.5 H43.5 V29" fill="none" stroke={top} strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M32 32.5 V40.5 M17.5 41.5 H46.5" fill="none" stroke={bottom} strokeWidth="6.5" strokeLinecap="round" />
    </svg>
  );
}

/** The Bapgo lockup: the mark, then "bap" in blue and "go" in red. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display font-extrabold tracking-tight ${className}`}>
      <LogoMark size={34} className="h-[1.3em] w-auto" />
      <span><span className="text-brand-blue">bap</span><span className="text-brand-red">go</span></span>
    </span>
  );
}

export const PageTitle = ({ children }: { children: React.ReactNode }) => (
  <h1 className="font-display text-3xl leading-tight font-extrabold tracking-tight md:text-5xl md:leading-none">{children}</h1>
);
