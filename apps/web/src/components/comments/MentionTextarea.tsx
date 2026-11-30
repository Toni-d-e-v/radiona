'use client';

import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { encodeMentions } from '@radiona/shared';
import { Avatar, Textarea } from '@/components/ui';
import { cn } from '@/lib/cn';

export interface MentionPerson {
  id: string;
  name: string;
  avatarUrl: string | null;
}

/**
 * A textarea where "@" suggests people. The text shows `@Ana Kovač`; the form
 * submits `@[Ana Kovač](id)` in the hidden `name` field, so the server knows
 * exactly who was meant.
 */
export function MentionTextarea({
  name,
  people,
  className,
  ...props
}: Omit<React.ComponentProps<'textarea'>, 'name' | 'value' | 'defaultValue' | 'onChange'> & {
  name: string;
  people: MentionPerson[];
}) {
  const listId = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState('');
  const [picked, setPicked] = useState<{ label: string; userId: string }[]>([]);
  const [query, setQuery] = useState<{ start: number; text: string } | null>(null);
  const [active, setActive] = useState(0);
  // Where the caret goes after a pick: set in the same commit as the new text,
  // so a key pressed right away lands after the name, not at the end.
  const caretAfter = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (caretAfter.current === null || !el) return;
    el.setSelectionRange(caretAfter.current, caretAfter.current);
    caretAfter.current = null;
  }, [value]);

  // Two people with one name get told apart in the text itself.
  const labels = useMemo(() => {
    const seen = new Map<string, number>();
    return new Map(
      people.map((person) => {
        const count = (seen.get(person.name) ?? 0) + 1;
        seen.set(person.name, count);
        return [person.id, count === 1 ? person.name : `${person.name} ${count}`];
      }),
    );
  }, [people]);

  const matches = useMemo(() => {
    if (!query) return [];
    const q = query.text.toLowerCase();
    return people
      .filter((person) =>
        (labels.get(person.id) ?? person.name)
          .toLowerCase()
          .split(/\s+/)
          .some((word) => word.startsWith(q)),
      )
      .slice(0, 6);
  }, [people, labels, query]);
  const open = query !== null && matches.length > 0;

  function detect(el: HTMLTextAreaElement): void {
    const before = el.value.slice(0, el.selectionStart);
    const match = /(^|\s)@([^\s@[\]()]{0,30})$/.exec(before);
    setQuery(
      match ? { start: before.length - (match[2]?.length ?? 0) - 1, text: match[2] ?? '' } : null,
    );
    setActive(0);
  }

  function choose(person: MentionPerson): void {
    const el = ref.current;
    if (!el || !query) return;
    const label = labels.get(person.id) ?? person.name;
    const insert = `@${label} `;
    const next = value.slice(0, query.start) + insert + value.slice(el.selectionStart);
    const caret = query.start + insert.length;
    setValue(next);
    setPicked((current) =>
      current.some((p) => p.userId === person.id)
        ? current
        : [...current, { label, userId: person.id }],
    );
    setQuery(null);
    caretAfter.current = caret;
    el.focus();
  }

  return (
    <div className="relative">
      <input type="hidden" name={name} value={encodeMentions(value, picked)} />
      <Textarea
        {...props}
        ref={ref}
        value={value}
        className={className}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onChange={(event) => {
          setValue(event.target.value);
          detect(event.target);
        }}
        onClick={(event) => detect(event.currentTarget)}
        onBlur={() => window.setTimeout(() => setQuery(null), 120)}
        onKeyDown={(event) => {
          if (!open) return;
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setActive((i) => (i + step + matches.length) % matches.length);
          } else if (event.key === 'Enter' || event.key === 'Tab') {
            const person = matches[active];
            if (!person) return;
            event.preventDefault();
            choose(person);
          } else if (event.key === 'Escape') {
            event.preventDefault();
            setQuery(null);
          }
        }}
      />
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="People to mention"
          className="absolute left-0 top-full z-30 mt-1 w-64 overflow-hidden rounded-lg border border-line bg-surface-raised py-1 shadow-pop"
        >
          {matches.map((person, index) => (
            <li
              key={person.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // Keep focus in the textarea: choose on press, before blur.
              onMouseDown={(event) => {
                event.preventDefault();
                choose(person);
              }}
              onMouseEnter={() => setActive(index)}
              className={cn(
                'flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-ui text-ink',
                index === active && 'bg-surface-sunken',
              )}
            >
              <Avatar name={person.name} src={person.avatarUrl} size="sm" />
              <span className="truncate">{labels.get(person.id) ?? person.name}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
