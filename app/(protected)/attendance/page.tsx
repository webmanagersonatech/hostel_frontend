"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { CalendarCheck, Loader2, Save, CheckCircle2, Circle, FileSpreadsheet, Lock } from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "react-toastify";
import { listStudents, type Student } from "@/app/lib/request/studentRequest";
import { useUser, seesAllHostels, usePerm, allowedYears } from "@/app/lib/auth";
import {
  listAttendance,
  listOnLeave,
  saveAttendance,
  SESSIONS,
  sessionLabel,
  type AttendanceMark,
  type AttendanceRecord,
  type AttendanceSession,
  type OnLeaveStudent,
} from "@/app/lib/request/attendanceRequest";
import { fmtDate, normStudyYear, paginate, studyYearLabel, todayStr } from "@/app/lib/helpers";
import { DataTable, type Column } from "@/components/Tablecomponents";
import PageTitle from "@/components/PageTitle";
import Tabs from "@/components/Tabs";
import StatStrip from "@/components/StatStrip";
import StatusBadge from "@/components/StatusBadge";
import Person from "@/components/Person";
import ErrorBox from "@/components/ErrorBox";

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
  const [collegeFilter, setCollegeFilter] = useState("all");
  const [ayFilter, setAyFilter] = useState("all");
  /** Year of study: all | "1" (1st year) | "2" ... */
  const [yearFilter, setYearFilter] = useState("all");
  const yearChoices = allowedYears(user);
  const [blockFilter, setBlockFilter] = useState("all");
  /** Students whose leave is APPROVED for the chosen date: always "leave", cannot be edited. */
  const [onLeave, setOnLeave] = useState<Record<string, OnLeaveStudent>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("mark");

  // marking
  const [date, setDate] = useState(todayStr());
  const [session, setSession] = useState<AttendanceSession>(defaultSession());
  const [dayAtt, setDayAtt] = useState<AttendanceRecord[]>([]);
  const [dayLoading, setDayLoading] = useState(false);
  const [marks, setMarks] = useState<Record<string, AttendanceMark>>({});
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
      const year: Record<string, string> = yearFilter !== "all" ? { year: yearFilter } : {};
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
      const year: Record<string, string> = yearFilter !== "all" ? { year: yearFilter } : {};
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
  useEffect(() => setCurrentPage(1), [from, to, reportSession, tab, hostelFilter, collegeFilter, blockFilter, yearFilter, ayFilter]);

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
          (collegeFilter === "all" || (s.collegeId || s.college) === collegeFilter) &&
          (ayFilter === "all" || s.academicYear === ayFilter) &&
          (yearFilter === "all" || normStudyYear(s.year) === yearFilter) &&
          (blockFilter === "all" || (blockFilter === NO_BED ? !blockOf(s) : blockOf(s) === blockFilter))
      ),
    [roster, hostelFilter, collegeFilter, ayFilter, yearFilter, blockFilter]
  );
  const scopeIds = useMemo(() => new Set(scope.map((s) => s.id)), [scope]);

  const savedFor = useMemo(() => {
    const m: Record<AttendanceSession, AttendanceRecord[]> = { morning: [], afternoon: [], evening: [] };
    dayAtt.forEach((a) => m[a.session]?.push(a));
    return m;
  }, [dayAtt]);
  const savedInScope = savedFor[session].filter((a) => scopeIds.has(a.studentId));
  const sessionSaved = savedInScope.length > 0;

  // Load this session's saved marks; otherwise default to present.
  // A student on APPROVED leave that day is always "leave" - whatever was saved before.
  useEffect(() => {
    if (loading || dayLoading) return;
    const saved = Object.fromEntries(savedFor[session].map((a) => [a.studentId, a.status]));
    setMarks(
      Object.fromEntries(
        roster.map((s) => [s.id, onLeave[s.id] ? "leave" : (saved[s.id] as AttendanceMark) ?? "present"])
      )
    );
  }, [loading, dayLoading, date, session, savedFor, onLeave, roster]);

  const isLocked = (id: string) => !!onLeave[id];
  const lockedInScope = scope.filter((s) => isLocked(s.id)).length;

  const roomOf = (s: Student) => {
    const b = blockOf(s);
    const n = (s as any).roomNumber as string;
    return b || n ? `${b}${b && n ? "-" : ""}${n}` : "No bed yet";
  };

  const counts = { present: 0, absent: 0, leave: 0 };
  scope.forEach((s) => marks[s.id] && counts[marks[s.id]]++);

  async function save() {
    setSaving(true);
    try {
      const toSave = Object.fromEntries(scope.map((s) => [s.id, isLocked(s.id) ? "leave" : marks[s.id]])) as Record<string, AttendanceMark>;
      const r = await saveAttendance(date, session, toSave);
      toast.success(
        `${sessionLabel(session)} attendance saved for ${scope.length} students (${fmtDate(date)})${r.lockedOnLeave ? ` - ${r.lockedOnLeave} on approved leave` : ""}.`
      );
      await fetchDay();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  // "Mark all" never touches a student on approved leave.
  const markAll = (m: AttendanceMark) =>
    setMarks((cur) => ({ ...cur, ...Object.fromEntries(scope.filter((s) => !isLocked(s.id)).map((s) => [s.id, m])) }));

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
        ) : (
        <div className="inline-flex rounded-lg border border-gray-200 p-0.5" role="radiogroup" aria-label={`Attendance for ${s.name}`}>
          {MARKS.map((m) => (
            <button
              key={m}
              role="radio"
              aria-checked={marks[s.id] === m}
              onClick={() => setMarks({ ...marks, [s.id]: m })}
              className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition ${
                marks[s.id] === m
                  ? m === "present"
                    ? "bg-emerald-600 text-white"
                    : m === "absent"
                    ? "bg-rose-600 text-white"
                    : "bg-amber-500 text-white"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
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
              setCollegeFilter("all");
              setAyFilter("all");
              setBlockFilter("all");
            }}
            aria-label="Hostel"
          >
            <option value="all">All hostels</option>
            {hostelOptions.map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
        )}
        <select className={field} value={collegeFilter} onChange={(e) => setCollegeFilter(e.target.value)} aria-label="College">
          <option value="all">All colleges</option>
          {collegeOptions.map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
        <select className={field} value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} aria-label="Year of study">
          <option value="all">All years</option>
          {yearChoices.map((y) => (
            <option key={y} value={y}>{studyYearLabel(y)}</option>
          ))}
        </select>
        <select className={field} value={ayFilter} onChange={(e) => setAyFilter(e.target.value)} aria-label="Academic year">
          <option value="all">All academic years</option>
          {ayOptions.map((ay) => (
            <option key={ay} value={ay}>{ay}</option>
          ))}
        </select>
        <select className={field} value={blockFilter} onChange={(e) => setBlockFilter(e.target.value)} aria-label="Block">
          <option value="all">All blocks</option>
          {blockOptions.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
          <option value={NO_BED}>No bed yet</option>
        </select>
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
              <button className="px-4 py-2.5 text-sm font-medium rounded-lg border border-gray-200 bg-white hover:bg-gray-50" onClick={() => markAll("present")}>
                Mark all present
              </button>
              {(perm.create || perm.edit) && <button
                className="ml-auto inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-gradient-to-b from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white shadow-sm disabled:opacity-60"
                onClick={save}
                disabled={saving || dayLoading || scope.length === 0}
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {sessionSaved ? "Update" : "Save"} {sessionLabel(session).toLowerCase()} ({scope.length})
              </button>}
            </>
          )}
        </div>
      )}

      {tab === "mark" && (
        <>
          <p className="text-sm text-gray-500">
            {sessionLabel(session)} roll call for {fmtDate(date)}:{" "}
            {sessionSaved ? (
              <span className="font-medium text-emerald-700">
                saved for {savedInScope.length} of {scope.length} students{savedInScope[0]?.markedByName ? ` by ${savedInScope[0].markedByName}` : ""} — saving again updates it
              </span>
            ) : (
              <span className="font-medium text-amber-600">not taken yet</span>
            )}
          </p>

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
