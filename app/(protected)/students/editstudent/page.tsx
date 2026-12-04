import { Suspense } from "react";
import EditStudentForm from "@/components/Forms/EditStudentForm";
import Spinner from "@/components/Spinner";

export default function EditStudentPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <EditStudentForm />
    </Suspense>
  );
}
