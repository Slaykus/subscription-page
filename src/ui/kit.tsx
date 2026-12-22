import type { LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

const BASE = "relative flex shrink-0 items-center justify-center rounded-full border transition-colors select-none";
const SOLID =
  "min-h-16 gap-2 px-6 py-2 text-center text-base font-semibold border-transparent bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] hover:bg-primary-hover active:opacity-90";
const GLASS =
  "min-h-16 gap-2 px-6 py-2 text-center text-base font-semibold border-glass-border bg-tint/[0.03] text-foreground/90 hover:bg-tint/[0.06] active:bg-tint/[0.08]";

type Action = { onClick?: () => void; href?: string; children: ReactNode };

function Pressable({ className, onClick, href, children }: Action & { className: string }) {
  // an anchor for links: browsers hand an app scheme to the OS only from a followed link
  return href ? (
    <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className={className}>
      {children}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {children}
    </button>
  );
}

/** The one action to take on a screen: solid, its glow flaring and fading. */
export function PulseButton(props: Action) {
  return (
    <div className="flex flex-col rounded-full motion-safe:animate-glow-pulse">
      <Pressable {...props} className={`${BASE} ${SOLID}`} />
    </div>
  );
}

export function GlassButton(props: Action) {
  return <Pressable {...props} className={`${BASE} ${GLASS}`} />;
}

/** A header's button: the icon alone on a phone, with its words on a computer. */
export function HeaderButton({ icon: Icon, label, text = label, onClick, href }: Omit<Action, "children"> & { icon: LucideIcon; label: string; text?: string }) {
  const className =
    "glass-control flex h-10 min-w-10 shrink-0 items-center justify-center gap-2 rounded-full text-sm font-semibold text-foreground lg:pr-4 lg:pl-3.5";
  const content = (
    <>
      <Icon className="size-[18px] shrink-0" />
      <span className="hidden lg:inline">{text}</span>
    </>
  );
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" aria-label={label} className={className}>
      {content}
    </a>
  ) : (
    <button type="button" onClick={onClick} aria-label={label} className={className}>
      {content}
    </button>
  );
}

/** A link or action as a small accent pill, inside a step or a card: 32px high. */
export const LINK_CHIP =
  "flex min-h-8 items-center gap-1.5 rounded-full border border-primary/35 bg-primary/15 px-3.5 py-1 text-sm font-medium text-primary transition-colors hover:bg-primary/20";

/** A step's centre: its icon in a glowing disc, rings breathing round it and fading downwards. */
export function HeroArt({
  icon: Icon,
  mark,
  tone = "primary",
  small = false,
  tight = false,
}: {
  icon: LucideIcon;
  /** drawn instead of the icon: the config's own */
  mark?: ReactNode;
  tone?: "primary" | "warning" | "success";
  /** under a subscription card: small, and gone on a short screen */
  small?: boolean;
  /** small, and keeping only the disc's own room: a step full of buttons. The rings fade under its neighbours */
  tight?: boolean;
}) {
  const compact = small || tight;
  const color = { primary: "border-primary bg-primary/25", warning: "border-warning bg-warning/25", success: "border-success bg-success/25" }[tone];
  const text = { primary: "text-primary", warning: "text-warning", success: "text-success" }[tone];
  const ring = (i: number) => ({ transform: "translate(-50%, -50%)", animationDelay: `${i * 0.06}s` });
  return (
    // a short screen gets a smaller art, a very short one none, so the buttons stay in view without scrolling; the box
    // takes the small size, the art inside is scaled to it
    <div className={`flex flex-1 items-center justify-center ${tight ? "" : small ? "py-2 short:py-0" : "py-6 short:py-2 tiny:py-0"}`}>
      <div className={`relative flex items-center justify-center ${tight ? "size-28 short:hidden" : small ? "size-40 short:hidden" : "size-60 short:size-40 tiny:hidden"}`}>
        <div className={`relative flex size-60 shrink-0 items-center justify-center ${compact ? "scale-[0.67]" : "short:scale-[0.67]"}`}>
        <div className="pointer-events-none absolute top-1/2 left-1/2 size-[352px] -translate-1/2 mask-[linear-gradient(to_bottom,white,transparent)] select-none max-[360px]:scale-[0.85]">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <span
              key={i}
              className={`absolute top-1/2 left-1/2 rounded-full border shadow-xl motion-safe:animate-ripple ${color}`}
              style={{ ...ring(i), width: 112 + i * 40, height: 112 + i * 40, opacity: 0.27 - i * 0.03 }}
            />
          ))}
        </div>
        <span className={`absolute size-32 rounded-full blur-2xl motion-safe:animate-breathe ${color}`} />
        <span className={`absolute top-1/2 left-1/2 size-28 rounded-full border motion-safe:animate-ripple ${color}`} style={ring(0)} />
        {mark ? <span className={`relative flex ${text}`}>{mark}</span> : <Icon className={`relative size-12 ${text}`} strokeWidth={1.75} />}
        </div>
      </div>
    </div>
  );
}

/** Copies a value; `copied` stays true for a moment after. */
export function useCopy(value: string): [boolean, () => void] {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = () => {
    void navigator.clipboard?.writeText(value).catch(() => undefined);
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  };
  return [copied, copy];
}
