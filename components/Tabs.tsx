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
    <div className="flex gap-6 border-b border-gray-200 dark:border-neutral-800" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={clsx(
            "-mb-px border-b-2 pb-2.5 text-sm font-semibold transition",
            value === t.id
              ? "border-blue-600 text-blue-700"
              : "border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
