"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  GraduationCap,
  Settings,
  Search,
  FileDown,
  Plus,
  X,
  KeyRound,
  Wallet,
  UserCheck,
  LogOut,
  ArrowUpCircle,
} from "lucide-react";
import { toast } from "react-toastify";
import { resetStudentCredentials, type IssuedLogin } from "@/app/lib/request/studentRequest";
import CredentialsDialog from "@/components/CredentialsDialog";
import StudentFeeStructureDialog from "@/components/StudentFeeStructureDialog";
import {
  listStudents,
  deleteStudent,
  updateStudent,
  type Student,
} from "@/app/lib/request/studentListRequest";
import {
  listActiveHostels,
  type HostelOption,
} from "@/app/lib/request/hostelRequest";
import {
  listColleges,
  listProgramsOf,
  type College,
  type ProgramOption,
} from "@/app/lib/request/collegeRequest";
import MultiSelect from "@/components/MultiSelect";
import { useUser, seesAllHostels, usePerm, allowedYears } from "@/app/lib/auth";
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
import Tabs from "@/components/Tabs";
import { fmtDate } from "@/app/lib/helpers";
import ErrorBox from "@/components/ErrorBox";
import BulkVacateDialog from "@/components/BulkVacateDialog";
import BulkPromoteDialog from "@/components/BulkPromoteDialog";

const DEFAULT_PER_PAGE = 10;
const PER_PAGE_OPTIONS = [10, 25, 50, 100];

const selectCls =
  "w-full h-10 bg-white border border-gray-200 text-sm text-gray-700 rounded-lg px-3 focus:outline-none focus:ring-2 focus:ring-[#3a4480] focus:border-[#3a4480] transition cursor-pointer";

/** 1 -> "1st Year", 2 -> "2nd Year" ... */
const yearName = (y: number | string) => {
  const n = Number(y);
  return `${n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`} Year`;
};

/** The bulk dialogs take one value: use it when exactly one is ticked, otherwise "all". */
const oneOrAll = (v: string[]) => (v.length === 1 ? v[0] : "all");

const chipCls =
  "bg-gray-50 text-gray-700 border border-gray-200 px-2.5 py-1 rounded-full text-xs";

const fields: FieldDef<Student>[] = [
   { key: "college", label: "Institute", value: (s) => s.college },
  {
    key: "name",
    label: "Student",
    value: (s) => s.name,
    render: (s) => (
      <div>
        <span className="font-medium">{s.name}</span>
        <p className="text-xs text-gray-500">{s.studentCode}</p>
      </div>
    ),
  },
 
  { key: "regNo", label: "Reg No", value: (s) => s.regNo },
  // { key: "dob", label: "Date of Birth", value: (s) => s.dob || "-" },
  { key: "gender", label: "Gender", value: (s) => s.gender },
  { key: "phone", label: "Phone", value: (s) => s.phone },
  // { key: "email", label: "Email", value: (s) => s.email },

  { key: "program", label: "Course", value: (s) => s.program },
  { key: "year", label: "Year", value: (s) => s.year },
  // { key: "level", label: "UG / PG", value: (s) => s.level || "-" },
  // { key: "category", label: "Category", value: (s) => s.category || "-" },
  { key: "place", label: "City, State, Country", value: (s) => [s.city, s.state, s.country].filter(Boolean).join(", ") || "-" },
  // { key: "hostelName", label: "Hostel", value: (s) => s.hostelName },
  {
    key: "allocation",
    label: "Allocation",
    value: (s) => (s.allocated ? "Allocated" : "Not allocated"),
    render: (s) =>
      s.allocated ? (
        <StatusBadge tone="green">Allocated</StatusBadge>
      ) : (
        <Link href="/allocation" title="Go to Allocation to give this student a bed">
          <StatusBadge tone="amber">Not allocated</StatusBadge>
        </Link>
      ),
  },
  // ❌ Removed: block, room, bed columns (shown in View popup instead)
  // {
  //   key: "guardian",
  //   label: "Guardian",
  //   value: (s) =>
  //     [s.guardianName, s.guardianPhone].filter(Boolean).join(" · "),
  // },
  {
    key: "status",
    label: "Status",
    value: (s) => s.status,
    render: (s) => <StatusBadge>{s.status}</StatusBadge>,
  },
];

/** Extra columns shown only on the Vacated tab. */
const vacatedFields: FieldDef<Student>[] = [
  { key: "vacatedAt", label: "Vacated on", value: (s) => (s.vacatedAt ? fmtDate(s.vacatedAt) : "-") },
  { key: "vacateReason", label: "Reason", value: (s) => s.vacateReason || "-" },
];

type StudentTab = "current" | "vacated";

export default function StudentsPage() {
  const user = useUser();
  const isSuper = seesAllHostels(user);
  const perm = usePerm("students");
  const [feeStudent, setFeeStudent] = useState<Student | null>(null);
  const [tab, setTab] = useState<StudentTab>("current");
  const [readmit, setReadmit] = useState<Student | null>(null);

  // Open straight on the Vacated tab from the dashboard link (/students?tab=vacated).
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "vacated") setTab("vacated");
  }, []);

  const [students, setStudents] = useState<Student[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState("all");
  const [hostelFilter, setHostelFilter] = useState("all");
  const [allocFilter, setAllocFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState<string[]>([]);
  // Only the study years this login is assigned (super admin: all five).
  const yearChoices = allowedYears(user).map(Number);
  const [academicYearFilter, setAcademicYearFilter] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [exporting, setExporting] = useState(false);
  const [academicYears, setAcademicYears] = useState<string[]>([]);
  const [hostels, setHostels] = useState<HostelOption[]>([]);

  const [limit, setLimit] = useState(DEFAULT_PER_PAGE);
  const [colleges, setColleges] = useState<College[]>([]);
  const [collegeFilter, setCollegeFilter] = useState<string[]>([]);
  const [programs, setPrograms] = useState<ProgramOption[]>([]);
  const [programFilter, setProgramFilter] = useState<string[]>([]);

  const [selected, setSelected] = useState<Student | null>(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [bulkVacateOpen, setBulkVacateOpen] = useState(false);
  const [bulkPromoteOpen, setBulkPromoteOpen] = useState(false);
  const [logins, setLogins] = useState<IssuedLogin[]>([]);

  /** Makes a new password for the student and shows it once. */
  const resetLogin = async (s: Student) => {
    try {
      const l = await resetStudentCredentials(s.id);
      setLogins([{ ...l, phone: s.phone }]);
    } catch (e: any) {
      toast.error(e.message || "Could not reset the login.");
    }
  };
  const [columnVisibility, setColumnVisibility] =
    useState(initialVisibility(fields));

  const baseFields = isSuper
    ? fields
    : fields.filter((f) => f.key !== "hostelName");
  // Vacated tab: no allocation / status columns, plus vacated date and reason.
  const activeFields =
    tab === "vacated"
      ? [...baseFields.filter((f) => f.key !== "allocation" && f.key !== "status"), ...vacatedFields]
      : baseFields;

  /* ---------- debounce search ---------- */
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchTerm.trim());
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchTerm]);

  useEffect(() => {
    if (isSuper) listActiveHostels().then(setHostels).catch(() => { });
  }, [isSuper]);

  useEffect(() => {
    listColleges()
      .then(setColleges)
      .catch(() => { });
  }, []);

  // Programs of the chosen colleges (all colleges when none is chosen).
  useEffect(() => {
    let live = true;
    listProgramsOf(collegeFilter)
      .then((list) => {
        if (!live) return;
        setPrograms(list);
        // drop a ticked program that is not in the chosen colleges any more
        setProgramFilter((cur) => {
          const next = cur.filter((id) => list.some((p) => p.programId === id));
          return next.length === cur.length ? cur : next;
        });
      })
      .catch(() => {
        if (live) setPrograms([]);
      });
    return () => {
      live = false;
    };
  }, [collegeFilter]);

  const collegeName = (id: string) => colleges.find((c) => c.instituteId === id)?.name ?? "";
  const programOptions = programs.map((p) => ({
    value: p.programId,
    // several colleges can have a program with the same name: show the college then
    label: collegeFilter.length === 1 ? p.name : `${p.name}${collegeName(p.instituteId) ? ` · ${collegeName(p.instituteId)}` : ""}`,
  }));

  /* ---------- fetch students ---------- */
  /** Every filter on the page (without paging), so the list and the export always match. */
  const filterParams = () => ({
    search,
    status: tab === "vacated" ? undefined : statusFilter,
    vacated: tab === "vacated" ? "yes" : "no",
    gender: genderFilter,
    allocated: allocFilter,
    // several values go as one comma-separated list
    year: yearFilter.length ? yearFilter.join(",") : undefined,
    academicYear: academicYearFilter.length ? academicYearFilter.join(",") : undefined,
    hostelId: isSuper ? hostelFilter : undefined,
    instituteId: collegeFilter.length ? collegeFilter.join(",") : undefined,
    programId: programFilter.length ? programFilter.join(",") : undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  const [exportRows, setExportRows] = useState<Student[]>([]);
  /** Export = every student that matches the filters, from ALL pages (not only the page on screen). */
  const openExport = async () => {
    setExporting(true);
    try {
      const all: Student[] = [];
      let page = 1;
      let pages = 1;
      do {
        const r = await listStudents({ ...filterParams(), page, limit: 200 });
        all.push(...r.docs);
        pages = r.totalPages;
        page += 1;
      } while (page <= pages);
      setExportRows(all);
      setExportOpen(true);
    } catch (e: any) {
      toast.error(e.message || "Could not prepare the export.");
    } finally {
      setExporting(false);
    }
  };

  const fetchStudents = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const res = await listStudents({ ...filterParams(), page: currentPage, limit });
      setStudents(res.docs);
      setTotal(res.totalDocs);
      setTotalPages(res.totalPages);
      setAcademicYears(res.academicYears ?? []);
      // a stored choice that is no longer available (hostel / college changed) is reset
      if (res.academicYears && academicYearFilter.some((a) => !res.academicYears!.includes(a))) {
        setAcademicYearFilter((cur) => cur.filter((a) => res.academicYears!.includes(a)));
      }
    } catch (e: any) {
      setError(e.message || "Failed to fetch students.");
    } finally {
      setLoading(false);
    }
  }, [
    user,
    currentPage,
    search,
    statusFilter,
    genderFilter,
    hostelFilter,
    allocFilter,
    yearFilter,
    academicYearFilter,
    isSuper,
    limit,
    collegeFilter,
    programFilter,
    tab,
    startDate,
    endDate,
  ]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  /* ---------- delete ---------- */
  const confirmDelete = async () => {
    if (!selected) return;
    const loadingId = toast.loading("Removing student...");
    try {
      await deleteStudent(selected.id);
      toast.success("Student removed");
      if (students.length === 1 && currentPage > 1)
        setCurrentPage((p) => p - 1);
      else await fetchStudents();
    } catch (e: any) {
      toast.error(e.message || "Something went wrong. Please try again");
    } finally {
      toast.dismiss(loadingId);
      setConfirmOpen(false);
      setSelected(null);
    }
  };

  /* ---------- re-admit a vacated student (makes them active again, login works again) ---------- */
  const confirmReadmit = async () => {
    if (!readmit) return;
    const loadingId = toast.loading("Re-admitting student...");
    try {
      await updateStudent(readmit.id, { status: "active" });
      toast.success("Student is active again. They can log in and be given a bed.");
      await fetchStudents();
    } catch (e: any) {
      toast.error(e.message || "Something went wrong. Please try again");
    } finally {
      toast.dismiss(loadingId);
      setReadmit(null);
    }
  };

  /* ---------- table columns ---------- */
  const columns = [
    ...toColumns(activeFields, columnVisibility),
    {
      header: "Action",
      render: (s: Student) => (
        <RowActions
          module="students"
          extra={
            <>
              {perm.view && (
                <button
                  title="Fee Structure"
                  onClick={() => setFeeStudent(s)}
                  className="icon-btn icon-btn-view"
                >
                  <Wallet className="w-4 h-4" />
                </button>
              )}
              {tab === "vacated" && perm.edit && (
                <button
                  title="Re-admit (make active again)"
                  onClick={() => setReadmit(s)}
                  className="icon-btn icon-btn-edit"
                >
                  <UserCheck className="w-4 h-4" />
                </button>
              )}
              {tab === "current" && perm.edit && <button
              title={s.username ? `Reset login (${s.username})` : "Create login"}
              onClick={() => resetLogin(s)}
              className="icon-btn icon-btn-edit"
            >
              <KeyRound className="w-4 h-4" />
            </button>}
            </>
          }
          onView={() => {
            setSelected(s);
            setViewOpen(true);
          }}
          editHref={`/students/editstudent?id=${s.id}`}
          onDelete={() => {
            setSelected(s);
            setConfirmOpen(true);
          }}
        />
      ),
    },
  ] as Column<Student>[];

  /* ---------- helpers ---------- */
  const resetPage =
    <T,>(set: (v: T) => void) =>
      (v: T) => {
        set(v);
        setCurrentPage(1);
      };

  const changeLimit = (v: string) => {
    setLimit(Number(v));
    setCurrentPage(1);
  };

  const hasActiveFilters =
    !!search ||
    (isSuper && hostelFilter !== "all") ||
    collegeFilter.length > 0 ||
    programFilter.length > 0 ||
    genderFilter !== "all" ||
    allocFilter !== "all" ||
    yearFilter.length > 0 ||
    academicYearFilter.length > 0 ||
    !!startDate ||
    !!endDate ||
    statusFilter !== "all";

  const clearFilters = () => {
    setSearchTerm("");
    setSearch("");
    setHostelFilter("all");
    setCollegeFilter([]);
    setProgramFilter([]);
    setGenderFilter("all");
    setAllocFilter("all");
    setYearFilter([]);
    setAcademicYearFilter([]);
    setStartDate("");
    setEndDate("");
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
            <GraduationCap className="w-5 h-5 text-blue-700" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold leading-tight">Students</h1>
            <p className="text-sm text-gray-500">
              {tab === "vacated"
                ? "Students who vacated their bed. They are inactive and cannot log in."
                : isSuper ? "Students of all hostels." : "Students of your hostel."}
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

          {perm.edit && tab === "current" && (
            <button
              type="button"
              onClick={() => setBulkPromoteOpen(true)}
              className="flex items-center justify-center gap-1.5 h-10 bg-indigo-600 hover:bg-indigo-700 text-white px-4 text-sm font-medium rounded-lg transition"
            >
              <ArrowUpCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Next Year</span>
            </button>
          )}

          {perm.edit && tab === "current" && (
            <button
              type="button"
              onClick={() => setBulkVacateOpen(true)}
              className="flex items-center justify-center gap-1.5 h-10 bg-red-600 hover:bg-red-700 text-white px-4 text-sm font-medium rounded-lg transition"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Bulk Vacate</span>
            </button>
          )}

          {perm.create && <Link
            href="/students/addstudent"
            className="flex items-center justify-center gap-1.5 h-10 bg-green-700 hover:bg-green-800 text-white px-4 text-sm font-medium rounded-lg transition"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Student</span>
          </Link>}

          {perm.download && <button
            type="button"
            onClick={openExport}
            disabled={exporting}
            className="flex items-center justify-center gap-1.5 h-10 bg-green-700 hover:bg-green-800 text-white px-4 text-sm font-medium rounded-lg transition"
          >
            <FileDown className="w-4 h-4" />
            <span className="hidden sm:inline">{exporting ? "Preparing..." : "Export"}</span>
          </button>}
        </div>
      </div>

      <Tabs
        tabs={[
          { id: "current", label: "Current students" },
          { id: "vacated", label: "Vacated students" },
        ]}
        value={tab}
        onChange={(t) => {
          setTab(t);
          setCurrentPage(1);
          setStatusFilter("all");
          setAllocFilter("all");
        }}
      />

      {/* ================= SEARCH & FILTERS ================= */}
      <div className="w-full bg-white border border-gray-200 rounded-xl p-4 shadow-sm space-y-4">
        {/* Search + Show entries */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name, phone, reg no, college..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-10 pl-9 pr-3 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480] focus:border-[#3a4480] transition"
            />
          </div>

          <div className="flex items-center gap-2 sm:shrink-0">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Show
            </span>
            <select
              value={limit}
              onChange={(e) => changeLimit(e.target.value)}
              className="h-10 w-20 bg-white border border-gray-200 text-sm text-gray-700 rounded-lg px-3 focus:outline-none focus:ring-2 focus:ring-[#3a4480] focus:border-[#3a4480] cursor-pointer"
            >
              {PER_PAGE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <span className="text-xs font-medium text-gray-500">entries</span>
          </div>
        </div>

        {/* Filters grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6 gap-3">
          {isSuper && (
            <select
              value={hostelFilter}
              onChange={(e) => resetPage(setHostelFilter)(e.target.value)}
              className={selectCls}
            >
              <option value="all">All Hostels</option>
              {hostels.map((h) => (
                <option key={h.hostelId} value={h.hostelId}>
                  {h.name}
                </option>
              ))}
            </select>
          )}

          <MultiSelect
            ariaLabel="Colleges"
            placeholder="All Colleges"
            options={colleges.map((c) => ({ value: c.instituteId, label: c.name }))}
            value={collegeFilter}
            onChange={resetPage(setCollegeFilter)}
          />

          <MultiSelect
            ariaLabel="Programs"
            placeholder="All Programs"
            options={programOptions}
            value={programFilter}
            onChange={resetPage(setProgramFilter)}
          />

          <select
            value={genderFilter}
            onChange={(e) => resetPage(setGenderFilter)(e.target.value)}
            className={selectCls}
          >
            <option value="all">All Genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>

          <MultiSelect
            ariaLabel="Years"
            placeholder="All Years"
            searchFrom={99}
            options={yearChoices.map((y) => ({ value: String(y), label: yearName(y) }))}
            value={yearFilter}
            onChange={resetPage(setYearFilter)}
          />

          <MultiSelect
            ariaLabel="Academic years"
            placeholder="All Academic Years"
            options={academicYears.map((ay) => ({ value: ay, label: ay }))}
            value={academicYearFilter}
            onChange={resetPage(setAcademicYearFilter)}
          />

          {tab === "current" && <select
            value={allocFilter}
            onChange={(e) => resetPage(setAllocFilter)(e.target.value)}
            className={selectCls}
          >
            <option value="all">All Allocations</option>
            <option value="yes">Allocated</option>
            <option value="no">Not allocated</option>
          </select>}

          {tab === "current" && <select
            value={statusFilter}
            onChange={(e) => resetPage(setStatusFilter)(e.target.value)}
            className={selectCls}
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>}
        <label className="flex items-center gap-2 text-xs font-medium text-gray-500">From
          <input type="date" value={startDate} max={endDate || undefined} onChange={(e) => { setStartDate(e.target.value); setCurrentPage(1); }} className="h-10 w-full px-3 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480]" />
        </label>
        <label className="flex items-center gap-2 text-xs font-medium text-gray-500">To
          <input type="date" value={endDate} min={startDate || undefined} onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }} className="h-10 w-full px-3 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480]" />
        </label>
        </div>

     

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

            {collegeFilter.length > 0 && (
              <span className={chipCls}>
                College: {collegeFilter.map(collegeName).filter(Boolean).join(", ")}
              </span>
            )}

            {programFilter.length > 0 && (
              <span className={chipCls}>
                Program:{" "}
                {programFilter
                  .map((id) => programs.find((p) => p.programId === id)?.name)
                  .filter(Boolean)
                  .join(", ")}
              </span>
            )}

            {genderFilter !== "all" && (
              <span className={chipCls}>Gender: {genderFilter}</span>
            )}

            {yearFilter.length > 0 && (
              <span className={chipCls}>
                Year: {[...yearFilter].sort().map(yearName).join(", ")}
              </span>
            )}

            {academicYearFilter.length > 0 && (
              <span className={chipCls}>Academic year: {academicYearFilter.join(", ")}</span>
            )}

            {(startDate || endDate) && (
              <span className={chipCls}>Added: {startDate ? fmtDate(startDate) : "…"} to {endDate ? fmtDate(endDate) : "…"}</span>
            )}

            {allocFilter !== "all" && (
              <span className={chipCls}>
                Allocation: {allocFilter === "yes" ? "Allocated" : "Not allocated"}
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
      {error && <ErrorBox message={error} onRetry={fetchStudents} />}

      {/* ================= TABLE ================= */}
      <DataTable
        columns={columns}
        data={students}
        loading={loading}
        totalEntries={total}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />

      {/* ================= DIALOGS ================= */}
      <CredentialsDialog logins={logins} onClose={() => setLogins([])} />
      <StudentFeeStructureDialog
        student={feeStudent ? { id: feeStudent.id, name: feeStudent.name, hostelName: feeStudent.hostelName, year: feeStudent.year } : null}
        canEdit={!!perm.edit}
        onClose={() => setFeeStudent(null)}
      />
      <ViewDialog
        open={viewOpen}
        title="Student Details"
        data={
          selected && {
            studentCode: selected.studentCode,
            name: selected.name,
            gender: selected.gender,
            phone: selected.phone,
            email: selected.email,
            regNo: selected.regNo,
            college: selected.college,
            course: selected.program,
            year: selected.year,
            level: selected.level || "-",
            category: selected.category || "-",
            country: selected.country || "-",
            state: selected.state || "-",
            city: selected.city || "-",
            academicYear: selected.academicYear,
            hostel: selected.hostelName || selected.hostelId,
            block: selected.allocated ? selected.blockName : "Not allocated",
            room: selected.allocated ? selected.roomNumber : "Not allocated",
            bed:
              selected.allocated && selected.bedNo
                ? `Bed ${selected.bedNo}`
                : "Not allocated",
            guardianName: selected.guardianName,
            guardianPhone: selected.guardianPhone,
            guardianEmail: selected.guardianEmail || "-",
            guardianRelation: selected.guardianRelation || "-",
            address: selected.address,
            hostelReason: selected.hostelReason,
            source: selected.source,
            status: selected.status,
            ...(selected.vacatedAt ? { vacatedOn: fmtDate(selected.vacatedAt), vacateReason: selected.vacateReason || "-" } : {}),
          }
        }
        onClose={() => setViewOpen(false)}
      />

      <ColumnCustomizeDialog
        open={customizeOpen}
        title="Customize Student Columns"
        columns={columnOptionsOf(activeFields)}
        selected={columnVisibility}
        onChange={(updated) =>
          setColumnVisibility((prev) => ({ ...prev, ...updated }))
        }
        onClose={() => setCustomizeOpen(false)}
      />

      <BulkPromoteDialog
        open={bulkPromoteOpen}
        onClose={() => setBulkPromoteOpen(false)}
        onDone={() => { setCurrentPage(1); fetchStudents(); }}
        isSuper={isSuper}
        hostels={hostels}
        colleges={colleges}
        academicYears={academicYears}
        yearChoices={yearChoices}
        initial={{ hostelId: hostelFilter, instituteId: oneOrAll(collegeFilter), academicYear: oneOrAll(academicYearFilter), year: oneOrAll(yearFilter) }}
      />

      <BulkVacateDialog
        open={bulkVacateOpen}
        onClose={() => setBulkVacateOpen(false)}
        onDone={() => { setCurrentPage(1); fetchStudents(); }}
        isSuper={isSuper}
        hostels={hostels}
        colleges={colleges}
        academicYears={academicYears}
        yearChoices={yearChoices}
        initial={{ hostelId: hostelFilter, instituteId: oneOrAll(collegeFilter), academicYear: oneOrAll(academicYearFilter), year: oneOrAll(yearFilter) }}
      />

      <ConfirmDialog
        open={confirmOpen}
        title="Remove Student"
        message={`Remove "${selected?.name}" from the hostel list? This cannot be undone.`}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmOpen(false)}
      />

      <ConfirmDialog
        open={!!readmit}
        title="Re-admit Student"
        message={`Make "${readmit?.name}" active again? They will be able to log in, and you can give them a bed from Allocation.`}
        onConfirm={confirmReadmit}
        onCancel={() => setReadmit(null)}
      />

      <ExportModal
        open={exportOpen}
        title="Students"
        onClose={() => setExportOpen(false)}
        data={toExportRows(exportRows, activeFields, columnVisibility)}
      />
    </div>
  );
}