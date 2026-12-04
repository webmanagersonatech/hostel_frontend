"use client";

import { useState, useEffect } from "react";
import { Plus, Utensils } from "lucide-react";
import { listMessCounts, type MessCount } from "@/app/lib/request/messRequest";
import { fmtDate, paginate } from "@/app/lib/helpers";
import {
  DataTable,
  columnOptionsOf,
  initialVisibility,
  toColumns,
  toExportRows,
  type FieldDef,
} from "@/components/Tablecomponents";
import ExportModal from "@/components/ExportModal";
import ColumnCustomizeDialog from "@/components/ColumnCustomizeDialog";
import HeadcountDialog from "@/components/HeadcountDialog";

import PageTitle from "@/components/PageTitle";
import ErrorBox from "@/components/ErrorBox";

const fields: FieldDef<MessCount>[] = [
  { key: "date", label: "Date", value: (c) => fmtDate(c.date), render: (c) => <span className="font-medium">{fmtDate(c.date)}</span> },
  { key: "breakfast", label: "Breakfast", value: (c) => c.breakfast },
  { key: "lunch", label: "Lunch", value: (c) => c.lunch },
  { key: "dinner", label: "Dinner", value: (c) => c.dinner },
  { key: "total", label: "Total meals", value: (c) => c.breakfast + c.lunch + c.dinner },
];

/** Daily mess headcount. Meal plans live on the Mess Plans page. */
export default function MessPage() {
  const [counts, setCounts] = useState<MessCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [headOpen, setHeadOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [columnVisibility, setColumnVisibility] = useState(initialVisibility(fields));

  const fetchCounts = async () => {
    setLoading(true);
    setError("");
    try {
      setCounts(await listMessCounts());
    } catch (e: any) {
      setError(e.message || "Failed to load headcounts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCounts();
  }, []);

  const filtered = [...counts]
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((c) => !searchTerm.trim() || fmtDate(c.date).toLowerCase().includes(searchTerm.trim().toLowerCase()));
  const { rows, totalPages } = paginate(filtered, currentPage);

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-4">
        <PageTitle icon={Utensils} title="Mess – Daily Counts" subtitle="Breakfast, lunch and dinner headcount for each day." />

     
        <ExportModal open={open} title="Mess Counts" onClose={() => setOpen(false)} data={toExportRows(filtered, fields, columnVisibility)} />
      </div>

      {error && <ErrorBox message={error} onRetry={fetchCounts} />}

      <DataTable
        columns={toColumns(fields, columnVisibility)}
        data={rows}
        loading={loading}
        totalEntries={filtered.length}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />

      <HeadcountDialog open={headOpen} counts={counts} onClose={() => setHeadOpen(false)} onDone={fetchCounts} />

      <ColumnCustomizeDialog
        open={customizeOpen}
        title="Customize Count Columns"
        columns={columnOptionsOf(fields)}
        selected={columnVisibility}
        onChange={(updated) => setColumnVisibility((prev) => ({ ...prev, ...updated }))}
        onClose={() => setCustomizeOpen(false)}
      />
    </div>
  );
}
