import type { Metadata } from "next";
import { Markdown } from "@/components/MarkdownPage";

export const metadata: Metadata = { title: "Docs" };

export default function Page() {
  return <Markdown files={["GUIDE.md", "EVALS.md", "FIELD.md", "LIMITATIONS.md"]} />;
}
