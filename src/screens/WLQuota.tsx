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

/** The whitelist-bypass allowance, separate from the unlimited main traffic. Fetched from the
 *  cabinet by the subscription's public short code; hidden when the bypass quota is off. */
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
  const text = { ok: "text-primary", warning: "text-warning", error: "text-error" }[tone];
  const bar = { ok: "bg-primary", warning: "bg-warning", error: "bg-error" }[tone];

  return (
    <div className="flex flex-col gap-1.5 rounded-2xl bg-black/[0.22] px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("wlTitle")}</span>
        <span className={`text-sm font-bold ${text}`}>
          {quota.is_restricted
            ? t("wlExhausted")
            : t("wlLeftOf", {
                left: formatBytes(quota.remaining_gb * GB, lang),
                limit: formatBytes(quota.limit_gb * GB, lang),
              })}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-black/[0.28]">
        <div className={`h-full rounded-full ${bar}`} style={{ width: `${(1 - ratio) * 100}%` }} />
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">{t("wlHint")}</p>
    </div>
  );
}