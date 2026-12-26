import type { Metadata } from "next";
import { Markdown } from "@/components/MarkdownPage";

export const metadata: Metadata = { title: "Security" };

export default function Page() {
  return <Markdown files={["SECURITY.md", "EVIDENCE.md"]} />;
}
