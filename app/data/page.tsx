import type { Metadata } from "next";
import { Markdown } from "@/components/MarkdownPage";

export const metadata: Metadata = { title: "Data" };

export default function Page() {
  return <Markdown files={["DATA.md"]} />;
}
