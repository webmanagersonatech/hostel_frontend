"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import Modal from "./Modal";
import DialogActions from "./DialogActions";
import { allocateGuest, transferGuest, type Guest } from "@/app/lib/request/guestRequest";
import type { Room } from "@/app/lib/request/roomRequest";
import type { Allocation } from "@/app/lib/request/allocationRequest";

const inputClass =
  "border border-[#3a4480] p-2 rounded bg-white w-full focus:outline-none focus:ring-2 focus:ring-[#3a4480]";

const floorText = (n: number) => (n === 0 ? "Ground floor" : `Floor ${n}`);

/** Gives a registered guest a room and bed. Beds held by students or other staying guests are hidden. */
export default function GuestAllocateDialog({
  guest,
  changing = false,
  rooms,
  allocations,
  guests,
  onClose,
  onDone,
}: {
  guest: Guest | null;
  /** true = move a guest who is already in a bed (fixes a wrong choice). */
  changing?: boolean;
  rooms: Room[];
  allocations: Allocation[];
  guests: Guest[];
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
  }, [guest]);

  const taken = (rid: string) => [
    ...allocations.filter((a) => a.status === "active" && a.roomId === rid).map((a) => a.bedNo),
    ...guests.filter((g) => g.status === "staying" && g.roomId === rid && g.bedNo).map((g) => g.bedNo as number),
  ];
  const free = (r: Room) => Array.from({ length: r.capacity }, (_, i) => i + 1).filter((b) => !taken(r.id).includes(b));
  const fits = (r: Room) =>
    !guest?.gender || !r.blockGender || r.blockGender === "Any" ||
    (r.blockGender === "Boys" && guest.gender === "Male") ||
    (r.blockGender === "Girls" && guest.gender === "Female");

  const usable = useMemo(
    () =>
      guest
        ? rooms.filter(
            (r) => r.hostelId === guest.hostelId && r.status === "available" && r.blockStatus !== "inactive" && fits(r) && free(r).length > 0
          )
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [guest, rooms, allocations, guests]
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

  async function submit() {
    if (!guest || !picked) return toast.error("Choose a block, room and bed.");
    setBusy(true);
    try {
      await (changing ? transferGuest : allocateGuest)(guest.id, picked.id, bedNo);
      toast.success(`${guest.name} is ${changing ? "now" : ""} in ${picked.block}-${picked.number}, Bed ${bedNo}.`);
      onClose();
      onDone();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={!!guest} onClose={onClose} title={changing ? "Change bed" : guest?.status === "vacated" ? "Allocate room again" : "Allocate room"} maxWidth="lg">
      {guest && (
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Guest: <b>{guest.name}</b> · {guest.phone}
            {guest.gender ? ` · ${guest.gender}` : ""}
          </p>
          {changing && guest.roomLabel && (
            <p className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
              Currently in {guest.roomLabel}, Bed {guest.bedNo}. Pick the correct bed below.
            </p>
          )}
          {!changing && guest.status === "vacated" && (
            <p className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
              Returning guest. This starts a new stay from now.
            </p>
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
              No free bed is available{guest.gender ? ` for a ${guest.gender.toLowerCase()} guest` : ""} in this hostel.
            </p>
          )}
        </div>
      )}
      <DialogActions onCancel={onClose} onConfirm={submit} confirmLabel={changing ? "Change bed" : "Allocate room"} loading={busy} disabled={!picked} />
    </Modal>
  );
}
