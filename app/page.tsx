"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Mail, Lock, ShieldCheck, KeyRound } from "lucide-react";
import clsx from "clsx";
import { toast } from "react-toastify";
import { loginRequest } from "./lib/request/authRequest";
import { hasValidToken, saveSession } from "./lib/auth";

import Image from "next/image";
/** Two hostel blocks seen from the front. A lit window is an occupied room. */
const BLOCKS = [
  { name: "Block A", floors: [[1, 1, 0, 1, 1], [1, 1, 1, 0, 1], [1, 0, 1, 1, 0]] },
  { name: "Block B", floors: [[1, 0, 1, 1, 1], [0, 1, 1, 1, 0], [1, 1, 0, 1, 1]] },
];

function Facade() {
  return (
    <div className="flex items-end gap-5" aria-hidden="true">
      {BLOCKS.map((b) => (
        <div key={b.name} className="flex-1">
          <div className="rounded-t-2xl border border-white/20 bg-white/5 px-4 pb-0 pt-5 backdrop-blur-sm">
            <div className="space-y-2.5">
              {b.floors.map((row, f) => (
                <div key={f} className="grid grid-cols-5 gap-2.5">
                  {row.map((lit, i) => (
                    <span
                      key={i}
                      className={clsx(
                        "aspect-[4/5] rounded-t-lg border",
                        lit
                          ? "border-amber-100 bg-amber-100 shadow-[0_0_16px_rgba(253,230,138,0.35)]"
                          : "border-white/10 bg-gray-900/60"
                      )}
                    />
                  ))}
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-center">
              <span className="h-9 w-12 rounded-t-lg border border-b-0 border-white/20 bg-gray-900/70" />
            </div>
          </div>
          <p className="mt-2 text-sm font-medium text-gray-200">{b.name}</p>
        </div>
      ))}
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    if (hasValidToken()) {
      router.replace("/dashboard");
    } else {
      setCheckingAuth(false);
    }
  }, [router]);

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-indigo-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!email || !password) {
      toast.error("Please enter your email and password.");
      return;
    }

    if (loading) return;
    setLoading(true);

    try {
      const { token, user } = await loginRequest(email, password);
      if (token) {
        saveSession(token); // only the token is stored
        toast.success(`Welcome, ${user.name}`);
        router.replace("/dashboard");
      } else {
        toast.error("Invalid response from server.");
      }
    } catch (error: any) {
      console.error("Login failed:", error);
      toast.error(error.message || "Login failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-row-reverse bg-slate-50 dark:bg-slate-950">
      {/* RIGHT: sign-in form */}
      <main className="relative overflow-hidden flex w-full lg:w-[44%] flex-col justify-between px-6 sm:px-12 py-8">
        {/* Tech dot-grid background */}
        <div className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-15 [background-image:radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl" />
        <header className="relative flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
            <KeyRound className="h-5 w-5" strokeWidth={2.25} />
          </span>
          <span className="h-6 w-px bg-slate-300 dark:bg-slate-700" />
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            HOSTEL MANAGEMENT SYSTEM
          </span>
          <span className="ml-auto hidden sm:flex items-center gap-1.5 rounded-full border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            Secure sign-in
          </span>
        </header>

        <div className="relative w-full max-w-md mx-auto my-10 rounded-3xl border border-slate-200/70 bg-white/90 p-7 sm:p-9 shadow-xl shadow-slate-900/5 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Sign in to your workspace
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Manage students, rooms, fees and daily hostel operations in one place.
          </p>

          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-3 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/15"
                  placeholder="you@college.edu"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Password
                </label>
                <a
                  href="/forgot-password"
                  className="text-sm font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                >
                  Forgot password?
                </a>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-11 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/15"
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-600/25 disabled:opacity-60 text-white text-sm font-semibold py-3 flex items-center justify-center gap-2 transition focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-600/30"
            >
              {loading && (
                <svg
                  className="animate-spin h-4 w-4 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z"
                  />
                </svg>
              )}
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>

        <footer className="relative space-y-4">
          <p className="text-xs text-slate-400 text-center lg:text-left">
            © {new Date().getFullYear()} Hostel Management. All rights reserved.
          </p>
        </footer>
      </main>

      {/* LEFT: promo panel */}
      {/* LEFT: promo panel */}
    <aside className="hidden lg:flex flex-1 items-center justify-center relative overflow-hidden p-12 bg-black">
  {/* Background photo */}
  <Image
    src="/bg.webp"
    alt=""
    fill
    priority
    sizes="(min-width: 1024px) 56vw, 100vw"
    className="object-cover object-center"
  />

{/* Navy Blue overlay — image visible underneath */}
<div className="absolute inset-0 bg-gradient-to-br from-[#001B3A]/80 via-[#003366]/65 to-[#000B1A]/85" />

  <div className="relative max-w-md w-full space-y-6 text-white">
    <div className="text-center space-y-4">
      <h2 className="text-3xl font-bold drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
        Know who is in which room tonight.
      </h2>
      <p className="text-gray-100 text-base drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)]">
        Beds, fees, attendance, mess and guests, kept in one register your whole team can trust.
      </p>
    </div>
    <div className="pt-6">
      <Facade />
    </div>
  </div>
</aside>
    </div>
  );
}
