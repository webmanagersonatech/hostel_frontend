"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import Modal from "./Modal";
import DialogActions from "./DialogActions";
import { Field, inputClass } from "./Forms/Field";
import { recordPayment, type LedgerRow, type Payment, type PaymentMode } from "@/app/lib/request/feeRequest";
import { money, todayStr } from "@/app/lib/helpers";

const yearLabel = (y: string) => ({ "1": "1st year", "2": "2nd year", "3": "3rd year", "4": "4th year", "5": "5th year" }[y] || `Year ${y}`);

/** Staff enter a payment received at the office - full or part of the year's balance. */
export default function CollectPaymentDialog({
  row,
  onClose,
  onPaid,
}: {
  row: LedgerRow | null;
  onClose: () => void;
  /** Called with the new payment so the page can show its receipt. */
  onPaid: (p: Payment) => void;
}) {
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<Exclude<PaymentMode, "online">>("cash");
  const [ref, setRef] = useState("");
  const [paidOn, setPaidOn] = useState(todayStr());
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (row) {
      setAmount(String(row.balance));
      setMode("cash");
      setRef("");
      setPaidOn(todayStr());
      setRemarks("");
    }
  }, [row]);

  const entered = Number(amount);
  const left = row ? Math.max(0, Math.round((row.balance - (entered || 0)) * 100) / 100) : 0;

  async function go() {
    if (!row) return;
    if (!entered || entered < 1) return toast.error("Enter the amount received.");
    if (entered > row.balance) return toast.error(`Amount cannot be more than the balance (${money(row.balance)}).`);
    if (mode !== "cash" && !ref.trim()) return toast.error("Enter the transaction reference.");
    setBusy(true);
    try {
      const p = await recordPayment({ studentId: row.studentId, feeId: row.feeId, amount: entered, mode, reference: ref.trim(), paidOn, remarks: remarks.trim() });
      toast.success(p.balance > 0 ? `Payment recorded. ${money(p.balance)} still to pay.` : "Payment recorded. Fee fully paid.");
      onClose();
      onPaid(p);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={!!row} onClose={onClose} title="Record payment">
      {row && (
        <div className="space-y-4">
          <div className="rounded-lg bg-gray-50 dark:bg-gray-800 p-3 text-sm">
            <p className="font-semibold">
              {row.studentName} <span className="font-normal text-gray-500">· {row.studentCode}</span>
            </p>
            <p className="text-gray-600 dark:text-gray-300">{yearLabel(row.year)} fee{row.academicYear ? ` · ${row.academicYear}` : ""}</p>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
              <div><p className="text-xs text-gray-500">Total</p><p className="font-semibold">{money(row.total)}</p></div>
              <div><p className="text-xs text-gray-500">Paid</p><p className="font-semibold text-emerald-700">{money(row.paid)}</p></div>
              <div><p className="text-xs text-gray-500">Balance</p><p className="font-semibold text-rose-600">{money(row.balance)}</p></div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount received (₹)" required>
              <input type="number" min={1} max={row.balance} step="0.01" className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            <Field label="Payment date">
              <input type="date" max={todayStr()} className={inputClass} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
            </Field>
            <Field label="Payment mode" required>
              <select className={inputClass} value={mode} onChange={(e) => setMode(e.target.value as any)}>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="cheque">Cheque / DD</option>
                <option value="bank">Bank transfer</option>
              </select>
            </Field>
            {mode !== "cash" && (
              <Field label="Transaction reference" required>
                <input className={inputClass} value={ref} onChange={(e) => setRef(e.target.value)} placeholder="UTR / cheque no / TXN id" />
              </Field>
            )}
            <Field label="Remarks" wide>
              <input className={inputClass} maxLength={300} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Optional" />
            </Field>
          </div>
          {entered > 0 && entered <= row.balance && (
            <p className="text-sm text-gray-600 dark:text-gray-300">
              After this payment: balance <b className={left > 0 ? "text-rose-600" : "text-emerald-700"}>{money(left)}</b>
              {left === 0 && " (fully paid)"}
            </p>
          )}
        </div>
      )}
      <DialogActions onCancel={onClose} onConfirm={go} confirmLabel="Record payment" loading={busy} />
    </Modal>
  );
}
