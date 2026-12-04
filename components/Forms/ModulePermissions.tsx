"use client";

import clsx from "clsx";
import {
  MODULE_GROUPS,
  PERMISSION_ACTIONS,
  type ModulePermission,
  type PermissionAction,
} from "@/app/lib/modules";

const ACTION_LABEL: Record<PermissionAction, string> = {
  view: "View",
  create: "Create",
  edit: "Edit",
  delete: "Delete",
  download: "Download",
};

type Props = {
  value: ModulePermission[];
  onChange: (next: ModulePermission[]) => void;
};

/** Module-wise access table: one row per sidebar module, one checkbox per action. */
export default function ModulePermissions({ value, onChange }: Props) {
  const byKey = new Map(value.map((p) => [p.moduleName, p]));

  const setRow = (key: string, patch: Partial<ModulePermission>) =>
    onChange(value.map((p) => (p.moduleName === key ? { ...p, ...patch } : p)));

  const toggle = (key: string, action: PermissionAction, checked: boolean) => {
    const patch: Partial<ModulePermission> = { [action]: checked };
    // any other action needs view; clearing view clears the rest
    if (checked && action !== "view") patch.view = true;
    if (!checked && action === "view") PERMISSION_ACTIONS.forEach((a) => (patch[a] = false));
    setRow(key, patch);
  };

  const rowAll = (key: string, checked: boolean) =>
    setRow(key, Object.fromEntries(PERMISSION_ACTIONS.map((a) => [a, checked])));

  const columnAll = (action: PermissionAction, checked: boolean) =>
    onChange(
      value.map((p) => {
        if (action === "view" && !checked) return { ...p, view: false, create: false, edit: false, delete: false, download: false };
        return { ...p, [action]: checked, ...(checked && action !== "view" ? { view: true } : {}) };
      })
    );

  const allChecked = (a: PermissionAction) => value.length > 0 && value.every((p) => p[a]);
  const someChecked = (a: PermissionAction) => value.some((p) => p[a]);
  const rowFull = (p: ModulePermission) => PERMISSION_ACTIONS.every((a) => p[a]);

  const box = "h-4 w-4 cursor-pointer rounded border-gray-400 accent-blue-600";

  return (
    <div className="md:col-span-3">
      <div className="mb-2">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Module Permissions</h2>
        <p className="text-xs text-gray-500">Choose what this user can do in each module.</p>
      </div>

      <div className="overflow-x-auto rounded border border-gray-200 dark:border-neutral-700">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-gray-50 dark:bg-neutral-800">
            <tr className="text-left text-gray-600 dark:text-gray-300">
              <th className="px-3 py-2 font-semibold">Module</th>
              {PERMISSION_ACTIONS.map((a) => (
                <th key={a} className="px-3 py-2 text-center font-semibold">
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      className={box}
                      checked={allChecked(a)}
                      ref={(el) => {
                        if (el) el.indeterminate = !allChecked(a) && someChecked(a);
                      }}
                      onChange={(e) => columnAll(a, e.target.checked)}
                    />
                    {ACTION_LABEL[a]}
                  </label>
                </th>
              ))}
              <th className="px-3 py-2 text-center font-semibold">All</th>
            </tr>
          </thead>
          <tbody>
            {MODULE_GROUPS.map((g) => (
              <GroupRows key={g.title} title={g.title}>
                {g.modules.map((m) => {
                  const p = byKey.get(m.key);
                  if (!p) return null;
                  return (
                    <tr key={m.key} className="border-t border-gray-100 dark:border-neutral-800">
                      <td className="px-3 py-2 pl-6 text-gray-800 dark:text-gray-100">{m.label}</td>
                      {PERMISSION_ACTIONS.map((a) => (
                        <td key={a} className="px-3 py-2 text-center">
                          <input
                            type="checkbox"
                            aria-label={`${ACTION_LABEL[a]} ${m.label}`}
                            className={box}
                            checked={p[a]}
                            onChange={(e) => toggle(m.key, a, e.target.checked)}
                          />
                        </td>
                      ))}
                      <td className="px-3 py-2 text-center">
                        <input
                          type="checkbox"
                          aria-label={`All access to ${m.label}`}
                          className={clsx(box)}
                          checked={rowFull(p)}
                          onChange={(e) => rowAll(m.key, e.target.checked)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </GroupRows>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GroupRows({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <tr className="bg-gray-50/70 dark:bg-neutral-800/50">
        <td colSpan={PERMISSION_ACTIONS.length + 2} className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-gray-500">
          {title}
        </td>
      </tr>
      {children}
    </>
  );
}
