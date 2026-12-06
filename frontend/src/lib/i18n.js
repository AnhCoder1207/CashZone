import { useState, useEffect } from 'react';

const dictionary = {
  vi: {
    home: 'Trang chủ',
    vouchers: 'Mã giảm giá',
    deals: 'Săn Deal',
    links: 'Tạo link hoàn tiền',
    saved: 'Sản phẩm đã lưu',
    orders: 'Đơn hàng',
    wallet: 'Ví của tôi',
    withdraw: 'Rút tiền',
    rewards: 'Săn thưởng',
    referrals: 'Giới thiệu bạn bè',
    guide: 'Hướng dẫn Bot',
    profile: 'Cấu hình hồ sơ',
    login: 'Đăng nhập',
    register: 'Đăng ký tài khoản',
    logout: 'Đăng xuất ví',
    copy: 'Sao chép',
    copied: 'Đã chép!',
    search: 'Tìm kiếm...',
    saveForLater: '❤️ Lưu để mua sau',
    convertNow: '⚡ Tạo Link Hoàn Tiền',
  },
  en: {
    home: 'Home',
    vouchers: 'Vouchers',
    deals: 'Deals',
    links: 'Convert Link',
    saved: 'Saved Products',
    orders: 'Orders',
    wallet: 'My Wallet',
    withdraw: 'Withdraw',
    rewards: 'Rewards',
    referrals: 'Referrals',
    guide: 'Bot Guide',
    profile: 'Profile',
    login: 'Log In',
    register: 'Sign Up',
    logout: 'Log Out',
    copy: 'Copy',
    copied: 'Copied!',
    search: 'Search...',
    saveForLater: '❤️ Save for later',
    convertNow: '⚡ Generate Cashback Link',
  },
};

export function getLang() {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('cashzone_lang') || 'vi';
  }
  return 'vi';
}

export function setLang(lang) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('cashzone_lang', lang);
    window.location.reload();
  }
}

export function t(key) {
  const lang = getLang();
  return dictionary[lang]?.[key] || dictionary.vi[key] || key;
}
