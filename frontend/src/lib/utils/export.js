import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function exportRowsToCsv(filename, headers, rows) {
  const escape = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportTableToPdf(filename, title, headers, rows) {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text(`MEDVERIFY — ${title}`, 14, 18);
  doc.setFontSize(9);
  doc.text(`Generated: ${new Date().toISOString()}`, 14, 25);
  autoTable(doc, {
    startY: 30,
    head: [headers],
    body: rows
  });
  doc.save(filename);
}
