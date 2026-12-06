import { syncShopeeDirectConversions } from './shopeeDirectSync.js';

/**
 * Tự động đồng bộ báo cáo chuyển đổi Sộp Pe qua Cookie Direct (Thống nhất 1 engine duy nhất)
 */
export async function syncCamlinkConversions({ startDate, endDate } = {}) {
  return syncShopeeDirectConversions({ startDate, endDate });
}
