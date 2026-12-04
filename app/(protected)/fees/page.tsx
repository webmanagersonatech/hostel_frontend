import { redirect } from "next/navigation";

/** The old "Invoices" page. Fees and payments now live together on the Payments page. */
export default function FeesPage() {
  redirect("/payments");
}
