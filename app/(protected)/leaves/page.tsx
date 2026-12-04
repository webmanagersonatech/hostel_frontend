"use client";
import { usePerm } from "@/app/lib/auth";

import { useState, useEffect } from "react";
import { Check, PlaneTakeoff, Plus, X } from "lucide-react";
import { listStudents, type Student } from "@/app/lib/request/studentRequest";
import { listLeaves, type Leave } from "@/app/lib/request/leaveRequest";
import { fmtDate, paginate } from "@/app/lib/helpers";
import { DataTable, type Column } from "@/components/Tablecomponents";
import LeaveRequestDialog from "@/components/LeaveRequestDialog";
import LeaveDecisionDialog, { type LeaveDecision } from "@/components/LeaveDecisionDialog";
import PageTitle from "@/components/PageTitle";
import Tabs from "@/components/Tabs";
import StatusBadge from "@/components/StatusBadge";
import ErrorBox from "@/components/ErrorBox";

export default function LeavesPage() {
  const perm = usePerm("leaves");
  const [students, setStudents] = useState<Student[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"pending" | "all">("pending");
  const [currentPage, setCurrentPage] = useState(1);
  const [newOpen, setNewOpen] = useState(false);
  const [decide, setDecide] = useState<LeaveDecision>(null);

  const fetchAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [s, l] = await Promise.all([listStudents(), listLeaves()]);
      setStudents(s);
      setLeaves(l);
    } catch (e: any) {
      setError(e.message || "Failed to load leave requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const sName = (id: string) => students.find((s) => s.id === id)?.name ?? "Unknown";
  const list = leaves.filter((l) => tab === "all" || l.status === "pending");
  const { rows, totalPages } = paginate(list, currentPage);
  const pendingCount = leaves.filter((l) => l.status === "pending").length;

  const columns: Column<Leave>[] = [
    { header: "Student", render: (l) => <span className="font-medium">{sName(l.studentId)}</span> },
    { header: "From", render: (l) => fmtDate(l.from) },
    { header: "To", render: (l) => fmtDate(l.to) },
    {
      header: "Reason",
      render: (l) => (
        <div>
          {l.reason}
          {l.remark && <p className="text-xs text-gray-500">Note: {l.remark}</p>}
        </div>
      ),
    },
    { header: "Status", render: (l) => <StatusBadge>{l.status}</StatusBadge> },
    {
      header: "Action",
      render: (l) =>
        l.status === "pending" && perm.edit ? (
          <div className="flex gap-2">
            <button className="row-btn !text-emerald-700" onClick={() => setDecide({ leave: l, status: "approved" })}>
              <Check /> Approve
            </button>
            <button className="row-btn !text-rose-600" onClick={() => setDecide({ leave: l, status: "rejected" })}>
              <X /> Reject
            </button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <PageTitle icon={PlaneTakeoff} title="Leave Requests" subtitle="Review and approve student leave." />
        {perm.create && <button
          onClick={() => setNewOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg transition-all shadow-sm bg-gradient-to-b from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>New request</span>
        </button>}
      </div>

      <Tabs
        tabs={[
          { id: "pending", label: `Waiting (${pendingCount})` },
          { id: "all", label: "All requests" },
        ]}
        value={tab}
        onChange={(t) => {
          setTab(t);
          setCurrentPage(1);
        }}
      />

      {error && <ErrorBox message={error} onRetry={fetchAll} />}

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        totalEntries={list.length}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />

      <LeaveRequestDialog open={newOpen} students={students} onClose={() => setNewOpen(false)} onDone={fetchAll} />
      <LeaveDecisionDialog
        decision={decide}
        studentName={decide ? sName(decide.leave.studentId) : ""}
        onClose={() => setDecide(null)}
        onDone={fetchAll}
      />
    </div>
  );
}
