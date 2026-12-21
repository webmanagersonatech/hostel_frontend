import api from "./authRequest";
import { requestError, unwrapList } from "@/app/lib/helpers";

const HOSTEL = "/hostel";

export interface FeeCategory {
  /** Gold, Silver, Diamond ... */
  name: string;
  /** "2 Share", "3/4 Share" */
  sharing: string;
  accommodationFee: number;
  messFee: number;
  /** accommodation + mess (worked out by the backend). */
  total: number;
}

/** One fee table: the fees of every category for one hostel. */
export interface FeePlan {
  id: string;
  hostelId: string;
  hostelName: string;
  /** Table heading, e.g. "BOYS HOSTEL - Non-AC ( Common Bathroom )". */
  name: string;
  categories: FeeCategory[];
  status: "active" | "inactive";
}

export interface Invoice {
  id: string;
  invoiceNo: string;
  studentId: string;
  planId: string;
  amount: number;
  paid: number;
  dueDate: string;
  status: "unpaid" | "partial" | "paid";
}

export type PaymentMode = "online" | "cash" | "upi" | "card" | "cheque" | "bank";

/** One payment: paid online by the student (Razorpay) or entered by hostel staff. */
export interface Payment {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  regNo?: string;
  feeId: string;
  /** Year of study the payment is for ("1" ... "5"). */
  year: string;
  amount: number;
  mode: PaymentMode;
  reference: string;
  remarks?: string;
  date: string;
  status: "paid" | "pending" | "failed";
  hostelId?: string;
}

/** One student's fee for one year of study, with what has been paid and what is left. */
export interface LedgerRow {
  /** Same as feeId (the table needs an id). */
  id: string;
  feeId: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  regNo: string;
  college: string;
  instituteId?: string;
  studentStatus?: string;
  currentYear: string;
  hostelId: string;
  hostelName: string;
  year: string;
  academicYear: string;
  planName: string;
  category: string;
  sharing?: string;
  accommodationFee?: number;
  messFee?: number;
  program?: string;
  phone?: string;
  email?: string;
  gender?: string;
  guardianName?: string;
  guardianPhone?: string;
  guardianEmail?: string;
  guardianRelation?: string;
  total: number;
  paid: number;
  balance: number;
  status: "paid" | "partial" | "unpaid";
}

export interface RecordPaymentInput {
  studentId: string;
  feeId: string;
  amount: number;
  mode: Exclude<PaymentMode, "online">;
  reference?: string;
  paidOn?: string;
  remarks?: string;
}

/* ------------------------------- fee plans ------------------------------- */
export async function listFeePlans(params?: Record<string, string>): Promise<FeePlan[]> {
  try {
    return unwrapList((await api.get(`${HOSTEL}/fee-plans`, { params })).data);
  } catch (error: any) {
    throw requestError(error, "Could not load fee-plans.");
  }
}

export async function getFeePlanById(id: string): Promise<FeePlan> {
  const plan = (await listFeePlans()).find((p) => p.id === id);
  if (!plan) throw new Error("Fee plan not found.");
  return plan;
}

export async function createFeePlan(data: Record<string, any>): Promise<FeePlan> {
  try {
    return (await api.post(`${HOSTEL}/fee-plans`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not create fee-plans.");
  }
}

export async function updateFeePlan(id: string, data: Record<string, any>): Promise<FeePlan> {
  try {
    return (await api.put(`${HOSTEL}/fee-plans/${id}`, data)).data;
  } catch (error: any) {
    throw requestError(error, "Could not update fee-plans.");
  }
}

export async function deleteFeePlan(id: string): Promise<void> {
  try {
    await api.delete(`${HOSTEL}/fee-plans/${id}`);
  } catch (error: any) {
    throw requestError(error, "Could not delete fee-plans.");
  }
}

/* -------------------------------- invoices ------------------------------- */
export async function listInvoices(params?: Record<string, string>): Promise<Invoice[]> {
  try {
    return unwrapList((await api.get(`${HOSTEL}/invoices`, { params })).data);
  } catch (error: any) {
    throw requestError(error, "Could not load invoices.");
  }
}

export async function generateInvoices(planId: string, dueDate: string, studentIds: string[]): Promise<number> {
  try {
    const response = await api.post(`${HOSTEL}/invoices/generate`, { planId, dueDate, studentIds });
    return response.data.count ?? studentIds.length;
  } catch (error: any) {
    throw requestError(error, "Could not generate invoices.");
  }
}

/* -------------------------------- payments ------------------------------- */
export async function listPayments(params?: Record<string, string>): Promise<{ data: Payment[]; collected: number }> {
  try {
    const d = (await api.get(`${HOSTEL}/payments`, { params })).data;
    return { data: d.data ?? [], collected: d.collected ?? 0 };
  } catch (error: any) {
    throw requestError(error, "Could not load payments.");
  }
}

export async function listLedger(params?: Record<string, string>): Promise<{ rows: LedgerRow[]; totals: { total: number; paid: number; balance: number }; academicYears: string[] }> {
  try {
    const d = (await api.get(`${HOSTEL}/payments/ledger`, { params })).data;
    return { rows: d.data ?? [], totals: d.totals ?? { total: 0, paid: 0, balance: 0 }, academicYears: d.academicYears ?? [] };
  } catch (error: any) {
    throw requestError(error, "Could not load student fees.");
  }
}

/** Staff enter a payment received at the office (cash, UPI, card, cheque, bank transfer). */
export async function recordPayment(input: RecordPaymentInput): Promise<Payment & { balance: number }> {
  try {
    return (await api.post(`${HOSTEL}/payments`, input)).data.data;
  } catch (error: any) {
    throw requestError(error, "Could not record the payment.");
  }
}
