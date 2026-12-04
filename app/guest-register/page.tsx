"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BedDouble, CheckCircle2, Loader2, ShieldCheck, TriangleAlert } from "lucide-react";
import {
  getPublicHostel,
  registerGuestPublic,
  type PublicHostel,
  type PublicGuestReceipt,
} from "@/app/lib/request/publicGuestRequest";
import { fmtDate, fmtTime } from "@/app/lib/helpers";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/15";
const ID_PROOFS = ["Aadhaar", "Driving licence", "Voter ID", "Passport", "Other"];

const blank = {
  name: "",
  phone: "",
  gender: "" as "" | "Male" | "Female",
  email: "",
  idProof: "Aadhaar",
  idNumber: "",
  visiting: "",
  purpose: "",
  address: "",
  website: "", // honeypot - must stay empty
};

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-slate-700">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

/** Public page (no login): a guest opens the link shared by the hostel and registers himself. */
function GuestRegisterForm() {
  const hostelId = useSearchParams().get("h") ?? "";

  const [hostel, setHostel] = useState<PublicHostel | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "invalid">("loading");
  const [invalidMsg, setInvalidMsg] = useState("");
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<PublicGuestReceipt | null>(null);

  useEffect(() => {
    if (!hostelId) {
      setInvalidMsg("This registration link is not valid. Please ask the hostel for the correct QR / link.");
      setState("invalid");
      return;
    }
    getPublicHostel(hostelId)
      .then((h) => {
        setHostel(h);
        setState("ready");
      })
      .catch((e: any) => {
        setInvalidMsg(e.message);
        setState("invalid");
      });
  }, [hostelId]);

  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (f.name.trim().length < 2) return setError("Please enter your name.");
    if (!/^\d{10}$/.test(f.phone)) return setError("Phone number must be 10 digits.");
    if (!f.gender) return setError("Please choose your gender.");
    setBusy(true);
    try {
      setDone(await registerGuestPublic(hostelId, f));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="pointer-events-none fixed inset-0 opacity-60 [background-image:radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:22px_22px]" />
      <main className="relative mx-auto w-full max-w-xl px-4 py-8 sm:py-12">
        <header className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-white">
            <BedDouble className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Guest registration</p>
            <h1 className="text-xl font-semibold text-slate-900">{hostel?.name ?? "Hostel"}</h1>
          </div>
        </header>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          {state === "loading" && (
            <div className="flex items-center justify-center gap-2 py-12 text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading…
            </div>
          )}

          {state === "invalid" && (
            <div className="py-8 text-center">
              <TriangleAlert className="mx-auto h-10 w-10 text-amber-500" />
              <h2 className="mt-3 text-lg font-semibold text-slate-900">Link not valid</h2>
              <p className="mt-1 text-sm text-slate-600">{invalidMsg || "Please ask the hostel for a new registration link."}</p>
            </div>
          )}

          {state === "ready" && done && (
            <div className="py-6 text-center">
              <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
              <h2 className="mt-3 text-xl font-semibold text-slate-900">You are registered</h2>
              <p className="mt-1 text-sm text-slate-600">
                Thank you, {done.name}. The hostel staff will give you a room. If it is late at night, please wait with security or call the warden.
              </p>
              <div className="mx-auto mt-5 max-w-xs rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">Your guest code</p>
                <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-slate-900">{done.guestCode}</p>
                <p className="mt-2 text-xs text-slate-500">
                  {done.hostelName} · {fmtDate(done.inTime)} {fmtTime(done.inTime)}
                </p>
              </div>
              <p className="mt-4 text-xs text-slate-500">Show this code to the staff.</p>
            </div>
          )}

          {state === "ready" && !done && (
            <form onSubmit={submit} className="space-y-4" noValidate>
              <p className="text-sm text-slate-600">Fill in your details. No login is needed. The hostel staff will see them and give you a room.</p>

              <Field label="Full name" required>
                <input className={inputClass} value={f.name} onChange={set("name")} autoComplete="name" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Phone" required>
                  <input
                    className={inputClass}
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={f.phone}
                    onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, "") })}
                    autoComplete="tel"
                  />
                </Field>
                <Field label="Gender" required>
                  <select className={inputClass} value={f.gender} onChange={set("gender")}>
                    <option value="">Choose</option>
                    <option>Male</option>
                    <option>Female</option>
                  </select>
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="ID proof">
                  <select className={inputClass} value={f.idProof} onChange={set("idProof")}>
                    {ID_PROOFS.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </Field>
                <Field label="ID number">
                  <input className={inputClass} value={f.idNumber} onChange={set("idNumber")} />
                </Field>
              </div>
              <Field label="Whom are you visiting? (optional)">
                <input className={inputClass} placeholder="Student name / department" value={f.visiting} onChange={set("visiting")} />
              </Field>
              <Field label="Purpose of visit (optional)">
                <input className={inputClass} value={f.purpose} onChange={set("purpose")} />
              </Field>
              <Field label="Email (optional)">
                <input className={inputClass} type="email" value={f.email} onChange={set("email")} autoComplete="email" />
              </Field>
              <Field label="Address (optional)">
                <textarea className={inputClass} rows={2} value={f.address} onChange={set("address")} />
              </Field>

              {/* honeypot: hidden from people, bots fill it */}
              <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
                <label>
                  Website
                  <input tabIndex={-1} autoComplete="off" value={f.website} onChange={set("website")} />
                </label>
              </div>

              {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                Register
              </button>
              <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5" /> Your details are shared only with this hostel.
              </p>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

export default function GuestRegisterPage() {
  return (
    <Suspense fallback={null}>
      <GuestRegisterForm />
    </Suspense>
  );
}
