"use client";

import CredentialsDialog from "@/components/CredentialsDialog";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Select from "react-select";
import { toast } from "react-toastify";
import { Loader2, Search } from "lucide-react";
import {
  listColleges,
  listPrograms,
  type College,
  type Program,
} from "@/app/lib/request/collegeRequest";
import { listActiveHostels, type HostelOption } from "@/app/lib/request/hostelRequest";
import {
  addStudentsToHostel,
  type IssuedLogin,
  findStudentCandidates,
  type Student,
} from "@/app/lib/request/studentRequest";
import Person from "@/components/Person";
import { CategoryField, LevelField, LocationFields } from "./StudentFields";

/** What the user confirms for each chosen student before adding. */
type Detail = { level: string; category: string; country: string; state: string; city: string };
const detailOf = (s: Student): Detail => ({
  level: s.level ?? "",
  category: s.category ?? "",
  country: s.country ?? "",
  state: s.state ?? "",
  city: s.city ?? "",
});

type OptionType = { value: string; label: string };

const inputClass =
  "border border-[#3a4480] p-2 rounded bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480] disabled:bg-gray-100 disabled:text-gray-500";

const customSelectStyles = {
  control: (provided: any, state: any) => ({
    ...provided,
    borderColor: "#3a4480",
    borderRadius: "0.375rem",
    minHeight: "38px",
    backgroundColor: state.isDisabled ? "#f3f4f6" : "white",
    "&:hover": { borderColor: "#3a4480" },
  }),
  menu: (provided: any) => ({ ...provided, zIndex: 9999 }),
};

export default function AddStudentFromCrmForm() {
  const router = useRouter();

  const [hostels, setHostels] = useState<HostelOption[]>([]);
  const [hostelId, setHostelId] = useState("");
  const [logins, setLogins] = useState<IssuedLogin[]>([]);

  const [colleges, setColleges] = useState<College[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [collegeId, setCollegeId] = useState("");
  const [programId, setProgramId] = useState("");
  const [term, setTerm] = useState("");
  const [willing, setWilling] = useState(false);

  const [rows, setRows] = useState<Student[]>([]);
  const [busy, setBusy] = useState(false);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  // Editable UG/PG, category and location per student. Starts from what the CRM has.
  const [details, setDetails] = useState<Record<string, Detail>>({});
  const [submitting, setSubmitting] = useState(false);

  const hostelOptions: OptionType[] = useMemo(
    () => hostels.map((h) => ({ value: h.hostelId, label: h.name })),
    [hostels]
  );
  const collegeOptions: OptionType[] = useMemo(
    () => colleges.map((c) => ({ value: c.instituteId, label: c.name })),
    [colleges]
  );
  const programOptions: OptionType[] = useMemo(
    () => programs.map((p) => ({ value: p.programId, label: p.name })),
    [programs]
  );

  // Hostels — auto-select when there's exactly one
  useEffect(() => {
    listActiveHostels()
      .then((h) => {
        setHostels(h);
        if (h.length === 1) setHostelId(h[0].hostelId);
      })
      .catch((e) => toast.error(e.message));
  }, []);

  // Colleges
  useEffect(() => {
    listColleges()
      .then(setColleges)
      .catch((e) => toast.error(e.message));
  }, []);

  // Programs
  useEffect(() => {
    setProgramId("");
    if (!collegeId) {
      setPrograms([]);
      return;
    }
    listPrograms(collegeId)
      .then(setPrograms)
      .catch(() => setPrograms([]));
  }, [collegeId]);

  // Search runs on college picked OR 2+ letters typed — hostel not required yet
  const ready = !!collegeId || term.trim().length >= 2;

  useEffect(() => {
    if (!ready) {
      setRows([]);
      return;
    }
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        setRows(
          await findStudentCandidates(term.trim(), {
            instituteId: collegeId,
            programId,
            hostelWilling: willing,
          })
        );
      } catch (e: any) {
        toast.error(e.message);
      } finally {
        setBusy(false);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [term, hostelId, collegeId, programId, willing, ready]);

  // Drop selections for rows that disappear after a new search / hostel change
  useEffect(() => {
    const visible = new Set(rows.map((r) => r.id));
    setSelectedIds((prev) => {
      const next = new Set<string>();
      prev.forEach((id) => {
        if (visible.has(id)) next.add(id);
      });
      return next;
    });
  }, [rows]);

  // Fill in each new row once; never overwrite what the user already typed.
  useEffect(() => {
    setDetails((prev) => {
      const next = { ...prev };
      rows.forEach((r) => { if (!next[r.id]) next[r.id] = detailOf(r); });
      return next;
    });
  }, [rows]);

  const setDetail = (id: string, patch: Partial<Detail>) =>
    setDetails((prev) => ({ ...prev, [id]: { ...(prev[id] ?? { level: "", category: "", country: "", state: "", city: "" }), ...patch } }));

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const allSelected = rows.length > 0 && selectedIds.size === rows.length;
  const toggleAll = () =>
    setSelectedIds(allSelected ? new Set() : new Set(rows.map((r) => r.id)));

  async function handleSubmit() {
    if (!hostelId) return toast.error("Pick a hostel first.");
    if (selectedIds.size === 0) return toast.error("Select at least one student.");

    const chosen = rows.filter((r) => selectedIds.has(r.id));
    // UG / PG and the place are needed for every student.
    for (const r of chosen) {
      const d = details[r.id] ?? detailOf(r);
      if (!d.level) return toast.error(`Choose the level for ${r.name}.`);
      if (!d.country || !d.state.trim() || !d.city.trim()) return toast.error(`Choose the country, state and city for ${r.name}.`);
    }
    const students = chosen.map((r) => {
      const d = details[r.id] ?? detailOf(r);
      return {
        studentId: r.id,
        instituteId: r.collegeId || collegeId || "",
        programId: r.programId || programId || "",
        level: d.level,
        category: d.category.trim(),
        country: d.country,
        state: d.state,
        city: d.city,
      };
    });

    setSubmitting(true);
    const loading = toast.loading(`Adding ${students.length} student(s)…`);
    try {
      const res = await addStudentsToHostel({ hostelId, students });
      toast.success(
        `Added ${res.imported}, skipped ${res.skipped}, failed ${res.failed}.`
      );
      if (res.credentials.length) setLogins(res.credentials);
      setRows((prev) => prev.filter((r) => !selectedIds.has(r.id)));
      setSelectedIds(new Set());
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      toast.dismiss(loading);
      setSubmitting(false);
    }
  }

  let emptyMessage: string | null = null;
  if (!ready) emptyMessage = "Pick a college, or type at least 2 letters.";
  else if (busy) emptyMessage = "Searching…";
  else if (rows.length === 0) emptyMessage = "No matching CRM students.";

  return (
    <div className="p-6">
      <CredentialsDialog logins={logins} onClose={() => setLogins([])} />
      <div className="bg-white dark:bg-neutral-900 p-6 rounded-lg shadow">
        <p className="mb-4 text-sm text-gray-500">
          Pick a college and program (or search), tick the students you want, fill in their
          <b> UG / PG</b>, category and country, state and city (anything the CRM already has is filled in
          for you), then choose the hostel and press <b>Add students</b>.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* College */}
          <div className="flex flex-col">
            <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">
              College
            </label>
            <Select
              options={collegeOptions}
              value={collegeOptions.find((o) => o.value === collegeId) ?? null}
              onChange={(s) => setCollegeId(s?.value ?? "")}
              placeholder="All colleges"
              isClearable
              isSearchable
              styles={customSelectStyles}
            />
          </div>

          {/* Program */}
          <div className="flex flex-col">
            <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">
              Program
            </label>
            <Select
              options={programOptions}
              value={programOptions.find((o) => o.value === programId) ?? null}
              onChange={(s) => setProgramId(s?.value ?? "")}
              placeholder={collegeId ? "All programs" : "Choose a college first"}
              isDisabled={!collegeId}
              isClearable
              isSearchable
              styles={customSelectStyles}
            />
          </div>
        </div>

        {/* Search */}
        <div className="relative mt-4">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Name, phone, email or student ID"
            className={`${inputClass} w-full pl-10`}
          />
        </div>

        <label className="mt-3 flex items-center gap-2 text-sm text-gray-600">
          <input
            type="checkbox"
            checked={willing}
            onChange={(e) => setWilling(e.target.checked)}
          />
          Only students who chose the hostel in the CRM
        </label>

        {/* Hostel — last of the 4 fields */}
        <div className="flex flex-col mt-4">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">
            Hostel
          </label>
          <Select
            options={hostelOptions}
            value={hostelOptions.find((o) => o.value === hostelId) ?? null}
            onChange={(s) => setHostelId(s?.value ?? "")}
            placeholder="Choose the hostel to add them to"
            isClearable
            isSearchable
            styles={customSelectStyles}
          />
        </div>

        {/* Header row with select-all */}
        {!emptyMessage && (
          <div className="mt-4 flex items-center justify-between rounded-t-lg border border-b-0 border-gray-100 bg-gray-50 px-3 py-2 text-sm">
            <label className="flex items-center gap-2 text-gray-700">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                className="h-4 w-4 accent-blue-600"
              />
              Select all
            </label>
            <span className="text-gray-500">{selectedIds.size} selected</span>
          </div>
        )}

        {/* Rows */}
        <div
          className={`${
            emptyMessage ? "rounded-lg border" : "rounded-b-lg border border-t-0"
          } max-h-96 divide-y divide-gray-100 overflow-y-auto border-gray-100`}
        >
          {emptyMessage ? (
            <p className="p-4 text-sm text-gray-500">{emptyMessage}</p>
          ) : (
            rows.map((s) => {
              const checked = selectedIds.has(s.id);
              const d = details[s.id] ?? detailOf(s);
              const incomplete = !d.level || !d.country || !d.state || !d.city;
              return (
                <div key={s.id} className={checked ? "bg-blue-50 dark:bg-blue-900/20" : ""}>
                  <label className="flex cursor-pointer items-center gap-3 p-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(s.id)}
                      className="h-4 w-4 accent-blue-600"
                    />
                    <div className="min-w-0 flex-1">
                      <Person
                        name={s.name}
                        sub={
                          [d.level, s.regNo, s.course, s.college]
                            .filter(Boolean)
                            .join(" · ") || s.phone
                        }
                      />
                    </div>
                    {checked && incomplete && (
                      <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                        Fill details below
                      </span>
                    )}
                  </label>
                  {checked && (
                    <div className="grid grid-cols-1 gap-3 border-t border-blue-100 px-3 pb-4 pt-3 md:grid-cols-3">
                      <LevelField value={d.level} onChange={(v) => setDetail(s.id, { level: v })} />
                      <CategoryField value={d.category} onChange={(v) => setDetail(s.id, { category: v })} />
                      <div className="hidden md:block" />
                      <LocationFields
                        country={d.country}
                        state={d.state}
                        city={d.city}
                        onChange={(patch) => setDetail(s.id, patch)}
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Hint when hostel is missing */}
        {selectedIds.size > 0 && !hostelId && (
          <p className="mt-2 text-sm text-amber-600">
            Pick a hostel above to finish adding {selectedIds.size} student(s).
          </p>
        )}

        {/* Footer */}
        <div className="flex flex-col sm:flex-row sm:justify-end gap-2 mt-4">
          <button
            type="button"
            onClick={() => router.push("/students")}
            className="w-full sm:w-auto px-4 py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || selectedIds.size === 0 || !hostelId}
            className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-60 transition"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Add {selectedIds.size > 0 ? `${selectedIds.size} ` : ""}students
          </button>
        </div>
      </div>
    </div>
  );
}