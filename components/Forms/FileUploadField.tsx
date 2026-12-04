"use client";

import { useEffect, useRef, useState } from "react";
import { fileUrl } from "@/app/lib/request/studentRequest";

const MAX_BYTES = 200 * 1024; // 200 KB

type Props = {
  label: string;
  required?: boolean;
  /** e.g. ".jpg,.jpeg,.png,.webp,.pdf" */
  accept: string;
  hint?: string;
  /** The newly chosen file (null = none). */
  file: File | null;
  onChange: (file: File | null) => void;
  /** Path already saved on the server (edit form). */
  existing?: string;
  /** Show a "remove" tick for the saved file (optional files only). */
  onRemoveExisting?: (remove: boolean) => void;
  removeExisting?: boolean;
  onError?: (message: string) => void;
  inputClass: string;
  labelClass: string;
};

/** A file picker with a preview (images) or file name (PDF), size/type check and the saved file link. */
export default function FileUploadField({
  label, required, accept, hint, file, onChange, existing, onRemoveExisting, removeExisting, onError, inputClass, labelClass,
}: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");

  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    if (!f) return onChange(null);
    const ext = "." + (f.name.split(".").pop() || "").toLowerCase();
    if (!accept.split(",").includes(ext)) {
      onError?.(`${label}: choose a ${accept.replaceAll(".", "").replaceAll(",", ", ").toUpperCase()} file.`);
      e.target.value = "";
      return;
    }
    if (f.size > MAX_BYTES) {
      onError?.(`${label}: the file must be 200 KB or smaller.`);
      e.target.value = "";
      return;
    }
    onChange(f);
  };

  const clear = () => {
    onChange(null);
    if (ref.current) ref.current.value = "";
  };

  const savedUrl = existing ? fileUrl(existing) : "";
  const savedIsImage = /\.(jpe?g|png|webp)$/i.test(existing || "");

  return (
    <div className="flex flex-col">
      <label className={labelClass}>
        {label}{" "}
        {required ? (
          <span className="text-red-500">*</span>
        ) : (
          <span className="text-gray-400 font-normal">(optional)</span>
        )}
      </label>
      <input ref={ref} type="file" accept={accept} onChange={pick} className={`${inputClass} text-sm file:mr-3 file:rounded file:border-0 file:bg-[#3a4480] file:px-3 file:py-1 file:text-white`} />
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}

      {file && (
        <div className="mt-2 flex items-center gap-3">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt={label} className="h-16 w-16 rounded border object-cover" />
          ) : (
            <span className="text-xs text-gray-600 break-all">{file.name}</span>
          )}
          <button type="button" onClick={clear} className="text-xs text-red-600 hover:underline">
            Remove
          </button>
        </div>
      )}

      {!file && savedUrl && !removeExisting && (
        <div className="mt-2 flex items-center gap-3">
          {savedIsImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={savedUrl} alt={label} className="h-16 w-16 rounded border object-cover" />
          )}
          <a href={savedUrl} target="_blank" rel="noreferrer" className="text-xs text-blue-600 hover:underline">
            View saved file
          </a>
          {onRemoveExisting && (
            <label className="flex items-center gap-1 text-xs text-red-600 cursor-pointer">
              <input type="checkbox" checked={!!removeExisting} onChange={(e) => onRemoveExisting(e.target.checked)} />
              Remove
            </label>
          )}
        </div>
      )}
      {!file && savedUrl && removeExisting && onRemoveExisting && (
        <label className="mt-2 flex items-center gap-1 text-xs text-red-600 cursor-pointer">
          <input type="checkbox" checked onChange={(e) => onRemoveExisting(e.target.checked)} />
          Saved file will be removed when you update (untick to keep it)
        </label>
      )}
      {!file && !savedUrl && !required && <p className="mt-1 text-xs text-gray-400">No file chosen.</p>}
    </div>
  );
}
