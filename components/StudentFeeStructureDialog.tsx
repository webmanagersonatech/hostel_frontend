"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import Modal from "@/components/Modal";
import Spinner from "@/components/Spinner";
import {
  getStudentFees,
  saveStudentFee,
  type FeeStructurePlan,
  type StudentFee,
} from "@/app/lib/request/studentRequest";
import { money } from "@/app/lib/helpers";

const YEARS = [
  { value: "1", label: "1st Year" },
  { value: "2", label: "2nd Year" },
  { value: "3", label: "3rd Year" },
  { value: "4", label: "4th Year" },
  { value: "5", label: "5th Year" },
];

const inputClass =
  "w-full border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm rounded-lg bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-[#3a4480] disabled:bg-gray-100 disabled:text-gray-500";

const statusMark = (f?: StudentFee) =>
  !f ? "" : f.approved ? " ✓ approved" : f.rejectReason ? " ✗ sent back" : " ⏳ awaiting approval";

/**
 * Action > Fee Structure on the students page.
 * A fee saved by an admin needs a super admin's approval before the student sees it or pays on it.
 * The fee is saved per year of study (1st year can differ from 2nd year). The year starts as the student's
 * current year. Pick the hostel fee plan and the sharing (2 share, 3 share ...). The plan's amounts fill in,
 * staff can change them for this student, then Save stores the fee structure on the student.
 */
export default function StudentFeeStructureDialog({
  student,
  canEdit,
  onClose,
}: {
  student: { id: string; name: string; hostelName?: string; year?: string } | null;
  canEdit: boolean;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [plans, setPlans] = useState<FeeStructurePlan[]>([]);
  const [saved, setSaved] = useState<StudentFee[]>([]);
  const [year, setYear] = useState("1");
  const [planId, setPlanId] = useState("");
  const [category, setCategory] = useState("");
  const [accommodationFee, setAccommodationFee] = useState("");
  const [messFee, setMessFee] = useState("");
  const [totalFee, setTotalFee] = useState("");
  const [reason, setReason] = useState("");

  const selectedFee = saved.find((x) => x.year === year);
  // An approved fee is final.
  const locked = selectedFee?.approved === true;
  const canChange = canEdit && !locked;
  const plan = plans.find((p) => p.id === planId);
  const option = plan?.categories.find((c) => c.name === category);
  const total = Number(totalFee) || 0;
  // Accommodation / mess change -> total follows; total can then still be set by hand.
  const changeAccommodation = (v: string) => {
    setAccommodationFee(v);
    setTotalFee(String((Number(v) || 0) + (Number(messFee) || 0)));
  };
  const changeMess = (v: string) => {
    setMessFee(v);
    setTotalFee(String((Number(accommodationFee) || 0) + (Number(v) || 0)));
  };
  const adjusted =
    !!option &&
    (Number(accommodationFee) !== option.accommodationFee ||
      Number(messFee) !== option.messFee ||
      total !== option.total);

  // Fill the form for one year: what was saved for it earlier, otherwise empty.
  const fillYear = (y: string, fees: StudentFee[]) => {
    setYear(y);
    const f = fees.find((x) => x.year === y);
    setPlanId(f?.planId ?? "");
    setCategory(f?.category ?? "");
    setAccommodationFee(f ? String(f.accommodationFee) : "");
    setMessFee(f ? String(f.messFee) : "");
    setTotalFee(f ? String(f.total) : "");
    setReason(f?.adjustmentReason ?? "");
  };

  useEffect(() => {
    if (!student) return;
    setPlans([]);
    setSaved([]);
    fillYear("1", []);
    setLoading(true);
    getStudentFees(student.id)
      .then(({ studentYear, fees, plans }) => {
        setPlans(plans);
        setSaved(fees);
        fillYear(YEARS.some((y) => y.value === studentYear) ? studentYear : "1", fees);
      })
      .catch((e: any) => toast.error(e.message || "Could not load the fee structure."))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student]);

  const choosePlan = (id: string) => {
    setPlanId(id);
    setCategory("");
    setAccommodationFee("");
    setMessFee("");
    setTotalFee("");
    setReason("");
  };

  const chooseOption = (name: string) => {
    setCategory(name);
    const c = plan?.categories.find((x) => x.name === name);
    setAccommodationFee(c ? String(c.accommodationFee) : "");
    setMessFee(c ? String(c.messFee) : "");
    setTotalFee(c ? String(c.total) : "");
    setReason("");
  };

  const save = async () => {
    if (!student) return;
    if (!planId) return toast.error("Choose the hostel fee plan.");
    if (!category) return toast.error("Choose the sharing option.");
    if (accommodationFee === "" || Number(accommodationFee) < 0) return toast.error("Enter the accommodation fee.");
    if (messFee === "" || Number(messFee) < 0) return toast.error("Enter the mess fee.");
    if (totalFee === "" || Number(totalFee) < 0) return toast.error("Enter the total fee.");
    if (adjusted && reason.trim().length < 3) return toast.error("Enter the reason for changing the fee from the plan amount.");
    setSaving(true);
    try {
      const { fee, message } = await saveStudentFee(student.id, {
        year,
        planId,
        category,
        accommodationFee: Number(accommodationFee),
        messFee: Number(messFee),
        total: Number(totalFee),
        adjustmentReason: adjusted ? reason.trim() : "",
      });
      setSaved((prev) => [...prev.filter((x) => x.year !== fee.year), fee]);
      toast.success(message);
      onClose();
    } catch (e: any) {
      toast.error(e.message || "Could not save the fee structure.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={!!student} onClose={onClose} title={`Fee Structure — ${student?.name ?? ""}`} maxWidth="xl" closeOnBackdropClick={false}>
      {loading ? (
        <Spinner />
      ) : plans.length === 0 ? (
        <p className="text-sm text-gray-600 dark:text-gray-300">
          No fee plan has been added for {student?.hostelName || "this hostel"} yet. Add one under Fee Plans first.
        </p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col">
            <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Year of study</label>
            <select className={inputClass} value={year} onChange={(e) => fillYear(e.target.value, saved)}>
              {YEARS.map((y) => (
                <option key={y.value} value={y.value}>
                  {y.label}
                  {statusMark(saved.find((f) => f.year === y.value))}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">Each year has its own fee. Saving here only changes the selected year.</p>
            {selectedFee &&
              (selectedFee.approved ? (
                <p className="mt-2 rounded-lg bg-green-50 px-3 py-2 text-xs text-green-800">Approved. This fee is shown to the student and can no longer be edited.</p>
              ) : selectedFee.rejectReason ? (
                <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">Sent back: {selectedFee.rejectReason}. Correct it and save again.</p>
              ) : (
                <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Waiting for a super admin to approve. Until then the student does not see it and no payment can be taken on it. You can still edit it.</p>
              ))}
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Hostel fee plan</label>
            <select className={inputClass} value={planId} onChange={(e) => choosePlan(e.target.value)} disabled={!canChange}>
              <option value="">Select fee plan</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {plan && (
            <div className="flex flex-col">
              <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Sharing option</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {plan.categories.map((c) => (
                  <label
                    key={c.name}
                    className={`flex items-center justify-between gap-3 border rounded-lg px-3 py-2 text-sm cursor-pointer ${
                      category === c.name ? "border-[#3a4480] bg-blue-50 dark:bg-gray-800" : "border-gray-300 dark:border-gray-700"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="feeOption"
                        checked={category === c.name}
                        disabled={!canChange}
                        onChange={() => chooseOption(c.name)}
                      />
                      <span>
                        <span className="font-semibold">{c.sharing || c.name}</span>
                        {c.sharing && <span className="text-gray-500"> · {c.name}</span>}
                      </span>
                    </span>
                    <span className="font-semibold">{money(c.total)}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {option && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex flex-col">
                  <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Accommodation fee (₹)</label>
                  <input type="number" min={0} className={inputClass} value={accommodationFee} disabled={!canChange} onChange={(e) => changeAccommodation(e.target.value)} />
                </div>
                <div className="flex flex-col">
                  <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Mess fee (₹)</label>
                  <input type="number" min={0} className={inputClass} value={messFee} disabled={!canChange} onChange={(e) => changeMess(e.target.value)} />
                </div>
                <div className="flex flex-col">
                  <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Total (₹)</label>
                  <input type="number" min={0} className={inputClass} value={totalFee} disabled={!canChange} onChange={(e) => setTotalFee(e.target.value)} />
                </div>
              </div>
              {adjusted && (
                <div className="flex flex-col">
                  <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">
                    Reason for changing the fee <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    className={inputClass}
                    rows={2}
                    maxLength={500}
                    value={reason}
                    disabled={!canChange}
                    placeholder="e.g. Student stays only 6 months"
                    onChange={(e) => setReason(e.target.value)}
                  />
                  <p className="text-xs text-amber-700 mt-1">
                    Plan amount is {money(option.total)}. Only this student's fee changes.
                  </p>
                </div>
              )}
            </>
          )}

          <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="w-full sm:w-auto px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 transition">
              Close
            </button>
            {canChange && (
              <button type="button" onClick={save} disabled={saving} className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition disabled:opacity-60">
                {saving ? "Saving..." : "Save Fee Structure"}
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
