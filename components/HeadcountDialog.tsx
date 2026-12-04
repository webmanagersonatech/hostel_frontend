"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import Modal from "./Modal";
import DialogActions from "./DialogActions";
import { createMessCount, updateMessCount, type MessCount } from "@/app/lib/request/messRequest";
import { todayStr } from "@/app/lib/helpers";

const inputClass =
  "border border-[#3a4480] p-2 rounded bg-white w-full focus:outline-none focus:ring-2 focus:ring-[#3a4480]";

function Field({ label, required, hint, className = "", children }: {
  label: string;
  required?: boolean;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col ${className}`}>
      <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}


const MEALS = ["breakfast", "lunch", "dinner"] as const;

export default function HeadcountDialog({
  open,
  counts,
  onClose,
  onDone,
}: {
  open: boolean;
  counts: MessCount[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [f, setF] = useState({ date: todayStr(), breakfast: "", lunch: "", dinner: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setF({ date: todayStr(), breakfast: "", lunch: "", dinner: "" });
  }, [open]);

  async function save() {
    const [b, l, d] = [f.breakfast, f.lunch, f.dinner].map(Number);
    if (
      [b, l, d].some((n) => Number.isNaN(n) || n < 0) ||
      [f.breakfast, f.lunch, f.dinner].some((x) => x === "")
    ) {
      return toast.error("Enter a headcount for all three meals.");
    }
    setBusy(true);
    try {
      const existing = counts.find((c) => c.date === f.date);
      if (existing) await updateMessCount(existing.id, { breakfast: b, lunch: l, dinner: d });
      else await createMessCount({ date: f.date, breakfast: b, lunch: l, dinner: d });
      toast.success("Headcount saved.");
      onClose();
      onDone();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Enter headcount">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" className="sm:col-span-2">
          <input type="date" className={inputClass} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
        {MEALS.map((m) => (
          <Field key={m} label={m[0].toUpperCase() + m.slice(1)}>
            <input type="number" min={0} className={inputClass} value={f[m]} onChange={(e) => setF({ ...f, [m]: e.target.value })} />
          </Field>
        ))}
      </div>
      <DialogActions onCancel={onClose} onConfirm={save} confirmLabel="Save headcount" loading={busy} />
    </Modal>
  );
}
