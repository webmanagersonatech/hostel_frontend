"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Pencil, Trash2, Plus, FileDown, Layers, Search, Settings } from "lucide-react";
import { toast } from "react-toastify";
import { getAllBlocks, deleteBlock } from "@/app/lib/request/blockRequest";
import { useUser, can } from "@/app/lib/auth";
import { DataTable } from "@/components/Tablecomponents";
import { Column } from "@/components/Tablecomponents";
import ConfirmDialog from "@/components/ConfirmDialog";
import ExportModal from "@/components/ExportModal";
import ColumnCustomizeDialog from "@/components/ColumnCustomizeDialog";

export default function BlocksPage() {
  const user = useUser();
  const [blocks, setBlocks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalEntries, setTotalEntries] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [selected, setSelected] = useState<any>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const [columnVisibilityBlock, setColumnVisibilityBlock] = useState({
    name: true,
    gender: true,
    floors: true,
    roomCount: true,
    description: true,
    status: true,
  });

  const columnOptionsBlock = [
    { key: "name", label: "Block" },
    { key: "gender", label: "For" },
    { key: "floors", label: "Floors" },
    { key: "roomCount", label: "Rooms" },
    { key: "description", label: "Notes" },
    { key: "status", label: "Status" },
  ];

  const floorsText = (b: any) => (b.floors === 1 ? "Ground only" : `Ground + ${b.floors - 1}`);
  const forText = (b: any) => (b.gender === "Any" ? "Boys & girls" : b.gender);

  const filteredBlocks = (blocks || []).map((b: any) => {
    const obj: any = {};
    if (columnVisibilityBlock.name) obj.Block = b.name || "-";
    if (columnVisibilityBlock.gender) obj.For = forText(b);
    if (columnVisibilityBlock.floors) obj.Floors = floorsText(b);
    if (columnVisibilityBlock.roomCount) obj.Rooms = b.roomCount ?? 0;
    if (columnVisibilityBlock.description) obj.Notes = b.description || "-";
    if (columnVisibilityBlock.status) obj.Status = b.status || "-";
    return obj;
  });

  const fetchBlocks = async () => {
    setLoading(true);
    try {
      const data = await getAllBlocks({
        page: currentPage,
        search: searchTerm.trim(),
        status: statusFilter,
      });
      setBlocks(data?.blocks?.docs || []);
      setTotalEntries(data?.blocks?.totalDocs || 0);
      setTotalPages(data?.blocks?.totalPages || 1);
    } catch (error: any) {
      toast.error(error?.message || "Failed to fetch blocks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlocks();
  }, [currentPage, searchTerm, statusFilter]);

  const handleDelete = (block: any) => {
    setSelected(block);
    setConfirmOpen(true);
  };

  const confirmAction = async () => {
    if (!selected) return;
    const loadingId = toast.loading("Deleting block...");
    try {
      await deleteBlock(selected.id);
      toast.success("Block deleted successfully");
      await fetchBlocks();
    } catch (error: any) {
      toast.error(error?.message || "Something went wrong. Please try again");
    } finally {
      toast.dismiss(loadingId);
      setConfirmOpen(false);
      setSelected(null);
    }
  };

  const columns = [
    columnVisibilityBlock.name && {
      header: "Block",
      render: (b: any) => <span className="font-semibold">{b.name}</span>,
    },
    columnVisibilityBlock.gender && {
      header: "For",
      render: (b: any) => forText(b),
    },
    columnVisibilityBlock.floors && {
      header: "Floors",
      render: (b: any) => floorsText(b),
    },
    columnVisibilityBlock.roomCount && {
      header: "Rooms",
      accessor: "roomCount",
    },
    columnVisibilityBlock.description && {
      header: "Notes",
      render: (b: any) => b.description || "-",
    },
    columnVisibilityBlock.status && {
      header: "Status",
      render: (b: any) => (
        <span
          className={`px-3 py-1 rounded-md text-sm capitalize ${
            b.status === "active"
              ? "bg-green-300/50 text-green-700 border border-green-400"
              : "bg-red-300/50 text-red-700 border border-red-400"
          }`}
        >
          {b.status}
        </span>
      ),
    },
    {
      header: "Action",
      render: (b: any) => (
        <div className="flex gap-2">
          {can(user, "blocks", "edit") ? (
            <Link title="Edit" href={`/blocks/editblock?id=${b.id}` as any} className="icon-btn icon-btn-edit">
              <Pencil className="w-4 h-4" />
            </Link>
          ) : null}

          {can(user, "blocks", "delete") ? (
            <button
              title={b.roomCount > 0 ? "Blocks that still have rooms can't be deleted. Delete the rooms first." : "Delete"}
              disabled={b.roomCount > 0}
              onClick={() => handleDelete(b)}
              className="icon-btn icon-btn-delete disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          ) : null}
        </div>
      ),
    },
  ].filter(Boolean) as Column<any>[];

  if (user && !can(user, "blocks", "view")) {
    return (
      <div className="p-6 text-center text-red-600">
        You do not have permission to access this page. Please contact your superadmin.
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-4">
        <div className="flex items-center gap-2">
          <Layers className="w-6 h-6 text-blue-700" />
          <div>
            <h1 className="text-2xl font-bold">Blocks</h1>
            <p className="text-sm text-gray-500">Create your own blocks, then add rooms to them.</p>
          </div>
        </div>
        <ExportModal open={open} title="Blocks" onClose={() => setOpen(false)} data={filteredBlocks} />
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 p-4 bg-white dark:bg-gray-900 rounded-lg border border-gray-100 dark:border-gray-800 shadow-sm">
        <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-3 flex-1">
          <button
            onClick={() => setCustomizeOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-sm whitespace-nowrap"
          >
            <Settings className="w-4 h-4" /> Customize Columns
          </button>

          <div className="relative flex-1 min-w-[250px] w-full sm:w-auto">
            <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search blocks..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-[#3a4480] focus:border-transparent bg-white dark:bg-gray-800"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Status"
            className="px-4 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 w-full sm:w-auto min-w-[140px]"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 lg:ml-auto">
          {can(user, "blocks", "download") && (
            <button
              onClick={() => setOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg shadow-sm bg-green-600 hover:bg-green-700 text-white whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" /> Export
            </button>
          )}
          {can(user, "blocks", "create") && (
            <Link
              href="/blocks/addblock"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg shadow-sm bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap"
            >
              <Plus className="w-4 h-4" /> Add Block
            </Link>
          )}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={blocks}
        loading={loading}
        totalEntries={totalEntries}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />

      <ColumnCustomizeDialog
        open={customizeOpen}
        title="Customize Block Columns"
        columns={columnOptionsBlock}
        selected={columnVisibilityBlock}
        onChange={(updated: any) => setColumnVisibilityBlock((prev) => ({ ...prev, ...updated }))}
        onClose={() => setCustomizeOpen(false)}
      />

      <ConfirmDialog
        open={confirmOpen}
        title="Delete Block"
        message={`Are you sure you want to delete "${selected?.name}"?`}
        onConfirm={confirmAction}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
