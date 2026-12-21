"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

export interface MultiOption {
  value: string;
  label: string;
}

interface MultiSelectProps {
  /** Shown when nothing is chosen, e.g. "All Colleges". */
  placeholder: string;
  options: MultiOption[];
  /** The chosen values. An empty list means "no filter" (everything). */
  value: string[];
  onChange: (value: string[]) => void;
  ariaLabel?: string;
  className?: string;
  /** Show the search box when there are at least this many options. */
  searchFrom?: number;
}

const buttonCls =
  "w-full h-10 flex items-center justify-between gap-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-sm text-gray-700 dark:text-gray-200 rounded-lg px-3 focus:outline-none focus:ring-2 focus:ring-[#3a4480] focus:border-[#3a4480] transition cursor-pointer text-left";

/** A dropdown with checkboxes: tick as many options as you want. */
export default function MultiSelect({
  placeholder,
  options,
  value,
  onChange,
  ariaLabel,
  className = "",
  searchFrom = 8,
}: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) setQ("");
  }, [open]);

  const labelOf = useMemo(() => new Map(options.map((o) => [o.value, o.label])), [options]);
  const chosen = value.filter((v) => labelOf.has(v));

  const summary =
    chosen.length === 0
      ? placeholder
      : chosen.length === 1
      ? labelOf.get(chosen[0]) ?? chosen[0]
      : `${chosen.length} selected`;

  const shown = q.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()))
    : options;

  const toggle = (v: string) =>
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel ?? placeholder}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={buttonCls}
      >
        <span className={`truncate ${chosen.length ? "font-medium text-[#3a4480]" : ""}`}>{summary}</span>
        <span className="flex items-center gap-1.5 shrink-0">
          {chosen.length > 1 && (
            <span className="bg-[#3a4480] text-white text-[10px] leading-none rounded-full px-1.5 py-1">
              {chosen.length}
            </span>
          )}
          <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </button>

      {open && (
        <div className="absolute z-30 mt-1 w-full min-w-[220px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg">
          {options.length >= searchFrom && (
            <div className="relative p-2 border-b border-gray-100 dark:border-gray-700">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search..."
                className="w-full h-8 pl-8 pr-2 text-sm border border-gray-200 dark:border-gray-700 rounded-md bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-[#3a4480]"
              />
            </div>
          )}

          <div className="flex items-center justify-between px-3 py-1.5 text-xs border-b border-gray-100 dark:border-gray-700">
            <button
              type="button"
              onClick={() => onChange([...new Set([...value, ...shown.map((o) => o.value)])])}
              className="font-medium text-[#3a4480] hover:underline disabled:opacity-40"
              disabled={shown.length === 0}
            >
              Select all
            </button>
            <button
              type="button"
              onClick={() => onChange([])}
              className="font-medium text-red-600 hover:underline disabled:opacity-40"
              disabled={value.length === 0}
            >
              Clear
            </button>
          </div>

          <ul role="listbox" aria-multiselectable="true" className="max-h-60 overflow-y-auto py-1">
            {shown.length === 0 && <li className="px-3 py-2 text-sm text-gray-400">No options</li>}
            {shown.map((o) => {
              const on = value.includes(o.value);
              return (
                <li key={o.value} role="option" aria-selected={on}>
                  <button
                    type="button"
                    onClick={() => toggle(o.value)}
                    className="w-full flex items-center gap-2.5 px-3 py-1.5 text-sm text-left hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    <span
                      className={`flex items-center justify-center w-4 h-4 rounded border shrink-0 ${
                        on ? "bg-[#3a4480] border-[#3a4480] text-white" : "border-gray-300 dark:border-gray-600"
                      }`}
                    >
                      {on && <Check className="w-3 h-3" strokeWidth={3} />}
                    </span>
                    <span className="truncate">{o.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
