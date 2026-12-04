"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { ArrowLeft, Mail, Lock, KeyRound } from "lucide-react";

import {
  sendOtpRequest,
  verifyOtpRequest,
  changePasswordRequest,
} from "../lib/request/authRequest";

/** Same 3 steps as the CRM: email -> 6-digit code -> new password. */
export default function ForgotPasswordPage() {
  const [step, setStep] = useState<number>(1);
  const [email, setEmail] = useState<string>("");

  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  /* ----------------------------------------------------------
      STEP 1 — SEND OTP
  ---------------------------------------------------------- */
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email) return toast.error("Enter your email");

    try {
      setLoading(true);
      await sendOtpRequest(email);
      toast.success("If that email is registered, a code is on its way.");
      setStep(2);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  /* ----------------------------------------------------------
      STEP 2 — VERIFY OTP
  ---------------------------------------------------------- */
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!otp) return toast.error("Enter the code");

    try {
      setLoading(true);
      setResetToken(await verifyOtpRequest(email, otp));
      toast.success("Code verified!");
      setStep(3);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  /* ----------------------------------------------------------
      STEP 3 — CHANGE PASSWORD
  ---------------------------------------------------------- */
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newPassword || !confirmPassword) return toast.error("Please fill all fields");
    if (newPassword.length < 6) return toast.error("Password must be at least 6 characters.");
    if (newPassword !== confirmPassword) return toast.error("Passwords do not match");

    try {
      setLoading(true);
      await changePasswordRequest(email, newPassword, resetToken);
      toast.success("Password changed. Sign in with the new one.");

      setTimeout(() => {
        window.location.href = "/";
      }, 1000);
    } catch (err: any) {
      toast.error(err.message || "Failed to update password");
    } finally {
      setLoading(false);
    }
  };

  /* ----------------------------------------------------------
      UI
  ---------------------------------------------------------- */
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-blue-100 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-blue-100 p-8">
        {/* Header Section */}
        <div className="flex flex-col items-center mb-6">
          <div className="bg-blue-600 text-white p-3 rounded-full mb-3">
            {step === 1 ? (
              <Mail className="w-6 h-6" />
            ) : step === 2 ? (
              <KeyRound className="w-6 h-6" />
            ) : (
              <Lock className="w-6 h-6" />
            )}
          </div>

          <h1 className="text-2xl font-semibold text-gray-800">
            {step === 1 && "Forgot Password"}
            {step === 2 && "Verify Code"}
            {step === 3 && "Change Password"}
          </h1>

          <p className="text-gray-500 text-sm mt-1 text-center">
            {step === 1 && "Enter your registered email to receive a 6-digit code."}
            {step === 2 && `Enter the code sent to ${email}. It works for 10 minutes.`}
            {step === 3 && "Enter your new password below."}
          </p>
        </div>

        {/* STEP 1 */}
        {step === 1 && (
          <form onSubmit={handleSendOtp} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
              <div className="flex items-center border rounded-md px-3 py-2 focus-within:ring-2 focus-within:ring-blue-400">
                <Mail className="w-4 h-4 text-gray-400 mr-2" />
                <input
                  type="email"
                  className="w-full outline-none text-gray-700 text-sm"
                  placeholder="you@college.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-md font-medium transition disabled:opacity-60"
            >
              {loading ? "Sending..." : "Send Code"}
            </button>
          </form>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Enter Code</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                className="w-full border rounded-md px-3 py-2 outline-none focus:ring-2 focus:ring-blue-400 text-gray-700 text-sm tracking-[0.4em]"
                placeholder="6-digit code"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-md font-medium transition disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Verify Code"}
            </button>

            <button
              type="button"
              className="w-full text-sm font-medium text-blue-600 hover:underline"
              onClick={() => setStep(1)}
            >
              Use a different email
            </button>
          </form>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <form onSubmit={handleChangePassword} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
              <input
                type="password"
                autoComplete="new-password"
                className="w-full border rounded-md px-3 py-2 outline-none focus:ring-2 focus:ring-blue-400 text-gray-700 text-sm"
                placeholder="New password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
              <input
                type="password"
                autoComplete="new-password"
                className="w-full border rounded-md px-3 py-2 outline-none focus:ring-2 focus:ring-blue-400 text-gray-700 text-sm"
                placeholder="Confirm password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-md font-medium transition disabled:opacity-60"
            >
              {loading ? "Updating..." : "Change Password"}
            </button>
          </form>
        )}

        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>
      </div>
    </div>
  );
}
