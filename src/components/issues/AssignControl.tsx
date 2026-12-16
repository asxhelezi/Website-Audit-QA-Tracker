// Tester only: assign / reassign / unassign. Writes history through the API.
"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import { useView } from "@/lib/view-context";
import { useToast } from "@/components/ui/Toast";
import { Button, FormError, Select } from "@/components/ui";
import type { IssueListItem } from "@/lib/types";

export function AssignControl({ issue, onChanged }: { issue: IssueListItem; onChanged: () => void }) {
  const { developers, actor } = useView();
  const toast = useToast();
  // Selected value; resets when the saved assignee changes (React "adjust state on prop change" pattern).
  const [value, setValue] = useState(issue.assignee_id ?? "");
  const [savedAssignee, setSavedAssignee] = useState(issue.assignee_id);
  if (savedAssignee !== issue.assignee_id) {
    setSavedAssignee(issue.assignee_id);
    setValue(issue.assignee_id ?? "");
  }
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changed = value !== (issue.assignee_id ?? "");

  async function save() {
    if (pending || !changed) return;
    setPending(true);
    setError(null);
    try {
      await api(`/api/issues/${issue.id}/assign`, { method: "POST", body: { assignee_id: value || null, actor } });
      toast(value ? `Assigned to ${developers.find((d) => d.id === value)?.name}` : "Issue unassigned");
      onChanged();
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <label htmlFor={`assign-${issue.id}`} className="mb-1.5 block text-sm font-medium">
        Assignee
      </label>
      <div className="flex gap-2">
        <Select id={`assign-${issue.id}`} value={value} onChange={(e) => setValue(e.target.value)}>
          <option value="">Unassigned</option>
          {developers.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
        <Button variant="accent" onClick={save} disabled={!changed} pending={pending} className="shrink-0">
          {issue.assignee_id ? (value ? "Reassign" : "Unassign") : "Assign"}
        </Button>
      </div>
      <div className="mt-2">
        <FormError message={error} />
      </div>
    </div>
  );
}
