import {
  WorkItemDto,
  EmployeeDropdownDto,
  TEAM_MARKETING_VALUE,
  TEAM_MARKETING_NAME,
  assigneeSelectValue,
} from '../services/api';
import { normalizeWorkItemStatus } from '../services/workItemStatus';

/** Inline status dropdown shared by the Grid and the By-module tree. The parent owns the change handler. */
export function StatusSelect({ item, onChange }: { item: WorkItemDto; onChange: (itemId: number, status: string) => void }) {
  return (
    <select
      className="form-select pd-status-select"
      data-status={normalizeWorkItemStatus(item.status)}
      aria-label={`Status for ${item.workNumber}`}
      value={normalizeWorkItemStatus(item.status)}
      onChange={(e) => onChange(item.id, e.target.value)}
    >
      <option value="assigned">Assigned</option>
      <option value="in_progress">In-progress</option>
      <option value="completed">Completed</option>
      <option value="testing_in_progress">Testing-in-progress</option>
      <option value="bugs">Bugs</option>
      <option value="open">Open</option>
      <option value="fixed">Fixed</option>
      <option value="reopen">Re-open</option>
      <option value="testing_completed">Testing completed</option>
      <option value="released">Released</option>
      <option value="future_release">Moved to future release</option>
    </select>
  );
}

/** Inline assignee dropdown (with the Marketing Team option) shared by the Grid and the By-module tree. */
export function AssigneeSelect({
  item,
  employees,
  onChange,
}: {
  item: WorkItemDto;
  employees: EmployeeDropdownDto[];
  onChange: (itemId: number, assignee: number | '' | typeof TEAM_MARKETING_VALUE) => void;
}) {
  return (
    <select
      className="form-select pd-assignee-select"
      aria-label={`Assignee for ${item.workNumber}`}
      value={assigneeSelectValue(item)}
      onChange={(e) =>
        onChange(item.id, e.target.value === '' ? '' : e.target.value === TEAM_MARKETING_VALUE ? TEAM_MARKETING_VALUE : Number(e.target.value))
      }
    >
      <option value={TEAM_MARKETING_VALUE}>{TEAM_MARKETING_NAME}</option>
      <option value="">-- Unassigned --</option>
      {employees.map((emp) => (
        <option key={emp.id} value={emp.id}>{emp.name}</option>
      ))}
    </select>
  );
}
