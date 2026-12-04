"use client";

import Link from "next/link";
import { Eye, Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useUser, can } from "@/app/lib/auth";

/** View / edit / delete icon buttons at the end of a table row. */
export default function RowActions({
  onView,
  editHref,
  onDelete,
  canDelete = true,
  deleteTitle = "Delete",
  deleteDisabledTitle,
  extra,
  module,
}: {
  onView?: () => void;
  editHref?: string;
  onDelete?: () => void;
  canDelete?: boolean;
  deleteTitle?: string;
  /** Shown as the tooltip when delete is not allowed for this row. */
  deleteDisabledTitle?: string;
  extra?: ReactNode;
  /** Permission module (e.g. "rooms"). Edit / delete are hidden when the login has no such permission. */
  module?: string;
}) {
  const user = useUser();
  if (module) {
    if (!can(user, module, "edit")) editHref = undefined;
    if (!can(user, module, "delete")) onDelete = undefined;
  }
  return (
    <div className="flex gap-2">
      {extra}
      {onView && (
        <button title="View" onClick={onView} className="icon-btn icon-btn-view">
          <Eye className="w-4 h-4" />
        </button>
      )}
      {editHref && (
        <Link title="Edit" href={editHref as any} className="icon-btn icon-btn-edit">
          <Pencil className="w-4 h-4" />
        </Link>
      )}
      {onDelete &&
        (canDelete ? (
          <button onClick={onDelete} title={deleteTitle} className="icon-btn icon-btn-delete">
            <Trash2 className="w-4 h-4" />
          </button>
        ) : (
          <button disabled title={deleteDisabledTitle || "Not available"} className="icon-btn icon-btn-disabled">
            <Trash2 className="w-4 h-4" />
          </button>
        ))}
    </div>
  );
}
