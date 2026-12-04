"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Select, { SingleValue } from "react-select";
import { toast } from "react-toastify";
import { GraduationCap, Loader2, Search } from "lucide-react";
import {
  listColleges,
  listPrograms,
  type College,
  type Program,
} from "@/app/lib/request/collegeRequest";
import {
  listActiveHostels,
  type HostelOption,
} from "@/app/lib/request/hostelRequest";
import {
  addStudentManually,
  lookupApplications,
  type ApplicationMatch,
  type IssuedLogin,
} from "@/app/lib/request/studentRequest";
import { useDebounce } from "@/app/lib/useDebounce";
import CredentialsDialog from "@/components/CredentialsDialog";
import { CategoryField, LevelField, LocationFields } from "./StudentFields";
import FileUploadField from "./FileUploadField";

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

/** If a value (e.g. filled from an application) is not in the list, keep it selectable. */
const withCurrent = (opts: OptionType[], val: string): OptionType[] =>
  val && !opts.some((o) => o.value === val) ? [...opts, { value: val, label: val }] : opts;

const phoneRegex = /^[0-9+\-\s()]{7,20}$/;
const emailRegex = /^\S+@\S+\.\S+$/;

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
  address: f.address.trim(),
  hostelReason: f.hostelReason.trim(),
  level: f.level,
  category: f.category.trim(),
  country: f.country,
  state: f.state,
  city: f.city,
  hostelId: f.hostelId,
  applicationId: f.applicationId || "",
  aadhaarNumber: f.aadhaarNumber,
});

export default function CreateStudentForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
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
    address: "",
    hostelReason: "",
    level: "",
    category: "",
    country: "",
    state: "",
    city: "",
    hostelId: "",
    applicationId: "",
    aadhaarNumber: "",
  });
  // Aadhaar proof (required) and student photo (optional) are sent as files
  const [aadhaarProof, setAadhaarProof] = useState<File | null>(null);
  const [studentPhoto, setStudentPhoto] = useState<File | null>(null);
  const [colleges, setColleges] = useState<College[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [programsLoading, setProgramsLoading] = useState(false);
  const [hostels, setHostels] = useState<HostelOption[]>([]);

  // Mobile-number suggestions taken from the student applications of the chosen college/program
  const [matches, setMatches] = useState<ApplicationMatch[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [showMatches, setShowMatches] = useState(false);
  const [lookedUp, setLookedUp] = useState(false);
  const [logins, setLogins] = useState<IssuedLogin[]>([]);
  const debouncedPhone = useDebounce(form.phone, 400);
  const phoneDigits = debouncedPhone.replace(/\D/g, "");

  const collegeOptions: OptionType[] = colleges.map((c) => ({
    value: c.instituteId,
    label: c.name,
  }));
  const programOptions: OptionType[] = programs.map((p) => ({
    value: p.programId,
    label: p.name,
  }));
  const hostelOptions: OptionType[] = useMemo(
    () => hostels.map((h) => ({ value: h.hostelId, label: h.name })),
    [hostels]
  );
  // This college has no programs in the CRM, so the program is typed by hand.
  const typedProgram = !!form.collegeId && !programsLoading && programs.length === 0;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name: string, selected: SingleValue<OptionType>) => {
    setForm((prev) => ({ ...prev, [name]: selected?.value ?? "" }));
  };

  // Colleges (CRM institutions)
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

  // Active hostels — auto-select when there's exactly one
  useEffect(() => {
    listActiveHostels()
      .then((h) => {
        setHostels(h);
        if (h.length === 1) {
          setForm((prev) => ({ ...prev, hostelId: h[0].hostelId }));
        }
      })
      .catch((e) => toast.error(e.message));
  }, []);

  // Type a mobile number -> suggest matching applications of this college / program
  useEffect(() => {
    // A number that was just filled from an application does not need a new search.
    if (form.applicationId) return;
    if (!form.collegeId || phoneDigits.length < 4) {
      setMatches([]);
      setLookedUp(false);
      return;
    }
    let cancelled = false;
    setMatchesLoading(true);
    lookupApplications({
      instituteId: form.collegeId,
      programId: form.programId || undefined,
      phone: phoneDigits,
      hostelId: form.hostelId || undefined,
    })
      .then((m) => {
        if (cancelled) return;
        setMatches(m);
        setLookedUp(true);
        setShowMatches(true);
      })
      .catch(() => {
        if (!cancelled) setMatches([]);
      })
      .finally(() => {
        if (!cancelled) setMatchesLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phoneDigits, form.collegeId, form.programId, form.applicationId]);

  /** The user chose a suggestion: fill the form from that application. */
  const applyMatch = (m: ApplicationMatch) => {
    if (m.alreadyAdded) return;
    setForm((prev) => {
      const keep = (cur: string, next: string) => (next && next.trim() ? next : cur);
      return {
        ...prev,
        applicationId: m.applicationId,
        name: keep(prev.name, m.name),
        phone: keep(prev.phone, m.phone),
        email: keep(prev.email, m.email),
        dob: keep(prev.dob, m.dob),
        gender: keep(prev.gender, m.gender),
        regNo: keep(prev.regNo, m.regNo),
        programId: keep(prev.programId, m.programId),
        program: keep(prev.program, m.program),
        year: keep(prev.year, m.year),
        academicYear: keep(prev.academicYear, m.academicYear),
        guardianName: keep(prev.guardianName, m.guardianName),
        guardianPhone: keep(prev.guardianPhone, m.guardianPhone),
        address: keep(prev.address, m.address),
        hostelReason: keep(prev.hostelReason, m.hostelReason),
        level: keep(prev.level, m.level),
        category: keep(prev.category, m.category),
        country: keep(prev.country, m.country),
        state: keep(prev.state, m.state),
        city: keep(prev.city, m.city),
      };
    });
    setShowMatches(false);
    toast.success("Details filled from the student application. Check them, then save.");
  };

  /** Forget the chosen application (the user is typing a different number). */
  const clearApplication = () => setForm((prev) => ({ ...prev, applicationId: "" }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // ---- Required + format checks (in the same order as the sections) ----
    // Find application
    if (!form.collegeId) return toast.error("Choose the college.");
    if (!form.program.trim()) return toast.error("Choose or type the program.");
    if (!form.phone.trim()) return toast.error("Enter the phone number.");
    if (!phoneRegex.test(form.phone)) return toast.error("Enter a valid phone number.");
    // Personal
    if (!form.name.trim()) return toast.error("Enter the student's full name.");
    if (!form.dob) return toast.error("Enter the student's date of birth.");
    if (form.dob > new Date().toISOString().slice(0, 10))
      return toast.error("Date of birth cannot be in the future.");
    if (!form.gender)
      return toast.error("Choose the gender. It decides which blocks the student can live in.");
    if (!form.email.trim()) return toast.error("Enter the email address.");
    if (!emailRegex.test(form.email)) return toast.error("Enter a valid email address.");
    // Identity documents
    if (!/^\d{12}$/.test(form.aadhaarNumber)) return toast.error("Aadhaar number must be exactly 12 digits.");
    if (!aadhaarProof) return toast.error("Upload the Aadhaar proof.");
    // Academic
    if (!form.regNo.trim()) return toast.error("Enter the register / admission number.");
    if (!form.level) return toast.error("Choose the level.");
    if (!form.year.trim()) return toast.error("Enter the year of study.");
    if (!form.academicYear.trim()) return toast.error("Enter the academic year.");
    // Hostel
    if (!form.hostelId) return toast.error("Choose the hostel.");
    // Parent / guardian
    if (!form.guardianName.trim()) return toast.error("Enter the guardian name.");
    if (!form.guardianPhone.trim()) return toast.error("Enter the guardian phone.");
    if (!phoneRegex.test(form.guardianPhone))
      return toast.error("Enter a valid guardian phone number.");
    // Address
    if (!form.country) return toast.error("Choose the country.");
    if (!form.state.trim()) return toast.error("Choose the state.");
    if (!form.city.trim()) return toast.error("Choose the city.");
    if (!form.address.trim()) return toast.error("Enter the address.");

    setLoading(true);
    try {
      const { student, credentials } = await addStudentManually(toBody(form), { aadhaarProof, studentPhoto });
      toast.success("Student created successfully!");
      if (credentials) {
        // Username + password were created automatically. Show them once, then go to the list.
        setLogins([
          {
            name: student?.name || form.name.trim(),
            phone: form.phone.trim(),
            username: credentials.username,
            password: credentials.password,
          },
        ]);
      } else {
        router.push("/students");
      }
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to save student.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6">
      <CredentialsDialog
        logins={logins}
        onClose={() => {
          setLogins([]);
          router.push("/students");
        }}
      />
      <div className="flex items-center gap-2 mb-6">
        <GraduationCap className="w-6 h-6 text-blue-600" />
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">
          Add Student by Hand
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-white dark:bg-neutral-900 p-6 rounded-lg shadow"
      >
        {/* ============ 1. COLLEGE & APPLICATION ============ */}
        <Section
          title="Hostel Registration"
          description="Choose the hostel and room, then type the mobile number to fetch the student application."
        >
          {/* College */}
          <div className="flex flex-col">
            <label className={labelClass}>
              College <span className="text-red-500">*</span>
            </label>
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
                  applicationId: "",
                }))
              }
              placeholder={form.college && !form.collegeId ? form.college : "Select college"}
              isClearable
              isSearchable
              styles={customSelectStyles}
            />
          </div>

          {/* Program */}
          <div className="flex flex-col">
            <label className={labelClass}>
              Program <span className="text-red-500">*</span>
            </label>
            {typedProgram ? (
              <>
                <input
                  type="text"
                  name="program"
                  placeholder="e.g. B.E. Computer Science"
                  value={form.program}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      programId: "",
                      program: e.target.value,
                      applicationId: "",
                    }))
                  }
                  className={inputClass}
                />
                <p className="mt-1 text-xs text-gray-500">
                  This college has no programs in the CRM. Type it.
                </p>
              </>
            ) : (
              <Select
                options={programOptions}
                value={programOptions.find((o) => o.value === form.programId) ?? null}
                onChange={(selected) =>
                  setForm((prev) => ({
                    ...prev,
                    programId: selected?.value ?? "",
                    program: selected?.label ?? "",
                    applicationId: "",
                  }))
                }
                placeholder={
                  !form.collegeId
                    ? form.program
                      ? form.program
                      : "Select a college first"
                    : "Select program"
                }
                isDisabled={!form.collegeId}
                isClearable
                isSearchable
                styles={customSelectStyles}
              />
            )}
          </div>

          {/* Phone - suggests matching student applications */}
          <div className="flex flex-col relative">
            <label className={labelClass}>
              Phone <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type="tel"
                name="phone"
                autoComplete="off"
                placeholder={form.collegeId ? "Type the mobile number" : "Choose the college first"}
                value={form.phone}
                onChange={(e) => {
                  if (form.applicationId) clearApplication();
                  handleChange(e);
                  setShowMatches(true);
                }}
                onFocus={() => setShowMatches(true)}
                onBlur={() => setTimeout(() => setShowMatches(false), 150)}
                className={`${inputClass} w-full pr-9`}
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
                {matchesLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
              </span>
            </div>

            {form.applicationId ? (
              <p className="mt-1 text-xs text-green-700">
                Filled from application {form.applicationId}. Change the number to pick another.
              </p>
            ) : !form.collegeId ? (
              <p className="mt-1 text-xs text-gray-500">Choose the college first.</p>
            ) : (
              <p className="mt-1 text-xs text-gray-500">
                Type at least 4 digits to see matching applications.
              </p>
            )}

            {showMatches && !form.applicationId && form.collegeId && phoneDigits.length >= 4 && (
              <div className="absolute top-full left-0 right-0 z-30 mt-1 max-h-72 overflow-y-auto rounded border border-[#3a4480] bg-white dark:bg-neutral-900 shadow-lg">
                {matchesLoading && matches.length === 0 ? (
                  <p className="p-3 text-sm text-gray-500">Searching…</p>
                ) : matches.length === 0 && lookedUp ? (
                  <p className="p-3 text-sm text-gray-500">
                    No application found for this number. Fill the details by hand.
                  </p>
                ) : (
                  matches.map((m) => (
                    <button
                      type="button"
                      key={m.applicationId}
                      disabled={m.alreadyAdded}
                      // onMouseDown runs before the input loses focus, so the click is not lost
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applyMatch(m);
                      }}
                      className="block w-full text-left px-3 py-2 border-b last:border-b-0 hover:bg-blue-50 dark:hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span className="block text-sm font-semibold text-gray-800 dark:text-gray-100">
                        {m.name || "(no name)"} · {m.phone || "no phone"}
                      </span>
                      <span className="block text-xs text-gray-500">
                        {[m.program, m.academicYear, m.applicationId].filter(Boolean).join(" · ")}
                      </span>
                      {m.alreadyAdded && (
                        <span className="block text-xs text-red-600">Already on the hostel list</span>
                      )}
                    </button>
                  ))
                )}
              </div>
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
            <p className="mt-1 text-xs text-gray-500">
              Decides which blocks the student can be placed in.
            </p>
          </div>

          <div className="flex flex-col">
            <label className={labelClass}>
              Email <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              name="email"
              placeholder="Email"
              value={form.email}
              onChange={handleChange}
              className={inputClass}
            />
          </div>
        </Section>

        {/* ============ IDENTITY DOCUMENTS ============ */}
        <Section
          title="Identity Documents"
          description="Aadhaar number and proof are required. The student photo is optional. Each file must be 200 KB or smaller."
        >
          <div className="flex flex-col">
            <label className={labelClass}>
              Aadhaar Number <span className="text-red-500">*</span>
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
            required
            accept=".jpg,.jpeg,.png,.webp,.pdf"
            hint="JPG, PNG, WEBP or PDF, max 200 KB"
            file={aadhaarProof}
            onChange={setAadhaarProof}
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
            onError={(m) => toast.error(m)}
            inputClass={inputClass}
            labelClass={labelClass}
          />
        </Section>

        {/* ============ 3. ACADEMIC DETAILS ============ */}
        <Section title="Academic Details">
          <div className="flex flex-col">
            <label className={labelClass}>
              Register / Admission No <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="regNo"
              placeholder="Register / Admission No"
              value={form.regNo}
              onChange={handleChange}
              className={inputClass}
            />
          </div>

          {/* UG / PG */}
          <LevelField value={form.level} onChange={(v) => setForm((p) => ({ ...p, level: v }))} />

          {/* Category (text) */}
          <CategoryField
            value={form.category}
            onChange={(v) => setForm((p) => ({ ...p, category: v }))}
          />

          <div className="flex flex-col">
            <label className={labelClass}>
              Year of Study <span className="text-red-500">*</span>
            </label>
            <Select
              options={withCurrent(yearOfStudyOptions, form.year)}
              value={withCurrent(yearOfStudyOptions, form.year).find((o) => o.value === form.year) ?? null}
              onChange={(selected) => handleSelectChange("year", selected)}
              placeholder="Select year of study"
              isClearable
              styles={customSelectStyles}
            />
          </div>

          <div className="flex flex-col">
            <label className={labelClass}>
              Academic Year <span className="text-red-500">*</span>
            </label>
            <Select
              options={withCurrent(academicYearOptions, form.academicYear)}
              value={
                withCurrent(academicYearOptions, form.academicYear).find(
                  (o) => o.value === form.academicYear
                ) ?? null
              }
              onChange={(selected) => handleSelectChange("academicYear", selected)}
              placeholder="Select academic year"
              isClearable
              styles={customSelectStyles}
            />
          </div>
        </Section>

        {/* ============ 4. HOSTEL DETAILS ============ */}
        <Section title="Hostel Details">
          <div className="flex flex-col">
            <label className={labelClass}>
              Hostel <span className="text-red-500">*</span>
            </label>
            <Select
              options={hostelOptions}
              value={hostelOptions.find((o) => o.value === form.hostelId) ?? null}
              onChange={(selected) => handleSelectChange("hostelId", selected)}
              placeholder={hostelOptions.length === 0 ? "No active hostels" : "Select hostel"}
              isDisabled={hostelOptions.length === 0}
              isClearable
              isSearchable
              styles={customSelectStyles}
            />
            <p className="mt-1 text-xs text-gray-500">
              Student will be placed in this hostel on save.
            </p>
          </div>

          <div className="flex flex-col md:col-span-2">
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
            <label className={labelClass}>
              Guardian Name <span className="text-red-500">*</span>
            </label>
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
            <label className={labelClass}>
              Guardian Phone <span className="text-red-500">*</span>
            </label>
            <input
              type="tel"
              name="guardianPhone"
              placeholder="Guardian Phone"
              value={form.guardianPhone}
              onChange={handleChange}
              className={inputClass}
            />
          </div>
        </Section>

        {/* ============ 6. ADDRESS DETAILS ============ */}
        <Section title="Address Details">
          <LocationFields
            country={form.country}
            state={form.state}
            city={form.city}
            onChange={(patch) => setForm((p) => ({ ...p, ...patch }))}
          />

          <div className="flex flex-col md:col-span-3">
            <label className={labelClass}>
              Address <span className="text-red-500">*</span>
            </label>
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
            {loading ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
