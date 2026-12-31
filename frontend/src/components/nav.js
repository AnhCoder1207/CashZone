// Mọi mục của trang, theo việc khách muốn làm. Thanh bên, menu điện thoại và đầu trang đều đọc từ đây.
export const GROUPS = [
  {
    id: 'cashback',
    label: 'Hoàn tiền',
    icon: 'wallet',
    items: [
      { to: '/dashboard', label: 'Tổng quan ví', icon: 'home', member: true },
      { to: '/orders', label: 'Đơn hàng', icon: 'orders', member: true },
      { to: '/withdraw', label: 'Rút tiền', icon: 'withdraw', member: true },
      { to: '/links', label: 'Link đã tạo', icon: 'link', member: true },
    ],
  },
  {
    id: 'offers',
    label: 'Ưu đãi',
    icon: 'tag',
    items: [
      { to: '/vouchers', label: 'Mã giảm giá', icon: 'tag' },
      { to: '/deals', label: 'Deal giá thấp', icon: 'flame' },
      { to: '/highlands', label: 'Voucher Highlands', icon: 'coffee', also: ['/highlands-vouchers'] },
      { to: '/saved', label: 'Sản phẩm đã lưu', icon: 'bookmark', member: true },
    ],
  },
  {
    id: 'rewards',
    label: 'Nhận thưởng',
    icon: 'gift',
    items: [
      { to: '/rewards', label: 'Điểm danh', icon: 'calendar', also: ['/diem-danh', '/checkin'] },
      { to: '/missions', label: 'Nhiệm vụ', icon: 'target', counts: 'unclaimed' },
      { to: '/referrals', label: 'Mời bạn bè', icon: 'users', member: true },
      { to: '/membership', label: 'Hạng thành viên', icon: 'award' },
    ],
  },
  {
    id: 'help',
    label: 'Trợ giúp',
    icon: 'guide',
    items: [
      { to: '/claim', label: 'Tìm đơn thiếu', icon: 'claim', member: true },
      { to: '/guide', label: 'Hướng dẫn', icon: 'guide' },
      { to: '/guide?tab=telegram', label: 'Bot Telegram', icon: 'bot' },
      { to: '/blog', label: 'Mẹo mua sắm', icon: 'file' },
    ],
  },
];

export function isCurrent(item, location) {
  const [path, query] = item.to.split('?');
  const here = location.pathname.replace(/\/$/, '') || '/';
  if (path === '/guide') {
    const telegram = new URLSearchParams(location.search).get('tab') === 'telegram';
    return here === path && Boolean(query) === telegram;
  }
  return [path, ...(item.also || [])].some((one) => here === one || here.startsWith(`${one}/`));
}

export const isStaff = (user) => ['admin', 'super_admin', 'finance', 'support'].includes(user?.role);

// Trang chỉ có một bài đọc hoặc một mẫu ngắn: giữ đầu trang công khai cả khi đã đăng nhập.
const OUTSIDE = ['/', '/login', '/register', '/verify-email', '/auth/callback', '/forgot-password', '/reset-password', '/terms', '/privacy', '/about', '/cookies', '/payment-policy', '/shipping-policy', '/return-policy', '/delete-account'];
export const inWorkspace = (pathname) => !OUTSIDE.includes(pathname.replace(/\/$/, '') || '/');

export const openLinkBox = () => window.dispatchEvent(new Event('open-quick-link-sheet'));
export const openInstall = () => window.dispatchEvent(new CustomEvent('open-pwa-modal'));
export const openSupport = (tab) => window.dispatchEvent(new CustomEvent('open-support', { detail: { tab } }));
