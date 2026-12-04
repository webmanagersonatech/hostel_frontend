"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import Modal from "./Modal";
import DialogActions from "./DialogActions";
import { bulkCreateRooms } from "@/app/lib/request/roomRequest";
import type { Block } from "@/app/lib/request/blockRequest";
import { floorLabel, floorNumbers } from "@/app/lib/helpers";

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


/** Add a run of rooms in one go, e.g. 101 to 110 on floor 1. */
export default function BulkRoomsDialog({
  open,
  blocks,
  onClose,
  onDone,
}: {
  open: boolean;
  blocks: Block[];
  onClose: () => void;
  onDone: () => void;
}) {
  const blank = () => ({ blockId: blocks[0]?.id ?? "", floor: 0, prefix: "", from: 101, to: 110, capacity: 2, type: "Non-AC", occupantType: "student" });
  const [f, setF] = useState<any>(blank());
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const block = blocks.find((b) => b.id === f.blockId);
  const setBlock = (e: any) => {
    const next = blocks.find((b) => b.id === e.target.value);
    setF({ ...f, blockId: e.target.value, floor: next && Number(f.floor) >= next.floors ? 0 : f.floor });
  };

  useEffect(() => {
    if (open) setF(blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function go() {
    if (!f.blockId) return toast.error("Choose a block.");
    if (Number(f.to) < Number(f.from)) return toast.error("The last room number must not be below the first.");
    setBusy(true);
    try {
      const r = await bulkCreateRooms({
        ...f,
        floor: Number(f.floor),
        from: Number(f.from),
        to: Number(f.to),
        capacity: Number(f.capacity),
      });
      toast.success(
        `${r.created} room${r.created === 1 ? "" : "s"} created${r.skipped ? `, ${r.skipped} already existed` : ""}.`
      );
      onClose();
      onDone();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add many rooms" maxWidth="xl">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Block">
          <select className={inputClass} value={f.blockId} onChange={setBlock}>
            {blocks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Floor" hint="Floor 0 is the ground floor.">
          <select className={inputClass} value={f.floor} onChange={set("floor")}>
            {floorNumbers(block?.floors ?? 1).map((n) => (
              <option key={n} value={n}>
                {floorLabel(n)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="First room number">
          <input className={inputClass} type="number" value={f.from} onChange={set("from")} />
        </Field>
        <Field label="Last room number">
          <input className={inputClass} type="number" value={f.to} onChange={set("to")} />
        </Field>
        <Field label="Prefix (optional)" hint="“A-” gives A-101, A-102…">
          <input className={inputClass} value={f.prefix} onChange={set("prefix")} />
        </Field>
        <Field label="Beds per room">
          <input className={inputClass} type="number" min={1} value={f.capacity} onChange={set("capacity")} />
        </Field>
        <Field label="Room for">
          <select className={inputClass} value={f.occupantType} onChange={set("occupantType")}>
            <option value="student">Student</option>
            <option value="staff">Staff</option>
            <option value="guest">Guest</option>
          </select>
        </Field>
        <Field label="Type">
          <select className={inputClass} value={f.type} onChange={set("type")}>
            <option value="Non-AC">Non-AC</option>
            <option value="AC">AC</option>
          </select>
        </Field>
      </div>
      <p className="mt-3 text-xs text-gray-500">Rooms that already exist in the block are skipped.</p>
      <DialogActions onCancel={onClose} onConfirm={go} confirmLabel="Create rooms" loading={busy} />
    </Modal>
  );
}
