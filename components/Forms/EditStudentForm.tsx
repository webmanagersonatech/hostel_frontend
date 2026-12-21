"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Select, { SingleValue } from "react-select";
import { toast } from "react-toastify";
import { GraduationCap } from "lucide-react";
import { listColleges, listPrograms, type College, type Program } from "@/app/lib/request/collegeRequest";
import { getStudentById, updateStudent } from "@/app/lib/request/studentRequest";
import { normStudyYear, programYears } from "@/app/lib/helpers";
import FileUploadField from "./FileUploadField";
import Spinner from "@/components/Spinner";
import { CategoryField, LevelField, LocationFields } from "./StudentFields";

type OptionType = { value: string; label: string };

const inputClass =
  "border border-[#3a4480] p-2 rounded bg-white focus:outline-none focus:ring-2 focus:ring-[#3a4480] disabled:bg-gray-100 disabled:text-gray-500";

const labelClass = "text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1";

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

const genderOptions: OptionType[] = [
  { value: "", label: "Not set" },
  { value: "Male", label: "Male" },
  { value: "Female", label: "Female" },
];

/** Year of study: stored as "1", "2" ... shown as "1st Year" ... */
const yearOfStudyOptions: OptionType[] = [
  { value: "1", label: "1st Year" },
  { value: "2", label: "2nd Year" },
  { value: "3", label: "3rd Year" },
  { value: "4", label: "4th Year" },
  { value: "5", label: "5th Year" },
];

/** Academic years: last 6 years up to LAST_ACADEMIC_START (e.g. "2020-21" ... "2030-31"). */
const LAST_ACADEMIC_START = 2030;
const academicYearOptions: OptionType[] = (() => {
  const out: OptionType[] = [];
  for (let y = new Date().getFullYear() - 6; y <= LAST_ACADEMIC_START; y++) {
    const label = `${y}-${String(y + 1).slice(2)}`;
    out.push({ value: label, label });
  }
  return out;
})();

/** If a saved value is not in the list, keep it selectable. */
const withCurrent = (opts: OptionType[], val: string): OptionType[] =>
  val && !opts.some((o) => o.value === val) ? [...opts, { value: val, label: val }] : opts;

/** Year options up to the program's length. A value written another way ("II") that fits is kept so it still shows. */
const withYearLimit = (opts: OptionType[], val: string, maxYear: number): OptionType[] => {
  const base = opts.filter((o) => Number(o.value) <= maxYear);
  const n = Number(normStudyYear(val));
  return val && !base.some((o) => o.value === val) && (!n || n <= maxYear) ? [...base, { value: val, label: val }] : base;
};

const guardianRelationOptions: OptionType[] = ["Father", "Mother", "Brother", "Sister"].map((v) => ({ value: v, label: v }));

const phoneRegex = /^[0-9+\-\s()]{7,20}$/;

/** A titled block of the form. Children go into a 3-column grid. */
function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="md:col-span-3 border border-gray-200 dark:border-neutral-700 rounded-lg p-4">
      <div className="mb-4 pb-2 border-b border-gray-200 dark:border-neutral-700">
        <h2 className="text-base font-semibold text-[#3a4480] dark:text-blue-300">{title}</h2>
        {description && <p className="text-xs text-gray-500 mt-0.5">{description}</p>}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">{children}</div>
    </section>
  );
}

/** The body the backend wants (college / program ids are named instituteId / programId there). */
const toBody = (f: Record<string, any>) => ({
  name: f.name.trim(),
  dob: f.dob,
  gender: f.gender,
  phone: f.phone.trim(),
  email: f.email.trim(),
  regNo: f.regNo.trim(),
  instituteId: f.collegeId,
  college: f.college,
  programId: f.programId,
  program: f.program.trim(),
  year: f.year.trim(),
  academicYear: f.academicYear.trim(),
  guardianName: f.guardianName.trim(),
  guardianPhone: f.guardianPhone.trim(),
  guardianEmail: f.guardianEmail.trim(),
  guardianRelation: f.guardianRelation,
  address: f.address.trim(),
  hostelReason: f.hostelReason.trim(),
  level: f.level,
  category: f.category.trim(),
  country: f.country,
  state: f.state,
  city: f.city,
  aadhaarNumber: f.aadhaarNumber,
});

export default function EditStudentForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [form, setForm] = useState<Record<string, any>>({
    name: "",
    dob: "",
    gender: "",
    phone: "",
    email: "",
    regNo: "",
    collegeId: "",
    college: "",
    programId: "",
    program: "",
    year: "",
    academicYear: "",
    guardianName: "",
    guardianPhone: "",
    guardianEmail: "",
    guardianRelation: "",
    address: "",
    hostelReason: "",
    level: "",
    category: "",
    country: "",
    state: "",
    city: "",
    aadhaarNumber: "",
  });
  // Files: a newly chosen file replaces the saved one
  const [aadhaarProof, setAadhaarProof] = useState<File | null>(null);
  const [studentPhoto, setStudentPhoto] = useState<File | null>(null);
  const [saved, setSaved] = useState({ aadhaarProof: "", studentPhoto: "" });
  const [removePhoto, setRemovePhoto] = useState(false);
  const [colleges, setColleges] = useState<College[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [programsLoading, setProgramsLoading] = useState(false);
  const [source, setSource] = useState<string>("");
  // Every student can be edited (records copied over from the old CRM are no longer locked).
  const lock = false;
  const collegeOptions: OptionType[] = colleges.map((c) => ({ value: c.instituteId, label: c.name }));
  const programOptions: OptionType[] = programs.map((p) => ({ value: p.programId, label: p.name }));
  // Years of study offered = years of the chosen program (medical 4, MBA 2 ...); 5 when the program is not in the list.
  const programDuration = programs.find((p) => p.programId === form.programId)?.durationYears ?? null;
  const maxYear = programYears(programDuration).length;
  const yearOptions = withYearLimit(yearOfStudyOptions, form.year, maxYear);
  const academicOptions = withCurrent(academicYearOptions, form.academicYear);
  // This college has no programs yet, so the program is typed by hand.
  const typedProgram = !!form.collegeId && !programsLoading && programs.length === 0;

  // Switching to a shorter program (e.g. MBA, 2 years) clears a year it does not have.
  useEffect(() => {
    const n = Number(normStudyYear(form.year));
    if (n > maxYear) {
      setForm((prev) => ({ ...prev, year: "" }));
      toast.info(`${form.program || "This program"} is a ${maxYear}-year program. Choose the year of study again.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxYear, form.year]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name: string, selected: SingleValue<OptionType>) => {
    setForm((prev) => ({ ...prev, [name]: selected?.value ?? "" }));
  };

  useEffect(() => {
    if (!id) {
      toast.error("Student id is missing.");
      router.push("/students");
      return;
    }
    (async () => {
      try {
        const s = await getStudentById(id);
        setSource(s.source ?? "manual");
        setForm({
          name: s.name ?? "",
          dob: s.dob ?? "",
          gender: s.gender,
          phone: s.phone,
          email: s.email,
          regNo: s.regNo,
          collegeId: s.collegeId,
          college: s.college,
          programId: s.programId,
          program: s.course,
          year: s.year,
          academicYear: s.academicYear,
          guardianName: s.guardianName,
          guardianPhone: s.guardianPhone,
          guardianEmail: s.guardianEmail ?? "",
          guardianRelation: s.guardianRelation ?? "",
          address: s.address,
          hostelReason: s.hostelReason,
          level: s.level ?? "",
          category: s.category ?? "",
          country: s.country ?? "",
          state: s.state ?? "",
          city: s.city ?? "",
          aadhaarNumber: s.aadhaarNumber ?? "",
        });
        setSaved({ aadhaarProof: s.aadhaarProof ?? "", studentPhoto: s.studentPhoto ?? "" });
      } catch (error: any) {
        toast.error(error.message || "Failed to load student.");
        router.push("/students");
      } finally {
        setLoadingData(false);
      }
    })();
  }, [id, router]);

  // Colleges
  useEffect(() => {
    listColleges()
      .then(setColleges)
      .catch((e) => toast.error(e.message));
  }, []);

  // Programs of the chosen college
  useEffect(() => {
    if (!form.collegeId) {
      setPrograms([]);
      return;
    }
    setProgramsLoading(true);
    listPrograms(form.collegeId)
      .then(setPrograms)
      .catch(() => setPrograms([]))
      .finally(() => setProgramsLoading(false));
  }, [form.collegeId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const manual = !lock;
    if (manual) {
      if (!form.name.trim()) return toast.error("Enter the student's full name.");
      if (form.dob && form.dob > new Date().toISOString().slice(0, 10)) return toast.error("Date of birth cannot be in the future.");
      if (!form.gender) return toast.error("Choose the gender. It decides which blocks the student can live in.");
      if (!phoneRegex.test(form.phone)) return toast.error("Enter a valid phone number.");
      if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) return toast.error("Enter a valid email address.");
    }
    if (form.aadhaarNumber && !/^\d{12}$/.test(form.aadhaarNumber)) {
      return toast.error("Aadhaar number must be exactly 12 digits.");
    }
    if (form.guardianPhone && !phoneRegex.test(form.guardianPhone)) {
      return toast.error("Enter a valid guardian phone number.");
    }
    if (!form.guardianEmail.trim()) return toast.error("Enter the guardian email.");
    if (!/^\S+@\S+\.\S+$/.test(form.guardianEmail.trim())) return toast.error("Enter a valid guardian email address.");
    if (!form.guardianRelation) return toast.error("Choose the guardian relationship.");

    setLoading(true);
    try {
      if (!id) return;
      await updateStudent(id, toBody(form), { aadhaarProof, studentPhoto }, { removePhoto });
      toast.success("Student updated successfully!");
      router.push("/students");
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to save student.");
    } finally {
      setLoading(false);
    }
  };

  if (loadingData) return <Spinner />;

  return (
    <div className="p-6">
      <div className="flex items-center gap-2 mb-6">
        <GraduationCap className="w-6 h-6 text-blue-600" />
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Edit Student</h1>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-white dark:bg-neutral-900 p-6 rounded-lg shadow"
      >

        {/* ============ 1. COLLEGE & PROGRAM ============ */}
        <Section title="College & Program">
          <div className="flex flex-col">
            <label className={labelClass}>College</label>
            {lock ? (
              <input type="text" value={form.college} disabled className={inputClass} />
            ) : (
              <Select
                options={collegeOptions}
                value={collegeOptions.find((o) => o.value === form.collegeId) ?? null}
                onChange={(selected) =>
                  setForm((prev) => ({
                    ...prev,
                    collegeId: selected?.value ?? "",
                    college: selected?.label ?? "",
                    programId: "",
                    program: "",
                  }))
                }
                placeholder={form.college && !form.collegeId ? form.college : "Select college"}
                isClearable
                isSearchable
                styles={customSelectStyles}
              />
            )}
          </div>

          <div className="flex flex-col">
            <label className={labelClass}>Program</label>
            {lock ? (
              <input type="text" value={form.program} disabled className={inputClass} />
            ) : typedProgram ? (
              <>
                <input
                  type="text"
                  name="program"
                  placeholder="e.g. B.E. Computer Science"
                  value={form.program}
                  onChange={(e) => setForm((prev) => ({ ...prev, programId: "", program: e.target.value }))}
                  className={inputClass}
                />
                <p className="mt-1 text-xs text-gray-500">This college has no programs yet. Type it (a super admin can add programs under Colleges).</p>
              </>
            ) : (
              <Select
                options={programOptions}
                value={programOptions.find((o) => o.value === form.programId) ?? null}
                onChange={(selected) =>
                  setForm((prev) => ({ ...prev, programId: selected?.value ?? "", program: selected?.label ?? "" }))
                }
                placeholder={
                  !form.collegeId ? (form.program ? form.program : "Select a college first") : "Select program"
                }
                isDisabled={!form.collegeId}
                isClearable
                isSearchable
                styles={customSelectStyles}
              />
            )}
          </div>
        </Section>

        {/* ============ 2. PERSONAL DETAILS ============ */}
        <Section title="Personal Details">
          <div className="flex flex-col">
            <label className={labelClass}>
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="name"
              placeholder="Full Name"
              value={form.name}
              onChange={handleChange}
              disabled={lock}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col">
            <label className={labelClass}>
              Date of Birth <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              name="dob"
              value={form.dob}
              max={new Date().toISOString().slice(0, 10)}
              onChange={handleChange}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col">
            <label className={labelClass}>
              Gender <span className="text-red-500">*</span>
            </label>
            <Select
              options={genderOptions}
              value={genderOptions.find((o) => o.value === form.gender) ?? null}
              onChange={(selected) => handleSelectChange("gender", selected)}
              styles={customSelectStyles}
            />
            <p className="mt-1 text-xs text-gray-500">Decides which blocks the student can be placed in.</p>
          </div>

          <div className="flex flex-col">
            <label className={labelClass}>
              Phone <span className="text-red-500">*</span>
            </label>
            <input
              type="tel"
              name="phone"
              placeholder="Phone"
              value={form.phone}
              onChange={handleChange}
              disabled={lock}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col">
            <label className={labelClass}>Email</label>
            <input
              type="email"
              name="email"
              placeholder="Email"
              value={form.email}
              onChange={handleChange}
              disabled={lock}
              className={inputClass}
            />
          </div>
        </Section>

        {/* ============ IDENTITY DOCUMENTS ============ */}
        <Section
          title="Identity Documents"
          description="Choose a new file only to replace the saved one. Each file must be 200 KB or smaller."
        >
          <div className="flex flex-col">
            <label className={labelClass}>
              Aadhaar Number
            </label>
            <input
              type="text"
              name="aadhaarNumber"
              inputMode="numeric"
              maxLength={12}
              placeholder="12-digit Aadhaar number"
              value={form.aadhaarNumber}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, aadhaarNumber: e.target.value.replace(/\D/g, "").slice(0, 12) }))
              }
              className={inputClass}
            />
            <p className="mt-1 text-xs text-gray-500">{form.aadhaarNumber.length}/12 digits</p>
          </div>

          <FileUploadField
            label="Aadhaar Proof"
            accept=".jpg,.jpeg,.png,.webp,.pdf"
            hint="JPG, PNG, WEBP or PDF, max 200 KB"
            file={aadhaarProof}
            onChange={setAadhaarProof}
            existing={saved.aadhaarProof}
            onError={(m) => toast.error(m)}
            inputClass={inputClass}
            labelClass={labelClass}
          />

          <FileUploadField
            label="Student Photo"
            accept=".jpg,.jpeg,.png,.webp"
            hint="JPG, PNG or WEBP, max 200 KB"
            file={studentPhoto}
            onChange={setStudentPhoto}
            existing={saved.studentPhoto}
            removeExisting={removePhoto}
            onRemoveExisting={setRemovePhoto}
            onError={(m) => toast.error(m)}
            inputClass={inputClass}
            labelClass={labelClass}
          />
        </Section>

        {/* ============ 3. ACADEMIC DETAILS ============ */}
        <Section title="Academic Details">
          <div className="flex flex-col">
            <label className={labelClass}>Register / Admission No</label>
            <input
              type="text"
              name="regNo"
              placeholder="Register / Admission No"
              value={form.regNo}
              onChange={handleChange}
              disabled={lock}
              className={inputClass}
            />
          </div>

          {/* UG / PG and category (editable for every student) */}
          <LevelField value={form.level} onChange={(v) => setForm((p) => ({ ...p, level: v }))} required={false} />
          <CategoryField value={form.category} onChange={(v) => setForm((p) => ({ ...p, category: v }))} />

          <div className="flex flex-col">
            <label className={labelClass}>Year of Study</label>
            <Select
              options={yearOptions}
              value={yearOptions.find((o) => o.value === form.year) ?? null}
              onChange={(selected) => handleSelectChange("year", selected)}
              placeholder="Select year of study"
              isDisabled={lock}
              isClearable
              styles={customSelectStyles}
            />
            {programDuration ? (
              <p className="mt-1 text-xs text-gray-500">{form.program} is a {programDuration}-year program.</p>
            ) : null}
          </div>

          <div className="flex flex-col">
            <label className={labelClass}>Academic Year</label>
            <Select
              options={academicOptions}
              value={academicOptions.find((o) => o.value === form.academicYear) ?? null}
              onChange={(selected) => handleSelectChange("academicYear", selected)}
              placeholder="Select academic year"
              isDisabled={lock}
              isClearable
              styles={customSelectStyles}
            />
          </div>
        </Section>

        {/* ============ 4. HOSTEL DETAILS ============ */}
        <Section title="Hostel Details">
          <div className="flex flex-col md:col-span-3">
            <label className={labelClass}>
              Reason for Hostel <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              name="hostelReason"
              placeholder="Reason for Hostel"
              value={form.hostelReason}
              onChange={handleChange}
              className={inputClass}
            />
          </div>
        </Section>

        {/* ============ 5. PARENT / GUARDIAN DETAILS ============ */}
        <Section title="Parent / Guardian Details">
          <div className="flex flex-col">
            <label className={labelClass}>Guardian Name</label>
            <input
              type="text"
              name="guardianName"
              placeholder="Guardian Name"
              value={form.guardianName}
              onChange={handleChange}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col">
            <label className={labelClass}>Guardian Phone</label>
            <input
              type="tel"
              name="guardianPhone"
              placeholder="Guardian Phone"
              value={form.guardianPhone}
              onChange={handleChange}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col">
            <label className={labelClass}>
              Guardian Email <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              name="guardianEmail"
              placeholder="Guardian Email"
              value={form.guardianEmail}
              onChange={handleChange}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col">
            <label className={labelClass}>
              Guardian Relationship <span className="text-red-500">*</span>
            </label>
            <Select
              options={guardianRelationOptions}
              value={guardianRelationOptions.find((o) => o.value === form.guardianRelation) ?? null}
              onChange={(selected) => handleSelectChange("guardianRelation", selected)}
              placeholder="Select relationship"
              isClearable
              styles={customSelectStyles}
            />
          </div>
        </Section>

        {/* ============ 6. ADDRESS DETAILS ============ */}
        <Section title="Address Details">
          <LocationFields
            country={form.country}
            state={form.state}
            city={form.city}
            required={false}
            onChange={(patch) => setForm((p) => ({ ...p, ...patch }))}
          />

          <div className="flex flex-col md:col-span-3">
            <label className={labelClass}>Address</label>
            <textarea
              name="address"
              rows={2}
              placeholder="Address"
              value={form.address}
              onChange={handleChange}
              className={inputClass}
            />
          </div>
        </Section>

        {/* Buttons */}
        <div className="md:col-span-3 flex flex-col sm:flex-row justify-end gap-2">
          <button
            type="button"
            onClick={() => router.push("/students")}
            className="w-full sm:w-auto px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition disabled:opacity-60"
          >
            {loading ? "Saving..." : "Update"}
          </button>
        </div>
      </form>
    </div>
  );
}
