export default function CashbackArt() {
  return (
    <div aria-hidden="true" className="cashback-art">
      <svg viewBox="0 0 520 400" fill="none" className="absolute inset-0 h-full w-full overflow-visible">
        <g transform="rotate(-21 260 200)" stroke="currentColor">
          <ellipse cx="260" cy="200" rx="264" ry="133" strokeDasharray="5 7" strokeWidth="1.6" opacity=".5" />
          <ellipse cx="260" cy="200" rx="280" ry="153" opacity=".22" />
          <circle cx="32" cy="133" r="5" fill="currentColor" />
          <circle cx="487" cy="268" r="4" fill="currentColor" />
        </g>
      </svg>
      <img src="/cashback-bag.webp" alt="" width="1402" height="1122" fetchpriority="high" />
    </div>
  );
}
