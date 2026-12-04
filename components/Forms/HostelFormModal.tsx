"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { Country, State } from "country-state-city";
import Modal from "@/components/Modal";
import { Field, FormButtons, inputClass } from "./Field";
import { createHostel, updateHostel, type Hostel } from "@/app/lib/request/hostelRequest";
import { isEmail } from "@/app/lib/helpers";

const blank = {
  name: "", country: "India", state: "", location: "", contactPerson: "",
  email: "", phoneNo: "", hostelType: "boys", capacity: "", status: "active",
};

/** Add (hostel = null) or edit a hostel, in a popup. */
export default function HostelFormModal({
  open, hostel, onClose, onSaved,
}: { open: boolean; hostel: Hostel | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<Record<string, any>>(blank);
  const [saving, setSaving] = useState(false);
  const editing = !!hostel;

  useEffect(() => {
    if (open) setForm(hostel ? { ...blank, ...hostel } : blank);
  }, [open, hostel]);

  const countries = useMemo(() => Country.getAllCountries(), []);
  const states = useMemo(() => {
    const c = countries.find((x) => x.name === form.country);
    return c ? State.getStatesOfCountry(c.isoCode) : [];
  }, [countries, form.country]);

  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));
  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set(e.target.name, e.target.value);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!String(form.name).trim()) return toast.error("Hostel name is required.");
    if (!String(form.country).trim()) return toast.error("Country is required.");
    if (form.email && !isEmail(form.email)) return toast.error("Enter a valid email address.");
    if (form.capacity !== "" && (!Number.isInteger(Number(form.capacity)) || Number(form.capacity) < 0))
      return toast.error("Capacity must be a whole number, 0 or more.");

    setSaving(true);
    try {
      if (hostel) await updateHostel(hostel.id, form);
      else await createHostel(form);
      toast.success(hostel ? "Hostel updated" : "Hostel created");
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Could not save the hostel.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} title={editing ? "Edit Hostel" : "Add Hostel"} onClose={onClose} maxWidth="2xl" closeOnBackdropClick={false}>
      <form onSubmit={submit} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Hostel Name" required wide>
          <input name="name" value={form.name} onChange={onChange} className={inputClass} placeholder="Hostel name" />
        </Field>
        <Field label="Type">
          <select name="hostelType" value={form.hostelType} onChange={onChange} className={inputClass}>
            <option value="boys">Boys</option>
            <option value="girls">Girls</option>
            <option value="co-ed">Co-ed</option>
          </select>
        </Field>
        <Field label="Status">
          <select name="status" value={form.status} onChange={onChange} className={inputClass}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
        <Field label="Country" required>
          <select name="country" value={form.country} onChange={(e) => setForm((f) => ({ ...f, country: e.target.value, state: "" }))} className={inputClass}>
            {!countries.some((c) => c.name === form.country) && <option value={form.country}>{form.country}</option>}
            {countries.map((c) => <option key={c.isoCode} value={c.name}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="State">
          <select name="state" value={form.state} onChange={onChange} className={inputClass}>
            <option value="">Select state</option>
            {form.state && !states.some((s) => s.name === form.state) && <option value={form.state}>{form.state}</option>}
            {states.map((s) => <option key={s.isoCode} value={s.name}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Location / Address" wide>
          <input name="location" value={form.location} onChange={onChange} className={inputClass} placeholder="Location / address" />
        </Field>
        <Field label="Contact Person">
          <input name="contactPerson" value={form.contactPerson} onChange={onChange} className={inputClass} />
        </Field>
        <Field label="Phone Number">
          <input name="phoneNo" type="tel" value={form.phoneNo} onChange={onChange} className={inputClass} />
        </Field>
        <Field label="Email">
          <input name="email" type="email" value={form.email} onChange={onChange} className={inputClass} />
        </Field>
        <Field label="Capacity (beds)">
          <input name="capacity" type="number" min={0} value={form.capacity} onChange={onChange} className={inputClass} />
        </Field>
        <FormButtons saving={saving} onCancel={onClose} label={editing ? "Update" : "Save"} />
      </form>
    </Modal>
  );
}
