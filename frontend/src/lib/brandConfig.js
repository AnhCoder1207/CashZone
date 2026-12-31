/**
 * Frontend Brand Identity Engine with 10 Official User-Provided HD Brand Logos
 */

export const BRAND_CONFIGS = {
  shopee: {
    id: 'shopee',
    name: 'Sộp Pe',
    actionVerb: 'Mua trên',
    logoUrl: '/brands/soppe-logo.svg',
  },
  tiktok: {
    id: 'tiktok',
    name: 'Tóp Tóp Sốp',
    actionVerb: 'Mua trên',
    logoUrl: '/brands/tiktok.png',
  },
  vexere: {
    id: 'vexere',
    name: 'VeXeRe',
    actionVerb: 'Đặt vé trên',
    logoUrl: '/brands/vexere.png',
  },
  agoda: {
    id: 'agoda',
    name: 'Agoda',
    actionVerb: 'Đặt phòng trên',
    logoUrl: '/brands/agoda.png',
  },
  traveloka: {
    id: 'traveloka',
    name: 'Traveloka',
    actionVerb: 'Đặt chỗ trên',
    logoUrl: '/brands/traveloka.png',
  },
  highlands: {
    id: 'highlands',
    name: 'Highlands Coffee',
    actionVerb: 'Săn voucher',
    logoUrl: '/brands/highlands.png',
  },
  klook: {
    id: 'klook',
    name: 'Klook',
    actionVerb: 'Đặt trải nghiệm trên',
    logoUrl: '/brands/klook.png',
  },
  lazada: {
    id: 'lazada',
    name: 'Là Zá Đà',
    actionVerb: 'Mua trên',
    logoUrl: '/brands/lazada.png',
  },
  cellphones: {
    id: 'cellphones',
    name: 'CellphoneS',
    actionVerb: 'Đặt mua trên',
    logoUrl: '/brands/cellphones.png',
  },
  tiki: {
    id: 'tiki',
    name: 'Tiki',
    actionVerb: 'Mua trên',
    logoUrl: '/brands/tiki.png',
  },
  thecoffeehouse: {
    id: 'thecoffeehouse',
    name: 'The Coffee House',
    actionVerb: 'Mua tại',
    logoUrl: '/brands/thecoffeehouse.png',
  },
  kokomi: {
    id: 'kokomi',
    name: 'KOKOMI',
    actionVerb: 'Nhận quà',
    logoUrl: '/brands/kokomi.png',
  },
};

export function getFrontendBrand(platformKey = '') {
  const key = String(platformKey || '').toLowerCase();
  if (BRAND_CONFIGS[key]) {
    return BRAND_CONFIGS[key];
  }
  const capitalName = key ? key.charAt(0).toUpperCase() + key.slice(1) : 'Đối Tác';
  return {
    id: key || 'partner',
    name: capitalName,
    actionVerb: 'Mua trên',
    logoUrl: null,
  };
}
