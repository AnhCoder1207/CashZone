// Content Script - CashZone Shopee Bridge (Chạy trực tiếp trong tab Shopee Affiliate)

console.log('[CashZone Bridge] Đã kích hoạt trên trang Shopee Affiliate');

/**
 * Kéo danh sách đơn hàng trực tiếp bên trong ngữ cảnh trang Shopee Affiliate
 */
async function fetchOrdersInPageContext(startTs, endTs) {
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

  let allNodes = [];

  for (const timeType of [1, 2]) {
    for (let pageNo = 1; pageNo <= 5; pageNo++) {
      try {
        const res = await fetch('https://affiliate.shopee.vn/api/v3/gql', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json, text/plain, */*',
          },
          credentials: 'include',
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
        allNodes.push(...nodes);

        const pageInfo = json?.data?.conversionReport?.pageInfo;
        if (!pageInfo?.hasNext || nodes.length === 0) {
          break;
        }
      } catch (e) {
        console.error('[CashZone Bridge] Lỗi kéo trang:', e);
        break;
      }
    }
  }

  // Khử trùng lặp
  const uniqueMap = new Map();
  for (const node of allNodes) {
    if (node.orderId) uniqueMap.set(node.orderId, node);
  }
  return Array.from(uniqueMap.values());
}

/**
 * Kéo danh sách chiến dịch khuyến mãi shopeeOfferV2 trực tiếp trong ngữ cảnh trang Shopee Affiliate
 */
async function fetchCampaignsInPageContext() {
  const query = `
    query shopeeOfferList($page: Int, $limit: Int, $sortType: Int) {
      shopeeOfferV2(page: $page, limit: $limit, sortType: $sortType) {
        nodes {
          offerName
          commissionRate
          imageUrl
          offerLink
          originalLink
          periodStartTime
          periodEndTime
        }
      }
    }
  `;

  const res = await fetch('https://affiliate.shopee.vn/api/v3/gql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json, text/plain, */*',
    },
    credentials: 'include',
    body: JSON.stringify({
      operationName: 'shopeeOfferList',
      query,
      variables: { page: 1, limit: 15, sortType: 1 },
    }),
  });

  const json = await res.json().catch(() => null);
  return json?.data?.shopeeOfferV2?.nodes || [];
}

// Lắng nghe yêu cầu từ Popup hoặc Background Worker
chrome.runtime.onMessage.addListener((req, _sender, sendResponse) => {
  if (req.action === 'FETCH_ORDERS_FROM_PAGE') {
    const startTs = req.startTs || Math.floor((Date.now() - 90 * 86400000) / 1000);
    const endTs = req.endTs || Math.floor((Date.now() + 86400000) / 1000);
    fetchOrdersInPageContext(startTs, endTs).then((nodes) => {
      sendResponse({ success: true, nodes });
    }).catch((err) => {
      sendResponse({ success: false, error: err.message });
    });
    return true;
  }
  if (req.action === 'FETCH_CAMPAIGNS_FROM_PAGE') {
    fetchCampaignsInPageContext().then((nodes) => {
      sendResponse({ success: true, nodes });
    }).catch((err) => {
      sendResponse({ success: false, error: err.message });
    });
    return true;
  }
});
