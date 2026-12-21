"use client";

import { useState, useEffect } from "react";
import { DoorOpen, LogOut, Plus, BedDouble, Pencil, Trash2, ArrowRightLeft, Send } from "lucide-react";
import { toast } from "react-toastify";
import { listStudents, type Student } from "@/app/lib/request/studentRequest";
import { listGuests, deleteGuest, vacateGuest, allocateGuest, transferGuest, type Guest } from "@/app/lib/request/guestRequest";
import { listStaff, deleteStaff, allocateStaff, transferStaff, vacateStaff, type Staff } from "@/app/lib/request/staffRequest";
import { listRooms, type Room } from "@/app/lib/request/roomRequest";
import { listAllocations, type Allocation } from "@/app/lib/request/allocationRequest";
import { listActiveHostels, type HostelOption } from "@/app/lib/request/hostelRequest";
import { useUser, seesAllHostels } from "@/app/lib/auth";
import { occupantsOf, KIND_STYLE } from "@/app/lib/beds";
import { fmtDate, fmtTime, paginate } from "@/app/lib/helpers";
import ExportModal from "@/components/ExportModal";
import { DataTable, type Column } from "@/components/Tablecomponents";
import GuestFormDialog, { type PersonKind } from "@/components/GuestFormDialog";
import GuestLinkDialog from "@/components/GuestLinkDialog";
import BedPickerDialog from "@/components/BedPickerDialog";
import ConfirmDialog from "@/components/ConfirmDialog";
import PageTitle from "@/components/PageTitle";
import Tabs from "@/components/Tabs";
import StatusBadge from "@/components/StatusBadge";
import ErrorBox from "@/components/ErrorBox";

type Tab = "current" | "staying" | "all";
type TypeFilter = "all" | PersonKind;

/** One row of the register: either a guest or a staff member. */
interface Row {
  id: string;
  kind: PersonKind;
  name: string;
  phone: string;
  gender: "Male" | "Female" | "";
  hostelId?: string;
  hostelName?: string;
  details: string;
  roomLabel: string;
  bedNo: number | null;
  since: string;
  until?: string;
  /** in a bed right now */
  inBed: boolean;
  /** guest: left already. staff: inactive. */
  gone: boolean;
  statusNode: React.ReactNode;
  guest?: Guest;
  staff?: Staff;
}

export default function GuestsPage() {
  const user = useUser();
  const isSuper = seesAllHostels(user);
  const [students, setStudents] = useState<Student[]>([]);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [allocs, setAllocs] = useState<Allocation[]>([]);
  const [hostels, setHostels] = useState<HostelOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [tab, setTab] = useState<Tab>("current");
  const [searchTerm, setSearchTerm] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [editRow, setEditRow] = useState<Row | null>(null);
  const [bedRow, setBedRow] = useState<Row | null>(null);
  const [changing, setChanging] = useState(false);
  const [vacating, setVacating] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);

  const fetchAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [s, g, r, a] = await Promise.all([listStudents(), listGuests(), listRooms(), listAllocations()]);
      setStudents(s);
      setGuests(g);
      setRooms(r); // filtered per person below: guests > guest rooms, staff > staff rooms
      setAllocs(a);
      setStaff(await listStaff().catch(() => []));
    } catch (e: any) {
      setError(e.message || "Failed to load the register.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);
  useEffect(() => {
    if (isSuper) listActiveHostels().then(setHostels).catch(() => {});
  }, [isSuper]);

  const all: Row[] = [
    ...guests.map<Row>((g) => ({
      id: `guest:${g.id}`,
      kind: "guest",
      name: g.name,
      phone: g.phone,
      gender: g.gender,
      hostelId: g.hostelId,
      hostelName: g.hostelName,
      details: [g.studentName && `Visiting ${g.studentName}`, g.purpose, g.idProof && `${g.idProof}${g.idNumber ? ` ${g.idNumber}` : ""}`].filter(Boolean).join(" · ") || "–",
      roomLabel: g.roomLabel || "",
      bedNo: g.bedNo,
      since: g.inTime,
      until: g.outTime,
      inBed: g.status === "staying",
      gone: g.status === "vacated",
      statusNode:
        g.status === "staying" ? <StatusBadge tone="green">staying</StatusBadge>
        : g.status === "registered" ? <StatusBadge tone="amber">no room yet</StatusBadge>
        : <StatusBadge tone="gray">vacated</StatusBadge>,
      guest: g,
    })),
    ...staff.map<Row>((s) => ({
      id: `staff:${s.id}`,
      kind: "staff",
      name: s.name,
      phone: s.phone,
      gender: s.gender,
      hostelId: s.hostelId,
      hostelName: s.hostelName,
      details: `${s.role} · ${s.shift} shift`,
      roomLabel: s.roomLabel || "",
      bedNo: s.bedNo ?? null,
      since: s.joinDate,
      inBed: !!s.stays,
      gone: s.status === "inactive",
      statusNode: s.stays ? <StatusBadge tone="green">staying</StatusBadge> : s.status === "inactive" ? <StatusBadge tone="gray">inactive</StatusBadge> : <StatusBadge tone="amber">not staying</StatusBadge>,
      staff: s,
    })),
  ];

  const list = all
    .filter((r) => {
      if (typeFilter !== "all" && r.kind !== typeFilter) return false;
      if (tab === "current" && r.gone) return false;
      if (tab === "staying" && !r.inBed) return false;
      // Start / end date on the day the guest arrived or the staff member joined (India time).
      if (startDate || endDate) {
        const day = r.since ? new Date(r.since).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : "";
        if (!day || (startDate && day < startDate) || (endDate && day > endDate)) return false;
      }
      const q = searchTerm.trim().toLowerCase();
      return !q || `${r.name} ${r.phone} ${r.details} ${r.roomLabel}`.toLowerCase().includes(q);
    })
    .sort((a, b) => (b.since || "").localeCompare(a.since || ""));
  const { rows, totalPages } = paginate(list, currentPage);
  const count = (k: PersonKind) => all.filter((r) => r.kind === k && !r.gone).length;

  async function doVacate() {
    if (!vacating) return;
    try {
      if (vacating.guest) await vacateGuest(vacating.guest.id);
      else if (vacating.staff) await vacateStaff(vacating.staff.id);
      toast.success(vacating.inBed ? "Vacated. The bed is free." : "Guest checked out.");
      fetchAll();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setVacating(null);
    }
  }

  async function doDelete() {
    if (!deleting) return;
    try {
      if (deleting.guest) await deleteGuest(deleting.guest.id);
      else if (deleting.staff) await deleteStaff(deleting.staff.id);
      toast.success("Deleted.");
      fetchAll();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setDeleting(null);
    }
  }

  const columns: Column<Row>[] = [
    {
      header: "Type",
      render: (r) => (
        <span className={`rounded px-2 py-0.5 text-xs font-semibold uppercase ${KIND_STYLE[r.kind].tag}`}>{r.kind}</span>
      ),
    },
    {
      header: "Name",
      render: (r) => (
        <div>
          <p className="font-medium">{r.name}</p>
          <p className="text-xs text-gray-500">{r.phone}{r.gender ? ` · ${r.gender}` : ""}</p>
        </div>
      ),
    },
    ...(isSuper ? [{ header: "Hostel", render: (r: Row) => r.hostelName || r.hostelId }] : []),
    { header: "Details", render: (r) => r.details },
    { header: "Room / bed", render: (r) => (r.roomLabel && r.bedNo ? `${r.roomLabel} · Bed ${r.bedNo}` : "–") },
    { header: "Since", render: (r) => (r.kind === "guest" ? `${fmtDate(r.since)} ${fmtTime(r.since)}` : fmtDate(r.since)) },
    { header: "Out", render: (r) => (r.until ? `${fmtDate(r.until)} ${fmtTime(r.until)}` : "–") },
    { header: "Status", render: (r) => r.statusNode },
    {
      header: "Action",
      render: (r) => (
        <div className="flex flex-wrap items-center gap-2">
          {!r.inBed && !(r.kind === "staff" && r.gone) && (
            <button className="row-btn" onClick={() => { setChanging(false); setBedRow(r); }}>
              <BedDouble /> {r.guest?.status === "vacated" ? "Allocate again" : "Allocate room"}
            </button>
          )}
          {r.inBed && (
            <button className="row-btn" onClick={() => { setChanging(true); setBedRow(r); }}>
              <ArrowRightLeft /> Change bed
            </button>
          )}
          {(r.inBed || (r.guest && !r.gone)) && (
            <button className="row-btn" onClick={() => setVacating(r)}>
              <LogOut /> {r.inBed ? "Vacate" : "Check out"}
            </button>
          )}
          <button title="Edit" className="icon-btn icon-btn-edit" onClick={() => { setEditRow(r); setFormOpen(true); }}>
            <Pencil className="w-4 h-4" />
          </button>
          <button
            title={r.inBed ? "Vacate the bed before deleting" : "Delete"}
            className="icon-btn icon-btn-delete"
            disabled={r.inBed}
            onClick={() => setDeleting(r)}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const taken = (rid: string) => occupantsOf(allocs, students, staff, guests).filter((o) => o.roomId === rid).map((o) => o.bedNo);

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <PageTitle icon={DoorOpen} title="Guest & Staff Register" subtitle="Register guests and staff, give them a room, and vacate when they leave." />
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setLinkOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg transition-all border border-blue-600 text-blue-700 bg-white hover:bg-blue-50 whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>Guest QR / link</span>
          </button>
          <button
            onClick={() => { setEditRow(null); setFormOpen(true); }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg transition-all shadow-sm bg-gradient-to-b from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Register guest / staff</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5" role="radiogroup" aria-label="Show">
          {([["all", `All (${count("guest") + count("staff")})`], ["guest", `Guests (${count("guest")})`], ["staff", `Staff (${count("staff")})`]] as [TypeFilter, string][]).map(([id, label]) => (
            <button
              key={id}
              role="radio"
              aria-checked={typeFilter === id}
              onClick={() => { setTypeFilter(id); setCurrentPage(1); }}
              className={`rounded-md px-4 py-2 text-sm font-medium transition ${
                typeFilter === id ? (id === "staff" ? "bg-violet-600 text-white" : id === "guest" ? "bg-amber-500 text-white" : "bg-blue-600 text-white") : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          type="text"
          placeholder="Search name, phone, role or room"
          value={searchTerm}
          onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
          className="ml-auto px-4 py-2.5 text-sm border border-gray-200 rounded-lg bg-white min-w-[260px]"
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs font-medium text-gray-500">From
          <input type="date" value={startDate} max={endDate || undefined} onChange={(e) => { setStartDate(e.target.value); setCurrentPage(1); }} className="h-10 px-3 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480]" />
        </label>
        <label className="flex items-center gap-2 text-xs font-medium text-gray-500">To
          <input type="date" value={endDate} min={startDate || undefined} onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }} className="h-10 px-3 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480]" />
        </label>
      </div>
        <button
          onClick={() => setExportOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg transition-all shadow-sm bg-gradient-to-b from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white whitespace-nowrap"
        >
          Export
        </button>
      </div>
      <Tabs
        tabs={[
          { id: "current", label: "Current" },
          { id: "staying", label: "In a room" },
          { id: "all", label: "Everyone (incl. left)" },
        ]}
        value={tab}
        onChange={(t) => { setTab(t); setCurrentPage(1); }}
      />

      <ExportModal
        open={exportOpen}
        title="Guest and staff register"
        onClose={() => setExportOpen(false)}
        data={list.map((r) => ({
          Type: r.kind === "guest" ? "Guest" : "Staff",
          Name: r.name,
          Phone: r.phone,
          Gender: r.gender,
          Details: r.details,
          Room: r.roomLabel ? `${r.roomLabel}${r.bedNo ? ` / bed ${r.bedNo}` : ""}` : "",
          Since: r.since ? fmtDate(r.since) : "",
          Until: r.until ? fmtDate(r.until) : "",
          Status: r.gone ? (r.kind === "guest" ? "Vacated" : "Inactive") : r.inBed ? "Staying" : "Not in a room",
        }))}
      />

      {error && <ErrorBox message={error} onRetry={fetchAll} />}

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        totalEntries={list.length}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />

      <GuestFormDialog
        open={formOpen}
        guest={editRow?.guest ?? null}
        staffMember={editRow?.staff ?? null}
        initialKind={typeFilter === "staff" ? "staff" : "guest"}
        students={students}
        hostels={hostels}
        isSuper={isSuper}
        onClose={() => setFormOpen(false)}
        onDone={fetchAll}
      />
      <GuestLinkDialog open={linkOpen} hostels={hostels} ownHostelId={isSuper ? undefined : user?.hostelId} onClose={() => { setLinkOpen(false); fetchAll(); }} />
      <BedPickerDialog
        person={bedRow && { name: bedRow.name, phone: bedRow.phone, gender: bedRow.gender, hostelId: bedRow.hostelId, roomLabel: bedRow.roomLabel, bedNo: bedRow.bedNo }}
        kindLabel={bedRow?.kind === "staff" ? "staff member" : "guest"}
        changing={changing}
        returning={bedRow?.guest?.status === "vacated"}
        rooms={rooms.filter((x) => x.occupantType === (bedRow?.kind === "staff" ? "staff" : "guest"))}
        taken={taken}
        submit={(rid, bed) => {
          const r = bedRow!;
          if (r.staff) return (changing ? transferStaff : allocateStaff)(r.staff.id, rid, bed);
          return (changing ? transferGuest : allocateGuest)(r.guest!.id, rid, bed);
        }}
        onClose={() => setBedRow(null)}
        onDone={fetchAll}
      />
      <ConfirmDialog
        open={!!vacating}
        title={vacating?.inBed ? "Vacate bed?" : "Check out guest?"}
        message={
          vacating?.inBed
            ? `${vacating.name} will leave ${vacating.roomLabel}, Bed ${vacating.bedNo}. The bed becomes free.`
            : `Mark ${vacating?.name} as checked out?`
        }
        confirmLabel={vacating?.inBed ? "Vacate" : "Check out"}
        onConfirm={doVacate}
        onCancel={() => setVacating(null)}
      />
      <ConfirmDialog
        open={!!deleting}
        title={`Delete ${deleting?.kind === "staff" ? "staff member" : "guest"}?`}
        message={`Delete ${deleting?.name}? This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={doDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
