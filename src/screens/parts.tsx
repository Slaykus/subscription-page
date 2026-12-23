import { Check, ChevronLeft, Copy, Headset, Languages, Send, ShieldCheck, UserRound } from "lucide-react";
import { useEffect, useState } from "react";

import type { Links } from "../lib/contacts";
import { languageName, useLang } from "../lib/i18n";
import type { AppConfig } from "../lib/panel";
import { HeaderButton, useCopy } from "../ui/kit";

/** The first of these images that loads; undefined while trying, null when none does. */
function useFirstLoaded(urls: string[]): string | null | undefined {
  const key = urls.join("\n");
  const [result, setResult] = useState<{ key: string; url: string | null }>();
  useEffect(() => {
    let cancelled = false;
    const tryFrom = (i: number) => {
      if (cancelled) return;
      if (i >= urls.length) return setResult({ key, url: null });
      const img = new Image();
      img.onload = () => !cancelled && setResult({ key, url: urls[i] });
      img.onerror = () => tryFrom(i + 1);
      img.src = urls[i];
    };
    tryFrom(0);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return result?.key === key ? result.url : undefined;
}

/** A config icon (svgLibrary) painted in the text colour: drawn as a mask, so its markup never runs. */
export function PanelIcon({ svg, className = "size-5" }: { svg?: string; className?: string }) {
  if (!svg) return null;
  const url = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{ mask: `${url} center / contain no-repeat`, WebkitMask: `${url} center / contain no-repeat` }}
    />
  );
}

export function Header({ config, links, onLang, title, onBack }: { config: AppConfig; links: Links; onLang: () => void; title?: string; onBack?: () => void }) {
  const { t, lang } = useLang();
  const { brandingSettings: brand } = config;
  // loaded before it shows: a logo whose host is down (the cabinet's, remembered from a past visit) gives way to the
  // next, then to the mark, with no broken image or flicker on the way
  const logo = useFirstLoaded(brand.logoUrls ?? (brand.logoUrl ? [brand.logoUrl] : []));
  return (
    <header className="flex h-10 items-center gap-3">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          aria-label="←"
          className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-tint/[0.06]"
        >
          <ChevronLeft className="size-5" />
        </button>
      ) : (
        <div className="flex min-w-0 items-center gap-2.5">
          {logo === undefined ? (
            <span className="size-9 shrink-0 rounded-xl bg-tint/[0.04]" />
          ) : logo ? (
            <img src={logo} alt="" className="size-9 shrink-0 object-contain" />
          ) : (
            <span className="glass-control flex size-9 shrink-0 items-center justify-center rounded-xl text-primary">
              <ShieldCheck className="size-5" />
            </span>
          )}
          {brand.title && <span className="truncate text-lg font-bold">{brand.title}</span>}
        </div>
      )}
      {title && <span className="min-w-0 flex-1 truncate text-xl font-bold tracking-tight">{title}</span>}
      <div className="ml-auto flex shrink-0 items-center gap-2">
        {/* the shop's own place: the cabinet, else the bot */}
        {links.cabinetUrl ? (
          <HeaderButton icon={UserRound} label={t("myAccount")} href={links.cabinetUrl} />
        ) : (
          links.botUrl && <HeaderButton icon={Send} label={t("openBot")} href={links.botUrl} />
        )}
        {config.locales.length > 1 && <HeaderButton icon={Languages} label={t("language")} text={languageName(lang)} onClick={onLang} />}
        {links.supportUrl && <HeaderButton icon={Headset} label={t("support")} href={links.supportUrl} />}
      </div>
    </header>
  );
}

/** The cabinet's link field: the whole pill copies, the link in mono over its caption. */
export function LinkField({ url }: { url: string }) {
  const { t } = useLang();
  const [copied, copy] = useCopy(url);
  return (
    <button
      type="button"
      onClick={copy}
      className="group flex w-full items-center gap-3 rounded-full border border-tint/[0.08] bg-tint/[0.04] py-2.5 pr-2.5 pl-5 text-left transition-colors hover:bg-tint/[0.06]"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-mono text-xs">{url}</span>
        <span className="text-xs text-muted-foreground">{copied ? t("copied") : t("yourLink")}</span>
      </span>
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-full transition-colors ${
          copied ? "text-success" : "text-muted-foreground group-hover:text-foreground"
        }`}
      >
        {copied ? <Check className="size-[18px]" /> : <Copy className="size-[18px]" />}
      </span>
    </button>
  );
}
