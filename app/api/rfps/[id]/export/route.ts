import { audit, handle, HttpError } from "@/lib/server";
import { loadCase, short } from "@/lib/pipeline";
import { GAP } from "@/lib/readiness";

const h = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// A leading = + - or @ would run as a formula in Excel.
const cell = (s: unknown) => `"${String(s ?? "").replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(req, async (a) => {
    const { id } = await params;
    const c = await loadCase(a, id);
    if (!c.requirements.length) throw new HttpError(409, "There is no matrix to export yet.");
    const format = new URL(req.url).searchParams.get("format") === "csv" ? "csv" : "doc";
    const row = c.requirements.map((r) => { const x = c.answers.find((y) => y.requirement_id === r.id); return { r, x, ok: x?.status === "approved" && !GAP.test(x.draft) }; });
    if (a.role !== "viewer") await audit(a, "proposal.exported", `case ${short(id)}: ${format}, ${row.filter((x) => x.ok).length} approved answers`);
    const name = `promanbid-${short(id)}.${format}`;
    const head = { "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store" };
    if (format === "csv") {
      const lines = [["Ref", "Type", "Disqualifier", "Points", "Requirement", "Source quote", "Location", "Status", "Evidence"], ...row.map(({ r, x, ok }) => [r.ref, r.type, r.disqualifier ? "Yes" : "No", r.weight ?? "", r.text, r.source_quote, r.location, ok ? "Approved" : "Not approved", x?.evidence_ids.join(" ")])];
      return new Response("\ufeff" + lines.map((l) => l.map(cell).join(",")).join("\r\n"), { headers: { ...head, "content-type": "text/csv; charset=utf-8" } });
    }
    const ok = row.filter((x) => x.ok);
    const used = c.evidence.filter((e) => ok.some((o) => o.x!.evidence_ids.includes(e.code)));
    const html = `<html><head><meta charset="utf-8"><title>${h(c.rfp.title)}</title><style>body{font-family:Georgia,serif;line-height:1.5}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:4pt;vertical-align:top;text-align:left}</style></head><body>
<h1>${h(c.rfp.title)}</h1><p>Prepared for ${h(c.rfp.buyer ?? "the buyer")}. Deadline ${h(c.rfp.deadline_local)} (${h(c.rfp.time_zone)}).</p>
<p><b>${ok.length} of ${row.length} answers are approved and included.</b> Readiness ${c.readiness.score}/100${c.readiness.blockers.length ? ". Not ready to submit" : ""}.</p>
<h2>Approved answers</h2>${ok.map(({ r, x }) => `<h3>${h(r.location ?? r.ref)}</h3><p><i>${h(r.source_quote)}</i></p><p>${h(x!.draft)}</p><p>Evidence: ${h(x!.evidence_ids.join(", ") || "none needed")}. Approved by ${h(x!.approved_by)}.</p>`).join("") || "<p>No answer is approved yet.</p>"}
<h2>Evidence list</h2><ul>${used.map((e) => `<li>${h(e.code)}: ${h(e.title)}${e.expires_on ? `, valid to ${h(e.expires_on)}` : ""}</li>`).join("")}</ul>
<h2>Compliance matrix</h2><table><tr><th>Ref</th><th>Type</th><th>Requirement (exact source)</th><th>Location</th><th>Status</th></tr>${row.map(({ r, ok }) => `<tr><td>${h(r.ref)}</td><td>${h(r.type)}${r.disqualifier ? " (disqualifier)" : ""}</td><td>${h(r.source_quote)}</td><td>${h(r.location)}</td><td>${ok ? "Approved" : "Not approved, left out"}</td></tr>`).join("")}</table>
<p>Drafts were AI-generated and approved by a person. Check this document against the original RFP before you submit it. This is not legal or procurement advice.</p></body></html>`;
    return new Response(html, { headers: { ...head, "content-type": "application/msword; charset=utf-8" } });
  });
}
