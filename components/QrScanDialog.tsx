"use client";

import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Upload } from "lucide-react";
import { toast } from "react-toastify";
import Modal from "@/components/Modal";
import api from "@/app/lib/request/authRequest";

interface ScanResult {
  ok: boolean;
  message: string;
  student?: { name: string; studentCode: string; regNo: string; year: string; college: string; studentPhoto: string };
}

const FILES_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api").replace(/\/api\/?$/, "");

export default function QrScanDialog({ open, onClose, onMarked }: { open: boolean; onClose: () => void; onMarked: () => void }) {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [cameraError, setCameraError] = useState("");
  const cameraBox = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const lastQr = useRef("");

  async function submit(qr: string) {
    if (busy.current) return;
    busy.current = true;
    lastQr.current = qr;
    try {
      const { data } = await api.post("/hostel/attendance/scan", { qr });
      setResult({ ok: true, message: data.message, student: data.student });
      toast.success(data.message);
      onMarked();
    } catch (e: any) {
      const message = e.response?.data?.message || "Could not mark attendance.";
      setResult({ ok: false, message, student: e.response?.data?.student });
      toast.error(message);
      if (!e.response) lastQr.current = ""; // network problem: allow the same QR again
    } finally {
      busy.current = false;
    }
  }

  useEffect(() => {
    if (!open || !cameraBox.current) return;
    setResult(null);
    setCameraError("");
    lastQr.current = "";
    const el = document.createElement("div");
    el.id = `qr-camera-${Date.now()}`;
    cameraBox.current.appendChild(el);
    const scanner = new Html5Qrcode(el.id);
    const started = scanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      (text) => {
        if (text !== lastQr.current) submit(text); // same QR held in front of the camera is sent once
      },
      undefined
    );
    started.catch(() => setCameraError("Camera not available. Allow camera access (needs https or localhost), or upload the QR."));
    return () => {
      started.then(() => scanner.stop()).catch(() => {}).finally(() => el.remove());
    };
  }, [open]);

  async function upload(file?: File) {
    if (!file) return;
    let text = "";
    try {
      text = await new Html5Qrcode("qr-file").scanFile(file, false);
    } catch {
      return toast.error("No QR code found in that image.");
    }
    submit(text);
  }

  const s = result?.student;

  return (
    <Modal open={open} onClose={onClose} title="Scan student ID">
      <div className="space-y-4">
        <div ref={cameraBox} className="overflow-hidden rounded-lg" />
        <div id="qr-file" className="hidden" />
        {cameraError && <p className="text-sm text-rose-600">{cameraError}</p>}

        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium hover:bg-gray-50">
          <Upload className="h-4 w-4" /> Upload QR image
          <input type="file" accept="image/*" className="hidden" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
        </label>

        {result && (
          <div className={`rounded-lg border p-3 ${result.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-rose-200 bg-rose-50 text-rose-900"}`}>
            <p className="text-sm font-semibold">{result.message}</p>
            {s && (
              <div className="mt-2 flex items-center gap-3">
                {s.studentPhoto && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`${FILES_ORIGIN}${s.studentPhoto}`} alt={s.name} className="h-20 w-20 rounded-lg object-cover" />
                )}
                <div className="text-sm">
                  <p className="font-medium">{s.name}</p>
                  <p>{s.studentCode} {s.regNo && `· ${s.regNo}`}</p>
                  <p>{[s.year && `Year: ${s.year}`, s.college].filter(Boolean).join(" · ")}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
