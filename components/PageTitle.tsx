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
      <div className="flex items-center gap-2">
        <Icon className="w-6 h-6 text-blue-700" />
        <h1 className="text-2xl font-semibold">{title}</h1>
      </div>
      {subtitle && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{subtitle}</p>}
    </div>
  );
}
