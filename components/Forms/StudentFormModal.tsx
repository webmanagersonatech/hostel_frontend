"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import Modal from "@/components/Modal";
import { Field, FormButtons, inputClass } from "./Field";
import { createStudent, updateStudent, type Student } from "@/app/lib/request/studentListRequest";
import { listActiveHostels, type HostelOption } from "@/app/lib/request/hostelRequest";
import { isEmail } from "@/app/lib/helpers";
import type { Role } from "@/app/lib/roles";

const blank = {
  hostelId: "", name: "", dob: "", gender: "", phone: "", email: "", regNo: "",
  college: "", program: "", year: "", academicYear: "", guardianName: "", guardianPhone: "",
  address: "", hostelReason: "", status: "active",
};

/** Add (student = null) or edit a hostel student, in a popup. */
export default function StudentFormModal({
  open, student, role, onClose, onSaved,
}: { open: boolean; student: Student | null; role?: Role; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<Record<string, any>>(blank);
  const [hostels, setHostels] = useState<HostelOption[]>([]);
  const [saving, setSaving] = useState(false);
  const editing = !!student;
  // A CRM student's identity details are owned by the CRM (the backend ignores edits to them).
  const lockIdentity = student?.source === "crm";

  useEffect(() => {
    if (open) setForm(student ? { ...blank, ...student } : blank);
  }, [open, student]);

  // Super admin picks the hostel when adding. Staff are tied to their own hostel by the backend.
  useEffect(() => {
    if (open && !editing && role === "superadmin" && hostels.length === 0) {
      listActiveHostels().then(setHostels).catch(() => toast.error("Could not load hostels."));
    }
  }, [open, editing, role, hostels.length]);

  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!String(form.name).trim()) return toast.error("Full name is required.");
    if (!form.dob) return toast.error("Date of birth is required.");
    if (!form.gender) return toast.error("Choose the gender.");
    if (!String(form.phone).trim()) return toast.error("Phone number is required.");
    if (form.email && !isEmail(form.email)) return toast.error("Enter a valid email address.");
    if (!editing && role === "superadmin" && !form.hostelId) return toast.error("Choose the hostel.");

    setSaving(true);
    try {
      if (student) await updateStudent(student.id, form);
      else await createStudent(form);
      toast.success(student ? "Student updated" : "Student added");
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Could not save the student.");
    } finally {
      setSaving(false);
    }
  }

  const txt = (name: string, label: string, opts: { required?: boolean; locked?: boolean; type?: string; wide?: boolean } = {}) => (
    <Field label={label} required={opts.required} wide={opts.wide}>
      <input name={name} type={opts.type || "text"} value={form[name] ?? ""} onChange={onChange} disabled={opts.locked} className={inputClass} />
    </Field>
  );

  return (
    <Modal open={open} title={editing ? "Edit Student" : "Add Student"} onClose={onClose} maxWidth="2xl" closeOnBackdropClick={false}>
      <form onSubmit={submit} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {lockIdentity && (
          <p className="sm:col-span-2 text-xs rounded-lg bg-amber-50 text-amber-800 px-3 py-2">
            This student came from the CRM, so name, phone and course details are managed there.
          </p>
        )}
        {!editing && role === "superadmin" && (
          <Field label="Hostel" required wide>
            <select name="hostelId" value={form.hostelId} onChange={onChange} className={inputClass}>
              <option value="">Select hostel</option>
              {hostels.map((h) => <option key={h.hostelId} value={h.hostelId}>{h.name}</option>)}
            </select>
          </Field>
        )}
        {txt("name", "Full Name", { required: true, locked: lockIdentity })}
        {txt("dob", "Date of Birth", { required: true, type: "date" })}
        <Field label="Gender" required>
          <select name="gender" value={form.gender} onChange={onChange} className={inputClass}>
            <option value="">Select gender</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>
        </Field>
        {txt("phone", "Phone", { required: true, type: "tel", locked: lockIdentity })}
        {txt("email", "Email", { type: "email", locked: lockIdentity })}
        {txt("regNo", "Register No.", { locked: lockIdentity })}
        {txt("college", "College", { locked: lockIdentity })}
        {txt("program", "Course / Program", { locked: lockIdentity })}
        {txt("year", "Year", { locked: lockIdentity })}
        {txt("academicYear", "Academic Year", { locked: lockIdentity })}
        {txt("guardianName", "Guardian Name")}
        {txt("guardianPhone", "Guardian Phone", { type: "tel" })}
        <Field label="Address" wide>
          <textarea name="address" rows={2} value={form.address} onChange={onChange} className={inputClass} />
        </Field>
        {txt("hostelReason", "Reason for hostel", { wide: true })}
        {editing && (
          <Field label="Status">
            <select name="status" value={form.status} onChange={onChange} className={inputClass}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </Field>
        )}
        <FormButtons saving={saving} onCancel={onClose} label={editing ? "Update" : "Save"} />
      </form>
    </Modal>
  );
}
