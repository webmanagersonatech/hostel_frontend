import { Suspense } from "react";
import EditBlockForm from "@/components/Forms/EditBlockForm";
import Spinner from "@/components/Spinner";

export default function EditBlockPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <EditBlockForm />
    </Suspense>
  );
}
