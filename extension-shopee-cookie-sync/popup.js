// Popup Logic for CashZone Cookie Sync v1.3.0

document.addEventListener('DOMContentLoaded', async () => {
  const shopeeStatusEl = document.getElementById('shopeeStatus');
  const lastSyncTimeEl = document.getElementById('lastSyncTime');
  const serverUrlInput = document.getElementById('serverUrl');
  const autoSyncToggle = document.getElementById('autoSync');
  const btnSyncNow = document.getElementById('btnSyncNow');
  const btnSyncOrders = document.getElementById('btnSyncOrders');
  const btnCopyCookie = document.getElementById('btnCopyCookie');
  const btnSetLocal = document.getElementById('btnSetLocal');
  const btnSetProd = document.getElementById('btnSetProd');
  const msgBox = document.getElementById('msgBox');

  function showMsg(text, isError = false) {
    msgBox.textContent = text;
    msgBox.className = 'msg-box ' + (isError ? 'msg-error' : 'msg-success');
    msgBox.style.display = 'block';
    setTimeout(() => {
      msgBox.style.display = 'none';
    }, 4500);
  }

  // 1. Tải cấu hình đã lưu
  const stored = await chrome.storage.local.get([
    'serverUrl',
    'autoSync',
    'lastSyncStatus',
    'lastSyncMessage',
    'lastSyncTime',
  ]);

  if (stored.serverUrl) {
    serverUrlInput.value = stored.serverUrl;
  }
  if (stored.autoSync !== undefined) {
    autoSyncToggle.checked = stored.autoSync;
  }
  if (stored.lastSyncTime) {
    const d = new Date(stored.lastSyncTime);
    lastSyncTimeEl.textContent = `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')} (${d.getDate()}/${d.getMonth() + 1})`;
  }

  // 2. Kiểm tra xem trên trình duyệt đã đăng nhập Shopee chưa
  chrome.runtime.sendMessage({ action: 'GET_COOKIES' }, (res) => {
    if (res && res.hasAuth) {
      const type = res.hasAffiliateAuth ? 'Affiliate Portal' : 'Shopee.vn';
      shopeeStatusEl.textContent = `🟢 Đã đăng nhập ${type} (${res.count} cookies)`;
      shopeeStatusEl.className = 'status-val status-live';
    } else {
      shopeeStatusEl.textContent = '🔴 Chưa đăng nhập';
      shopeeStatusEl.className = 'status-val status-die';
    }
  });

  // 3. Xử lý nút chọn nhanh Server
  btnSetLocal.addEventListener('click', () => {
    serverUrlInput.value = 'http://localhost:4000';
    chrome.storage.local.set({ serverUrl: 'http://localhost:4000' });
    showMsg('Đã chọn: http://localhost:4000 (Local)', false);
  });

  btnSetProd.addEventListener('click', () => {
    serverUrlInput.value = 'https://cashzone.vn';
    chrome.storage.local.set({ serverUrl: 'https://cashzone.vn' });
    showMsg('Đã chọn: https://cashzone.vn (Production)', false);
  });

  serverUrlInput.addEventListener('change', () => {
    chrome.storage.local.set({ serverUrl: serverUrlInput.value.trim() });
  });

  autoSyncToggle.addEventListener('change', () => {
    chrome.storage.local.set({ autoSync: autoSyncToggle.checked });
  });

  // 4. Nút bấm Đồng bộ Cookie
  btnSyncNow.addEventListener('click', async () => {
    btnSyncNow.disabled = true;
    btnSyncNow.textContent = '⏳ Đang đồng bộ...';
    await chrome.storage.local.set({ serverUrl: serverUrlInput.value.trim() });

    chrome.runtime.sendMessage({ action: 'SYNC_NOW' }, (res) => {
      btnSyncNow.disabled = false;
      btnSyncNow.textContent = '⚡ ĐỒNG BỘ COOKIE LÊN SERVER';

      if (res && res.success) {
        showMsg(`✅ Đồng bộ thành công ${res.count} cookies lên CashZone!`, false);
        const now = new Date();
        lastSyncTimeEl.textContent = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')} (Hôm nay)`;
      } else {
        showMsg(`❌ Lỗi: ${res?.error || res?.reason || 'Không thể kết nối server'}`, true);
      }
    });
  });

  // 5. Nút bấm Đồng bộ Đơn hàng Shopee trực tiếp từ trình duyệt
  btnSyncOrders.addEventListener('click', async () => {
    btnSyncOrders.disabled = true;
    btnSyncOrders.textContent = '⏳ Đang kéo đơn hàng từ Shopee...';
    await chrome.storage.local.set({ serverUrl: serverUrlInput.value.trim() });

    chrome.runtime.sendMessage({ action: 'SYNC_ORDERS' }, (res) => {
      btnSyncOrders.disabled = false;
      btnSyncOrders.textContent = '📥 ĐỒNG BỘ ĐƠN HÀNG TỪ SHOPEE NGAY';

      if (res && res.success) {
        showMsg(`✅ Đã kéo thành công ${res.count} đơn hàng từ Shopee về CashZone!`, false);
      } else {
        showMsg(`❌ Lỗi kéo đơn: ${res?.error || 'Không thể lấy đơn từ Shopee'}`, true);
      }
    });
  });

  // 6. Nút bấm Sao chép chuỗi Cookie
  btnCopyCookie.addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: 'GET_COOKIES' }, (res) => {
      if (res && res.cookieString) {
        navigator.clipboard.writeText(res.cookieString).then(() => {
          showMsg('📋 Đã sao chép chuỗi Cookie vào Clipboard!', false);
        }).catch(() => {
          showMsg('❌ Không thể sao chép vào Clipboard', true);
        });
      } else {
        showMsg('❌ Không tìm thấy cookie Shopee nào!', true);
      }
    });
  });
});
