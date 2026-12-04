"use client";

import { Loader2 } from "lucide-react";

/** Cancel + primary buttons at the bottom of a dialog. */
export default function DialogActions({
  onCancel,
  onConfirm,
  confirmLabel,
  cancelLabel = "Cancel",
  loading = false,
  danger = false,
  disabled = false,
  hideConfirm = false,
}: {
  onCancel: () => void;
  onConfirm?: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  danger?: boolean;
  disabled?: boolean;
  hideConfirm?: boolean;
}) {
  return (
    <div className="mt-6 flex flex-col-reverse sm:flex-row justify-end gap-2 border-t border-gray-200 dark:border-gray-800 pt-4">
      <button
        type="button"
        onClick={onCancel}
        className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 dark:border-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
      >
        {cancelLabel}
      </button>
      {!hideConfirm && (
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading || disabled}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-white transition disabled:opacity-60 ${
            danger ? "bg-red-600 hover:bg-red-700" : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {confirmLabel}
        </button>
      )}
    </div>
  );
}
