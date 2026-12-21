"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { UserCog, Plus, BedDouble, ArrowRightLeft, LogOut } from "lucide-react";
import { toast } from "react-toastify";
import { listStaff, deleteStaff, allocateStaff, transferStaff, vacateStaff, type Staff } from "@/app/lib/request/staffRequest";
import { listRooms, type Room } from "@/app/lib/request/roomRequest";
import { listAllocations, type Allocation } from "@/app/lib/request/allocationRequest";
import { listGuests, type Guest } from "@/app/lib/request/guestRequest";
import { listStudents, type Student } from "@/app/lib/request/studentRequest";
import { occupantsOf, KIND_STYLE } from "@/app/lib/beds";
import BedPickerDialog from "@/components/BedPickerDialog";
import { fmtDate, paginate } from "@/app/lib/helpers";
import ListToolbar from "@/components/ListToolbar";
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

import PageTitle from "@/components/PageTitle";
import RowActions from "@/components/RowActions";
import StatusBadge from "@/components/StatusBadge";
import ErrorBox from "@/components/ErrorBox";

const fields: FieldDef<Staff>[] = [
  { key: "name", label: "Name", value: (s) => s.name, render: (s) => <span className="font-medium">{s.name}</span> },
  { key: "role", label: "Role", value: (s) => s.role },
  { key: "phone", label: "Phone", value: (s) => s.phone },
  { key: "gender", label: "Gender", value: (s) => s.gender },
  { key: "shift", label: "Shift", value: (s) => s.shift },
  {
    key: "bed",
    label: "Stays in hostel",
    value: (s) => (s.stays ? `${s.roomLabel} · Bed ${s.bedNo}` : "No"),
    render: (s) =>
      s.stays ? (
        <span className={`rounded px-2 py-0.5 text-xs font-semibold ${KIND_STYLE.staff.tag}`}>{s.roomLabel} · Bed {s.bedNo}</span>
      ) : (
        <span className="text-gray-400">Not staying</span>
      ),
  },
  { key: "joinDate", label: "Joined", value: (s) => (s.joinDate ? fmtDate(s.joinDate) : "") },
  { key: "status", label: "Status", value: (s) => s.status, render: (s) => <StatusBadge>{s.status}</StatusBadge> },
];

export default function StaffPage() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected] = useState<Staff | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [shiftFilter, setShiftFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [rooms, setRooms] = useState<Room[]>([]);
  const [allocs, setAllocs] = useState<Allocation[]>([]);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [bedFor, setBedFor] = useState<Staff | null>(null);
  const [changing, setChanging] = useState(false);
  const [vacating, setVacating] = useState<Staff | null>(null);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [columnVisibility, setColumnVisibility] = useState(initialVisibility(fields));

  const fetchStaff = async () => {
    setLoading(true);
    setError("");
    try {
      setStaff(await listStaff({ ...(startDate ? { startDate } : {}), ...(endDate ? { endDate } : {}) })); // joined between the start and end date (India time)
      // Beds are shared with students and guests, so load them to show only free beds.
      const [r, a, g, st] = await Promise.all([
        listRooms().catch(() => []),
        listAllocations().catch(() => []),
        listGuests().catch(() => []),
        listStudents().catch(() => []),
      ]);
      setRooms(r.filter((x) => x.occupantType === "staff")); // staff only sleep in staff rooms
      setAllocs(a);
      setGuests(g);
      setStudents(st);
    } catch (e: any) {
      setError(e.message || "Failed to fetch staff.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
    setCurrentPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate]);

  const filtered = useMemo(
    () =>
      staff.filter((s) => {
        if (shiftFilter !== "all" && s.shift !== shiftFilter) return false;
        const q = searchTerm.trim().toLowerCase();
        return !q || `${s.name} ${s.role} ${s.phone}`.toLowerCase().includes(q);
      }),
    [staff, searchTerm, shiftFilter]
  );
  const { rows, totalPages } = paginate(filtered, currentPage);

  const confirmAction = async () => {
    if (!selected) return;
    const loadingId = toast.loading("Deleting staff member...");
    try {
      await deleteStaff(selected.id);
      toast.success("Staff member deleted successfully");
      await fetchStaff();
    } catch (e: any) {
      toast.error(e.message || "Something went wrong. Please try again");
    } finally {
      toast.dismiss(loadingId);
      setConfirmOpen(false);
      setSelected(null);
    }
  };

  const doVacate = async () => {
    if (!vacating) return;
    try {
      await vacateStaff(vacating.id);
      toast.success("Bed vacated.");
      fetchStaff();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setVacating(null);
    }
  };

  const columns = [
    ...toColumns(fields, columnVisibility),
    {
      header: "Action",
      render: (s: Staff) => (
        <RowActions
          onView={() => {
            setSelected(s);
            setViewOpen(true);
          }}
          extra={
            <>
              {!s.stays && s.status === "active" && (
                <button className="row-btn" onClick={() => { setChanging(false); setBedFor(s); }}>
                  <BedDouble /> Allocate room
                </button>
              )}
              {s.stays && (
                <>
                  <button className="row-btn" onClick={() => { setChanging(true); setBedFor(s); }}>
                    <ArrowRightLeft /> Change bed
                  </button>
                  <button className="row-btn" onClick={() => setVacating(s)}>
                    <LogOut /> Vacate
                  </button>
                </>
              )}
            </>
          }
          editHref={`/staff/editstaff?id=${s.id}`}
          canDelete={!s.stays}
          deleteDisabledTitle="Vacate the bed before deleting"
          onDelete={() => {
            setSelected(s);
            setConfirmOpen(true);
          }}
        />
      ),
    },
  ] as Column<Staff>[];

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-4">
        <PageTitle icon={UserCog} title="Staff" subtitle="Onboard staff, manage shifts, and give them a bed if they stay in the hostel." />
        <Link
          href="/staff/addstaff"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg shadow-sm bg-gradient-to-b from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white whitespace-nowrap"
        >
          <Plus className="w-4 h-4" /> Add staff
        </Link>

        <ExportModal open={open} title="Staff" onClose={() => setOpen(false)} data={toExportRows(filtered, fields, columnVisibility)} />
      </div>

      <ListToolbar
        module="staff"
        searchTerm={searchTerm}
        onSearchChange={(v) => { setSearchTerm(v); setCurrentPage(1); }}
        searchPlaceholder="Search name, role, phone..."
        onExport={() => setOpen(true)}
        filters={[{ ariaLabel: "Shift", value: shiftFilter, onChange: (v) => { setShiftFilter(v); setCurrentPage(1); }, options: [{ value: "all", label: "All shifts" }, { value: "Morning", label: "Morning" }, { value: "Evening", label: "Evening" }, { value: "Night", label: "Night" }] }]}
      />

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs font-medium text-gray-500">From
          <input type="date" value={startDate} max={endDate || undefined} onChange={(e) => { setStartDate(e.target.value); }} className="h-10 px-3 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480]" />
        </label>
        <label className="flex items-center gap-2 text-xs font-medium text-gray-500">To
          <input type="date" value={endDate} min={startDate || undefined} onChange={(e) => { setEndDate(e.target.value); }} className="h-10 px-3 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480]" />
        </label>
      </div>

      {error && <ErrorBox message={error} onRetry={fetchStaff} />}

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        totalEntries={filtered.length}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />

      <ViewDialog
        open={viewOpen}
        title="Staff Details"
        data={
          selected && {
            name: selected.name,
            role: selected.role,
            phone: selected.phone,
            shift: selected.shift,
            joined: fmtDate(selected.joinDate),
            status: selected.status,
          }
        }
        onClose={() => setViewOpen(false)}
      />

      <BedPickerDialog
        person={bedFor}
        kindLabel="staff member"
        changing={changing}
        rooms={rooms}
        taken={(rid) => occupantsOf(allocs, students, staff, guests).filter((o) => o.roomId === rid).map((o) => o.bedNo)}
        submit={(rid, bed) => (changing ? transferStaff : allocateStaff)(bedFor!.id, rid, bed)}
        onClose={() => setBedFor(null)}
        onDone={fetchStaff}
      />
      <ConfirmDialog
        open={!!vacating}
        title="Vacate bed?"
        message={`${vacating?.name} will leave ${vacating?.roomLabel}, Bed ${vacating?.bedNo}. The bed becomes free.`}
        confirmLabel="Vacate"
        onConfirm={doVacate}
        onCancel={() => setVacating(null)}
      />

      <ColumnCustomizeDialog
        open={customizeOpen}
        title="Customize Staff Columns"
        columns={columnOptionsOf(fields)}
        selected={columnVisibility}
        onChange={(updated) => setColumnVisibility((prev) => ({ ...prev, ...updated }))}
        onClose={() => setCustomizeOpen(false)}
      />

      <ConfirmDialog
        open={confirmOpen}
        title="Delete Staff Member"
        message={`Are you sure you want to delete "${selected?.name}"? This can’t be undone.`}
        onConfirm={confirmAction}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
