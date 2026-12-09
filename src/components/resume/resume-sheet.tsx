import type { ResumeDoc } from "@/lib/resume/schema";
import { ResumeDocument, type RenderConfig } from "./resume-document";

/** A4-sized sheet (794×1123 px at 96 dpi) holding the resume. `zoom` shrinks it for thumbnails. */
export function ResumeSheet({ doc, config, zoom = 1, label }: { doc: ResumeDoc; config: RenderConfig; zoom?: number; label?: string }) {
  return (
    <div className="relative">
      {label && (
        <span className="absolute start-2 top-2 z-10 rounded-full bg-navy-900/85 px-2.5 py-0.5 text-[11px] font-medium text-white">
          {label}
        </span>
      )}
      <div
        className="mx-auto bg-white shadow-sm ring-1 ring-line"
        style={{ width: 794, minHeight: 1123, padding: "56px 60px", zoom }}
      >
        <ResumeDocument doc={doc} config={config} />
      </div>
    </div>
  );
}
