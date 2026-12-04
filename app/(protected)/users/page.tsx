"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Settings,
  Search,
  FileDown,
  Plus,
  X,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  listUsersRequest,
  deleteUserRequest,
  type AppUser,
} from "@/app/lib/request/authRequest";
import { useUser } from "@/app/lib/auth";
import { ROLE_LABEL } from "@/app/lib/roles";
import { paginate } from "@/app/lib/helpers";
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
import ViewDialog from "@/components/ViewDialog";
import ExportModal from "@/components/ExportModal";
import ColumnCustomizeDialog from "@/components/ColumnCustomizeDialog";
import RowActions from "@/components/RowActions";
import StatusBadge from "@/components/StatusBadge";
import ErrorBox from "@/components/ErrorBox";

const selectCls =
  "w-full h-10 bg-white border border-gray-200 text-sm text-gray-700 rounded-lg px-3 focus:outline-none focus:ring-2 focus:ring-[#3a4480] focus:border-[#3a4480] transition cursor-pointer";

const chipCls =
  "bg-gray-50 text-gray-700 border border-gray-200 px-2.5 py-1 rounded-full text-xs";

const fields: FieldDef<AppUser>[] = [
  {
    key: "name",
    label: "Name",
    value: (u) => u.name,
    render: (u) => (
      <div>
        <span className="font-medium">{u.name}</span>
        <p className="text-xs text-gray-500">@{u.username}</p>
      </div>
    ),
  },
  { key: "email", label: "Email", value: (u) => u.email },
  { key: "mobileNo", label: "Mobile", value: (u) => u.mobileNo },
  {
    key: "role",
    label: "Role",
    value: (u) => ROLE_LABEL[u.role] ?? u.role,
  },
  {
    key: "hostel",
    label: "Hostel",
    value: (u) =>
      u.role === "superadmin" || u.allHostels
        ? "All hostels"
        : u.hostelName || u.hostelId,
  },
  {
    key: "status",
    label: "Status",
    value: (u) => u.status,
    render: (u) => <StatusBadge>{u.status}</StatusBadge>,
  },
];

export default function UsersPage() {
  const me = useUser();
  const isSuper = me?.role === "superadmin";

  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected] = useState<AppUser | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [columnVisibility, setColumnVisibility] =
    useState(initialVisibility(fields));

  /* ---------- fetch ---------- */
  const fetchUsers = async () => {
    setLoading(true);
    setError("");
    try {
      setUsers(await listUsersRequest());
    } catch (e: any) {
      setError(e.message || "Failed to fetch users.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  /* ---------- filtering / pagination ---------- */
  const filtered = useMemo(
    () =>
      users.filter((u) => {
        if (roleFilter !== "all" && u.role !== roleFilter) return false;
        const q = searchTerm.trim().toLowerCase();
        return (
          !q ||
          `${u.name} ${u.username} ${u.email} ${u.role} ${u.hostelName}`
            .toLowerCase()
            .includes(q)
        );
      }),
    [users, searchTerm, roleFilter]
  );
  const { rows, totalPages } = paginate(filtered, currentPage);

  /* ---------- permissions ---------- */
  const canEdit = (u: AppUser) => isSuper || u.role !== "superadmin";
  const canDelete = (u: AppUser) =>
    u.id !== me?.id && (isSuper || u.role !== "superadmin");

  /* ---------- delete ---------- */
  const confirmAction = async () => {
    if (!selected) return;
    const loadingId = toast.loading("Deleting user...");
    try {
      await deleteUserRequest(selected.id);
      toast.success("User deleted successfully");
      await fetchUsers();
    } catch (e: any) {
      toast.error(e.message || "Something went wrong. Please try again");
    } finally {
      toast.dismiss(loadingId);
      setConfirmOpen(false);
      setSelected(null);
    }
  };

  /* ---------- table columns ---------- */
  const columns = [
    ...toColumns(fields, columnVisibility),
    {
      header: "Action",
      render: (u: AppUser) => (
        <RowActions
          onView={() => {
            setSelected(u);
            setViewOpen(true);
          }}
          editHref={canEdit(u) ? `/users/edituser?id=${u.id}` : undefined}
          onDelete={
            canDelete(u)
              ? () => {
                  setSelected(u);
                  setConfirmOpen(true);
                }
              : undefined
          }
        />
      ),
    },
  ] as Column<AppUser>[];

  const hasActiveFilters = !!searchTerm.trim() || roleFilter !== "all";

  const clearFilters = () => {
    setSearchTerm("");
    setRoleFilter("all");
    setCurrentPage(1);
  };

  return (
    <div className="p-4 sm:p-6 space-y-5">
      {/* ================= HEADER ================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Title */}
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-blue-50">
            <ShieldCheck className="w-5 h-5 text-blue-700" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold leading-tight">
              Users & Roles
            </h1>
            <p className="text-sm text-gray-500">
              Super admin and admin logins.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCustomizeOpen(true)}
            className="flex items-center justify-center gap-1.5 h-10 bg-gradient-to-b from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white px-4 text-sm font-medium rounded-lg transition"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Customize Columns</span>
          </button>

          <Link
            href="/users/adduser"
            className="flex items-center justify-center gap-1.5 h-10 bg-green-700 hover:bg-green-800 text-white px-4 text-sm font-medium rounded-lg transition"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add User</span>
          </Link>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex items-center justify-center gap-1.5 h-10 bg-green-700 hover:bg-green-800 text-white px-4 text-sm font-medium rounded-lg transition"
          >
            <FileDown className="w-4 h-4" />
            <span className="hidden sm:inline">Export</span>
          </button>
        </div>
      </div>

      {/* ================= SEARCH & FILTERS ================= */}
      <div className="w-full bg-white border border-gray-200 rounded-xl p-4 shadow-sm space-y-4">
        {/* Search + role filter on one row */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name, email, username..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full h-10 pl-9 pr-3 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480] focus:border-[#3a4480] transition"
            />
          </div>

          <div className="w-full sm:w-48 sm:shrink-0">
            <select
              aria-label="Role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setCurrentPage(1);
              }}
              className={selectCls}
            >
              <option value="all">All Roles</option>
              {["superadmin", "admin", "user"].map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r as keyof typeof ROLE_LABEL]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active filters summary */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-100">
            {searchTerm.trim() && (
              <span className="bg-blue-50 text-blue-700 border border-blue-100 px-2.5 py-1 rounded-full text-xs">
                Search: {searchTerm.trim()}
              </span>
            )}

            {roleFilter !== "all" && (
              <span className={chipCls}>
                Role:{" "}
                {ROLE_LABEL[roleFilter as keyof typeof ROLE_LABEL] ??
                  roleFilter}
              </span>
            )}

            <button
              type="button"
              onClick={clearFilters}
              className="ml-auto flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
            >
              <X className="w-3.5 h-3.5" />
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* ================= ERROR ================= */}
      {error && <ErrorBox message={error} onRetry={fetchUsers} />}

      {/* ================= TABLE ================= */}
      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        totalEntries={filtered.length}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />

      {/* ================= DIALOGS ================= */}
      <ViewDialog
        open={viewOpen}
        title="User Details"
        data={
          selected && {
            name: selected.name,
            username: selected.username,
            email: selected.email,
            mobile: selected.mobileNo,
            designation: selected.designation,
            role: ROLE_LABEL[selected.role],
            hostel:
              selected.role === "superadmin" || selected.allHostels
                ? "All hostels"
                : selected.hostelName || selected.hostelId,
            status: selected.status,
          }
        }
        onClose={() => setViewOpen(false)}
      />

      <ColumnCustomizeDialog
        open={customizeOpen}
        title="Customize User Columns"
        columns={columnOptionsOf(fields)}
        selected={columnVisibility}
        onChange={(updated) =>
          setColumnVisibility((prev) => ({ ...prev, ...updated }))
        }
        onClose={() => setCustomizeOpen(false)}
      />

      <ConfirmDialog
        open={confirmOpen}
        title="Delete User"
        message={`Are you sure you want to delete "${selected?.name}"? This login will be removed and can no longer sign in.`}
        onConfirm={confirmAction}
        onCancel={() => setConfirmOpen(false)}
      />

      <ExportModal
        open={open}
        title="Users"
        onClose={() => setOpen(false)}
        data={toExportRows(filtered, fields, columnVisibility)}
      />
    </div>
  );
}