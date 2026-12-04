"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Select, { SingleValue } from "react-select";
import { toast } from "react-toastify";
import { Utensils } from "lucide-react";
import { createMessPlan } from "@/app/lib/request/messRequest";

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

export default function CreateMessPlanForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({
    name: "",
    mealsPerDay: 3,
    monthlyCharge: 0,
    description: "",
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

    if (!String(form.name).trim()) return toast.error("Plan name is required.");
    if (form.mealsPerDay === "" || form.mealsPerDay == null) return toast.error("Meals per day is required.");
    if (form.monthlyCharge === "" || form.monthlyCharge == null) return toast.error("Monthly charge is required.");
    if (Number(form.mealsPerDay) < 1 || Number(form.mealsPerDay) > 3) {
      return toast.error("Meals per day must be 1 to 3.");
    }

    setLoading(true);
    try {
      await createMessPlan({
        ...form,
        mealsPerDay: Number(form.mealsPerDay),
        monthlyCharge: Number(form.monthlyCharge),
      });
      toast.success("Mess plan created successfully!");
      router.push("/mess-plans");
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to save mess plan.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6">
      <div className="flex items-center gap-2 mb-6">
        <Utensils className="w-6 h-6 text-blue-600" />
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Add Mess Plan</h1>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white dark:bg-neutral-900 p-6 rounded-lg shadow"
      >
        {/* Plan Name */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Plan Name <span className="text-red-500">*</span></label>
          <input
            type="text"
            name="name"
            placeholder="Plan Name"
            value={form.name}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Meals per Day */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Meals per Day <span className="text-red-500">*</span></label>
          <input
            type="number"
            name="mealsPerDay"
            placeholder="Meals per Day"
            value={form.mealsPerDay}
            onChange={handleChange}
            min={1}
            className={inputClass}
          />
        </div>

        {/* Monthly Charge (₹) */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Monthly Charge (₹) <span className="text-red-500">*</span></label>
          <input
            type="number"
            name="monthlyCharge"
            placeholder="Monthly Charge (₹)"
            value={form.monthlyCharge}
            onChange={handleChange}
            min={0}
            className={inputClass}
          />
        </div>

        {/* Description */}
        <div className="flex flex-col md:col-span-3">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Description</label>
          <textarea
            name="description"
            rows={2}
            placeholder="Description"
            value={form.description}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Buttons */}
        <div className="md:col-span-3 flex flex-col sm:flex-row justify-end gap-2 mt-4">
          <button
            type="button"
            onClick={() => router.push("/mess-plans")}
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
