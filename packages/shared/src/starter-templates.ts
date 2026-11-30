/**
 * Templates every install starts with. They live in code, not in the database,
 * so a new agency has them on day one and an upgrade can improve them. Using
 * one turns its Markdown into real documents (see the web app's starter
 * builder); to change one, make a project from it and save that as your own.
 */

export interface StarterPage {
  title: string;
  icon: string | null;
  visibility: 'private' | 'internal' | 'client' | 'public';
  markdown: string;
  children?: StarterPage[];
}

export interface StarterTask {
  title: string;
  description: string | null;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  clientVisible: boolean;
}

export interface StarterTemplate {
  id: string;
  name: string;
  description: string;
  pages: StarterPage[];
  tasks: StarterTask[];
}

const task = (title: string, opts: Partial<Omit<StarterTask, 'title'>> = {}): StarterTask => ({
  title,
  description: opts.description ?? null,
  priority: opts.priority ?? 'medium',
  clientVisible: opts.clientVisible ?? false,
});

const MEETING_NOTES: StarterPage = {
  title: 'Meeting notes',
  icon: '🗓️',
  visibility: 'internal',
  markdown: `Add a page under this one for each meeting.

## Template

**Date:**
**People:**

### Agenda

- …

### Decisions

- …

### Next steps

- [ ] Who does what, by when`,
};

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'starter-website',
    name: 'Website project',
    description: 'From brief and sitemap to launch, with the approvals the client needs to give.',
    pages: [
      {
        title: 'Project brief',
        icon: '🎯',
        visibility: 'client',
        markdown: `## Goals

What should the new site achieve? Pick two or three that can be measured.

- …

## Audience

Who visits, and what do they come to do?

## Scope

- Pages:
- Languages:
- Integrations (forms, booking, shop, analytics):

## Out of scope

- …

## Timeline

| Milestone | Date |
| --- | --- |
| Sitemap approved | |
| Design approved | |
| Content ready | |
| Launch | |

## Contacts

- Decision maker:
- Day-to-day contact:`,
      },
      {
        title: 'Sitemap and content plan',
        icon: '🗺️',
        visibility: 'client',
        markdown: `Every page, who writes its content, and when it is due.

| Page | Purpose | Content by | Due |
| --- | --- | --- | --- |
| Home | | | |
| About | | | |
| Services | | | |
| Contact | | | |

## Content checklist

- [ ] Texts for every page
- [ ] Photos and their usage rights
- [ ] Logo files (SVG)
- [ ] Legal pages: privacy, cookies, terms`,
      },
      {
        title: 'Launch checklist',
        icon: '🚀',
        visibility: 'internal',
        markdown: `## Before launch

- [ ] Every page checked on phone, tablet and desktop
- [ ] Forms send to the right inbox
- [ ] Redirects from old URLs in place
- [ ] Page titles and descriptions written
- [ ] Analytics and cookie consent working
- [ ] Favicon and social preview image
- [ ] Backups configured

## Launch day

- [ ] DNS switched
- [ ] HTTPS certificate valid
- [ ] Search console: sitemap submitted

## After launch

- [ ] Check for 404s after a week
- [ ] Hand-over call with the client`,
      },
      MEETING_NOTES,
    ],
    tasks: [
      task('Kickoff call', { priority: 'high' }),
      task('Send logo, photos and existing texts', {
        clientVisible: true,
        description: 'Upload them to the project files, or share a folder link in a comment.',
      }),
      task('Approve the sitemap', { clientVisible: true, priority: 'high' }),
      task('Homepage design'),
      task('Inner page designs'),
      task('Approve the designs', { clientVisible: true, priority: 'high' }),
      task('Build the site'),
      task('Enter content'),
      task('Test on phones and browsers'),
      task('Launch', { priority: 'high' }),
    ],
  },
  {
    id: 'starter-brand',
    name: 'Brand identity',
    description: 'Discovery, logo directions, feedback rounds and the guidelines you hand over.',
    pages: [
      {
        title: 'Creative brief',
        icon: '✏️',
        visibility: 'client',
        markdown: `## The company in one sentence

## Why now?

What changed that makes a new identity necessary?

## Personality

Three words the brand should feel like, and three it should never feel like.

| Is | Is not |
| --- | --- |
| | |
| | |
| | |

## Audience

## Competitors and references

Brands you admire, inside or outside your industry, and why.

## Deliverables

- [ ] Logo and its variations
- [ ] Color palette
- [ ] Typography
- [ ] Brand guidelines document`,
      },
      {
        title: 'Research and moodboard notes',
        icon: '🔍',
        visibility: 'internal',
        markdown: `## Competitor review

| Competitor | What works | What to avoid |
| --- | --- | --- |
| | | |

## Directions to explore

1. …
2. …
3.`,
      },
      {
        title: 'Brand guidelines',
        icon: '📘',
        visibility: 'client',
        markdown: `## Logo

Clear space, minimum size, and what not to do.

## Colors

| Name | HEX | Use for |
| --- | --- | --- |
| Primary | | |
| Secondary | | |
| Neutral | | |

## Typography

- Headings:
- Body text:

## Voice

How the brand writes: short sentences? First person? Formal or casual?`,
      },
    ],
    tasks: [
      task('Discovery workshop', { priority: 'high' }),
      task('Fill in the creative brief', { clientVisible: true }),
      task('Competitor and audience research'),
      task('Three logo directions'),
      task('Feedback on the logo directions', { clientVisible: true, priority: 'high' }),
      task('Refine the chosen direction'),
      task('Colors and typography'),
      task('Write the brand guidelines'),
      task('Approve the final identity', { clientVisible: true, priority: 'high' }),
      task('Deliver files (SVG, PNG, PDF)'),
    ],
  },
  {
    id: 'starter-campaign',
    name: 'Marketing campaign',
    description: 'A brief, a content calendar the client approves, and a results report.',
    pages: [
      {
        title: 'Campaign brief',
        icon: '📣',
        visibility: 'client',
        markdown: `## Objective

One goal, with a number: e.g. 300 sign-ups in six weeks.

## Audience

## Key message

The one thing people should remember.

## Channels

- [ ] Instagram
- [ ] LinkedIn
- [ ] Newsletter
- [ ] Paid ads

## Budget and dates

- Budget:
- Starts:
- Ends:`,
      },
      {
        title: 'Content calendar',
        icon: '📅',
        visibility: 'client',
        markdown: `| Date | Channel | Post | Status |
| --- | --- | --- | --- |
| | | | Draft |
| | | | Draft |
| | | | Draft |

Statuses: Draft, Waiting for approval, Approved, Published.`,
      },
      {
        title: 'Results report',
        icon: '📊',
        visibility: 'client',
        markdown: `## Summary

Did we reach the objective? One paragraph.

## Numbers

| Metric | Target | Result |
| --- | --- | --- |
| | | |

## What worked

## What we'd change next time`,
      },
    ],
    tasks: [
      task('Agree the objective and budget', { priority: 'high' }),
      task('Write the content calendar'),
      task('Approve the content calendar', { clientVisible: true, priority: 'high' }),
      task('Produce visuals and copy'),
      task('Set up tracking'),
      task('Launch the campaign', { priority: 'high' }),
      task('Mid-campaign check'),
      task('Write the results report'),
    ],
  },
  {
    id: 'starter-retainer',
    name: 'Monthly retainer',
    description: 'Scope and hours, a request log, and a monthly report for ongoing work.',
    pages: [
      {
        title: 'Scope and hours',
        icon: '📄',
        visibility: 'client',
        markdown: `## Included each month

- Hours:
- Services:

## How to ask for something

Add a comment here or on a task, mentioning us with @. We reply within one working day.

## What happens with extra hours

Hours beyond the monthly amount are billed at the agreed rate and listed on the invoice.`,
      },
      {
        title: 'Requests log',
        icon: '📥',
        visibility: 'internal',
        markdown: `| Date | Request | From | Estimate | Done |
| --- | --- | --- | --- | --- |
| | | | | |`,
      },
      {
        title: 'Monthly report',
        icon: '🧾',
        visibility: 'client',
        markdown: `Copy this page for each month.

## Done this month

- …

## Hours

| Included | Used | Difference |
| --- | --- | --- |
| | | |

## Planned for next month

-`,
      },
    ],
    tasks: [
      task('Monthly planning call'),
      task('Send this month’s requests', { clientVisible: true }),
      task('Monthly report', { priority: 'high' }),
      task('Invoice the month'),
    ],
  },
  {
    id: 'starter-onboarding',
    name: 'Client onboarding',
    description: 'Welcome a new client: how you work, who to talk to, and what you need from them.',
    pages: [
      {
        title: 'Welcome',
        icon: '👋',
        visibility: 'client',
        markdown: `Welcome aboard. This portal is where we share documents, tasks and files with you.

## How we work

- **Documents** marked for you appear here as we write them.
- **Tasks** for you show up when we need an answer or an approval.
- **Comments**: reply on any document or task, and mention us with @.

## Your team

| Name | Role | Reach them for |
| --- | --- | --- |
| | | |

## What we need from you

- [ ] A main contact person
- [ ] Billing details for invoices
- [ ] Access to your accounts (see the checklist below)`,
      },
      {
        title: 'Access checklist',
        icon: '🔑',
        visibility: 'internal',
        markdown: `Track which access we have. Never paste passwords here: use a password manager and share through it.

- [ ] Domain registrar
- [ ] Hosting
- [ ] Website admin
- [ ] Analytics
- [ ] Social media accounts
- [ ] Ads accounts`,
      },
      MEETING_NOTES,
    ],
    tasks: [
      task('Welcome call', { priority: 'high' }),
      task('Send billing details', { clientVisible: true }),
      task('Share access to your accounts', { clientVisible: true }),
      task('Set up the client in the portal'),
    ],
  },
];

/** Turns Markdown into a stored document; supplied by whoever has a BlockNote editor. */
export type MarkdownToDocument = (markdown: string) => Promise<{ content: unknown; text: string }>;

/** A starter as the structure project creation clones; null for an unknown id. */
export async function starterToStructure(
  id: string,
  convert: MarkdownToDocument,
): Promise<{
  pages: StarterStructurePage[];
  tasks: StarterTask[];
} | null> {
  const starter = getStarterTemplate(id);
  if (!starter) return null;
  const toPage = async (page: StarterPage): Promise<StarterStructurePage> => {
    const { content, text } = await convert(page.markdown);
    return {
      title: page.title,
      icon: page.icon,
      visibility: page.visibility,
      content,
      contentText: text,
      children: await Promise.all((page.children ?? []).map(toPage)),
    };
  };
  return { pages: await Promise.all(starter.pages.map(toPage)), tasks: starter.tasks };
}

export interface StarterStructurePage {
  title: string;
  icon: string | null;
  visibility: StarterPage['visibility'];
  content: unknown;
  contentText: string;
  children: StarterStructurePage[];
}

export function isStarterTemplateId(id: string): boolean {
  return /^starter-[a-z-]+$/.test(id);
}

export function getStarterTemplate(id: string): StarterTemplate | undefined {
  return STARTER_TEMPLATES.find((template) => template.id === id);
}
