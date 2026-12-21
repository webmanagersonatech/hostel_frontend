"use client";
import clsx from "clsx";
import { useLayoutEffect, useRef, useState } from "react";
import ViewDialog from "@/components/ViewDialog";
import Modal from "@/components/Modal";
import { useDragAutoScroll } from "@/app/lib/useDragAutoScroll";
import { transferBed } from "@/app/lib/request/allocationRequest";
import type { FloorMapData, FloorMapRoom, FloorMapBed } from "@/app/lib/request/roomRequest";
import { floorLabel } from "@/app/lib/helpers";
import { KIND_LABEL, KIND_STYLE, type OccupantKind } from "@/app/lib/beds";

/**
 * Draws a floor map that the backend already built:
 * blocks > floors (top floor first) > rooms > beds, each bed with who is in it.
 * Nothing is searched, grouped or counted here.
 */
type Spot = { room: FloorMapRoom; bed: FloorMapBed; block: string };
type Move = { from: Spot; to: Spot };

/** "Boys" or "Girls" for the student in this bed; null if it can't be told. */
function studentGroup(bed: FloorMapBed, blockGender?: string): "Boys" | "Girls" | null {
  const details = Object.entries(bed.occupant?.details ?? {});
  const gender = details.find(([key]) => key.toLowerCase() === "gender")?.[1];
  if (gender === "Male") return "Boys";
  if (gender === "Female") return "Girls";
  // No gender on the student: go by the block they are in now.
  return blockGender === "Boys" || blockGender === "Girls" ? blockGender : null;
}

export default function FloorMapBoard({
  data,
  emptyText = "No rooms on this floor",
  onTransferred,
}: {
  data: FloorMapData;
  emptyText?: string;
  /** Called after a drag-and-drop transfer succeeds, so the page can reload the map. */
  onTransferred?: () => void | Promise<void>;
}) {
  const { blocks, counts } = data;
  const [drag, setDrag] = useState<Spot | null>(null); // student being dragged
  const [overKey, setOverKey] = useState<string | null>(null);
  const [move, setMove] = useState<Move | null>(null); // waiting for confirmation
  const [moving, setMoving] = useState(false);
  const [moveError, setMoveError] = useState("");
  const [notice, setNotice] = useState("");
  useDragAutoScroll(!!drag);

  // While dragging, only the blocks this student can move to are shown.
  const group = drag ? studentGroup(drag.bed, blocks.find((x) => x.name === drag.block)?.gender) : null;
  const shownBlocks = group
    ? blocks.filter((x) => x.name === drag?.block || !x.gender || x.gender === "Any" || x.gender === group)
    : blocks;

  // Hiding or showing blocks moves the page: keep the dragged name at the same place on screen.
  const anchor = useRef<{ el: HTMLElement; top: number } | null>(null);
  const holdPosition = (el: HTMLElement) => { anchor.current = { el, top: el.getBoundingClientRect().top }; };
  useLayoutEffect(() => {
    const a = anchor.current;
    anchor.current = null;
    if (a?.el.isConnected) window.scrollBy(0, a.el.getBoundingClientRect().top - a.top);
  }, [drag]);

  /** A vacant bed in an available student room can receive a dragged student. */
  const canDrop = (r: FloorMapRoom, b: FloorMapBed) =>
    !!drag && !b.occupant && r.status !== "maintenance" && (r.occupantType || "student") === "student" && !(drag.room.id === r.id && drag.bed.bedNo === b.bedNo);

  const endDrag = () => { setDrag(null); setOverKey(null); };

  const confirmMove = async () => {
    if (!move?.from.bed.occupant?.allocationId) return;
    setMoving(true);
    setMoveError("");
    try {
      await transferBed(move.from.bed.occupant.allocationId, move.to.room.id, move.to.bed.bedNo);
      setNotice(`${move.from.bed.occupant.name} moved to room ${move.to.room.number}, bed ${move.to.bed.bedNo}.`);
      setMove(null);
      await onTransferred?.();
      setTimeout(() => setNotice(""), 4000);
    } catch (e: any) {
      setMoveError(e.message || "Could not transfer the student.");
    } finally {
      setMoving(false);
    }
  };
  const [view, setView] = useState<{ room: FloorMapRoom; bed: FloorMapBed; block: string } | null>(null);
  const occ = view?.bed.occupant;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm" aria-label="Legend">
        {(["student", "staff", "guest"] as OccupantKind[]).map((k) => (
          <span key={k} className="flex items-center gap-2">
            <span className={clsx("bed", KIND_STYLE[k].bed)} />
            <b>{KIND_LABEL[k]}</b>
            <span className="text-gray-500">{counts[k]}</span>
          </span>
        ))}
        <span className="flex items-center gap-2 text-gray-500"><span className="bed" /> Vacant</span>
      </div>

      <p className="mb-4 text-xs text-gray-500">
        {group ? `Showing ${group.toLowerCase()}' blocks only. Drop on a vacant bed.` : "Tip: drag a student onto a vacant bed to transfer them."}
      </p>
      {notice && <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">{notice}</p>}

      <div className={clsx("grid gap-x-10 gap-y-8", blocks.length > 1 && "lg:grid-cols-2")}>
        {shownBlocks.map((blk) => (
          <section key={blk.id} aria-label={blk.name}>
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="text-base font-semibold">{blk.name}</h3>
              <p className="text-sm text-gray-500">
                <span className="font-semibold text-gray-900 tabular-nums">{blk.occupiedBeds}</span> of {blk.totalBeds} beds occupied
              </p>
            </div>
            <div className="divide-y divide-gray-100 rounded-xl border border-gray-100">
              {blk.floors.length === 0 && <p className="p-4 text-xs text-gray-400">Nothing matches here.</p>}
              {blk.floors.map((fl) => (
                <div key={fl.floor} className="grid grid-cols-[4.5rem_1fr] items-stretch gap-3 p-3">
                  <div className="flex items-center text-xs font-semibold text-gray-400">{floorLabel(fl.floor)}</div>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2.5">
                    {fl.rooms.length === 0 && <p className="self-center text-xs text-gray-400">{emptyText}</p>}
                    {fl.rooms.map((r) => {
                      const maint = r.status === "maintenance";
                      const full = (r.occupied ?? 0) === r.capacity;
                      return (
                        <div
                          key={r.id}
                          title={
                            r.beds
                              .filter((b) => b.occupant)
                              .map((b) => `Bed ${b.bedNo}: ${b.occupant!.name} (${KIND_LABEL[b.occupant!.kind]})`)
                              .join("\n") || (maint ? "Under maintenance" : "Empty")
                          }
                          className={clsx(
                            "rounded-xl border p-3 transition",
                            maint ? "border-dashed border-gray-300 bg-gray-50" : full ? "border-blue-300 bg-blue-50" : "border-gray-200 bg-white"
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-lg font-semibold leading-none">{r.number}</span>
                            <span
                              className={clsx(
                                "rounded px-1.5 py-0.5 text-[11px] font-semibold",
                                r.type === "AC" ? "bg-sky-100 text-sky-700" : "bg-gray-100 text-gray-600"
                              )}
                            >
                              {r.type}
                            </span>
                          </div>
                          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">{r.occupantType} room</p>
                          {maint ? (
                            <div className="mt-3 space-y-1">
                              {r.maintenanceReason && <p className="text-sm font-bold text-gray-700 break-words">{r.maintenanceReason}</p>}
                            </div>
                          ) : (
                            <ul className="mt-3 space-y-1.5">
                              {r.beds.map((b) => (
                                <li
                                  key={b.bedNo}
                                  onDragOver={(e) => {
                                    if (!canDrop(r, b)) return;
                                    e.preventDefault();
                                    e.dataTransfer.dropEffect = "move";
                                    setOverKey(`${r.id}:${b.bedNo}`);
                                  }}
                                  onDragLeave={() => setOverKey((k) => (k === `${r.id}:${b.bedNo}` ? null : k))}
                                  onDrop={(e) => {
                                    if (!canDrop(r, b) || !drag) return;
                                    e.preventDefault();
                                    setMoveError("");
                                    setMove({ from: drag, to: { room: r, bed: b, block: blk.name } });
                                    endDrag();
                                  }}
                                  className={clsx(
                                    "flex items-center gap-2 rounded text-sm transition",
                                    canDrop(r, b) && "-mx-1 border border-dashed border-green-400 bg-green-50 px-1 py-0.5",
                                    overKey === `${r.id}:${b.bedNo}` && "border-solid bg-green-100 ring-2 ring-green-400"
                                  )}
                                >
                                  <span className={clsx("bed", b.occupant && KIND_STYLE[b.occupant.kind].bed)} />
                                  {b.occupant ? (
                                    <button
                                      type="button"
                                      draggable={b.occupant.kind === "student" && !!b.occupant.allocationId}
                                      onDragStart={(e) => {
                                        e.dataTransfer.effectAllowed = "move";
                                        e.dataTransfer.setData("text/plain", b.occupant!.name);
                                        const el = e.currentTarget;
                                        // Wait a tick: changing the page inside dragstart can cancel the drag in Chrome.
                                        setTimeout(() => {
                                          holdPosition(el);
                                          setDrag({ room: r, bed: b, block: blk.name });
                                        }, 0);
                                      }}
                                      onDragEnd={(e) => {
                                        holdPosition(e.currentTarget);
                                        endDrag();
                                      }}
                                      onClick={() => setView({ room: r, bed: b, block: blk.name })}
                                      className={clsx(
                                        "truncate text-left font-medium text-blue-700 hover:underline focus:outline-none focus:ring-2 focus:ring-blue-300 rounded",
                                        b.occupant.kind === "student" && b.occupant.allocationId && "cursor-grab active:cursor-grabbing",
                                        drag?.room.id === r.id && drag.bed.bedNo === b.bedNo && "opacity-40"
                                      )}
                                      title={b.occupant.kind === "student" ? "Click for details, drag to transfer" : "View details"}
                                    >
                                      {b.occupant.name}
                                    </button>
                                  ) : (
                                    <span className="text-gray-400">Vacant</span>
                                  )}
                                  {b.occupant && (
                                    <span className={clsx("ml-auto shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase", KIND_STYLE[b.occupant.kind].tag)}>
                                      {KIND_LABEL[b.occupant.kind]}
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      <Modal open={!!move} title="Transfer student" onClose={() => !moving && setMove(null)}>
        {move && (
          <div className="p-6">
            <p className="text-sm text-gray-700">
              Move <b>{move.from.bed.occupant?.name}</b> to a new bed?
            </p>
            <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-sm">
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-gray-400">From</p>
                <p className="font-semibold">{move.from.block} · {floorLabel(move.from.room.floor)}</p>
                <p>Room {move.from.room.number}, Bed {move.from.bed.bedNo}</p>
              </div>
              <span className="text-gray-400">→</span>
              <div className="rounded-lg border border-green-300 bg-green-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-green-600">To</p>
                <p className="font-semibold">{move.to.block} · {floorLabel(move.to.room.floor)}</p>
                <p>Room {move.to.room.number}, Bed {move.to.bed.bedNo}</p>
              </div>
            </div>
            {moveError && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{moveError}</p>}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setMove(null)} disabled={moving} className="rounded-lg border border-gray-300 px-5 py-2 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50">
                Cancel
              </button>
              <button type="button" onClick={confirmMove} disabled={moving} className="rounded-lg bg-gradient-to-b from-green-600 to-green-700 px-5 py-2 text-sm font-medium text-white shadow-sm hover:from-green-700 hover:to-green-800 disabled:opacity-60">
                {moving ? "Transferring..." : "Confirm transfer"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ViewDialog
        open={!!view}
        title={occ ? `${KIND_LABEL[occ.kind]} details` : "Details"}
        showCopyButton={false}
        onClose={() => setView(null)}
        data={
          view && occ
            ? {
                name: occ.name,
                type: KIND_LABEL[occ.kind],
                block: view.block,
                floor: floorLabel(view.room.floor),
                room: view.room.number,
                bed: `Bed ${view.bed.bedNo}`,
                ...(occ.details ?? {}),
              }
            : null
        }
      />
    </div>
  );
}
