import type { Metadata } from "next";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const metadata: Metadata = { title: "Build prompt" };

export default async function Page() {
  const text = await readFile(path.join(process.cwd(), "MASTER_PROMPT.md"), "utf8");
  return (
    <div className="space-y-4">
      <h1 className="text-3xl">Build prompt</h1>
      <p>The master prompt this product was built from, verbatim.</p>
      <pre className="card overflow-x-auto text-sm break-words whitespace-pre-wrap">{text}</pre>
    </div>
  );
}
