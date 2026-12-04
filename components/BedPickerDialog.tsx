"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import Modal from "./Modal";
import DialogActions from "./DialogActions";
import type { Room } from "@/app/lib/request/roomRequest";

const inputClass =
  "border border-[#3a4480] p-2 rounded bg-white w-full focus:outline-none focus:ring-2 focus:ring-[#3a4480]";

const floorText = (n: number) => (n === 0 ? "Ground floor" : `Floor ${n}`);

export interface BedPerson {
  name: string;
  phone: string;
  gender: "Male" | "Female" | "";
  hostelId?: string;
  /** Where they are now, when changing bed. */
  roomLabel?: string;
  bedNo?: number | null;
}

/**
 * Picks a free block > room > bed for a guest or a staff member.
 * `taken(roomId)` must return every bed number already held by anyone (students, staff, guests).
 */
export default function BedPickerDialog({
  person,
  kindLabel,
  changing = false,
  returning = false,
  rooms,
  taken,
  submit,
  onClose,
  onDone,
}: {
  person: BedPerson | null;
  kindLabel: "guest" | "staff member";
  changing?: boolean;
  returning?: boolean;
  rooms: Room[];
  taken: (roomId: string) => number[];
  submit: (roomId: string, bedNo: number) => Promise<unknown>;
  onClose: () => void;
  onDone: () => void;
}) {
  const [blockId, setBlockId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [bedNo, setBedNo] = useState(1);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setBlockId("");
    setRoomId("");
    setBedNo(1);
  }, [person]);

  const free = (r: Room) => {
    const t = taken(r.id);
    return Array.from({ length: r.capacity }, (_, i) => i + 1).filter((b) => !t.includes(b));
  };
  const fits = (r: Room) =>
    !person?.gender ||
    !r.blockGender ||
    r.blockGender === "Any" ||
    (r.blockGender === "Boys" && person.gender === "Male") ||
    (r.blockGender === "Girls" && person.gender === "Female");

  const usable = useMemo(
    () =>
      person
        ? rooms.filter(
            (r) => (!person.hostelId || r.hostelId === person.hostelId) && r.status === "available" && r.blockStatus !== "inactive" && fits(r) && free(r).length > 0
          )
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [person, rooms, taken]
  );
  const blocks = useMemo(() => {
    const m = new Map<string, { id: string; name: string; free: number }>();
    usable.forEach((r) => {
      const b = m.get(r.blockId) ?? { id: r.blockId, name: r.block, free: 0 };
      b.free += free(r).length;
      m.set(r.blockId, b);
    });
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usable]);
  const blockRooms = usable.filter((r) => r.blockId === blockId);
  const picked = usable.find((r) => r.id === roomId);

  async function go() {
    if (!person || !picked) return toast.error("Choose a block, room and bed.");
    setBusy(true);
    try {
      await submit(picked.id, bedNo);
      toast.success(`${person.name} is ${changing ? "now " : ""}in ${picked.block}-${picked.number}, Bed ${bedNo}.`);
      onClose();
      onDone();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={!!person} onClose={onClose} title={changing ? "Change bed" : returning ? "Allocate room again" : "Allocate room"} maxWidth="lg">
      {person && (
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            {kindLabel === "guest" ? "Guest" : "Staff"}: <b>{person.name}</b> · {person.phone}
            {person.gender ? ` · ${person.gender}` : ""}
          </p>
          {changing && person.roomLabel && (
            <p className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
              Currently in {person.roomLabel}, Bed {person.bedNo}. Pick the correct bed below.
            </p>
          )}
          {!changing && returning && (
            <p className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">Returning guest. This starts a new stay from now.</p>
          )}
          <label className="block">
            <span className="text-sm font-semibold text-gray-600 mb-1 block">Block *</span>
            <select className={inputClass} value={blockId} onChange={(e) => { setBlockId(e.target.value); setRoomId(""); setBedNo(1); }}>
              <option value="">Choose a block</option>
              {blocks.map((b) => (
                <option key={b.id} value={b.id}>{b.name} · {b.free} bed{b.free === 1 ? "" : "s"} free</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-semibold text-gray-600 mb-1 block">Room *</span>
            <select
              className={inputClass}
              value={roomId}
              disabled={!blockId}
              onChange={(e) => {
                setRoomId(e.target.value);
                const r = usable.find((x) => x.id === e.target.value);
                if (r) setBedNo(free(r)[0] ?? 1);
              }}
            >
              <option value="">{blockId ? "Choose a room" : "Choose a block first"}</option>
              {blockRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  Room {r.number} · {floorText(r.floor)} · {r.type} · {free(r).length} of {r.capacity} free
                </option>
              ))}
            </select>
          </label>
          {picked && (
            <label className="block">
              <span className="text-sm font-semibold text-gray-600 mb-1 block">Bed *</span>
              <select className={inputClass} value={bedNo} onChange={(e) => setBedNo(Number(e.target.value))}>
                {free(picked).map((b) => (
                  <option key={b} value={b}>Bed {b}</option>
                ))}
              </select>
            </label>
          )}
          {blocks.length === 0 && (
            <p className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800">
              No free bed is available{person.gender ? ` for a ${person.gender.toLowerCase()} ${kindLabel}` : ""} in this hostel.
            </p>
          )}
        </div>
      )}
      <DialogActions onCancel={onClose} onConfirm={go} confirmLabel={changing ? "Change bed" : "Allocate room"} loading={busy} disabled={!picked} />
    </Modal>
  );
}
