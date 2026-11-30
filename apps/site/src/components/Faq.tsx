import { DEMO_URL } from '@/lib';
import type { Copy } from '@/copy';

/** Questions as cards you open, beside a way to just try it. */
export function Faq({ copy }: { copy: Copy['faq'] }) {
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-14">
      <div className="flex flex-col gap-6">
        <h2 className="font-display text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
          {copy.title}
        </h2>
        <div className="rounded-[18px] border border-rule bg-paper p-6">
          <p className="text-[15.5px] leading-relaxed text-graphite-soft">{copy.aside}</p>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[15px] font-medium">
            {DEMO_URL ? (
              <a href={DEMO_URL} className="text-indigo underline-offset-4 hover:underline">
                {copy.asideDemo}
              </a>
            ) : null}
            <a
              href="/docs"
              className="text-graphite-soft underline-offset-4 hover:text-graphite hover:underline"
            >
              {copy.asideDocs}
            </a>
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        {copy.items.map((item) => (
          <details
            key={item.q}
            className="group rounded-[16px] border border-rule bg-paper px-6 py-5 transition-shadow open:shadow-[0_18px_40px_-30px_rgba(28,31,37,0.45)] [&[open]]:border-indigo/30"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-[18.5px] font-semibold tracking-[-0.01em] [&::-webkit-details-marker]:hidden">
              {item.q}
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-full bg-plaster text-[18px] text-graphite-soft transition-[transform,background-color,color] group-open:rotate-45 group-open:bg-indigo group-open:text-white"
              >
                +
              </span>
            </summary>
            <p className="mt-3 max-w-[42rem] text-[16px] leading-relaxed text-graphite-soft">
              {item.a}
            </p>
          </details>
        ))}
      </div>
    </div>
  );
}
