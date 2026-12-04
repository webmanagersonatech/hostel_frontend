"use client";

import { Copy, Download, KeyRound } from "lucide-react";
import { toast } from "react-toastify";
import Modal from "@/components/Modal";
import type { IssuedLogin } from "@/app/lib/request/studentRequest";

/** Where students sign in (the hostel student portal). Set NEXT_PUBLIC_STUDENT_PORTAL_URL in .env. */
const PORTAL_URL = (process.env.NEXT_PUBLIC_STUDENT_PORTAL_URL || "").trim();

/**
 * Shows the username + password created for newly added students.
 * The password is only known right now (the server keeps just a hash), so staff
 * copy / download it here and hand it to the student.
 */
export default function CredentialsDialog({
  logins,
  onClose,
}: {
  logins: IssuedLogin[];
  onClose: () => void;
}) {
  const open = logins.length > 0;

  const copy = async (text: string, msg = "Copied") => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(msg);
    } catch {
      toast.error("Could not copy. Select the text and copy it by hand.");
    }
  };

  const downloadCsv = () => {
    const esc = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Name", "Phone", "Username", "Password", ...(PORTAL_URL ? ["Portal"] : [])],
      ...logins.map((l) => [l.name, l.phone ?? "", l.username, l.password, ...(PORTAL_URL ? [PORTAL_URL] : [])]),
    ];
    const blob = new Blob([rows.map((r) => r.map(esc).join(",")).join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "student-logins.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Student login created"
      maxWidth="xl"
      closeOnBackdropClick={false}
    >
      <div className="flex items-start gap-2 mb-4 p-3 rounded border border-amber-300 bg-amber-50 text-amber-800 text-sm">
        <KeyRound className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          Give these to the student now. The password is shown only once. If it is lost, use
          “Reset login” on the student to make a new one.
        </span>
      </div>

      {PORTAL_URL && (
        <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">
          Student portal: <span className="font-mono break-all">{PORTAL_URL}</span>
        </p>
      )}

      <div className="space-y-3 max-h-[50vh] overflow-y-auto">
        {logins.map((l) => (
          <div key={l.username} className="border border-gray-200 dark:border-gray-700 rounded p-3">
            <p className="font-semibold text-gray-800 dark:text-gray-100">{l.name}</p>
            <div className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <span className="text-gray-500">Username</span>
              <span className="font-mono">{l.username}</span>
              <span className="text-gray-500">Password</span>
              <span className="font-mono">{l.password}</span>
            </div>
            <button
              type="button"
              onClick={() =>
                copy(`${PORTAL_URL ? `Portal: ${PORTAL_URL}\n` : ""}Username: ${l.username}\nPassword: ${l.password}`, "Login copied")
              }
              className="mt-2 inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
            >
              <Copy className="w-3.5 h-3.5" /> Copy login
            </button>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-col sm:flex-row justify-end gap-2">
        {logins.length > 1 && (
          <button
            type="button"
            onClick={downloadCsv}
            className="inline-flex items-center justify-center gap-1 px-4 py-2 border border-[#3a4480] text-[#3a4480] rounded hover:bg-gray-50"
          >
            <Download className="w-4 h-4" /> Download all (CSV)
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Done
        </button>
      </div>
    </Modal>
  );
}
