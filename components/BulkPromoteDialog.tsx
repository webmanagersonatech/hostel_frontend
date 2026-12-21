"use client";

import { useEffect, useState } from "react";
import { ArrowUpCircle } from "lucide-react";
import { toast } from "react-toastify";
import Modal from "./Modal";
import { bulkPromoteStudents, previewBulkPromote, type BulkVacateSummary } from "@/app/lib/request/studentListRequest";
import type { HostelOption } from "@/app/lib/request/hostelRequest";
import { listPrograms, type College, type Program } from "@/app/lib/request/collegeRequest";
import { programYears } from "@/app/lib/helpers";

const selectCls =
  "w-full h-10 bg-white border border-gray-200 text-sm text-gray-700 rounded-lg px-3 focus:outline-none focus:ring-2 focus:ring-[#3a4480] focus:border-[#3a4480] transition cursor-pointer";
const labelCls = "block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1";
const ord = (y: number) => (y === 1 ? "1st" : y === 2 ? "2nd" : y === 3 ? "3rd" : `${y}th`);

interface Props {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
  isSuper: boolean;
  hostels: HostelOption[];
  colleges: College[];
  academicYears: string[];
  yearChoices: number[];
  initial: { hostelId: string; instituteId: string; academicYear: string; year: string };
}

/** Admin picks hostel / college / academic year / year of study and moves all matching students up a year. */
export default function BulkPromoteDialog({ open, onClose, onDone, isSuper, hostels, colleges, academicYears, yearChoices, initial }: Props) {
  const [hostelId, setHostelId] = useState("all");
  const [instituteId, setInstituteId] = useState("all");
  const [programId, setProgramId] = useState("all");
  const [programs, setPrograms] = useState<Program[]>([]);
  const [academicYear, setAcademicYear] = useState("all");
  const [year, setYear] = useState("all");
  const [toYear, setToYear] = useState("");
  const [sum, setSum] = useState<BulkVacateSummary | null>(null);
  const [counting, setCounting] = useState(false);
  const [includeDues, setIncludeDues] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setHostelId(initial.hostelId);
    setInstituteId(initial.instituteId);
    setAcademicYear(initial.academicYear);
    setProgramId("all");
    setYear(initial.year);
    setToYear(initial.year !== "all" ? String(Math.min(5, Number(initial.year) + 1)) : "");
    setIncludeDues(false);
    setConfirmText("");
    setSum(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Programs of the chosen college (the list of years follows the program: MBA 2, medical 4 ...).
  useEffect(() => {
    setProgramId("all");
    if (!open || instituteId === "all") return setPrograms([]);
    let stale = false;
    listPrograms(instituteId).then((r) => !stale && setPrograms(r)).catch(() => !stale && setPrograms([]));
    return () => {
      stale = true;
    };
  }, [open, instituteId]);

  // Longest program in the selection: the "to" year can never go past it.
  const durations = (programId !== "all" ? programs.filter((p) => p.programId === programId) : programs).map((p) => p.durationYears || 5);
  const maxYear = durations.length ? Math.max(...durations) : 5;
  const yearList = programYears(maxYear);
  const fromChoices = yearChoices.filter((y) => y <= maxYear);
  const toChoices = yearList.filter((y) => y !== year);

  // A selected year that the new program does not have is dropped.
  useEffect(() => {
    if (year !== "all" && Number(year) > maxYear) {
      setYear("all");
      setToYear("");
    } else if (toYear && Number(toYear) > maxYear) setToYear("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxYear]);

  const pickYear = (v: string) => {
    setYear(v);
    setToYear(v !== "all" ? String(Math.min(5, Number(v) + 1)) : "");
  };

  const chosen = year !== "all" && !!toYear && toYear !== year;

  useEffect(() => {
    if (!open || !chosen) {
      setSum(null);
      return;
    }
    let stale = false;
    setCounting(true);
    previewBulkPromote({ hostelId: isSuper ? hostelId : undefined, instituteId, programId, academicYear, year, toYear })
      .then((r) => !stale && setSum(r))
      .catch((e) => !stale && (setSum(null), toast.error(e.message)))
      .finally(() => !stale && setCounting(false));
    return () => {
      stale = true;
    };
  }, [open, chosen, hostelId, instituteId, programId, academicYear, year, toYear, isSuper]);

  const total = sum?.count ?? 0;
  const dueCount = sum?.dueCount ?? 0;
  const count = sum ? (includeDues ? total : total - dueCount) : null;
  const ready = chosen && !!count && confirmText.trim().toUpperCase() === "PROMOTE" && !busy;

  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      const r = await bulkPromoteStudents({
        hostelId: isSuper ? hostelId : undefined,
        instituteId,
        programId,
        academicYear,
        year,
        toYear,
        includeDues,
      });
      toast.success(`${r.promoted} student${r.promoted === 1 ? "" : "s"} moved to ${ord(Number(toYear))} year.${r.skipped ? ` ${r.skipped} stayed (fees pending).` : ""}`);
      onDone();
      onClose();
    } catch (e: any) {
      toast.error(e.message || "Could not move the students.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} title="Move students to next year" onClose={busy ? () => {} : onClose} maxWidth="lg">
      <div className="p-6 space-y-4">
        <p className="text-sm text-gray-600">
          Move all <b>current</b> students of one year of study up together. Each student&apos;s fee for the year they are leaving must be fully paid,
          otherwise they stay where they are. Beds are not changed.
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
            <label className={labelCls}>Program</label>
            <select value={programId} onChange={(e) => setProgramId(e.target.value)} disabled={instituteId === "all"} className={selectCls}>
              <option value="all">{instituteId === "all" ? "Choose a college first" : "All programs"}</option>
              {programs.map((p) => (
                <option key={p.programId} value={p.programId}>{p.name}{p.durationYears ? ` (${p.durationYears} yr)` : ""}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Academic year (students of)</label>
            <select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className={selectCls}>
              <option value="all">Any academic year</option>
              {academicYears.map((ay) => (
                <option key={ay} value={ay}>{ay}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Move from year</label>
            <select value={year} onChange={(e) => pickYear(e.target.value)} className={selectCls}>
              <option value="all">Choose year...</option>
              {fromChoices.map((y) => (
                <option key={y} value={String(y)}>{ord(y)} Year</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Move to year</label>
            <select value={toYear} onChange={(e) => setToYear(e.target.value)} className={selectCls}>
              <option value="">Choose year...</option>
              {toChoices.map((y) => (
                <option key={y} value={y}>{ord(Number(y))} Year</option>
              ))}
            </select>
          </div>
        </div>

        <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700 space-y-1">
          {!chosen ? (
            "Choose the year to move from and the year to move to."
          ) : counting ? (
            "Checking students and their fees..."
          ) : !sum ? (
            "Could not check the students."
          ) : total === 0 ? (
            sum.beyondCount ? `No ${ord(Number(year))} year students can move to ${ord(Number(toYear))} year (their program ends earlier).` : `No current ${ord(Number(year))} year students match these filters.`
          ) : (
            <>
              <p><b>{total}</b> current {ord(Number(year))} year student{total === 1 ? "" : "s"} match. Fee check for the year they are leaving:</p>
              <p className="text-emerald-700">Fully paid: <b>{sum.paidCount}</b>{sum.noFeeCount ? ` (+ ${sum.noFeeCount} with no fee set)` : ""}</p>
              <p className={dueCount ? "text-rose-700" : "text-gray-600"}>Fees pending: <b>{dueCount}</b>{dueCount ? ` (₹${sum.dueTotal.toLocaleString("en-IN")} balance)` : ""}</p>
            </>
          )}
        </div>

        {chosen && !!sum?.beyondCount && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 space-y-1">
            <p className="font-medium">
              {sum.beyondCount} student{sum.beyondCount === 1 ? "" : "s"} will stay: their program ends before {ord(Number(toYear))} year.
            </p>
            <ul className="max-h-24 overflow-auto text-xs space-y-0.5">
              {(sum.beyond || []).map((b) => (
                <li key={b.id}>{b.name} <span className="text-amber-600">({b.program || "program"}, {b.duration} years)</span></li>
              ))}
              {sum.beyondCount > (sum.beyond?.length ?? 0) && <li>...and {sum.beyondCount - (sum.beyond?.length ?? 0)} more</li>}
            </ul>
          </div>
        )}

        {chosen && dueCount > 0 && sum && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 space-y-2">
            <p className="font-medium">These students still owe fees and will stay in their current year:</p>
            <ul className="max-h-32 overflow-auto text-xs space-y-0.5">
              {sum.dues.map((d) => (
                <li key={d.id} className="flex justify-between gap-2">
                  <span>{d.name} <span className="text-rose-600">({d.studentCode})</span></span>
                  <span className="tabular-nums">₹{d.balance.toLocaleString("en-IN")}</span>
                </li>
              ))}
              {dueCount > sum.dues.length && <li>...and {dueCount - sum.dues.length} more</li>}
            </ul>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={includeDues} onChange={(e) => setIncludeDues(e.target.checked)} />
              Move them too, even though fees are pending
            </label>
          </div>
        )}

        {chosen && !!count && (
          <div>
            <label className={labelCls}>Type PROMOTE to confirm</label>
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="PROMOTE"
              className="w-full h-10 px-3 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400"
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
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow hover:from-blue-700 hover:to-blue-800 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <ArrowUpCircle className="w-4 h-4" />
            {busy ? "Moving..." : `Move${count ? ` ${count}` : ""} student${count === 1 ? "" : "s"}${toYear ? ` to ${ord(Number(toYear))} year` : ""}`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
