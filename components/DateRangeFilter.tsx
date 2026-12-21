"use client";

import { CalendarRange, X } from "lucide-react";

interface Props {
  start: string;
  end: string;
  onChange: (start: string, end: string) => void;
  /** Words above the inputs, e.g. "Joined" (default "Date"). */
  label?: string;
  className?: string;
}

const inputCls =
  "h-10 px-3 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-[#3a4480] focus:border-transparent";

/** Start date / end date pickers (YYYY-MM-DD). Both are whole days; either can be left empty. */
export default function DateRangeFilter({ start, end, onChange, label = "Date", className = "" }: Props) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <CalendarRange className="w-4 h-4 text-gray-400 shrink-0" aria-hidden />
      <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">{label}</span>
      <input
        type="date"
        value={start}
        max={end || undefined}
        onChange={(e) => onChange(e.target.value, end)}
        className={inputCls}
        aria-label={`${label} start date`}
        title="Start date"
      />
      <span className="text-xs text-gray-500">to</span>
      <input
        type="date"
        value={end}
        min={start || undefined}
        onChange={(e) => onChange(start, e.target.value)}
        className={inputCls}
        aria-label={`${label} end date`}
        title="End date"
      />
      {(start || end) && (
        <button
          type="button"
          onClick={() => onChange("", "")}
          className="inline-flex items-center gap-1 h-10 px-3 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
        >
          <X className="w-3.5 h-3.5" /> Clear
        </button>
      )}
    </div>
  );
}
