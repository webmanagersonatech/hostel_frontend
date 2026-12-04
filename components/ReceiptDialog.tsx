"use client";

import { Printer } from "lucide-react";
import Modal from "./Modal";
import StatusBadge from "./StatusBadge";
import type { Payment } from "@/app/lib/request/feeRequest";
import { fmtDate, money } from "@/app/lib/helpers";

export default function ReceiptDialog({
  payment,
  studentName,
  onClose,
}: {
  payment: Payment | null;
  studentName: string;
  onClose: () => void;
}) {
  return (
    <Modal open={!!payment} onClose={onClose} title="Payment receipt">
      {payment && (
        <dl className="grid grid-cols-2 gap-y-2 text-sm">
          <dt className="text-gray-500">Receipt no</dt>
          <dd className="font-medium">{payment.receiptNo}</dd>
          <dt className="text-gray-500">Student</dt>
          <dd>{studentName || payment.studentName}</dd>
          <dt className="text-gray-500">Year</dt>
          <dd>{`Year ${payment.year}`}</dd>
          <dt className="text-gray-500">Amount</dt>
          <dd className="font-medium">{money(payment.amount)}</dd>
          <dt className="text-gray-500">Mode</dt>
          <dd className="capitalize">{payment.mode}</dd>
          <dt className="text-gray-500">Reference</dt>
          <dd>{payment.reference || "–"}</dd>
          <dt className="text-gray-500">Date</dt>
          <dd>{fmtDate(payment.date)}</dd>
          <dt className="text-gray-500">Status</dt>
          <dd>
            <StatusBadge>{payment.status}</StatusBadge>
          </dd>
        </dl>
      )}
      <div className="no-print mt-6 flex flex-col-reverse sm:flex-row justify-end gap-2 border-t border-gray-200 dark:border-gray-800 pt-4">
        <button
          onClick={onClose}
          className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 transition"
        >
          Close
        </button>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition"
        >
          <Printer className="h-4 w-4" /> Print receipt
        </button>
      </div>
    </Modal>
  );
}
