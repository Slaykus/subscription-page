import { ArrowRight, Check, CircleCheck, CircleFadingPlus, CloudUpload, Copy, ExternalLink, ListChecks, Plus } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState, type ReactNode } from "react";

import type { Links } from "../lib/contacts";
import { chooseApp, deepLink, guideSteps, type GuideStep } from "../lib/guide";
import { useLang } from "../lib/i18n";
import { pick, type AppConfig, type PanelApp, type PanelBlock, type PanelButton, type PlatformKey, type Subscription } from "../lib/panel";
import { GlassButton, HeroArt, LINK_CHIP, PulseButton, useCopy } from "../ui/kit";
import { AppLine, AppPicker, AppRow } from "./AppPicker";
import { Header, PanelIcon } from "./parts";
import { ProgressBar, StepList } from "./StepProgress";

type View = "step" | "apps" | "all";

// this many downloads are equals: a grid, none of them the main one
const GRID_FROM = 4;
// one place for every step's text and picture, as much as a step full of buttons leaves: a text up to this long moves nothing
const TEXT = "min-h-[clamp(3lh,calc(100dvh-730px),5lh)] text-sm leading-relaxed wrap-anywhere whitespace-pre-line text-muted-foreground compact:min-h-0 lg:min-h-[5lh]";
const ART = "flex shrink-0 items-center justify-center";
const ICON = "h-[clamp(96px,calc(100dvh-610px),160px)] compact:hidden lg:h-36";
// taller than an icon's place, about the same middle
const CODE = "-my-4 compact:my-0 compact:flex-1 lg:-my-6";

// the panel requires a description: a step saved without one carries its title there
const ownText = ({ title, description }: PanelBlock, lang: string) => {
  const text = pick(description, lang);
  return text === pick(title, lang) ? "" : text;
};

const appKey = (platform: PlatformKey) => `subpage_app_${platform}`;
const remembered = (platform: PlatformKey) => {
  try {
    return localStorage.getItem(appKey(platform));
  } catch {
    return null;
  }
};

export function Title({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-3 pt-5 text-center short:pt-1">
      <h1 className="m-0 text-xl font-bold tracking-tight">{title}</h1>
      {/* two lines' room: a one-line hint doesn't move the art */}
      <p className="m-0 mx-auto min-h-10 max-w-64 text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}

const TILE =
  "flex min-h-12 items-center gap-2 rounded-3xl border border-primary/35 bg-primary/15 px-4 py-2 text-left text-sm font-semibold text-primary transition-colors hover:bg-primary/20";

/** A guide's link: opened here, or copied to pass on to the device being set up. */
function LinkButton({ button, copies, store, look }: { button: PanelButton; copies: boolean; store: boolean; look: "main" | "chip" | "tile" }) {
  const { t, lang } = useLang();
  const [copied, copy] = useCopy(button.link);
  const Icon = copies ? (copied ? Check : Copy) : store ? CloudUpload : ExternalLink;
  const label = copies && copied ? t("copied") : pick(button.text, lang);
  if (look === "main") {
    return (
      <PulseButton {...(copies ? { onClick: copy } : { href: button.link })}>
        <Icon className="size-5 shrink-0" />
        <span className="min-w-0 wrap-anywhere">{label}</span>
      </PulseButton>
    );
  }
  const className = look === "tile" ? TILE : LINK_CHIP;
  const content = (
    <>
      <Icon className="size-4 shrink-0" />
      <span className="min-w-0 wrap-anywhere">{label}</span>
    </>
  );
  return copies ? (
    <button type="button" onClick={copy} className={className}>
      {content}
    </button>
  ) : (
    <a href={button.link} target="_blank" rel="noreferrer" className={className}>
      {content}
    </a>
  );
}

function CopySubscription({ sub, main }: { sub: Subscription; main: boolean }) {
  const { t } = useLang();
  const [copied, copy] = useCopy(sub.subscriptionUrl);
  const Button = main ? PulseButton : GlassButton;
  return (
    <Button onClick={copy}>
      {copied ? <Check className="size-5" /> : <Copy className="size-5" />}
      {copied ? t("copied") : t("copyLink")}
    </Button>
  );
}

/** What the step's buttons do, its main one first. */
function StepButtons({ step, sub, here }: { step: GuideStep; sub: Subscription; here: boolean }) {
  const { lang } = useLang();
  const { kind, external, deepLinks } = step;
  const link = (button: PanelButton, i: number, look: "main" | "chip" | "tile") => (
    <LinkButton key={i} button={button} copies={kind !== "text" && !here} store={kind === "install"} look={look} />
  );
  const chips = (children: ReactNode) => <div className="flex flex-wrap justify-center gap-2 py-1">{children}</div>;

  if (kind === "add") {
    // another device takes the subscription by the code above or a pasted link, not by an app link opened here
    const opening = here
      ? deepLinks.map((b) => ({ text: pick(b.text, lang), href: deepLink(b.link, sub.subscriptionUrl) })).filter((b) => b.href)
      : [];
    return (
      <>
        {opening[0] && (
          <PulseButton href={opening[0].href}>
            <Plus className="size-5 shrink-0" />
            <span className="min-w-0 wrap-anywhere">{opening[0].text}</span>
          </PulseButton>
        )}
        {(opening.length > 1 || external.length > 0) &&
          chips(
            <>
              {opening.slice(1).map((b, i) => (
                <a key={`open-${i}`} href={b.href} className={LINK_CHIP}>
                  {b.text}
                </a>
              ))}
              {external.map((b, i) => link(b, i, "chip"))}
            </>,
          )}
        <CopySubscription sub={sub} main={!opening[0]} />
      </>
    );
  }
  if (external.length >= GRID_FROM) return <div className="mb-2 grid grid-cols-2 gap-2">{external.map((b, i) => link(b, i, "tile"))}</div>;
  return (
    <>
      {external[0] && link(external[0], 0, "main")}
      {external.length > 1 && chips(external.slice(1).map((b, i) => link(b, i, "chip")))}
    </>
  );
}

// size: its own on desktop; on a very short phone's step it is smaller
function Qr({ value, size = "size-48 tiny:size-32" }: { value: string; size?: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    void QRCode.toDataURL(value, { margin: 1, width: 400 }).then(setSrc);
  }, [value]);
  // as the cabinet's: white, its corners clear of the code
  return src ? (
    <div className={`${size} shrink-0 rounded-xl bg-white p-2`}>
      <img src={src} alt="" className="size-full" />
    </div>
  ) : (
    <div className={`${size} shrink-0 rounded-xl bg-tint/5`} />
  );
}

function StepCard({ step: { block, kind }, sub, here, svg }: { step: GuideStep; sub: Subscription; here: boolean; svg: Record<string, string> }) {
  const { lang } = useLang();
  const text = ownText(block, lang);
  return (
    <div className="glass-panel flex gap-3.5 rounded-3xl p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
        <PanelIcon svg={block.svgIconKey ? svg[block.svgIconKey] : undefined} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-base font-bold wrap-anywhere">{pick(block.title, lang)}</span>
        {text && <span className="text-sm leading-relaxed wrap-anywhere whitespace-pre-line text-muted-foreground">{text}</span>}
        {block.buttons.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-2">
            {block.buttons.map((b, i) => (
              <StepButton key={i} button={b} sub={sub} here={here || kind === "text"} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** here: opened on this device, not copied to pass on to another one. */
function StepButton({ button, sub, here }: { button: PanelButton; sub: Subscription; here: boolean }) {
  const { t, lang } = useLang();
  const passed = button.type === "external" && !here;
  const [copied, copy] = useCopy(passed ? button.link : sub.subscriptionUrl);
  const href = button.type === "subscriptionLink" ? deepLink(button.link, sub.subscriptionUrl) : button.link;
  const unavailable = button.type === "subscriptionLink" && (!here || !href);
  if (button.type === "copyButton" || unavailable || passed) {
    return (
      <button type="button" onClick={copy} className={LINK_CHIP}>
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        {copied ? t("copied") : unavailable ? t("copyLink") : pick(button.text, lang)}
      </button>
    );
  }
  return (
    <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className={LINK_CHIP}>
      {pick(button.text, lang)}
    </a>
  );
}

const STEP_ICON = { install: CloudUpload, add: CircleFadingPlus, text: ListChecks };

export function Wizard({
  config,
  links,
  sub,
  platform,
  here,
  onExit,
  onLang,
}: {
  config: AppConfig;
  links: Links;
  sub: Subscription;
  platform: PlatformKey;
  here: boolean;
  onExit: () => void;
  onLang: () => void;
}) {
  const { t, lang } = useLang();
  const [view, setView] = useState<View>("step");
  const [at, setAt] = useState(0);
  const [appName, setAppName] = useState(() => remembered(platform));
  const apps = config.platforms[platform]?.apps ?? [];
  const app = chooseApp(apps, appName);
  const platformName = pick(config.platforms[platform]?.displayName, lang) || platform;

  // a long step leaves the page scrolled: the next one starts from its top
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view, at]);

  const back = () => {
    if (view !== "step") setView("step");
    else if (at > 0) setAt(at - 1);
    else onExit();
  };
  const header = <Header config={config} links={links} onLang={onLang} onBack={back} title={t("connecting")} />;

  if (!app) {
    return (
      <div className="flex flex-1 flex-col gap-6">
        {header}
        <Title title={platformName} hint={t("noApps")} />
      </div>
    );
  }

  const steps = guideSteps(
    app.blocks,
    {
      title: { [lang]: t("addTitle") },
      description: { [lang]: t("addHintCopy", { app: app.name }) },
      buttons: [{ type: "copyButton", link: "", text: { [lang]: t("copyLink") } }],
    },
    { title: { [lang]: t("doneTitle") }, description: { [lang]: t("doneHint", { app: app.name }) }, buttons: [] },
  );
  const step = steps[at];
  const last = at === steps.length - 1;
  const open = (index: number) => {
    setAt(index);
    setView("step");
  };
  const pickApp = (picked: PanelApp) => {
    setAppName(picked.name);
    open(0);
    try {
      localStorage.setItem(appKey(platform), picked.name);
    } catch {
      // private mode: the choice lasts this visit
    }
  };

  let body: ReactNode;
  if (view === "apps") body = <AppPicker apps={apps} current={app.name} onPick={pickApp} />;
  else if (view === "all") {
    body = (
      <>
        <Title title={app.name} hint={t("allSteps")} />
        <div className="flex flex-col gap-3">
          {steps.map((step, i) => (
            <StepCard key={i} step={step} sub={sub} here={here} svg={config.svgLibrary} />
          ))}
        </div>
      </>
    );
  } else {
    const { kind, installs, block, external } = step;
    const own = ownText(block, lang);
    // the guide speaks to the device being set up: on another one its buttons aren't here
    const text =
      here || kind === "text"
        ? own
        : [kind === "install" && own, (kind === "install" || installs) && t("appHintOther", { app: app.name }), kind === "add" && t("addHintOther", { app: app.name })]
            .filter(Boolean)
            .join("\n\n");
    const svg = block.svgIconKey ? config.svgLibrary[block.svgIconKey] : undefined;
    const finished = last && kind === "text";
    // the step's own button leads, if it has one
    const Next = kind === "add" || external.length > 0 ? GlassButton : PulseButton;
    // the title, the picture and "next" stand in the same places on every step; what changes comes in anew
    body = (
      <>
        <div key={`text-${at}`} className="flex flex-col gap-2 px-3 text-center motion-safe:animate-step">
          <h1 className="m-0 text-xl font-bold tracking-tight wrap-anywhere">{pick(block.title, lang)}</h1>
          <p className={`m-0 ${TEXT}`}>{text}</p>
        </div>
        {kind === "add" && !here ? (
          <div key={`art-${at}`} className={`${ART} ${CODE} motion-safe:animate-step`}>
            <Qr value={sub.subscriptionUrl} />
          </div>
        ) : (
          <div key={`art-${at}`} className={`${ART} ${ICON} motion-safe:animate-step`}>
            <HeroArt
              icon={finished ? CircleCheck : STEP_ICON[kind]}
              tone={finished ? "success" : "primary"}
              mark={!finished && svg ? <PanelIcon svg={svg} className="size-12" /> : undefined}
              tight
            />
          </div>
        )}
        <div className="mt-auto flex flex-col gap-2">
          <div key={at} className="flex flex-col gap-2 empty:hidden motion-safe:animate-step">
            <StepButtons step={step} sub={sub} here={here} />
          </div>
          {last ? (
            <Next onClick={onExit}>
              <Check className="size-5" />
              {t("finish")}
            </Next>
          ) : (
            <Next onClick={() => setAt(at + 1)}>
              {t("next")}
              <ArrowRight className="size-5" />
            </Next>
          )}
          {/* a computer has every step in the list beside */}
          <button
            type="button"
            onClick={() => setView("all")}
            className="mx-auto mt-2 flex items-center gap-1.5 py-1 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground lg:hidden"
          >
            <ListChecks className="size-4" />
            {t("allSteps")}
          </button>
        </div>
      </>
    );
  }

  // a computer: the app and the steps on the left, the QR to go on with a phone under them, the step on the right
  return (
    <div className="flex flex-1 flex-col gap-6 short:gap-4">
      {header}
      {view === "step" && (
        <ProgressBar at={at} total={steps.length}>
          {apps.length > 1 && <AppLine app={app} onChange={() => setView("apps")} />}
        </ProgressBar>
      )}
      <div className="flex flex-1 gap-5 lg:flex-none">
        <div className="hidden min-w-0 flex-1 flex-col gap-5 lg:flex">
          {apps.length > 1 && <AppRow app={app} onChange={() => setView("apps")} />}
          <StepList
            caption={here ? t("setupHere") : t("setupOn", { device: platformName })}
            titles={steps.map(({ block }) => pick(block.title, lang))}
            at={at}
            onPick={open}
          />
          {/* the add step shows the subscription's own QR: one code on screen */}
          {!(view === "step" && step.kind === "add" && !here) && (
            <div className="glass-panel flex items-center gap-5 rounded-card p-5">
              <Qr value={window.location.href} size="size-28" />
              <div className="flex flex-1 flex-col gap-1.5">
                <h2 className="m-0 text-base font-bold">{t("scanTitle")}</h2>
                <p className="m-0 text-xs leading-relaxed text-muted-foreground">{t("scanHint")}</p>
              </div>
            </div>
          )}
        </div>
        <div
          key={`${app.name}-${view}`}
          className="flex min-w-0 flex-1 flex-col gap-6 motion-safe:animate-step short:gap-4 lg:min-h-[640px] lg:flex-[1.2] lg:glass-panel lg:rounded-card lg:p-7"
        >
          {body}
        </div>
      </div>
    </div>
  );
}

export { Qr };
