import React from 'react';

// Truly backgroundless transparent RGBA versions of the 4 user-uploaded colorful icons
const UPLOADED = {
  calendar: '/icons/calendar-clean.png',
  check: '/icons/check-clean.png',
  sales: '/icons/sales-clean.png',
  cancel: '/icons/cancel-clean.png',
} as const;

export type ColorIconName =
  | 'calendar'
  | 'check'
  | 'sales'
  | 'cancel'
  | 'home'
  | 'clients'
  | 'pos'
  | 'inventory'
  | 'reports'
  | 'qr'
  | 'invoice'
  | 'crown'
  | 'lock'
  | 'bell'
  | 'globe'
  | 'alert'
  | 'clock'
  | 'logout'
  | 'shield'
  | 'megaphone'
  | 'membership'
  | 'team'
  | 'settings'
  | 'academy'
  | 'loans'
  | 'insurance';

interface ColorIconProps {
  name: ColorIconName;
  size?: number;
  className?: string;
  alt?: string;
  framed?: boolean;
}

/**
 * Unified vivid flat-color icon family matching the 4 user-uploaded icons
 * (calendar, green check, sales growth bars, red cancel ring).
 */
export const ColorIcon: React.FC<ColorIconProps> = ({
  name,
  size = 22,
  className = '',
  alt = '',
  framed = false,
}) => {
  const inner = renderIcon(name, size);

  if (!framed) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center ${className}`}
        style={{width: size, height: size}}
        aria-hidden={alt === ''}
      >
        {inner}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl bg-[#FAF4F7] ${className}`}
      style={{width: size + 16, height: size + 16, padding: 6}}
      aria-hidden={alt === ''}
    >
      {inner}
    </span>
  );
};

function renderIcon(name: ColorIconName, size: number) {
  if (name === 'calendar' || name === 'check' || name === 'sales' || name === 'cancel') {
    return (
      <img
        src={UPLOADED[name]}
        alt=""
        width={size}
        height={size}
        className="h-full w-full object-contain"
        draggable={false}
      />
    );
  }

  const common = {
    width: '100%',
    height: '100%',
    viewBox: '0 0 32 32',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
  };

  switch (name) {
    case 'home':
      return (
        <svg {...common}>
          <path d="M6 15.5L16 6l10 9.5V26a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V15.5Z" fill="#FFE6EE" stroke="#230816" strokeWidth="2" strokeLinejoin="round" />
          <path d="M3.5 16L16 4l12.5 12" stroke="#E11D62" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="13" y="18.5" width="6" height="9.5" rx="1.5" fill="#F59E0B" stroke="#230816" strokeWidth="1.8" />
        </svg>
      );

    case 'clients':
      return (
        <svg {...common}>
          <circle cx="21.5" cy="11.5" r="4" fill="#38BDF8" stroke="#1E1B2E" strokeWidth="1.8" />
          <path d="M16 25c0-3.3 2.5-5.8 5.8-5.8 2.9 0 5.4 2.1 5.7 5.8H16Z" fill="#0EA5E9" stroke="#1E1B2E" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="11.5" cy="10.5" r="4.8" fill="#FCD34D" stroke="#1E1B2E" strokeWidth="1.9" />
          <path d="M4 26c0-4.4 3.4-7.5 7.5-7.5S19 21.6 19 26H4Z" fill="#EC4899" stroke="#1E1B2E" strokeWidth="1.9" strokeLinejoin="round" />
        </svg>
      );

    case 'pos':
      return (
        <svg {...common}>
          <rect x="3" y="7" width="26" height="18" rx="3.5" fill="#10B981" stroke="#14231C" strokeWidth="2" />
          <rect x="3" y="11" width="26" height="4.5" fill="#065F46" />
          <rect x="7" y="18.5" width="6.5" height="4" rx="1" fill="#FCD34D" stroke="#14231C" strokeWidth="1.4" />
          <line x1="17" y1="20.5" x2="24.5" y2="20.5" stroke="#ECFDF5" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'inventory':
      return (
        <svg {...common}>
          <path d="M16 4l11.5 6.2v11.6L16 28 4.5 21.8V10.2L16 4Z" fill="#FBBF24" stroke="#241508" strokeWidth="2" strokeLinejoin="round" />
          <path d="M16 4l11.5 6.2L16 16.4 4.5 10.2 16 4Z" fill="#FDE68A" stroke="#241508" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M16 16.4V28" stroke="#241508" strokeWidth="2" />
          <path d="M10 7.1l11.5 6.2v4.2l-3.5-1.9v-1.8L6.8 8.9 10 7.1Z" fill="#E11D62" />
        </svg>
      );

    case 'reports':
      return (
        <svg {...common}>
          <circle cx="15" cy="17" r="11" fill="#2563EB" stroke="#172038" strokeWidth="2" />
          <path d="M15 17V6a11 11 0 0 1 11 11H15Z" fill="#EC4899" stroke="#172038" strokeWidth="2" strokeLinejoin="round" />
          <path d="M15 17h11a11 11 0 0 1-5 9.2L15 17Z" fill="#FBBF24" stroke="#172038" strokeWidth="2" strokeLinejoin="round" />
          <path d="M15 17l6 9.2A11 11 0 0 1 10 26.8L15 17Z" fill="#10B981" stroke="#172038" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );

    case 'qr':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="26" height="26" rx="5.5" fill="#4C9B36" stroke="#183011" strokeWidth="2" />
          <rect x="7" y="7" width="7" height="7" rx="1.2" fill="#FFFFFF" />
          <rect x="9.2" y="9.2" width="2.6" height="2.6" fill="#234918" />
          <rect x="18" y="7" width="7" height="7" rx="1.2" fill="#FFFFFF" />
          <rect x="20.2" y="9.2" width="2.6" height="2.6" fill="#234918" />
          <rect x="7" y="18" width="7" height="7" rx="1.2" fill="#FFFFFF" />
          <rect x="9.2" y="20.2" width="2.6" height="2.6" fill="#234918" />
          <rect x="18" y="18" width="3" height="3" fill="#FDE047" />
          <rect x="22" y="18" width="3" height="3" fill="#FFFFFF" />
          <rect x="18" y="22" width="3" height="3" fill="#FFFFFF" />
          <rect x="22" y="22" width="3" height="3" fill="#FDE047" />
        </svg>
      );

    case 'invoice':
      return (
        <svg {...common}>
          <path d="M7 4h18v24l-3-2-3 2-3-2-3 2-3-2-3 2V4Z" fill="#FFFFFF" stroke="#1F1622" strokeWidth="2" strokeLinejoin="round" />
          <line x1="11" y1="10" x2="21" y2="10" stroke="#EC4899" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="11" y1="15" x2="18" y2="15" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
          <circle cx="21" cy="20" r="4.5" fill="#10B981" stroke="#14231C" strokeWidth="1.6" />
          <path d="M19.2 20l1.3 1.3 2.4-2.6" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'crown':
      return (
        <svg {...common}>
          <path d="M4 23L6.5 9l6 5.5L16 6l3.5 8.5L25.5 9 28 23H4Z" fill="#FACC15" stroke="#2D1A00" strokeWidth="2" strokeLinejoin="round" />
          <rect x="4.5" y="22.5" width="23" height="4" rx="1.5" fill="#F59E0B" stroke="#2D1A00" strokeWidth="1.8" />
          <circle cx="16" cy="18.2" r="2.1" fill="#E11D62" />
        </svg>
      );

    case 'lock':
      return (
        <svg {...common}>
          <path d="M10.5 14v-3.5a5.5 5.5 0 0 1 11 0V14" stroke="#26141E" strokeWidth="2.8" strokeLinecap="round" />
          <rect x="6" y="13.5" width="20" height="14.5" rx="3.5" fill="#FBBF24" stroke="#26141E" strokeWidth="2" />
          <circle cx="16" cy="20" r="2.3" fill="#E11D62" />
          <path d="M16 22v2.6" stroke="#26141E" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'bell':
      return (
        <svg {...common}>
          <path d="M16 5a7 7 0 0 0-7 7v5.5L6.5 21h19L23 17.5V12a7 7 0 0 0-7-7Z" fill="#FBBF24" stroke="#261905" strokeWidth="2" strokeLinejoin="round" />
          <path d="M13.5 24.5a2.5 2.5 0 0 0 5 0" stroke="#261905" strokeWidth="2" strokeLinecap="round" />
          <circle cx="23" cy="8.5" r="4" fill="#EF4444" stroke="#FFFFFF" strokeWidth="1.5" />
        </svg>
      );

    case 'globe':
      return (
        <svg {...common}>
          <circle cx="16" cy="16" r="12" fill="#38BDF8" stroke="#10253A" strokeWidth="2" />
          <path d="M11 8c2.2 1.2 2 4 .5 5.5s-1.2 4 1 5.5 4.2.5 4.2 3.5c0 1.2-.5 2.5-1.2 3.5" fill="#22C55E" />
          <path d="M19 7c2 1.5 5 2 5 5.5 0 2.5-2.5 2.8-3 5s1.2 3.5 2.5 4.5" fill="#22C55E" />
          <ellipse cx="16" cy="16" rx="12" ry="4.5" stroke="#10253A" strokeWidth="1.5" strokeOpacity="0.45" />
        </svg>
      );

    case 'alert':
      return (
        <svg {...common}>
          <path d="M16 4L28.5 26H3.5L16 4Z" fill="#FACC15" stroke="#2A1B02" strokeWidth="2" strokeLinejoin="round" />
          <line x1="16" y1="12" x2="16" y2="18.5" stroke="#2A1B02" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="16" cy="22.5" r="1.6" fill="#2A1B02" />
        </svg>
      );

    case 'clock':
      return (
        <svg {...common}>
          <circle cx="16" cy="16" r="12" fill="#38BDF8" stroke="#142336" strokeWidth="2" />
          <circle cx="16" cy="16" r="8.6" fill="#FFFFFF" />
          <path d="M16 10.5V16l4 2.5" stroke="#E11D62" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="16" cy="16" r="1.6" fill="#142336" />
        </svg>
      );

    case 'logout':
      return (
        <svg {...common}>
          <rect x="4" y="5" width="14" height="22" rx="2.5" fill="#FFE4EE" stroke="#2A0B1B" strokeWidth="2" />
          <path d="M15 16h12m0 0-4.2-4.2M27 16l-4.2 4.2" stroke="#E11D62" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'shield':
      return (
        <svg {...common}>
          <path d="M16 3.5L27 7.8v7.6c0 6.5-4.7 11.4-11 13.1C9.7 26.8 5 21.9 5 15.4V7.8L16 3.5Z" fill="#10B981" stroke="#0F291E" strokeWidth="2" strokeLinejoin="round" />
          <path d="M11.5 16l3.2 3.2 6.3-6.5" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'megaphone':
      return (
        <svg {...common}>
          <path d="M10 19l2.4 7.2a1.6 1.6 0 0 0 3-.9L13.5 19H10Z" fill="#F59E0B" stroke="#24121B" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M6 12.5h5l13-6.5v19l-13-6.5H6a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2Z" fill="#EC4899" stroke="#24121B" strokeWidth="2" strokeLinejoin="round" />
          <path d="M11 12.5v6" stroke="#24121B" strokeWidth="2" />
          <circle cx="24" cy="15.5" r="2.4" fill="#FDE047" stroke="#24121B" strokeWidth="1.6" />
        </svg>
      );

    case 'membership':
      return (
        <svg {...common}>
          <rect x="3" y="6.5" width="26" height="19" rx="4" fill="#FACC15" stroke="#2D1A00" strokeWidth="2" />
          <path d="M3 12.5h26" stroke="#2D1A00" strokeWidth="2" />
          <path d="M3 9.5c0-1.66 1.34-3 3-3h20c1.66 0 3 1.34 3 3v3H3v-3Z" fill="#E11D62" />
          <path d="M10 19l1.3 2.6 2.9.4-2.1 2 .5 2.9L10 25.5l-2.6 1.4.5-2.9-2.1-2 2.9-.4L10 19Z" fill="#FFFFFF" stroke="#2D1A00" strokeWidth="1.1" strokeLinejoin="round" />
          <line x1="17" y1="20.5" x2="25" y2="20.5" stroke="#2D1A00" strokeWidth="2.1" strokeLinecap="round" />
          <line x1="17" y1="23.5" x2="22" y2="23.5" stroke="#92400E" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'team':
      return (
        <svg {...common}>
          <circle cx="22" cy="11" r="3.6" fill="#34D399" stroke="#18221D" strokeWidth="1.7" />
          <path d="M17.5 24c0-3 2.1-5.2 4.8-5.2 2.4 0 4.5 1.8 4.7 5.2h-9.5Z" fill="#10B981" stroke="#18221D" strokeWidth="1.7" strokeLinejoin="round" />
          <circle cx="11.5" cy="10.2" r="4.5" fill="#FDE047" stroke="#241508" strokeWidth="1.8" />
          <path d="M4.5 25c0-4 3.1-7 7-7s7 3 7 7h-14Z" fill="#A855F7" stroke="#21122E" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="24" cy="21" r="3.2" fill="#EC4899" stroke="#FFFFFF" strokeWidth="1.4" />
        </svg>
      );

    case 'settings':
      return (
        <svg {...common}>
          <path
            d="M13.6 4h4.8l.9 3.1a9.4 9.4 0 0 1 2.5 1.4l3-.9 2.4 4.1-2.2 2.2a9.6 9.6 0 0 1 0 2.9l2.2 2.2-2.4 4.1-3-.9a9.4 9.4 0 0 1-2.5 1.4l-.9 3.1h-4.8l-.9-3.1a9.4 9.4 0 0 1-2.5-1.4l-3 .9-2.4-4.1 2.2-2.2a9.6 9.6 0 0 1 0-2.9L4.8 11.7l2.4-4.1 3 .9a9.4 9.4 0 0 1 2.5-1.4L13.6 4Z"
            fill="#CBD5E1"
            stroke="#1E293B"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="16" r="4.6" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.9" />
          <circle cx="16" cy="16" r="2" fill="#A80D47" />
        </svg>
      );

    case 'academy':
      return (
        <svg {...common}>
          <path d="M16 5L3 11.5 16 18l13-6.5L16 5Z" fill="#7C3AED" stroke="#1E1038" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M8.5 14.5v5.5c0 2.5 3.4 4.5 7.5 4.5s7.5-2 7.5-4.5v-5.5L16 18l-7.5-3.5Z" fill="#A855F7" stroke="#1E1038" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M26.5 13v7.5" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="26.5" cy="22" r="2" fill="#FACC15" stroke="#1E1038" strokeWidth="1.2" />
        </svg>
      );

    case 'loans':
      return (
        <svg {...common}>
          <path d="M4 12.5L16 5l12 7.5H4Z" fill="#0EA5E9" stroke="#0C2D48" strokeWidth="1.9" strokeLinejoin="round" />
          <rect x="6" y="12.5" width="20" height="11.5" rx="1.5" fill="#FFFFFF" stroke="#0C2D48" strokeWidth="1.8" />
          <path d="M10.5 14.5v7.5M16 14.5v7.5M21.5 14.5v7.5" stroke="#0284C7" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="4" y="24" width="24" height="3.2" rx="1.2" fill="#10B981" stroke="#0C2D48" strokeWidth="1.7" />
        </svg>
      );

    case 'insurance':
      return (
        <svg {...common}>
          <path d="M16 4c-6.8 0-11.5 4.4-12 10.5h24C27.5 8.4 22.8 4 16 4Z" fill="#EC4899" stroke="#240717" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M16 4v21a3 3 0 0 1-6 0" stroke="#240717" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="23.5" cy="22" r="5" fill="#10B981" stroke="#0F291E" strokeWidth="1.7" />
          <path d="M21.3 22l1.6 1.6 3-3.1" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}
