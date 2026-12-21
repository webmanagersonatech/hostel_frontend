"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, FileDown, GraduationCap, Landmark, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import ExportModal from "@/components/ExportModal";
import { usePerm } from "@/app/lib/auth";
import { toast } from "react-toastify";
import {
  createCollege,
  createProgram,
  deleteCollege,
  deleteProgram,
  listCollegeRecords,
  listProgramRecords,
  updateCollege,
  updateProgram,
  type CollegeRecord,
  type ProgramLevel,
  type ProgramRecord,
} from "@/app/lib/request/collegeRequest";
import Modal from "@/components/Modal";
import ConfirmDialog from "@/components/ConfirmDialog";
import ErrorBox from "@/components/ErrorBox";
import StatusBadge from "@/components/StatusBadge";
import Spinner from "@/components/Spinner";
import { Field, FormButtons, inputClass } from "@/components/Forms/Field";

const LEVELS: { value: ProgramLevel; label: string }[] = [
  { value: "", label: "Not set" },
  { value: "SCHOOL", label: "School" },
  { value: "DIPLOMA", label: "Diploma" },
  { value: "UG", label: "UG" },
  { value: "PG", label: "PG" },
  { value: "PG_DIPLOMA", label: "PG Diploma" },
];
const levelLabel = (v: string) => LEVELS.find((l) => l.value === v)?.label || "–";

const blankCollege = { name: "", shortName: "", instituteType: "", state: "", location: "", status: "active" as const };
const blankProgram = { name: "", level: "" as ProgramLevel, durationYears: "", status: "active" as const };

/** Colleges and their programs. Super admin only. Used by the student forms and the bulk import. */
export default function CollegesPage() {
  const [colleges, setColleges] = useState<CollegeRecord[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [programsLoading, setProgramsLoading] = useState(false);
  const [error, setError] = useState("");

  const [collegeModal, setCollegeModal] = useState<null | { editing?: CollegeRecord }>(null);
  const [collegeForm, setCollegeForm] = useState<any>(blankCollege);
  const [programModal, setProgramModal] = useState<null | { editing?: ProgramRecord }>(null);
  const [programForm, setProgramForm] = useState<any>(blankProgram);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<null | { kind: "college" | "program"; id: string; name: string }>(null);

  const selected = colleges.find((c) => c.instituteId === selectedId) || null;

  /* ---------------- export: one row per program, with both IDs ---------------- */
  const perm = usePerm("colleges");
  const [exportOpen, setExportOpen] = useState(false);
  const [exportRows, setExportRows] = useState<Record<string, any>[]>([]);
  const [exportLoading, setExportLoading] = useState(false);

  const openExport = async () => {
    setExportLoading(true);
    try {
      const all = await listCollegeRecords();
      const rows: Record<string, any>[] = [];
      // 5 colleges at a time, so a long list does not fire all requests at once.
      for (let i = 0; i < all.length; i += 5) {
        const batch = all.slice(i, i + 5);
        const lists = await Promise.all(batch.map((c) => listProgramRecords(c.instituteId)));
        batch.forEach((c, j) => {
          const items: (ProgramRecord | null)[] = lists[j].length ? lists[j] : [null];
          items.forEach((p) =>
            rows.push({
              "College ID": c.instituteId,
              "College Name": c.name,
              "Short Name": c.shortName || "",
              "College Status": c.status,
              "Program ID": p?.programId ?? "",
              "Program Name": p?.name ?? "",
              "Program Level": p?.level ? levelLabel(p.level) : "",
              "Duration (Years)": p?.durationYears ?? "",
              "Program Status": p?.status ?? "",
            })
          );
        });
      }
      setExportRows(rows);
      setExportOpen(true);
    } catch (e: any) {
      toast.error(e.message || "Could not prepare the export.");
    } finally {
      setExportLoading(false);
    }
  };

  const loadColleges = useCallback(async (keep?: string) => {
    setLoading(true);
    setError("");
    try {
      const rows = await listCollegeRecords();
      setColleges(rows);
      setSelectedId((cur) => {
        const want = keep || cur;
        return rows.some((r) => r.instituteId === want) ? want : rows[0]?.instituteId || "";
      });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPrograms = useCallback(async (id: string) => {
    if (!id) return setPrograms([]);
    setProgramsLoading(true);
    try {
      setPrograms(await listProgramRecords(id));
    } catch (e: any) {
      toast.error(e.message);
      setPrograms([]);
    } finally {
      setProgramsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadColleges();
  }, [loadColleges]);
  useEffect(() => {
    loadPrograms(selectedId);
  }, [selectedId, loadPrograms]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? colleges.filter((c) => `${c.name} ${c.shortName} ${c.instituteId}`.toLowerCase().includes(q)) : colleges;
  }, [colleges, search]);

  const copyId = (id: string) => {
    navigator.clipboard?.writeText(id).then(
      () => toast.success(`Copied ${id}`),
      () => toast.info(id)
    );
  };

  /* ---------------- college ---------------- */
  const openCollege = (editing?: CollegeRecord) => {
    setCollegeForm(editing ? { ...blankCollege, ...editing } : blankCollege);
    setCollegeModal({ editing });
  };

  const saveCollege = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collegeForm.name.trim()) return toast.error("Enter the college name.");
    setSaving(true);
    try {
      const body = {
        name: collegeForm.name.trim(),
        shortName: collegeForm.shortName.trim(),
        instituteType: collegeForm.instituteType.trim(),
        state: collegeForm.state.trim(),
        location: collegeForm.location.trim(),
        status: collegeForm.status,
      };
      if (collegeModal?.editing) {
        await updateCollege(collegeModal.editing.instituteId, body);
        toast.success("College updated.");
        setCollegeModal(null);
        await loadColleges(collegeModal.editing.instituteId);
      } else {
        const created = await createCollege(body);
        toast.success("College added.");
        setCollegeModal(null);
        await loadColleges(created.instituteId);
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  /* ---------------- program ---------------- */
  const openProgram = (editing?: ProgramRecord) => {
    setProgramForm(
      editing
        ? { name: editing.name, level: editing.level, durationYears: editing.durationYears ?? "", status: editing.status }
        : blankProgram
    );
    setProgramModal({ editing });
  };

  const saveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (!programForm.name.trim()) return toast.error("Enter the program name.");
    setSaving(true);
    try {
      const body: any = { name: programForm.name.trim(), level: programForm.level, status: programForm.status };
      if (programForm.durationYears !== "") body.durationYears = Number(programForm.durationYears);
      if (programModal?.editing) await updateProgram(programModal.editing.programId, body);
      else await createProgram(selected.instituteId, body);
      toast.success(programModal?.editing ? "Program updated." : "Program added.");
      setProgramModal(null);
      await Promise.all([loadPrograms(selected.instituteId), loadColleges(selected.instituteId)]);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  /* ---------------- delete ---------------- */
  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      if (toDelete.kind === "college") {
        await deleteCollege(toDelete.id);
        toast.success("College deleted.");
        setToDelete(null);
        await loadColleges();
      } else {
        await deleteProgram(toDelete.id);
        toast.success("Program deleted.");
        setToDelete(null);
        await Promise.all([loadPrograms(selectedId), loadColleges(selectedId)]);
      }
    } catch (err: any) {
      toast.error(err.message);
      setToDelete(null);
    }
  };

  const iconBtn = "p-1.5 rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-800";

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-blue-50">
            <Landmark className="w-5 h-5 text-blue-700" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold leading-tight">Colleges &amp; Programs</h1>
            <p className="text-sm text-gray-500">
              The colleges and programs students are added under. Kept in the hostel database.
            </p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
        {perm.download && (
          <button
            type="button"
            onClick={openExport}
            disabled={exportLoading || loading}
            className="flex items-center justify-center gap-1.5 h-10 border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-60 px-4 text-sm font-medium rounded-lg transition"
          >
            {exportLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />} Export
          </button>
        )}
        <button
          type="button"
          onClick={() => openCollege()}
          className="flex items-center justify-center gap-1.5 h-10 bg-green-700 hover:bg-green-800 text-white px-4 text-sm font-medium rounded-lg transition"
        >
          <Plus className="w-4 h-4" /> Add College
        </button>
        </div>
      </div>

      {error && <ErrorBox message={error} onRetry={() => loadColleges()} />}

      {loading ? (
        <Spinner />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5 items-start">
          {/* ---------- colleges ---------- */}
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm">
            <div className="p-3 border-b border-gray-100">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search colleges"
                  className="w-full h-10 pl-9 pr-3 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3a4480]"
                />
              </div>
            </div>
            <ul className="max-h-[60vh] overflow-y-auto divide-y divide-gray-100">
              {shown.length === 0 && (
                <li className="p-4 text-sm text-gray-500">
                  {colleges.length === 0 ? "No colleges yet. Add the first one." : "No college matches."}
                </li>
              )}
              {shown.map((c) => (
                <li key={c.instituteId}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(c.instituteId)}
                    className={`w-full text-left px-4 py-3 hover:bg-gray-50 ${
                      c.instituteId === selectedId ? "bg-blue-50 border-l-4 border-blue-600" : "border-l-4 border-transparent"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-medium text-sm">{c.name}</span>
                      {c.status === "inactive" && <StatusBadge>inactive</StatusBadge>}
                    </span>
                    <span className="block text-xs text-gray-500">
                      {c.instituteId} · {c.programCount ?? 0} program{c.programCount === 1 ? "" : "s"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* ---------- programs of the selected college ---------- */}
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm">
            {!selected ? (
              <p className="p-6 text-sm text-gray-500">Select a college to see its programs.</p>
            ) : (
              <>
                <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-semibold">{selected.name}</h2>
                      <StatusBadge>{selected.status}</StatusBadge>
                    </div>
                    <p className="text-xs text-gray-500 flex items-center gap-1">
                      College ID <b className="font-mono">{selected.instituteId}</b>
                      <button type="button" className={iconBtn} title="Copy ID" onClick={() => copyId(selected.instituteId)}>
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {[selected.instituteType, selected.location, selected.state].filter(Boolean).join(" · ") && (
                        <span>· {[selected.instituteType, selected.location, selected.state].filter(Boolean).join(" · ")}</span>
                      )}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => openCollege(selected)} className="inline-flex items-center gap-1.5 h-9 px-3 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">
                      <Pencil className="w-4 h-4" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setToDelete({ kind: "college", id: selected.instituteId, name: selected.name })}
                      className="inline-flex items-center gap-1.5 h-9 px-3 text-sm border border-red-200 text-red-700 rounded-lg hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" /> Delete
                    </button>
                  </div>
                </div>

                <div className="p-4 flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                    <GraduationCap className="w-4 h-4" /> Programs
                  </h3>
                  <button type="button" onClick={() => openProgram()} className="inline-flex items-center gap-1.5 h-9 px-3 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                    <Plus className="w-4 h-4" /> Add Program
                  </button>
                </div>

                {programsLoading ? (
                  <Spinner />
                ) : programs.length === 0 ? (
                  <p className="px-4 pb-6 text-sm text-gray-500">
                    No programs yet. Students of this college will have to type the program by hand.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-left text-xs text-gray-500 border-y border-gray-100 bg-gray-50">
                        <tr>
                          <th className="px-4 py-2 font-medium">Program</th>
                          <th className="px-4 py-2 font-medium">Program ID</th>
                          <th className="px-4 py-2 font-medium">Level</th>
                          <th className="px-4 py-2 font-medium">Years</th>
                          <th className="px-4 py-2 font-medium">Status</th>
                          <th className="px-4 py-2" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {programs.map((p) => (
                          <tr key={p.programId}>
                            <td className="px-4 py-2 font-medium">{p.name}</td>
                            <td className="px-4 py-2 font-mono text-xs">
                              <span className="inline-flex items-center gap-1">
                                {p.programId}
                                <button type="button" className={iconBtn} title="Copy ID" onClick={() => copyId(p.programId)}>
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                              </span>
                            </td>
                            <td className="px-4 py-2">{levelLabel(p.level)}</td>
                            <td className="px-4 py-2">{p.durationYears ?? "–"}</td>
                            <td className="px-4 py-2"><StatusBadge>{p.status}</StatusBadge></td>
                            <td className="px-4 py-2 text-right whitespace-nowrap">
                              <button type="button" className={iconBtn} title="Edit" onClick={() => openProgram(p)}>
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                className={`${iconBtn} hover:text-red-600`}
                                title="Delete"
                                onClick={() => setToDelete({ kind: "program", id: p.programId, name: p.name })}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ---------- college form ---------- */}
      <Modal open={!!collegeModal} title={collegeModal?.editing ? "Edit College" : "Add College"} onClose={() => setCollegeModal(null)} maxWidth="lg" closeOnBackdropClick={false}>
        <form onSubmit={saveCollege} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="College name" required wide>
            <input className={inputClass} value={collegeForm.name} onChange={(e) => setCollegeForm({ ...collegeForm, name: e.target.value })} />
          </Field>
          <Field label="Short name">
            <input className={inputClass} value={collegeForm.shortName} onChange={(e) => setCollegeForm({ ...collegeForm, shortName: e.target.value })} />
          </Field>
          <Field label="Type">
            <input className={inputClass} placeholder="Engineering, Arts, School ..." value={collegeForm.instituteType} onChange={(e) => setCollegeForm({ ...collegeForm, instituteType: e.target.value })} />
          </Field>
          <Field label="Location">
            <input className={inputClass} value={collegeForm.location} onChange={(e) => setCollegeForm({ ...collegeForm, location: e.target.value })} />
          </Field>
          <Field label="State">
            <input className={inputClass} value={collegeForm.state} onChange={(e) => setCollegeForm({ ...collegeForm, state: e.target.value })} />
          </Field>
          <Field label="Status">
            <select className={inputClass} value={collegeForm.status} onChange={(e) => setCollegeForm({ ...collegeForm, status: e.target.value })}>
              <option value="active">Active</option>
              <option value="inactive">Inactive (hidden from the student forms)</option>
            </select>
          </Field>
          <FormButtons saving={saving} onCancel={() => setCollegeModal(null)} />
        </form>
      </Modal>

      {/* ---------- program form ---------- */}
      <Modal open={!!programModal} title={programModal?.editing ? "Edit Program" : `Add Program${selected ? ` to ${selected.name}` : ""}`} onClose={() => setProgramModal(null)} maxWidth="lg" closeOnBackdropClick={false}>
        <form onSubmit={saveProgram} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Program name" required wide>
            <input className={inputClass} placeholder="e.g. B.E. Computer Science" value={programForm.name} onChange={(e) => setProgramForm({ ...programForm, name: e.target.value })} />
          </Field>
          <Field label="Level">
            <select className={inputClass} value={programForm.level} onChange={(e) => setProgramForm({ ...programForm, level: e.target.value })}>
              {LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </Field>
          <Field label="Duration (years)">
            <input type="number" min={1} max={10} className={inputClass} value={programForm.durationYears} onChange={(e) => setProgramForm({ ...programForm, durationYears: e.target.value })} />
          </Field>
          <Field label="Status">
            <select className={inputClass} value={programForm.status} onChange={(e) => setProgramForm({ ...programForm, status: e.target.value })}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </Field>
          <FormButtons saving={saving} onCancel={() => setProgramModal(null)} />
        </form>
      </Modal>

      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} data={exportRows} title="Colleges and Programs" />

      <ConfirmDialog
        open={!!toDelete}
        title={toDelete?.kind === "college" ? "Delete college?" : "Delete program?"}
        message={
          toDelete?.kind === "college"
            ? `"${toDelete?.name}" and all of its programs will be removed. This is refused while hostel students belong to it.`
            : `"${toDelete?.name}" will be removed. This is refused while hostel students are on it.`
        }
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
