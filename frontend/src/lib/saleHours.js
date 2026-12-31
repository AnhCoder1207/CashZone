// Các khung giờ sàn hay thêm lượt mã, theo giờ Việt Nam
import { useEffect, useState } from 'react';

const HOURS = [0, 9, 12, 15, 20, 21];
const two = (n) => String(n).padStart(2, '0');

export function saleHour(now = Date.now()) {
  const vn = new Date(now + 7 * 3600 * 1000);
  const hour = vn.getUTCHours();
  const seconds = hour * 3600 + vn.getUTCMinutes() * 60 + vn.getUTCSeconds();
  const next = HOURS.find((h) => h * 3600 > seconds);
  const left = (next === undefined ? 24 : next) * 3600 - seconds;
  return {
    open: HOURS.includes(hour) && vn.getUTCMinutes() < 25 ? `${two(hour)}:00` : '',
    next: `${two(next ?? 0)}:00`,
    left: `${two(Math.floor(left / 3600))}:${two(Math.floor((left % 3600) / 60))}:${two(left % 60)}`,
  };
}

export default function useSaleHour() {
  const [state, setState] = useState(saleHour);
  useEffect(() => {
    const timer = setInterval(() => setState(saleHour()), 1000);
    return () => clearInterval(timer);
  }, []);
  return state;
}
