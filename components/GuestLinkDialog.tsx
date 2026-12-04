"use client";

import { useEffect, useRef, useState } from "react";
import { Copy, Download, MessageCircle, Printer } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { toast } from "react-toastify";
import Modal from "./Modal";
import type { HostelOption } from "@/app/lib/request/hostelRequest";
import { guestRegisterLink } from "@/app/lib/request/publicGuestRequest";

const inputClass = "border border-[#3a4480] p-2 rounded bg-white w-full focus:outline-none focus:ring-2 focus:ring-[#3a4480]";

/**
 * Guest self-registration QR of a hostel. Print it at the gate / reception: a guest who arrives at night
 * scans it, fills in the details, and the admin gives a room in the morning.
 */
export default function GuestLinkDialog({
  open,
  hostels,
  ownHostelId,
  onClose,
}: {
  open: boolean;
  /** Only for logins that cover every hostel: they pick the hostel. */
  hostels: HostelOption[];
  /** The hostel of a normal admin / user. */
  ownHostelId?: string;
  onClose: () => void;
}) {
  const [hostelId, setHostelId] = useState("");
  const wrap = useRef<HTMLDivElement>(null);
  const picking = !ownHostelId;

  useEffect(() => {
    if (!open) return;
    setHostelId(ownHostelId || hostels[0]?.hostelId || "");
  }, [open, ownHostelId, hostels]);

  const hostelName = hostels.find((h) => h.hostelId === hostelId)?.name || "";
  const link = hostelId ? guestRegisterLink(hostelId) : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied.");
    } catch {
      toast.info("Select the link and copy it.");
    }
  }

  const png = () => wrap.current?.querySelector("canvas")?.toDataURL("image/png") || "";

  function download() {
    const url = png();
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = `guest-registration-${hostelName || hostelId}.png`.replace(/\s+/g, "-");
    a.click();
  }

  function print() {
    const url = png();
    if (!url) return;
    const w = window.open("", "_blank", "width=600,height=800");
    if (!w) return toast.error("Allow pop-ups to print.");
    w.document.write(
      `<html><head><title>Guest registration QR</title></head><body style="font-family:sans-serif;text-align:center;padding:40px">
        <h1 style="margin:0 0 4px">${hostelName || "Hostel"}</h1>
        <h2 style="margin:0 0 24px;font-weight:500">Guest registration</h2>
        <img src="${url}" style="width:340px;height:340px" />
        <p style="font-size:20px;margin-top:24px">Scan with your phone camera<br/>and fill in your details</p>
        <script>window.onload=function(){window.print()}</script>
      </body></html>`
    );
    w.document.close();
  }

  const text = `Please register your stay${hostelName ? ` at ${hostelName}` : ""}: ${link}`;

  return (
    <Modal open={open} onClose={onClose} title="Guest registration QR" maxWidth="lg">
      <p className="mb-4 text-sm text-gray-600">
        Print this QR at the gate or reception. A guest who arrives at night scans it and fills in their own details, no admin needed. They appear in the register as <b>no room yet</b>, and you give them a room later.
      </p>
      {picking && (
        <div className="mb-3">
          <label className="mb-1 block text-sm font-semibold text-gray-600">Hostel</label>
          <select className={inputClass} value={hostelId} onChange={(e) => setHostelId(e.target.value)}>
            {hostels.map((h) => (
              <option key={h.hostelId} value={h.hostelId}>{h.name}</option>
            ))}
          </select>
        </div>
      )}

      {link && (
        <div ref={wrap} className="mx-auto my-4 w-fit rounded-xl border border-gray-200 bg-white p-4">
          <QRCodeCanvas value={link} size={240} level="M" marginSize={2} />
        </div>
      )}
      <input readOnly className={inputClass} value={link} onFocus={(e) => e.target.select()} />

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={download} disabled={!link} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
          <Download className="h-4 w-4" /> Download QR
        </button>
        <button type="button" onClick={print} disabled={!link} className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50">
          <Printer className="h-4 w-4" /> Print
        </button>
        <button type="button" onClick={copy} disabled={!link} className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50">
          <Copy className="h-4 w-4" /> Copy link
        </button>
        <a
          href={link ? `https://wa.me/?text=${encodeURIComponent(text)}` : undefined}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 px-4 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
        >
          <MessageCircle className="h-4 w-4" /> WhatsApp
        </a>
      </div>
    </Modal>
  );
}
