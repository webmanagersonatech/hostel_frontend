"use client";

import { useState, useEffect, useRef } from "react";
import { Map, Search, FileDown } from "lucide-react";
import { getFloorMap, listSharing, sharingLabel, type FloorMapData } from "@/app/lib/request/roomRequest";
import { listBlocks, type Block } from "@/app/lib/request/blockRequest";
import { floorLabel } from "@/app/lib/helpers";
import { useDebounce } from "@/app/lib/useDebounce";
import { listActiveHostels, type HostelOption } from "@/app/lib/request/hostelRequest";
import { useUser, seesAllHostels } from "@/app/lib/auth";
import { KIND_LABEL } from "@/app/lib/beds";
import ExportModal from "@/components/ExportModal";
import FloorMapBoard from "@/components/FloorMapBoard";
import Tabs from "@/components/Tabs";
import PageTitle from "@/components/PageTitle";
import Spinner from "@/components/Spinner";
import ErrorBox from "@/components/ErrorBox";

const selectClass =
  "px-4 py-2.5 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#3a4480] bg-white w-full sm:w-auto min-w-[140px]";

type Kind = "all" | "student" | "staff" | "guest";
const TABS: { id: Kind; label: string }[] = [
  { id: "all", label: "All rooms" },
  { id: "student", label: "Student rooms" },
  { id: "staff", label: "Staff rooms" },
  { id: "guest", label: "Guest rooms" },
];

export default function FloorMapPage() {
  const user = useUser();
  const isSuper = seesAllHostels(user);
  const [hostels, setHostels] = useState<HostelOption[]>([]);
  const [hostelFilter, setHostelFilter] = useState("all");
  const [exportOpen, setExportOpen] = useState(false);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [data, setData] = useState<FloorMapData | null>(null);
  const [kind, setKind] = useState<Kind>("all");
  const [blockFilter, setBlockFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "AC" | "Non-AC">("all");
  const [floorFilter, setFloorFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "available" | "maintenance">("all");
  const [sharingFilter, setSharingFilter] = useState("all");
  const [sharingSizes, setSharingSizes] = useState<number[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const search = useDebounce(searchTerm.trim(), 350);
  const latest = useRef(0);

  // Everything (filters, search, the map itself) comes from the backend.
  const fetchMap = async () => {
    const mine = ++latest.current;
    setLoading(true);
    setError("");
    try {
      const params: Record<string, string> = {};
      if (kind !== "all") params.occupantType = kind;
      if (isSuper && hostelFilter !== "all") params.hostelId = hostelFilter;
      if (blockFilter !== "all") params.blockId = blockFilter;
      if (typeFilter !== "all") params.type = typeFilter;
      if (floorFilter !== "all") params.floor = floorFilter;
      if (statusFilter !== "all") params.status = statusFilter;
      if (sharingFilter !== "all") params.capacity = sharingFilter;
      if (search) params.search = search;
      const d = await getFloorMap(params);
      if (mine === latest.current) setData(d);
    } catch (e: any) {
      if (mine === latest.current) setError(e.message || "Failed to load the floor map.");
    } finally {
      if (mine === latest.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (isSuper) listActiveHostels().then(setHostels).catch(() => {});
  }, [isSuper]);

  // Blocks and sharing sizes follow the chosen hostel.
  useEffect(() => {
    const p = isSuper && hostelFilter !== "all" ? { hostelId: hostelFilter } : undefined;
    listBlocks(p).then(setBlocks).catch(() => {});
    listSharing(p).then(setSharingSizes);
  }, [hostelFilter, isSuper]);

  useEffect(() => {
    fetchMap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, hostelFilter, blockFilter, typeFilter, floorFilter, statusFilter, sharingFilter, search]);

  /** One row per bed, exactly what the map is showing right now. */
  const exportRows = (data?.blocks ?? []).flatMap((blk) =>
    blk.floors.flatMap((fl) =>
      fl.rooms.flatMap((r) =>
        (r.status === "maintenance" ? [null] : r.beds).map((b) => ({
          ...(isSuper ? { Hostel: blk.hostelName || blk.hostelId || "–" } : {}),
          Block: blk.name,
          Floor: floorLabel(fl.floor),
          Room: r.number,
          Type: r.type,
          "Room for": r.occupantType,
          "Room status": r.status === "maintenance" ? `Maintenance${r.maintenanceReason ? ` (${r.maintenanceReason})` : ""}` : "Available",
          Capacity: r.capacity,
          Bed: b ? `Bed ${b.bedNo}` : "–",
          Occupant: b?.occupant ? b.occupant.name : b ? "Vacant" : "–",
          "Occupant type": b?.occupant ? KIND_LABEL[b.occupant.kind] : "–",
        }))
      )
    )
  );

  const shownBlocks = blockFilter === "all" ? blocks : blocks.filter((b) => b.id === blockFilter);
  const maxFloors = Math.max(1, ...shownBlocks.map((b) => b.floors));

  return (
    <div className="p-6 space-y-6">
      <PageTitle icon={Map} title="Floor Map" subtitle="Every block, floor and bed. Students, staff and guests are shown in different colours." />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Tabs tabs={TABS} value={kind} onChange={setKind} />
        </div>
        <button
          type="button"
          onClick={() => setExportOpen(true)}
          disabled={!data || exportRows.length === 0}
          className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-b from-green-600 to-green-700 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:from-green-700 hover:to-green-800 disabled:opacity-50"
        >
          <FileDown className="h-4 w-4" />
          Export
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search room, block..."
            aria-label="Search rooms"
            className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-9 pr-3 text-sm focus:ring-2 focus:ring-[#3a4480]"
          />
        </div>
        {isSuper && (
          <select
            aria-label="Hostel"
            value={hostelFilter}
            onChange={(e) => { setHostelFilter(e.target.value); setBlockFilter("all"); setFloorFilter("all"); setSharingFilter("all"); }}
            className={selectClass}
          >
            <option value="all">All hostels</option>
            {hostels.map((h) => (
              <option key={h.hostelId} value={h.hostelId}>{h.name}</option>
            ))}
          </select>
        )}
        <select aria-label="Block" value={blockFilter} onChange={(e) => { setBlockFilter(e.target.value); setFloorFilter("all"); }} className={selectClass}>
          <option value="all">All blocks</option>
          {blocks.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        <select aria-label="Floor" value={floorFilter} onChange={(e) => setFloorFilter(e.target.value)} className={selectClass}>
          <option value="all">All floors</option>
          {Array.from({ length: maxFloors }, (_, n) => (
            <option key={n} value={n}>{floorLabel(n)}</option>
          ))}
        </select>
        <select aria-label="Room type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)} className={selectClass}>
          <option value="all">AC & Non-AC</option>
          <option value="AC">AC only</option>
          <option value="Non-AC">Non-AC only</option>
        </select>
        <select aria-label="Sharing" value={sharingFilter} onChange={(e) => setSharingFilter(e.target.value)} className={selectClass}>
          <option value="all">All sharing</option>
          {sharingSizes.map((n) => (
            <option key={n} value={n}>{sharingLabel(n)}</option>
          ))}
        </select>
        <select aria-label="Room status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className={selectClass}>
          <option value="all">All statuses</option>
          <option value="available">Available</option>
          <option value="maintenance">Under maintenance</option>
        </select>
      </div>

      {error ? (
        <ErrorBox message={error} onRetry={fetchMap} />
      ) : !data ? (
        <Spinner />
      ) : data.blocks.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="font-semibold">No blocks yet</p>
          <p className="mt-1 text-sm text-gray-500">Add a block on the Blocks page, then add its rooms on the Rooms page.</p>
        </div>
      ) : (
        <div className={`card p-6 transition-opacity ${loading ? "opacity-60" : ""}`}>
          <FloorMapBoard
            data={data}
            onTransferred={fetchMap}
            emptyText={
              statusFilter === "maintenance"
                ? "No rooms under maintenance on this floor"
                : kind === "all"
                ? "No rooms on this floor yet"
                : `No ${kind} rooms on this floor`
            }
          />
        </div>
      )}

      <ExportModal
        open={exportOpen}
        title={`Floor map${kind === "all" ? "" : " " + kind + " rooms"}`}
        onClose={() => setExportOpen(false)}
        data={exportRows}
      />
    </div>
  );
}
