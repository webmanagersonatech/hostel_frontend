"use client";

import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { toast } from "react-toastify";
import Modal from "./Modal";
import { bulkVacateStudents, previewBulkVacate, type BulkVacateSummary } from "@/app/lib/request/studentListRequest";
import type { HostelOption } from "@/app/lib/request/hostelRequest";
import type { College } from "@/app/lib/request/collegeRequest";

const selectCls =
  "w-full h-10 bg-white border border-gray-200 text-sm text-gray-700 rounded-lg px-3 focus:outline-none focus:ring-2 focus:ring-[#3a4480] focus:border-[#3a4480] transition cursor-pointer";
const labelCls = "block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1";
const ord = (y: number) => (y === 1 ? "1st" : y === 2 ? "2nd" : y === 3 ? "3rd" : `${y}th`);

interface Props {
  open: boolean;
  onClose: () => void;
  /** Called after students were vacated, so the list can reload. */
  onDone: () => void;
  isSuper: boolean;
  hostels: HostelOption[];
  colleges: College[];
  academicYears: string[];
  /** Study years this login may use (1..5). */
  yearChoices: number[];
  /** Values to start with (the filters currently chosen on the page). */
  initial: { hostelId: string; instituteId: string; academicYear: string; year: string };
}

/** Admin picks hostel / college / academic year / year of study and vacates all matching students at once. */
export default function BulkVacateDialog({ open, onClose, onDone, isSuper, hostels, colleges, academicYears, yearChoices, initial }: Props) {
  const [hostelId, setHostelId] = useState("all");
  const [instituteId, setInstituteId] = useState("all");
  const [academicYear, setAcademicYear] = useState("all");
  const [year, setYear] = useState("all");
  const [reason, setReason] = useState("");
  const [sum, setSum] = useState<BulkVacateSummary | null>(null);
  const [includeDues, setIncludeDues] = useState(false);
  const [counting, setCounting] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);

  // Start from the page's current filters every time the dialog opens.
  useEffect(() => {
    if (!open) return;
    setHostelId(initial.hostelId);
    setInstituteId(initial.instituteId);
    setAcademicYear(initial.academicYear);
    setYear(initial.year);
    setReason("");
    setConfirmText("");
    setSum(null);
    setIncludeDues(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const chosen = academicYear !== "all" || year !== "all";

  // Live count of who would be vacated.
  useEffect(() => {
    if (!open || !chosen) {
      setSum(null);
      return;
    }
    let stale = false;
    setCounting(true);
    previewBulkVacate({ hostelId: isSuper ? hostelId : undefined, instituteId, academicYear, year })
      .then((r) => !stale && setSum(r))
      .catch((e) => !stale && (setSum(null), toast.error(e.message)))
      .finally(() => !stale && setCounting(false));
    return () => {
      stale = true;
    };
  }, [open, chosen, hostelId, instituteId, academicYear, year, isSuper]);

  const total = sum?.count ?? 0;
  const dueCount = sum?.dueCount ?? 0;
  // How many will really be vacated: students with dues are skipped unless included.
  const count = sum ? (includeDues ? total : total - dueCount) : null;
  const ready = chosen && !!count && confirmText.trim().toUpperCase() === "VACATE" && !busy;

  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      const r = await bulkVacateStudents({ hostelId: isSuper ? hostelId : undefined, instituteId, academicYear, year, reason, includeDues });
      toast.success(`${r.vacated} student${r.vacated === 1 ? "" : "s"} vacated, ${r.bedsFreed} bed${r.bedsFreed === 1 ? "" : "s"} freed.${r.skipped ? ` ${r.skipped} skipped (fees pending).` : ""}`);
      onDone();
      onClose();
    } catch (e: any) {
      toast.error(e.message || "Could not vacate the students.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} title="Bulk vacate students" onClose={busy ? () => {} : onClose} maxWidth="lg">
      <div className="p-6 space-y-4">
        <p className="text-sm text-gray-600">
          Choose who is leaving. Every <b>current</b> student that matches will be vacated: the bed is freed and they become inactive and cannot log in.
          You can re-admit a student later from the Vacated tab.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {isSuper && (
            <div>
              <label className={labelCls}>Hostel</label>
              <select value={hostelId} onChange={(e) => setHostelId(e.target.value)} className={selectCls}>
                <option value="all">All hostels</option>
                {hostels.map((h) => (
                  <option key={h.hostelId} value={h.hostelId}>{h.name}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className={labelCls}>College</label>
            <select value={instituteId} onChange={(e) => setInstituteId(e.target.value)} className={selectCls}>
              <option value="all">All colleges</option>
              {colleges.map((c) => (
                <option key={c.instituteId} value={c.instituteId}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Academic year</label>
            <select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className={selectCls}>
              <option value="all">Any academic year</option>
              {academicYears.map((ay) => (
                <option key={ay} value={ay}>{ay}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Year of study</label>
            <select value={year} onChange={(e) => setYear(e.target.value)} className={selectCls}>
              <option value="all">Any year</option>
              {yearChoices.map((y) => (
                <option key={y} value={String(y)}>{ord(y)} Year</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className={labelCls}>Reason (optional)</label>
          <input
            value={reason}
            maxLength={200}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Course completed"
            className="w-full h-10 px-3 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3a4480]"
          />
        </div>

        <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700 space-y-1">
          {!chosen ? (
            "Choose an academic year or a year of study to see who will be vacated."
          ) : counting ? (
            "Checking students and their fees..."
          ) : !sum ? (
            "Could not check the students."
          ) : total === 0 ? (
            "No current students match these filters."
          ) : (
            <>
              <p><b>{total}</b> current student{total === 1 ? "" : "s"} match. Fee check for each student&apos;s current year of study:</p>
              <p className="text-emerald-700">Fully paid: <b>{sum.paidCount}</b>{sum.noFeeCount ? ` (+ ${sum.noFeeCount} with no fee set)` : ""}</p>
              <p className={dueCount ? "text-rose-700" : "text-gray-600"}>Fees pending: <b>{dueCount}</b>{dueCount ? ` (₹${sum.dueTotal.toLocaleString("en-IN")} balance)` : ""}</p>
            </>
          )}
        </div>

        {chosen && dueCount > 0 && sum && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 space-y-2">
            <p className="font-medium">These students still owe fees and will be skipped:</p>
            <ul className="max-h-32 overflow-auto text-xs space-y-0.5">
              {sum.dues.map((d) => (
                <li key={d.id} className="flex justify-between gap-2">
                  <span>{d.name} <span className="text-rose-600">({d.studentCode}, {d.year} yr)</span></span>
                  <span className="tabular-nums">₹{d.balance.toLocaleString("en-IN")}</span>
                </li>
              ))}
              {dueCount > sum.dues.length && <li>...and {dueCount - sum.dues.length} more</li>}
            </ul>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={includeDues} onChange={(e) => setIncludeDues(e.target.checked)} />
              Vacate them too, even though fees are pending
            </label>
          </div>
        )}

        {chosen && !!count && (
          <div>
            <label className={labelCls}>Type VACATE to confirm</label>
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="VACATE"
              className="w-full h-10 px-3 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-400"
            />
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} disabled={busy} className="px-5 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 transition">
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={!ready}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-gradient-to-r from-red-600 to-red-700 text-white shadow hover:from-red-700 hover:to-red-800 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <LogOut className="w-4 h-4" />
            {busy ? "Vacating..." : `Vacate${count ? ` ${count}` : ""} student${count === 1 ? "" : "s"}`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
