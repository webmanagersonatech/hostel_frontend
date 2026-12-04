"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import Modal from "./Modal";
import DialogActions from "./DialogActions";
import { decideLeave, type Leave } from "@/app/lib/request/leaveRequest";
import { fmtDate } from "@/app/lib/helpers";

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


export type LeaveDecision = { leave: Leave; status: "approved" | "rejected" } | null;

export default function LeaveDecisionDialog({
  decision,
  studentName,
  onClose,
  onDone,
}: {
  decision: LeaveDecision;
  studentName: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [remark, setRemark] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setRemark("");
  }, [decision]);

  async function submit() {
    if (!decision) return;
    if (decision.status === "rejected" && !remark.trim()) return toast.error("Add a reason for rejecting.");
    setBusy(true);
    try {
      await decideLeave(decision.leave.id, decision.status, remark.trim());
      toast.success(decision.status === "approved" ? "Leave approved." : "Leave rejected.");
      onClose();
      onDone();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  const approving = decision?.status === "approved";

  return (
    <Modal open={!!decision} onClose={onClose} title={approving ? "Approve leave" : "Reject leave"}>
      {decision && (
        <>
          <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">
            <b>{studentName}</b>, {fmtDate(decision.leave.from)} to {fmtDate(decision.leave.to)}: {decision.leave.reason}
          </p>
          <Field label={decision.status === "rejected" ? "Reason for rejecting *" : "Note (optional)"}>
            <textarea className={inputClass} rows={2} value={remark} onChange={(e) => setRemark(e.target.value)} />
          </Field>
        </>
      )}
      <DialogActions
        onCancel={onClose}
        onConfirm={submit}
        confirmLabel={approving ? "Approve leave" : "Reject leave"}
        loading={busy}
        danger={!approving}
      />
    </Modal>
  );
}
