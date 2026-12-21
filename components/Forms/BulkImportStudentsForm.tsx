"use client";

import CredentialsDialog from "@/components/CredentialsDialog";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Select, { SingleValue } from "react-select";
import { toast } from "react-toastify";
import { Upload, Download, FileSpreadsheet, CheckCircle2, XCircle } from "lucide-react";
import {
  listActiveHostels,
  type HostelOption,
} from "@/app/lib/request/hostelRequest";
import {
  bulkImportStudents,
  type IssuedLogin,
  type BulkRowError,
} from "@/app/lib/request/studentRequest";

type OptionType = { value: string; label: string };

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

/** Sheet columns. College / program are given by ID; the hostel is chosen below. */
const COLUMNS = [
  "name",
  "dob",
  "gender",
  "phone",
  "email",
  "regNo",
  "collegeId",
  "programId",
  "year",
  "academicYear",
  "guardianName",
  "guardianPhone",
  "guardianEmail",
  "guardianRelation",
  "address",
  "hostelReason",
  "level",
  "category",
  "country",
  "state",
  "city",
];

const SAMPLE_ROW = [
  "Arun Kumar",
  "15-08-2005",
  "Male",
  "9876543210",
  "arun@example.com",
  "REG2026001",
  "COLLEGE_ID",
  "PROGRAM_ID",
  "2",
  "2026-27",
  "Kumar S",
  "9876500000",
  "kumar@example.com",
  "Father",
  "12 Main Street Chennai",
  "Home is far from college",
  "UG",
  "BC",
  "India",
  "Tamil Nadu",
  "Chennai",
];

export default function BulkImportStudentsForm() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [hostels, setHostels] = useState<HostelOption[]>([]);
  const [hostelId, setHostelId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // result of the last upload
  const [errors, setErrors] = useState<BulkRowError[]>([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [imported, setImported] = useState<number | null>(null);
  const [logins, setLogins] = useState<IssuedLogin[]>([]);

  const hostelOptions: OptionType[] = useMemo(
    () => hostels.map((h) => ({ value: h.hostelId, label: h.name })),
    [hostels]
  );

  useEffect(() => {
    listActiveHostels()
      .then((h) => {
        setHostels(h);
        if (h.length === 1) setHostelId(h[0].hostelId);
      })
      .catch((e) => toast.error(e.message));
  }, []);

  const clearResult = () => {
    setErrors([]);
    setErrorMessage("");
    setImported(null);
  };

  const downloadTemplate = () => {
    const csv = COLUMNS.join(",") + "\n" + SAMPLE_ROW.join(",") + "\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "students-import-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    clearResult();
    if (f && !/\.(csv|xlsx|xls)$/i.test(f.name)) {
      toast.error("Upload a .csv, .xlsx or .xls file.");
      e.target.value = "";
      setFile(null);
      return;
    }
    setFile(f);
  };

  const reset = () => {
    setFile(null);
    clearResult();
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleUpload = async () => {
    if (!hostelId) return toast.error("Choose the hostel.");
    if (!file) return toast.error("Choose the file to upload.");

    setUploading(true);
    clearResult();
    try {
      const result = await bulkImportStudents(file, hostelId);
      if (result.ok) {
        setImported(result.imported);
        setLogins(result.credentials);
        toast.success(result.message);
        setFile(null);
        if (fileRef.current) fileRef.current.value = "";
      } else {
        setErrorMessage(result.message);
        setErrors(result.errors);
        toast.error(
          result.errors.length
            ? "Fix the errors and upload again."
            : result.message
        );
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Could not upload the sheet.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-6">
      <CredentialsDialog logins={logins} onClose={() => setLogins([])} />
      <div className="flex items-center gap-2 mb-6">
        <FileSpreadsheet className="w-6 h-6 text-blue-600" />
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">
          Bulk Import Students
        </h1>
      </div>

      <div className="bg-white dark:bg-neutral-900 p-6 rounded-lg shadow space-y-6">
        {/* Step 1: template */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
              1. Get the template
            </p>
            <p className="text-xs text-gray-500">
              Columns: {COLUMNS.join(", ")}. Use the <b>collegeId</b> and{" "}
              <b>programId</b> shown on the Colleges page. Gender must be Male or Female. <b>level</b> must be School, Diploma, UG, PG or PG Diploma.{" "}
              <b>category</b> is free text and may be left blank; <b>country</b>, <b>state</b> and{" "}
              <b>city</b> are required (write the names, e.g. India, Tamil Nadu, Chennai). Phone and
              email must be unique.
            </p>
          </div>
          <button
            type="button"
            onClick={downloadTemplate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 border border-[#3a4480] text-[#3a4480] rounded hover:bg-gray-50 transition"
          >
            <Download className="w-4 h-4" />
            Template
          </button>
        </div>

        {/* Step 2: hostel */}
        <div className="flex flex-col max-w-sm">
          <label className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">
            2. Hostel <span className="text-red-500">*</span>
          </label>
          <Select
            options={hostelOptions}
            value={hostelOptions.find((o) => o.value === hostelId) ?? null}
            onChange={(s: SingleValue<OptionType>) => setHostelId(s?.value ?? "")}
            placeholder={hostelOptions.length === 0 ? "No active hostels" : "Select hostel"}
            isDisabled={hostelOptions.length === 0 || uploading}
            isClearable
            isSearchable
            styles={customSelectStyles}
          />
          <p className="mt-1 text-xs text-gray-500">
            All students in the file are placed in this hostel.
          </p>
        </div>

        {/* Step 3: file */}
        <div className="flex flex-col">
          <p className="text-sm font-semibold text-gray-700 dark:text-gray-200 mb-1">
            3. Choose the file
          </p>
          <label
            className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed border-[#3a4480] rounded-lg p-6 cursor-pointer hover:bg-gray-50 dark:hover:bg-neutral-800 transition ${
              uploading ? "opacity-60 pointer-events-none" : ""
            }`}
          >
            <Upload className="w-6 h-6 text-[#3a4480]" />
            <span className="text-sm text-gray-600 dark:text-gray-300">
              {file ? `${file.name} (click to replace)` : "Click to choose a .csv or .xlsx file"}
            </span>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFile}
              className="hidden"
              disabled={uploading}
            />
          </label>
          <p className="mt-1 text-xs text-gray-500">
            The whole file is checked on the server. If any row has an error, nothing is
            uploaded.
          </p>
        </div>

        {/* Success */}
        {imported !== null && (
          <div className="flex items-center gap-2 p-4 rounded border border-green-300 bg-green-50 text-green-700">
            <CheckCircle2 className="w-5 h-5" />
            <span className="text-sm font-medium">
              {imported} student{imported === 1 ? "" : "s"} added to the hostel.
            </span>
          </div>
        )}

        {/* Errors */}
        {errorMessage && (
          <div>
            <div className="flex items-start gap-2 p-4 rounded border border-red-300 bg-red-50 text-red-700 mb-3">
              <XCircle className="w-5 h-5 mt-0.5 shrink-0" />
              <span className="text-sm font-medium">{errorMessage}</span>
            </div>

            {errors.length > 0 && (
              <div className="overflow-auto max-h-[420px] border border-gray-200 dark:border-neutral-700 rounded">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-100 dark:bg-neutral-800 sticky top-0">
                    <tr className="text-left text-gray-600 dark:text-gray-300">
                      <th className="px-3 py-2 w-16">Row</th>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Problems</th>
                    </tr>
                  </thead>
                  <tbody>
                    {errors.map((e) => (
                      <tr
                        key={e.row}
                        className="border-t border-gray-100 dark:border-neutral-800 bg-red-50/50 dark:bg-red-950/20 align-top"
                      >
                        <td className="px-3 py-2 text-gray-500">{e.row}</td>
                        <td className="px-3 py-2">{e.name || "-"}</td>
                        <td className="px-3 py-2 text-red-600">
                          <ul className="list-disc pl-4 space-y-0.5">
                            {e.messages.map((m, i) => (
                              <li key={i}>{m}</li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Buttons */}
        <div className="flex flex-col sm:flex-row justify-end gap-2">
          {(file || errorMessage) && !uploading && (
            <button
              type="button"
              onClick={reset}
              className="w-full sm:w-auto px-4 py-2 border border-gray-300 text-gray-700 dark:text-gray-200 rounded hover:bg-gray-50 dark:hover:bg-neutral-800 transition"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => router.push("/students")}
            className="w-full sm:w-auto px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 transition"
          >
            {imported !== null ? "Done" : "Cancel"}
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={uploading || !file || !hostelId}
            className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition disabled:opacity-60"
          >
            {uploading ? "Checking & uploading..." : "Upload"}
          </button>
        </div>
      </div>
    </div>
  );
}