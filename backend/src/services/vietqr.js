import { getSetting } from '../db/schema.js';

/**
 * VietQR image URL (không cần API key) — dùng img.vietqr.io
 * https://img.vietqr.io/image/{BIN}-{ACCOUNT}-compact2.png?amount=&addInfo=&accountName=
 */
export function buildVietQrUrl({ amount, addInfo, account, bin, holder }) {
  const bankBin = bin || getSetting('admin_bank_bin', '970422');
  const acc = account || getSetting('admin_bank_account', '');
  const name = holder || getSetting('admin_bank_holder', '');
  if (!acc) return null;

  const params = new URLSearchParams();
  if (amount) params.set('amount', String(Math.round(amount)));
  if (addInfo) params.set('addInfo', addInfo.slice(0, 25));
  if (name) params.set('accountName', name);

  return `https://img.vietqr.io/image/${bankBin}-${acc}-compact2.png?${params.toString()}`;
}

/** QR hiển thị khi admin chuẩn bị chuyển cho user (thông tin STK user) */
export function buildUserPayoutQr(withdraw) {
  const bin = getBankBin(withdraw.bank_name);
  if (!bin || !withdraw.bank_account) {
    return null; // Không map được ngân hàng hoặc không có số TK, không thể tự tạo QR cho user
  }
  return buildVietQrUrl({
    // Rút nhanh có phí: khách nhận phần còn lại sau phí, giống lệnh chi tự động
    amount: Number(withdraw.amount) - Number(withdraw.fee || 0),
    addInfo: `HTVN${withdraw.id}`,
    account: withdraw.bank_account,
    bin,
    holder: withdraw.bank_holder,
  });
}

export function getBankBin(bankName) {
  if (!bankName) return null;

  // Bảng mã BIN ngân hàng Việt Nam (NAPAS / VietQR)
  const binMap = {
    VCB: '970436',
    VIETCOMBANK: '970436',
    BIDV: '970418',
    VTB: '970415',
    VIETINBANK: '970415',
    ICB: '970415',
    AGR: '970405',
    AGRIBANK: '970405',
    TCB: '970407',
    TECHCOMBANK: '970407',
    MB: '970422',
    MBBANK: '970422',
    ACB: '970416',
    VPB: '970432',
    VPBANK: '970432',
    TPB: '970423',
    TPBANK: '970423',
    STB: '970403',
    SACOMBANK: '970403',
    HDB: '970437',
    HDBANK: '970437',
    VIB: '970441',
    SHB: '970443',
    OCB: '970448',
    MSB: '970426',
    SEAB: '970440',
    SEABANK: '970440',
    LPB: '970449',
    LIENVIET: '970449',
    LPBANK: '970449',
    EIB: '970431',
    EXIMBANK: '970431',
    SCB: '970429',
    NAB: '970428',
    NAMABANK: '970428',
    BAB: '970409',
    BACABANK: '970409',
    ABB: '970425',
    ABBANK: '970425',
    BVB: '970454',
    VIETCAPITAL: '970454',
    VIETCAPITALBANK: '970454',
    BVBANK: '970454',
    NCB: '970419',
    KLB: '970452',
    KIENLONGBANK: '970452',
    SGB: '970400',
    SAIGONBANK: '970400',
    PVC: '970412',
    PVCOMBANK: '970412',
    PGB: '970430',
    PGBANK: '970430',
    OCEANBANK: '970402',
    GPB: '970408',
    GPBANK: '970408',
    DAB: '970406',
    DONGABANK: '970406',
    PUBLICBANK: '970439',
    WOORI: '970457',
    WOORIBANK: '970457',
    SHINHAN: '970424',
    SHBVN: '970424',
    SCVN: '970410',
    STANDARDCHARTERED: '970410',
    UOB: '970458',
    VRB: '970421',
    CIMB: '422589',
    IVB: '970434',
    INDOVINABANK: '970434',
    CAKE: '546034',
    UBANK: '546035',
    TIMO: '963388',
  };

  const str = String(bankName).trim();
  
  // 1. Tách chuỗi theo dạng "CODE - Name" (VD: "VPB - VPBank" -> lấy "VPB")
  const parts = str.split('-').map(s => s.trim().toUpperCase());
  for (const part of parts) {
    if (binMap[part]) {
      return binMap[part];
    }
  }

  // 2. Tìm kiếm chuỗi chuẩn hóa trong bảng binMap
  const cleanStr = str.toUpperCase().replace(/[^A-Z0-9]/g, '');
  for (const [k, v] of Object.entries(binMap)) {
    if (cleanStr.includes(k) || k.includes(cleanStr)) {
      return v;
    }
  }

  // 3. Nếu không tìm thấy mã BIN -> trả về mã ngân hàng dạng ngắn (Short Name) để VietQR API tự nhận diện
  return parts[0] || cleanStr;
}
