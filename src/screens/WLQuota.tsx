import { useEffect, useState } from "react";

import { formatBytes } from "../lib/guide";
import { useLang } from "../lib/i18n";

interface WLQuotaData {
  enabled: boolean;
  limit_gb: number;
  used_gb: number;
  remaining_gb: number;
  is_restricted: boolean;
}

const GB = 1024 ** 3;
const TEXT_TONE = { ok: "text-primary", warning: "text-warning", error: "text-error" };
const BAR_TONE = { ok: "bg-primary", warning: "bg-warning", error: "bg-error" };

/** The whitelist-bypass allowance, in the card's own type scale (no inset box), separate from
 *  the unlimited main traffic below it. Fetched from the cabinet by the sub's public short code. */
export function WLQuota({ cabinetUrl, subscriptionUrl }: { cabinetUrl?: string; subscriptionUrl: string }) {
  const { t, lang } = useLang();
  const [quota, setQuota] = useState<WLQuotaData | null>(null);

  useEffect(() => {
    if (!cabinetUrl) return;
    const short = subscriptionUrl.split("/").pop();
    if (!short) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    fetch(`${cabinetUrl}/api/subscriptions/${short}/wl-quota`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setQuota(d))
      .catch(() => {})
      .finally(() => clearTimeout(timer));
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [cabinetUrl, subscriptionUrl]);

  if (!quota || !quota.enabled) return null;
  const ratio = quota.limit_gb > 0 ? Math.min(quota.used_gb / quota.limit_gb, 1) : 0;
  const tone = quota.is_restricted ? "error" : ratio >= 0.8 ? "warning" : "ok";

  return (
    <div className="flex flex-col gap-[clamp(6px,1.7cqw,9px)]">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[length:clamp(12px,3.35cqw,16px)] font-semibold uppercase tracking-wide text-muted-foreground">
          {t("wlTitle")}
        </span>
        <span className={`shrink-0 text-[length:clamp(15px,4.2cqw,22px)] font-bold tracking-tight ${TEXT_TONE[tone]}`}>
          {quota.is_restricted
            ? t("wlExhausted")
            : t("wlLeftOf", {
                left: formatBytes(quota.remaining_gb * GB, lang),
                limit: formatBytes(quota.limit_gb * GB, lang),
              })}
        </span>
      </div>
      <div className="h-[clamp(8px,2.2cqw,11px)] overflow-hidden rounded-full bg-black/[0.28]">
        <div className={`h-full rounded-full ${BAR_TONE[tone]}`} style={{ width: `${(1 - ratio) * 100}%` }} />
      </div>
      <div className="text-[length:clamp(11px,3cqw,14px)] leading-snug text-muted-foreground">{t("wlHint")}</div>
    </div>
  );
}