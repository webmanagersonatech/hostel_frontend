"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import Modal from "./Modal";
import DialogActions from "./DialogActions";
import { generateInvoices, type FeePlan } from "@/app/lib/request/feeRequest";
import type { Student } from "@/app/lib/request/studentRequest";
import { money, todayStr } from "@/app/lib/helpers";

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


export default function GenerateInvoicesDialog({
  open,
  plans,
  students,
  onClose,
  onDone,
}: {
  open: boolean;
  plans: FeePlan[];
  students: Student[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [planId, setPlanId] = useState("");
  const [dueDate, setDueDate] = useState(todayStr());
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setPlanId(plans[0]?.id ?? "");
      setDueDate(todayStr());
      setPicked([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const active = students.filter((s) => s.status === "active");

  async function go() {
    if (!planId) return toast.error("Choose a fee plan.");
    if (picked.length === 0) return toast.error("Select at least one student.");
    setBusy(true);
    try {
      const n = await generateInvoices(planId, dueDate, picked);
      toast.success(`${n} invoice${n === 1 ? "" : "s"} created.`);
      onClose();
      onDone();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Generate invoices" maxWidth="xl">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fee plan">
          <select className={inputClass} value={planId} onChange={(e) => setPlanId(e.target.value)}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} – from {money(Math.min(...p.categories.map((c) => c.total)))}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Due date">
          <input type="date" className={inputClass} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </Field>
      </div>
      <div className="mb-1 mt-4 flex items-center justify-between">
        <span className="text-sm font-semibold text-gray-600 dark:text-gray-300">Students ({picked.length} selected)</span>
        <button
          type="button"
          className="text-sm font-medium text-blue-600 hover:underline"
          onClick={() => setPicked(picked.length ? [] : active.map((s) => s.id))}
        >
          {picked.length ? "Clear all" : "Select all active"}
        </button>
      </div>
      <div className="max-h-52 divide-y divide-gray-100 overflow-auto rounded-lg border border-gray-200">
        {active.map((s) => (
          <label key={s.id} className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-gray-50">
            <input
              type="checkbox"
              checked={picked.includes(s.id)}
              onChange={(e) => setPicked(e.target.checked ? [...picked, s.id] : picked.filter((x) => x !== s.id))}
            />
            {s.name} <span className="text-gray-400">{s.regNo}</span>
          </label>
        ))}
      </div>
      <DialogActions onCancel={onClose} onConfirm={go} confirmLabel="Generate invoices" loading={busy} />
    </Modal>
  );
}
