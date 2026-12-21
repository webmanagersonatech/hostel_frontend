"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import Modal from "./Modal";
import DialogActions from "./DialogActions";
import { allocateBed, transferBed, vacateBed, vacateCheck, type Allocation, type VacateFee } from "@/app/lib/request/allocationRequest";
import type { Room } from "@/app/lib/request/roomRequest";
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


export type AllocationMode =
  | { kind: "allocate" }
  | { kind: "transfer"; alloc: Allocation }
  | { kind: "vacate"; alloc: Allocation }
  | null;

/* ---- helpers shared with the allocation page ---- */
export const takenBeds = (active: Allocation[], roomId: string) =>
  active.filter((a) => a.roomId === roomId).map((a) => a.bedNo);

export const freeBeds = (active: Allocation[], r: Room) =>
  Array.from({ length: r.capacity }, (_, i) => i + 1).filter((b) => !takenBeds(active, r.id).includes(b));

export const bookableRooms = (rooms: Room[], active: Allocation[]) =>
  rooms.filter((r) => r.status === "available" && r.blockStatus !== "inactive" && freeBeds(active, r).length > 0);

/** A boys' block takes boys only, a girls' block girls only. Unknown gender fits anywhere. */
const fits = (r: Room, g?: string) =>
  !g ||
  !r.blockGender ||
  r.blockGender === "Any" ||
  (r.blockGender === "Boys" && g === "Male") ||
  (r.blockGender === "Girls" && g === "Female");

export default function AllocationDialog({
  mode,
  students,
  rooms,
  allocations,
  onClose,
  onDone,
}: {
  mode: AllocationMode;
  students: Student[];
  rooms: Room[];
  allocations: Allocation[];
  onClose: () => void;
  onDone: () => void;
}) {
  const active = allocations.filter((a) => a.status === "active");
  const unallocated = students.filter((s) => s.status === "active" && !active.some((a) => a.studentId === s.id));
  const multiHostel = new Set(students.map((s) => s.hostelId).filter(Boolean)).size > 1;

  const [studentId, setStudentId] = useState("");
  const [blockId, setBlockId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [bedNo, setBedNo] = useState(1);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (mode) {
      setStudentId(unallocated[0]?.id ?? "");
      setBlockId("");
      setRoomId("");
      setBedNo(1);
      setReason("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const sName = (id: string) => students.find((s) => s.id === id)?.name ?? "Unknown";
  const room = (id: string) => rooms.find((r) => r.id === id);
  const roomLabel = (id: string) => {
    const r = room(id);
    return r ? `${r.block} – ${r.number}` : "Unknown";
  };

  /* ---- who is being placed, and in which hostel ---- */
  const student =
    mode?.kind === "allocate"
      ? students.find((s) => s.id === studentId)
      : mode?.kind === "transfer"
      ? students.find((s) => s.id === mode.alloc.studentId)
      : undefined;
  const hostelId = student?.hostelId;
  const gender = student?.gender;

  /* ---- only this hostel's rooms that still have a free bed and fit the gender ---- */
  const candidates = bookableRooms(
    rooms.filter((r) => !hostelId || r.hostelId === hostelId),
    active
  ).filter((r) => fits(r, gender) && (mode?.kind !== "transfer" || r.id !== mode.alloc.roomId));

  const blocks = Array.from(
    candidates
      .reduce((m, r) => {
        const b = m.get(r.blockId) ?? { id: r.blockId, name: r.block, gender: r.blockGender, free: 0 };
        b.free += freeBeds(active, r).length;
        return m.set(r.blockId, b);
      }, new Map<string, { id: string; name: string; gender?: string; free: number }>())
      .values()
  ).sort((a, b) => a.name.localeCompare(b.name));

  const blockRooms = candidates.filter((r) => r.blockId === blockId);
  const picked = room(roomId);

  const blockHint =
    gender === "Female"
      ? "Showing girls' and mixed blocks."
      : gender === "Male"
      ? "Showing boys' and mixed blocks."
      : "Gender isn't set for this student, so every block is shown. Set it on the Students page.";

  // Vacate: fee status of the student's current year, checked when the dialog opens.
  const [fee, setFee] = useState<VacateFee | null>(null);
  const [feeLoading, setFeeLoading] = useState(false);
  const [forceVacate, setForceVacate] = useState(false);
  const vacateId = mode?.kind === "vacate" ? mode.alloc.id : "";
  useEffect(() => {
    setFee(null);
    setForceVacate(false);
    if (!vacateId) return;
    let stale = false;
    setFeeLoading(true);
    vacateCheck(vacateId)
      .then((f) => !stale && setFee(f))
      .catch((e) => !stale && toast.error(e.message))
      .finally(() => !stale && setFeeLoading(false));
    return () => {
      stale = true;
    };
  }, [vacateId]);
  const feesPending = !!fee && fee.balance > 0;

  async function submit() {
    if (!mode) return;
    if (mode.kind !== "vacate" && !blockId) return toast.error("Choose a block.");
    if (mode.kind !== "vacate" && !roomId) return toast.error("Choose a room.");
    if (mode.kind === "allocate" && !studentId) return toast.error("Choose a student.");
    setBusy(true);
    try {
      if (mode.kind === "allocate") await allocateBed(studentId, roomId, bedNo);
      if (mode.kind === "transfer") await transferBed(mode.alloc.id, roomId, bedNo);
      if (mode.kind === "vacate") await vacateBed(mode.alloc.id, reason, forceVacate);
      toast.success(
        mode.kind === "allocate" ? "Bed allocated." : mode.kind === "transfer" ? "Student transferred." : "Bed vacated. The student is now inactive."
      );
      onClose();
      onDone();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  const title =
    mode?.kind === "allocate" ? "Allocate bed" : mode?.kind === "transfer" ? "Transfer student" : "Vacate bed";

  return (
    <Modal open={!!mode} onClose={onClose} title={title} maxWidth="lg">
      {mode?.kind === "vacate" ? (
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Vacate Bed {mode.alloc.bedNo} in {roomLabel(mode.alloc.roomId)} for <b>{sName(mode.alloc.studentId)}</b>? The bed
            becomes available straight away.
          </p>
          <p className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800">
            The student will be made <b>inactive</b> and will no longer be able to log in to the hostel portal. You can find them under
            Students → Vacated.
          </p>
          {feeLoading && <p className="text-sm text-gray-500">Checking fees...</p>}
          {fee && !feesPending && (
            <p className="rounded-md bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-800">
              {fee.hasFee
                ? <>Fees for year {fee.year} are <b>fully paid</b> (₹{fee.paid.toLocaleString("en-IN")} of ₹{fee.total.toLocaleString("en-IN")}).</>
                : <>No fee is set for this student&apos;s current year, so nothing is pending.</>}
            </p>
          )}
          {fee && feesPending && (
            <div className="rounded-md bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-800 space-y-2">
              <p>
                <b>Fees pending</b> for year {fee.year}: paid ₹{fee.paid.toLocaleString("en-IN")} of ₹{fee.total.toLocaleString("en-IN")},
                balance <b>₹{fee.balance.toLocaleString("en-IN")}</b>. Collect it from the Payments page first.
              </p>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={forceVacate} onChange={(e) => setForceVacate(e.target.checked)} />
                Vacate anyway, with the balance unpaid
              </label>
            </div>
          )}
          <Field label="Reason (optional)">
            <textarea
              className={inputClass}
              rows={3}
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Course completed, left the hostel, discontinued..."
            />
          </Field>
        </div>
      ) : (
        <div className="space-y-4">
          {mode?.kind === "allocate" ? (
            <Field label="Student" required>
              <select
                className={inputClass}
                value={studentId}
                onChange={(e) => {
                  setStudentId(e.target.value);
                  setBlockId("");
                  setRoomId("");
                }}
              >
                {unallocated.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.regNo || s.studentCode}){s.gender ? ` · ${s.gender}` : ""}
                    {multiHostel && s.hostelName ? ` · ${s.hostelName}` : ""}
                  </option>
                ))}
              </select>
            </Field>
          ) : mode?.kind === "transfer" ? (
            <p className="text-sm text-gray-600 dark:text-gray-300">
              <b>{sName(mode.alloc.studentId)}</b> is now in {roomLabel(mode.alloc.roomId)}, Bed {mode.alloc.bedNo}.
            </p>
          ) : null}

          {student?.hostelName && (
            <Field label="Hostel">
              <input className={`${inputClass} bg-gray-100`} value={student.hostelName} readOnly />
            </Field>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Block" required hint={blockHint} className="sm:col-span-2">
              <select
                className={inputClass}
                value={blockId}
                onChange={(e) => {
                  setBlockId(e.target.value);
                  setRoomId("");
                  setBedNo(1);
                }}
                disabled={!student}
              >
                <option value="">Choose a block</option>
                {blocks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                    {b.gender && b.gender !== "Any" ? ` · ${b.gender}` : ""} · {b.free} bed{b.free === 1 ? "" : "s"} free
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Room" required className="sm:col-span-2">
              <select
                className={inputClass}
                value={roomId}
                disabled={!blockId}
                onChange={(e) => {
                  setRoomId(e.target.value);
                  const r = room(e.target.value);
                  if (r) setBedNo(freeBeds(active, r)[0] ?? 1);
                }}
              >
                <option value="">{blockId ? "Choose a room" : "Choose a block first"}</option>
                {blockRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Room {r.number} · {floorText(r.floor)} · {r.type} · {freeBeds(active, r).length} of {r.capacity} free
                  </option>
                ))}
              </select>
            </Field>

            {picked && (
              <Field label="Bed" required className="sm:col-span-2">
                <select className={inputClass} value={bedNo} onChange={(e) => setBedNo(Number(e.target.value))}>
                  {freeBeds(active, picked).map((b) => (
                    <option key={b} value={b}>
                      Bed {b}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>

          {student && blocks.length === 0 && (
            <p className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800">
              No block in {student.hostelName || "this hostel"} has a free bed
              {gender ? ` for a ${gender.toLowerCase()} student` : ""}. Add blocks or rooms for this hostel first.
            </p>
          )}
        </div>
      )}
      <DialogActions onCancel={onClose} onConfirm={submit} confirmLabel={title} loading={busy} danger={mode?.kind === "vacate"} disabled={mode?.kind === "vacate" && (feeLoading || (feesPending && !forceVacate))} />
    </Modal>
  );
}

const floorText = (n: number) => (n === 0 ? "Ground floor" : `Floor ${n}`);
