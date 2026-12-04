"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import Modal from "./Modal";
import DialogActions from "./DialogActions";
import { createLeave } from "@/app/lib/request/leaveRequest";
import type { Student } from "@/app/lib/request/studentRequest";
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


export default function LeaveRequestDialog({
  open,
  students,
  onClose,
  onDone,
}: {
  open: boolean;
  students: Student[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [f, setF] = useState({ studentId: "", from: todayStr(), to: todayStr(), reason: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setF({ studentId: students[0]?.id ?? "", from: todayStr(), to: todayStr(), reason: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function submit() {
    if (!f.studentId) return toast.error("Choose a student.");
    if (!f.reason.trim()) return toast.error("Enter a reason.");
    if (f.to < f.from) return toast.error("The end date can’t be before the start date.");
    setBusy(true);
    try {
      await createLeave({ ...f, status: "pending" });
      toast.success("Leave request submitted.");
      onClose();
      onDone();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="New leave request">
      <div className="space-y-4">
        <Field label="Student">
          <select className={inputClass} value={f.studentId} onChange={(e) => setF({ ...f, studentId: e.target.value })}>
            {students
              .filter((s) => s.status === "active")
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="From">
            <input type="date" className={inputClass} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
          </Field>
          <Field label="To">
            <input type="date" className={inputClass} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
          </Field>
        </div>
        <Field label="Reason">
          <textarea className={inputClass} rows={2} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
        </Field>
      </div>
      <DialogActions onCancel={onClose} onConfirm={submit} confirmLabel="Submit request" loading={busy} />
    </Modal>
  );
}
