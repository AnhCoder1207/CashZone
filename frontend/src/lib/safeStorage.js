// Một số khung web trong ứng dụng tắt bộ nhớ của trang: localStorage là null hoặc báo lỗi khi đọc.
// Khi đó dùng bộ nhớ tạm để trang vẫn mở được; đóng trang thì mất, khách đăng nhập lại.
function memory() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(String(key)) ? map.get(String(key)) : null),
    setItem: (key, value) => void map.set(String(key), String(value)),
    removeItem: (key) => void map.delete(String(key)),
    clear: () => map.clear(),
    key: (index) => [...map.keys()][index] ?? null,
    get length() {
      return map.size;
    },
  };
}

for (const name of ['localStorage', 'sessionStorage']) {
  let works = false;
  try {
    window[name].setItem('cz_probe', '1');
    window[name].removeItem('cz_probe');
    works = true;
  } catch {
    works = false;
  }
  if (!works) {
    try {
      Object.defineProperty(window, name, { configurable: true, value: memory() });
    } catch {
      /* trình duyệt không cho thay thì đành để nguyên */
    }
  }
}
