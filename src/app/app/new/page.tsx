import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPinStatus } from "@/lib/auth";
import { NewTxForm } from "./NewTxForm";

export const metadata: Metadata = { title: "معاملة جديدة" };

export default async function NewTxPage() {
  const pin = await getPinStatus();
  if (!pin.has_pin) redirect("/app/pin");
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-5">
      <h1 className="text-2xl font-bold">معاملة جديدة</h1>
      <NewTxForm />
    </div>
  );
}
