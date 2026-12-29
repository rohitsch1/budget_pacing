/**
 * Rows the user is still filling in (bills, loans, routine costs, other income). Half-finished rows stay on
 * the screen only: the plan receives complete ones, and `missing` says what still needs an answer.
 */
import { useState } from 'react';

import { newId } from '@/store';

export interface Item {
  id: string;
  name: string;
  amount: number | null;
  /** null = not chosen yet */
  dueDay: number | null;
}
export type Complete<T extends Item> = T & { amount: number; dueDay: number };

export function itemProblem(x: Item, needDue: boolean): string | null {
  if (!x.name.trim()) return 'Give it a name';
  if (!x.amount) return `Enter the amount for ${x.name.trim()}`;
  if (needDue && !x.dueDay) return `Pick the day for ${x.name.trim()}`;
  return null;
}

export function useItems<T extends Item>(initial: () => T[], needDue: boolean, commit: (rows: Complete<T>[]) => void) {
  const [rows, setRows] = useState<T[]>(initial);
  const [open, setOpen] = useState<string | null>(null);

  const save = (next: T[]) => {
    setRows(next);
    commit(
      next
        .filter((x) => !itemProblem(x, needDue))
        .map((x) => ({ ...x, name: x.name.trim(), amount: x.amount ?? 0, dueDay: x.dueDay ?? 1 })),
    );
  };
  const bad = rows.find((x) => itemProblem(x, needDue));
  return {
    rows,
    open,
    setOpen,
    save,
    patch: (id: string, p: Partial<T>) => save(rows.map((x) => (x.id === id ? { ...x, ...p } : x))),
    remove: (id: string) => {
      save(rows.filter((x) => x.id !== id));
      setOpen(null);
    },
    add: (row: Omit<T, 'id'>, prefix: string) => {
      const r = { ...row, id: newId(prefix) } as T;
      save([...rows, r]);
      setOpen(r.id);
    },
    missing: bad ? itemProblem(bad, needDue) : null,
    total: rows.reduce((a, x) => a + (itemProblem(x, needDue) ? 0 : (x.amount ?? 0)), 0),
  };
}
