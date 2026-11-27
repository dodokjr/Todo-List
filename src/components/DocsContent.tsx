import type { ReactNode } from 'react';

// Pengurai Markdown kecil untuk halaman /docs: judul (#, ##, ###), paragraf,
// daftar bernomor/berpoin, tabel, dan teks tebal. Tanpa dependensi tambahan.
export type Block =
  | { t: 'h1' | 'h2' | 'h3'; text: string; id: string }
  | { t: 'p'; text: string }
  | { t: 'ol' | 'ul'; items: string[] }
  | { t: 'table'; head: string[]; rows: string[][] };

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

export function parseDocs(md: string): Block[] {
  const lines = md.replace(/\r/g, '').split('\n');
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    const h = /^(#{1,3})\s+(.*)$/.exec(l);
    if (h) {
      const text = h[2].trim();
      const num = /^(\d+)\./.exec(text);
      out.push({ t: (['h1', 'h2', 'h3'] as const)[h[1].length - 1], text, id: num ? `bagian-${num[1]}` : slug(text) });
      i++; continue;
    }
    if (l.trim().startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(cells(lines[i])); i++; }
      out.push({ t: 'table', head: rows[0], rows: rows.slice(2) });
      continue;
    }
    if (/^\d+\.\s/.test(l)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) { items.push(lines[i].replace(/^\d+\.\s/, '')); i++; }
      out.push({ t: 'ol', items }); continue;
    }
    if (/^-\s/.test(l)) {
      const items: string[] = [];
      while (i < lines.length && /^-\s/.test(lines[i])) { items.push(lines[i].replace(/^-\s/, '')); i++; }
      out.push({ t: 'ul', items }); continue;
    }
    const p: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|\||\d+\.\s|-\s)/.test(lines[i])) { p.push(lines[i].trim()); i++; }
    out.push({ t: 'p', text: p.join(' ') });
  }
  return out;
}

const inline = (s: string): ReactNode[] =>
  s.split(/(\*\*[^*]+\*\*)/).map((x, n) =>
    x.startsWith('**') && x.endsWith('**') ? <strong key={n} className="font-semibold text-ink">{x.slice(2, -2)}</strong> : x,
  );

export default function DocsContent({ blocks }: { blocks: Block[] }) {
  let firstH2 = true;
  return (
    <div className="space-y-4">
      {blocks.map((b, n) => {
        switch (b.t) {
          case 'h2': {
            const first = firstH2; firstH2 = false;
            return (
              <h2 key={n} id={b.id} className={`scroll-mt-24 font-display text-3xl font-semibold tracking-tight ${first ? 'pt-2' : 'mt-14 border-t border-ink/10 pt-10'}`}>
                {b.text}
              </h2>
            );
          }
          case 'h3':
            return <h3 key={n} id={b.id} className="scroll-mt-24 pt-6 font-display text-xl font-semibold tracking-tight">{b.text}</h3>;
          case 'p':
            return <p key={n} className="max-w-[68ch] leading-relaxed text-ink/80">{inline(b.text)}</p>;
          case 'ol':
            return (
              <ol key={n} className="max-w-[68ch] list-decimal space-y-2 pl-6 leading-relaxed text-ink/80 marker:font-medium marker:text-moss">
                {b.items.map((x, k) => <li key={k} className="pl-1">{inline(x)}</li>)}
              </ol>
            );
          case 'ul':
            return (
              <ul key={n} className="max-w-[68ch] list-disc space-y-2 pl-6 leading-relaxed text-ink/80 marker:text-moss">
                {b.items.map((x, k) => <li key={k} className="pl-1">{inline(x)}</li>)}
              </ul>
            );
          case 'table':
            return (
              <div key={n} className="overflow-x-auto rounded-xl border border-ink/10">
                <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                  <thead className="bg-ink/5">
                    <tr>{b.head.map((c, k) => <th key={k} scope="col" className="px-4 py-2.5 font-medium text-ink">{inline(c)}</th>)}</tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r, k) => (
                      <tr key={k} className="border-t border-ink/10 align-top">
                        {r.map((c, j) => <td key={j} className={`px-4 py-2.5 leading-relaxed ${j === 0 ? 'font-medium text-ink' : 'text-ink/75'}`}>{inline(c)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
