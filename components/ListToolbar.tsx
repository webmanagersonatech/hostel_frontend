"use client";

import Link from "next/link";
import { FileDown, Plus, Search, Settings } from "lucide-react";
import type { ReactNode } from "react";
import { useUser, can } from "@/app/lib/auth";

export interface ToolbarFilter {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  ariaLabel: string;
}

interface ListToolbarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filters?: ToolbarFilter[];
  onCustomize?: () => void;
  onExport?: () => void;
  addHref?: string;
  addLabel?: string;
  /** Extra buttons next to Export / Add (e.g. "Add many rooms"). */
  extra?: ReactNode;
  /** Permission module: Add needs "create", Export needs "download". */
  module?: string;
}

const selectClass =
  "px-4 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-[#3a4480] focus:border-transparent bg-white dark:bg-gray-800 w-full sm:w-auto min-w-[140px]";

/** The search / filter / export / add bar that sits above every list table. */
export default function ListToolbar({
  searchTerm,
  onSearchChange,
  searchPlaceholder = "Search...",
  filters = [],
  onCustomize,
  onExport,
  addHref,
  addLabel = "Add New",
  extra,
  module,
}: ListToolbarProps) {
  const user = useUser();
  if (module) {
    if (!can(user, module, "create")) addHref = undefined;
    if (!can(user, module, "download")) onExport = undefined;
  }
  return (
    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 p-4 bg-white dark:bg-gray-900 rounded-lg border border-gray-100 dark:border-gray-800 shadow-sm">
      {/* Left side - Filters Group */}
      <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-3 flex-1">
        {onCustomize && (
          <button
            onClick={onCustomize}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-gradient-to-b from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-lg transition-all shadow-sm whitespace-nowrap w-full sm:w-auto"
          >
            <Settings className="w-4 h-4" />
            <span>Customize Columns</span>
          </button>
        )}

        <div className="relative flex-1 min-w-[250px] lg:min-w-[300px] w-full sm:w-auto">
          <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={searchPlaceholder}
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-[#3a4480] focus:border-transparent bg-white dark:bg-gray-800 placeholder-gray-400 dark:placeholder-gray-500 transition-all"
          />
        </div>

        {filters.map((f) => (
          <select
            key={f.ariaLabel}
            value={f.value}
            onChange={(e) => f.onChange(e.target.value)}
            aria-label={f.ariaLabel}
            className={selectClass}
          >
            {f.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        ))}
      </div>

      {/* Right side - Action Buttons Group */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 lg:ml-auto">
        {extra}
        {onExport && (
          <button
            onClick={onExport}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg transition-all shadow-sm bg-gradient-to-b from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white whitespace-nowrap"
          >
            <FileDown className="w-4 h-4" />
            <span>Export</span>
          </button>
        )}
        {addHref && (
          <Link
            href={addHref as any}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg transition-all shadow-sm bg-gradient-to-b from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{addLabel}</span>
          </Link>
        )}
      </div>
    </div>
  );
}
