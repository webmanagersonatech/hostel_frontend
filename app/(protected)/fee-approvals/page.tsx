"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Check, X } from "lucide-react";
import { toast } from "react-toastify";
import {
  approveAllStudentFees,
  approveStudentFee,
  listPendingFees,
  rejectStudentFee,
  type PendingFee,
} from "@/app/lib/request/studentRequest";
import Modal from "@/components/Modal";
import ErrorBox from "@/components/ErrorBox";
import Spinner from "@/components/Spinner";
import PageTitle from "@/components/PageTitle";
import type { FeeValues } from "@/app/lib/request/studentRequest";
import { fmtDate, money, studyYearLabel } from "@/app/lib/helpers";

const Amounts = ({ v }: { v: FeeValues }) => (
  <div>
    <p className="font-medium">{[v.planName, v.category].filter(Boolean).join(" · ") || "-"}</p>
    <p className="text-xs">
      Accommodation {money(v.accommodationFee)} + Mess {money(v.messFee)} = <b>{money(v.total)}</b>
    </p>
    {v.adjustmentReason && <p className="text-xs text-amber-700">Changed from plan ({money(v.planTotal)}): {v.adjustmentReason}</p>}
  </div>
);

/** Super admin: approve (or send back) the student fees that were saved. Only approved fees are shown to students, and an approved fee is locked. */
export default function FeeApprovalsPage() {
  const [rows, setRows] = useState<PendingFee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [rejecting, setRejecting] = useState<PendingFee | null>(null);
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRows(await listPendingFees());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const approve = async (r: PendingFee) => {
    setBusy(r.id);
    try {
      toast.success(await approveStudentFee(r.studentId, r.year));
      await load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy("");
    }
  };

  const approveAll = async () => {
    if (!window.confirm(`Approve all ${rows.length} fee(s) shown here? Approved fees cannot be edited afterwards.`)) return;
    setBusy("all");
    try {
      toast.success(await approveAllStudentFees());
      await load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy("");
    }
  };

  const reject = async () => {
    if (!rejecting) return;
    if (reason.trim().length < 3) return toast.error("Enter the reason for rejecting.");
    setBusy(rejecting.id);
    try {
      toast.success(await rejectStudentFee(rejecting.studentId, rejecting.year, reason.trim()));
      setRejecting(null);
      setReason("");
      await load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle icon={BadgeCheck} title="Fee Approvals" subtitle="A saved fee is shown to the student only after you approve it. An approved fee cannot be edited." />
        {rows.length > 1 && (
          <button type="button" onClick={approveAll} disabled={!!busy} className="rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800 disabled:opacity-60">
            Approve all ({rows.length})
          </button>
        )}
      </div>

      {error && <ErrorBox message={error} onRetry={load} />}
      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">Nothing is waiting for approval.</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-100 bg-gray-50 text-left text-xs text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">Student</th>
                <th className="px-4 py-3 font-medium">Year</th>
                <th className="px-4 py-3 font-medium">Fee</th>
                <th className="px-4 py-3 font-medium">Created by</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium">
                      {r.studentName}
                      {r.college && <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700">{r.college}</span>}
                    </p>
                    <p className="text-xs text-gray-500">{r.studentCode}</p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{studyYearLabel(r.year)}</td>
                  <td className="px-4 py-3 min-w-[260px]">
                    <Amounts v={r.fee} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-500">
                    {r.createdBy || "-"}
                    <br />
                    {r.createdAt ? fmtDate(r.createdAt) : ""}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      disabled={busy === r.id}
                      onClick={() => approve(r)}
                      className="inline-flex items-center gap-1 rounded-lg bg-green-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-800 disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      disabled={busy === r.id}
                      onClick={() => { setRejecting(r); setReason(""); }}
                      className="ml-2 inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!rejecting} title="Send back" onClose={() => setRejecting(null)} maxWidth="md" closeOnBackdropClick={false}>
        <p className="mb-3 text-sm text-gray-600">
          {rejecting?.studentName} · {rejecting ? studyYearLabel(rejecting.year) : ""}. It goes back to the admin with this reason.
        </p>
        <textarea
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3a4480]"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={() => setRejecting(null)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50">Cancel</button>
          <button type="button" onClick={reject} disabled={!!busy} className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700 disabled:opacity-60">Send back</button>
        </div>
      </Modal>
    </div>
  );
}
