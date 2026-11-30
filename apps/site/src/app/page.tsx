import { CopyCommand } from '@/components/CopyCommand';
import { FeatureTour } from '@/components/FeatureTour';
import { LiveWorkspace } from '@/components/LiveWorkspace';
import { GITHUB_URL, LICENSE_URL, SELF_HOST_GUIDE } from '@/lib';

function GitHubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={className} fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

function Logo() {
  return (
    <a
      href="#top"
      className="flex items-center gap-2 font-display text-[19px] font-semibold tracking-[-0.02em]"
    >
      <span className="size-[11px] rotate-45 rounded-[2px] bg-indigo" aria-hidden />
      radiona
    </a>
  );
}

const LADDER = [
  { name: 'Private', who: 'Only the person who wrote it.', tone: 'bg-graphite' },
  {
    name: 'Internal',
    who: 'Everyone on your team working on the project.',
    tone: 'bg-graphite-faint',
  },
  { name: 'Client', who: 'Your team, plus the client in their portal.', tone: 'bg-marko' },
  {
    name: 'Public',
    who: 'Anyone with the link. Add a password or an expiry date if you like.',
    tone: 'bg-indigo',
  },
];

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

const QUESTIONS = [
  {
    q: 'Is it really free?',
    a: 'Yes. radiona is open source under AGPL-3.0. Run it for 3 people or 300; there are no seats and no plans. You pay for your own server. If you change radiona and offer it to others over a network, the license asks you to share those changes.',
  },
  {
    q: 'Can a client ever see our internal notes?',
    a: 'Not through radiona. Every read and every change is checked on the server against the item’s visibility and the person’s role, including the live editing server. Hiding a button is never the only thing standing in the way.',
  },
  {
    q: 'Where does our data live?',
    a: 'In your PostgreSQL database and on your disk or your own S3 bucket. Nothing is sent to us. There is no “us” to send it to.',
  },
  {
    q: 'Can one install serve several agencies?',
    a: 'No. Each install is one workspace for one agency. That keeps the permission model simple enough to trust.',
  },
  {
    q: 'Does it collect payments?',
    a: 'No. Invoices are documents: PDF, statuses, totals and tax. How the client pays stays between you and them.',
  },
];

export default function LandingPage() {
  return (
    <div id="top" className="overflow-x-clip">
      <header className="sticky top-0 z-40 border-b border-rule/70 bg-plaster/85 backdrop-blur">
        <nav
          aria-label="Main"
          className="mx-auto flex max-w-page items-center gap-6 px-5 py-3 sm:px-8"
        >
          <Logo />
          <span className="ml-auto hidden gap-6 text-[14.5px] text-graphite-soft md:flex">
            <a href="#tour" className="hover:text-graphite">
              Features
            </a>
            <a href="#visibility" className="hover:text-graphite">
              Client portal
            </a>
            <a href="#self-host" className="hover:text-graphite">
              Self-host
            </a>
            <a href="#questions" className="hover:text-graphite">
              Questions
            </a>
          </span>
          <a
            href={GITHUB_URL}
            className="ml-auto flex items-center gap-2 rounded-lg bg-graphite px-3.5 py-2 text-[14px] font-medium text-paper transition-colors hover:bg-night md:ml-0"
          >
            <GitHubMark className="size-4" />
            GitHub
          </a>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="pegboard relative">
          <div className="mx-auto max-w-page px-5 pb-20 pt-12 sm:px-8 sm:pt-16">
            <div className="max-w-[44rem]">
              <h1 className="font-display text-[clamp(2.6rem,5.6vw,4.4rem)] font-semibold leading-[0.98] tracking-[-0.035em]">
                The workshop for your client work.
              </h1>
              <p className="mt-5 max-w-[36rem] text-[clamp(1.05rem,1.6vw,1.2rem)] leading-relaxed text-graphite-soft">
                Documents your team writes together, tasks, time and invoices, and a portal that
                shows each client exactly what you choose. Open source, on your own server, free for
                every agency.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href={GITHUB_URL}
                  className="flex items-center gap-2.5 rounded-xl bg-indigo px-5 py-3 text-[15.5px] font-medium text-white shadow-[0_10px_24px_-12px_theme(colors.indigo.DEFAULT)] transition-colors hover:bg-indigo-deep"
                >
                  <GitHubMark className="size-[18px]" />
                  Get it on GitHub
                </a>
                <a
                  href="#self-host"
                  className="rounded-xl border border-rule bg-paper px-5 py-3 text-[15.5px] font-medium transition-colors hover:border-graphite-faint"
                >
                  Run it yourself
                </a>
              </div>
            </div>

            <div className="relative mt-10 sm:mt-12">
              <LiveWorkspace />
            </div>
            <p className="mt-4 text-[13.5px] text-graphite-faint">
              Ana writes, Marko files the press kit, Ivana replies from Acme’s portal, and the hours
              add up to an invoice.
            </p>
          </div>
        </section>

        {/* Tour */}
        <section id="tour" className="scroll-mt-20 border-t border-rule bg-plaster">
          <div className="mx-auto max-w-page px-5 py-24 sm:px-8">
            <h2 className="max-w-[30rem] font-display text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
              One place for the whole job, from brief to invoice.
            </h2>
            <p className="mt-4 max-w-[38rem] text-[17px] leading-relaxed text-graphite-soft">
              Agencies usually spread a client across a wiki, a task tool, a time tracker, an
              invoicing app and a shared drive. radiona keeps them in one project.
            </p>
            <div className="mt-14">
              <FeatureTour />
            </div>
          </div>
        </section>

        {/* Visibility ladder */}
        <section id="visibility" className="scroll-mt-20 border-t border-rule bg-paper">
          <div className="mx-auto grid max-w-page gap-12 px-5 py-24 sm:px-8 lg:grid-cols-[1fr_1.3fr] lg:gap-20">
            <div>
              <h2 className="font-display text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
                Four steps from private to public.
              </h2>
              <p className="mt-5 max-w-[30rem] text-[17px] leading-relaxed text-graphite-soft">
                Everything you make starts with your team. Move it one step at a time when the
                client should see it, or when the whole world should.
              </p>
            </div>
            <ol className="relative flex flex-col">
              {LADDER.map((step, index) => (
                <li key={step.name} className="relative flex gap-5 pb-9 last:pb-0">
                  {index < LADDER.length - 1 ? (
                    <span
                      aria-hidden
                      className="absolute left-[11px] top-7 h-[calc(100%-1.25rem)] w-px bg-rule"
                    />
                  ) : null}
                  <span
                    className={`relative mt-1 grid size-[23px] shrink-0 place-items-center rounded-full text-[12px] font-semibold text-white ${step.tone}`}
                  >
                    {index + 1}
                  </span>
                  <div>
                    <p className="font-display text-[22px] font-semibold tracking-[-0.015em]">
                      {step.name}
                    </p>
                    <p className="mt-1 text-[16px] leading-relaxed text-graphite-soft">
                      {step.who}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Self-host */}
        <section id="self-host" className="scroll-mt-20 border-t border-rule bg-plaster">
          <div className="mx-auto grid max-w-page items-start gap-12 px-5 py-24 sm:px-8 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
            <div>
              <h2 className="font-display text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
                Free for every agency. Yours to run.
              </h2>
              <p className="mt-5 max-w-[32rem] text-[17px] leading-relaxed text-graphite-soft">
                No sign-up, no per-seat price, no trial that ends. Any machine with Docker and about
                2 GB of memory will do. Your clients, documents and invoices never leave it.
              </p>
              <ul className="mt-7 flex max-w-[32rem] flex-col gap-2.5 text-[15.5px]">
                <li>Next.js app and a live-editing server, in one compose file</li>
                <li>PostgreSQL 16 for everything you write</li>
                <li>Uploads on disk, or MinIO, R2, S3</li>
                <li>Your SMTP for invites and notifications</li>
              </ul>
              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
                <a
                  href={SELF_HOST_GUIDE}
                  className="font-medium text-indigo underline-offset-4 hover:underline"
                >
                  Read the self-hosting guide
                </a>
                <a
                  href={LICENSE_URL}
                  className="text-graphite-soft underline-offset-4 hover:text-graphite hover:underline"
                >
                  AGPL-3.0 license
                </a>
              </div>
            </div>
            <CopyCommand
              lines={[
                { text: `git clone ${GITHUB_URL}.git`, note: 'get the code' },
                {
                  text: 'cd radiona && cp .env.example .env',
                  note: 'set your domain and secrets in .env',
                },
                { text: 'docker compose -f docker/docker-compose.yml up -d', note: 'start it' },
              ]}
            />
          </div>
        </section>

        {/* Everything */}
        <section className="border-t border-rule bg-paper">
          <div className="mx-auto max-w-page px-5 py-24 sm:px-8">
            <h2 className="max-w-[34rem] font-display text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
              Everything in the box.
            </h2>
            <div className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {EVERYTHING.map((section) => (
                <div key={section.group}>
                  <h3 className="border-b border-rule pb-2 font-display text-[18px] font-semibold">
                    {section.group}
                  </h3>
                  <ul className="mt-3 flex flex-col gap-2 text-[15px] leading-snug text-graphite-soft">
                    {section.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Questions */}
        <section id="questions" className="scroll-mt-20 border-t border-rule bg-plaster">
          <div className="mx-auto grid max-w-page gap-10 px-5 py-24 sm:px-8 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
            <h2 className="font-display text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
              Questions agencies ask.
            </h2>
            <div className="divide-y divide-rule border-y border-rule">
              {QUESTIONS.map((item) => (
                <details key={item.q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-[19px] font-semibold tracking-[-0.01em] [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <span
                      aria-hidden
                      className="grid size-7 shrink-0 place-items-center rounded-full border border-rule text-graphite-soft transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-3 max-w-[40rem] text-[16px] leading-relaxed text-graphite-soft">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Closing */}
        <section className="border-t border-rule bg-night text-paper">
          <div className="mx-auto flex max-w-page flex-col items-start gap-8 px-5 py-20 sm:px-8 md:flex-row md:items-end md:justify-between">
            <h2 className="max-w-[36rem] font-display text-[clamp(2rem,4.4vw,3.4rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
              Bring your clients into the workshop.
            </h2>
            <a
              href={GITHUB_URL}
              className="flex shrink-0 items-center gap-2.5 rounded-xl bg-paper px-5 py-3 text-[15.5px] font-medium text-graphite transition-colors hover:bg-white"
            >
              <GitHubMark className="size-[18px]" />
              Star it, fork it, run it
            </a>
          </div>
        </section>
      </main>

      <footer className="bg-night text-[#9AA0AA]">
        <div className="mx-auto flex max-w-page flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/10 px-5 py-6 text-[13.5px] sm:px-8">
          <span>radiona is free software under AGPL-3.0.</span>
          <a href={GITHUB_URL} className="hover:text-white">
            Source code
          </a>
          <a href={SELF_HOST_GUIDE} className="hover:text-white">
            Self-hosting guide
          </a>
          <a href={`${GITHUB_URL}/issues`} className="hover:text-white">
            Report an issue
          </a>
        </div>
      </footer>
    </div>
  );
}
