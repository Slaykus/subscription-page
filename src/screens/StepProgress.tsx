import { Check } from "lucide-react";

import { useLang } from "../lib/i18n";

/** A phone's progress: a segment per step, the steps behind dimmed. */
export function ProgressBar({ at, total }: { at: number; total: number }) {
  const { t } = useLang();
  return (
    <div className="mt-2 flex flex-col gap-2 lg:hidden">
      <div className="flex gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-[5px] flex-1 rounded-full ${i === at ? "bg-primary" : i < at ? "bg-primary/45" : "bg-tint/10"}`} />
        ))}
      </div>
      <span className="text-xs font-semibold">{t("stepOf", { n: at + 1, total })}</span>
    </div>
  );
}

/** The computer's list of the guide's steps: the ones behind ticked, the current one in the accent; any can be opened. */
export function StepList({ caption, titles, at, onPick }: { caption: string; titles: string[]; at: number; onPick: (at: number) => void }) {
  return (
    <div className="glass-panel flex flex-col gap-4 rounded-card p-5">
      <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{caption}</span>
      {titles.map((title, i) => (
        <button key={i} type="button" onClick={() => onPick(i)} className="flex items-center gap-3 text-left">
          <span
            className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
              i === at ? "bg-primary text-primary-foreground" : i < at ? "bg-primary/15 text-primary" : "bg-tint/[0.08] text-muted-foreground"
            }`}
          >
            {i < at ? <Check className="size-4" /> : i + 1}
          </span>
          <span className={`min-w-0 text-sm wrap-anywhere ${i === at ? "font-bold" : "text-muted-foreground"}`}>{title}</span>
        </button>
      ))}
    </div>
  );
}
