import type { Block } from "@/content/guides";

/** Renders guide blocks. Text is plain data (no HTML), so nothing is injected. */
export function GuideBlock({ b }: { b: Block }) {
  switch (b.t) {
    case "p":
      return <p className="leading-loose text-navy-800">{b.text}</p>;
    case "ul":
      return (
        <ul className="list-disc space-y-2 ps-6 leading-loose text-navy-800 marker:text-brand-600">
          {b.items.map((x, i) => <li key={i}>{x}</li>)}
        </ul>
      );
    case "ol":
      return (
        <ol className="list-decimal space-y-2 ps-6 leading-loose text-navy-800 marker:font-semibold marker:text-brand-700">
          {b.items.map((x, i) => <li key={i}>{x}</li>)}
        </ol>
      );
    case "tip":
      return <p className="rounded-xl border-s-4 border-brand-500 bg-brand-50 px-4 py-3 leading-loose text-navy-800">💡 {b.text}</p>;
    case "example":
      return (
        <div className="rounded-xl border border-line bg-white p-4">
          {b.title && <p className="mb-2 font-semibold text-navy-900">{b.title}</p>}
          {b.bad && (
            <p className="mb-2 rounded-lg bg-red-50 px-3 py-2 leading-loose text-red-900">
              <span className="font-semibold">✗ </span>
              <span dir="auto">{b.bad}</span>
            </p>
          )}
          <p className="rounded-lg bg-emerald-50 px-3 py-2 leading-loose text-emerald-900">
            <span className="font-semibold">✓ </span>
            <span dir="auto">{b.good}</span>
          </p>
        </div>
      );
  }
}
