"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  BedDouble, Building2, CalendarClock, ChevronRight, ClipboardCheck, DoorOpen, GraduationCap, IndianRupee, LayoutDashboard, LogOut, RefreshCw, TrendingUp, UserX, Wallet,
} from "lucide-react";
import MultiSelect from "@/components/MultiSelect";
import { getDashboard, type DashboardData, type PayMode } from "@/app/lib/request/dashboardRequest";
import { listActiveHostels, type HostelOption } from "@/app/lib/request/hostelRequest";
import { allowedYears, seesAllHostels, useUser } from "@/app/lib/auth";
import { fmtDate, money, studyYearLabel } from "@/app/lib/helpers";
import PageTitle from "@/components/PageTitle";
import Spinner from "@/components/Spinner";
import ErrorBox from "@/components/ErrorBox";

/** One colour per meaning, used the same way in every chart. */
const C = {
  good: "#16a34a",   // present / paid
  blue: "#2563eb",   // students / occupied / collected
  violet: "#7c3aed", // staff
  amber: "#f59e0b",  // guests / pending / partly
  red: "#e11d48",    // absent / maintenance / rejected / unpaid
  grey: "#cbd5e1",   // vacant / empty / not marked
};

const MODE_LABEL: Record<PayMode, string> = { online: "Online", cash: "Cash", upi: "UPI", card: "Card", cheque: "Cheque", bank: "Bank transfer" };
const MODE_COLOR: Record<PayMode, string> = { online: "#2563eb", cash: "#16a34a", upi: "#7c3aed", card: "#f59e0b", cheque: "#0891b2", bank: "#64748b" };

interface Slice { name: string; value: number; color: string }

/** A donut with the total in the middle and a legend that spells out every number. */
function DonutCard({ title, hint, slices, centerValue, centerLabel, href, format }: {
  title: string; hint: string; slices: Slice[]; centerValue: string | number; centerLabel: string; href?: string; format?: (n: number) => string;
}) {
  const fmt = format ?? ((n: number) => String(n));
  const total = slices.reduce((n, s) => n + s.value, 0);
  const data = total ? slices.filter((s) => s.value > 0) : [{ name: "No data", value: 1, color: "#e5e7eb" }];
  return (
    <section className="card flex flex-col p-5">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="text-xs text-gray-500">{hint}</p>
        </div>
        {href && (
          <Link href={href as any} className="flex items-center text-xs font-semibold text-blue-700 hover:underline">
            Open <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      <div className="relative h-44">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={data.length > 1 ? 2 : 0} stroke="none">
              {data.map((s) => <Cell key={s.name} fill={s.color} />)}
            </Pie>
            {total > 0 && <Tooltip formatter={(v: number, n: string) => [`${fmt(v)} (${Math.round((v / total) * 100)}%)`, n]} />}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold tabular-nums leading-none">{centerValue}</span>
          <span className="mt-1 text-xs text-gray-500">{centerLabel}</span>
        </div>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
        {slices.map((s) => (
          <li key={s.name} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-gray-600">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
              {s.name}
            </span>
            <span className="font-semibold tabular-nums">{fmt(s.value)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Kpi({ icon: Icon, label, value, note, href, tone = "text-blue-700 bg-blue-50" }: {
  icon: any; label: string; value: string | number; note: string; href: string; tone?: string;
}) {
  return (
    <Link href={href as any} className="card group flex flex-col p-5 transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg motion-reduce:hover:translate-y-0">
      <span className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-slate-500">{label}</span>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}><Icon className="h-5 w-5" /></span>
      </span>
      <span className="mt-1 block text-[1.75rem] font-semibold leading-tight tracking-tight tabular-nums">{value}</span>
      <span className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500">
        <span className="min-w-0 truncate" title={note}>{note}</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
      </span>
    </Link>
  );
}

/** A thin progress bar with its percentage. */
function Meter({ pct, color = "bg-blue-500" }: { pct: number; color?: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-gray-100">
        <span className={`block h-full rounded-full ${color}`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </span>
      <span className="w-9 text-xs tabular-nums text-gray-600">{pct}%</span>
    </span>
  );
}

const shortDay = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric" });
const shortMonth = (m: string) => new Date(m + "-01T00:00:00").toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
/** Compact rupees for chart axes: 1.2L, 45k. */
const rupeesShort = (n: number) => (n >= 10000000 ? `${+(n / 10000000).toFixed(1)}Cr` : n >= 100000 ? `${+(n / 100000).toFixed(1)}L` : n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(n));

export default function DashboardPage() {
  const user = useUser();
  const [d, setD] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hostelFilter, setHostelFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState<string[]>([]);
  const [collegeFilter, setCollegeFilter] = useState<string[]>([]);
  const [programFilter, setProgramFilter] = useState<string[]>([]);
  const [academicFilter, setAcademicFilter] = useState<string[]>([]);
  const [hostels, setHostels] = useState<HostelOption[]>([]);
  const canPickHostel = seesAllHostels(user);
  const yearChoices = allowedYears(user);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setD(await getDashboard({ hostelId: hostelFilter, years: yearFilter, instituteIds: collegeFilter, programIds: programFilter, academicYears: academicFilter })); // the only data request this page makes
    } catch (e: any) {
      setError(e.message || "Failed to load the dashboard.");
    } finally {
      setLoading(false);
    }
  }, [hostelFilter, yearFilter, collegeFilter, programFilter, academicFilter]);

  useEffect(() => { load(); }, [load]);
  // A ticked program that is not in the chosen colleges any more is un-ticked.
  useEffect(() => {
    if (!d) return;
    const ok = d.filters.programs ?? [];
    setProgramFilter((cur) => {
      const next = cur.filter((id) => ok.some((p) => p.programId === id));
      return next.length === cur.length ? cur : next;
    });
  }, [d]);
  useEffect(() => {
    if (canPickHostel) listActiveHostels().then(setHostels).catch(() => setHostels([]));
  }, [canPickHostel]);

  if (loading && !d) return <Spinner />;
  if (error || !d) return <div className="p-6"><ErrorBox message={error || "No data."} onRetry={load} /></div>;

  const { access, rooms, beds, floors, blocks, attendance, leaves, payments, people } = d;
  const att = attendance?.today;
  const anything = access.occupancy || access.attendance || access.leaves || access.payments || access.students || access.staff || access.guests;
  const sessionName = att?.session ? att.session[0].toUpperCase() + att.session.slice(1) : "";
  const collegeLabel = (id: string) => {
    const c = d.filters.colleges.find((x) => x.instituteId === id);
    return c?.shortName || c?.name || "College";
  };
  const programs = d.filters.programs ?? [];
  const programLabel = (p: { name: string; instituteId: string }) =>
    collegeFilter.length === 1 ? p.name : `${p.name} · ${collegeLabel(p.instituteId)}`;
  const yearNote =
    (yearFilter.length ? ` · ${[...yearFilter].sort().map(studyYearLabel).join(", ")}` : "") +
    (collegeFilter.length ? ` · ${collegeFilter.map(collegeLabel).join(", ")}` : "") +
    (programFilter.length ? ` · ${programFilter.map((id) => programs.find((p) => p.programId === id)?.name).filter(Boolean).join(", ")}` : "") +
    (academicFilter.length ? ` · ${academicFilter.join(", ")}` : "");

  const roomSlices: Slice[] = rooms ? [
    { name: "Full", value: rooms.full, color: C.blue },
    { name: "Partly filled", value: rooms.partlyFilled, color: C.amber },
    { name: "Empty", value: rooms.empty, color: C.grey },
    { name: "Maintenance", value: rooms.maintenance, color: C.red },
  ] : [];
  const bedSlices: Slice[] = beds ? [
    { name: "Students", value: beds.byKind.student, color: C.blue },
    { name: "Staff", value: beds.byKind.staff, color: C.violet },
    { name: "Guests", value: beds.byKind.guest, color: C.amber },
    { name: "Vacant", value: beds.vacant, color: C.grey },
  ] : [];
  const attSlices: Slice[] = att ? [
    { name: "Present", value: att.present, color: C.good },
    { name: "Absent", value: att.absent, color: C.red },
    { name: "On leave", value: att.leave, color: C.amber },
    { name: "Not marked", value: att.notMarked, color: C.grey },
  ] : [];
  const leaveSlices: Slice[] = leaves ? [
    { name: "Pending", value: leaves.pending, color: C.amber },
    { name: "Approved", value: leaves.approved, color: C.good },
    { name: "Rejected", value: leaves.rejected, color: C.red },
  ] : [];
  const feeSlices: Slice[] = payments ? [
    { name: "Fully paid", value: payments.status.paid, color: C.good },
    { name: "Part paid", value: payments.status.partial, color: C.amber },
    { name: "Not paid", value: payments.status.unpaid, color: C.red },
  ] : [];
  const modeSlices: Slice[] = payments ? payments.byMode.map((m) => ({ name: MODE_LABEL[m.mode] ?? m.mode, value: m.amount, color: MODE_COLOR[m.mode] ?? C.grey })) : [];
  const trend = attendance ? attendance.trend.map((t) => ({ day: shortDay(t.date), Present: t.present, Absent: t.absent, "On leave": t.leave })) : [];
  const monthly = payments ? payments.monthlyTrend.map((m) => ({ month: shortMonth(m.month), Collected: m.amount })) : [];

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle icon={LayoutDashboard} title="Dashboard" subtitle={`Hostel summary for ${fmtDate(d.date)}${yearNote}.`} />
        <div className="flex flex-wrap items-center gap-2">
          {canPickHostel && hostels.length > 0 && (
            <select value={hostelFilter} onChange={(e) => setHostelFilter(e.target.value)} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm" aria-label="Hostel">
              <option value="all">All hostels</option>
              {hostels.map((h) => <option key={h.hostelId} value={h.hostelId}>{h.name}</option>)}
            </select>
          )}
          {yearChoices.length > 0 && (
            <MultiSelect ariaLabel="Years of study" placeholder={yearChoices.length === 5 ? "All years" : "All my years"} searchFrom={99} className="w-44"
              options={yearChoices.map((y) => ({ value: y, label: studyYearLabel(y) }))} value={yearFilter} onChange={setYearFilter} />
          )}
          {d.filters.colleges.length > 0 && (
            <MultiSelect ariaLabel="Colleges" placeholder="All colleges" className="w-48"
              options={d.filters.colleges.map((c) => ({ value: c.instituteId, label: c.shortName || c.name }))} value={collegeFilter} onChange={setCollegeFilter} />
          )}
          {programs.length > 0 && (
            <MultiSelect ariaLabel="Programs" placeholder="All programs" className="w-48"
              options={programs.map((p) => ({ value: p.programId, label: programLabel(p) }))} value={programFilter} onChange={setProgramFilter} />
          )}
          {d.filters.academicYears.length > 0 && (
            <MultiSelect ariaLabel="Academic years" placeholder="All academic years" className="w-48"
              options={d.filters.academicYears.map((y) => ({ value: y, label: y }))} value={academicFilter} onChange={setAcademicFilter} />
          )}
          <button onClick={load} disabled={loading} className="row-btn" aria-label="Refresh dashboard">
            <RefreshCw className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </div>

      {!anything && (
        <div className="card mx-auto max-w-md p-8 text-center">
          <h2 className="text-lg font-semibold">Nothing to show yet</h2>
          <p className="mt-1 text-sm text-gray-500">Your account has no view access to any module yet. Ask an admin to give you access.</p>
        </div>
      )}

      {/* Headline numbers */}
      {anything && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
          {rooms && beds && (
            <>
              <Kpi icon={Building2} label="Total rooms" value={rooms.total} note={`${rooms.maintenance} under maintenance`} href="/rooms" />
              <Kpi icon={DoorOpen} label="Available rooms" value={rooms.available} note="Have at least one free bed" href="/allocation" tone="text-green-700 bg-green-50" />
              {/* <Kpi icon={BedDouble} label="Occupied rooms" value={rooms.occupied} note={`${beds.occupied} of ${beds.total} beds in use (${beds.occupancyPct}%)`} href="/floor-map" /> */}
            </>
          )}
          {people.students && (
            <>
              <Kpi icon={GraduationCap} label="Current students" value={people.students.active} note={`${people.students.allocated} with a bed, ${people.students.unallocated} without`} href="/students" tone="text-blue-700 bg-blue-50" />
              <Kpi icon={LogOut} label="Vacated students" value={people.students.vacated} note={people.students.vacated ? "Left the hostel, login disabled" : "No one has vacated"} href="/students?tab=vacated" tone="text-slate-700 bg-slate-100" />
            </>
          )}
          {att && (
            <>
              <Kpi
                icon={ClipboardCheck}
                label={att.session ? `Present today (${sessionName})` : "Present today"}
                value={att.marked ? `${att.present} / ${att.marked}` : "Not marked"}
                note={att.marked ? `${att.absent} absent, ${att.leave} on leave` : "Roll call pending"}
                href="/attendance"
                tone="text-emerald-700 bg-emerald-50"
              />
              <Kpi icon={UserX} label="Absent today" value={att.absent} note={leaves ? `${leaves.onLeaveToday} on approved leave` : `${att.leave} on leave`} href="/attendance" tone="text-rose-700 bg-rose-50" />
            </>
          )}
          {leaves && (
            <Kpi icon={CalendarClock} label="Leave requests waiting" value={leaves.pending} note={leaves.pending ? "Need a decision" : "All clear"} href="/leaves" tone="text-amber-700 bg-amber-50" />
          )}
          {payments && (
            <>
              <Kpi icon={IndianRupee} label="Fees collected" value={money(payments.collected)} note={`${payments.collectedPct}% of ${money(payments.totalFee)}`} href="/payments" tone="text-green-700 bg-green-50" />
              <Kpi icon={Wallet} label="Balance to collect" value={money(payments.balance)} note={`${payments.status.partial + payments.status.unpaid} fee records with dues`} href="/fees" tone="text-rose-700 bg-rose-50" />
              <Kpi icon={TrendingUp} label="Collected today" value={money(payments.today.amount)} note={`${payments.today.count} payments · ${money(payments.month.amount)} this month`} href="/payments" tone="text-blue-700 bg-blue-50" />
            </>
          )}
        </div>
      )}

      {/* Pie charts */}
      {(rooms || att || leaves) && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
          {rooms && <DonutCard title="Rooms" hint="Every room by how full it is" slices={roomSlices} centerValue={rooms.total} centerLabel="rooms" href="/rooms" />}
          {beds && <DonutCard title="Beds" hint="Who is sleeping in the hostel" slices={bedSlices} centerValue={`${beds.occupancyPct}%`} centerLabel={`${beds.occupied} of ${beds.total} beds`} href="/floor-map" />}
          {att && (
            <DonutCard
              title="Attendance today"
              hint={att.session ? `${sessionName} roll call, ${att.totalStudents} students` : "No roll call yet today"}
              slices={attSlices}
              centerValue={att.marked ? `${att.presentPct}%` : "–"}
              centerLabel="present"
              href="/attendance"
            />
          )}
          {leaves && <DonutCard title="Leave requests" hint="All requests by status" slices={leaveSlices} centerValue={leaves.pending} centerLabel="waiting" href="/leaves" />}
        </div>
      )}

      {/* Fees and payments */}
      {payments && (
        <>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1.6fr]">
            {/* <DonutCard
              title="Fee status"
              hint="Fee records by how much is paid"
              slices={feeSlices}
              centerValue={`${payments.collectedPct}%`}
              centerLabel="collected"
              href="/fees"
            /> */}
            {/* <DonutCard
              title="How fees were paid"
              hint="Money received, by payment mode"
              slices={modeSlices}
              centerValue={money(payments.collected)}
              centerLabel="received"
              href="/payments"
              format={money}
            /> */}
            {/* <section className="card p-5">
              <h2 className="text-base font-semibold">Collection, last 6 months</h2>
              <p className="mb-4 text-xs text-gray-500">Money received each month (confirmed payments only).</p>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthly} margin={{ left: -4 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                    <YAxis tickFormatter={rupeesShort} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: "#f3f4f6" }} formatter={(v: number) => money(v)} />
                    <Bar dataKey="Collected" fill={C.blue} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {(payments.pendingOnline > 0 || payments.studentsWithoutFee > 0) && (
                <p className="mt-3 border-t border-gray-100 pt-3 text-xs text-gray-500">
                  {payments.pendingOnline > 0 && <>{payments.pendingOnline} online checkout{payments.pendingOnline > 1 ? "s" : ""} not finished in the last 24 hours. </>}
                  {payments.studentsWithoutFee > 0 && <>{payments.studentsWithoutFee} active student{payments.studentsWithoutFee > 1 ? "s have" : " has"} no fee set for the current year.</>}
                </p>
              )}
            </section> */}
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <section className="card p-5">
              <h2 className="text-base font-semibold">Year-wise fees</h2>
              <p className="mb-3 text-xs text-gray-500">Fee of each year of study: total, paid and balance.</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 text-left text-xs text-gray-500">
                      <th className="py-2 font-medium">Year</th>
                      <th className="py-2 text-right font-medium">Total</th>
                      <th className="py-2 text-right font-medium">Paid</th>
                      <th className="py-2 text-right font-medium">Balance</th>
                      <th className="py-2 pl-3 font-medium">Paid</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.byYear.map((y) => (
                      <tr key={y.year} className="border-b border-gray-50 last:border-0">
                        <td className="py-2 font-medium">{y.label}<span className="block text-xs font-normal text-gray-500">{y.students} students</span></td>
                        <td className="py-2 text-right tabular-nums">{money(y.total)}</td>
                        <td className="py-2 text-right tabular-nums">{money(y.paid)}</td>
                        <td className="py-2 text-right tabular-nums">{money(y.balance)}</td>
                        <td className="py-2 pl-3"><Meter pct={y.pct} color="bg-green-500" /></td>
                      </tr>
                    ))}
                    {!payments.byYear.length && <tr><td colSpan={5} className="py-4 text-center text-gray-500">No fees set yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold">Latest payments</h2>
                  <p className="text-xs text-gray-500">Newest confirmed payments</p>
                </div>
                <Link href="/payments" className="flex items-center text-xs font-semibold text-blue-700 hover:underline">All <ChevronRight className="h-3.5 w-3.5" /></Link>
              </div>
              <ul className="space-y-3">
                {payments.recent.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 text-sm">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-50 text-green-700"><IndianRupee className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{p.name}{p.college && <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700">{p.college}</span>}</span>
                      <span className="block truncate text-xs text-gray-500">{MODE_LABEL[p.mode] ?? p.mode} · {fmtDate(p.paidAt)}{p.receiptNo ? ` · ${p.receiptNo}` : ""}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{money(p.amount)}</span>
                  </li>
                ))}
                {!payments.recent.length && <li className="text-sm text-gray-500">No payments in the last 6 months.</li>}
              </ul>
            </section>

            <section className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold">Highest dues</h2>
                  <p className="text-xs text-gray-500">Students with the most balance to pay</p>
                </div>
                <Link href="/payments" className="flex items-center text-xs font-semibold text-blue-700 hover:underline">Invoices <ChevronRight className="h-3.5 w-3.5" /></Link>
              </div>
              <ul className="space-y-3">
                {payments.defaulters.map((s) => (
                  <li key={s.studentId} className="flex items-center gap-3 text-sm">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-700"><Wallet className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{s.name}{s.college && <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700">{s.college}</span>}</span>
                      <span className="block truncate text-xs text-gray-500">{s.year ? `${studyYearLabel(s.year)} · ` : ""}paid {money(s.paid)} of {money(s.total)}</span>
                    </span>
                    <span className="font-semibold tabular-nums text-rose-700">{money(s.balance)}</span>
                  </li>
                ))}
                {!payments.defaulters.length && <li className="text-sm text-gray-500">No dues. Everyone has paid.</li>}
              </ul>
            </section>
          </div>
        </>
      )}

      

      {/* Floor-wise + leave requests */}
      {(floors || leaves) && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
          {floors && (
            <section className="card p-5">
              <h2 className="text-base font-semibold">Floor-wise occupancy</h2>
              <p className="mb-4 text-xs text-gray-500">Beds on each floor, added up across all blocks.</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={floors} margin={{ left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: "#f3f4f6" }} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="occupied" name="Occupied beds" stackId="b" fill={C.blue} />
                    <Bar dataKey="vacant" name="Vacant beds" stackId="b" fill={C.grey} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 text-left text-xs text-gray-500">
                      <th className="py-2 font-medium">Floor</th>
                      <th className="py-2 text-right font-medium">Rooms</th>
                      <th className="py-2 text-right font-medium">Beds</th>
                      <th className="py-2 text-right font-medium">Occupied</th>
                      <th className="py-2 text-right font-medium">Vacant</th>
                      <th className="py-2 pl-4 font-medium">Full</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...floors].reverse().map((f) => (
                      <tr key={f.floor} className="border-b border-gray-50 last:border-0">
                        <td className="py-2 font-medium">{f.label}</td>
                        <td className="py-2 text-right tabular-nums">{f.rooms}</td>
                        <td className="py-2 text-right tabular-nums">{f.beds}</td>
                        <td className="py-2 text-right tabular-nums">{f.occupied}</td>
                        <td className="py-2 text-right tabular-nums">{f.vacant}</td>
                        <td className="py-2 pl-4"><Meter pct={f.occupancyPct} /></td>
                      </tr>
                    ))}
                    {!floors.length && <tr><td colSpan={6} className="py-4 text-center text-gray-500">No blocks or rooms yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {leaves && (
            <section className="card flex flex-col p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold">Leave requests waiting</h2>
                  <p className="text-xs text-gray-500">{leaves.pending} pending, {leaves.onLeaveToday} students on leave today</p>
                </div>
                <Link href="/leaves" className="flex items-center text-xs font-semibold text-blue-700 hover:underline">All <ChevronRight className="h-3.5 w-3.5" /></Link>
              </div>
              <ul className="space-y-4">
                {leaves.pendingList.map((l) => (
                  <li key={l.id} className="flex gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800"><CalendarClock className="h-4 w-4" /></span>
                    <div className="min-w-0 text-sm">
                      <p className="font-semibold">{l.name}{l.year && <span className="ml-2 text-xs font-normal text-gray-500">{studyYearLabel(l.year)}</span>}</p>
                      <p className="text-gray-500">{fmtDate(l.from)} to {fmtDate(l.to)}</p>
                      <p className="truncate text-gray-500" title={l.reason}>{l.reason}</p>
                      <Link href="/leaves" className="font-semibold text-blue-700 hover:underline">Review request</Link>
                    </div>
                  </li>
                ))}
                {!leaves.pendingList.length && <li className="text-sm text-gray-500">No leave requests are waiting.</li>}
              </ul>
              {leaves.pending > leaves.pendingList.length && (
                <Link href="/leaves" className="mt-4 text-sm font-semibold text-blue-700 hover:underline">
                  + {leaves.pending - leaves.pendingList.length} more
                </Link>
              )}
            </section>
          )}
        </div>
      )}

      {/* Attendance trend + absentees */}
      {att && attendance && (
        <>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
            <section className="card p-5">
              <h2 className="text-base font-semibold">Attendance, last 7 days</h2>
              <p className="mb-4 text-xs text-gray-500">Each bar uses that day’s latest roll call. Students on approved leave count as “On leave”.</p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trend} margin={{ left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                    <XAxis dataKey="day" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: "#f3f4f6" }} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="Present" stackId="a" fill={C.good} />
                    <Bar dataKey="On leave" stackId="a" fill={C.amber} />
                    <Bar dataKey="Absent" stackId="a" fill={C.red} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold">Absent today</h2>
                <Link href="/attendance" className="flex items-center text-xs font-semibold text-blue-700 hover:underline">Attendance <ChevronRight className="h-3.5 w-3.5" /></Link>
              </div>
              <ul className="space-y-3">
                {att.absentees.map((a) => (
                  <li key={a.studentId} className="flex items-center gap-3 text-sm">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-700"><UserX className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1 truncate font-medium">{a.name}{a.year && <span className="ml-2 text-xs font-normal text-gray-500">{studyYearLabel(a.year)}</span>}</span>
                    {a.room && <span className="text-xs text-gray-500">Room {a.room}</span>}
                  </li>
                ))}
                {!att.absentees.length && (
                  <li className="text-sm text-gray-500">{att.marked ? "Everyone is accounted for." : "Roll call has not been taken yet."}</li>
                )}
              </ul>
              {(people.students || people.staff || people.guestsInside !== undefined) && (
                <p className="mt-4 border-t border-gray-100 pt-3 text-xs text-gray-500">
                  {[
                    people.students && `${people.students.active} students, ${people.students.unallocated} without a bed`,
                    people.staff && `${people.staff.active} staff`,
                    people.guestsInside !== undefined && `${people.guestsInside} guests inside`,
                  ].filter(Boolean).join(" · ")}
                </p>
              )}
            </section>
          </div>

          {/* Year-wise attendance */}
          {att.byYear.length > 0 && (
            <section className="card p-5">
              <h2 className="text-base font-semibold">Year-wise attendance</h2>
              <p className="mb-3 text-xs text-gray-500">
                {att.session ? `${sessionName} roll call today` : "No roll call yet today"}, split by year of study.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 text-left text-xs text-gray-500">
                      <th className="py-2 font-medium">Year</th>
                      <th className="py-2 text-right font-medium">Students</th>
                      <th className="py-2 text-right font-medium">Present</th>
                      <th className="py-2 text-right font-medium">Absent</th>
                      <th className="py-2 text-right font-medium">On leave</th>
                      <th className="py-2 text-right font-medium">Not marked</th>
                      <th className="py-2 pl-4 font-medium">Present</th>
                    </tr>
                  </thead>
                  <tbody>
                    {att.byYear.map((y) => (
                      <tr key={y.year} className="border-b border-gray-50 last:border-0">
                        <td className="py-2 font-medium">{y.label}</td>
                        <td className="py-2 text-right tabular-nums">{y.total}</td>
                        <td className="py-2 text-right tabular-nums">{y.present}</td>
                        <td className="py-2 text-right tabular-nums">{y.absent}</td>
                        <td className="py-2 text-right tabular-nums">{y.leave}</td>
                        <td className="py-2 text-right tabular-nums">{y.notMarked}</td>
                        <td className="py-2 pl-4"><Meter pct={y.total ? Math.round((y.present / y.total) * 100) : 0} color="bg-green-500" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      {/* People, when there is no attendance card to carry the line */}
      {!att && people.students && (
        <section className="card p-5">
          <h2 className="text-base font-semibold">Students</h2>
          <p className="mb-3 text-xs text-gray-500">{people.students.active} current, {people.students.vacated} vacated, {people.students.unallocated} without a bed.</p>
          <ul className="grid gap-2 text-sm sm:grid-cols-3 xl:grid-cols-5">
            {people.students.byYear.map((y) => (
              <li key={y.year} className="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2">
                <span className="text-gray-600">{y.label}</span>
                <span className="font-semibold tabular-nums">{y.count}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Recently vacated students */}
      {people.students && people.students.vacated > 0 && (
        <section className="card p-5">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Recently vacated students</h2>
              <p className="text-xs text-gray-500">{people.students.vacated} vacated in total. They are inactive and cannot log in.</p>
            </div>
            <Link href={"/students?tab=vacated" as any} className="flex items-center text-xs font-semibold text-blue-700 hover:underline">
              View all <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <ul className="divide-y divide-gray-100">
            {people.students.vacatedList.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">
                  {v.name}{v.year && <span className="ml-2 text-xs font-normal text-gray-500">{studyYearLabel(v.year)}</span>}
                </span>
                <span className="text-xs text-gray-500">{v.reason || "No reason given"}</span>
                <span className="text-xs tabular-nums text-gray-500">{fmtDate(v.vacatedAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Block-wise */}
      {blocks && blocks.length > 0 && (
        <section className="card p-5">
          <h2 className="text-base font-semibold">Block-wise</h2>
          <p className="mb-4 text-xs text-gray-500">Occupied beds on each floor of each block.</p>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {blocks.map((b) => (
              <div key={b.id} className="rounded-xl border border-gray-100 p-4">
                <div className="mb-3 flex items-baseline justify-between">
                  <h3 className="font-semibold">{b.name}</h3>
                  <span className="text-xs text-gray-500">{b.rooms} rooms · {b.occupied}/{b.beds} beds · {b.occupancyPct}%</span>
                </div>
                <ul className="space-y-2">
                  {[...b.floors].reverse().map((f) => (
                    <li key={f.floor} className="grid grid-cols-[5.5rem_1fr_4rem] items-center gap-3 text-xs">
                      <span className="text-gray-600">{f.label}</span>
                      <span className="h-2 overflow-hidden rounded-full bg-gray-100">
                        <span className="block h-full rounded-full bg-blue-500" style={{ width: `${f.occupancyPct}%` }} />
                      </span>
                      <span className="text-right tabular-nums text-gray-600">{f.occupied}/{f.beds}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
