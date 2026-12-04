"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "react-toastify";
import FeePlanForm from "./FeePlanForm";

export default function EditFeePlanForm() {
  const router = useRouter();
  const id = useSearchParams().get("id");
  useEffect(() => {
    if (!id) {
      toast.error("Fee plan id is missing.");
      router.push("/fee-plans");
    }
  }, [id, router]);
  if (!id) return null;
  return <FeePlanForm id={id} />;
}
