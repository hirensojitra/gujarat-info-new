import * as XLSX from 'xlsx';

export type ExportRow = Record<string, string | number>;

/** A safe file name from a title: letters (any script), digits, - and _ only. */
export function fileName(title: string, ext: string): string {
  const base = String(title || 'export')
    .replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 80) || 'export';
  return `${base}.${ext}`;
}

/** Downloads the rows as an Excel file. Every value is stored as text or a number, never a formula. */
export function exportExcel(title: string, headers: string[], rows: ExportRow[]): void {
  const sheet = XLSX.utils.json_to_sheet(
    rows.map((r) => Object.fromEntries(headers.map((h) => [h, r[h] ?? '']))),
    { header: headers }
  );
  // Columns wide enough to read (up to 50 characters).
  sheet['!cols'] = headers.map((h) => ({
    wch: Math.min(50, Math.max(h.length, ...rows.slice(0, 200).map((r) => String(r[h] ?? '').length)) + 2),
  }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Data');
  XLSX.writeFile(book, fileName(title, 'xlsx'));
}

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

/**
 * Prints a table with the browser, so the reader can print it or "Save as PDF".
 * The browser lays out Gujarati correctly (jsPDF could not join its letters).
 * Uses a hidden frame on this page, so no pop-up blocker gets in the way.
 */
export function printTable(title: string, subtitle: string, headers: string[], rows: ExportRow[]): void {
  const font = new URL('/assets/fonts/Noto_Sans_Gujarati/NotoSansGujarati-Regular.ttf', location.origin).href;
  const bold = new URL('/assets/fonts/Noto_Sans_Gujarati/NotoSansGujarati-SemiBold.ttf', location.origin).href;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
  @font-face { font-family: 'Noto Sans Gujarati'; src: url('${font}') format('truetype'); font-weight: 400; }
  @font-face { font-family: 'Noto Sans Gujarati'; src: url('${bold}') format('truetype'); font-weight: 600; }
  @page { size: A4 landscape; margin: 12mm; }
  body { font-family: 'Noto Sans Gujarati', system-ui, sans-serif; color: #191919; margin: 0; }
  h1 { font-size: 16pt; margin: 0 0 2mm; font-weight: 600; }
  p { margin: 0 0 4mm; color: #555; font-size: 9pt; }
  table { width: 100%; border-collapse: collapse; font-size: 8.5pt; }
  th, td { border: 0.5pt solid #bbb; padding: 1.5mm 2mm; text-align: left; vertical-align: top; word-break: break-word; }
  th { background: #f0f2f5; font-weight: 600; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; }
</style></head><body>
<h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p>
<table><thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
<tbody>${rows.map((r) => `<tr>${headers.map((h) => `<td>${escapeHtml(r[h])}</td>`).join('')}</tr>`).join('')}</tbody></table>
</body></html>`;

  document.getElementById('track-print-frame')?.remove();
  const frame = document.createElement('iframe');
  frame.id = 'track-print-frame';
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(html);
  doc.close();
  const win = frame.contentWindow!;
  // Print once the Gujarati font has loaded (or after 3 seconds at most).
  const go = () => {
    win.focus();
    win.print();
  };
  const fonts = (doc as any).fonts;
  if (fonts?.load) {
    Promise.race([
      Promise.all([fonts.load("400 12px 'Noto Sans Gujarati'", 'ગ'), fonts.load("600 12px 'Noto Sans Gujarati'", 'ગ')]),
      new Promise((r) => setTimeout(r, 3000)),
    ]).then(go, go);
  } else {
    setTimeout(go, 500);
  }
}

/** "24 Dec 2026, 10:05 AM" in the reader's time. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
}

export function formatDay(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
