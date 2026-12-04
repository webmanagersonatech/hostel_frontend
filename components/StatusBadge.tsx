import clsx from "clsx";
import type { ReactNode } from "react";

/* status -> colour. Dot + text so colour is never the only signal. */
const TONES = {
  green: { pill: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
  amber: { pill: "bg-amber-50 text-amber-700 border-amber-200", dot: "bg-amber-500" },
  red: { pill: "bg-rose-50 text-rose-700 border-rose-200", dot: "bg-rose-500" },
  blue: { pill: "bg-blue-50 text-blue-700 border-blue-200", dot: "bg-blue-500" },
  gray: { pill: "bg-slate-100 text-slate-600 border-slate-200", dot: "bg-slate-400" },
};

const STATUS_TONE: Record<string, keyof typeof TONES> = {
  active: "green", paid: "green", present: "green", approved: "green", success: "green", available: "green",
  partial: "amber", pending: "amber", leave: "amber", maintenance: "amber", inside: "amber",
  overdue: "red", unpaid: "red", absent: "red", rejected: "red", failed: "red",
  inactive: "gray", vacated: "gray", transferred: "blue",
};

export default function StatusBadge({
  children,
  tone,
}: {
  children: ReactNode;
  tone?: keyof typeof TONES;
}) {
  const t = TONES[tone || STATUS_TONE[String(children).toLowerCase()] || "gray"];
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize",
        t.pill
      )}
    >
      <span className={clsx("h-1.5 w-1.5 rounded-full", t.dot)} /> {children}
    </span>
  );
}
