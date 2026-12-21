import type { LucideIcon } from "lucide-react";

/** Icon + page heading used at the top of every list page. */
export default function PageTitle({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
}) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md shadow-blue-600/20">
          <Icon className="h-5 w-5" />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      </div>
      {subtitle && <p className="mt-1.5 text-sm text-slate-500 dark:text-gray-400">{subtitle}</p>}
    </div>
  );
}
