import type { Metadata } from "next";
import { Markdown } from "@/components/MarkdownPage";

export const metadata: Metadata = { title: "Architecture" };

export default function Page() {
  return <Markdown files={["ARCHITECTURE.md"]} />;
}
