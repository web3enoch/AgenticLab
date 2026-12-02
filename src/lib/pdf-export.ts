import { jsPDF } from 'jspdf';
import { formatValue, type ChartTrace, type SummaryStats } from './plot';

export async function buildPDF(
  trace: ChartTrace,
  stats: SummaryStats,
  script: string,
  report: string,
  chartSvgEl: SVGSVGElement,
): Promise<Blob> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 15;
  let y = 20;

  // ── Title ──────────────────────────────────────────────────────────────────
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  const titleLines = doc.splitTextToSize(trace.title || 'AgenticLab Experiment', pageW - margin * 2);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 7;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100);
  doc.text(`Generated: ${new Date().toISOString().slice(0, 10)}`, margin, y);
  doc.setTextColor(0);
  y += 8;

  // ── Chart ──────────────────────────────────────────────────────────────────
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      // Fill white background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const svgData = new XMLSerializer().serializeToString(chartSvgEl);
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);

      await new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);
          resolve();
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error('Failed to render chart SVG'));
        };
        img.src = url;
      });

      const imgData = canvas.toDataURL('image/png');
      const imgW = pageW - margin * 2;
      const imgH = imgW * (canvas.height / canvas.width);
      doc.addImage(imgData, 'PNG', margin, y, imgW, imgH);
      y += imgH + 5;
    }
  } catch (e) {
    console.warn('Chart image failed to render in PDF:', e);
    doc.setFontSize(9);
    doc.setTextColor(150);
    doc.text('[Chart image unavailable]', margin, y);
    doc.setTextColor(0);
    y += 6;
  }

  // ── Summary stats ──────────────────────────────────────────────────────────
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  const statsLine = `Y range: ${formatValue(stats.min)} to ${formatValue(stats.max)}  |  ${trace.x.length} data points`;
  doc.text(statsLine, margin, y);
  y += 7;

  // ── Script ─────────────────────────────────────────────────────────────────
  doc.setFontSize(8);
  doc.setFont('courier', 'normal');
  const scriptLines = doc.splitTextToSize(script, pageW - margin * 2);

  // Check if we need a new page
  if (y + scriptLines.length * 3.5 > doc.internal.pageSize.getHeight() - margin) {
    doc.addPage();
    y = 20;
  }

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('Executed Script', margin, y);
  y += 5;

  doc.setFontSize(7.5);
  doc.setFont('courier', 'normal');
  for (const line of scriptLines) {
    if (y + 3.5 > doc.internal.pageSize.getHeight() - margin) {
      doc.addPage();
      y = 20;
    }
    doc.text(line, margin, y);
    y += 3.5;
  }
  y += 6;

  // ── Lab report ─────────────────────────────────────────────────────────────
  if (y > doc.internal.pageSize.getHeight() - 60) {
    doc.addPage();
    y = 20;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Lab Report', margin, y);
  y += 7;

  if (!report) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text('Explanation unavailable — chart and script are preserved.', margin, y);
    doc.setTextColor(0);
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const reportLines = doc.splitTextToSize(report.replace(/\*\*/g, ''), pageW - margin * 2);

    // Split into pages if needed
    const lineH = 5;
    for (const line of reportLines) {
      if (y + lineH > doc.internal.pageSize.getHeight() - margin) {
        doc.addPage();
        y = 20;
      }
      doc.text(line, margin, y);
      y += lineH;
    }
  }

  return doc.output('blob');
}
