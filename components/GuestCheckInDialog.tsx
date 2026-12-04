"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import Modal from "./Modal";
import DialogActions from "./DialogActions";
import { createGuest } from "@/app/lib/request/guestRequest";
import type { Student } from "@/app/lib/request/studentRequest";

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


const ID_PROOFS = ["Aadhaar", "Driving licence", "Voter ID", "Passport"];

export default function GuestCheckInDialog({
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
  const blank = { name: "", phone: "", studentId: "", purpose: "", idProof: "Aadhaar" };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setF({ ...blank, studentId: students.find((s) => s.status === "active")?.id ?? "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function checkIn() {
    if (!f.name.trim() || !f.studentId || !f.purpose.trim()) return toast.error("Guest name, student and purpose are required.");
    if (!/^\d{10}$/.test(f.phone)) return toast.error("Phone number must be 10 digits.");
    setBusy(true);
    try {
      await createGuest({ ...f, inTime: new Date().toISOString() });
      toast.success("Guest checked in.");
      onClose();
      onDone();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Check in guest" maxWidth="xl">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Guest name" required>
          <input className={inputClass} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Phone" required>
          <input className={inputClass} type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        </Field>
        <Field label="Visiting student" required>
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
        <Field label="ID proof">
          <select className={inputClass} value={f.idProof} onChange={(e) => setF({ ...f, idProof: e.target.value })}>
            {ID_PROOFS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field label="Purpose of visit" required className="sm:col-span-2">
          <input className={inputClass} value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} />
        </Field>
      </div>
      <DialogActions onCancel={onClose} onConfirm={checkIn} confirmLabel="Check in guest" loading={busy} />
    </Modal>
  );
}