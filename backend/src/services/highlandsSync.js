import { run, many, isPostgres } from '../db/schema.js';

const GOOGLE_SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/1BFXXXWTTcB2MXpwzdhh5oQAAnRqPQArCoAlbNd7klOk/export?format=csv&gid=211276479';
const HIGHLANDS_ZALO_URL = 'https://zalo.me/s/327411629127312067/games/affiliate';

function parseCSV(text) {
  const result = [];
  let row = [];
  let inQuotes = false;
  let curr = '';

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        curr += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push(curr.trim());
      curr = '';
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') i++;
      row.push(curr.trim());
      if (row.some((c) => c !== '')) result.push(row);
      row = [];
      curr = '';
    } else {
      curr += char;
    }
  }
  if (curr !== '' || row.length > 0) {
    row.push(curr.trim());
    if (row.some((c) => c !== '')) result.push(row);
  }
  return result;
}

export async function syncHighlandsVouchersFromGoogleSheet() {
  console.log('[highlands-sync] Fetching vouchers from Google Sheet...');
  const res = await fetch(GOOGLE_SHEET_CSV_URL);
  if (!res.ok) {
    throw new Error(`Không thể tải Google Sheet Highlands: HTTP ${res.status}`);
  }

  const text = await res.text();
  const rows = parseCSV(text);

  let headerIndex = rows.findIndex((r) =>
    r.some((cell) => cell.includes('Ưu đãi') || cell.includes('Mã Pos code'))
  );

  if (headerIndex === -1) {
    headerIndex = 3;
  }

  const dataRows = rows.slice(headerIndex + 1);
  const parsedDeals = [];

  for (let i = 0; i < dataRows.length; i++) {
    const r = dataRows[i];
    const title = String(r[1] || '').trim();
    const tagline = String(r[2] || '').trim();
    const posCode = String(r[3] || '').trim();
    const tc = String(r[4] || '').trim();
    const commission = String(r[6] || '9,000 VND').trim();
    const banner = String(r[7] || '').trim();

    if (title && posCode && posCode.toUpperCase() !== 'MÃ POS CODE') {
      // Mã mua theo hộp ghi sai đơn vị ở tiêu đề, ưu tiên điều kiện của hãng.
      const byBox = posCode === 'NWDC.AFF_Giam5%.Box.Mooncake' && /hộp\s+bánh trung thu/i.test(tc);
      const display = (text) => byBox ? text.replace(/cái(?=\s+bánh trung thu)/gi, 'hộp') : text;
      parsedDeals.push({
        code: posCode,
        title: display(title),
        tagline: display(tagline),
        tc,
        commission,
        banner,
      });
    }
  }

  console.log(`[highlands-sync] Found ${parsedDeals.length} valid Highlands voucher deals.`);

  let createdCount = 0;
  let updatedCount = 0;

  for (const deal of parsedDeals) {
    const existing = await many(
      'SELECT id FROM vouchers WHERE platform = ? AND code = ?',
      ['highlands', deal.code]
    );

    const isExist = existing && existing.length > 0;
    const titleText = `[Highlands Coffee] ${deal.title}`;
    const descText = `${deal.tagline || deal.title}\n\nĐIỀU KIỆN ÁP DỤNG:\n${deal.tc}`;
    const discountLabel = `Hoàn ${deal.commission || '9,000đ'}/đơn`;

    if (isExist) {
      await run(
        `UPDATE vouchers 
         SET title = ?, description = ?, discount_label = ?, min_order = 0, 
             max_discount = 9000, deep_link = ?, active = 1
         WHERE platform = 'highlands' AND code = ?`,
        [titleText, descText, discountLabel, HIGHLANDS_ZALO_URL, deal.code]
      );
      updatedCount++;
    } else {
      await run(
        `INSERT INTO vouchers 
         (platform, code, title, description, discount_label, min_order, max_discount, deep_link, active, created_at)
         VALUES ('highlands', ?, ?, ?, ?, 0, 9000, ?, 1, ${isPostgres ? 'NOW()' : "datetime('now')"})`,
        [deal.code, titleText, descText, discountLabel, HIGHLANDS_ZALO_URL]
      );
      createdCount++;
    }
  }

  return {
    success: true,
    total: parsedDeals.length,
    created: createdCount,
    updated: updatedCount,
    dealsCount: parsedDeals.length,
  };
}
