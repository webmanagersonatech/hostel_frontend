"use client";

import { useState, useEffect, useMemo } from "react";
import { Utensils } from "lucide-react";
import { toast } from "react-toastify";
import { listMessPlans, deleteMessPlan, type MessPlan } from "@/app/lib/request/messRequest";
import { money, paginate } from "@/app/lib/helpers";
import {
  DataTable,
  columnOptionsOf,
  initialVisibility,
  toColumns,
  toExportRows,
  type Column,
  type FieldDef,
} from "@/components/Tablecomponents";
import ConfirmDialog from "@/components/ConfirmDialog";
import ExportModal from "@/components/ExportModal";
import ColumnCustomizeDialog from "@/components/ColumnCustomizeDialog";

import PageTitle from "@/components/PageTitle";
import RowActions from "@/components/RowActions";
import ErrorBox from "@/components/ErrorBox";

const fields: FieldDef<MessPlan>[] = [
  { key: "name", label: "Plan", value: (p) => p.name, render: (p) => <span className="font-medium">{p.name}</span> },
  { key: "mealsPerDay", label: "Meals / day", value: (p) => p.mealsPerDay },
  { key: "monthlyCharge", label: "Monthly charge", value: (p) => money(p.monthlyCharge) },
  { key: "description", label: "Description", value: (p) => p.description },
];

export default function MessPlansPage() {
  const [plans, setPlans] = useState<MessPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected] = useState<MessPlan | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [columnVisibility, setColumnVisibility] = useState(initialVisibility(fields));

  const fetchPlans = async () => {
    setLoading(true);
    setError("");
    try {
      setPlans(await listMessPlans());
    } catch (e: any) {
      setError(e.message || "Failed to fetch mess plans.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  const filtered = useMemo(
    () => plans.filter((p) => !searchTerm.trim() || p.name.toLowerCase().includes(searchTerm.trim().toLowerCase())),
    [plans, searchTerm]
  );
  const { rows, totalPages } = paginate(filtered, currentPage);

  const confirmAction = async () => {
    if (!selected) return;
    const loadingId = toast.loading("Deleting mess plan...");
    try {
      await deleteMessPlan(selected.id);
      toast.success("Mess plan deleted successfully");
      await fetchPlans();
    } catch (e: any) {
      toast.error(e.message || "Something went wrong. Please try again");
    } finally {
      toast.dismiss(loadingId);
      setConfirmOpen(false);
      setSelected(null);
    }
  };

  const columns = [
    ...toColumns(fields, columnVisibility),
    {
      header: "Action",
      render: (p: MessPlan) => (
        <RowActions
          editHref={`/mess-plans/editmessplan?id=${p.id}`}
          onDelete={() => {
            setSelected(p);
            setConfirmOpen(true);
          }}
        />
      ),
    },
  ] as Column<MessPlan>[];

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-4">
        <PageTitle icon={Utensils} title="Mess Plans" subtitle="Meal plans and their monthly charge." />

     
        <ExportModal open={open} title="Mess Plans" onClose={() => setOpen(false)} data={toExportRows(filtered, fields, columnVisibility)} />
      </div>

      {error && <ErrorBox message={error} onRetry={fetchPlans} />}

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        totalEntries={filtered.length}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />

      <ColumnCustomizeDialog
        open={customizeOpen}
        title="Customize Mess Plan Columns"
        columns={columnOptionsOf(fields)}
        selected={columnVisibility}
        onChange={(updated) => setColumnVisibility((prev) => ({ ...prev, ...updated }))}
        onClose={() => setCustomizeOpen(false)}
      />

      <ConfirmDialog
        open={confirmOpen}
        title="Delete Mess Plan"
        message={`Are you sure you want to delete "${selected?.name}"?`}
        onConfirm={confirmAction}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
