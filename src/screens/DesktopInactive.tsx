import { Ban, Clock, Gauge, Headset, RefreshCw, Send, UserRound, type LucideIcon } from "lucide-react";

import type { Links } from "../lib/contacts";
import { inactiveHint, inactiveTone } from "../lib/card";
import { useLang } from "../lib/i18n";
import type { Subscription } from "../lib/panel";
import { LINK_CHIP, PulseButton } from "../ui/kit";

type Kind = "expired" | "limited" | "disabled";
// the card's colors: its alert, grey when switched off
const DISC = { error: "bg-error/15 text-error", warning: "bg-warning/15 text-warning", muted: "bg-tint/10 text-muted-foreground" };
const ICON: Record<Kind, LucideIcon> = { expired: Clock, limited: Gauge, disabled: Ban };

interface Step {
  text: string;
  links?: { href: string; icon: LucideIcon; label: string }[];
}

/**
 * A subscription that doesn't work: the reason, then how to get access back, step by step.
 * The phone leaves the reason out (`status={false}`): its card says it right above.
 */
export function DesktopInactive({ sub, links, status = true }: { sub: Subscription; links: Links; status?: boolean }) {
  const { t } = useLang();
  const kind: Kind = sub.userStatus === "LIMITED" ? "limited" : sub.userStatus === "DISABLED" ? "disabled" : "expired";
  const Icon = ICON[kind];
  const renew = kind !== "disabled" ? links.renewUrl : undefined;
  const places = [
    links.cabinetUrl && { href: links.cabinetUrl, icon: UserRound, label: t("cabinet") },
    links.botUrl && { href: links.botUrl, icon: Send, label: t("bot") },
  ].filter((place): place is NonNullable<Step["links"]>[number] => !!place);

  // the page can't tell where the customer bought, so renewing offers every place the shop has; support when there is
  // nothing to renew (disabled, a shop that sells nothing now, or nowhere to renew)
  const verb = kind === "limited" ? "stepTopUp" : "stepRenew";
  const toSupport = kind === "disabled" || !links.canBuy || (!renew && !places.length);
  const steps: Step[] = toSupport
    ? [{ text: t("stepSupport") }, { text: t("stepRestored") }]
    : [
        // the bot and the cabinet: the customer picks where they bought; one place is the renew button itself
        places.length > 1 ? { text: t("stepOpen"), links: places } : { text: t("stepGoBelow", { button: t("renew") }) },
        { text: t(`${verb}_there`) },
        { text: t("stepWorks") },
      ];

  return (
    <div className="flex flex-col gap-6 short:gap-4">
      {status && (
        <div className="flex items-start gap-4">
          <span className={`flex size-12 shrink-0 items-center justify-center rounded-full ${DISC[inactiveTone(sub, new Date())]}`}>
            <Icon className="size-6" strokeWidth={1.75} />
          </span>
          <div className="flex flex-col gap-1">
            <h2 className="m-0 text-xl font-bold tracking-tight">{t(`${kind}Title`)}</h2>
            <p className="m-0 text-sm text-muted-foreground">{t(inactiveHint(kind, links.canBuy))}</p>
          </div>
        </div>
      )}
      <div className="flex flex-col gap-4 rounded-3xl bg-black/[0.22] p-5 short:gap-3 short:p-4">
        <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t(toSupport ? "whatToDo" : "howToRenew")}</span>
        {steps.map((step, i) => (
          <div key={i} className="flex gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-tint/[0.06] text-sm font-bold">{i + 1}</span>
            <div className="flex min-w-0 flex-col gap-2 pt-1">
              <span className="text-sm">{step.text}</span>
              {step.links && (
                <div className="flex flex-wrap gap-2">
                  {step.links.map(({ href, icon: LinkIcon, label }) => (
                    <a key={label} href={href} target="_blank" rel="noreferrer" className={LINK_CHIP}>
                      <LinkIcon className="size-4" />
                      {label}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      {renew && (
        <PulseButton href={renew}>
          <RefreshCw className="size-5" />
          {t("renew")}
        </PulseButton>
      )}
      {/* nothing to renew: support is the way back, as big as the renew button would be */}
      {toSupport && links.supportUrl && (
        <PulseButton href={links.supportUrl}>
          <Headset className="size-5" />
          {t("support")}
        </PulseButton>
      )}
    </div>
  );
}
