import { ChevronRight } from "lucide-react";

import { useLang } from "../lib/i18n";
import type { PanelApp } from "../lib/panel";

function Initial({ name }: { name: string }) {
  return (
    <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-accent text-lg font-bold text-primary">
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

/** The app being set up, and the way to another one. */
export function AppRow({ app, onChange }: { app: PanelApp; onChange: () => void }) {
  const { t } = useLang();
  return (
    <div className="glass-panel flex w-full items-center gap-3 rounded-full py-3 pr-4 pl-3">
      <Initial name={app.name} />
      <span className="flex min-w-0 flex-1 flex-col leading-snug">
        <span className="truncate text-base font-bold">{app.name}</span>
        <span className={`text-xs ${app.featured ? "text-primary" : "text-muted-foreground"}`}>{t(app.featured ? "recommended" : "app")}</span>
      </span>
      <button
        type="button"
        onClick={onChange}
        className="h-9 shrink-0 rounded-full bg-tint/[0.08] px-3.5 text-sm font-semibold transition-colors hover:bg-tint/[0.12]"
      >
        {t("change")}
      </button>
    </div>
  );
}

/** The same on a phone: a line's end, there on every step. */
export function AppLine({ app, onChange }: { app: PanelApp; onChange: () => void }) {
  const { t } = useLang();
  return (
    <>
      <span className="ml-auto min-w-0 truncate text-muted-foreground">{app.name}</span>
      <button type="button" onClick={onChange} className="h-8 shrink-0 rounded-full bg-tint/[0.08] px-3 transition-colors hover:bg-tint/[0.12]">
        {t("change")}
      </button>
    </>
  );
}

/** Every app of the platform, the recommended one first. */
export function AppPicker({ apps, current, onPick }: { apps: PanelApp[]; current: string; onPick: (app: PanelApp) => void }) {
  const { t } = useLang();
  const recommended = apps.find((app) => app.featured);
  const others = apps.filter((app) => app !== recommended);
  const item = (app: PanelApp) => (
    <button
      key={app.name}
      type="button"
      onClick={() => onPick(app)}
      className={`flex w-full items-center gap-3 rounded-full py-3 pr-4 pl-3 text-left transition-colors ${
        app.name === current ? "bg-accent inset-ring-[1.5px] inset-ring-primary" : "glass-panel hover:bg-tint/[0.06]"
      }`}
    >
      <Initial name={app.name} />
      <span className="min-w-0 flex-1 truncate text-base font-bold">{app.name}</span>
      {app === recommended ? (
        <span className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">{t("recommended")}</span>
      ) : (
        <ChevronRight className="size-[18px] shrink-0 text-muted-foreground" />
      )}
    </button>
  );
  return (
    <>
      <div className="flex flex-col gap-2 px-3 text-center">
        <h1 className="m-0 text-xl font-bold tracking-tight">{t("pickApp")}</h1>
        <p className="m-0 text-sm leading-relaxed text-muted-foreground">{t(recommended ? "pickAppHintRecommended" : "pickAppHint")}</p>
      </div>
      <div className="flex flex-col gap-2">
        {recommended && item(recommended)}
        {recommended && others.length > 0 && (
          <span className="mt-3 px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("otherApps")}</span>
        )}
        {others.map(item)}
      </div>
    </>
  );
}
