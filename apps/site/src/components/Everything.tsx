import { Check, CircleDollarSign, FileText, ListChecks, Server, Users } from 'lucide-react';
import { cn } from '@/lib';

const EVERYTHING: { group: string; items: string[] }[] = [
  {
    group: 'Documents',
    items: [
      'Real-time editing with everyone’s cursor',
      'Pages inside pages, arranged by drag and drop',
      'Markdown paste, import (.md, .mdx, .txt) and export',
      'Code blocks with syntax highlighting',
      'Images, comments with images, and @mentions',
      'Search across documents, tasks and comments',
    ],
  },
  {
    group: 'Clients',
    items: [
      'Client records with contacts, address and tax ID',
      'Invite clients by email to their own portal',
      'Per item visibility, enforced on the server',
      'Public pages with password and expiry',
      'Your logo, your color, your domain',
    ],
  },
  {
    group: 'Tasks and projects',
    items: [
      'Board and list views, assignees, priorities, due dates',
      'My work: your tasks across every project',
      'Project templates with their documents and tasks',
      'Activity log and an inbox for mentions and replies',
    ],
  },
  {
    group: 'Time and invoices',
    items: [
      'Timer or typed hours, like 1:30 or 1.5',
      'Default and per-project hourly rates',
      'Invoices from tracked time, fixed hours or your own lines',
      'Drafts you can edit, tax, payment terms, numbering',
      'PDF invoices with your details and logo',
    ],
  },
  {
    group: 'Running it',
    items: [
      'One Docker Compose file',
      'PostgreSQL 16, your disk or any S3-compatible bucket',
      'Email through your own SMTP server',
      'Owner, admin and member roles, titles per project',
      'AGPL-3.0, no account with us, nothing reports back',
    ],
  },
];

const LOOK: Record<string, { Icon: typeof FileText; span: string; tone: string }> = {
  Documents: { Icon: FileText, span: 'lg:col-span-6', tone: 'bg-indigo text-white' },
  Clients: { Icon: Users, span: 'lg:col-span-6', tone: 'bg-marko text-white' },
  'Tasks and projects': { Icon: ListChecks, span: 'lg:col-span-4', tone: 'bg-ana text-night' },
  'Time and invoices': {
    Icon: CircleDollarSign,
    span: 'lg:col-span-4',
    tone: 'bg-client text-white',
  },
  'Running it': { Icon: Server, span: 'lg:col-span-4', tone: 'bg-graphite text-white' },
};

/** The full feature list, grouped into tiles sized by how much is in them. */
export function Everything() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:gap-5">
      {EVERYTHING.map((section) => {
        const look = LOOK[section.group] ?? {
          Icon: FileText,
          span: 'lg:col-span-4',
          tone: 'bg-graphite text-white',
        };
        return (
          <section
            key={section.group}
            aria-labelledby={`box-${section.group}`}
            className={cn('rounded-[18px] border border-rule bg-plaster/60 p-6', look.span)}
          >
            <h3
              id={`box-${section.group}`}
              className="flex items-center gap-2.5 font-display text-[19px] font-semibold tracking-[-0.01em]"
            >
              <span className={cn('grid size-8 place-items-center rounded-lg', look.tone)}>
                <look.Icon className="size-4" aria-hidden />
              </span>
              {section.group}
            </h3>
            <ul className="mt-5 flex flex-col gap-2.5 text-[15px] leading-snug text-graphite-soft">
              {section.items.map((item) => (
                <li key={item} className="flex gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-indigo" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
