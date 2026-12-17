import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { DonationRow } from './supabase';

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!word) continue;
    if ((current + ' ' + word).trim().length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : ['—'];
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitsToWords(n: number): string {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
}

function threeDigitsToWords(n: number): string {
  if (n === 0) return '';
  if (n < 100) return twoDigitsToWords(n);
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  return `${ONES[hundreds]} Hundred${rem ? ` ${twoDigitsToWords(rem)}` : ''}`;
}

function amountToIndianWords(amount: number): string {
  const num = Math.floor(Math.abs(amount));
  if (num === 0) return 'Rupees Zero Only';
  const parts: string[] = [];
  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const rest = num % 1000;

  if (crore) parts.push(`${threeDigitsToWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (rest) parts.push(threeDigitsToWords(rest));

  return `Rupees ${parts.join(' ')} Only`;
}

export async function downloadA4ReceiptPdf(donation: DonationRow): Promise<void> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);

  const serifRegular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const monoBold = await pdfDoc.embedFont(StandardFonts.CourierBold);

  let logoImage: Awaited<ReturnType<typeof pdfDoc.embedJpg>> | null = null;
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}images/brand/jagati-logo.jpg`);
    if (res.ok) {
      const buf = await res.arrayBuffer();
      logoImage = await pdfDoc.embedJpg(buf);
    }
  } catch {
    logoImage = null;
  }

  const emerald = rgb(14 / 255, 77 / 255, 53 / 255);
  const ocean = rgb(11 / 255, 79 / 255, 122 / 255);
  const saffron = rgb(214 / 255, 92 / 255, 22 / 255);
  const ink = rgb(20 / 255, 26 / 255, 24 / 255);
  const muted = rgb(88 / 255, 96 / 255, 92 / 255);
  const borderColor = rgb(200 / 255, 208 / 255, 212 / 255);
  const tintBg = rgb(247 / 255, 248 / 255, 246 / 255);
  const altRowBg = rgb(251 / 255, 251 / 255, 250 / 255);

  const { width, height } = page.getSize();
  const receiptNumber =
    donation.receipt_number ||
    `JGT-${new Date().getFullYear()}-${donation.id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;

  // Double Architectural Border
  page.drawRectangle({
    x: 28,
    y: 28,
    width: width - 56,
    height: height - 56,
    borderColor: emerald,
    borderWidth: 1.6,
  });
  page.drawRectangle({
    x: 34,
    y: 34,
    width: width - 68,
    height: height - 68,
    borderColor: borderColor,
    borderWidth: 0.7,
  });

  // Top formal accent bar
  const barWidth = (width - 68) / 3;
  page.drawRectangle({ x: 34, y: height - 40, width: barWidth, height: 6, color: saffron });
  page.drawRectangle({ x: 34 + barWidth, y: height - 40, width: barWidth, height: 6, color: emerald });
  page.drawRectangle({ x: 34 + barWidth * 2, y: height - 40, width: barWidth, height: 6, color: ocean });

  if (logoImage) {
    const logoDrawW = 114;
    const logoDrawH = (logoImage.height / logoImage.width) * logoDrawW;
    const logoBoxY = height - 64 - logoDrawH;
    page.drawRectangle({
      x: 50,
      y: logoBoxY - 4,
      width: logoDrawW + 8,
      height: logoDrawH + 8,
      color: rgb(1, 1, 1),
      borderColor: borderColor,
      borderWidth: 0.7,
    });
    page.drawImage(logoImage, {
      x: 54,
      y: logoBoxY,
      width: logoDrawW,
      height: logoDrawH,
    });
  }

  const headX = logoImage ? 182 : 50;
  page.drawText('JAGATI FOUNDATION', {
    x: headX,
    y: height - 74,
    size: 20,
    font: serifBold,
    color: emerald,
  });
  page.drawText('Joint Action For Growth And Transformative Initiatives', {
    x: headX,
    y: height - 90,
    size: 10,
    font: serifItalic,
    color: ink,
  });
  page.drawText('Public Charitable Trust · Regd. Office: G/L-36, First Floor, V.S.S. Nagar', {
    x: headX,
    y: height - 104,
    size: 8.6,
    font: serifRegular,
    color: muted,
  });
  page.drawText('Bhubaneswar - 751007, Odisha, India  |  contact@jagatifoundation.org  |  +91 7008756629', {
    x: headX,
    y: height - 116,
    size: 8.4,
    font: serifRegular,
    color: ocean,
  });

  const divY = height - 134;
  page.drawLine({ start: { x: 50, y: divY }, end: { x: width - 50, y: divY }, thickness: 1.2, color: emerald });
  page.drawLine({ start: { x: 50, y: divY - 3 }, end: { x: width - 50, y: divY - 3 }, thickness: 0.6, color: saffron });

  const bannerY = height - 178;
  page.drawRectangle({
    x: 50,
    y: bannerY,
    width: width - 100,
    height: 30,
    color: tintBg,
    borderColor: borderColor,
    borderWidth: 0.8,
  });
  const docTitle = 'OFFICIAL CONTRIBUTION RECEIPT';
  const titleWidth = serifBold.widthOfTextAtSize(docTitle, 13);
  page.drawText(docTitle, {
    x: (width - titleWidth) / 2,
    y: bannerY + 10,
    size: 13,
    font: serifBold,
    color: ink,
  });

  const issuedDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const metaY1 = bannerY - 22;
  const metaY2 = bannerY - 38;

  page.drawText('RECEIPT NO.:', { x: 50, y: metaY1, size: 9, font: serifBold, color: muted });
  page.drawText(receiptNumber, { x: 125, y: metaY1, size: 10, font: monoBold, color: ocean });
  page.drawText('DATE OF ISSUE:', { x: 355, y: metaY1, size: 9, font: serifBold, color: muted });
  page.drawText(issuedDate, { x: 440, y: metaY1, size: 9.5, font: serifBold, color: ink });

  page.drawText('PAYMENT MODE:', { x: 50, y: metaY2, size: 9, font: serifBold, color: muted });
  page.drawText('UPI / Digital Bank Transfer', { x: 135, y: metaY2, size: 9.5, font: serifRegular, color: ink });
  page.drawText('PAYMENT DATE:', { x: 355, y: metaY2, size: 9, font: serifBold, color: muted });
  page.drawText(donation.payment_date, { x: 440, y: metaY2, size: 9.5, font: serifBold, color: ink });

  let y = metaY2 - 28;
  const donorDisplayName = donation.donor_name || 'Valued Supporter';
  const amountWords = amountToIndianWords(Number(donation.amount));
  const formattedAmt = Number(donation.amount).toLocaleString('en-IN');

  const openingStmt = `Received with sincere gratitude from ${donorDisplayName}, the sum of INR ${formattedAmt}.00 (${amountWords}) as a voluntary contribution in support of JAGATI Foundation's social development programmes.`;
  for (const line of wrapLines(openingStmt, 84)) {
    page.drawText(line, { x: 50, y, size: 10.8, font: serifRegular, color: ink });
    y -= 16;
  }

  y -= 12;
  const tableX = 50;
  const tableW = width - 100;
  const labelW = 178;

  const tableRows: Array<{ label: string; value: string; mono?: boolean; highlight?: boolean }> = [
    { label: 'Donor Full Name', value: donorDisplayName },
    { label: 'Verified Email Address', value: donation.donor_email || 'Not provided' },
    { label: 'Mailing Address', value: donation.donor_address || 'Not provided' },
  ];
  if (donation.donor_phone) {
    tableRows.push({ label: 'Contact Number', value: donation.donor_phone });
  }
  if (donation.donor_pan) {
    tableRows.push({ label: 'Donor PAN (80G Ref.)', value: donation.donor_pan, mono: true });
  }
  tableRows.push(
    {
      label: 'Contribution Amount',
      value: `INR ${formattedAmt}.00  (${amountWords})`,
      highlight: true,
    },
    { label: 'Designated Programme', value: donation.impact_area },
    { label: 'Transaction / UTR Ref.', value: donation.utr_number, mono: true },
    { label: 'Verification Status', value: 'Confirmed & Reconciled Against Trust Account' }
  );

  const preparedRows = tableRows.map((row) => {
    const lines = wrapLines(row.value, 50);
    const heightNeeded = lines.length > 1 ? 16 + lines.length * 13 : 25;
    return { ...row, lines, heightNeeded };
  });

  const totalTableHeight = preparedRows.reduce((acc, r) => acc + r.heightNeeded, 0);
  const tableTop = y;

  let cursorY = tableTop;
  preparedRows.forEach((row, idx) => {
    const rowBottom = cursorY - row.heightNeeded;
    if (idx % 2 === 1) {
      page.drawRectangle({
        x: tableX,
        y: rowBottom,
        width: tableW,
        height: row.heightNeeded,
        color: altRowBg,
      });
    }
    page.drawLine({
      start: { x: tableX, y: rowBottom },
      end: { x: tableX + tableW, y: rowBottom },
      thickness: 0.5,
      color: borderColor,
    });

    page.drawText(row.label.toUpperCase(), {
      x: tableX + 10,
      y: cursorY - 16,
      size: 8.2,
      font: serifBold,
      color: muted,
    });

    let valY = cursorY - 16;
    for (const ln of row.lines) {
      page.drawText(ln, {
        x: tableX + labelW + 12,
        y: valY,
        size: row.highlight ? 10 : 9.8,
        font: row.mono ? monoBold : row.highlight ? serifBold : serifRegular,
        color: row.highlight ? emerald : ink,
      });
      valY -= 13;
    }
    cursorY = rowBottom;
  });

  page.drawRectangle({
    x: tableX,
    y: tableTop - totalTableHeight,
    width: tableW,
    height: totalTableHeight,
    borderColor: borderColor,
    borderWidth: 0.9,
  });
  page.drawLine({
    start: { x: tableX + labelW, y: tableTop },
    end: { x: tableX + labelW, y: tableTop - totalTableHeight },
    thickness: 0.6,
    color: borderColor,
  });

  const noteTop = tableTop - totalTableHeight - 20;
  const noteLines = wrapLines(
    'Your contribution directly strengthens sustainable rural livelihoods, natural resource management, nutrition, women collectives, and community resilience across India. We deeply value your partnership with JAGATI Foundation.',
    80
  );
  const noteBoxH = 18 + noteLines.length * 14;
  page.drawRectangle({
    x: 50,
    y: noteTop - noteBoxH,
    width: tableW,
    height: noteBoxH,
    color: tintBg,
    borderColor: borderColor,
    borderWidth: 0.7,
  });
  page.drawRectangle({
    x: 50,
    y: noteTop - noteBoxH,
    width: 3,
    height: noteBoxH,
    color: saffron,
  });

  let ny = noteTop - 16;
  for (const nl of noteLines) {
    page.drawText(nl, { x: 64, y: ny, size: 9.8, font: serifItalic, color: ink });
    ny -= 14;
  }

  const stampX = 112;
  const stampY = 98;
  page.drawCircle({ x: stampX, y: stampY, size: 32, borderColor: ocean, borderWidth: 1.4 });
  page.drawCircle({ x: stampX, y: stampY, size: 28, borderColor: emerald, borderWidth: 0.6 });
  page.drawText('JAGATI FOUNDATION', { x: stampX - 31, y: stampY + 8, size: 5.8, font: serifBold, color: ocean });
  page.drawText('VERIFIED', { x: stampX - 18, y: stampY - 2, size: 7.5, font: serifBold, color: emerald });
  page.drawText('BHUBANESWAR', { x: stampX - 24, y: stampY - 12, size: 5.8, font: serifRegular, color: muted });

  page.drawLine({ start: { x: 345, y: 108 }, end: { x: 545, y: 108 }, thickness: 0.9, color: ink });
  page.drawText('Authorized Signatory', { x: 396, y: 94, size: 10.5, font: serifBold, color: ink });
  page.drawText('JAGATI Foundation (Public Charitable Trust)', { x: 356, y: 81, size: 8.8, font: serifItalic, color: muted });

  page.drawLine({ start: { x: 50, y: 52 }, end: { x: width - 50, y: 52 }, thickness: 0.5, color: borderColor });
  const footerText =
    'This is an official digitally verified contribution receipt issued by JAGATI Foundation. Queries: contact@jagatifoundation.org';
  const fw = serifRegular.widthOfTextAtSize(footerText, 8);
  page.drawText(footerText, {
    x: (width - fw) / 2,
    y: 41,
    size: 8,
    font: serifRegular,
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
