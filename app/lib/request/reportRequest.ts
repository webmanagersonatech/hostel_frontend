import api from "./authRequest";
import { requestError } from "@/app/lib/helpers";

export type ReportType = "occupancy" | "residents" | "unallocated" | "attendance" | "leaves" | "guests" | "staff";

export interface ReportCatalogItem {
  id: ReportType;
  title: string;
  desc: string;
  dateRange: boolean;
  /** true: the dates are optional filters (residents, students without a bed, staff). */
  optionalDates?: boolean;
  blockFilter: boolean;
  statusOptions: string[];
}

export interface ReportData {
  type: ReportType;
  title: string;
  description: string;
  dateRange: boolean;
  blockFilter: boolean;
  statusOptions: string[];
  columns: { key: string; label: string; align?: "right" }[];
  rows: Record<string, any>[];
  rowCount: number;
  truncated: boolean;
  summary: { label: string; value: string | number; note?: string }[];
  chart?: {
    title: string;
    kind: "bar" | "donut";
    stacked?: boolean;
    series?: { key: string; label: string; color: string }[];
    data: Record<string, any>[];
  };
  filters: { from: string; to: string; blockId: string; status: string };
  blocks: { id: string; name: string }[];
  catalog: ReportCatalogItem[];
  generatedAt: string;
}

export interface ReportParams {
  type: ReportType;
  from?: string;
  to?: string;
  blockId?: string;
  status?: string;
}

/** One call per report: rows, summary numbers, chart data and the filter options. */
export async function getReport(params: ReportParams): Promise<ReportData> {
  try {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v));
    return (await api.get("/hostel/reports", { params: clean })).data;
  } catch (error: any) {
    throw requestError(error, "Could not load the report.");
  }
}
