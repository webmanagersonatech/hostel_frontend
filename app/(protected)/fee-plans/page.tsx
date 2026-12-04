"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Receipt, Plus, Search } from "lucide-react";
import { toast } from "react-toastify";
import { listFeePlans, deleteFeePlan, type FeePlan } from "@/app/lib/request/feeRequest";
import { listActiveHostels, type HostelOption } from "@/app/lib/request/hostelRequest";
import { useUser, seesAllHostels, can } from "@/app/lib/auth";
import { money } from "@/app/lib/helpers";
import ConfirmDialog from "@/components/ConfirmDialog";
import PageTitle from "@/components/PageTitle";
import RowActions from "@/components/RowActions";
import ErrorBox from "@/components/ErrorBox";
import Spinner from "@/components/Spinner";

const th = "px-4 py-2 text-left text-sm font-semibold border border-gray-200 dark:border-gray-700";
const td = "px-4 py-2 text-sm border border-gray-200 dark:border-gray-700";

function PlanTable({ plan, onDelete }: { plan: FeePlan; onDelete: () => void }) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#3a4480] text-white">
        <h3 className="font-semibold">{plan.name}</h3>
        <div className="[&_.icon-btn]:bg-white/90">
          <RowActions module="fee-plans" editHref={`/fee-plans/editfeeplan?id=${plan.id}`} onDelete={onDelete} />
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead className="bg-gray-50 dark:bg-gray-800">
            <tr>
              <th className={th}>Category</th>
              {plan.categories.map((c) => (
                <th key={c.name} className={`${th} text-right`}>
                  {c.name}
                  {c.sharing && <span className="font-normal text-gray-500"> ( {c.sharing} )</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className={`${td} font-medium`}>Accommodation Fee</td>
              {plan.categories.map((c) => (
                <td key={c.name} className={`${td} text-right`}>{money(c.accommodationFee)}/-</td>
              ))}
            </tr>
            <tr>
              <td className={`${td} font-medium`}>Mess Fee</td>
              {plan.categories.map((c) => (
                <td key={c.name} className={`${td} text-right`}>{money(c.messFee)}/-</td>
              ))}
            </tr>
            <tr className="bg-gray-50 dark:bg-gray-800 font-semibold">
              <td className={td}>Total</td>
              {plan.categories.map((c) => (
                <td key={c.name} className={`${td} text-right`}>{money(c.total)}/-</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function FeePlansPage() {
  const user = useUser();
  const isSuper = seesAllHostels(user);
  const [plans, setPlans] = useState<FeePlan[]>([]);
  const [hostels, setHostels] = useState<HostelOption[]>([]);
  const [hostelId, setHostelId] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<FeePlan | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (!isSuper) return;
    listActiveHostels().then(setHostels).catch((e) => toast.error(e.message));
  }, [isSuper]);

  const fetchPlans = async () => {
    setLoading(true);
    setError("");
    try {
      const params: Record<string, string> = {};
      if (isSuper && hostelId !== "all") params.hostelId = hostelId;
      setPlans(await listFeePlans(params));
    } catch (e: any) {
      setError(e.message || "Failed to fetch fee plans.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) fetchPlans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hostelId, user]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return plans.filter((p) => !q || `${p.name} ${p.hostelName} ${p.categories.map((c) => c.name).join(" ")}`.toLowerCase().includes(q));
  }, [plans, searchTerm]);

  // Hostel > plan tables
  const groups = useMemo(() => {
    const map = new Map<string, { title: string; plans: FeePlan[] }>();
    for (const p of filtered) {
      const key = p.hostelId;
      if (!map.has(key)) map.set(key, { title: p.hostelName || p.hostelId, plans: [] });
      map.get(key)!.plans.push(p);
    }
    return [...map.values()];
  }, [filtered]);

  const confirmAction = async () => {
    if (!selected) return;
    const loadingId = toast.loading("Deleting fee plan...");
    try {
      await deleteFeePlan(selected.id);
      toast.success("Fee plan deleted successfully");
      await fetchPlans();
    } catch (e: any) {
      toast.error(e.message || "Something went wrong. Please try again");
    } finally {
      toast.dismiss(loadingId);
      setConfirmOpen(false);
      setSelected(null);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <PageTitle icon={Receipt} title="Fee Plans" subtitle="Hostel-wise fees: accommodation, mess and total for every category." />

      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 p-4 bg-white dark:bg-gray-900 rounded-lg border border-gray-100 dark:border-gray-800 shadow-sm">
        <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[250px] w-full sm:w-auto">
            <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search plans..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-[#3a4480] focus:border-transparent bg-white dark:bg-gray-800"
            />
          </div>
          {isSuper && (
            <select value={hostelId} onChange={(e) => setHostelId(e.target.value)} aria-label="Filter by hostel" className="px-4 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 w-full sm:w-auto min-w-[140px]">
              <option value="all">All hostels</option>
              {hostels.map((h) => (
                <option key={h.hostelId} value={h.hostelId}>{h.name}</option>
              ))}
            </select>
          )}
        </div>
        <div className="flex items-center gap-3 lg:ml-auto">
          {can(user, "fee-plans", "create") && (
            <Link href="/fee-plans/addfeeplan" className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg shadow-sm bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap">
              <Plus className="w-4 h-4" /> Add Fee Plan
            </Link>
          )}
        </div>
      </div>

      {error && <ErrorBox message={error} onRetry={fetchPlans} />}

      {loading ? (
        <Spinner />
      ) : groups.length === 0 ? (
        <div className="text-center text-gray-500 py-12">No fee plans found. Choose a hostel, or add a fee plan.</div>
      ) : (
        groups.map((g) => (
          <section key={g.title} className="space-y-3">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100">{g.title}</h2>
            {g.plans.map((p) => (
              <PlanTable
                key={p.id}
                plan={p}
                onDelete={() => {
                  setSelected(p);
                  setConfirmOpen(true);
                }}
              />
            ))}
          </section>
        ))
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Delete Fee Plan"
        message={`Are you sure you want to delete "${selected?.name}"?`}
        onConfirm={confirmAction}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
