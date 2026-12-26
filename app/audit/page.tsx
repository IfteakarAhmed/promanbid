import type { Metadata } from "next";
import { AuditLog } from "@/components/AuditLog";
import { getActor, publicDemoActor } from "@/lib/server";
import { auditPage } from "@/lib/stats";
export const metadata: Metadata = { title: "Audit log" };
export const dynamic = "force-dynamic";
export default async function Page() {
  const a = (await getActor()) ?? (await publicDemoActor());
  return (
    <div className="space-y-5">
      <h1 className="text-3xl">Audit log</h1>
      <p className="max-w-3xl">{a.demo ? "Live entries of the demo workspace. " : "Live entries of your workspace. "}Each entry stores the hash of the one before it, so a changed or removed entry breaks the chain. Entries name a case by a short code and never contain RFP text.</p>
      <AuditLog first={await auditPage(a, 0)} />
    </div>
  );
}
