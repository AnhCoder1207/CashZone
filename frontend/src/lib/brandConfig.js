/**
 * Frontend Brand Identity Engine with 10 Official User-Provided HD Brand Logos
 */

export const BRAND_CONFIGS = {
  shopee: {
    id: 'shopee',
    name: 'Sộp Pe',
    actionVerb: 'Mua trên',
    iconEmoji: '🛍️',
    logoUrl: '/brands/soppe-logo.svg',
  },
  tiktok: {
    id: 'tiktok',
    name: 'Tóp Tóp Sốp',
    actionVerb: 'Mua trên',
    iconEmoji: '🎵',
    logoUrl: '/brands/tiktok.png',
  },
  vexere: {
    id: 'vexere',
    name: 'VeXeRe',
    actionVerb: 'Đặt vé trên',
    iconEmoji: '🚌',
    logoUrl: '/brands/vexere.png',
  },
  agoda: {
    id: 'agoda',
    name: 'Agoda',
    actionVerb: 'Đặt phòng trên',
    iconEmoji: '🏨',
    logoUrl: '/brands/agoda.png',
  },
  traveloka: {
    id: 'traveloka',
    name: 'Traveloka',
    actionVerb: 'Đặt chỗ trên',
    iconEmoji: '✈️',
    logoUrl: '/brands/traveloka.png',
  },
  highlands: {
    id: 'highlands',
    name: 'Highlands Coffee',
    actionVerb: 'Săn voucher',
    iconEmoji: '☕',
    logoUrl: '/brands/highlands.png',
  },
  klook: {
    id: 'klook',
    name: 'Klook',
    actionVerb: 'Đặt trải nghiệm trên',
    iconEmoji: '🎡',
    logoUrl: '/brands/klook.png',
  },
  lazada: {
    id: 'lazada',
    name: 'Là Zá Đà',
    actionVerb: 'Mua trên',
    iconEmoji: '📦',
    logoUrl: '/brands/lazada.png',
  },
  cellphones: {
    id: 'cellphones',
    name: 'CellphoneS',
    actionVerb: 'Đặt mua trên',
    iconEmoji: '📱',
    logoUrl: '/brands/cellphones.png',
  },
  tiki: {
    id: 'tiki',
    name: 'Tiki',
    actionVerb: 'Mua trên',
    iconEmoji: '🛒',
    logoUrl: '/brands/tiki.png',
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
    iconEmoji: '🌐',
    logoUrl: null,
  };
}
