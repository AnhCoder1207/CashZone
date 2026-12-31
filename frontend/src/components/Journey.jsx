import { useId } from 'react';

/* Bốn vật trên đường đi của một đơn. Cùng góc nhìn, ánh sáng từ trái trên: mặt trên sáng, mặt phải tối. */
const tone = (name) => `rgb(var(--${name}))`;

function Shade({ id, from, to }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor={from} />
      <stop offset="1" stopColor={to} />
    </linearGradient>
  );
}

function Parcel({ id }) {
  return (
    <>
      <defs>
        <Shade id={`${id}a`} from="#f8e3c0" to="#ecca97" />
        <Shade id={`${id}b`} from="#e2b981" to="#cf9f62" />
        <Shade id={`${id}c`} from="#c08f55" to="#a57540" />
      </defs>
      <ellipse cx="86" cy="130" rx="60" ry="10" fill={tone('shade')} opacity=".12" />
      <path d="M80 20 138 48 80 76 22 48Z" fill={`url(#${id}a)`} />
      <path d="M22 48 80 76V134L22 106Z" fill={`url(#${id}b)`} />
      <path d="M138 48 80 76V134L138 106Z" fill={`url(#${id}c)`} />
      <path d="M45.2 36.8 56.8 31.2 114.8 59.2 103.2 64.8Z" fill={tone('brand-500')} />
      <path d="M103.2 64.8 114.8 59.2V80L109 78 103.2 85.6Z" fill={tone('brand-700')} />
      <path d="M31 72.5 60 86.5V110L31 96Z" fill="#fff" opacity=".95" />
      <path d="M36 82 54 90.7M36 89 48 94.8" stroke="#a57540" strokeWidth="3" strokeLinecap="round" opacity=".7" />
      <path d="M22 48 80 76 138 48" fill="none" stroke="#fff" strokeWidth="1.5" opacity=".5" />
    </>
  );
}

function Slip({ id }) {
  return (
    <>
      <defs>
        <Shade id={`${id}a`} from="#ffffff" to="#e9f1ec" />
        <Shade id={`${id}b`} from={tone('brand-400')} to={tone('brand-600')} />
      </defs>
      <ellipse cx="88" cy="131" rx="52" ry="9" fill={tone('shade')} opacity=".12" />
      <g transform="matrix(.94 .3 0 1 36 6)">
        <path d="M94 8 100 4V104L94 110Z" fill="#c3d3ca" />
        <path d="M0 6Q0 0 6 0H88Q94 0 94 6V110L82 102 70.5 110 58.7 102 47 110 35.2 102 23.5 110 11.7 102 0 110Z" fill={`url(#${id}a)`} />
        <path d="M0 6Q0 0 6 0H88Q94 0 94 6V22H0Z" fill={`url(#${id}b)`} />
        <path d="M12 11H46" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
        <rect x="12" y="32" width="24" height="24" rx="4" fill="#ecca97" />
        <path d="M18 41h12v10H18zM21 41v-2.5a3 3 0 0 1 6 0V41" fill="none" stroke="#8a5f2e" strokeWidth="2" strokeLinejoin="round" />
        <path d="M46 37H80M46 48H68" stroke="#a9bdb2" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M12 70H44M12 82H36" stroke="#c9d7cf" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M62 70H82" stroke={tone('accent-500')} strokeWidth="5.5" strokeLinecap="round" />
        <path d="M68 82H82" stroke="#c9d7cf" strokeWidth="4.5" strokeLinecap="round" />
      </g>
    </>
  );
}

function Stamp({ id }) {
  return (
    <>
      <defs>
        <Shade id={`${id}a`} from="#ffffff" to="#e4eee8" />
        <Shade id={`${id}b`} from={tone('brand-400')} to={tone('brand-700')} />
        <linearGradient id={`${id}c`} x1="0" x2="1">
          <stop offset="0" stopColor="#e9c08a" />
          <stop offset=".5" stopColor="#cb965a" />
          <stop offset="1" stopColor="#94673a" />
        </linearGradient>
        <radialGradient id={`${id}d`} cx=".35" cy=".28" r=".8">
          <stop offset="0" stopColor="#f6dcb6" />
          <stop offset=".45" stopColor="#d6a368" />
          <stop offset="1" stopColor="#94673a" />
        </radialGradient>
      </defs>
      <ellipse cx="82" cy="131" rx="64" ry="9" fill={tone('shade')} opacity=".12" />
      <path d="M12 98V104L80 137 150 104V98L80 131Z" fill="#bfd0c6" />
      <path d="M80 65 150 98 80 131 12 98Z" fill={`url(#${id}a)`} />
      <g transform="matrix(.9 .43 -.9 .43 60 78)" fill="none" stroke={tone('brand-600')} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="22" cy="22" r="19" strokeWidth="4" />
      </g>
      <path d="M47.5 96.5 56 102.5 72 90.5" fill="none" stroke={tone('brand-600')} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M72 74V86L104 101 138 85V73L104 89Z" fill={tone('brand-800')} />
      <path d="M104 58 138 73 104 89 72 74Z" fill={`url(#${id}b)`} />
      <path d="M94 42Q97 62 92 70 104 79 117 70 112 62 115 42Z" fill={`url(#${id}c)`} />
      <circle cx="104.5" cy="32" r="18" fill={`url(#${id}d)`} />
    </>
  );
}

function Wallet({ id }) {
  return (
    <>
      <defs>
        <Shade id={`${id}a`} from={tone('brand-600')} to={tone('brand-800')} />
        <Shade id={`${id}b`} from="#d7f2e4" to="#8fd3b2" />
        <Shade id={`${id}c`} from="#fbd58c" to="#e09a2c" />
      </defs>
      <ellipse cx="86" cy="131" rx="62" ry="10" fill={tone('shade')} opacity=".12" />
      <g transform="matrix(.94 .3 0 1 22 4)">
        <g>
          <rect x="22" y="4" width="78" height="56" rx="4" fill={`url(#${id}b)`} transform="rotate(-7 60 40)" />
          <circle cx="60" cy="24" r="10" fill="none" stroke={tone('brand-700')} strokeWidth="3" opacity=".55" transform="rotate(-7 60 40)" />
          <rect x="16" y="16" width="82" height="50" rx="4" fill="#bfe7d1" />
          <circle cx="57" cy="30" r="8" fill="none" stroke={tone('brand-700')} strokeWidth="3" opacity=".6" />
        </g>
        <path d="M112 38 120 33V92Q120 100 112 104Z" fill={tone('brand-950')} />
        <rect x="0" y="36" width="114" height="70" rx="10" fill={`url(#${id}a)`} />
        <path d="M6 44H108" stroke="#fff" strokeOpacity=".28" strokeWidth="2" strokeDasharray="5 4" />
        <path d="M80 60H114V84H80A12 12 0 0 1 80 60Z" fill={tone('brand-500')} />
        <circle cx="83" cy="72" r="6" fill={`url(#${id}c)`} />
      </g>
    </>
  );
}

const THINGS = { parcel: Parcel, slip: Slip, stamp: Stamp, wallet: Wallet };

export function JourneyThing({ name, className = '' }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const Thing = THINGS[name];
  return (
    <svg viewBox="0 0 160 144" aria-hidden="true" className={className}>
      <Thing id={id} />
    </svg>
  );
}

/** Đường đi của đơn: ngang trên màn rộng, dọc trên điện thoại. */
export default function Journey({ steps, className = '' }) {
  return (
    <ol className={`journey ${className}`}>
      {steps.map((step) => (
        <li key={step.title} className="journey-step">
          <JourneyThing name={step.thing} className="journey-thing" />
          <div className="min-w-0">
            <h3 className="text-lg font-bold">{step.title}</h3>
            <p className="mt-1 soft">{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
