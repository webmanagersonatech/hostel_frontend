"use client";
import clsx from "clsx";
import { Wrench } from "lucide-react";
import type { Allocation } from "@/app/lib/request/allocationRequest";
import type { Room } from "@/app/lib/request/roomRequest";
import type { Block } from "@/app/lib/request/blockRequest";
import { floorLabel, floorNumbers } from "@/app/lib/helpers";
import type { Student } from "@/app/lib/request/studentRequest";
import Beds from "./Beds";
import type { Guest } from "@/app/lib/request/guestRequest";
import type { Staff } from "@/app/lib/request/staffRequest";
import { occupantsOf, KIND_LABEL, KIND_STYLE, type OccupantKind } from "@/app/lib/beds";

interface Props {
  rooms: Room[];
  /** When given, every floor of every block is drawn (ground floor first created), even floors with no rooms yet. */
  blocks?: Block[];
  /** Show only AC or only Non-AC rooms. */
  typeFilter?: "all" | "AC" | "Non-AC";
  /** Show one floor only (0 = ground). */
  floorFilter?: number | null;
  allocations: Allocation[];
  students: Student[];
  /** Staff and guests who sleep in the hostel are drawn too, in their own colour. */
  staff?: Staff[];
  guests?: Guest[];
  /** detailed = list every bed with the student's name (floor map page). */
  detailed?: boolean;
}

/** Blocks > floors (top floor first, like looking at the building) > rooms > beds. */
export default function OccupancyBoard({ rooms, blocks: blockList, typeFilter = "all", floorFilter = null, allocations, students, staff = [], guests = [], detailed }: Props) {
  const active = occupantsOf(allocations, students, staff, guests);
  const counts: Record<OccupantKind, number> = { student: 0, staff: 0, guest: 0 };
  active.forEach((o) => counts[o.kind]++);

  // Group by block id. Blocks come from the block list when we have it, so empty floors/blocks still show.
  const blocks: { id: string; name: string; floors: number }[] = blockList
    ? blockList.map((b) => ({ id: b.id, name: b.name, floors: Math.max(b.floors, ...rooms.filter((r) => r.blockId === b.id).map((r) => r.floor + 1)) }))
    : Array.from(new Set(rooms.map((r) => r.blockId))).map((id) => {
      const inB = rooms.filter((r) => r.blockId === id);
      return { id, name: inB[0].block, floors: Math.max(...inB.map((r) => r.floor)) + 1 };
    });
  blocks.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

  return (
    <div>
      {detailed && (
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
      )}
      <div className={clsx("grid gap-x-10 gap-y-8", blocks.length > 1 && "lg:grid-cols-2")}>
        {blocks.map((blk) => {
          const inBlock = rooms.filter((r) => r.blockId === blk.id && (typeFilter === "all" || r.type === typeFilter));
          // Top floor first, like looking at the building; floor 0 (ground) is the bottom row.
          const floors = floorNumbers(blk.floors)
            .filter((f) => floorFilter === null || f === floorFilter)
            .sort((x, y) => y - x);
          const beds = inBlock.filter((r) => r.status === "available").reduce((n, r) => n + r.capacity, 0);
          const used = active.filter((o) => inBlock.some((r) => r.id === o.roomId)).length;
          return (
            <section key={blk.id} aria-label={blk.name}>
              <div className="mb-3 flex items-baseline justify-between">
                <h3 className="text-base font-semibold">{blk.name}</h3>
                <p className="text-sm text-gray-500">
                  <span className="font-semibold text-gray-900 tabular-nums">{used}</span> of {beds} beds occupied
                </p>
              </div>
              <div className="divide-y divide-gray-100 rounded-xl border border-gray-100">
                {floors.map((f) => (
                  <div key={f} className="grid grid-cols-[4.5rem_1fr] items-stretch gap-3 p-3">
                    <div className="flex items-center text-xs font-semibold text-gray-400">{floorLabel(f)}</div>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2.5">
                      {inBlock.filter((r) => r.floor === f).length === 0 && (
                        <p className="self-center text-xs text-gray-400">
                          {typeFilter === "all" ? "No rooms on this floor yet" : `No ${typeFilter} rooms on this floor`}
                        </p>
                      )}
                      {inBlock
                        .filter((r) => r.floor === f)
                        .map((r) => {
                          const here = active.filter((o) => o.roomId === r.id);
                          const maint = r.status === "maintenance";

                          return (
                            <div
                              key={r.id}
                              title={
                                here.map((o) => `Bed ${o.bedNo}: ${o.name} (${KIND_LABEL[o.kind]})`).join("\n") ||
                                (maint ? "Under maintenance" : "Empty")
                              }
                              className={clsx(
                                "rounded-xl border p-3 transition",
                                maint
                                  ? "border-dashed border-gray-300 bg-gray-50"
                                  : here.length === r.capacity
                                    ? "border-blue-300 bg-blue-50"
                                    : "border-gray-200 bg-white"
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
                              {maint ? (
                                <div className="mt-3 space-y-1">
                                  {/* <p className="flex items-center gap-1.5 text-xs text-gray-500">
                                    <Wrench className="h-3.5 w-3.5" /> Under maintenance
                                  </p> */}
                                  {r.maintenanceReason && (
                                    <p className="text-sm font-bold text-gray-700 break-words">{r.maintenanceReason}</p>
                                  )}
                                </div>
                              ) : detailed ? (
                                <ul className="mt-3 space-y-1.5">
                                  {Array.from({ length: r.capacity }, (_, i) => i + 1).map((n) => {
                                    const a = here.find((x) => x.bedNo === n);
                                    return (
                                      <li key={n} className="flex items-center gap-2 text-sm">
                                        <span className={clsx("bed", a && KIND_STYLE[a.kind].bed)} />
                                        <span className={a ? "truncate font-medium" : "text-gray-400"}>
                                          {a ? a.name : "Vacant"}
                                        </span>
                                        {a && (
                                          <span className={clsx("ml-auto shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase", KIND_STYLE[a.kind].tag)}>
                                            {KIND_LABEL[a.kind]}
                                          </span>
                                        )}
                                      </li>
                                    );
                                  })}
                                </ul>
                              ) : (
                                <div className="mt-3 flex items-center justify-between">
                                  <Beds total={r.capacity} used={here.length} />
                                  <span className="text-xs tabular-nums text-gray-500">
                                    {here.length}/{r.capacity}
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
