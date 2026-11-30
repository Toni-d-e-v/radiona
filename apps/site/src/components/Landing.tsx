import { Closing } from './Closing';
import { Everything } from './Everything';
import { Faq } from './Faq';
import { FeatureTour } from './FeatureTour';
import { LiveWorkspace } from './LiveWorkspace';
import { SelfHost } from './SelfHost';
import { GitHubMark, SiteFooter, SiteHeader } from './SiteChrome';
import { VisibilityLadder } from './VisibilityLadder';
import { DEMO_URL, GITHUB_URL } from '@/lib';
import type { Copy } from '@/copy';

const H2 =
  'font-display text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.02] tracking-[-0.03em]';
const LEAD = 'mt-4 max-w-[38rem] text-[17px] leading-relaxed text-graphite-soft';

/** The landing page, in whichever language `copy` speaks. */
export function Landing({ copy }: { copy: Copy }) {
  return (
    <div id="top" lang={copy.lang} className="overflow-x-clip">
      <SiteHeader copy={copy} />

      <main>
        <section className="pegboard relative">
          <div className="mx-auto max-w-page px-5 pb-20 pt-12 sm:px-8 sm:pt-16">
            <div className="max-w-[44rem]">
              <h1 className="font-display text-[clamp(2.6rem,5.6vw,4.4rem)] font-semibold leading-[0.98] tracking-[-0.035em]">
                {copy.hero.title}
              </h1>
              <p className="mt-5 max-w-[36rem] text-[clamp(1.05rem,1.6vw,1.2rem)] leading-relaxed text-graphite-soft">
                {copy.hero.lead}
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href={GITHUB_URL}
                  className="flex items-center gap-2.5 rounded-xl bg-indigo px-5 py-3 text-[15.5px] font-medium text-white shadow-[0_10px_24px_-12px_theme(colors.indigo.DEFAULT)] transition-colors hover:bg-indigo-deep"
                >
                  <GitHubMark className="size-[18px]" />
                  {copy.hero.github}
                </a>
                {DEMO_URL ? (
                  <a
                    href={DEMO_URL}
                    className="rounded-xl border border-rule bg-paper px-5 py-3 text-[15.5px] font-medium transition-colors hover:border-graphite-faint"
                  >
                    {copy.hero.demo}
                  </a>
                ) : null}
                <a
                  href="#self-host"
                  className="px-2 py-3 text-[15.5px] font-medium text-graphite-soft underline-offset-4 hover:text-graphite hover:underline"
                >
                  {copy.hero.selfHost}
                </a>
              </div>
            </div>
            <div className="relative mt-10 sm:mt-12">
              <LiveWorkspace label={copy.hero.windowLabel} />
            </div>
            <p className="mt-4 text-[13.5px] text-graphite-faint">{copy.hero.caption}</p>
          </div>
        </section>

        <section id="tour" className="scroll-mt-20 border-t border-rule bg-plaster">
          <div className="mx-auto max-w-page px-5 py-24 sm:px-8">
            <h2 className={`max-w-[32rem] ${H2}`}>{copy.tour.title}</h2>
            <p className={LEAD}>{copy.tour.lead}</p>
            <div className="mt-14">
              <FeatureTour copy={copy.tour} />
            </div>
          </div>
        </section>

        <section id="visibility" className="scroll-mt-20 border-t border-rule bg-paper">
          <div className="mx-auto max-w-page px-5 py-24 sm:px-8">
            <h2 className={`max-w-[34rem] ${H2}`}>{copy.ladder.title}</h2>
            <p className={LEAD}>{copy.ladder.lead}</p>
            <div className="mt-14">
              <VisibilityLadder copy={copy.ladder} />
            </div>
          </div>
        </section>

        <section id="self-host" className="scroll-mt-20 border-t border-rule bg-plaster">
          <div className="mx-auto max-w-page px-5 py-24 sm:px-8">
            <h2 className={`max-w-[34rem] ${H2}`}>{copy.selfHost.title}</h2>
            <p className={LEAD}>{copy.selfHost.lead}</p>
            <div className="mt-14">
              <SelfHost copy={copy.selfHost} />
            </div>
          </div>
        </section>

        <section className="border-t border-rule bg-paper">
          <div className="mx-auto max-w-page px-5 py-24 sm:px-8">
            <h2 className={`max-w-[34rem] ${H2}`}>{copy.everything.title}</h2>
            <div className="mt-12">
              <Everything copy={copy.everything} />
            </div>
          </div>
        </section>

        <section id="questions" className="scroll-mt-20 border-t border-rule bg-plaster">
          <div className="mx-auto max-w-page px-5 py-24 sm:px-8">
            <Faq copy={copy.faq} />
          </div>
        </section>

        <section className="border-t border-rule bg-night text-paper">
          <Closing copy={copy.closing} />
        </section>
      </main>

      <SiteFooter copy={copy} />
    </div>
  );
}
