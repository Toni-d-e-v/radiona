/**
 * Presentation mapping for enum values. Keeps labels sentence-case and tones
 * consistent wherever a status is rendered.
 */
type Tone = 'neutral' | 'accent' | 'ok' | 'warn' | 'danger' | 'info';

const PROJECT_STATUS: Record<string, { label: string; tone: Tone }> = {
  active: { label: 'Active', tone: 'ok' },
  on_hold: { label: 'On hold', tone: 'warn' },
  completed: { label: 'Completed', tone: 'info' },
  archived: { label: 'Archived', tone: 'neutral' },
};

export function projectStatusLabel(status: string): string {
  return PROJECT_STATUS[status]?.label ?? status;
}
export function projectStatusTone(status: string): Tone {
  return PROJECT_STATUS[status]?.tone ?? 'neutral';
}

const TASK_STATUS: Record<string, { label: string; tone: Tone }> = {
  todo: { label: 'To do', tone: 'neutral' },
  in_progress: { label: 'In progress', tone: 'info' },
  blocked: { label: 'Blocked', tone: 'danger' },
  done: { label: 'Done', tone: 'ok' },
};

export function taskStatusLabel(status: string): string {
  return TASK_STATUS[status]?.label ?? status;
}
export function taskStatusTone(status: string): Tone {
  return TASK_STATUS[status]?.tone ?? 'neutral';
}

const TASK_PRIORITY: Record<string, { label: string; tone: Tone }> = {
  low: { label: 'Low', tone: 'neutral' },
  medium: { label: 'Medium', tone: 'neutral' },
  high: { label: 'High', tone: 'warn' },
  urgent: { label: 'Urgent', tone: 'danger' },
};

export function taskPriorityLabel(priority: string): string {
  return TASK_PRIORITY[priority]?.label ?? priority;
}
export function taskPriorityTone(priority: string): Tone {
  return TASK_PRIORITY[priority]?.tone ?? 'neutral';
}

const INVOICE_STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  sent: { label: 'Sent', tone: 'info' },
  paid: { label: 'Paid', tone: 'ok' },
  void: { label: 'Void', tone: 'neutral' },
};

/**
 * Overdue is derived, never stored: an invoice is overdue when it has been sent
 * and its due date has passed. Deriving it means it can never go stale.
 */
export function isInvoiceOverdue(status: string, dueDate: string): boolean {
  return status === 'sent' && dueDate < new Date().toISOString().slice(0, 10);
}

export function invoiceDisplayStatus(
  status: string,
  dueDate: string,
): { label: string; tone: Tone } {
  if (isInvoiceOverdue(status, dueDate)) return { label: 'Overdue', tone: 'danger' };
  return { label: invoiceStatusLabel(status), tone: invoiceStatusTone(status) };
}

export function invoiceStatusLabel(status: string): string {
  return INVOICE_STATUS[status]?.label ?? status;
}
export function invoiceStatusTone(status: string): Tone {
  return INVOICE_STATUS[status]?.tone ?? 'neutral';
}

/** Minutes → "2h 15m" / "45m". */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

const DAY_FORMAT = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** A calendar day (`yyyy-mm-dd`) as "7 Sep 2026". */
export function formatDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? day : DAY_FORMAT.format(date);
}

const ROLES: Record<string, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
  lead: 'Lead',
  client_guest: 'Client guest',
  client: 'Client',
  staff: 'Staff',
};

export function roleLabel(role: string): string {
  return ROLES[role] ?? role;
}

const ACTIVITY_ENTITIES: Record<string, string> = {
  page: 'a document',
  task: 'a task',
  file: 'a file',
  invoice: 'an invoice',
  project: 'the project',
  member: 'someone on the team',
  repository: 'a repository',
};

/** Where an activity row leads, when what it names still exists somewhere to look. */
export function activityLink(item: {
  action: string;
  entityType: string;
  entityId: string | null;
  projectId: string | null;
}): string | null {
  if (/^deleted\b/.test(item.action)) return null;
  const project = item.projectId ? `/projects/${item.projectId}` : null;
  switch (item.entityType) {
    case 'page':
      return project && item.entityId ? `${project}/pages/${item.entityId}` : null;
    case 'task':
      return project && item.entityId ? `${project}/tasks?task=${item.entityId}` : null;
    case 'file':
      return project ? `${project}/files` : null;
    case 'member':
      return project ? `${project}/members` : null;
    case 'invoice':
      return item.entityId ? `/invoices/${item.entityId}` : null;
    case 'client':
      return item.entityId ? `/clients/${item.entityId}` : null;
    default:
      return project;
  }
}

/** "created a task", "uploaded a file" — an activity row as a sentence. */
export function activityText(action: string, entityType: string): string {
  if (entityType === 'member' && action === 'added') return 'added someone to the team';
  // Says which project, since the project itself is gone.
  if (action.startsWith('deleted project')) return action;
  return `${action} ${ACTIVITY_ENTITIES[entityType] ?? entityType}`;
}
