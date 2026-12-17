import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { DonationRow } from './supabase';

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function downloadA4ReceiptPdf(donation: DonationRow): Promise<void> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const emerald = rgb(14 / 255, 77 / 255, 53 / 255);
  const ocean = rgb(11 / 255, 79 / 255, 122 / 255);
  const saffron = rgb(224 / 255, 100 / 255, 25 / 255);
  const dark = rgb(15 / 255, 23 / 255, 20 / 255);
  const muted = rgb(82 / 255, 92 / 255, 88 / 255);
  const rule = rgb(215 / 255, 222 / 255, 226 / 255);
  const lightBox = rgb(247 / 255, 248 / 255, 250 / 255);

  const { width, height } = page.getSize();
  const receiptNumber =
    donation.receipt_number ||
    `JGT-${new Date().getFullYear()}-${donation.id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;

  page.drawRectangle({
    x: 34,
    y: 34,
    width: width - 68,
    height: height - 68,
    borderColor: rule,
    borderWidth: 1.2,
  });

  page.drawRectangle({
    x: 34,
    y: height - 42,
    width: (width - 68) / 3,
    height: 8,
    color: saffron,
  });
  page.drawRectangle({
    x: 34 + (width - 68) / 3,
    y: height - 42,
    width: (width - 68) / 3,
    height: 8,
    color: emerald,
  });
  page.drawRectangle({
    x: 34 + (2 * (width - 68)) / 3,
    y: height - 42,
    width: (width - 68) / 3,
    height: 8,
    color: ocean,
  });

  let y = height - 86;
  page.drawText('JAGATI FOUNDATION', {
    x: 56,
    y,
    size: 22,
    font: fontBold,
    color: emerald,
  });

  y -= 18;
  page.drawText(
    'Joint Action For Growth And Transformative Initiatives (Public Charitable Trust)',
    { x: 56, y, size: 9.5, font: fontRegular, color: muted }
  );

  y -= 14;
  page.drawText(
    'G/L-36, First Floor, V.S.S. Nagar, Bhubaneswar - 751007, Odisha | contact@jagatifoundation.org',
    { x: 56, y, size: 8.5, font: fontRegular, color: muted }
  );

  y -= 22;
  page.drawLine({
    start: { x: 56, y },
    end: { x: width - 56, y },
    thickness: 1,
    color: rule,
  });

  y -= 34;
  page.drawText('CONTRIBUTION APPRECIATION RECEIPT', {
    x: 56,
    y,
    size: 14,
    font: fontBold,
    color: dark,
  });

  const issuedDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  page.drawText(`Receipt No: ${receiptNumber}`, {
    x: width - 220,
    y: y + 4,
    size: 10,
    font: fontBold,
    color: ocean,
  });
  page.drawText(`Issued On: ${issuedDate}`, {
    x: width - 220,
    y: y - 11,
    size: 9,
    font: fontRegular,
    color: muted,
  });

  y -= 40;
  const donorDisplayName = donation.donor_name || 'Valued Supporter';
  const ackText = `With sincere gratitude, JAGATI Foundation acknowledges the generous contribution received from ${donorDisplayName} in support of our grassroots community development mission.`;
  for (const line of wrapLines(ackText, 78)) {
    page.drawText(line, { x: 56, y, size: 11, font: fontRegular, color: dark });
    y -= 17;
  }

  y -= 16;
  const boxTop = y;
  const rows: Array<[string, string]> = [
    ['Donor Name', donorDisplayName],
    ['Address', donation.donor_address || 'Not provided'],
    ['Email Address', donation.donor_email || 'Not provided'],
  ];
  if (donation.donor_phone) {
    rows.push(['Contact Number', donation.donor_phone]);
  }
  if (donation.donor_pan) {
    rows.push(['Donor PAN (80G Ref)', donation.donor_pan]);
  }
  rows.push(
    ['Contribution Amount', `INR ${Number(donation.amount).toLocaleString('en-IN')}.00`],
    ['Designated Impact Area', donation.impact_area],
    ['Transaction / UTR ID', donation.utr_number],
    ['Payment Date', donation.payment_date],
    ['Verification Status', 'Confirmed by JAGATI Foundation']
  );

  const rowHeight = 28;
  const boxHeight = rows.length * rowHeight + 16;
  page.drawRectangle({
    x: 56,
    y: boxTop - boxHeight,
    width: width - 112,
    height: boxHeight,
    color: lightBox,
    borderColor: rule,
    borderWidth: 1,
  });

  let rowY = boxTop - 22;
  for (const [label, value] of rows) {
    page.drawText(label.toUpperCase(), {
      x: 72,
      y: rowY,
      size: 8.5,
      font: fontBold,
      color: muted,
    });
    const valueLines = wrapLines(value, 54);
    page.drawText(valueLines[0] ?? '', {
      x: 235,
      y: rowY,
      size: 10.5,
      font:
        label === 'Contribution Amount' || label === 'Transaction / UTR ID'
          ? fontBold
          : fontRegular,
      color: label === 'Contribution Amount' ? emerald : dark,
    });
    rowY -= rowHeight;
  }

  y = boxTop - boxHeight - 36;
  page.drawRectangle({
    x: 56,
    y: y - 54,
    width: width - 112,
    height: 68,
    borderColor: saffron,
    borderWidth: 0.8,
  });

  const thanksMsg =
    'Your generosity directly strengthens rural livelihoods, climate resilience, nutrition, women empowerment, and inclusive grassroots institutions across India. Thank you for standing with JAGATI Foundation.';
  let ty = y - 6;
  for (const line of wrapLines(thanksMsg, 76)) {
    page.drawText(line, { x: 70, y: ty, size: 9.8, font: fontRegular, color: dark });
    ty -= 15;
  }

  page.drawLine({
    start: { x: 56, y: 112 },
    end: { x: width - 56, y: 112 },
    thickness: 0.8,
    color: rule,
  });

  page.drawText('Authorized Signatory // JAGATI Foundation', {
    x: width - 255,
    y: 92,
    size: 9.5,
    font: fontBold,
    color: dark,
  });
  page.drawText('System-verified digital receipt | www.jagatifoundation.org', {
    x: 56,
    y: 66,
    size: 8.5,
    font: fontRegular,
    color: muted,
  });

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `JAGATI-Receipt-${receiptNumber}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
