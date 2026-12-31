// Background Service Worker - CashZone Shopee Cookie & Order Sync v2.0.0

const DEFAULT_SERVER_URL = 'http://localhost:4000';
let lastAutoSyncTs = 0;

/**
 * 1. Lấy toàn bộ Cookie quan trọng của Shopee & Shopee Affiliate (Khắc phục 100% lỗi lọc domain)
 */
async function extractShopeeCookies() {
  const cookieMap = {};

  try {
    // Lấy toàn bộ cookie trong kho của trình duyệt
    const allCookies = await chrome.cookies.getAll({});
    for (const c of allCookies) {
      if (c.domain && (c.domain.includes('shopee.vn') || c.domain.includes('shopeemobile.com'))) {
        cookieMap[c.name] = c.value;
      }
    }
  } catch (err) {
    console.error('[CookieSync] Lỗi getAll cookies:', err);
  }

  // Chuyển đổi thành chuỗi Cookie HTTP Header
  const cookieString = Object.entries(cookieMap)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');

  const hasAnyAuth = Boolean(
    cookieMap['SPC_EC'] ||
    cookieMap['SPC_ST'] ||
    cookieMap['SPC_SI'] ||
    cookieMap['SPC_U'] ||
    cookieMap['SPC_F'] ||
    cookieMap['csrftoken']
  );

  return {
    cookieString,
    cookieMap,
    hasAuth: hasAnyAuth,
    hasAffiliateAuth: Boolean(cookieMap['SPC_EC'] || cookieMap['SPC_ST']),
    count: Object.keys(cookieMap).length,
  };
}

async function getCashZoneAuthHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  try {
    const cookies = await chrome.cookies.getAll({});
    for (const c of cookies) {
      if (
        c.domain &&
        c.domain.includes('cashzone.vn') &&
        (c.name === 'cz_token' || c.name === 'token') &&
        c.value
      ) {
        headers['Authorization'] = `Bearer ${decodeURIComponent(c.value)}`;
        break;
      }
    }
  } catch {
    /* ignore */
  }
  return headers;
}

/**
 * 2. Gửi Cookie về Server CashZone
 */
async function syncCookieToServer(isAuto = false) {
  const data = await chrome.storage.local.get(['serverUrl', 'autoSync']);
  const serverUrl = (data.serverUrl || DEFAULT_SERVER_URL).trim().replace(/\/+$/, '');
  const autoSync = data.autoSync !== false;

  if (isAuto && !autoSync) {
    return { success: false, reason: 'auto_sync_disabled' };
  }

  const { cookieString, hasAuth, count, cookieMap } = await extractShopeeCookies();

  if (!hasAuth || !cookieString) {
    await chrome.storage.local.set({
      lastSyncStatus: 'ERROR_NOT_LOGGED_IN',
      lastSyncMessage: 'Chưa tìm thấy cookie Shopee nào trên trình duyệt',
      lastSyncTime: new Date().toISOString(),
    });
    return { success: false, reason: 'not_logged_in' };
  }

  try {
    const headers = await getCashZoneAuthHeaders();
    const res = await fetch(`${serverUrl}/api/extension/shopee-cookie/sync`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({ cookie: cookieString }),
    });

    const json = await res.json().catch(() => null);

    if (res.ok && json?.success) {
      console.log('[CookieSync] Đã đồng bộ cookie thành công lên server:', json);
      await chrome.storage.local.set({
        lastSyncStatus: 'SUCCESS',
        lastSyncMessage: `Đã đồng bộ ${count} cookies thành công!`,
        lastSyncTime: new Date().toISOString(),
        cookieHealth: json.health,
      });
      return { success: true, count, health: json.health };
    } else {
      const errMsg = json?.error || `HTTP ${res.status}`;
      return { success: false, error: errMsg };
    }
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 3. Kéo toàn bộ đơn hàng từ Shopee Affiliate (Ưu tiên qua tab đang mở hoặc Background)
 */
async function fetchAndSyncShopeeOrders() {
  const data = await chrome.storage.local.get(['serverUrl']);
  const serverUrl = (data.serverUrl || DEFAULT_SERVER_URL).trim().replace(/\/+$/, '');

  const startTs = Math.floor((Date.now() - 90 * 86400000) / 1000);
  const endTs = Math.floor((Date.now() + 86400000) / 1000);

  let rawNodes = [];

  // Cách 1: Thử tìm tab affiliate.shopee.vn đang mở và kéo trực tiếp qua Content Script
  try {
    const tabs = await chrome.tabs.query({ url: '*://affiliate.shopee.vn/*' });
    if (tabs && tabs.length > 0) {
      const activeTab = tabs[0];
      console.log('[OrderSync] Tìm thấy tab Shopee Affiliate đang mở (ID: ' + activeTab.id + '). Đang kéo đơn qua page context...');
      const response = await new Promise((resolve) => {
        chrome.tabs.sendMessage(activeTab.id, { action: 'FETCH_ORDERS_FROM_PAGE', startTs, endTs }, (res) => {
          if (chrome.runtime.lastError) {
            resolve(null);
          } else {
            resolve(res);
          }
        });
      });

      if (response && response.success && Array.isArray(response.nodes)) {
        rawNodes = response.nodes;
        console.log(`[OrderSync] Đã kéo thành công ${rawNodes.length} đơn qua Tab Content Script!`);
      }
    }
  } catch (e) {
    console.warn('[OrderSync] Không kéo được qua Tab, chuyển sang Background Fetch:', e.message);
  }

  // Cách 2: Nếu không có tab mở hoặc lỗi, dùng background fetch kèm Cookie Header đầy đủ
  if (!rawNodes.length) {
    const { cookieString, cookieMap } = await extractShopeeCookies();
    const query = `
      query conversionReportList($queryParam: ConversionReportQueryParam!) {
        conversionReport(queryParam: $queryParam) {
          nodes {
            purchaseTime
            orderId
            orderStatus
            commission
            totalCommission
            subId1
            subId2
            subId3
            items {
              itemId
              itemName
              itemPrice
              itemCommission
              actualAmount
              itemStatus
              imageUrl
            }
          }
          pageInfo {
            page
            limit
            total
            hasNext
          }
        }
      }
    `;

    for (const timeType of [1, 2]) {
      for (let pageNo = 1; pageNo <= 5; pageNo++) {
        try {
          const res = await fetch('https://affiliate.shopee.vn/api/v3/gql', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json, text/plain, */*',
              'Cookie': cookieString,
              'x-csrf-token': cookieMap['csrftoken'] || cookieMap['SPC_F'] || '',
              'Origin': 'https://affiliate.shopee.vn',
              'Referer': 'https://affiliate.shopee.vn/offer/conversion_report',
            },
            body: JSON.stringify({
              operationName: 'conversionReportList',
              query,
              variables: {
                queryParam: {
                  pageNo,
                  pageSize: 100,
                  startTime: startTs,
                  endTime: endTs,
                  timeType,
                }
              }
            })
          });

          const json = await res.json().catch(() => null);
          const nodes = json?.data?.conversionReport?.nodes || [];
          rawNodes.push(...nodes);

          const pageInfo = json?.data?.conversionReport?.pageInfo;
          if (!pageInfo?.hasNext || nodes.length === 0) break;
        } catch (e) {
          console.error(`[OrderSync] Lỗi fetch background page ${pageNo}:`, e.message);
          break;
        }
      }
    }
  }

  // Khử trùng lặp theo orderId
  const uniqueMap = new Map();
  for (const node of rawNodes) {
    if (node.orderId) uniqueMap.set(node.orderId, node);
  }
  const uniqueNodes = Array.from(uniqueMap.values());

  console.log(`[OrderSync] Tổng hợp được ${uniqueNodes.length} đơn hàng. Đang đẩy về CashZone Server (${serverUrl})...`);

  if (!uniqueNodes.length) {
    return { success: true, count: 0, message: 'Shopee chưa có đơn hàng nào trong 90 ngày qua' };
  }

  const conversions = uniqueNodes.map((node) => ({
    checkout_id: node.orderId,
    sub_id_1: node.subId1,
    utm_content: node.subId1,
    affiliate_net_commission: node.commission || node.totalCommission || 0,
    estimated_total_commission: node.totalCommission || node.commission || 0,
    checkout_status: node.orderStatus,
    orders: [
      {
        order_id: node.orderId,
        order_sn: node.orderId,
        order_status: node.orderStatus,
        purchase_time: node.purchaseTime,
        items: (node.items || []).map((it) => ({
          item_id: it.itemId,
          item_name: it.itemName,
          item_price: it.itemPrice,
          actual_amount: it.actualAmount || it.itemPrice,
          item_commission: it.itemCommission,
          image_url: it.imageUrl,
        })),
      },
    ],
  }));

  try {
    const headers = await getCashZoneAuthHeaders();
    const serverRes = await fetch(`${serverUrl}/api/extension/shopee-orders/sync`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({ conversions }),
    });

    const serverJson = await serverRes.json().catch(() => null);
    console.log('[OrderSync] Kết quả từ CashZone Server:', serverJson);
    if (!serverRes.ok || !serverJson?.success) {
      return { success: false, error: serverJson?.error || `HTTP ${serverRes.status}` };
    }
    return { success: true, count: uniqueNodes.length, result: serverJson?.result };
  } catch (e) {
    console.error('[OrderSync] Lỗi gửi đơn về Server:', e.message);
    return { success: false, error: e.message };
  }
}

/**
 * 3b. Kéo danh sách chiến dịch khuyến mãi Shopee (shopeeOfferV2) qua tab đang mở
 */
async function fetchAndSyncShopeeCampaigns() {
  try {
    const data = await chrome.storage.local.get(['serverUrl']);
    const serverUrl = (data.serverUrl || DEFAULT_SERVER_URL).trim().replace(/\/+$/, '');
    const tabs = await chrome.tabs.query({ url: '*://affiliate.shopee.vn/*' });
    if (!tabs || !tabs.length) return { success: false, reason: 'no_tab' };

    const response = await new Promise((resolve) => {
      chrome.tabs.sendMessage(tabs[0].id, { action: 'FETCH_CAMPAIGNS_FROM_PAGE' }, (res) => {
        if (chrome.runtime.lastError) resolve(null);
        else resolve(res);
      });
    });

    if (!response?.success || !Array.isArray(response.nodes) || !response.nodes.length) {
      return { success: false, reason: 'empty_nodes' };
    }

    const headers = await getCashZoneAuthHeaders();
    const serverRes = await fetch(`${serverUrl}/api/extension/shopee-campaigns/sync`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({ nodes: response.nodes }),
    });
    const serverJson = await serverRes.json().catch(() => null);
    console.log(`[CampaignSync] Đã đồng bộ ${response.nodes.length} chiến dịch Shopee về Server:`, serverJson);
    return { success: true, count: response.nodes.length };
  } catch (e) {
    console.warn('[CampaignSync] Bỏ qua đồng bộ chiến dịch:', e.message);
    return { success: false, error: e.message };
  }
}

/**
 * 4. Keep-Alive Heartbeat
 */
async function keepShopeeSessionAlive() {
  try {
    await fetch('https://affiliate.shopee.vn/api/v1/user/info', {
      method: 'GET',
      credentials: 'include',
    });
  } catch {}
}

// Lắng nghe Tab Updates
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    if (tab.url.includes('affiliate.shopee.vn') || tab.url.includes('shopee.vn')) {
      const now = Date.now();
      if (now - lastAutoSyncTs > 120000) {
        lastAutoSyncTs = now;
        syncCookieToServer(true);
        fetchAndSyncShopeeOrders();
        fetchAndSyncShopeeCampaigns();
      }
    }
  }
});

// Alarms
chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create('shopee_keep_alive_alarm', { periodInMinutes: 15 });
  chrome.alarms.create('shopee_cookie_sync_alarm', { periodInMinutes: 30 });
  syncCookieToServer();
  fetchAndSyncShopeeOrders();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'shopee_keep_alive_alarm') keepShopeeSessionAlive();
  if (alarm.name === 'shopee_cookie_sync_alarm') {
    syncCookieToServer(true);
    fetchAndSyncShopeeOrders();
    fetchAndSyncShopeeCampaigns();
  }
});

// Messages
chrome.runtime.onMessage.addListener((req, _sender, sendResponse) => {
  if (req.action === 'GET_COOKIES') {
    extractShopeeCookies().then(sendResponse);
    return true;
  }
  if (req.action === 'SYNC_NOW') {
    syncCookieToServer(false).then(sendResponse);
    return true;
  }
  if (req.action === 'SYNC_ORDERS') {
    fetchAndSyncShopeeOrders().then(sendResponse);
    return true;
  }
});
