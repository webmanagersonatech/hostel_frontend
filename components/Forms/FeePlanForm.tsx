"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Select from "react-select";
import { toast } from "react-toastify";
import { Plus, Receipt, Trash2 } from "lucide-react";
import { createFeePlan, getFeePlanById, updateFeePlan } from "@/app/lib/request/feeRequest";
import { listActiveHostels, type HostelOption } from "@/app/lib/request/hostelRequest";
import { useUser, seesAllHostels } from "@/app/lib/auth";
import { money } from "@/app/lib/helpers";
import Spinner from "@/components/Spinner";

type Opt = { value: string; label: string };
type Row = { name: string; sharing: string; accommodationFee: string; messFee: string };

const inputClass =
  "border border-[#3a4480] p-2 rounded bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480] disabled:bg-gray-100 disabled:text-gray-500";
const selectStyles = {
  control: (p: any, s: any) => ({
    ...p,
    borderColor: "#3a4480",
    borderRadius: "0.375rem",
    minHeight: "38px",
    backgroundColor: s.isDisabled ? "#f3f4f6" : "white",
    "&:hover": { borderColor: "#3a4480" },
  }),
  menu: (p: any) => ({ ...p, zIndex: 9999 }),
};
const labelCls = "text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1";
const emptyRow = (): Row => ({ name: "", sharing: "", accommodationFee: "", messFee: "" });

/** Add (no id) or edit (id) one fee table. */
export default function FeePlanForm({ id }: { id?: string }) {
  const router = useRouter();
  const user = useUser();
  const isSuper = seesAllHostels(user);
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(!!id);
  const [hostels, setHostels] = useState<HostelOption[]>([]);
  const [hostelId, setHostelId] = useState("");
  const [hostelName, setHostelName] = useState("");
  const [name, setName] = useState("");
  const [rows, setRows] = useState<Row[]>([emptyRow()]);

  const hostelOptions: Opt[] = useMemo(() => hostels.map((h) => ({ value: h.hostelId, label: h.name })), [hostels]);

  useEffect(() => {
    if (id || !isSuper) return;
    listActiveHostels()
      .then((h) => {
        setHostels(h);
        if (h.length === 1) setHostelId(h[0].hostelId);
      })
      .catch((e) => toast.error(e.message));
  }, [id, isSuper]);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const p = await getFeePlanById(id);
        setHostelId(p.hostelId);
        setHostelName(p.hostelName);
        setName(p.name);
        setRows(
          p.categories.map((c) => ({
            name: c.name,
            sharing: c.sharing,
            accommodationFee: String(c.accommodationFee),
            messFee: String(c.messFee),
          }))
        );
      } catch (e: any) {
        toast.error(e.message || "Failed to load fee plan.");
        router.push("/fee-plans");
      } finally {
        setLoadingData(false);
      }
    })();
  }, [id, router]);

  const setRow = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const totalOf = (r: Row) => (Number(r.accommodationFee) || 0) + (Number(r.messFee) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id && isSuper && !hostelId) return toast.error("Choose the hostel.");
    if (!name.trim()) return toast.error("Enter the plan title.");
    if (rows.length === 0) return toast.error("Add at least one category.");
    const seen = new Set<string>();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const n = i + 1;
      if (!r.name.trim()) return toast.error(`Category ${n}: enter the category name.`);
      if (seen.has(r.name.trim().toLowerCase())) return toast.error(`Category "${r.name.trim()}" is added twice.`);
      seen.add(r.name.trim().toLowerCase());
      if (r.accommodationFee === "" || Number(r.accommodationFee) < 0) return toast.error(`Category ${n}: enter the accommodation fee.`);
      if (r.messFee === "" || Number(r.messFee) < 0) return toast.error(`Category ${n}: enter the mess fee.`);
    }

    const body: Record<string, any> = {
      name: name.trim(),
      categories: rows.map((r) => ({
        name: r.name.trim(),
        sharing: r.sharing.trim(),
        accommodationFee: Number(r.accommodationFee),
        messFee: Number(r.messFee),
      })),
    };
    if (!id && isSuper) body.hostelId = hostelId;

    setLoading(true);
    try {
      if (id) await updateFeePlan(id, body);
      else await createFeePlan(body);
      toast.success(id ? "Fee plan updated successfully!" : "Fee plan created successfully!");
      router.push("/fee-plans");
    } catch (error: any) {
      toast.error(error.message || "Failed to save fee plan.");
    } finally {
      setLoading(false);
    }
  };

  if (loadingData) return <Spinner />;

  return (
    <div className="p-6">
      <div className="flex items-center gap-2 mb-6">
        <Receipt className="w-6 h-6 text-blue-600" />
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">{id ? "Edit Fee Plan" : "Add Fee Plan"}</h1>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4 bg-white dark:bg-neutral-900 p-6 rounded-lg shadow">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {isSuper && (
            <div className="flex flex-col">
              <label className={labelCls}>Hostel <span className="text-red-500">*</span></label>
              {id ? (
                <input className={inputClass} value={hostelName || hostelId} disabled />
              ) : (
                <Select
                  options={hostelOptions}
                  value={hostelOptions.find((o) => o.value === hostelId) ?? null}
                  onChange={(s) => setHostelId(s?.value ?? "")}
                  placeholder="Select hostel"
                  isClearable
                  isSearchable
                  styles={selectStyles}
                />
              )}
            </div>
          )}

          <div className="flex flex-col">
            <label className={labelCls}>Plan Title <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={name}
              maxLength={200}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. BOYS HOSTEL - Non-AC ( Common Bathroom )"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Categories</h2>
            <button
              type="button"
              onClick={() => setRows((r) => [...r, emptyRow()])}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" /> Add category
            </button>
          </div>

          <div className="space-y-3">
            {rows.map((r, i) => (
              <div key={i} className="grid grid-cols-1 md:grid-cols-[1.2fr_1fr_1fr_1fr_1fr_auto] gap-3 items-end border border-gray-200 dark:border-gray-700 rounded-lg p-3">
                <div className="flex flex-col">
                  <label className={labelCls}>Category <span className="text-red-500">*</span></label>
                  <input className={inputClass} value={r.name} maxLength={60} placeholder="e.g. Gold" onChange={(e) => setRow(i, { name: e.target.value })} />
                </div>
                <div className="flex flex-col">
                  <label className={labelCls}>Sharing</label>
                  <input className={inputClass} value={r.sharing} maxLength={40} placeholder="e.g. 2 Share" onChange={(e) => setRow(i, { sharing: e.target.value })} />
                </div>
                <div className="flex flex-col">
                  <label className={labelCls}>Accommodation Fee (₹) <span className="text-red-500">*</span></label>
                  <input type="number" min={0} className={inputClass} value={r.accommodationFee} onChange={(e) => setRow(i, { accommodationFee: e.target.value })} />
                </div>
                <div className="flex flex-col">
                  <label className={labelCls}>Mess Fee (₹) <span className="text-red-500">*</span></label>
                  <input type="number" min={0} className={inputClass} value={r.messFee} onChange={(e) => setRow(i, { messFee: e.target.value })} />
                </div>
                <div className="flex flex-col">
                  <label className={labelCls}>Total</label>
                  <div className="p-2 rounded bg-gray-100 dark:bg-neutral-800 font-semibold">{money(totalOf(r))}</div>
                </div>
                <button
                  type="button"
                  title="Remove category"
                  disabled={rows.length === 1}
                  onClick={() => setRows((x) => x.filter((_, j) => j !== i))}
                  className="icon-btn icon-btn-delete disabled:opacity-40"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-end gap-2 mt-4">
          <button type="button" onClick={() => router.push("/fee-plans")} className="w-full sm:w-auto px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 transition">
            Cancel
          </button>
          <button type="submit" disabled={loading} className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition disabled:opacity-60">
            {loading ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
