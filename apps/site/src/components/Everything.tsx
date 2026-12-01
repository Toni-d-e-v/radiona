import { Check, CircleDollarSign, Code2, FileText, ListChecks, Server, Users } from 'lucide-react';
import { cn } from '@/lib';
import type { Copy } from '@/copy';

/** Look of each group by position, sized by how much each holds. */
const LOOK: { Icon: typeof FileText; span: string; tone: string }[] = [
  { Icon: FileText, span: 'lg:col-span-6', tone: 'bg-indigo text-white' },
  { Icon: Users, span: 'lg:col-span-6', tone: 'bg-marko text-white' },
  { Icon: ListChecks, span: 'lg:col-span-4', tone: 'bg-ana text-night' },
  { Icon: CircleDollarSign, span: 'lg:col-span-4', tone: 'bg-client text-white' },
  { Icon: Server, span: 'lg:col-span-4', tone: 'bg-graphite text-white' },
  { Icon: Code2, span: 'lg:col-span-12', tone: 'bg-night text-white' },
];

/** The full feature list, grouped into tiles sized by how much is in them. */
export function Everything({ copy }: { copy: Copy['everything'] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:gap-5">
      {copy.groups.map((section, index) => {
        const look = LOOK[index] ?? LOOK[0]!;
        return (
          <section
            key={section.group}
            aria-labelledby={`box-${index}`}
            className={cn('rounded-[18px] border border-rule bg-plaster/60 p-6', look.span)}
          >
            <h3
              id={`box-${index}`}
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
