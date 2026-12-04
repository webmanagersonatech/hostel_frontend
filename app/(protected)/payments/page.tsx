"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { CreditCard, Printer, Wallet } from "lucide-react";
import { usePerm } from "@/app/lib/auth";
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
import ListToolbar from "@/components/ListToolbar";
import PageTitle from "@/components/PageTitle";
import StatStrip from "@/components/StatStrip";
import StatusBadge from "@/components/StatusBadge";
import Tabs from "@/components/Tabs";
import ErrorBox from "@/components/ErrorBox";

const YEARS = [
  { value: "all", label: "All years" },
  { value: "1", label: "1st year" },
  { value: "2", label: "2nd year" },
  { value: "3", label: "3rd year" },
  { value: "4", label: "4th year" },
  { value: "5", label: "5th year" },
];
const yearLabel = (y: string) => YEARS.find((o) => o.value === y)?.label ?? `Year ${y}`;
const MODE_LABEL: Record<string, string> = { online: "Online", cash: "Cash", upi: "UPI", card: "Card", cheque: "Cheque / DD", bank: "Bank transfer" };

type Tab = "fees" | "history";

/** Student fees (total / paid / balance per year) and every payment received - online and at the office. */
export default function PaymentsPage() {
  const perm = usePerm("payments");
  const [tab, setTab] = useState<Tab>("fees");
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [totals, setTotals] = useState({ total: 0, paid: 0, balance: 0 });
  const [payments, setPayments] = useState<Payment[]>([]);
  const [collected, setCollected] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [yearFilter, setYearFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");
  const [payFor, setPayFor] = useState<LedgerRow | null>(null);
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [l, p] = await Promise.all([listLedger(), listPayments()]);
      setLedger(l.rows);
      setTotals(l.totals);
      setPayments(p.data);
      setCollected(p.collected);
    } catch (e: any) {
      setError(e.message || "Failed to load payments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  /* ----------------------------- student fees tab ---------------------------- */
  const feeFields: FieldDef<LedgerRow>[] = [
    { key: "student", label: "Student", value: (r) => r.studentName, render: (r) => <span className="font-medium">{r.studentName}</span> },
    { key: "code", label: "Student ID", value: (r) => r.studentCode },
    { key: "regNo", label: "Reg no", value: (r) => r.regNo },
    { key: "college", label: "College", value: (r) => r.college },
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
        if (yearFilter !== "all" && r.year !== yearFilter) return false;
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
        if (yearFilter !== "all" && p.year !== yearFilter) return false;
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
      render: (r: LedgerRow) =>
        r.balance > 0 && perm.create ? (
          <button className="row-btn" onClick={() => setPayFor(r)}>
            <Wallet /> Collect
          </button>
        ) : null,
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
          { ariaLabel: "Year", value: yearFilter, onChange: (v) => { setYearFilter(v); reset(); }, options: YEARS },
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
      />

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
