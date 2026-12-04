"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Select, { SingleValue } from "react-select";
import { toast } from "react-toastify";
import { Layers } from "lucide-react";
import { getBlockById, updateBlock } from "@/app/lib/request/blockRequest";
import { floorLabel, floorNumbers } from "@/app/lib/helpers";
import Spinner from "@/components/Spinner";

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

export default function EditBlockForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [form, setForm] = useState<Record<string, any>>({
    name: "",
    gender: "Any",
    floors: 3,
    description: "",
    status: "active",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name: string, selected: SingleValue<OptionType>) => {
    setForm((prev) => ({ ...prev, [name]: selected?.value ?? "" }));
  };

  useEffect(() => {
    if (!id) {
      toast.error("Block id is missing.");
      router.push("/blocks");
      return;
    }
    (async () => {
      try {
        const b = await getBlockById(id);
        setForm({
          name: b.name,
          gender: b.gender,
          floors: b.floors,
          description: b.description,
          status: b.status,
        });
      } catch (error: any) {
        toast.error(error.message || "Failed to load block.");
        router.push("/blocks");
      } finally {
        setLoadingData(false);
      }
    })();
  }, [id, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!String(form.name).trim()) return toast.error("Block name is required.");
    if (form.floors === "" || form.floors == null) return toast.error("Number of floors is required.");
    if (!Number.isInteger(Number(form.floors)) || Number(form.floors) < 1)
      return toast.error("A block needs at least 1 floor (the ground floor).");

    setLoading(true);
    try {
      if (!id) return;
      await updateBlock(id, { ...form, floors: Number(form.floors) });
      toast.success("Block updated successfully!");
      router.push("/blocks");
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to save block.");
    } finally {
      setLoading(false);
    }
  };

  if (loadingData) return <Spinner />;

  return (
    <div className="p-6">
      <div className="flex items-center gap-2 mb-6">
        <Layers className="w-6 h-6 text-blue-600" />
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Edit Block</h1>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white dark:bg-neutral-900 p-6 rounded-lg shadow"
      >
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
            {loading ? "Saving..." : "Update"}
          </button>
        </div>
      </form>
    </div>
  );
}
