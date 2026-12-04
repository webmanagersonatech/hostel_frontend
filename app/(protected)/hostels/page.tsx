"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Building2,
  Settings,
  Search,
  FileDown,
  Plus,
  X,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  listHostels,
  deleteHostel,
  type Hostel,
} from "@/app/lib/request/hostelRequest";
import { paginate } from "@/app/lib/helpers";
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
import ViewDialog from "@/components/ViewDialog";
import ExportModal from "@/components/ExportModal";
import ColumnCustomizeDialog from "@/components/ColumnCustomizeDialog";
import RowActions from "@/components/RowActions";
import StatusBadge from "@/components/StatusBadge";
import ErrorBox from "@/components/ErrorBox";

const selectCls =
  "w-full h-10 bg-white border border-gray-200 text-sm text-gray-700 rounded-lg px-3 focus:outline-none focus:ring-2 focus:ring-[#3a4480] focus:border-[#3a4480] transition cursor-pointer";

const chipCls =
  "bg-gray-50 text-gray-700 border border-gray-200 px-2.5 py-1 rounded-full text-xs";

const fields: FieldDef<Hostel>[] = [
  {
    key: "name",
    label: "Hostel",
    value: (h) => h.name,
    render: (h) => (
      <div>
        <span className="font-medium">{h.name}</span>
        <p className="text-xs text-gray-500">{h.hostelId}</p>
      </div>
    ),
  },
  { key: "hostelId", label: "Hostel ID", value: (h) => h.hostelId },
  {
    key: "type",
    label: "Type",
    value: (h) => h.hostelType,
    render: (h) => <span className="capitalize">{h.hostelType || "–"}</span>,
  },
  {
    key: "location",
    label: "Location",
    value: (h) =>
      [h.location, h.state, h.country].filter(Boolean).join(", "),
  },
  {
    key: "contact",
    label: "Contact",
    value: (h) =>
      h.contactPerson || h.phoneNo
        ? `${h.contactPerson}${
            h.contactPerson && h.phoneNo ? " · " : ""
          }${h.phoneNo}`
        : "",
  },
  {
    key: "capacity",
    label: "Capacity",
    value: (h) => (h.capacity === "" ? "" : h.capacity),
  },
  {
    key: "status",
    label: "Status",
    value: (h) => h.status,
    render: (h) => <StatusBadge>{h.status}</StatusBadge>,
  },
];

export default function HostelsPage() {
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected] = useState<Hostel | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [columnVisibility, setColumnVisibility] =
    useState(initialVisibility(fields));

  /* ---------- fetch ---------- */
  const fetchHostels = async () => {
    setLoading(true);
    setError("");
    try {
      setHostels(await listHostels());
    } catch (e: any) {
      setError(e.message || "Failed to fetch hostels.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHostels();
  }, []);

  /* ---------- filtering / pagination ---------- */
  const filtered = useMemo(
    () =>
      hostels.filter((h) => {
        if (statusFilter !== "all" && h.status !== statusFilter)
          return false;
        const q = searchTerm.trim().toLowerCase();
        return (
          !q ||
          `${h.name} ${h.hostelId} ${h.location} ${h.state} ${h.country} ${h.contactPerson}`
            .toLowerCase()
            .includes(q)
        );
      }),
    [hostels, searchTerm, statusFilter]
  );
  const { rows, totalPages } = paginate(filtered, currentPage);

  /* ---------- delete ---------- */
  const handleDelete = (h: Hostel) => {
    setSelected(h);
    setConfirmOpen(true);
  };

  const confirmAction = async () => {
    if (!selected) return;
    const loadingId = toast.loading("Deleting hostel...");
    try {
      await deleteHostel(selected.id);
      toast.success("Hostel deleted successfully");
      await fetchHostels();
    } catch (e: any) {
      toast.error(e.message || "Something went wrong. Please try again");
    } finally {
      toast.dismiss(loadingId);
      setConfirmOpen(false);
      setSelected(null);
    }
  };

  /* ---------- table columns ---------- */
  const columns = [
    ...toColumns(fields, columnVisibility),
    {
      header: "Action",
      render: (h: Hostel) => (
        <RowActions
          onView={() => {
            setSelected(h);
            setViewOpen(true);
          }}
          editHref={`/hostels/edithostel?id=${h.id}`}
          onDelete={() => handleDelete(h)}
        />
      ),
    },
  ] as Column<Hostel>[];

  const hasActiveFilters = !!searchTerm.trim() || statusFilter !== "all";

  const clearFilters = () => {
    setSearchTerm("");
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
            <Building2 className="w-5 h-5 text-blue-700" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold leading-tight">Hostels</h1>
            <p className="text-sm text-gray-500">
              The hostels you run. Add users to a hostel from Users.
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

          <Link
            href="/hostels/addhostel"
            className="flex items-center justify-center gap-1.5 h-10 bg-green-700 hover:bg-green-800 text-white px-4 text-sm font-medium rounded-lg transition"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Hostel</span>
          </Link>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex items-center justify-center gap-1.5 h-10 bg-green-700 hover:bg-green-800 text-white px-4 text-sm font-medium rounded-lg transition"
          >
            <FileDown className="w-4 h-4" />
            <span className="hidden sm:inline">Export</span>
          </button>
        </div>
      </div>

      {/* ================= SEARCH & FILTERS ================= */}
      <div className="w-full bg-white border border-gray-200 rounded-xl p-4 shadow-sm space-y-4">
        {/* Search + status filter on one row */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name, location, contact..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full h-10 pl-9 pr-3 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480] focus:border-[#3a4480] transition"
            />
          </div>

          <div className="w-full sm:w-48 sm:shrink-0">
            <select
              aria-label="Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className={selectCls}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {/* Active filters summary */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-100">
            {searchTerm.trim() && (
              <span className="bg-blue-50 text-blue-700 border border-blue-100 px-2.5 py-1 rounded-full text-xs">
                Search: {searchTerm.trim()}
              </span>
            )}

            {statusFilter !== "all" && (
              <span className={chipCls}>Status: {statusFilter}</span>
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
      {error && <ErrorBox message={error} onRetry={fetchHostels} />}

      {/* ================= TABLE ================= */}
      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        totalEntries={filtered.length}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />

      {/* ================= DIALOGS ================= */}
      <ViewDialog
        open={viewOpen}
        title="Hostel Details"
        data={
          selected && {
            hostelId: selected.hostelId,
            name: selected.name,
            type: selected.hostelType,
            country: selected.country,
            state: selected.state,
            location: selected.location,
            contactPerson: selected.contactPerson,
            email: selected.email,
            phone: selected.phoneNo,
            capacity: selected.capacity,
            status: selected.status,
          }
        }
        onClose={() => setViewOpen(false)}
      />

      <ColumnCustomizeDialog
        open={customizeOpen}
        title="Customize Hostel Columns"
        columns={columnOptionsOf(fields)}
        selected={columnVisibility}
        onChange={(updated) =>
          setColumnVisibility((prev) => ({ ...prev, ...updated }))
        }
        onClose={() => setCustomizeOpen(false)}
      />

      <ConfirmDialog
        open={confirmOpen}
        title="Delete Hostel"
        message={`Are you sure you want to delete "${selected?.name}"? Users assigned to this hostel keep their login but will point to a hostel that no longer exists.`}
        onConfirm={confirmAction}
        onCancel={() => setConfirmOpen(false)}
      />

      <ExportModal
        open={open}
        title="Hostels"
        onClose={() => setOpen(false)}
        data={toExportRows(filtered, fields, columnVisibility)}
      />
    </div>
  );
}