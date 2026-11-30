'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

/** A terminal block whose commands copy in one click. */
export function CopyCommand({ lines }: { lines: { text: string; note?: string }[] }) {
  const [copied, setCopied] = useState(false);
  const commands = lines.map((line) => line.text).join('\n');

  return (
    <div className="overflow-hidden rounded-[14px] bg-night text-[13.5px] text-[#D9DCE1] shadow-[0_30px_60px_-35px_rgba(28,31,37,0.6)]">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-[12px] text-[#8B919B]">
        <span>Your server</span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(commands).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1800);
            });
          }}
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[#C7CBD2] transition-colors hover:bg-white/10 hover:text-white"
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied ? 'Copied' : 'Copy commands'}
        </button>
      </div>
      <pre className="overflow-x-auto px-5 py-4 font-mono leading-[1.9]">
        {lines.map((line) => (
          <div key={line.text}>
            {line.note ? <span className="block text-[#7D8390]"># {line.note}</span> : null}
            <span className="select-none text-[#8B83FF]">$ </span>
            {line.text}
          </div>
        ))}
      </pre>
    </div>
  );
}
