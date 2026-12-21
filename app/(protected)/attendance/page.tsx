"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { CalendarCheck, Loader2, Save, CheckCircle2, Circle, FileSpreadsheet, Lock, LockOpen, ScanLine } from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "react-toastify";
import { listStudents, type Student } from "@/app/lib/request/studentRequest";
import { useUser, seesAllHostels, usePerm, allowedYears } from "@/app/lib/auth";
import {
  listAttendance,
  listOnLeave,
  saveAttendance,
  closeAttendance,
  reopenAttendance,
  SESSIONS,
  sessionLabel,
  type AttendanceMark,
  type AttendanceRecord,
  type AttendanceSession,
  type OnLeaveStudent,
} from "@/app/lib/request/attendanceRequest";
import { fmtDate, normStudyYear, paginate, studyYearLabel } from "@/app/lib/helpers";
import { DataTable, type Column } from "@/components/Tablecomponents";
import PageTitle from "@/components/PageTitle";
import Tabs from "@/components/Tabs";
import StatStrip from "@/components/StatStrip";
import StatusBadge from "@/components/StatusBadge";
import Person from "@/components/Person";
import ErrorBox from "@/components/ErrorBox";
import MultiSelect from "@/components/MultiSelect";
import QrScanDialog from "@/components/QrScanDialog";
import ConfirmDialog from "@/components/ConfirmDialog";

/** Today in India. The server saves attendance by the IST date, so the page must use the same day. */
const todayStr = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

const MARKS: AttendanceMark[] = ["present", "absent", "leave"];
type Tab = "mark" | "sheet" | "student" | "report";
type SessionFilter = "all" | AttendanceSession;

interface StudentDayRow {
  id: string;
  date: string;
  name: string;
  phone: string;
  morning: string;
  afternoon: string;
  evening: string;
}

interface ReportRow {
  id: string;
  s: Student;
  total: number;
  present: number;
  absent: number;
  leave: number;
  pct: number | null;
}

const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
};

/** Morning is the first roll call of the day; evening the last. */
const defaultSession = (): AttendanceSession => {
  const h = new Date().getHours();
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
};

export default function AttendancePage() {
  const [students, setStudents] = useState<Student[]>([]);
  const user = useUser();
  const perm = usePerm("attendance");
  const isSuper = seesAllHostels(user);
  const [hostelFilter, setHostelFilter] = useState("all");
  const [collegeFilter, setCollegeFilter] = useState<string[]>([]);
  const [programFilter, setProgramFilter] = useState<string[]>([]);
  const [ayFilter, setAyFilter] = useState<string[]>([]);
  /** Year of study: all | "1" (1st year) | "2" ... */
  const [yearFilter, setYearFilter] = useState<string[]>([]);
  const yearChoices = allowedYears(user);
  const [blockFilter, setBlockFilter] = useState<string[]>([]);
  /** Students whose leave is APPROVED for the chosen date: always "leave", cannot be edited. */
  const [onLeave, setOnLeave] = useState<Record<string, OnLeaveStudent>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("mark");
  const [scanOpen, setScanOpen] = useState(false);

  // marking
  const [date, setDate] = useState(todayStr());
  const [session, setSession] = useState<AttendanceSession>(defaultSession());
  const [dayAtt, setDayAtt] = useState<AttendanceRecord[]>([]);
  const [dayLoading, setDayLoading] = useState(false);
  /** Super admin's hand changes that are not saved yet. */
  const [edits, setEdits] = useState<Record<string, AttendanceMark>>({});
  const canEdit = user?.role === "superadmin";
  const [confirm, setConfirm] = useState<"close" | "reopen" | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [saving, setSaving] = useState(false);

  // report
  const [from, setFrom] = useState(daysAgo(29));
  const [to, setTo] = useState(todayStr());
  const [reportSession, setReportSession] = useState<SessionFilter>("all");
  const [rangeAtt, setRangeAtt] = useState<AttendanceRecord[]>([]);
  const [rangeLoading, setRangeLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const fetchBase = async () => {
    setLoading(true);
    setError("");
    try {
      setStudents(await listStudents());
    } catch (e: any) {
      setError(e.message || "Failed to load attendance.");
    } finally {
      setLoading(false);
    }
  };

  const fetchDay = useCallback(async () => {
    setDayLoading(true);
    try {
      const year: Record<string, string> = yearFilter.length ? { year: yearFilter.join(",") } : {};
      const [rows, leaveRows] = await Promise.all([
        listAttendance({ date, ...year }),
        listOnLeave({ date, ...year }).catch(() => [] as OnLeaveStudent[]),
      ]);
      setDayAtt(rows);
      setOnLeave(Object.fromEntries(leaveRows.map((l) => [l.studentId, l])));
    } catch (e: any) {
      toast.error(e.message);
      setDayAtt([]);
      setOnLeave({});
    } finally {
      setDayLoading(false);
    }
  }, [date, yearFilter]);

  const fetchRange = useCallback(async () => {
    setRangeLoading(true);
    try {
      const year: Record<string, string> = yearFilter.length ? { year: yearFilter.join(",") } : {};
      setRangeAtt(await listAttendance({ from, to, ...year }));
    } catch (e: any) {
      toast.error(e.message);
      setRangeAtt([]);
    } finally {
      setRangeLoading(false);
    }
  }, [from, to, yearFilter]);

  useEffect(() => {
    fetchBase();
  }, []);
  useEffect(() => {
    fetchDay();
  }, [fetchDay]);
  useEffect(() => {
    if (tab === "report" || tab === "student") fetchRange();
  }, [tab, fetchRange]);
  useEffect(() => setCurrentPage(1), [from, to, reportSession, tab, hostelFilter, collegeFilter, programFilter, blockFilter, yearFilter, ayFilter]);

  // Every active student is on the roll - a bed is not needed to be marked.
  const roster = useMemo(() => students.filter((s) => s.status === "active"), [students]);

  const blockOf = (s: Student) => ((s as any).blockName as string) || "";
  const NO_BED = "__none__";

  // Filter choices come straight from the students themselves.
  const hostelOptions = useMemo(() => {
    const m = new Map<string, string>();
    roster.forEach((s) => s.hostelId && m.set(s.hostelId, s.hostelName || s.hostelId));
    return [...m].sort((a, b) => a[1].localeCompare(b[1]));
  }, [roster]);
  const collegeOptions = useMemo(() => {
    const m = new Map<string, string>();
    roster
      .filter((s) => hostelFilter === "all" || s.hostelId === hostelFilter)
      .forEach((s) => (s.collegeId || s.college) && m.set(s.collegeId || s.college, s.college || s.collegeId));
    return [...m].sort((a, b) => a[1].localeCompare(b[1]));
  }, [roster, hostelFilter]);
  // Programs of the chosen hostel / colleges (a program id is the same one the Students page filters by).
  const programOptions = useMemo(() => {
    const m = new Map<string, { name: string; college: string }>();
    roster
      .filter((s) => hostelFilter === "all" || s.hostelId === hostelFilter)
      .filter((s) => !collegeFilter.length || collegeFilter.includes(s.collegeId || s.college))
      .forEach((s) => s.programId && m.set(s.programId, { name: s.course || s.programId, college: s.college }));
    return [...m].map(([id, v]) => ({ id, name: v.name, college: v.college })).sort((a, b) => a.name.localeCompare(b.name));
  }, [roster, hostelFilter, collegeFilter]);
  // A ticked program that is not in the chosen colleges any more is un-ticked.
  useEffect(() => {
    setProgramFilter((cur) => {
      const next = cur.filter((id) => programOptions.some((p) => p.id === id));
      return next.length === cur.length ? cur : next;
    });
  }, [programOptions]);
  const ayOptions = useMemo(() => {
    const set = new Set<string>();
    roster
      .filter((s) => hostelFilter === "all" || s.hostelId === hostelFilter)
      .forEach((s) => s.academicYear && set.add(s.academicYear));
    return [...set].sort();
  }, [roster, hostelFilter]);
  const blockOptions = useMemo(() => {
    const set = new Set<string>();
    roster
      .filter((s) => hostelFilter === "all" || s.hostelId === hostelFilter)
      .forEach((s) => blockOf(s) && set.add(blockOf(s)));
    return [...set].sort();
  }, [roster, hostelFilter]);

  // The group being marked: hostel / college / block. Save, "mark all" and the report all use it.
  const scope = useMemo(
    () =>
      roster.filter(
        (s) =>
          (hostelFilter === "all" || s.hostelId === hostelFilter) &&
          (!collegeFilter.length || collegeFilter.includes(s.collegeId || s.college)) &&
          (!programFilter.length || programFilter.includes(s.programId)) &&
          (!ayFilter.length || ayFilter.includes(s.academicYear)) &&
          (!yearFilter.length || yearFilter.includes(normStudyYear(s.year))) &&
          (!blockFilter.length || (blockOf(s) ? blockFilter.includes(blockOf(s)) : blockFilter.includes(NO_BED)))
      ),
    [roster, hostelFilter, collegeFilter, programFilter, ayFilter, yearFilter, blockFilter]
  );
  const scopeIds = useMemo(() => new Set(scope.map((s) => s.id)), [scope]);

  const savedFor = useMemo(() => {
    const m: Record<AttendanceSession, AttendanceRecord[]> = { morning: [], afternoon: [], evening: [] };
    dayAtt.forEach((a) => m[a.session]?.push(a));
    return m;
  }, [dayAtt]);
  const savedInScope = savedFor[session].filter((a) => scopeIds.has(a.studentId));
  const sessionSaved = savedInScope.some((a) => !a.auto);

  // Everyone starts as absent. A saved mark (a QR scan = present) replaces that. Only the super admin can change it by hand.
  // A student on APPROVED leave that day is always "leave" - whatever was saved before.
  const closedIds = useMemo(() => new Set(savedFor[session].filter((a) => a.closed).map((a) => a.studentId)), [savedFor, session]);
  const marks: Record<string, AttendanceMark> = useMemo(() => {
    const saved = Object.fromEntries(savedFor[session].map((a) => [a.studentId, a.status]));
    return Object.fromEntries(
      roster.map((s) => [s.id, onLeave[s.id] ? "leave" : edits[s.id] || (saved[s.id] as AttendanceMark) || "absent"])
    );
  }, [session, savedFor, onLeave, roster, edits]);

  useEffect(() => setEdits({}), [date, session]);

  // Pick up scans done on other phones while this page is open.
  useEffect(() => {
    if (tab !== "mark" || date !== todayStr()) return;
    const t = setInterval(async () => {
      try {
        const year: Record<string, string> = yearFilter.length ? { year: yearFilter.join(",") } : {};
        setDayAtt(await listAttendance({ date, ...year }));
      } catch {
        /* try again on the next tick */
      }
    }, 15000);
    return () => clearInterval(t);
  }, [tab, date, yearFilter]);

  const isLocked = (id: string) => !!onLeave[id];
  const lockedInScope = scope.filter((s) => isLocked(s.id)).length;

  const roomOf = (s: Student) => {
    const b = blockOf(s);
    const n = (s as any).roomNumber as string;
    return b || n ? `${b}${b && n ? "-" : ""}${n}` : "No bed yet";
  };

  const counts = { present: 0, absent: 0, leave: 0 };
  scope.forEach((s) => marks[s.id] && counts[marks[s.id]]++);

  const openScope = scope.filter((s) => !closedIds.has(s.id));
  const sessionClosed = scope.length > 0 && openScope.length === 0;
  const closedBy = savedInScope.find((a) => a.closed)?.closedByName || "";
  const willBe = { present: 0, absent: 0, leave: 0 };
  openScope.forEach((s) => marks[s.id] && willBe[marks[s.id]]++);

  const toSave = Object.fromEntries(
    scope.filter((s) => edits[s.id] && !isLocked(s.id)).map((s) => [s.id, edits[s.id]])
  ) as Record<string, AttendanceMark>;
  const unsaved = Object.keys(toSave).length;

  async function save() {
    setSaving(true);
    try {
      await saveAttendance(date, session, toSave);
      toast.success(`${sessionLabel(session)} attendance saved for ${unsaved} students (${fmtDate(date)}).`);
      await fetchDay();
      setEdits({});
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function confirmAction() {
    const action = confirm;
    setConfirm(null);
    setSaving(true);
    try {
      if (action === "close") {
        const r = await closeAttendance(date, session, openScope.map((s) => s.id));
        toast.success(`${sessionLabel(session)} attendance closed (${fmtDate(date)}): ${r.present} present, ${r.absent} absent${r.leave ? `, ${r.leave} on leave` : ""}.`);
      } else if (action === "reopen") {
        await reopenAttendance(date, session, scope.filter((s) => closedIds.has(s.id)).map((s) => s.id));
        toast.success(`${sessionLabel(session)} attendance reopened (${fmtDate(date)}).`);
      }
      await fetchDay();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  // ---- report: per-student percentage over the chosen range / session ----
  const report: ReportRow[] = useMemo(() => {
    const scoped = rangeAtt.filter((a) => reportSession === "all" || a.session === reportSession);
    return scope.map((s) => {
      const mine = scoped.filter((a) => a.studentId === s.id);
      const present = mine.filter((a) => a.status === "present").length;
      return {
        id: s.id,
        s,
        total: mine.length,
        present,
        absent: mine.filter((a) => a.status === "absent").length,
        leave: mine.filter((a) => a.status === "leave").length,
        pct: mine.length ? Math.round((present / mine.length) * 100) : null,
      };
    });
  }, [rangeAtt, scope, reportSession]);

  // ---- student-wise: one row per student per day that had a roll call ----
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const studentRows: StudentDayRow[] = useMemo(() => {
    const inScope = rangeAtt.filter((a) => scopeIds.has(a.studentId));
    const byDate = new Map<string, AttendanceRecord[]>();
    inScope.forEach((a) => byDate.set(a.date, [...(byDate.get(a.date) || []), a]));
    const out: StudentDayRow[] = [];
    [...byDate.keys()]
      .sort((a, b) => b.localeCompare(a))
      .forEach((d) => {
        const recs = byDate.get(d)!;
        const taken = new Set(recs.map((r) => r.session));
        const byStudent = new Map<string, Partial<Record<AttendanceSession, AttendanceMark>>>();
        recs.forEach((r) => byStudent.set(r.studentId, { ...byStudent.get(r.studentId), [r.session]: r.status }));
        [...scope]
          .sort((a, b) => a.name.localeCompare(b.name))
          .forEach((st) => {
            const m = byStudent.get(st.id) || {};
            // A session nobody was marked in (e.g. optional afternoon) shows "–", not "Not marked".
            const val = (x: AttendanceSession) => (m[x] ? cap(m[x]!) : taken.has(x) ? "Not marked" : "–");
            out.push({ id: `${d}-${st.id}`, date: d, name: st.name, phone: st.phone || "", morning: val("morning"), afternoon: val("afternoon"), evening: val("evening") });
          });
      });
    return out;
  }, [rangeAtt, scope, scopeIds]);

  function exportExcel() {
    if (!studentRows.length) return toast.error("No attendance to export for these filters.");
    const rows = studentRows.map((r) => ({
      Date: r.date,
      "Student Name": r.name,
      "Student Phone": r.phone,
      Morning: r.morning,
      "Afternoon (optional)": r.afternoon,
      Evening: r.evening,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [{ wch: 12 }, { wch: 26 }, { wch: 15 }, { wch: 12 }, { wch: 20 }, { wch: 12 }];
    // keep phone numbers as text so Excel never turns them into 6.4E+09
    rows.forEach((_, i) => {
      const c = ws[XLSX.utils.encode_cell({ r: i + 1, c: 2 })];
      if (c) { c.t = "s"; c.z = "@"; }
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Attendance");
    XLSX.writeFile(wb, `student-attendance_${from}_to_${to}.xlsx`);
    toast.success(`Exported ${rows.length} rows.`);
  }

  const matches = (s: Student) => !searchTerm.trim() || s.name.toLowerCase().includes(searchTerm.trim().toLowerCase());
  const markRows = scope.filter(matches);

  const markColumns: Column<Student>[] = [
    { header: "Student", render: (s) => <Person name={s.name} sub={s.regNo} /> },
    { header: "Room", render: (s) => roomOf(s) },
    {
      header: "Status",
      render: (s) =>
        isLocked(s.id) ? (
          <div className="flex flex-col gap-0.5">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-md bg-amber-500 px-3 py-1 text-xs font-medium text-white">
              <Lock className="h-3 w-3" /> Leave
            </span>
            <span className="text-xs text-gray-500" title={onLeave[s.id].reason}>
              Approved leave {fmtDate(onLeave[s.id].from)} to {fmtDate(onLeave[s.id].to)}
            </span>
          </div>
        ) : canEdit ? (
          <div className="inline-flex rounded-lg border border-gray-200 p-0.5" role="radiogroup" aria-label={`Attendance for ${s.name}`}>
            {MARKS.map((m) => (
              <button
                key={m}
                role="radio"
                aria-checked={marks[s.id] === m}
                onClick={() => setEdits({ ...edits, [s.id]: m })}
                disabled={saving}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition ${
                  marks[s.id] === m
                    ? m === "present" ? "bg-emerald-600 text-white" : m === "absent" ? "bg-rose-600 text-white" : "bg-amber-500 text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        ) : (
          <span className={`inline-flex w-fit items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium capitalize text-white ${marks[s.id] === "present" ? "bg-emerald-600" : marks[s.id] === "leave" ? "bg-amber-500" : "bg-rose-600"}`}>
            {closedIds.has(s.id) && <Lock className="h-3 w-3" />} {marks[s.id]}
          </span>
        ),
    },
  ];

  // ---- daily sheet: one row per student, a column per session ----
  const cell = (sid: string, sess: AttendanceSession) => {
    const rec = savedFor[sess].find((a) => a.studentId === sid);
    return rec ? <StatusBadge>{rec.status}</StatusBadge> : <span className="text-gray-400">–</span>;
  };
  const sheetColumns: Column<Student>[] = [
    { header: "Student", render: (s) => <Person name={s.name} sub={s.regNo} /> },
    { header: "Room", render: (s) => roomOf(s) },
    ...SESSIONS.map((x) => ({ header: x.label, render: (s: Student) => cell(s.id, x.id) })),
  ];

  const studentColumns: Column<StudentDayRow>[] = [
    { header: "Date", render: (r) => fmtDate(r.date) },
    { header: "Student name", render: (r) => r.name },
    { header: "Student phone", render: (r) => r.phone || "–" },
    ...(["morning", "afternoon", "evening"] as const).map((k) => ({
      header: k === "afternoon" ? "Afternoon (optional)" : cap(k),
      render: (r: StudentDayRow) => (r[k] === "–" || r[k] === "Not marked" ? <span className="text-gray-400">{r[k]}</span> : <StatusBadge>{r[k]}</StatusBadge>),
    })),
  ];
  const { rows: studentPage, totalPages: studentPages } = paginate(
    studentRows.filter((r) => !searchTerm.trim() || r.name.toLowerCase().includes(searchTerm.trim().toLowerCase())),
    currentPage
  );
  const studentTotal = studentRows.filter((r) => !searchTerm.trim() || r.name.toLowerCase().includes(searchTerm.trim().toLowerCase())).length;

  const reportColumns: Column<ReportRow>[] = [
    { header: "Student", render: (r) => <Person name={r.s.name} sub={r.s.regNo} /> },
    { header: "Roll calls", render: (r) => r.total },
    { header: "Present", render: (r) => r.present },
    { header: "Absent", render: (r) => r.absent },
    { header: "Leave", render: (r) => r.leave },
    { header: "Attendance", render: (r) => (r.pct === null ? "–" : <StatusBadge tone={r.pct >= 75 ? "green" : "red"}>{`${r.pct}%`}</StatusBadge>) },
  ];
  const { rows: reportPage, totalPages } = paginate(report, currentPage);

  const field = "px-4 py-2.5 text-sm border border-gray-200 rounded-lg bg-white";
  const bar = "flex flex-wrap items-center gap-3 p-4 bg-white dark:bg-gray-900 rounded-lg border border-gray-100 dark:border-gray-800 shadow-sm";

  return (
    <div className="p-6 space-y-6">
      <PageTitle
        icon={CalendarCheck}
        title="Attendance"
        subtitle="Morning and evening roll call every day, afternoon when needed."
      />

      {(perm.create || perm.edit) && (
        <button
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          onClick={() => setScanOpen(true)}
        >
          <ScanLine className="h-4 w-4" /> Scan ID
        </button>
      )}
      <QrScanDialog open={scanOpen} onClose={() => setScanOpen(false)} onMarked={fetchDay} />

      <Tabs
        tabs={[
          { id: "mark", label: "Mark attendance" },
          { id: "sheet", label: "Daily sheet" },
          { id: "student", label: "Student-wise report" },
          { id: "report", label: "Summary %" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {error && <ErrorBox message={error} onRetry={fetchBase} />}

      <div className={bar}>
        {isSuper && (
          <select
            className={field}
            value={hostelFilter}
            onChange={(e) => {
              setHostelFilter(e.target.value);
              setCollegeFilter([]);
              setProgramFilter([]);
              setAyFilter([]);
              setBlockFilter([]);
            }}
            aria-label="Hostel"
          >
            <option value="all">All hostels</option>
            {hostelOptions.map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
        )}
        <MultiSelect ariaLabel="Colleges" placeholder="All colleges" className="w-48"
          options={collegeOptions.map(([id, name]) => ({ value: id, label: name }))} value={collegeFilter} onChange={setCollegeFilter} />
        <MultiSelect ariaLabel="Programs" placeholder="All programs" className="w-48"
          options={programOptions.map((p) => ({ value: p.id, label: collegeFilter.length === 1 || !p.college ? p.name : `${p.name} · ${p.college}` }))} value={programFilter} onChange={setProgramFilter} />
        <MultiSelect ariaLabel="Years of study" placeholder="All years" className="w-40" searchFrom={99}
          options={yearChoices.map((y) => ({ value: y, label: studyYearLabel(y) }))} value={yearFilter} onChange={setYearFilter} />
        <MultiSelect ariaLabel="Academic years" placeholder="All academic years" className="w-48"
          options={ayOptions.map((ay) => ({ value: ay, label: ay }))} value={ayFilter} onChange={setAyFilter} />
        <MultiSelect ariaLabel="Blocks" placeholder="All blocks" className="w-40"
          options={[...blockOptions.map((b) => ({ value: b, label: b })), { value: NO_BED, label: "No bed yet" }]} value={blockFilter} onChange={setBlockFilter} />
        <span className="ml-auto text-sm text-gray-500">{scope.length} of {roster.length} students</span>
      </div>

      {(tab === "mark" || tab === "sheet") && (
        <div className={bar}>
          <input
            type="date"
            className={field}
            value={date}
            max={todayStr()}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            aria-label="Date"
          />
          {tab === "mark" && (
            <>
              <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5" role="tablist" aria-label="Session">
                {SESSIONS.map((x) => {
                  const done = savedFor[x.id].length > 0;
                  return (
                    <button
                      key={x.id}
                      role="tab"
                      aria-selected={session === x.id}
                      onClick={() => setSession(x.id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-medium transition ${
                        session === x.id ? "bg-blue-600 text-white" : "text-gray-700 hover:bg-gray-100"
                      }`}
                    >
                      {done ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4 opacity-50" />}
                      {x.label}
                      {x.optional && <span className="text-[10px] uppercase opacity-70">optional</span>}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <input
            type="text"
            placeholder="Search student"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`${field} min-w-[200px]`}
          />
          {tab === "mark" && (
            <>
              {canEdit && (
                <button
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-sm disabled:opacity-60"
                  onClick={save}
                  disabled={saving || dayLoading || unsaved === 0}
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save changes{unsaved ? ` (${unsaved})` : ""}
                </button>
              )}
              {(perm.create || perm.edit) && !sessionClosed && <>
              <button
                className="ml-auto inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-sm disabled:opacity-60"
                onClick={() => setConfirm("close")}
                disabled={saving || loading || dayLoading || openScope.length === 0 || unsaved > 0}
                title={unsaved ? "Save your changes first" : undefined}
              >
                <Lock className="h-4 w-4" /> Close {sessionLabel(session).toLowerCase()} attendance
              </button></>}
              {user?.role === "superadmin" && closedIds.size > 0 && scope.some((s) => closedIds.has(s.id)) && (
                <button
                  className="ml-auto inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-60"
                  onClick={() => setConfirm("reopen")}
                  disabled={saving || dayLoading}
                >
                  <LockOpen className="h-4 w-4" /> Reopen
                </button>
              )}
            </>
          )}
        </div>
      )}

      {tab === "mark" && (
        <>
          <p className="text-sm text-gray-500">
            {sessionLabel(session)} roll call for {fmtDate(date)}:{" "}
            {sessionClosed ? (
              <span className="font-medium text-rose-700">closed{closedBy ? ` by ${closedBy}` : ""}</span>
            ) : sessionSaved ? (
              <span className="font-medium text-amber-600">open — {openScope.length} of {scope.length} students not closed yet</span>
            ) : (
              <span className="font-medium text-amber-600">open — no scans yet, everyone is absent by default</span>
            )}
          </p>
          <ConfirmDialog
            open={confirm !== null}
            title={confirm === "reopen" ? `Reopen ${sessionLabel(session).toLowerCase()} attendance?` : `Close ${sessionLabel(session).toLowerCase()} attendance?`}
            message={
              confirm === "reopen"
                ? `${fmtDate(date)}: scanning and editing will be allowed again for this session.`
                : `${fmtDate(date)}, ${openScope.length} students: ${willBe.present} present, ${willBe.absent} absent${willBe.leave ? `, ${willBe.leave} on leave` : ""}. After closing, scanning and editing are blocked for this session.`
            }
            confirmLabel={confirm === "reopen" ? "Reopen" : "Close attendance"}
            onConfirm={confirmAction}
            onCancel={() => setConfirm(null)}
          />

          {lockedInScope > 0 && (
            <p className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              <Lock className="h-4 w-4 shrink-0" />
              {lockedInScope} student{lockedInScope > 1 ? "s are" : " is"} on approved leave on {fmtDate(date)}. They are marked “Leave” automatically and cannot be edited.
            </p>
          )}

          <StatStrip
            items={[
              { label: "Present", value: counts.present, tone: "green" },
              { label: "Absent", value: counts.absent, tone: counts.absent ? "red" : undefined },
              { label: "On leave", value: counts.leave, tone: counts.leave ? "amber" : undefined },
            ]}
            bar={[
              { label: "Present", value: counts.present, color: "bg-emerald-500" },
              { label: "Absent", value: counts.absent, color: "bg-rose-500" },
              { label: "On leave", value: counts.leave, color: "bg-amber-400" },
            ]}
          />

          {!loading && scope.length === 0 && (
            <p className="text-sm text-gray-500">No active students match these filters.</p>
          )}
          <DataTable columns={markColumns} data={markRows} loading={loading || dayLoading} />
        </>
      )}

      {tab === "sheet" && (
        <>
          <p className="text-sm text-gray-500">
            {SESSIONS.map((x) => `${x.label}: ${savedFor[x.id].length ? "taken" : x.optional ? "not taken (optional)" : "not taken"}`).join("  ·  ")}
          </p>
          <DataTable columns={sheetColumns} data={scope.filter(matches)} loading={loading || dayLoading} />
        </>
      )}

      {(tab === "report" || tab === "student") && (
        <>
          <div className={bar}>
            <label className="flex items-center gap-2 text-sm text-gray-600">
              From
              <input type="date" className={field} value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} />
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-600">
              To
              <input type="date" className={field} value={to} min={from} max={todayStr()} onChange={(e) => e.target.value && setTo(e.target.value)} />
            </label>
            {tab === "student" && (
              <>
                <input type="text" placeholder="Search student" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className={`${field} min-w-[200px]`} />
                <button
                  className="ml-auto inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm disabled:opacity-60"
                  onClick={exportExcel}
                  disabled={rangeLoading || studentRows.length === 0}
                >
                  <FileSpreadsheet className="h-4 w-4" /> Export to Excel
                </button>
              </>
            )}
            {tab === "report" && <select className={field} value={reportSession} onChange={(e) => setReportSession(e.target.value as SessionFilter)} aria-label="Session">
              <option value="all">All sessions</option>
              {SESSIONS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </select>}
          </div>
          {tab === "student" ? (
            <>
              <p className="text-sm text-gray-500">
                One row per student for every day a roll call was taken. Afternoon is optional: it shows “–” on days it wasn’t taken. The Excel export contains every row for the dates and filters above.
              </p>
              <DataTable
                columns={studentColumns}
                data={studentPage}
                loading={loading || rangeLoading}
                totalEntries={studentTotal}
                currentPage={currentPage}
                totalPages={studentPages}
                onPageChange={setCurrentPage}
              />
            </>
          ) : (
          <>
          <p className="text-sm text-gray-500">
            Percentage = present ÷ roll calls actually taken, so skipping the optional afternoon never counts against a student.
          </p>
          <DataTable
            columns={reportColumns}
            data={reportPage}
            loading={loading || rangeLoading}
            totalEntries={report.length}
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
          </>
          )}
        </>
      )}
    </div>
  );
}
