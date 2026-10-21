import type { Category } from '../lib/types';

/** Line illustrations used until the owner uploads real photos. */
export function CategoryArt({ category, className }: { category: Category; className?: string }) {
  return (
    <svg viewBox="0 0 400 400" className={className} role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id={`bg-${category}`} cx="50%" cy="40%" r="75%">
          <stop offset="0" stopColor="#F4EEE4" />
          <stop offset="1" stopColor="#E6DCCB" />
        </radialGradient>
      </defs>
      <rect width="400" height="400" fill={`url(#bg-${category})`} />
      <ellipse cx="200" cy="338" rx="120" ry="12" fill="#22211F" opacity=".07" />
      {category === 'perfumes' && (
        <g>
          <rect x="168" y="88" width="64" height="54" rx="6" fill="#22211F" />
          <rect x="184" y="142" width="32" height="20" fill="#3A3835" />
          <rect x="118" y="160" width="164" height="176" rx="24" fill="#E9D9B8" stroke="#22211F" strokeWidth="3" />
          <rect x="132" y="232" width="136" height="90" rx="14" fill="#D9C39A" opacity=".55" />
          <rect x="150" y="196" width="100" height="58" rx="3" fill="#F7F4EE" stroke="#22211F" strokeWidth="1.5" />
          <text x="200" y="232" textAnchor="middle" fontFamily="'Cormorant Garamond', Georgia, serif" fontSize="28" fill="#22211F" direction="ltr">
            Duo
          </text>
          <path d="M136 176c0 20 0 60 0 120" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".45" />
        </g>
      )}
      {category === 'watches' && (
        <g>
          <rect x="166" y="54" width="68" height="100" rx="12" fill="#6B4F35" />
          <rect x="166" y="246" width="68" height="100" rx="12" fill="#6B4F35" />
          <path d="M176 70h48M176 330h48" stroke="#4E3826" strokeWidth="3" />
          <rect x="268" y="190" width="14" height="20" rx="3" fill="#B39663" />
          <circle cx="200" cy="200" r="76" fill="#B39663" />
          <circle cx="200" cy="200" r="66" fill="#F7F4EE" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * Math.PI) / 6;
            const r1 = i % 3 === 0 ? 50 : 55;
            return (
              <line
                key={i}
                x1={200 + Math.sin(a) * r1}
                y1={200 - Math.cos(a) * r1}
                x2={200 + Math.sin(a) * 60}
                y2={200 - Math.cos(a) * 60}
                stroke="#22211F"
                strokeWidth={i % 3 === 0 ? 3 : 1.5}
              />
            );
          })}
          <line x1="200" y1="200" x2="200" y2="158" stroke="#22211F" strokeWidth="4" strokeLinecap="round" />
          <line x1="200" y1="200" x2="232" y2="214" stroke="#22211F" strokeWidth="3" strokeLinecap="round" />
          <circle cx="200" cy="200" r="5" fill="#22211F" />
        </g>
      )}
      {category === 'wallets' && (
        <g>
          <rect x="92" y="128" width="216" height="156" rx="18" fill="#5A3F2A" />
          <rect x="104" y="140" width="192" height="132" rx="12" fill="none" stroke="#E9D9B8" strokeWidth="1.5" strokeDasharray="5 5" opacity=".7" />
          <path d="M92 168h216v-22a18 18 0 0 0-18-18H110a18 18 0 0 0-18 18v22Z" fill="#6B4F35" />
          <rect x="226" y="186" width="82" height="44" rx="10" fill="#6B4F35" />
          <circle cx="250" cy="208" r="8" fill="#C9AE7C" />
        </g>
      )}
      {category === 'rings' && (
        <g fill="none">
          <circle cx="170" cy="214" r="64" stroke="#C9A96A" strokeWidth="16" />
          <circle cx="170" cy="214" r="64" stroke="#E9D9B8" strokeWidth="4" opacity=".7" />
          <circle cx="236" cy="200" r="60" stroke="#A9A6A0" strokeWidth="14" />
          <circle cx="236" cy="200" r="60" stroke="#E4E2DD" strokeWidth="3" opacity=".8" />
          <path d="M158 140l12-16 12 16-12 12-12-12Z" fill="#F7F4EE" stroke="#22211F" strokeWidth="2" />
        </g>
      )}
    </svg>
  );
}
