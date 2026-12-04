"use client";
import clsx from "clsx";
import { useState } from "react";
import ViewDialog from "@/components/ViewDialog";
import type { FloorMapData, FloorMapRoom, FloorMapBed } from "@/app/lib/request/roomRequest";
import { floorLabel } from "@/app/lib/helpers";
import { KIND_LABEL, KIND_STYLE, type OccupantKind } from "@/app/lib/beds";

/**
 * Draws a floor map that the backend already built:
 * blocks > floors (top floor first) > rooms > beds, each bed with who is in it.
 * Nothing is searched, grouped or counted here.
 */
export default function FloorMapBoard({ data, emptyText = "No rooms on this floor" }: { data: FloorMapData; emptyText?: string }) {
  const { blocks, counts } = data;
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

      <div className={clsx("grid gap-x-10 gap-y-8", blocks.length > 1 && "lg:grid-cols-2")}>
        {blocks.map((blk) => (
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
                                <li key={b.bedNo} className="flex items-center gap-2 text-sm">
                                  <span className={clsx("bed", b.occupant && KIND_STYLE[b.occupant.kind].bed)} />
                                  {b.occupant ? (
                                    <button
                                      type="button"
                                      onClick={() => setView({ room: r, bed: b, block: blk.name })}
                                      className="truncate text-left font-medium text-blue-700 hover:underline focus:outline-none focus:ring-2 focus:ring-blue-300 rounded"
                                      title="View details"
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
