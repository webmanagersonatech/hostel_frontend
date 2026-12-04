"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Select, { SingleValue } from "react-select";
import { toast } from "react-toastify";
import { BedDouble } from "lucide-react";
import { listBlocks, type Block } from "@/app/lib/request/blockRequest";
import { getRoomById, updateRoom } from "@/app/lib/request/roomRequest";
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

const typeOptions: OptionType[] = ["Non-AC", "AC"].map((s) => ({ value: s, label: s }));

const roomForOptions: OptionType[] = [
  { value: "student", label: "Student" },
  { value: "staff", label: "Staff" },
  { value: "guest", label: "Guest" },
];

const statusOptions: OptionType[] = [
  { value: "available", label: "Available" },
  { value: "maintenance", label: "Maintenance" },
];

export default function EditRoomForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [form, setForm] = useState<Record<string, any>>({
    blockId: "",
    number: "",
    floor: 0,
    capacity: 2,
    type: "Non-AC",
    occupantType: "student",
    status: "available",
    maintenanceReason: "",
  });
  const [blocks, setBlocks] = useState<Block[]>([]);

  const isMaintenance = form.status === "maintenance";

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name: string, selected: SingleValue<OptionType>) => {
    const value = selected?.value ?? "";
    setForm((prev) => ({
      ...prev,
      [name]: value,
      // clear the reason when we leave "maintenance"
      ...(name === "status" && value !== "maintenance" ? { maintenanceReason: "" } : {}),
    }));
  };

  useEffect(() => {
    if (!id) {
      toast.error("Room id is missing.");
      router.push("/rooms");
      return;
    }
    (async () => {
      try {
        const bl = await listBlocks();
        setBlocks(bl);
        const r = await getRoomById(id);
        setForm({
          blockId: r.blockId,
          number: r.number,
          floor: r.floor,
          capacity: r.capacity,
          type: r.type,
          occupantType: r.occupantType || "student",
          status: r.status,
          maintenanceReason: r.maintenanceReason ?? "",
        });
      } catch (error: any) {
        toast.error(error.message || "Failed to load room.");
        router.push("/rooms");
      } finally {
        setLoadingData(false);
      }
    })();
  }, [id, router]);

  // Floors come from the chosen block: 0 (ground) up to floors - 1.
  const selBlock = blocks.find((b) => b.id === form.blockId);
  const floorOptions: OptionType[] = floorNumbers(selBlock?.floors ?? 1).map((n) => ({
    value: String(n),
    label: floorLabel(n),
  }));

  const handleBlockChange = (selected: SingleValue<OptionType>) => {
    const next = blocks.find((b) => b.id === selected?.value);
    setForm((prev) => ({
      ...prev,
      blockId: selected?.value ?? "",
      // keep the floor only if the new block has it (floor 0 always exists)
      floor: next && Number(prev.floor) >= next.floors ? 0 : prev.floor,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.blockId) return toast.error("Block is required.");
    if (!String(form.number).trim()) return toast.error("Room number is required.");
    if (selBlock && Number(form.floor) >= selBlock.floors)
      return toast.error(`${selBlock.name} only has floors 0 to ${selBlock.floors - 1}.`);
    if (form.capacity === "" || form.capacity == null) return toast.error("Beds in room is required.");
    if (Number(form.capacity) < 1) return toast.error("A room needs at least 1 bed.");
    if (isMaintenance && !String(form.maintenanceReason ?? "").trim())
      return toast.error("Reason for maintenance is required.");

    setLoading(true);
    try {
      if (!id) return;

      const payload: Record<string, any> = {
        blockId: form.blockId,
        number: String(form.number).trim(),
        floor: Number(form.floor) || 0, // floor 0 = ground floor
        capacity: Number(form.capacity),
        type: form.type,
        occupantType: form.occupantType || "student",
        status: form.status,
      };

      // Only send the reason when the room is under maintenance.
      if (isMaintenance) {
        payload.maintenanceReason = String(form.maintenanceReason).trim();
      }

      await updateRoom(id, payload);
      toast.success("Room updated successfully!");
      router.push("/rooms");
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to save room.");
    } finally {
      setLoading(false);
    }
  };

  if (loadingData) return <Spinner />;

  if (blocks.length === 0) {
    return (
      <div className="p-6">
        <div className="card mx-auto max-w-md p-8 text-center">
          <h1 className="text-lg font-semibold">Add a block first</h1>
          <p className="mt-1 text-sm text-gray-500">
            Rooms belong to a block. Create a block, then come back here.
          </p>
          <button
            onClick={() => router.push("/blocks/addblock")}
            className="mt-5 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
          >
            Add block
          </button>
        </div>
      </div>
    );
  }

  const blockOptions: OptionType[] = blocks.map((b) => ({ value: b.id, label: b.name }));

  return (
    <div className="p-6">
      <div className="flex items-center gap-2 mb-6">
        <BedDouble className="w-6 h-6 text-blue-600" />
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Edit Room</h1>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white dark:bg-neutral-900 p-6 rounded-lg shadow"
      >
        {/* Block */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">
            Block <span className="text-red-500">*</span>
          </label>
          <Select
            options={blockOptions}
            value={blockOptions.find((o) => o.value === form.blockId) ?? null}
            onChange={(selected) => handleBlockChange(selected)}
            isSearchable
            styles={customSelectStyles}
          />
        </div>

        {/* Room Number */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">
            Room Number <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="number"
            placeholder="Room Number"
            value={form.number}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        {/* Floor (0 = ground) */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">
            Floor <span className="text-red-500">*</span>
          </label>
          <Select
            options={floorOptions}
            value={floorOptions.find((o) => o.value === String(form.floor)) ?? null}
            onChange={(selected) => handleSelectChange("floor", selected)}
            styles={customSelectStyles}
          />
          <p className="mt-1 text-xs text-gray-500">
            {selBlock
              ? `${selBlock.name} has ${selBlock.floors} floor${
                  selBlock.floors === 1 ? "" : "s"
                }. Floor 0 is the ground floor.`
              : ""}
          </p>
        </div>

        {/* Beds in Room */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">
            Beds in Room <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            name="capacity"
            placeholder="Beds in Room"
            value={form.capacity}
            onChange={handleChange}
            min={1}
            className={inputClass}
          />
        </div>

        {/* Type */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Type</label>
          <Select
            options={typeOptions}
            value={typeOptions.find((o) => o.value === form.type) ?? null}
            onChange={(selected) => handleSelectChange("type", selected)}
            styles={customSelectStyles}
          />
        </div>

        {/* Room for: student / staff / guest */}
        <div className="flex flex-col">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">Room for</label>
          <Select
            options={roomForOptions}
            value={roomForOptions.find((o) => o.value === form.occupantType) ?? roomForOptions[0]}
            onChange={(selected) => handleSelectChange("occupantType", selected)}
            styles={customSelectStyles}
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

        {/* Reason for Maintenance — only when status = maintenance */}
        {isMaintenance && (
          <div className="flex flex-col md:col-span-3">
            <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">
              Reason for Maintenance <span className="text-red-500">*</span>
            </label>
            <textarea
              name="maintenanceReason"
              placeholder="e.g. Broken window, plumbing repair, painting..."
              value={form.maintenanceReason}
              onChange={handleChange}
              rows={3}
              maxLength={500}
              className={`${inputClass} resize-y`}
            />
            <p className="mt-1 text-xs text-gray-500">
              Required — explain why this room is out of service.
            </p>
          </div>
        )}

        {/* Buttons */}
        <div className="md:col-span-3 flex flex-col sm:flex-row justify-end gap-2 mt-4">
          <button
            type="button"
            onClick={() => router.push("/rooms")}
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