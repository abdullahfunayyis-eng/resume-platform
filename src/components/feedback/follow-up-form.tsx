"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { STATUSES } from "@/lib/feedback/schema";
import { addFeedbackNote, updateFeedbackFollowUp, type FeedbackActionResult } from "@/lib/feedback/admin-actions";

type Dict = {
  statusLabel: Record<string, string>;
  assignee: string;
  unassigned: string;
  actionTaken: string;
  actionPh: string;
  save: string;
  saved: string;
  status: string;
  addNote: string;
  errors: Record<string, string>;
};

const inputCls = "block w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

function useOutcome(errors: Record<string, string>) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const run = (fn: () => Promise<FeedbackActionResult>, okText: string, after?: () => void) =>
    start(async () => {
      const r = await fn().catch(() => ({ ok: false as const, error: "unknown" as const }));
      if (r.ok) {
        setMsg({ ok: true, text: okText });
        after?.();
        router.refresh();
      } else setMsg({ ok: false, text: errors[r.error] ?? errors.unknown });
    });
  return { msg, pending, run };
}

export function FollowUpForm({
  id,
  status,
  assigneeId,
  actionTaken,
  assignees,
  dict,
  unassigned,
}: {
  id: string;
  status: string;
  assigneeId: string | null;
  actionTaken: string | null;
  assignees: { user_id: string; email: string }[];
  dict: Dict;
  unassigned: string;
}) {
  const { msg, pending, run } = useOutcome(dict.errors);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        run(() => updateFeedbackFollowUp(fd), dict.saved);
      }}
    >
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-navy-900">{dict.status}</span>
          <select name="status" defaultValue={status} className={inputCls}>
            {STATUSES.map((s) => <option key={s} value={s}>{dict.statusLabel[s] ?? s}</option>)}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-navy-900">{dict.assignee}</span>
          <select name="assigneeId" defaultValue={assigneeId ?? ""} className={inputCls}>
            <option value="">{unassigned}</option>
            {assignees.map((a) => <option key={a.user_id} value={a.user_id} dir="ltr">{a.email}</option>)}
          </select>
        </label>
      </div>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-navy-900">{dict.actionTaken}</span>
        <textarea name="actionTaken" rows={3} maxLength={2000} defaultValue={actionTaken ?? ""} placeholder={dict.actionPh} className={inputCls} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {dict.save}
        </button>
        {msg && <span role="status" className={`text-sm ${msg.ok ? "text-emerald-800" : "text-red-700"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}

export function NoteForm({ id, dict }: { id: string; dict: { notePh: string; addNote: string; errors: Record<string, string>; saved: string } }) {
  const [text, setText] = useState("");
  const { msg, pending, run } = useOutcome(dict.errors);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData();
        fd.set("id", id);
        fd.set("body", text);
        run(() => addFeedbackNote(fd), dict.saved, () => setText(""));
      }}
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={2}
        maxLength={2000}
        required
        placeholder={dict.notePh}
        aria-label={dict.notePh}
        className={inputCls}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending || text.trim().length === 0} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-navy-900 disabled:opacity-50">
          {dict.addNote}
        </button>
        {msg && <span role="status" className={`text-sm ${msg.ok ? "text-emerald-800" : "text-red-700"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}
