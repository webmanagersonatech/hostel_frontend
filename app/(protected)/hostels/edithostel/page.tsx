import { Suspense } from "react";
import EditHostelForm from "@/components/Forms/EditHostelForm";
import Spinner from "@/components/Spinner";

export default function EditHostelPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <EditHostelForm />
    </Suspense>
  );
}
