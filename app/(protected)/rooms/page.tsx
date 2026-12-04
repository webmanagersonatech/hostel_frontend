"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  BedDouble,
  Layers,
  Settings,
  Search,
  FileDown,
  Plus,
  X,
} from "lucide-react";
import { toast } from "react-toastify";
import { listBlocks, type Block } from "@/app/lib/request/blockRequest";
import { listActiveHostels, type HostelOption } from "@/app/lib/request/hostelRequest";
import { useUser, seesAllHostels, usePerm } from "@/app/lib/auth";
import { listRooms, listRoomsPage, listSharing, sharingLabel, deleteRoom, ROOM_FOR_LABEL, type Room, type RoomFor } from "@/app/lib/request/roomRequest";
import { floorLabel, PAGE_SIZE } from "@/app/lib/helpers";
import { useDebounce } from "@/app/lib/useDebounce";
import {
  DataTable,
  columnOptionsOf,
  initialVisibility,
  toColumns,
  toExportRows,
  type Column,
  type FieldDef,
} from "@/components/Tablecomponents";
import ConfirmDialog from "@/components/ConfirmDialog";
import ExportModal from "@/components/ExportModal";
import ColumnCustomizeDialog from "@/components/ColumnCustomizeDialog";
import BulkRoomsDialog from "@/components/BulkRoomsDialog";
import Beds from "@/components/Beds";
import Tabs from "@/components/Tabs";
import RowActions from "@/components/RowActions";
import StatusBadge from "@/components/StatusBadge";
import ErrorBox from "@/components/ErrorBox";

type Kind = "all" | RoomFor;
const TABS: { id: Kind; label: string }[] = [
  { id: "all", label: "All rooms" },
  { id: "student", label: "Student rooms" },
  { id: "staff", label: "Staff rooms" },
  { id: "guest", label: "Guest rooms" },
];

const selectCls =
  "w-full h-10 bg-white border border-gray-200 text-sm text-gray-700 rounded-lg px-3 focus:outline-none focus:ring-2 focus:ring-[#3a4480] focus:border-[#3a4480] transition cursor-pointer";

const chipCls =
  "bg-gray-50 text-gray-700 border border-gray-200 px-2.5 py-1 rounded-full text-xs";

export default function RoomsPage() {
  const user = useUser();
  const perm = usePerm("rooms");
  const isSuper = seesAllHostels(user);
  const [hostels, setHostels] = useState<HostelOption[]>([]);
  const [hostelFilter, setHostelFilter] = useState("all");
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [rows, setRows] = useState<Room[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected] = useState<Room | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [exportRows, setExportRows] = useState<Room[]>([]);
  const [exporting, setExporting] = useState(false);
  const [kind, setKind] = useState<Kind>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [blockFilter, setBlockFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [floorFilter, setFloorFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sharingFilter, setSharingFilter] = useState("all");
  const [sharingSizes, setSharingSizes] = useState<number[]>([]);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  // The server searches, so wait until typing pauses before asking it.
  const search = useDebounce(searchTerm.trim(), 350);
  const latest = useRef(0);

  const maxFloors = Math.max(1, ...blocks.map((b) => b.floors), ...rows.map((r) => r.floor + 1));
  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setCurrentPage(1);
  };

  const used = (r: Room) => r.occupied ?? 0;

  /** Filters shared by the table and the export. */
  const filterParams = (): Record<string, string> => {
    const p: Record<string, string> = {};
    if (kind !== "all") p.occupantType = kind;
    if (isSuper && hostelFilter !== "all") p.hostelId = hostelFilter;
    if (search) p.search = search;
    if (blockFilter !== "all") p.blockId = blockFilter;
    if (typeFilter !== "all") p.type = typeFilter;
    if (floorFilter !== "all") p.floor = floorFilter;
    if (statusFilter !== "all") p.status = statusFilter;
    if (sharingFilter !== "all") p.capacity = sharingFilter;
    return p;
  };

  const fields: FieldDef<Room>[] = [
    { key: "room", label: "Room", value: (r) => `${r.block} – ${r.number}`, render: (r) => <span className="font-semibold">{r.block} – {r.number}</span> },
    ...(isSuper ? [{ key: "hostel", label: "Hostel", value: (r: Room) => r.hostelName || r.hostelId || "–" } as FieldDef<Room>] : []),
    { key: "for", label: "For", value: (r) => ROOM_FOR_LABEL[r.occupantType] ?? r.occupantType },
    { key: "floor", label: "Floor", value: (r) => floorLabel(r.floor) },
    {
      key: "type",
      label: "Type",
      value: (r) => r.type,
      render: (r) => (
        <span
          className={`rounded px-2 py-0.5 text-xs font-semibold ${
            r.type === "AC" ? "bg-sky-100 text-sky-700" : "bg-gray-100 text-gray-600"
          }`}
        >
          {r.type}
        </span>
      ),
    },
    {
      key: "beds",
      label: "Beds",
      value: (r) => `${used(r)}/${r.capacity}`,
      render: (r) => (
        <div className="flex items-center gap-2">
          <Beds total={r.capacity} used={used(r)} />
          <span className="text-xs text-gray-500">{used(r)}/{r.capacity}</span>
        </div>
      ),
    },
    { key: "vacant", label: "Vacant", value: (r) => r.vacant ?? Math.max(0, r.capacity - used(r)) },
    { key: "status", label: "Status", value: (r) => r.status, render: (r) => <StatusBadge>{r.status}</StatusBadge> },
  ];
  const [columnVisibility, setColumnVisibility] = useState(initialVisibility(fields));

  /** Ask the server for ONE page of rooms. */
  const fetchPage = async () => {
    const mine = ++latest.current;
    setLoading(true);
    setError("");
    try {
      const res = await listRoomsPage({ ...filterParams(), page: currentPage, limit: PAGE_SIZE });
      if (mine !== latest.current) return; // a newer request is already on its way
      setRows(res.data);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      // deleted the last row of the last page? step back
      if (res.page > res.totalPages) setCurrentPage(res.totalPages);
    } catch (e: any) {
      if (mine !== latest.current) return;
      setError(e.message || "Failed to fetch rooms.");
    } finally {
      if (mine === latest.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (isSuper) listActiveHostels().then(setHostels).catch(() => {});
  }, [isSuper]);

  // Blocks and sharing sizes follow the chosen hostel.
  useEffect(() => {
    const params = isSuper && hostelFilter !== "all" ? { hostelId: hostelFilter } : undefined;
    listBlocks(params).then(setBlocks).catch(() => {});
    listSharing(params).then(setSharingSizes);
  }, [hostelFilter, isSuper]);

  useEffect(() => {
    fetchPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, search, hostelFilter, blockFilter, typeFilter, floorFilter, statusFilter, sharingFilter, currentPage]);

  const openExport = async () => {
    setOpen(true);
    setExporting(true);
    try {
      setExportRows(await listRooms(filterParams())); // every match, not only this page
    } catch (e: any) {
      toast.error(e.message || "Could not load rooms to export.");
      setExportRows(rows);
    } finally {
      setExporting(false);
    }
  };

  const confirmAction = async () => {
    if (!selected) return;
    const loadingId = toast.loading("Deleting room...");
    try {
      await deleteRoom(selected.id);
      toast.success("Room deleted successfully");
      await fetchPage();
    } catch (e: any) {
      toast.error(e.message || "Something went wrong. Please try again");
    } finally {
      toast.dismiss(loadingId);
      setConfirmOpen(false);
      setSelected(null);
    }
  };

  const columns = [
    ...toColumns(fields, columnVisibility),
    {
      header: "Action",
      render: (r: Room) => (
        <RowActions
          module="rooms"
          editHref={`/rooms/editroom?id=${r.id}`}
          onDelete={() => {
            setSelected(r);
            setConfirmOpen(true);
          }}
          canDelete={used(r) === 0}
          deleteDisabledTitle="Rooms with people in them can't be deleted. Vacate or transfer them first."
        />
      ),
    },
  ] as Column<Room>[];

  const hasActiveFilters =
    !!search ||
    (isSuper && hostelFilter !== "all") ||
    blockFilter !== "all" ||
    floorFilter !== "all" ||
    typeFilter !== "all" ||
    sharingFilter !== "all" ||
    statusFilter !== "all";

  const clearFilters = () => {
    setSearchTerm("");
    setHostelFilter("all");
    setBlockFilter("all");
    setFloorFilter("all");
    setTypeFilter("all");
    setSharingFilter("all");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  return (
    <div className="p-4 sm:p-6 space-y-5">
      {/* ================= HEADER ================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Title */}
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-blue-50">
            <BedDouble className="w-5 h-5 text-blue-700" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold leading-tight">Rooms</h1>
            <p className="text-sm text-gray-500">
              Rooms, beds and how full each one is.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCustomizeOpen(true)}
            className="flex items-center justify-center gap-1.5 h-10 bg-gradient-to-b from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white px-4 text-sm font-medium rounded-lg transition"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Customize Columns</span>
          </button>

          {perm.create && <button
            type="button"
            onClick={() => setBulkOpen(true)}
            disabled={blocks.length === 0}
            className="flex items-center justify-center gap-1.5 h-10 px-4 text-sm font-medium rounded-lg border border-blue-600 text-blue-700 hover:bg-blue-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Layers className="w-4 h-4" />
            <span className="hidden sm:inline">Add Many Rooms</span>
          </button>}

          {perm.create && <Link
            href="/rooms/addroom"
            className="flex items-center justify-center gap-1.5 h-10 bg-green-700 hover:bg-green-800 text-white px-4 text-sm font-medium rounded-lg transition"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Room</span>
          </Link>}

          <button
            type="button"
            onClick={openExport}
            className="flex items-center justify-center gap-1.5 h-10 bg-green-700 hover:bg-green-800 text-white px-4 text-sm font-medium rounded-lg transition"
          >
            <FileDown className="w-4 h-4" />
            <span className="hidden sm:inline">Export</span>
          </button>
        </div>
      </div>

      {/* ================= TABS ================= */}
      <Tabs
        tabs={TABS}
        value={kind}
        onChange={(t) => {
          setKind(t);
          setCurrentPage(1);
        }}
      />

      {/* ================= SEARCH & FILTERS ================= */}
      <div className="w-full bg-white border border-gray-200 rounded-xl p-4 shadow-sm space-y-4">
        {/* Search */}
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          <input
            type="text"
            placeholder={kind === "all" ? "Search rooms..." : `Search ${ROOM_FOR_LABEL[kind].toLowerCase()}s...`}
            value={searchTerm}
            onChange={(e) => reset(setSearchTerm)(e.target.value)}
            className="w-full h-10 pl-9 pr-3 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480] focus:border-[#3a4480] transition"
          />
        </div>

        {/* Filters grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {isSuper && (
            <select
              aria-label="Hostel"
              value={hostelFilter}
              onChange={(e) => {
                reset(setHostelFilter)(e.target.value);
                setBlockFilter("all");
                setFloorFilter("all");
                setSharingFilter("all");
              }}
              className={selectCls}
            >
              <option value="all">All hostels</option>
              {hostels.map((h) => (
                <option key={h.hostelId} value={h.hostelId}>
                  {h.name}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Block"
            value={blockFilter}
            onChange={(e) => reset(setBlockFilter)(e.target.value)}
            className={selectCls}
          >
            <option value="all">All blocks</option>
            {blocks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Floor"
            value={floorFilter}
            onChange={(e) => reset(setFloorFilter)(e.target.value)}
            className={selectCls}
          >
            <option value="all">All floors</option>
            {Array.from({ length: maxFloors }, (_, n) => (
              <option key={n} value={String(n)}>
                {floorLabel(n)}
              </option>
            ))}
          </select>

          <select
            aria-label="Room type"
            value={typeFilter}
            onChange={(e) => reset(setTypeFilter)(e.target.value)}
            className={selectCls}
          >
            <option value="all">AC & Non-AC</option>
            <option value="AC">AC</option>
            <option value="Non-AC">Non-AC</option>
          </select>

          <select
            aria-label="Sharing"
            value={sharingFilter}
            onChange={(e) => reset(setSharingFilter)(e.target.value)}
            className={selectCls}
          >
            <option value="all">All sharing</option>
            {sharingSizes.map((n) => (
              <option key={n} value={String(n)}>
                {sharingLabel(n)}
              </option>
            ))}
          </select>

          <select
            aria-label="Room status"
            value={statusFilter}
            onChange={(e) => reset(setStatusFilter)(e.target.value)}
            className={selectCls}
          >
            <option value="all">All statuses</option>
            <option value="available">Available</option>
            <option value="maintenance">Under maintenance</option>
          </select>
        </div>

        {/* Active filters summary */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-100">
            {search && (
              <span className="bg-blue-50 text-blue-700 border border-blue-100 px-2.5 py-1 rounded-full text-xs">
                Search: {search}
              </span>
            )}

            {isSuper && hostelFilter !== "all" && (
              <span className={chipCls}>
                Hostel: {hostels.find((h) => h.hostelId === hostelFilter)?.name}
              </span>
            )}

            {blockFilter !== "all" && (
              <span className={chipCls}>
                Block: {blocks.find((b) => b.id === blockFilter)?.name}
              </span>
            )}

            {floorFilter !== "all" && (
              <span className={chipCls}>
                Floor: {floorLabel(Number(floorFilter))}
              </span>
            )}

            {typeFilter !== "all" && (
              <span className={chipCls}>Type: {typeFilter}</span>
            )}

            {sharingFilter !== "all" && (
              <span className={chipCls}>
                Sharing: {sharingLabel(Number(sharingFilter))}
              </span>
            )}

            {statusFilter !== "all" && (
              <span className={chipCls}>
                Status: {statusFilter === "available" ? "Available" : "Under maintenance"}
              </span>
            )}

            <button
              type="button"
              onClick={clearFilters}
              className="ml-auto flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
            >
              <X className="w-3.5 h-3.5" />
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* ================= ERROR ================= */}
      {error && <ErrorBox message={error} onRetry={fetchPage} />}

      {/* ================= TABLE ================= */}
      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        totalEntries={total}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />

      {/* ================= DIALOGS ================= */}
      <BulkRoomsDialog open={bulkOpen} blocks={blocks} onClose={() => setBulkOpen(false)} onDone={fetchPage} />

      <ColumnCustomizeDialog
        open={customizeOpen}
        title="Customize Room Columns"
        columns={columnOptionsOf(fields)}
        selected={columnVisibility}
        onChange={(updated) => setColumnVisibility((prev) => ({ ...prev, ...updated }))}
        onClose={() => setCustomizeOpen(false)}
      />

      <ConfirmDialog
        open={confirmOpen}
        title="Delete Room"
        message={`Are you sure you want to delete room "${selected?.block} – ${selected?.number}"?`}
        onConfirm={confirmAction}
        onCancel={() => setConfirmOpen(false)}
      />

      <ExportModal
        open={open}
        title={kind === "all" ? "All rooms" : ROOM_FOR_LABEL[kind] + "s"}
        loading={exporting}
        onClose={() => setOpen(false)}
        data={toExportRows(exportRows, fields, columnVisibility)}
      />
    </div>
  );
}