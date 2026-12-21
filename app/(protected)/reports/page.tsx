"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  BarChart3, BedDouble, CalendarClock, ClipboardCheck, Download, HardHat, Printer, Search, UserCheck, UserPlus, Users,
} from "lucide-react";
import { getReport, type ReportCatalogItem, type ReportData, type ReportType } from "@/app/lib/request/reportRequest";
import { fmtDate, paginate } from "@/app/lib/helpers";
import ExportModal from "@/components/ExportModal";
import PageTitle from "@/components/PageTitle";
import Spinner from "@/components/Spinner";
import ErrorBox from "@/components/ErrorBox";

const ICONS: Record<ReportType, any> = {
  occupancy: BedDouble,
  residents: Users,
  unallocated: UserPlus,
  attendance: ClipboardCheck,
  leaves: CalendarClock,
  guests: UserCheck,
  staff: HardHat,
};

/** The catalog is also sent by the backend; this copy lets the menu show before the first report arrives. */
const FALLBACK: ReportCatalogItem[] = [
  { id: "occupancy", title: "Room occupancy", desc: "", dateRange: false, blockFilter: true, statusOptions: [] },
];

const STATUS_TONE: Record<string, string> = {
  Full: "bg-blue-50 text-blue-700", "Partly filled": "bg-amber-50 text-amber-700", Empty: "bg-gray-100 text-gray-600", Maintenance: "bg-rose-50 text-rose-700",
  pending: "bg-amber-50 text-amber-700", approved: "bg-green-50 text-green-700", rejected: "bg-rose-50 text-rose-700",
  staying: "bg-green-50 text-green-700", registered: "bg-blue-50 text-blue-700", vacated: "bg-gray-100 text-gray-600",
  active: "bg-green-50 text-green-700", inactive: "bg-gray-100 text-gray-600",
};
const BADGE_KEYS = new Set(["status"]);
const inputCls = "h-9 rounded-lg border border-gray-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40";

const PAGE = 15;

export default function ReportsPage() {
  const [type, setType] = useState<ReportType>("occupancy");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [blockId, setBlockId] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ReportData | null>(null);
  const [catalog, setCatalog] = useState<ReportCatalogItem[]>(FALLBACK);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const r = await getReport({ type, from, to, blockId, status });
      setData(r);
      setCatalog(r.catalog);
      // First load tells us the default dates; keep them in the pickers.
      if (!from) setFrom(r.filters.from);
      if (!to) setTo(r.filters.to);
    } catch (e: any) {
      setError(e.message || "Failed to load the report.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, from, to, blockId, status]);

  useEffect(() => { load(); }, [load]);

  function pick(t: ReportType) {
    if (t === type) return;
    setType(t);
    setBlockId("");
    setStatus("");
    setSearch("");
    // each report starts with its own dates (period reports fill them in, the others start empty)
    setFrom("");
    setTo("");
    setPage(1);
  }

  const rows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.rows;
    return data.rows.filter((r) => Object.values(r).some((v) => String(v ?? "").toLowerCase().includes(q)));
  }, [data, search]);
  const { rows: pageRows, totalPages } = paginate(rows, page, PAGE);
  useEffect(() => setPage(1), [search, data]);

  /** Export rows use the column labels as headers, in the same order as the table. */
  const exportRows = useMemo(
    () => (data ? rows.map((r) => Object.fromEntries(data.columns.map((c) => [c.label, r[c.key] ?? ""]))) : []),
    [data, rows]
  );

  const active = catalog.find((c) => c.id === type);

  return (
    <div className="space-y-6 p-6">
      <PageTitle icon={BarChart3} title="Reports" subtitle="Pick a report, set the filters, then print it or export it as Excel, CSV or PDF." />

      <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
        {/* Report menu */}
        <nav className="no-print card h-fit p-2" aria-label="Reports">
          {catalog.map((c) => {
            const Icon = ICONS[c.id] ?? BarChart3;
            return (
              <button
                key={c.id}
                onClick={() => pick(c.id)}
                className={clsx(
                  "flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition",
                  type === c.id ? "bg-blue-50 text-blue-800" : "text-gray-700 hover:bg-gray-50"
                )}
                aria-current={type === c.id}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <span className="block text-sm font-semibold">{c.title}</span>
                  {c.desc && <span className="block text-xs font-normal text-gray-500">{c.desc}</span>}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 space-y-6">
          {/* Filters */}
          <div className="no-print card flex flex-wrap items-end gap-3 p-4">
            {active?.dateRange && (
              <>
                <label className="text-xs font-medium text-gray-500">From
                  <input type="date" className={clsx(inputCls, "mt-1 block")} value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
                </label>
                <label className="text-xs font-medium text-gray-500">To
                  <input type="date" className={clsx(inputCls, "mt-1 block")} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
                </label>
              </>
            )}
            {active?.blockFilter && (
              <label className="text-xs font-medium text-gray-500">Block
                <select className={clsx(inputCls, "mt-1 block")} value={blockId} onChange={(e) => setBlockId(e.target.value)}>
                  <option value="">All blocks</option>
                  {data?.blocks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </label>
            )}
            {!!active?.statusOptions.length && (
              <label className="text-xs font-medium text-gray-500">Status
                <select className={clsx(inputCls, "mt-1 block capitalize")} value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">All</option>
                  {active.statusOptions.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
            )}
            <label className="min-w-[12rem] flex-1 text-xs font-medium text-gray-500">Search in this report
              <span className="relative mt-1 block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input className={clsx(inputCls, "w-full pl-9")} placeholder="Name, room, status…" value={search} onChange={(e) => setSearch(e.target.value)} />
              </span>
            </label>
            <div className="flex gap-2">
              <button className="row-btn h-9" onClick={() => window.print()} disabled={!rows.length}><Printer /> Print</button>
              <button
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-gradient-to-b from-green-600 to-green-700 px-4 text-sm font-medium text-white shadow-sm hover:from-green-700 hover:to-green-800 disabled:opacity-50"
                disabled={!rows.length}
                onClick={() => setExporting(true)}
              >
                <Download className="h-4 w-4" /> Export
              </button>
            </div>
          </div>

          {loading && !data ? (
            <Spinner />
          ) : error || !data ? (
            <ErrorBox message={error || "No data."} onRetry={load} />
          ) : (
            <div className={clsx("space-y-6", loading && "opacity-60 transition-opacity")}>
              <div>
                <h2 className="text-lg font-semibold">{data.title}</h2>
                <p className="text-sm text-gray-500">
                  {data.description} Generated {fmtDate(data.generatedAt)}.
                </p>
              </div>

              {/* Summary numbers */}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                {data.summary.map((s) => (
                  <div key={s.label} className="card p-4">
                    <p className="text-sm text-gray-500">{s.label}</p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums">{s.value}</p>
                    {s.note && <p className="text-xs text-gray-500">{s.note}</p>}
                  </div>
                ))}
              </div>

              {/* Chart */}
              {data.chart && data.chart.data.length > 0 && <ReportChart chart={data.chart} />}

              {/* Table */}
              <section className="card overflow-hidden">
                <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 text-sm">
                  <span className="font-semibold">{rows.length} {rows.length === 1 ? "row" : "rows"}</span>
                  {data.truncated && <span className="text-xs text-amber-700">Showing the first 5,000 of {data.rowCount} rows. Narrow the filters to see the rest.</span>}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-max text-sm">
                    <thead className="bg-gray-50 text-left text-xs text-gray-500">
                      <tr>
                        {data.columns.map((c) => (
                          <th key={c.key} className={clsx("px-4 py-2.5 font-medium", c.align === "right" && "text-right")}>{c.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {pageRows.map((r, i) => (
                        <tr key={i} className="hover:bg-gray-50/60">
                          {data.columns.map((c) => {
                            const v = r[c.key];
                            return (
                              <td key={c.key} className={clsx("px-4 py-2.5", c.align === "right" && "text-right tabular-nums")}>
                                {BADGE_KEYS.has(c.key) && v ? (
                                  <span className={clsx("rounded-full px-2 py-0.5 text-xs font-medium capitalize", STATUS_TONE[String(v)] ?? "bg-gray-100 text-gray-600")}>{v}</span>
                                ) : v === "" || v === null || v === undefined ? (
                                  <span className="text-gray-300">–</span>
                                ) : (
                                  String(v)
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                      {!pageRows.length && (
                        <tr><td colSpan={data.columns.length} className="px-4 py-10 text-center text-gray-500">Nothing to show for these filters.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {totalPages > 1 && (
                  <div className="no-print flex items-center justify-between border-t border-gray-100 px-4 py-3 text-sm">
                    <span className="text-gray-500">Page {Math.min(page, totalPages)} of {totalPages}</span>
                    <div className="flex gap-2">
                      <button className="row-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
                      <button className="row-btn" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>

      <ExportModal open={exporting} title={data?.title ?? "Export"} data={exportRows} onClose={() => setExporting(false)} />
    </div>
  );
}

function ReportChart({ chart }: { chart: NonNullable<ReportData["chart"]> }) {
  const total = chart.kind === "donut" ? chart.data.reduce((n, d) => n + (d.value || 0), 0) : 0;
  return (
    <section className="card p-5">
      <h3 className="mb-3 text-base font-semibold">{chart.title}</h3>
      {chart.kind === "donut" ? (
        <div className="grid items-center gap-6 sm:grid-cols-[14rem_1fr]">
          <div className="relative h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={chart.data.filter((d) => d.value > 0)} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none">
                  {chart.data.filter((d) => d.value > 0).map((d) => <Cell key={d.name} fill={d.color} />)}
                </Pie>
                <Tooltip formatter={(v: number, n: string) => [`${v} (${total ? Math.round((v / total) * 100) : 0}%)`, n]} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-semibold tabular-nums">{total}</span>
              <span className="text-xs text-gray-500">total</span>
            </div>
          </div>
          <ul className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {chart.data.map((d) => (
              <li key={d.name} className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-gray-600">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
                  <span className="truncate" title={d.name}>{d.name}</span>
                </span>
                <span className="font-semibold tabular-nums">{d.value}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart.data} margin={{ left: -12 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: "#f3f4f6" }} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              {chart.series?.map((s, i) => (
                <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} stackId={chart.stacked ? "s" : undefined} radius={!chart.stacked || i === chart.series!.length - 1 ? [4, 4, 0, 0] : 0} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
