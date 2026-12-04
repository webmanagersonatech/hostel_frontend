"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Select, { SingleValue } from "react-select";
import { toast } from "react-toastify";
import { Building2 } from "lucide-react";
import { Country, State } from "country-state-city";
import { getHostelById, updateHostel } from "@/app/lib/request/hostelRequest";
import { isEmail } from "@/app/lib/helpers";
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

const typeOptions: OptionType[] = [
  { value: "boys", label: "Boys" },
  { value: "girls", label: "Girls" },
  { value: "co-ed", label: "Co-ed" },
];

const statusOptions: OptionType[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export default function EditHostelForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [form, setForm] = useState<Record<string, any>>({
    name: "",
    country: "India",
    state: "",
    location: "",
    contactPerson: "",
    email: "",
    phoneNo: "",
    hostelType: "boys",
    capacity: "",
    status: "active",
  });
  /** --- Dropdown Data --- */
  const countries: OptionType[] = useMemo(
    () => Country.getAllCountries().map((c) => ({ value: c.isoCode, label: c.name })),
    []
  );
  const selectedCountry = countries.find((c) => c.label === form.country) ?? null;
  const states: OptionType[] = selectedCountry
    ? State.getStatesOfCountry(selectedCountry.value).map((s) => ({ value: s.isoCode, label: s.name }))
    : [];
  const selectedState = states.find((s) => s.label === form.state) ?? null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name: string, selected: SingleValue<OptionType>) => {
    setForm((prev) => ({ ...prev, [name]: selected?.value ?? "" }));
  };

  useEffect(() => {
    if (!id) {
      toast.error("Hostel id is missing.");
      router.push("/hostels");
      return;
    }
    (async () => {
      try {
        const h = await getHostelById(id);
        setForm({
          name: h.name,
          country: h.country,
          state: h.state,
          location: h.location,
          contactPerson: h.contactPerson,
          email: h.email,
          phoneNo: h.phoneNo,
          hostelType: h.hostelType || "boys",
          capacity: h.capacity,
          status: h.status,
        });
      } catch (error: any) {
        toast.error(error.message || "Failed to load hostel.");
        router.push("/hostels");
      } finally {
        setLoadingData(false);
      }
    })();
  }, [id, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.name.trim()) return toast.error("Hostel name is required.");
    if (!form.country.trim()) return toast.error("Country is required.");
    if (form.email && !isEmail(form.email)) return toast.error("Enter a valid email address.");
    if (
      form.capacity !== "" &&
      (Number.isNaN(Number(form.capacity)) || Number(form.capacity) < 0 || !Number.isInteger(Number(form.capacity)))
    ) {
      return toast.error("Capacity must be a whole number, 0 or more.");
    }

    setLoading(true);
    try {
      if (!id) return;
      await updateHostel(id, form);
      toast.success("Hostel updated successfully!");
      router.push("/hostels");
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to save hostel.");
    } finally {
      setLoading(false);
    }
  };

  if (loadingData) return <Spinner />;

  return (
    <div className="p-6">
      <div className="flex items-center gap-2 mb-6">
        <Building2 className="w-6 h-6 text-blue-600" />
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Edit Hostel</h1>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white dark:bg-neutral-900 p-6 rounded-lg shadow"
      >
        {/* Hostel Name */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Hostel Name <span className="text-red-500">*</span></label>
          <input
            type="text"
            name="name"
            placeholder="Hostel Name"
            value={form.name}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Type */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Type</label>
          <Select
            options={typeOptions}
            value={typeOptions.find((o) => o.value === form.hostelType) ?? null}
            onChange={(selected) => handleSelectChange("hostelType", selected)}
            styles={customSelectStyles}
          />
        </div>

        {/* Country */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Country <span className="text-red-500">*</span></label>
          <Select
            options={countries}
            value={selectedCountry}
            onChange={(selected) =>
              setForm((prev) => ({ ...prev, country: selected?.label ?? "", state: "" }))
            }
            placeholder={form.country && !selectedCountry ? form.country : "Select country"}
            isSearchable
            styles={customSelectStyles}
          />
        </div>

        {/* State */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">State</label>
          <Select
            options={states}
            value={selectedState}
            onChange={(selected) => setForm((prev) => ({ ...prev, state: selected?.label ?? "" }))}
            placeholder={
              form.state && !selectedState ? form.state : selectedCountry ? "Select state" : "Select country first"
            }
            isDisabled={!selectedCountry}
            isSearchable
            styles={customSelectStyles}
          />
        </div>

        {/* Location / Address */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Location / Address</label>
          <input
            type="text"
            name="location"
            placeholder="Location / Address"
            value={form.location}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Contact Person */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Contact Person</label>
          <input
            type="text"
            name="contactPerson"
            placeholder="Contact Person"
            value={form.contactPerson}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Phone Number */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Phone Number</label>
          <input
            type="tel"
            name="phoneNo"
            placeholder="Phone Number"
            value={form.phoneNo}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Email */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Email</label>
          <input
            type="email"
            name="email"
            placeholder="Email"
            value={form.email}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Capacity (beds) */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Capacity (beds)</label>
          <input
            type="number"
            name="capacity"
            placeholder="Capacity (beds)"
            value={form.capacity}
            onChange={handleChange}
            min={0}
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
            onClick={() => router.push("/hostels")}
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
