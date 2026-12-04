"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Select, { SingleValue } from "react-select";
import { toast } from "react-toastify";
import { UserCog } from "lucide-react";
import { createStaff } from "@/app/lib/request/staffRequest";
import { todayStr } from "@/app/lib/helpers";
import { useUser, seesAllHostels } from "@/app/lib/auth";
import { listActiveHostels, type HostelOption } from "@/app/lib/request/hostelRequest";
import { useEffect } from "react";

type OptionType = { value: string; label: string };

const inputClass =
  "border border-[#3a4480] p-2 rounded bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480] disabled:bg-gray-100 disabled:text-gray-500";

const customSelectStyles = {
  control: (provided: any, state: any) => ({
    ...provided,
    borderColor: "#3a4480",
    borderRadius: "0.375rem",
    minHeight: "38px",
    backgroundColor: state.isDisabled ? "#f3f4f6" : "white",
    "&:hover": { borderColor: "#3a4480" },
  }),
  menu: (provided: any) => ({ ...provided, zIndex: 9999 }),
};

const shiftOptions: OptionType[] = ["Morning", "Evening", "Night"].map((s) => ({ value: s, label: s }));

const genderOptions: OptionType[] = ["Male", "Female"].map((s) => ({ value: s, label: s }));

const statusOptions: OptionType[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export default function CreateStaffForm() {
  const router = useRouter();
  const user = useUser();
  const isSuper = seesAllHostels(user);
  const [hostels, setHostels] = useState<HostelOption[]>([]);
  useEffect(() => {
    if (isSuper) listActiveHostels().then(setHostels).catch(() => {});
  }, [isSuper]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({
    hostelId: "",
    name: "",
    role: "",
    phone: "",
    gender: "",
    shift: "Morning",
    joinDate: todayStr(),
    status: "active",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name: string, selected: SingleValue<OptionType>) => {
    setForm((prev) => ({ ...prev, [name]: selected?.value ?? "" }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isSuper && !form.hostelId) return toast.error("Choose the hostel.");
    if (!form.name.trim()) return toast.error("Full name is required.");
    if (!form.role.trim()) return toast.error("Role is required.");
    if (!form.phone.trim()) return toast.error("Phone is required.");
    if (!form.gender) return toast.error("Gender is required (needed to pick a boys' or girls' block).");
    if (!form.joinDate) return toast.error("Joining date is required.");
    if (!/^\d{10}$/.test(form.phone)) return toast.error("Phone number must be 10 digits.");

    setLoading(true);
    try {
      await createStaff(form);
      toast.success("Staff member created successfully!");
      router.push("/staff");
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to save staff member.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6">
      <div className="flex items-center gap-2 mb-6">
        <UserCog className="w-6 h-6 text-blue-600" />
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Add Staff Member</h1>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white dark:bg-neutral-900 p-6 rounded-lg shadow"
      >
        {isSuper && (
          <div className="flex flex-col">
            <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Hostel <span className="text-red-500">*</span></label>
            <Select
              options={hostels.map((h) => ({ value: h.hostelId, label: h.name }))}
              value={hostels.filter((h) => h.hostelId === form.hostelId).map((h) => ({ value: h.hostelId, label: h.name }))[0] ?? null}
              onChange={(selected) => handleSelectChange("hostelId", selected)}
              styles={customSelectStyles}
              placeholder="Choose a hostel"
            />
          </div>
        )}

        {/* Full Name */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Full Name <span className="text-red-500">*</span></label>
          <input
            type="text"
            name="name"
            placeholder="Full Name"
            value={form.name}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Role */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Role <span className="text-red-500">*</span></label>
          <input
            type="text"
            name="role"
            placeholder="Role"
            value={form.role}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Phone */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Phone <span className="text-red-500">*</span></label>
          <input
            type="tel"
            name="phone"
            placeholder="Phone"
            value={form.phone}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Gender */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Gender <span className="text-red-500">*</span></label>
          <Select
            options={genderOptions}
            value={genderOptions.find((o) => o.value === form.gender) ?? null}
            onChange={(selected) => handleSelectChange("gender", selected)}
            styles={customSelectStyles}
            placeholder="Choose"
          />
        </div>

        {/* Shift */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Shift</label>
          <Select
            options={shiftOptions}
            value={shiftOptions.find((o) => o.value === form.shift) ?? null}
            onChange={(selected) => handleSelectChange("shift", selected)}
            styles={customSelectStyles}
          />
        </div>

        {/* Joining Date */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Joining Date <span className="text-red-500">*</span></label>
          <input
            type="date"
            name="joinDate"
            placeholder="Joining Date"
            value={form.joinDate}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Status */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Status</label>
          <Select
            options={statusOptions}
            value={statusOptions.find((o) => o.value === form.status) ?? null}
            onChange={(selected) => handleSelectChange("status", selected)}
            styles={customSelectStyles}
          />
        </div>

        {/* Buttons */}
        <div className="md:col-span-3 flex flex-col sm:flex-row justify-end gap-2 mt-4">
          <button
            type="button"
            onClick={() => router.push("/staff")}
            className="w-full sm:w-auto px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition disabled:opacity-60"
          >
            {loading ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
