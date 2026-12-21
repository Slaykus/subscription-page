import { CircleAlert, CircleFadingPlus, Headset, Plus, SearchX } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import {
  applyAppearance,
  fetchCabinetAppearance,
  mergeAppearance,
  rememberedCabinetAppearance,
  sanitize,
  shaderStops,
  withBranding,
  type Appearance,
} from "./lib/appearance";
import { fetchContacts, rememberedContacts, resolveLinks, type Contacts } from "./lib/contacts";
import { appBuilding, detectPlatform } from "./lib/guide";
import { initialLang, LangContext, pluralTranslator, saveLang, translator } from "./lib/i18n";
import type { AppConfig, Extras, PlatformKey, Subscription } from "./lib/panel";
import { linkToOpen } from "./lib/telegram";
import { Home } from "./screens/Home";
import { Header } from "./screens/parts";
import { Wizard } from "./screens/Wizard";
import { HeroArt, PulseButton } from "./ui/kit";
import { ShaderBackground } from "./ui/ShaderBackground";

export interface Boot {
  sub: Subscription | null;
  config: Promise<AppConfig>;
  extras: Promise<Extras>;
}

function Centered({ icon, tone = "warning", title, hint, children }: { icon: typeof SearchX; tone?: "primary" | "warning"; title: string; hint: string; children?: ReactNode }) {
  return (
    // the art and the words as one block, a little above the middle
    <div className="flex flex-1 flex-col items-center pt-5 text-center short:pt-1">
      <div className="flex-[0.6]" />
      {/* a plain box, so the art keeps its own size instead of filling the room */}
      <div>
        <HeroArt icon={icon} tone={tone} />
      </div>
      <div className="flex flex-col items-center gap-2 lg:mt-10">
        <span className="text-xl font-bold">{title}</span>
        <span className="max-w-sm text-sm leading-relaxed text-muted-foreground">{hint}</span>
        {children && <div className="mt-3 flex w-full max-w-xs flex-col">{children}</div>}
      </div>
      <div className="flex-1" />
    </div>
  );
}

// what the cabinet would change on screen is all set by hand: nothing to wait for
const ownLookComplete = (own: Appearance) =>
  !!own.brandName && !!own.logoUrl && !!own.primaryColor && (own.backgroundMode === "SOLID" || !!own.shaderBase);

// an error screen before the panel's config arrived still carries the shop's name and logo
const bareConfig = (lang: string): AppConfig => ({ locales: [lang], brandingSettings: { title: "" }, svgLibrary: {}, platforms: {} });

export function App({ boot }: { boot: Boot }) {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [extras, setExtras] = useState<Extras>({});
  const [look, setLook] = useState<Appearance | null>(null);
  const [contacts, setContacts] = useState<Contacts | null>(null);
  const [failed, setFailed] = useState(false);
  const [lang, setLang] = useState("en");
  const [wizard, setWizard] = useState<{ platform: PlatformKey; here: boolean } | null>(null);
  const here = useMemo(() => detectPlatform(navigator.userAgent, navigator.maxTouchPoints), []);
  const [toOpen] = useState(() => linkToOpen(location.hash, boot.sub?.subscriptionUrl));

  useEffect(() => {
    boot.config.then(
      (c) => {
        setConfig(c);
        setLang(initialLang(c.locales));
      },
      () => setFailed(true),
    );
    void boot.extras.then(async (e) => {
      setExtras(e);
      const own = sanitize(e.appearance);
      const show = (cabinet: Appearance | null) => {
        const merged = mergeAppearance(own, cabinet ?? {});
        applyAppearance(merged);
        setLook(merged);
      };
      if (!e.cabinetUrl) return show(null);
      // the shop's contacts and whether it is open: remembered at once, fresh when they come
      setContacts(rememberedContacts());
      void fetchContacts(e.cabinetUrl).then((fresh) => fresh && setContacts(fresh));
      // a remembered look, or one remnashop.json fills, shows at once and the cabinet's fills the rest when it comes;
      // otherwise a first visit waits for the cabinet (2 s at most)
      const remembered = rememberedCabinetAppearance();
      const early = remembered ?? (ownLookComplete(own) ? {} : null);
      if (early) show(early);
      const fresh = await fetchCabinetAppearance(e.cabinetUrl);
      if (fresh || !early) show(fresh);
    });
  }, [boot]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = ["fa", "ar", "he"].includes(lang) ? "rtl" : "ltr";
  }, [lang]);

  const ctx = useMemo(() => ({ lang, t: translator(lang), tn: pluralTranslator(lang) }), [lang]);
  const cycleLang = () => {
    if (!config?.locales.length) return;
    const next = config.locales[(config.locales.indexOf(lang) + 1) % config.locales.length];
    setLang(next);
    saveLang(next);
  };

  const links = resolveLinks(extras, contacts, config?.brandingSettings.supportUrl);
  // the header's support button takes the link remnashop.json or the shop names over the panel's
  const brand = (c: AppConfig, l: Appearance) => {
    const out = withBranding(c, l);
    return { ...out, brandingSettings: { ...out.brandingSettings, supportUrl: links.supportUrl } };
  };
  const branded = look && brand(config ?? bareConfig(lang), look);
  const errorScreen = (icon: typeof SearchX, title: string, hint: string, action?: ReactNode) =>
    branded && (
      <>
        <Header config={branded} onLang={cycleLang} />
        <Centered icon={icon} title={title} hint={hint}>
          {action}
        </Centered>
      </>
    );

  const opening = toOpen && config && boot.sub ? appBuilding(config, boot.sub.subscriptionUrl, toOpen) : undefined;
  let body;
  if (!boot.sub)
    body = errorScreen(
      SearchX,
      ctx.t("notFound"),
      ctx.t("notFoundHint"),
      links.supportUrl && (
        <PulseButton href={links.supportUrl}>
          <Headset className="size-5" />
          {ctx.t("support")}
        </PulseButton>
      ),
    );
  else if (failed) body = errorScreen(CircleAlert, ctx.t("subscription"), ctx.t("loadError"));
  else if (!config || !look) body = null;
  else if (toOpen && opening)
    // sent here from a Mini App, which can't open an app: a tap opens it, browsers drop a scripted jump to an app scheme
    body = (
      <>
        <Header config={brand(config, look)} onLang={cycleLang} />
        <Centered icon={CircleFadingPlus} tone="primary" title={ctx.t("addTitle")} hint={ctx.t("addHint", { app: opening.name })}>
          <PulseButton href={toOpen}>
            <Plus className="size-5" />
            {ctx.t("addTo", { app: opening.name })}
          </PulseButton>
        </Centered>
      </>
    );
  else if (wizard)
    body = <Wizard key={`${wizard.platform}-${wizard.here}`} config={brand(config, look)} sub={boot.sub} {...wizard} onExit={() => setWizard(null)} onLang={cycleLang} />;
  else
    body = (
      <Home
        config={brand(config, look)}
        sub={boot.sub}
        links={links}
        here={here}
        onStart={(platform, h) => setWizard({ platform, here: h })}
        onLang={cycleLang}
      />
    );

  return (
    <LangContext.Provider value={ctx}>
      {look && look.backgroundMode !== "SOLID" && (
        // a mode change mounts a new context: still and animated loops start differently
        <ShaderBackground key={look.backgroundMode} stops={shaderStops(look)} still={look.backgroundMode === "STATIC"} />
      )}
      <div className="relative min-h-dvh">
        <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))] lg:max-w-5xl lg:pt-8">
          {body}
        </main>
      </div>
    </LangContext.Provider>
  );
}
