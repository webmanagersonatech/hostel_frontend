"use client";

import { useState, useEffect } from "react";
import { ArrowRightLeft, LogOut, Plus } from "lucide-react";
import { listStudents, type Student } from "@/app/lib/request/studentRequest";
import { listRooms, type Room } from "@/app/lib/request/roomRequest";
import { listAllocations, type Allocation } from "@/app/lib/request/allocationRequest";
import { listActiveHostels, type HostelOption } from "@/app/lib/request/hostelRequest";
import { useUser, seesAllHostels, usePerm } from "@/app/lib/auth";
import { fmtDate, paginate } from "@/app/lib/helpers";
import { DataTable, type Column } from "@/components/Tablecomponents";
import { listStaff, type Staff } from "@/app/lib/request/staffRequest";
import { listGuests, type Guest } from "@/app/lib/request/guestRequest";
import { externalBeds, occupantsOf, KIND_STYLE, KIND_LABEL } from "@/app/lib/beds";
import AllocationDialog, {
  bookableRooms,
  takenBeds,
  type AllocationMode,
} from "@/components/AllocationDialog";
import PageTitle from "@/components/PageTitle";
import Tabs from "@/components/Tabs";
import StatusBadge from "@/components/StatusBadge";
import Person from "@/components/Person";
import ErrorBox from "@/components/ErrorBox";

type Tab = "current" | "vacancy" | "history";

export default function AllocationPage() {
  const user = useUser();
  const perm = usePerm("allocation");
  const isSuper = seesAllHostels(user);
  const [hostels, setHostels] = useState<HostelOption[]>([]);
  const [hostelFilter, setHostelFilter] = useState("all");
  const [allStudents, setStudents] = useState<Student[]>([]);
  const [allRooms, setRooms] = useState<Room[]>([]);
  const [allAllocs, setAllocs] = useState<Allocation[]>([]);
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [guestList, setGuestList] = useState<Guest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("current");
  const [mode, setMode] = useState<AllocationMode>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const fetchAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [s, r, a] = await Promise.all([listStudents(), listRooms(), listAllocations()]);
      setStudents(s);
      setRooms(r);
      setAllocs(a);
      setStaffList(await listStaff().catch(() => []));
      setGuestList(await listGuests().catch(() => []));
    } catch (e: any) {
      setError(e.message || "Failed to load allocations.");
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

  // Superadmin can narrow everything to one hostel; staff already only get their own.
  const inHostel = <T extends { hostelId?: string }>(rows: T[]) =>
    hostelFilter === "all" ? rows : rows.filter((r) => r.hostelId === hostelFilter);
  const students = inHostel(allStudents);
  // Students are placed only in student rooms (staff and guest rooms have their own pages).
  const rooms = inHostel(allRooms).filter((r) => r.occupantType === "student");
  const allocs = inHostel(allAllocs as (Allocation & { hostelId?: string })[]);

  const active = allocs.filter((a) => a.status === "active");
  const sName = (id: string) => students.find((s) => s.id === id)?.name ?? "Unknown";
  const roomLabel = (id: string) => {
    const r = allRooms.find((x) => x.id === id);
    return r ? `${r.block} – ${r.number}` : "Unknown";
  };
  const roomOf = (id: string) => allRooms.find((x) => x.id === id);
  const hostelOf = (studentId: string) => allStudents.find((x) => x.id === studentId)?.hostelName ?? "";
  const unallocated = students.filter((s) => s.status === "active" && !active.some((a) => a.studentId === s.id));
  const canAllocate = unallocated.length > 0 && bookableRooms(rooms, active).length > 0;

  const currentColumns: Column<Allocation>[] = [
    { header: "Student", render: (a) => <Person name={sName(a.studentId)} /> },
    ...(isSuper ? [{ header: "Hostel", render: (a: Allocation) => hostelOf(a.studentId) || "–" }] : []),
    { header: "Block", render: (a) => roomOf(a.roomId)?.block || "–" },
    { header: "Room", render: (a) => roomOf(a.roomId)?.number || "–" },
    { header: "Bed", render: (a) => `Bed ${a.bedNo}` },
    { header: "Since", render: (a) => fmtDate(a.from) },
    {
      header: "Action",
      render: (a) => !perm.edit ? null : (
        <div className="flex gap-2">
          <button className="row-btn" onClick={() => setMode({ kind: "transfer", alloc: a })}>
            <ArrowRightLeft /> Transfer
          </button>
          <button className="row-btn !text-rose-600" onClick={() => setMode({ kind: "vacate", alloc: a })}>
            <LogOut /> Vacate
          </button>
        </div>
      ),
    },
  ];

  const historyColumns: Column<Allocation>[] = [
    { header: "Student", render: (a) => <Person name={sName(a.studentId)} /> },
    ...(isSuper ? [{ header: "Hostel", render: (a: Allocation) => hostelOf(a.studentId) || "–" }] : []),
    { header: "Block", render: (a) => roomOf(a.roomId)?.block || "–" },
    { header: "Room", render: (a) => roomOf(a.roomId)?.number || "–" },
    { header: "Bed", render: (a) => `Bed ${a.bedNo}` },
    { header: "From", render: (a) => fmtDate(a.from) },
    { header: "To", render: (a) => fmtDate(a.to) },
    { header: "Status", render: (a) => <StatusBadge>{a.status}</StatusBadge> },
  ];

  const list = tab === "current" ? active : allocs;
  const { rows, totalPages } = paginate(list, currentPage);

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <PageTitle icon={ArrowRightLeft} title="Allocation" subtitle="Assign beds, transfer students and track vacancy." />
        {perm.create && <button
          onClick={() => setMode({ kind: "allocate" })}
          disabled={!canAllocate}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg transition-all shadow-sm bg-gradient-to-b from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white whitespace-nowrap disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>Allocate bed</span>
        </button>}
      </div>

      <Tabs
        tabs={[
          { id: "current", label: "Current" },
          { id: "vacancy", label: "Vacancy" },
          { id: "history", label: "History" },
        ]}
        value={tab}
        onChange={(t) => {
          setTab(t);
          setCurrentPage(1);
        }}
      />

      {isSuper && (
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">Hostel</span>
          <select
            value={hostelFilter}
            onChange={(e) => {
              setHostelFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="border text-sm rounded-md py-2 px-2 focus:outline-none focus:ring-2 focus:ring-[#3a4480]"
          >
            <option value="all">All hostels</option>
            {hostels.map((h) => (
              <option key={h.hostelId} value={h.hostelId}>
                {h.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {error && <ErrorBox message={error} onRetry={fetchAll} />}

      {tab === "vacancy" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((r) => {
            const t = takenBeds(active, r.id);
            return (
              <div key={r.id} className="card p-4">
                <div className="flex items-center justify-between">
                  <p className="font-medium">
                    {r.block} – {r.number}
                  </p>
                  <StatusBadge>{r.status}</StatusBadge>
                </div>
                <p className="mt-0.5 text-xs text-gray-500">
                  {r.type} · Floor {r.floor}
                </p>
                <div className="mt-3 space-y-1.5">
                  {Array.from({ length: r.capacity }, (_, i) => i + 1).map((b) => {
                    const a = active.find((x) => x.roomId === r.id && x.bedNo === b);
                    const other = !a ? occupantsOf([], [], staffList, guestList).find((o) => o.roomId === r.id && o.bedNo === b) : undefined;
                    return (
                      <div key={b} className="flex items-center justify-between rounded-md border border-gray-200 px-2.5 py-1.5 text-sm">
                        <span className="text-gray-500">Bed {b}</span>
                        <span className={a || other ? "font-medium" : "text-emerald-700"}>
                          {a ? sName(a.studentId) : other ? (
                            <>
                              {other.name}{" "}
                              <span className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${KIND_STYLE[other.kind].tag}`}>{KIND_LABEL[other.kind]}</span>
                            </>
                          ) : "Vacant"}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-gray-500">
                  {r.capacity - t.length} of {r.capacity} beds free
                </p>
              </div>
            );
          })}
          {!loading && rooms.length === 0 && <p className="text-sm text-gray-500">No rooms yet.</p>}
        </div>
      ) : (
        <DataTable
          columns={tab === "current" ? currentColumns : historyColumns}
          data={rows}
          loading={loading}
          totalEntries={list.length}
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
        />
      )}

      <AllocationDialog
        mode={mode}
        students={allStudents}
        rooms={allRooms.filter((r) => r.occupantType === "student")}
        allocations={[...allAllocs, ...externalBeds(staffList, guestList)]}
        onClose={() => setMode(null)}
        onDone={fetchAll}
      />
    </div>
  );
}
