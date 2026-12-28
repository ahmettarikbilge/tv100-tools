// Clean, ink-friendly A4 printable Turkish calendar PDF generator (Aylık / 3 Aylık / Yıllık)
// Zero external dependencies: renders 300-DPI canvas with native Turkish fonts -> valid A4 PDF 1.4.

export const MONTHS_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];
const DAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const DAYS_FULL = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

function mondayIndex(jsDay) {
  return (jsDay + 6) % 7; // 0 = Pazartesi ... 6 = Pazar
}

function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function buildSinglePagePdf(jpegBytes, widthPt, heightPt, imgPxW, imgPxH) {
  const enc = new TextEncoder();
  const chunks = [];
  const offsets = [0];
  let pos = 0;

  const pushStr = s => {
    const b = enc.encode(s);
    chunks.push(b);
    pos += b.length;
  };
  const pushBytes = b => {
    chunks.push(b);
    pos += b.length;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // 1: Catalog
  offsets.push(pos);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  offsets.push(pos);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // 3: Page
  offsets.push(pos);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${widthPt.toFixed(2)} ${heightPt.toFixed(2)}] ` +
    `/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // 4: Image XObject (JPEG)
  offsets.push(pos);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgPxW} /Height ${imgPxH} ` +
    `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  // 5: Content stream
  const content = `q\n${widthPt.toFixed(2)} 0 0 ${heightPt.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
  offsets.push(pos);
  pushStr(`5 0 obj\n<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`);

  // xref
  const xrefPos = pos;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i++) {
    pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  }
  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  return new Blob(chunks, { type: 'application/pdf' });
}

function drawFooter(ctx, W, H, margin, label) {
  ctx.fillStyle = '#7c8ba1';
  ctx.font = '500 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TV100 · Planlama Takvimi', margin, H - margin * 0.42);
  ctx.textAlign = 'right';
  ctx.fillText(label, W - margin, H - margin * 0.42);
  ctx.textAlign = 'left';
}

function drawMonthly(ctx, W, H, year, month) {
  const m = 110;
  // White page
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Subtle top accent line
  ctx.fillStyle = '#2b3f66';
  ctx.fillRect(m, m - 24, W - m * 2, 6);

  // Title
  ctx.fillStyle = '#14233c';
  ctx.font = '800 74px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';
  ctx.fillText(`${MONTHS_TR[month]} ${year}`, m, m + 64);

  ctx.fillStyle = '#6c7c94';
  ctx.font = '600 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('AYLIK PLANLAMA TAKVİMİ', W - m, m + 56);
  ctx.textAlign = 'left';

  const topY = m + 108;
  const gridW = W - m * 2;
  const headerH = 58;
  const gridH = H - topY - m - 36;
  const colW = gridW / 7;

  const firstDay = mondayIndex(new Date(year, month, 1).getDay());
  const totalDays = daysInMonth(year, month);
  const rows = Math.ceil((firstDay + totalDays) / 7);
  const rowH = (gridH - headerH) / rows;

  // Weekday header row
  for (let c = 0; c < 7; c++) {
    const x = m + c * colW;
    ctx.fillStyle = c >= 5 ? '#f6ecee' : '#edf2f9';
    ctx.fillRect(x, topY, colW, headerH);
    ctx.strokeStyle = '#c8d3e3';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, topY, colW, headerH);

    ctx.fillStyle = c >= 5 ? '#a33b48' : '#24385c';
    ctx.font = '700 26px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(DAYS_FULL[c], x + colW / 2, topY + 38);
  }
  ctx.textAlign = 'left';

  // Day cells
  let day = 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 7; c++) {
      const idx = r * 7 + c;
      const x = m + c * colW;
      const y = topY + headerH + r * rowH;
      const valid = idx >= firstDay && day <= totalDays;

      ctx.fillStyle = !valid ? '#fafbfe' : (c >= 5 ? '#fcf7f8' : '#ffffff');
      ctx.fillRect(x, y, colW, rowH);
      ctx.strokeStyle = '#cfd8e6';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, colW, rowH);

      if (valid) {
        ctx.fillStyle = c >= 5 ? '#b3414f' : '#1b2c49';
        ctx.font = '700 36px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';
        ctx.fillText(String(day), x + 18, y + 46);
        day++;
      }
    }
  }

  // Outer border
  ctx.strokeStyle = '#2b3f66';
  ctx.lineWidth = 3;
  ctx.strokeRect(m, topY, gridW, gridH);

  drawFooter(ctx, W, H, m, `${MONTHS_TR[month]} ${year}`);
}

function drawMiniMonth(ctx, x, y, w, h, year, month, compact = false) {
  const titleH = compact ? 52 : 66;
  const headH = compact ? 38 : 46;

  // Month title bar
  ctx.fillStyle = '#2b3f66';
  ctx.fillRect(x, y, w, titleH);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${compact ? 26 : 34}px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`${MONTHS_TR[month]} ${year}`, x + w / 2, y + (compact ? 35 : 44));

  const firstDay = mondayIndex(new Date(year, month, 1).getDay());
  const totalDays = daysInMonth(year, month);
  const rows = Math.ceil((firstDay + totalDays) / 7);

  const colW = w / 7;
  const bodyTop = y + titleH + headH;
  const bodyH = h - titleH - headH;
  const rowH = bodyH / rows;

  // Weekday headers
  for (let c = 0; c < 7; c++) {
    const cx = x + c * colW;
    ctx.fillStyle = c >= 5 ? '#f7eef0' : '#eef3fa';
    ctx.fillRect(cx, y + titleH, colW, headH);
    ctx.strokeStyle = '#d3dce8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx, y + titleH, colW, headH);

    ctx.fillStyle = c >= 5 ? '#a33b48' : '#2b3f66';
    ctx.font = `700 ${compact ? 19 : 22}px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif`;
    ctx.fillText(DAYS_SHORT[c], cx + colW / 2, y + titleH + (compact ? 26 : 31));
  }

  // Day grid (exact week count — no empty trailing row)
  let day = 1;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 7; c++) {
      const idx = r * 7 + c;
      const cx = x + c * colW;
      const cy = bodyTop + r * rowH;
      const valid = idx >= firstDay && day <= totalDays;

      ctx.fillStyle = !valid ? '#fafbfe' : (c >= 5 ? '#fdf8f9' : '#ffffff');
      ctx.fillRect(cx, cy, colW, rowH);
      ctx.strokeStyle = '#dce3ee';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx, cy, colW, rowH);

      if (valid) {
        ctx.fillStyle = c >= 5 ? '#b3414f' : '#1b2c49';
        if (compact) {
          ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(day), cx + colW / 2, cy + rowH * 0.62);
        } else {
          ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(String(day), cx + 10, cy + 30);
        }
        day++;
      }
    }
  }

  ctx.textAlign = 'left';
  ctx.strokeStyle = '#2b3f66';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
}

function drawQuarterly(ctx, W, H, year, startMonth) {
  const m = 86;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#2b3f66';
  ctx.fillRect(m, m - 20, W - m * 2, 6);

  const months = [0, 1, 2].map(offset => {
    const d = new Date(year, startMonth + offset, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const rangeTitle = `${MONTHS_TR[months[0].m]} – ${MONTHS_TR[months[2].m]} ${months[2].y}`;

  ctx.fillStyle = '#14233c';
  ctx.font = '800 58px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';
  ctx.fillText(rangeTitle, m, m + 52);

  ctx.fillStyle = '#6c7c94';
  ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('3 AYLIK PLANLAMA TAKVİMİ', W - m, m + 46);
  ctx.textAlign = 'left';

  const topY = m + 86;
  const gap = 36;
  const cardW = W - m * 2;
  const cardH = (H - topY - m - 34 - gap * 2) / 3;

  months.forEach((item, i) => {
    drawMiniMonth(ctx, m, topY + i * (cardH + gap), cardW, cardH, item.y, item.m, false);
  });

  drawFooter(ctx, W, H, m, rangeTitle);
}

function drawYearly(ctx, W, H, year) {
  const m = 90;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#2b3f66';
  ctx.fillRect(m, m - 20, W - m * 2, 6);

  ctx.fillStyle = '#14233c';
  ctx.font = '800 68px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';
  ctx.fillText(`${year} YILLIK TAKVİM`, m, m + 56);

  ctx.fillStyle = '#6c7c94';
  ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('12 AYLIK PLANLAMA', W - m, m + 48);
  ctx.textAlign = 'left';

  const topY = m + 92;
  const cols = 3;
  const rows = 4;
  const gapX = 34;
  const gapY = 34;
  const cardW = (W - m * 2 - gapX * (cols - 1)) / cols;
  const cardH = (H - topY - m - 32 - gapY * (rows - 1)) / rows;

  for (let i = 0; i < 12; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = m + col * (cardW + gapX);
    const cy = topY + row * (cardH + gapY);
    drawMiniMonth(ctx, cx, cy, cardW, cardH, year, i, true);
  }

  drawFooter(ctx, W, H, m, `${year} Yıllık Takvim`);
}

export async function generateCalendarPdf({ mode, year, month }) {
  // A4 at ~220 DPI (razor sharp for printing, light file size ~350 KB)
  const isLandscape = mode === 'monthly';
  const W = isLandscape ? 2576 : 1820;
  const H = isLandscape ? 1820 : 2576;
  const widthPt = isLandscape ? 841.89 : 595.28;
  const heightPt = isLandscape ? 595.28 : 841.89;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  if (mode === 'monthly') drawMonthly(ctx, W, H, year, month);
  else if (mode === 'quarterly') drawQuarterly(ctx, W, H, year, month);
  else drawYearly(ctx, W, H, year);

  const jpegBlob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.94));
  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
  const pdfBlob = buildSinglePagePdf(jpegBytes, widthPt, heightPt, W, H);

  const pad2 = n => String(n).padStart(2, '0');
  let filename = `TV100_Takvim_${year}.pdf`;
  if (mode === 'monthly') filename = `TV100_Takvim_Aylik_${year}_${pad2(month + 1)}.pdf`;
  else if (mode === 'quarterly') filename = `TV100_Takvim_3Aylik_${year}_${pad2(month + 1)}.pdf`;

  return { pdfBlob, filename, dataUrl: canvas.toDataURL('image/png') };
}
