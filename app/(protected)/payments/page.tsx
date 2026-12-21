"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { CreditCard, FileText, Printer, Wallet } from "lucide-react";
import { usePerm, useUser, seesAllHostels } from "@/app/lib/auth";
import { listActiveHostels, type HostelOption } from "@/app/lib/request/hostelRequest";
import { listColleges, listProgramsOf, type College, type ProgramOption } from "@/app/lib/request/collegeRequest";
import { listPayments, listLedger, type LedgerRow, type Payment } from "@/app/lib/request/feeRequest";
import { fmtDate, money, paginate } from "@/app/lib/helpers";
import {
  DataTable,
  columnOptionsOf,
  initialVisibility,
  toColumns,
  toExportRows,
  type Column,
  type FieldDef,
} from "@/components/Tablecomponents";
import ExportModal from "@/components/ExportModal";
import ColumnCustomizeDialog from "@/components/ColumnCustomizeDialog";
import ReceiptDialog from "@/components/ReceiptDialog";
import CollectPaymentDialog from "@/components/CollectPaymentDialog";
import InvoiceDialog from "@/components/InvoiceDialog";
import ListToolbar from "@/components/ListToolbar";
import PageTitle from "@/components/PageTitle";
import StatStrip from "@/components/StatStrip";
import StatusBadge from "@/components/StatusBadge";
import Tabs from "@/components/Tabs";
import ErrorBox from "@/components/ErrorBox";

const YEARS = [
  { value: "1", label: "1st year" },
  { value: "2", label: "2nd year" },
  { value: "3", label: "3rd year" },
  { value: "4", label: "4th year" },
  { value: "5", label: "5th year" },
];
const yearLabel = (y: string) => YEARS.find((o) => o.value === y)?.label ?? `Year ${y}`;
const csv = (v: string[]) => v.join(",");
const MODE_LABEL: Record<string, string> = { online: "Online", cash: "Cash", upi: "UPI", card: "Card", cheque: "Cheque / DD", bank: "Bank transfer" };

type Tab = "fees" | "history";

/** Student fees (total / paid / balance per year) and every payment received - online and at the office. */
export default function PaymentsPage() {
  const perm = usePerm("payments");
  const user = useUser();
  const isSuper = seesAllHostels(user);
  const [tab, setTab] = useState<Tab>("fees");
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [totals, setTotals] = useState({ total: 0, paid: 0, balance: 0 });
  const [payments, setPayments] = useState<Payment[]>([]);
  const [collected, setCollected] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [yearFilter, setYearFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");
  const [hostelFilter, setHostelFilter] = useState("all");
  const [collegeFilter, setCollegeFilter] = useState<string[]>([]);
  const [programFilter, setProgramFilter] = useState<string[]>([]);
  const [academicYearFilter, setAcademicYearFilter] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [hostels, setHostels] = useState<HostelOption[]>([]);
  const [colleges, setColleges] = useState<College[]>([]);
  const [programs, setPrograms] = useState<ProgramOption[]>([]);
  const [academicYears, setAcademicYears] = useState<string[]>([]);
  const [payFor, setPayFor] = useState<LedgerRow | null>(null);
  const [invoiceFor, setInvoiceFor] = useState<LedgerRow | null>(null);
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  useEffect(() => {
    if (isSuper) listActiveHostels().then(setHostels).catch(() => {});
  }, [isSuper]);
  useEffect(() => {
    listColleges().then(setColleges).catch(() => {});
  }, []);

  // Programs of the chosen colleges (all colleges when none is chosen).
  useEffect(() => {
    let live = true;
    listProgramsOf(collegeFilter)
      .then((list) => {
        if (!live) return;
        setPrograms(list);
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
    label: collegeFilter.length === 1 ? p.name : `${p.name}${collegeName(p.instituteId) ? ` · ${collegeName(p.instituteId)}` : ""}`,
  }));

  // Hostel, college, program and academic year are filtered by the server; year / status / mode / search stay in the page.
  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params: Record<string, string> = {};
      if (isSuper && hostelFilter !== "all") params.hostelId = hostelFilter;
      // several choices go as one comma-separated list
      if (collegeFilter.length) params.instituteId = csv(collegeFilter);
      if (programFilter.length) params.programId = csv(programFilter);
      if (academicYearFilter.length) params.academicYear = csv(academicYearFilter);
      // Start / end date: whole days (India time). Fees: day the fee was set. Payment history: day it was paid.
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const [l, p] = await Promise.all([listLedger(params), listPayments(params)]);
      setLedger(l.rows);
      setTotals(l.totals);
      setPayments(p.data);
      setCollected(p.collected);
      setAcademicYears(l.academicYears);
      // an academic year that is not in the list any more is un-ticked
      setAcademicYearFilter((cur) => (cur.some((a) => !l.academicYears.includes(a)) ? cur.filter((a) => l.academicYears.includes(a)) : cur));
    } catch (e: any) {
      setError(e.message || "Failed to load payments.");
    } finally {
      setLoading(false);
    }
  }, [isSuper, hostelFilter, collegeFilter, programFilter, academicYearFilter, startDate, endDate]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  /* ----------------------------- student fees tab ---------------------------- */
  const feeFields: FieldDef<LedgerRow>[] = [
    { key: "student", label: "Student", value: (r) => r.studentName, render: (r) => <span className="font-medium">{r.studentName}</span> },
    { key: "code", label: "Student ID", value: (r) => r.studentCode },
    { key: "regNo", label: "Reg no", value: (r) => r.regNo },
    { key: "college", label: "College", value: (r) => r.college },
    { key: "program", label: "Program", value: (r) => r.program || "-" },
    ...(isSuper ? [{ key: "hostel", label: "Hostel", value: (r: LedgerRow) => r.hostelName }] : []),
    { key: "academicYear", label: "Academic year", value: (r) => r.academicYear || "-" },
    { key: "year", label: "Year", value: (r) => yearLabel(r.year) },
    { key: "total", label: "Total fee", value: (r) => money(r.total) },
    { key: "paid", label: "Paid", value: (r) => money(r.paid), render: (r) => <span className="text-emerald-700 font-medium">{money(r.paid)}</span> },
    { key: "balance", label: "Balance", value: (r) => money(r.balance), render: (r) => <span className={r.balance > 0 ? "text-rose-600 font-medium" : "text-emerald-700"}>{money(r.balance)}</span> },
    { key: "status", label: "Status", value: (r) => r.status, render: (r) => <StatusBadge>{r.status}</StatusBadge> },
  ];
  const [feeVis, setFeeVis] = useState(initialVisibility(feeFields));

  const feeRows = useMemo(
    () =>
      ledger.filter((r) => {
        if (yearFilter.length && !yearFilter.includes(r.year)) return false;
        if (statusFilter !== "all" && r.status !== statusFilter) return false;
        const q = searchTerm.trim().toLowerCase();
        return !q || `${r.studentName} ${r.studentCode} ${r.regNo}`.toLowerCase().includes(q);
      }),
    [ledger, yearFilter, statusFilter, searchTerm]
  );
  const feeTotals = useMemo(
    () => feeRows.reduce((a, r) => ({ total: a.total + r.total, paid: a.paid + r.paid, balance: a.balance + r.balance }), { total: 0, paid: 0, balance: 0 }),
    [feeRows]
  );

  /* ---------------------------- payment history tab --------------------------- */
  const histFields: FieldDef<Payment>[] = [
    { key: "receiptNo", label: "Receipt", value: (p) => p.receiptNo, render: (p) => <span className="font-medium">{p.receiptNo || "–"}</span> },
    { key: "student", label: "Student", value: (p) => p.studentName },
    { key: "code", label: "Student ID", value: (p) => p.studentCode },
    { key: "year", label: "Year", value: (p) => yearLabel(p.year) },
    { key: "amount", label: "Amount", value: (p) => money(p.amount) },
    { key: "mode", label: "Mode", value: (p) => MODE_LABEL[p.mode] ?? p.mode },
    { key: "reference", label: "Reference", value: (p) => p.reference },
    { key: "date", label: "Date", value: (p) => fmtDate(p.date) },
    { key: "status", label: "Status", value: (p) => p.status, render: (p) => <StatusBadge>{p.status}</StatusBadge> },
  ];
  const [histVis, setHistVis] = useState(initialVisibility(histFields));

  const histRows = useMemo(
    () =>
      payments.filter((p) => {
        if (yearFilter.length && !yearFilter.includes(p.year)) return false;
        if (modeFilter !== "all" && p.mode !== modeFilter) return false;
        const q = searchTerm.trim().toLowerCase();
        return !q || `${p.studentName} ${p.studentCode} ${p.receiptNo} ${p.reference}`.toLowerCase().includes(q);
      }),
    [payments, yearFilter, modeFilter, searchTerm]
  );

  const feePage = paginate(feeRows, page);
  const histPage = paginate(histRows, page);

  const feeColumns = [
    ...toColumns(feeFields, feeVis),
    {
      header: "Action",
      render: (r: LedgerRow) => (
        <div className="flex items-center gap-2">
          <button className="row-btn" onClick={() => setInvoiceFor(r)}>
            <FileText /> Invoice
          </button>
          {r.balance > 0 && perm.create && (
            <button className="row-btn" onClick={() => setPayFor(r)}>
              <Wallet /> Collect
            </button>
          )}
        </div>
      ),
    },
  ] as Column<LedgerRow>[];

  const histColumns = [
    ...toColumns(histFields, histVis),
    {
      header: "Action",
      render: (p: Payment) => (
        <button className="row-btn" onClick={() => setReceipt(p)}>
          <Printer /> Receipt
        </button>
      ),
    },
  ] as Column<Payment>[];

  const reset = () => setPage(1);
  const isFees = tab === "fees";

  return (
    <div className="p-6 space-y-6">
      <PageTitle icon={CreditCard} title="Payments" subtitle="Fee, paid and balance of every student, and every payment received." />

      <StatStrip
        items={[
          { label: "Total fees", value: money(isFees ? feeTotals.total : totals.total) },
          { label: "Collected", value: money(isFees ? feeTotals.paid : totals.paid), tone: "green", note: isFees ? undefined : `${money(collected)} in this list` },
          { label: "Balance to collect", value: money(isFees ? feeTotals.balance : totals.balance), tone: (isFees ? feeTotals.balance : totals.balance) ? "red" : undefined },
          { label: isFees ? "Students with balance" : "Payments", value: isFees ? feeRows.filter((r) => r.balance > 0).length : histRows.length },
        ]}
        bar={[
          { label: "Collected", value: isFees ? feeTotals.paid : totals.paid, color: "bg-blue-500" },
          { label: "Balance", value: isFees ? feeTotals.balance : totals.balance, color: "bg-gray-200" },
        ]}
      />

      <Tabs
        tabs={[
          { id: "fees" as Tab, label: "Student fees" },
          { id: "history" as Tab, label: "Payment history" },
        ]}
        value={tab}
        onChange={(t) => {
          setTab(t);
          reset();
        }}
      />

      <ListToolbar
        module="payments"
        searchTerm={searchTerm}
        onSearchChange={(v) => {
          setSearchTerm(v);
          reset();
        }}
        searchPlaceholder="Search student, ID, receipt..."
        onCustomize={() => setCustomizeOpen(true)}
        onExport={() => setExportOpen(true)}
        filters={[
          ...(isSuper
            ? [{ ariaLabel: "Hostel", value: hostelFilter, onChange: (v: string) => { setHostelFilter(v); reset(); }, options: [{ value: "all", label: "All hostels" }, ...hostels.map((h) => ({ value: h.hostelId, label: h.name }))] }]
            : []),
          isFees
            ? {
                ariaLabel: "Status",
                value: statusFilter,
                onChange: (v) => { setStatusFilter(v); reset(); },
                options: [{ value: "all", label: "All status" }, { value: "unpaid", label: "Unpaid" }, { value: "partial", label: "Part paid" }, { value: "paid", label: "Paid" }],
              }
            : {
                ariaLabel: "Mode",
                value: modeFilter,
                onChange: (v) => { setModeFilter(v); reset(); },
                options: [{ value: "all", label: "All modes" }, ...Object.entries(MODE_LABEL).map(([value, label]) => ({ value, label }))],
              },
        ]}
        multiFilters={[
          { ariaLabel: "Colleges", placeholder: "All colleges", value: collegeFilter, onChange: (v) => { setCollegeFilter(v); reset(); }, options: colleges.map((c) => ({ value: c.instituteId, label: c.name })) },
          { ariaLabel: "Programs", placeholder: "All programs", value: programFilter, onChange: (v) => { setProgramFilter(v); reset(); }, options: programOptions },
          { ariaLabel: "Academic years", placeholder: "All academic years", value: academicYearFilter, onChange: (v) => { setAcademicYearFilter(v); reset(); }, options: academicYears.map((a) => ({ value: a, label: a })) },
          { ariaLabel: "Years", placeholder: "All years", value: yearFilter, onChange: (v) => { setYearFilter(v); reset(); }, options: YEARS },
        ]}
      />

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs font-medium text-gray-500">From
          <input type="date" value={startDate} max={endDate || undefined} onChange={(e) => { setStartDate(e.target.value); reset(); }} className="h-10 px-3 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480]" />
        </label>
        <label className="flex items-center gap-2 text-xs font-medium text-gray-500">To
          <input type="date" value={endDate} min={startDate || undefined} onChange={(e) => { setEndDate(e.target.value); reset(); }} className="h-10 px-3 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480]" />
        </label>
      </div>

      <ExportModal
        open={exportOpen}
        title={isFees ? "Student fees" : "Payments"}
        onClose={() => setExportOpen(false)}
        data={isFees ? toExportRows(feeRows, feeFields, feeVis) : toExportRows(histRows, histFields, histVis)}
      />

      {error && <ErrorBox message={error} onRetry={fetchAll} />}

      {isFees ? (
        <DataTable columns={feeColumns} data={feePage.rows} loading={loading} totalEntries={feeRows.length} currentPage={page} totalPages={feePage.totalPages} onPageChange={setPage} />
      ) : (
        <DataTable columns={histColumns} data={histPage.rows} loading={loading} totalEntries={histRows.length} currentPage={page} totalPages={histPage.totalPages} onPageChange={setPage} />
      )}

      <InvoiceDialog
        row={invoiceFor}
        payments={payments}
        canCollect={!!perm.create}
        onClose={() => setInvoiceFor(null)}
        onCollect={(r) => { setInvoiceFor(null); setPayFor(r); }}
      />
      <CollectPaymentDialog row={payFor} onClose={() => setPayFor(null)} onPaid={(p) => { setReceipt(p); fetchAll(); }} />
      <ReceiptDialog payment={receipt} studentName={receipt?.studentName ?? ""} onClose={() => setReceipt(null)} />

      <ColumnCustomizeDialog
        open={customizeOpen}
        title={isFees ? "Customize Fee Columns" : "Customize Payment Columns"}
        columns={isFees ? columnOptionsOf(feeFields) : columnOptionsOf(histFields)}
        selected={isFees ? feeVis : histVis}
        onChange={(updated) => (isFees ? setFeeVis((prev) => ({ ...prev, ...updated })) : setHistVis((prev) => ({ ...prev, ...updated })))}
        onClose={() => setCustomizeOpen(false)}
      />
    </div>
  );
}
