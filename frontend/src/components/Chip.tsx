import type { ReactNode } from 'react';

export default function Chip({ tone = '', children }: { tone?: 'ok' | 'warn' | 'bad' | ''; children: ReactNode }) {
  return <span className={`chip ${tone}`}>{children}</span>;
}