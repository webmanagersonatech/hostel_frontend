import clsx from "clsx";
import type { ReactNode } from "react";

const TONE_TEXT = {
  red: "text-rose-600",
  green: "text-emerald-700",
  amber: "text-amber-600",
};

/** One card, cells split by hairlines, optional proportion bar underneath. */
export default function StatStrip({
  items,
  bar,
}: {
  items: { label: string; value: ReactNode; tone?: "red" | "green" | "amber"; note?: string }[];
  bar?: { label: string; value: number; color: string }[];
}) {
  const total = bar?.reduce((n, b) => n + b.value, 0) || 0;
  return (
    <div className="card overflow-hidden">
      <div
        className={clsx(
          "grid divide-y divide-gray-200 dark:divide-neutral-800 sm:divide-y-0 sm:divide-x",
          items.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4"
        )}
      >
        {items.map((it) => (
          <div key={it.label} className="px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400">{it.label}</p>
            <p
              className={clsx(
                "mt-0.5 text-[1.7rem] font-semibold leading-tight tabular-nums",
                it.tone ? TONE_TEXT[it.tone] : "text-gray-900 dark:text-gray-100"
              )}
            >
              {it.value}
            </p>
            {it.note && <p className="mt-0.5 text-xs text-gray-500">{it.note}</p>}
          </div>
        ))}
      </div>
      {bar && total > 0 && (
        <div
          className="flex h-1.5 w-full bg-gray-100"
          role="img"
          aria-label={bar.map((b) => `${b.label} ${b.value}`).join(", ")}
        >
          {bar.map((b) => (
            <span key={b.label} className={b.color} style={{ width: `${(b.value / total) * 100}%` }} />
          ))}
        </div>
      )}
    </div>
  );
}
