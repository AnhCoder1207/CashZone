import { useState } from 'react';
import { getFrontendBrand } from '../lib/brandConfig';
import Icon from './Icon';

/** Ảnh món hàng. Ảnh hỏng thì thử kho ảnh thứ hai của Sộp Pe, rồi tới logo nơi bán. */
export default function Thumb({ src, platform, className = 'h-16 w-16' }) {
  const [step, setStep] = useState(0);
  const brand = platform ? getFrontendBrand(platform) : null;
  const second = String(src || '').replace('down-vn.img.susercontent.com', 'cf.shopee.vn');
  const now = step === 0 ? src : step === 1 && second !== src ? second : '';
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-white ${className}`}>
      {now ? (
        <img key={now} src={now} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setStep((n) => n + 1)} />
      ) : brand?.logoUrl ? (
        <img src={brand.logoUrl} alt="" className="h-1/2 w-1/2 object-contain" />
      ) : (
        <Icon name="shopping-bag" size={26} className="text-brand-700" />
      )}
    </span>
  );
}
