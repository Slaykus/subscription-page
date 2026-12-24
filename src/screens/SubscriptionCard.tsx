import { Clock, RefreshCw, Zap } from "lucide-react";
import { useState } from "react";

import { cardAlert, cardNotice, daysAlert, isUnlimited, NOTICE_HINT, timeLeft, trafficAlert, trafficOut, trafficRatio } from "../lib/card";
import { formatBytes } from "../lib/guide";
import { useLang } from "../lib/i18n";
import type { Subscription } from "../lib/panel";
import { WLQuota } from "./WLQuota";

// as the cabinet's card: white while fine, then orange, then red
const TEXT_TONE = { ok: "", warning: "text-warning", error: "text-error" };
const BAR_TONE = {
  ok: "bg-success shadow-[0_0_10px_var(--color-success)]",
  warning: "bg-warning shadow-[0_0_10px_var(--color-warning)]",
  error: "bg-error shadow-[0_0_10px_var(--color-error)]",
};
const DOT_TONE = { ok: "bg-tint/50", warning: "bg-warning", error: "bg-error" };
// a card with nothing to hurry about gets a long primary arc running slowly round it
const FINE_EDGE = "glow [--glow-duration:5s] [--glow-from:0%] motion-reduce:ring-2 motion-reduce:ring-primary";

const NOTICE_KEY = {
  disabled: "noticeDisabled",
  expiredTraffic: "noticeExpiredTraffic",
  expired: "noticeExpired",
  trafficOut: "noticeTrafficOut",
  bothSoon: "noticeBothSoon",
  trafficSoon: "noticeTrafficSoon",
} as const;
const HINT_KEY = { keepUntil: "hintKeepUntil", keep: "hintKeep", back: "hintBack", disabled: "hintDisabled" } as const;

/**
 * The cabinet's subscription card, from what the panel hands the page: no plan, number or devices, so its header
 * says "Subscription" and the end date. A strip at its foot says what's wrong, if anything. `renewUrl` adds a renew
 * button beside the time left, solid once there is something to hurry about.
 */
export function SubscriptionCard({ sub, logoUrl, cabinetUrl, renewUrl }: { sub: Subscription; logoUrl?: string; cabinetUrl?: string; renewUrl?: string }) {
  const { t, tn, lang } = useLang();
  // fixed per mount: the count needn't tick while the page is open
  const [now] = useState(() => new Date());
  const [logoBroken, setLogoBroken] = useState(false);
  const ratio = trafficRatio(sub);
  const limit = Number(sub.trafficLimitBytes);
  const used = Number(sub.trafficUsedBytes);
  const left = timeLeft(sub, now);
  const unlimited = isUnlimited(sub);
  const notice = cardNotice(sub, now);
  const alert = cardAlert(sub, now);
  const daysTone = daysAlert(sub, now) ?? "ok";
  const trafficTone = trafficAlert(sub) ?? "ok";
  const hint = notice && NOTICE_HINT[notice];
  // no access any more: its texts go grey, the alert's colors stay
  const inactive = hint === "back" || notice === "disabled";
  // as the cabinet writes it: 03.12.2026
  const date = new Date(sub.expiresAt).toLocaleDateString(lang, { day: "2-digit", month: "2-digit", year: "numeric" });

  return (
    <div className={`@container/card relative w-full rounded-card ${!alert ? FINE_EDGE : ""}`}>
      <div
        className={`relative flex w-full flex-col overflow-hidden rounded-card border border-tint/[0.14] bg-tint/[0.06] backdrop-blur-xl backdrop-saturate-150 ${
          inactive ? "text-muted-foreground" : "text-foreground"
        }`}
      >
        {logoUrl && !logoBroken && (
          <img
            src={logoUrl}
            alt=""
            onError={() => setLogoBroken(true)}
            className="pointer-events-none absolute -right-5 -bottom-5 size-36 object-contain opacity-[0.04]"
          />
        )}

        <div className="relative flex flex-1 flex-col gap-[clamp(12px,3.35cqw,18px)] px-[clamp(18px,5cqw,28px)] py-[clamp(16px,4.5cqw,24px)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5 text-[length:clamp(14px,3.9cqw,19px)] font-semibold">
              <Zap className="size-[clamp(16px,4.5cqw,22px)] shrink-0" />
              <span className="truncate">{t("subscription")}</span>
            </div>
            {!unlimited && (
              <span className="shrink-0 font-mono text-[length:clamp(12px,3.35cqw,16px)] tracking-[0.12em] text-muted-foreground">
                {date}
              </span>
            )}
          </div>

          {/* the bypass-node allowance, separate from the unlimited main traffic below */}
          <WLQuota cabinetUrl={cabinetUrl} subscriptionUrl={sub.subscriptionUrl} />

          {/* what's left of the traffic, large; the bar shrinks as it's used */}
          <div className="mt-auto flex flex-col gap-[clamp(6px,1.7cqw,9px)]">
            <div className="flex items-baseline justify-between gap-2">
              <span
                className={`shrink-0 text-[length:clamp(26px,7.3cqw,40px)] leading-[1.1] font-bold tracking-tight whitespace-nowrap ${TEXT_TONE[trafficTone]}`}
              >
                {limit === 0 ? "∞" : formatBytes(Math.max(0, limit - used), lang)}
              </span>
              {ratio !== null && (
                <span className="min-w-0 truncate text-[length:clamp(13px,3.65cqw,18px)] font-bold">
                  {t("trafficUsed", { value: formatBytes(used, lang) })}
                </span>
              )}
            </div>
            {ratio !== null && (
              <div className="h-[clamp(10px,2.8cqw,14px)] overflow-hidden rounded-full bg-black/[0.28]">
                <div className={`h-full rounded-full ${inactive ? "bg-tint/25" : BAR_TONE[trafficTone]}`} style={{ width: `${(1 - ratio) * 100}%` }} />
              </div>
            )}
            {/* used up: the strip says why; the empty line keeps the traffic where it stands */}
            <div className="text-[length:clamp(12px,3.35cqw,16px)] text-muted-foreground">
              {trafficOut(sub) ? " " : limit === 0 ? t("trafficUnlimited") : t("trafficLeftOf", { limit: formatBytes(limit, lang) })}
            </div>
          </div>

          <div className="mt-[clamp(4px,calc(4px_+_(100cqw_-_358px)_*_0.15),40px)] flex gap-2">
            <span className="flex min-w-0 flex-1 items-center justify-between gap-1.5 rounded-full bg-black/[0.22] px-[clamp(12px,3.7cqw,18px)] py-[clamp(6px,1.9cqw,9px)] text-[length:clamp(12px,3.7cqw,16px)]">
              <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                <Clock className="size-[clamp(14px,4.35cqw,19px)] shrink-0" />
                <span className="truncate">{t("cardLeft")}</span>
              </span>
              <span className={`shrink-0 font-bold ${TEXT_TONE[daysTone]}`}>{unlimited ? t("noExpiry") : tn(left.unit, left.count)}</span>
            </span>
            {renewUrl && !unlimited && (
              <a
                href={renewUrl}
                target="_blank"
                rel="noreferrer"
                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-[clamp(12px,3.7cqw,18px)] py-[clamp(6px,1.9cqw,9px)] text-[length:clamp(12px,3.7cqw,16px)] font-semibold transition-colors ${
                  notice
                    ? "border-transparent bg-primary text-primary-foreground hover:bg-primary-hover"
                    : "border-primary/35 bg-primary/15 text-primary hover:bg-primary/20"
                }`}
              >
                <RefreshCw className="size-[clamp(14px,4.35cqw,19px)] shrink-0" />
                {t("cardRenew")}
              </a>
            )}
          </div>
        </div>

        {notice && (
          <div className="relative flex items-center gap-2 bg-black/45 px-[18px] py-2.5">
            <span className={`size-2 shrink-0 rounded-full ${DOT_TONE[alert ?? "ok"]}`} />
            <div className="flex min-w-0 flex-col">
              <span className={`text-sm font-bold ${TEXT_TONE[alert ?? "ok"]}`}>
                {notice === "daysSoon"
                  ? tn(left.unit === "days" ? "noticeDaysSoon" : left.unit === "hours" ? "noticeHoursSoon" : "noticeMinutesSoon", left.count)
                  : t(NOTICE_KEY[notice], { date })}
              </span>
              {hint && <span className="text-xs leading-snug text-balance text-muted-foreground">{t(HINT_KEY[hint], { date })}</span>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
