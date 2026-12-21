import { ArrowRight, Check, CircleCheck, CircleFadingPlus, CloudUpload, Copy, ListChecks, Plus } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState, type ReactNode } from "react";

import { addButton, chooseApp, deepLink, installLinks, splitBlocks } from "../lib/guide";
import { useLang } from "../lib/i18n";
import { pick, type AppConfig, type PanelBlock, type PanelButton, type PlatformKey, type Subscription } from "../lib/panel";
import { Chip, GlassButton, HeroArt, LINK_CHIP, PulseButton, useCopy } from "../ui/kit";
import { Header, PanelIcon } from "./parts";

type Stage = "app" | "add" | "done" | "steps";

const appKey = (platform: PlatformKey) => `subpage_app_${platform}`;
const remembered = (platform: PlatformKey) => {
  try {
    return localStorage.getItem(appKey(platform));
  } catch {
    return null;
  }
};

function Screen({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col gap-6 motion-safe:animate-step short:gap-4">{children}</div>;
}

// on a phone every step's buttons take at least the tallest step's room (three buttons and the guide link), so the
// art stands at the same height on each; a computer's panel fits its step instead, or the last one is mostly empty
function Bottom({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-[244px] flex-col justify-end gap-2 tiny:min-h-0 lg:min-h-0">{children}</div>;
}

export function Title({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-3 pt-5 text-center short:pt-1">
      <h1 className="m-0 text-xl font-bold tracking-tight">{title}</h1>
      {/* two lines' room: a one-line hint doesn't move the art */}
      <p className="m-0 mx-auto min-h-10 max-w-64 text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}

/** A store link: opened on this device, copied to pass on to another one. */
function StoreButton({ button, named, here }: { button: PanelButton; named: boolean; here: boolean }) {
  const { t, lang } = useLang();
  const [copied, copy] = useCopy(button.link);
  const label = !here && copied ? t("copied") : named ? pick(button.text, lang) : t(here ? "installApp" : "appLink");
  const icon = here ? <CloudUpload className="size-5" /> : copied ? <Check className="size-5" /> : <Copy className="size-5" />;
  const props = here ? { href: button.link } : { onClick: copy };
  const content = (
    <>
      {icon}
      {label}
    </>
  );
  return <PulseButton {...props}>{content}</PulseButton>;
}

/** Another store for the same app, smaller: opened here, copied for another device. */
function StoreChip({ button, here, wide }: { button: PanelButton; here: boolean; wide: boolean }) {
  const { t, lang } = useLang();
  const [copied, copy] = useCopy(button.link);
  const className = `${LINK_CHIP} ${wide ? "w-full justify-center" : ""}`;
  if (here) {
    return (
      <a href={button.link} target="_blank" rel="noreferrer" className={className}>
        <CloudUpload className="size-4" />
        {pick(button.text, lang)}
      </a>
    );
  }
  return (
    <button type="button" onClick={copy} className={className}>
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      {copied ? t("copied") : pick(button.text, lang)}
    </button>
  );
}

// size: its own on desktop; on a phone's step it shrinks with the screen's height
function Qr({ value, size = "size-52 short:size-40 tiny:size-32" }: { value: string; size?: string }) {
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

function StepCard({ block, sub, svg }: { block: PanelBlock; sub: Subscription; svg: Record<string, string> }) {
  const { lang } = useLang();
  return (
    <div className="glass-panel flex gap-3.5 rounded-3xl p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
        <PanelIcon svg={block.svgIconKey ? svg[block.svgIconKey] : undefined} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-base font-bold">{pick(block.title, lang)}</span>
        <span className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">{pick(block.description, lang)}</span>
        {block.buttons.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-2">
            {block.buttons.map((b, i) => (
              <StepButton key={i} button={b} sub={sub} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StepButton({ button, sub }: { button: PanelButton; sub: Subscription }) {
  const { t, lang } = useLang();
  const [copied, copy] = useCopy(sub.subscriptionUrl);
  const href = button.type === "subscriptionLink" ? deepLink(button.link, sub.subscriptionUrl) : button.link;
  const unavailable = button.type === "subscriptionLink" && !href;
  if (button.type === "copyButton" || unavailable) {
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

const STAGES = ["app", "add", "done"] as const;

/** The computer's list of the guide's stages: the ones behind ticked, the current one in the accent; any can be opened. */
function Stages({ platform, here, name, stage, onPick }: { platform: string; here: boolean; name: string; stage: Stage; onPick: (stage: Stage) => void }) {
  const { t } = useLang();
  const at = STAGES.indexOf(stage as (typeof STAGES)[number]);
  return (
    <div className="glass-panel flex flex-col gap-4 rounded-card p-5">
      <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{here ? t("setupHere") : t("setupOn", { device: platform })}</span>
      {STAGES.map((key, i) => (
        <button key={key} type="button" onClick={() => onPick(key)} className="flex items-center gap-3 text-left">
          <span
            className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
              i === at ? "bg-primary text-primary-foreground" : i < at ? "bg-primary/15 text-primary" : "bg-tint/[0.08] text-muted-foreground"
            }`}
          >
            {i < at ? <Check className="size-4" /> : i + 1}
          </span>
          <span className={`text-sm ${i === at ? "font-bold" : "text-muted-foreground"}`}>{t(`stage_${key}`, { app: name })}</span>
        </button>
      ))}
    </div>
  );
}

export function Wizard({
  config,
  sub,
  platform,
  here,
  onExit,
  onLang,
}: {
  config: AppConfig;
  sub: Subscription;
  platform: PlatformKey;
  here: boolean;
  onExit: () => void;
  onLang: () => void;
}) {
  const { t, lang } = useLang();
  const [stage, setStage] = useState<Stage>("app");
  const [appName, setAppName] = useState(() => remembered(platform));
  const apps = config.platforms[platform]?.apps ?? [];
  const app = chooseApp(apps, appName);
  const [linkCopied, copyLink] = useCopy(sub.subscriptionUrl);

  const back = () => (stage === "app" ? onExit() : setStage(stage === "done" ? "add" : "app"));
  const header = <Header config={config} onLang={onLang} onBack={back} title={t("connecting")} />;
  // under each step's buttons: the app's whole guide on one screen
  const allSteps = (
    <button
      type="button"
      onClick={() => setStage("steps")}
      className="mx-auto flex items-center gap-1.5 py-1 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
    >
      <ListChecks className="size-4" />
      {t("allSteps")}
    </button>
  );

  // a computer: the stages on the left, the QR to go on with a phone under them, the step on the right
  const wrap = (body: ReactNode) => (
    <Screen>
      {header}
      <div className="flex flex-1 gap-5 lg:flex-none lg:items-start">
        <div className="hidden flex-1 flex-col gap-5 lg:flex">
          {app && (
            <Stages here={here} platform={pick(config.platforms[platform]?.displayName, lang) || platform} name={app.name} stage={stage} onPick={setStage} />
          )}
          {/* the add step shows the subscription's own QR: one code on screen */}
          {!(stage === "add" && !here) && (
            <div className="glass-panel flex items-center gap-5 rounded-card p-5">
              <Qr value={window.location.href} size="size-28" />
              <div className="flex flex-1 flex-col gap-1.5">
                <h2 className="m-0 text-base font-bold">{t("scanTitle")}</h2>
                <p className="m-0 text-xs leading-relaxed text-muted-foreground">{t("scanHint")}</p>
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-6 short:gap-4 lg:flex-[1.2] lg:glass-panel lg:rounded-card lg:p-7">{body}</div>
      </div>
    </Screen>
  );

  if (!app) {
    return wrap(
      <>
        <Title title={pick(config.platforms[platform]?.displayName, lang) || platform} hint={t("noApps")} />
      </>,
    );
  }

  const blocks = splitBlocks(app.blocks);
  const downloads = installLinks(app.blocks);
  const add = addButton(blocks.add);

  if (stage === "steps") {
    return wrap(
      <>
        <div className="lg:hidden">
          <Title title={app.name} hint={t("allSteps")} />
        </div>
        {/* a computer's panel heads like the device picker: the icon in a disc, the words beside it */}
        <div className="hidden items-start gap-4 lg:flex">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
            <ListChecks className="size-6" strokeWidth={1.75} />
          </span>
          <div className="flex flex-col gap-1">
            <h2 className="m-0 text-xl font-bold tracking-tight">{app.name}</h2>
            <p className="m-0 text-sm text-muted-foreground">{t("allSteps")}</p>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          {app.blocks.map((block, i) => (
            <StepCard key={i} block={block} sub={sub} svg={config.svgLibrary} />
          ))}
        </div>
      </>,
    );
  }

  if (stage === "app") {
    return wrap(
      <>
        <Title title={t("appTitle")} hint={t(here ? "appHint" : "appHintOther", { app: app.name })} />
        {/* three store links and more: a smaller art keeps the step's buttons in view */}
        <HeroArt icon={CloudUpload} small={downloads.length > 2} />
        <Bottom>
          {apps.length > 1 && (
            <div className="mb-4 flex flex-wrap justify-center gap-2">
              {apps.map((candidate) => (
                <Chip
                  key={candidate.name}
                  active={candidate.name === app.name}
                  onClick={() => {
                    setAppName(candidate.name);
                    try {
                      localStorage.setItem(appKey(platform), candidate.name);
                    } catch {
                      // private mode: the choice lasts this visit
                    }
                  }}
                >
                  {candidate.name}
                  {candidate.featured && <span className="size-1.5 rounded-full bg-primary" />}
                </Chip>
              ))}
            </div>
          )}
          {downloads[0] && <StoreButton key={app.name} button={downloads[0]} named={downloads.length > 1} here={here} />}
          {/* the other stores as chips under the main one; a lone one as wide as the buttons */}
          {downloads.length > 1 && (
            <div className="flex flex-wrap justify-center gap-2 py-1">
              {downloads.slice(1).map((button, i) => (
                <StoreChip key={`${app.name}-${i}`} button={button} here={here} wide={downloads.length === 2} />
              ))}
            </div>
          )}
          <GlassButton onClick={() => setStage("add")}>
            {t("next")}
            <ArrowRight className="size-5" />
          </GlassButton>
          {allSteps}
        </Bottom>
      </>,
    );
  }

  if (stage === "add") {
    const addHref = here && add ? deepLink(add.link, sub.subscriptionUrl) : "";
    const hint = !here ? "addHintOther" : addHref ? "addHint" : "addHintCopy";
    return wrap(
      <>
        <Title title={t("addTitle")} hint={t(hint, { app: app.name })} />
        {here ? (
          <HeroArt icon={CircleFadingPlus} />
        ) : (
          <div className="flex flex-1 items-center justify-center py-4">
            <Qr value={sub.subscriptionUrl} />
          </div>
        )}
        <Bottom>
          {addHref ? (
            <PulseButton href={addHref}>
              <Plus className="size-5" />
              {t("addTo", { app: app.name })}
            </PulseButton>
          ) : (
            <PulseButton onClick={copyLink}>
              {linkCopied ? <Check className="size-5" /> : <Copy className="size-5" />}
              {linkCopied ? t("copied") : t("copyLink")}
            </PulseButton>
          )}
          {addHref && (
            <GlassButton onClick={copyLink}>
              {linkCopied ? <Check className="size-5" /> : <Copy className="size-5" />}
              {linkCopied ? t("copied") : t("copyLink")}
            </GlassButton>
          )}
          <GlassButton onClick={() => setStage("done")}>
            {t("next")}
            <ArrowRight className="size-5" />
          </GlassButton>
          {allSteps}
        </Bottom>
      </>,
    );
  }

  return wrap(
    <>
      <Title title={t("doneTitle")} hint={blocks.done[0] ? pick(blocks.done[0].description, lang) : t("doneHint", { app: app.name })} />
      <HeroArt icon={CircleCheck} tone="success" />
      <Bottom>
        <PulseButton onClick={onExit}>
          <Check className="size-5" />
          {t("finish")}
        </PulseButton>
        {allSteps}
      </Bottom>
    </>,
  );
}

export { Qr };
