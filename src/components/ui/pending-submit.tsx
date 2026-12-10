"use client";
import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";
import { SubmitButton } from "@/components/auth/fields";

/** Submit button for server-action forms: shows a spinner and a pending label. */
export function PendingSubmit({ children, pendingLabel }: { children: ReactNode; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return <SubmitButton pending={pending}>{pending ? pendingLabel : children}</SubmitButton>;
}
