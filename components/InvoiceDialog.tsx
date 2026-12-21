"use client";

import { useRef } from "react";
import { Building2, CalendarDays, FileText, GraduationCap, Mail, Phone, Printer, UserRound, Wallet } from "lucide-react";
import Modal from "./Modal";
import StatusBadge from "./StatusBadge";
import type { LedgerRow, Payment } from "@/app/lib/request/feeRequest";
import { fmtDate, money } from "@/app/lib/helpers";

const yearLabel = (y: string) => ({ "1": "1st year", "2": "2nd year", "3": "3rd year", "4": "4th year", "5": "5th year" }[y] || `Year ${y}`);
const MODE_LABEL: Record<string, string> = { online: "Online", cash: "Cash", upi: "UPI", card: "Card", cheque: "Cheque / DD", bank: "Bank transfer" };

function Detail({ icon: Icon, label, value }: { icon: any; label: string; value?: string }) {
  return (
    <div className="flex items-start gap-2.5 min-w-0">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-300">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wide text-gray-400">{label}</p>
        <p className="truncate text-sm font-medium text-gray-800 dark:text-gray-100">{value || "–"}</p>
      </div>
    </div>
  );
}

/** Invoice of one student's fee for one year: student details, fee breakup and every payment made against it. */
export default function InvoiceDialog({
  row,
  payments,
  canCollect,
  onClose,
  onCollect,
}: {
  row: LedgerRow | null;
  /** Payments already received for this fee (any list; filtered here by feeId). */
  payments: Payment[];
  canCollect: boolean;
  onClose: () => void;
  onCollect: (r: LedgerRow) => void;
}) {
  const printRef = useRef<HTMLDivElement>(null);

  const print = () => {
    const el = printRef.current;
    if (!el) return;
    // Print only the invoice: copy it (with the page's styles) into a hidden frame.
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
    document.body.appendChild(frame);
    const doc = frame.contentDocument!;
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style')).map((n) => n.outerHTML).join("");
    doc.open();
    doc.write(`<!doctype html><html><head><title>Invoice</title>${styles}<style>body{background:#fff;padding:24px}.no-print{display:none!important}</style></head><body>${el.outerHTML}</body></html>`);
    doc.close();
    const go = () => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
      setTimeout(() => frame.remove(), 1500);
    };
    setTimeout(go, 400);
  };

  const mine = row ? payments.filter((p) => p.feeId === row.feeId && p.status === "paid") : [];
  const share = row && row.total > 0 ? Math.min(100, Math.round((row.paid / row.total) * 100)) : 0;
  const invoiceNo = row ? `INV-${row.studentCode || row.studentId.slice(-6).toUpperCase()}-Y${row.year}` : "";
  const other = row ? Math.max(0, row.total - (row.accommodationFee || 0) - (row.messFee || 0)) : 0;

  return (
    <Modal open={!!row} onClose={onClose} title="Fee invoice" maxWidth="2xl">
      {row && (
        <>
          <div ref={printRef} className="space-y-5">
            {/* header */}
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 p-5 text-white">
              <div>
                <p className="text-xs uppercase tracking-widest text-blue-100">Hostel fee invoice</p>
                <p className="mt-1 text-xl font-bold">{row.hostelName || "Hostel"}</p>
                <p className="mt-0.5 text-sm text-blue-100">
                  {yearLabel(row.year)}
                  {row.academicYear ? ` · Academic year ${row.academicYear}` : ""}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-blue-100">Invoice no</p>
                <p className="font-semibold">{invoiceNo}</p>
                <div className="mt-2 inline-block rounded-full bg-white/95 px-1 py-0.5">
                  <StatusBadge>{row.status}</StatusBadge>
                </div>
              </div>
            </div>

            {/* student */}
            <section>
              <h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">Student details</h3>
              <div className="grid grid-cols-1 gap-3 rounded-2xl border border-gray-200 p-4 dark:border-gray-800 sm:grid-cols-2">
                <Detail icon={UserRound} label="Name" value={row.studentName} />
                <Detail icon={FileText} label="Student ID / Reg no" value={[row.studentCode, row.regNo].filter(Boolean).join(" / ")} />
                <Detail icon={GraduationCap} label="College · Course" value={[row.college, row.program].filter(Boolean).join(" · ")} />
                <Detail icon={CalendarDays} label="Current year" value={row.currentYear ? yearLabel(row.currentYear) : ""} />
                <Detail icon={Phone} label="Phone" value={row.phone} />
                <Detail icon={Mail} label="Email" value={row.email} />
                <Detail icon={UserRound} label="Guardian" value={[row.guardianName, row.guardianRelation, row.guardianPhone, row.guardianEmail].filter(Boolean).join(" · ")} />
                <Detail icon={Building2} label="Fee plan" value={[row.planName, row.category, row.sharing].filter(Boolean).join(" · ")} />
              </div>
            </section>

            {/* fee breakup */}
            <section>
              <h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">Fee for {yearLabel(row.year)}</h3>
              <div className="overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-800">
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {row.accommodationFee !== undefined && (
                      <tr><td className="px-4 py-2.5 text-gray-600 dark:text-gray-300">Accommodation</td><td className="px-4 py-2.5 text-right">{money(row.accommodationFee || 0)}</td></tr>
                    )}
                    {row.messFee !== undefined && (
                      <tr><td className="px-4 py-2.5 text-gray-600 dark:text-gray-300">Mess</td><td className="px-4 py-2.5 text-right">{money(row.messFee || 0)}</td></tr>
                    )}
                    {other > 0 && <tr><td className="px-4 py-2.5 text-gray-600 dark:text-gray-300">Other</td><td className="px-4 py-2.5 text-right">{money(other)}</td></tr>}
                    <tr className="bg-gray-50 font-semibold dark:bg-gray-800/50"><td className="px-4 py-2.5">Total fee</td><td className="px-4 py-2.5 text-right">{money(row.total)}</td></tr>
                    <tr><td className="px-4 py-2.5 text-emerald-700">Paid</td><td className="px-4 py-2.5 text-right font-medium text-emerald-700">{money(row.paid)}</td></tr>
                    <tr><td className="px-4 py-2.5 font-semibold">Balance</td><td className={`px-4 py-2.5 text-right text-base font-bold ${row.balance > 0 ? "text-rose-600" : "text-emerald-700"}`}>{money(row.balance)}</td></tr>
                  </tbody>
                </table>
                <div className="h-1.5 bg-gray-100 dark:bg-gray-800">
                  <div className={`h-full ${row.balance > 0 ? "bg-blue-500" : "bg-emerald-500"}`} style={{ width: `${share}%` }} />
                </div>
              </div>
            </section>

            {/* payments */}
            <section>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
                Payment details <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">{mine.length}</span>
              </h3>
              {mine.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-gray-300 px-4 py-6 text-center text-sm text-gray-500 dark:border-gray-700">No payment received for this year yet.</p>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-gray-200 dark:border-gray-800">
                  <table className="w-full min-w-[480px] text-sm">
                    <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-800/50">
                      <tr><th className="px-4 py-2">Date</th><th className="px-4 py-2">Receipt</th><th className="px-4 py-2">Mode</th><th className="px-4 py-2 text-right">Amount</th></tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {[...mine].sort((a, b) => +new Date(a.date) - +new Date(b.date)).map((p) => (
                        <tr key={p.id}>
                          <td className="px-4 py-2.5 whitespace-nowrap">{fmtDate(p.date)}</td>
                          <td className="px-4 py-2.5"><span className="font-medium">{p.receiptNo || "–"}</span>{p.reference ? <span className="block text-xs text-gray-500">Ref {p.reference}</span> : null}</td>
                          <td className="px-4 py-2.5">{MODE_LABEL[p.mode] ?? p.mode}</td>
                          <td className="px-4 py-2.5 text-right font-medium">{money(p.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          <div className="no-print mt-6 flex flex-col-reverse justify-end gap-2 border-t border-gray-200 pt-4 dark:border-gray-800 sm:flex-row">
            <button onClick={onClose} className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 transition hover:bg-gray-100">Close</button>
            <button onClick={print} className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-blue-700 transition hover:bg-blue-100">
              <Printer className="h-4 w-4" /> Print invoice
            </button>
            {canCollect && row.balance > 0 && (
              <button onClick={() => onCollect(row)} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white transition hover:bg-blue-700">
                <Wallet className="h-4 w-4" /> Collect {money(row.balance)}
              </button>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}
