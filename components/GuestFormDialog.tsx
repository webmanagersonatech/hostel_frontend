"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import Modal from "./Modal";
import DialogActions from "./DialogActions";
import { createGuest, updateGuest, type Guest } from "@/app/lib/request/guestRequest";
import { createStaff, updateStaff, type Staff } from "@/app/lib/request/staffRequest";
import type { Student } from "@/app/lib/request/studentRequest";
import type { HostelOption } from "@/app/lib/request/hostelRequest";
import { todayStr } from "@/app/lib/helpers";

export type PersonKind = "guest" | "staff";

const inputClass =
  "border border-[#3a4480] p-2 rounded bg-white w-full focus:outline-none focus:ring-2 focus:ring-[#3a4480]";
const ID_PROOFS = ["Aadhaar", "Driving licence", "Voter ID", "Passport", "Other"];

function Field({ label, required, className = "", children }: { label: string; required?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <div className={`flex flex-col ${className}`}>
      <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}

const blank = {
  hostelId: "",
  name: "",
  phone: "",
  gender: "" as "" | "Male" | "Female",
  // guest only
  email: "",
  idProof: "Aadhaar",
  idNumber: "",
  address: "",
  purpose: "",
  studentId: "",
  remarks: "",
  // staff only
  role: "",
  shift: "Morning",
  joinDate: todayStr(),
  status: "active",
};

/**
 * Register or edit a guest OR a staff member. When registering, the first question is the type;
 * the rest of the form changes to match. When editing, the type is fixed.
 */
export default function GuestFormDialog({
  open,
  guest,
  staffMember,
  initialKind = "guest",
  students,
  hostels,
  isSuper,
  onClose,
  onDone,
}: {
  open: boolean;
  guest: Guest | null;
  staffMember: Staff | null;
  initialKind?: PersonKind;
  students: Student[];
  hostels: HostelOption[];
  isSuper: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const [kind, setKind] = useState<PersonKind>("guest");
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const editing = !!(guest || staffMember);

  useEffect(() => {
    if (!open) return;
    if (guest) {
      setKind("guest");
      setF({
        ...blank,
        hostelId: guest.hostelId || "",
        name: guest.name,
        phone: guest.phone,
        gender: guest.gender,
        email: guest.email,
        idProof: guest.idProof || "Aadhaar",
        idNumber: guest.idNumber,
        address: guest.address,
        purpose: guest.purpose,
        studentId: guest.studentId,
        remarks: guest.remarks,
      });
    } else if (staffMember) {
      setKind("staff");
      setF({
        ...blank,
        hostelId: staffMember.hostelId || "",
        name: staffMember.name,
        phone: staffMember.phone,
        gender: staffMember.gender,
        role: staffMember.role,
        shift: staffMember.shift,
        joinDate: (staffMember.joinDate || "").slice(0, 10) || todayStr(),
        status: staffMember.status,
      });
    } else {
      setKind(initialKind);
      setF({ ...blank, hostelId: isSuper ? hostels[0]?.hostelId ?? "" : "" });
    }
  }, [open, guest, staffMember, initialKind, isSuper, hostels]);

  const hostelId = guest?.hostelId || staffMember?.hostelId || f.hostelId;
  const visitable = students.filter((s) => s.status === "active" && (!isSuper || !hostelId || s.hostelId === hostelId));

  async function submit() {
    if (!f.name.trim()) return toast.error(kind === "staff" ? "Full name is required." : "Guest name is required.");
    if (!/^\d{10}$/.test(f.phone)) return toast.error("Phone number must be 10 digits.");
    if (!f.gender) return toast.error("Choose the gender (needed to pick a boys' or girls' block).");
    if (kind === "staff" && !f.role.trim()) return toast.error("Role is required.");
    if (!editing && isSuper && !f.hostelId) return toast.error("Choose the hostel.");
    setBusy(true);
    try {
      if (kind === "guest") {
        const { hostelId: h, studentId, role, shift, joinDate, status, ...rest } = f;
        const body: Record<string, any> = { ...rest, visitingStudentId: studentId || null };
        if (guest) await updateGuest(guest.id, body);
        else {
          if (isSuper) body.hostelId = h;
          await createGuest(body);
        }
        toast.success(guest ? "Guest updated." : "Guest registered.");
      } else {
        const body: Record<string, any> = { name: f.name, phone: f.phone, gender: f.gender, role: f.role, shift: f.shift, joinDate: f.joinDate, status: f.status };
        if (staffMember) await updateStaff(staffMember.id, body);
        else {
          if (isSuper) body.hostelId = f.hostelId;
          await createStaff(body);
        }
        toast.success(staffMember ? "Staff member updated." : "Staff member registered.");
      }
      onClose();
      onDone();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value });

  const title = editing ? (kind === "staff" ? "Edit staff member" : "Edit guest") : "Register guest / staff";

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="2xl">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" required className="sm:col-span-2">
          <div className="inline-flex w-fit rounded-lg border border-gray-300 p-0.5" role="radiogroup" aria-label="Type">
            {(["guest", "staff"] as PersonKind[]).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                disabled={editing}
                onClick={() => setKind(k)}
                className={`rounded-md px-5 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed ${
                  kind === k ? (k === "staff" ? "bg-violet-600 text-white" : "bg-amber-500 text-white") : "text-gray-600 hover:bg-gray-100 disabled:hover:bg-transparent"
                }`}
              >
                {k === "guest" ? "Guest" : "Staff"}
              </button>
            ))}
          </div>
        </Field>

        {isSuper && !editing && (
          <Field label="Hostel" required className="sm:col-span-2">
            <select className={inputClass} value={f.hostelId} onChange={(e) => setF({ ...f, hostelId: e.target.value, studentId: "" })}>
              {hostels.map((h) => (
                <option key={h.hostelId} value={h.hostelId}>{h.name}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label={kind === "staff" ? "Full name" : "Guest name"} required>
          <input className={inputClass} value={f.name} onChange={set("name")} />
        </Field>
        <Field label="Phone" required>
          <input className={inputClass} type="tel" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, "") })} />
        </Field>
        <Field label="Gender" required>
          <select className={inputClass} value={f.gender} onChange={set("gender")}>
            <option value="">Choose</option>
            <option>Male</option>
            <option>Female</option>
          </select>
        </Field>

        {kind === "guest" ? (
          <>
            <Field label="Email">
              <input className={inputClass} type="email" value={f.email} onChange={set("email")} />
            </Field>
            <Field label="ID proof">
              <select className={inputClass} value={f.idProof} onChange={set("idProof")}>
                {ID_PROOFS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="ID number">
              <input className={inputClass} value={f.idNumber} onChange={set("idNumber")} />
            </Field>
            <Field label="Visiting student (optional)">
              <select className={inputClass} value={f.studentId} onChange={set("studentId")}>
                <option value="">Not visiting a student</option>
                {visitable.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}{s.regNo ? ` · ${s.regNo}` : ""}</option>
                ))}
              </select>
            </Field>
            <Field label="Purpose of visit">
              <input className={inputClass} value={f.purpose} onChange={set("purpose")} />
            </Field>
            <Field label="Address" className="sm:col-span-2">
              <textarea className={inputClass} rows={2} value={f.address} onChange={set("address")} />
            </Field>
            <Field label="Remarks" className="sm:col-span-2">
              <input className={inputClass} value={f.remarks} onChange={set("remarks")} />
            </Field>
          </>
        ) : (
          <>
            <Field label="Role" required>
              <input className={inputClass} placeholder="Warden, cook, security…" value={f.role} onChange={set("role")} />
            </Field>
            <Field label="Shift">
              <select className={inputClass} value={f.shift} onChange={set("shift")}>
                {["Morning", "Evening", "Night"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="Joining date">
              <input className={inputClass} type="date" value={f.joinDate} onChange={set("joinDate")} />
            </Field>
            {staffMember && (
              <Field label="Status">
                <select className={inputClass} value={f.status} onChange={set("status")}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </Field>
            )}
          </>
        )}
      </div>
      <DialogActions onCancel={onClose} onConfirm={submit} confirmLabel={editing ? "Save changes" : kind === "staff" ? "Register staff" : "Register guest"} loading={busy} />
    </Modal>
  );
}
