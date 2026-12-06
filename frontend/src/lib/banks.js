/**
 * Danh sách NH VN phổ biến (BIN VietQR) — rút tiền / admin QR
 * short: mã ngắn để map BIN
 */
export const VN_BANKS = [
  { short: 'VCB', name: 'Vietcombank', bin: '970436' },
  { short: 'BIDV', name: 'BIDV', bin: '970418' },
  { short: 'VTB', name: 'VietinBank', bin: '970415' },
  { short: 'AGR', name: 'Agribank', bin: '970405' },
  { short: 'TCB', name: 'Techcombank', bin: '970407' },
  { short: 'MB', name: 'MB Bank', bin: '970422' },
  { short: 'ACB', name: 'ACB', bin: '970416' },
  { short: 'VPB', name: 'VPBank', bin: '970432' },
  { short: 'TPB', name: 'TPBank', bin: '970423' },
  { short: 'STB', name: 'Sacombank', bin: '970403' },
  { short: 'HDB', name: 'HDBank', bin: '970437' },
  { short: 'VIB', name: 'VIB', bin: '970441' },
  { short: 'SHB', name: 'SHB', bin: '970443' },
  { short: 'OCB', name: 'OCB', bin: '970448' },
  { short: 'MSB', name: 'MSB', bin: '970426' },
  { short: 'SEAB', name: 'SeABank', bin: '970440' },
  { short: 'LPB', name: 'LienVietPostBank', bin: '970449' },
  { short: 'PGB', name: 'PGBank', bin: '970430' },
  { short: 'BAB', name: 'Bac A Bank', bin: '970409' },
  { short: 'ABB', name: 'ABBank', bin: '970425' },
  { short: 'NAB', name: 'Nam A Bank', bin: '970428' },
  { short: 'VAB', name: 'VietABank', bin: '970427' },
  { short: 'BVB', name: 'BaoViet Bank', bin: '970438' },
  { short: 'KLB', name: 'KienlongBank', bin: '970452' },
  { short: 'SCB', name: 'SCB', bin: '970429' },
  { short: 'EIB', name: 'Eximbank', bin: '970431' },
  { short: 'PVCB', name: 'PVcomBank', bin: '970412' },
  { short: 'SGB', name: 'Saigonbank', bin: '970400' },
  { short: 'NCB', name: 'NCB', bin: '970419' },
  { short: 'GPB', name: 'GPBank', bin: '970408' },
  { short: 'COOP', name: 'Co-opBank', bin: '970446' },
  { short: 'CIMB', name: 'CIMB', bin: '422589' },
  { short: 'HSBC', name: 'HSBC', bin: '458761' },
  { short: 'SCVN', name: 'Standard Chartered', bin: '970410' },
  { short: 'UOB', name: 'UOB', bin: '970458' },
  { short: 'SHBVN', name: 'Shinhan Bank', bin: '970424' },
  { short: 'WOO', name: 'Woori Bank', bin: '970457' },
  { short: 'IBK', name: 'IBK - Industrial Bank of Korea', bin: '970455' },
  { short: 'DBS', name: 'DBS Bank', bin: '796500' },
  { short: 'CAKE', name: 'CAKE by VPBank', bin: '546034' },
  { short: 'UBANK', name: 'Ubank by VPBank', bin: '546035' },
  { short: 'TIMO', name: 'Timo', bin: '963388' },
  { short: 'VTLMONEY', name: 'Viettel Money', bin: '971005' },
  { short: 'VNPTMONEY', name: 'VNPT Money', bin: '971011' },
];

/** Label lưu vào bank_name: "VCB - Vietcombank" */
export function bankLabel(b) {
  return `${b.short} - ${b.name}`;
}

export function findBankByStoredName(stored) {
  if (!stored) return null;
  const s = String(stored).toUpperCase().replace(/\s+/g, '');
  return (
    VN_BANKS.find((b) => {
      const short = b.short.toUpperCase();
      const name = b.name.toUpperCase().replace(/\s+/g, '');
      return s.includes(short) || s.includes(name) || name.includes(s);
    }) || null
  );
}

export function filterBanks(query) {
  const q = String(query || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!q) return VN_BANKS;
  return VN_BANKS.filter((b) => {
    const hay = `${b.short} ${b.name} ${b.bin}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return hay.includes(q);
  });
}
