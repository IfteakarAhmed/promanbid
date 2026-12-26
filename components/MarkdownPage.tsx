import { readFile } from "node:fs/promises";
import path from "node:path";
import { marked } from "marked";

/** Renders files from docs/, which are written by the project and not by visitors. */
export async function Markdown({ files }: { files: string[] }) {
  const parts = await Promise.all(files.map((f) => readFile(path.join(process.cwd(), "docs", f), "utf8").catch(() => "")));
  const html = await marked.parse(parts.join("\n\n"));
  return <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />;
}
