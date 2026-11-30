import { Everything } from '@/components/Everything';
import { FeatureTour } from '@/components/FeatureTour';
import { SelfHost } from '@/components/SelfHost';
import { VisibilityLadder } from '@/components/VisibilityLadder';
import { LiveWorkspace } from '@/components/LiveWorkspace';
import { GitHubMark, SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { DEMO_URL, GITHUB_URL } from '@/lib';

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
      <SiteHeader />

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
                {DEMO_URL ? (
                  <a
                    href={DEMO_URL}
                    className="rounded-xl border border-rule bg-paper px-5 py-3 text-[15.5px] font-medium transition-colors hover:border-graphite-faint"
                  >
                    Try the live demo
                  </a>
                ) : null}
                <a
                  href="#self-host"
                  className="px-2 py-3 text-[15.5px] font-medium text-graphite-soft underline-offset-4 hover:text-graphite hover:underline"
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
          <div className="mx-auto max-w-page px-5 py-24 sm:px-8">
            <h2 className="max-w-[34rem] font-display text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
              Four steps from private to public.
            </h2>
            <p className="mt-4 max-w-[38rem] text-[17px] leading-relaxed text-graphite-soft">
              Everything you make starts with your team. Move it one step at a time when the client
              should see it, or when the whole world should.
            </p>
            <div className="mt-14">
              <VisibilityLadder />
            </div>
          </div>
        </section>

        {/* Self-host */}
        <section id="self-host" className="scroll-mt-20 border-t border-rule bg-plaster">
          <div className="mx-auto max-w-page px-5 py-24 sm:px-8">
            <h2 className="max-w-[34rem] font-display text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
              Free for every agency. Yours to run.
            </h2>
            <p className="mt-4 max-w-[38rem] text-[17px] leading-relaxed text-graphite-soft">
              Three commands on any machine with Docker and about 2 GB of memory. Your clients,
              documents and invoices never leave it.
            </p>
            <div className="mt-14">
              <SelfHost />
            </div>
          </div>
        </section>

        {/* Everything */}
        <section className="border-t border-rule bg-paper">
          <div className="mx-auto max-w-page px-5 py-24 sm:px-8">
            <h2 className="max-w-[34rem] font-display text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
              Everything in the box.
            </h2>
            <div className="mt-12">
              <Everything />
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

      <SiteFooter />
    </div>
  );
}
