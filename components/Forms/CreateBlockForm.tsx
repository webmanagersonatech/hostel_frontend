"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Select, { SingleValue } from "react-select";
import { toast } from "react-toastify";
import { Layers } from "lucide-react";
import { floorLabel, floorNumbers } from "@/app/lib/helpers";
import { createBlock } from "@/app/lib/request/blockRequest";
import { listActiveHostels, type HostelOption } from "@/app/lib/request/hostelRequest";
import { useUser, seesAllHostels } from "@/app/lib/auth";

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

const genderOptions: OptionType[] = [
  { value: "Any", label: "Boys & girls" },
  { value: "Boys", label: "Boys only" },
  { value: "Girls", label: "Girls only" },
];

const statusOptions: OptionType[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export default function CreateBlockForm() {
  const router = useRouter();
  const user = useUser();
  const isSuper = seesAllHostels(user);
  const [hostels, setHostels] = useState<HostelOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({
    name: "",
    gender: "Any",
    floors: 3,
    description: "",
    status: "active",
    hostelId: "",
  });

  useEffect(() => {
    if (!isSuper) return;
    listActiveHostels()
      .then((h) => {
        setHostels(h);
        setForm((prev) => ({ ...prev, hostelId: prev.hostelId || h[0]?.hostelId || "" }));
      })
      .catch((e: any) => toast.error(e.message || "Failed to load hostels."));
  }, [isSuper]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name: string, selected: SingleValue<OptionType>) => {
    setForm((prev) => ({ ...prev, [name]: selected?.value ?? "" }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isSuper && !form.hostelId) return toast.error("Choose the hostel this block belongs to.");
    if (!String(form.name).trim()) return toast.error("Block name is required.");
    if (form.floors === "" || form.floors == null) return toast.error("Number of floors is required.");
    if (!Number.isInteger(Number(form.floors)) || Number(form.floors) < 1)
      return toast.error("A block needs at least 1 floor (the ground floor).");

    setLoading(true);
    try {
      await createBlock({ ...form, floors: Number(form.floors) });
      toast.success("Block created successfully!");
      router.push("/blocks");
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to save block.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6">
      <div className="flex items-center gap-2 mb-6">
        <Layers className="w-6 h-6 text-blue-600" />
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Add Block</h1>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white dark:bg-neutral-900 p-6 rounded-lg shadow"
      >
        {/* Hostel (super admin only; everyone else uses their own hostel) */}
        {isSuper && (
          <div className="flex flex-col">
            <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Hostel <span className="text-red-500">*</span></label>
            <Select
              options={hostels.map((h) => ({ value: h.hostelId, label: h.name }))}
              value={hostels.map((h) => ({ value: h.hostelId, label: h.name })).find((o) => o.value === form.hostelId) ?? null}
              onChange={(selected) => handleSelectChange("hostelId", selected)}
              isSearchable
              styles={customSelectStyles}
            />
          </div>
        )}

        {/* Block Name */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Block Name <span className="text-red-500">*</span></label>
          <input
            type="text"
            name="name"
            placeholder="e.g. Block A or Boys Hostel"
            value={form.name}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Block is for */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Block is for</label>
          <Select
            options={genderOptions}
            value={genderOptions.find((o) => o.value === form.gender) ?? null}
            onChange={(selected) => handleSelectChange("gender", selected)}
            styles={customSelectStyles}
          />
        </div>

        {/* Number of Floors */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Number of Floors (including ground) <span className="text-red-500">*</span></label>
          <input
            type="number"
            name="floors"
            placeholder="Number of Floors"
            value={form.floors}
            onChange={handleChange}
            min={1}
            max={50}
            className={inputClass}
          />
          <p className="mt-1 text-xs text-gray-500">
            Floor 0 is the ground floor.{" "}
            {Number(form.floors) >= 1 && (
              <>This block will have: {floorNumbers(Number(form.floors)).map(floorLabel).join(", ")}.</>
            )}
          </p>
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

        {/* Notes */}
        <div className="flex flex-col md:col-span-2">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Notes</label>
          <textarea
            name="description"
            rows={2}
            placeholder="Notes"
            value={form.description}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Buttons */}
        <div className="md:col-span-3 flex flex-col sm:flex-row justify-end gap-2 mt-4">
          <button
            type="button"
            onClick={() => router.push("/blocks")}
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
