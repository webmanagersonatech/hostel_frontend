"use client";

import clsx from "clsx";

/** Underline tabs: "views of the same page". */
export default function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (t: T) => void;
}) {
  return (
    <div className="inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-200/60 p-1 dark:bg-neutral-800" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={clsx(
            "whitespace-nowrap rounded-lg px-4 py-1.5 text-sm font-semibold transition",
            value === t.id
              ? "bg-white text-blue-700 shadow-sm dark:bg-neutral-900"
              : "text-slate-600 hover:text-slate-900 dark:hover:text-gray-200"
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
