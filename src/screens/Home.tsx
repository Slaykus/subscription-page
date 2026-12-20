import { MonitorSmartphone, Send, Unplug, UserRound } from "lucide-react";
import { useState } from "react";

import type { Links } from "../lib/contacts";
import { useLang } from "../lib/i18n";
import { PLATFORM_KEYS, pick, type AppConfig, type PlatformKey, type Subscription } from "../lib/panel";
import { GlassButton, HeroArt, PulseButton } from "../ui/kit";
import { Header, LinkField, PanelIcon } from "./parts";
import { DesktopInactive } from "./DesktopInactive";
import { SubscriptionCard } from "./SubscriptionCard";
import { Qr, Title } from "./Wizard";

export type Start = (platform: PlatformKey, here: boolean) => void;

const available = (config: AppConfig) => PLATFORM_KEYS.filter((key) => (config.platforms[key]?.apps.length ?? 0) > 0);

// the cabinet's order; the four everyone has show first, the rest on demand
const TILE_ORDER: PlatformKey[] = ["ios", "android", "macos", "windows", "androidTV", "appleTV", "linux"];
const MAIN_PLATFORMS: PlatformKey[] = ["ios", "android", "macos", "windows"];

/** The cabinet's device picker: a card per platform, its icon in a disc, its name and what it runs on. */
function DeviceTiles({ config, onPick, wide = false }: { config: AppConfig; onPick: (key: PlatformKey) => void; wide?: boolean }) {
  const { t, lang } = useLang();
  const [showAll, setShowAll] = useState(false);
  const platforms = TILE_ORDER.filter((key) => available(config).includes(key));
  const shown = platforms.filter((key) => showAll || MAIN_PLATFORMS.includes(key));
  return (
    <div className={`flex w-full flex-col gap-5 ${wide ? "" : "flex-1 justify-center short:gap-3"}`}>
      {/* beside the QR the four main ones fill a row; the rest follow on demand */}
      <div className={`grid ${wide ? "grid-cols-4 gap-3" : "grid-cols-2 gap-5 short:gap-3"}`}>
        {shown.map((key) => {
          const platform = config.platforms[key]!;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onPick(key)}
              // an odd one out takes the whole last row
              className={`glass-panel flex flex-col rounded-card text-left transition-colors hover:bg-white/[0.06] ${wide ? "gap-3 p-3.5" : "gap-4 p-5 last:odd:col-span-2 short:gap-3 short:p-4"}`}
            >
              <span className="flex size-11 items-center justify-center rounded-full bg-accent text-primary">
                <PanelIcon svg={platform.svgIconKey ? config.svgLibrary[platform.svgIconKey] : undefined} className="size-6" />
              </span>
              <span className="flex flex-col leading-snug">
                <span className="text-base font-bold">{pick(platform.displayName, lang)}</span>
                <span className="text-xs text-muted-foreground">{t(`hint_${key}`)}</span>
              </span>
            </button>
          );
        })}
      </div>
      {shown.length < platforms.length && <GlassButton onClick={() => setShowAll(true)}>{t("morePlatforms")}</GlassButton>}
    </div>
  );
}

/**
 * Where else the customer can go: the cabinet and the bot, those the shop has, as quiet links under the main buttons.
 * Support sits in the header.
 */
function ShopLinks({ links }: { links: Links }) {
  const { t } = useLang();
  const items = [
    // alone in the row, a button says what it does
    { href: links.cabinetUrl, icon: UserRound, label: t("cabinet"), alone: t("openCabinet") },
    { href: links.botUrl, icon: Send, label: t("bot"), alone: t("openBot") },
  ].filter((item): item is typeof item & { href: string } => !!item.href);
  if (!items.length) return null;
  return (
    <div className="flex items-center justify-center gap-2 text-sm font-semibold text-muted-foreground">
      {items.map(({ href, icon: Icon, label, alone }, i) => (
        <span key={label} className="flex items-center gap-2">
          {i > 0 && <span className="text-muted-foreground/50">·</span>}
          <a href={href} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 py-1 transition-colors hover:text-foreground">
            <Icon className="size-4 shrink-0" />
            {items.length === 1 ? alone : label}
          </a>
        </span>
      ))}
    </div>
  );
}

export function Home({
  config,
  sub,
  links,
  here,
  onStart,
  onLang,
}: {
  config: AppConfig;
  sub: Subscription;
  links: Links;
  here: PlatformKey | null;
  onStart: Start;
  onLang: () => void;
}) {
  const { t, lang } = useLang();
  const [picking, setPicking] = useState(false);
  const active = sub.userStatus === "ACTIVE";
  const hereName = here && config.platforms[here]?.apps.length ? pick(config.platforms[here]!.displayName, lang) : null;

  return (
    <>
      {/* phone */}
      <div className="flex flex-1 flex-col gap-5 short:gap-4 lg:hidden">
        <Header config={config} onLang={onLang} onBack={picking ? () => setPicking(false) : undefined} title={picking ? t("connecting") : undefined} />
        {picking ? (
          <div className="flex flex-1 flex-col gap-6 pb-4 motion-safe:animate-step short:gap-4">
            <Title title={t("otherTitle")} hint={t("otherHint")} />
            <DeviceTiles config={config} onPick={(key) => onStart(key, false)} />
            <LinkField url={sub.subscriptionUrl} />
          </div>
        ) : (
          <>
            <SubscriptionCard sub={sub} logoUrl={config.brandingSettings.logoUrls?.[0]} cabinetUrl={links.cabinetUrl} />
            {active ? (
              <>
                {/* the cabinet's connect start: the art fills the room between the card and the buttons */}
                <HeroArt icon={Unplug} small />
                {hereName && (
                  <div className="flex flex-col items-center gap-2 px-3 text-center">
                    <span className="text-xl font-bold tracking-tight">{t("setupOn", { device: hereName })}</span>
                    <span className="mx-auto max-w-64 text-sm text-muted-foreground">{t("setupHint")}</span>
                  </div>
                )}
                <div className="flex flex-col gap-2">
                  {hereName && (
                    <PulseButton onClick={() => onStart(here!, true)}>
                      <PanelIcon svg={config.svgLibrary[config.platforms[here!]!.svgIconKey ?? ""]} />
                      {t("startHere")}
                    </PulseButton>
                  )}
                  <GlassButton onClick={() => setPicking(true)}>
                    <MonitorSmartphone className="size-5" />
                    {t("otherDevice")}
                  </GlassButton>
                  <ShopLinks links={links} />
                </div>
              </>
            ) : (
              // the card's strip already names the reason: the steps alone
              <div className="flex flex-1 flex-col justify-end gap-4">
                <DesktopInactive sub={sub} links={links} status={false} />
                <ShopLinks links={links} />
              </div>
            )}
          </>
        )}
      </div>

      {/* computer: the subscription, its QR and link on the left; the devices to set up on the right */}
      <div className="hidden flex-col gap-6 lg:flex">
        <Header config={config} onLang={onLang} />
        <div className="flex items-start gap-5">
          <div className="flex flex-1 flex-col gap-5">
            <SubscriptionCard sub={sub} logoUrl={config.brandingSettings.logoUrls?.[0]} cabinetUrl={links.cabinetUrl} />
            {/* the page's address: a phone's camera opens this page, a VPN app's scanner takes the subscription from it */}
            {active && (
              <div className="glass-panel flex items-center gap-5 rounded-card p-5">
                <Qr value={window.location.href} size="size-36" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <h2 className="m-0 text-base font-bold">{t("scanTitle")}</h2>
                  <p className="m-0 text-xs leading-relaxed text-muted-foreground">{t("scanHint")}</p>
                </div>
              </div>
            )}
            <LinkField url={sub.subscriptionUrl} />
            <ShopLinks links={links} />
          </div>
          <section className="glass-panel flex flex-[1.2] flex-col gap-5 rounded-card p-7">
            {active ? (
              <>
                {/* the inactive block's status row, in the accent */}
                <div className="flex items-start gap-4">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                    <Unplug className="size-6" strokeWidth={1.75} />
                  </span>
                  <div className="flex flex-col gap-1">
                    <h2 className="m-0 text-xl font-bold tracking-tight">{t("pickTitle")}</h2>
                    <p className="m-0 text-sm text-muted-foreground">{t("pickHint")}</p>
                  </div>
                </div>
                <DeviceTiles config={config} wide onPick={(key) => onStart(key, key === here)} />
                {hereName && (
                  <PulseButton onClick={() => onStart(here!, true)}>
                    <PanelIcon svg={config.svgLibrary[config.platforms[here!]!.svgIconKey ?? ""]} />
                    {t("setupOn", { device: hereName })}
                  </PulseButton>
                )}
              </>
            ) : (
              <DesktopInactive sub={sub} links={links} />
            )}
          </section>
        </div>
      </div>
    </>
  );
}
