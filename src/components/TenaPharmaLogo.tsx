import React, { useId } from 'react';

interface TenaPharmaLogoProps {
  variant?: 'full' | 'icon' | 'badge';
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'custom';
  className?: string;
  theme?: 'light' | 'dark';
}

/**
 * The Cropped Emblem / Icon from the official Tena Pharma logo:
 * Cyan-to-royal-blue cloud outline enclosing a medical green cross,
 * diagonal capsule (blue & white with gloss highlight),
 * and dynamic dual green & gold swoosh orbits.
 */
export const TenaPharmaIcon: React.FC<{ className?: string; size?: number | string }> = ({
  className = 'w-10 h-10',
  size,
}) => {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      viewBox="0 0 160 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={size ? { width: size, height: size } : undefined}
      aria-label="Tena Pharma Icon"
    >
      <defs>
        {/* Blue Cloud Gradient */}
        <linearGradient id={`tpCloudGrad_${uid}`} x1="15" y1="15" x2="155" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00B4D8" />
          <stop offset="45%" stopColor="#0070EB" />
          <stop offset="100%" stopColor="#0043A8" />
        </linearGradient>

        {/* Cloud Subtle Luminous Inner Glow */}
        <linearGradient id={`tpCloudFill_${uid}`} x1="30" y1="20" x2="140" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00B4D8" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#0052CC" stopOpacity="0.02" />
        </linearGradient>

        {/* Medical Cross Gradient */}
        <linearGradient id={`tpCrossGrad_${uid}`} x1="50" y1="30" x2="105" y2="85" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00C853" />
          <stop offset="100%" stopColor="#008C2E" />
        </linearGradient>

        {/* Pill Blue Half Gradient */}
        <linearGradient id={`tpPillGrad_${uid}`} x1="0" y1="0" x2="0" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0075FF" />
          <stop offset="100%" stopColor="#003EAA" />
        </linearGradient>

        {/* Outer Green Swoosh Gradient */}
        <linearGradient id={`tpGreenSwoosh_${uid}`} x1="25" y1="130" x2="140" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00C853" />
          <stop offset="100%" stopColor="#00802B" />
        </linearGradient>

        {/* Inner Yellow Swoosh Gradient */}
        <linearGradient id={`tpYellowSwoosh_${uid}`} x1="38" y1="130" x2="135" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD000" />
          <stop offset="100%" stopColor="#FF9500" />
        </linearGradient>

        {/* Smooth Drop Shadow for 3D Pill Elevation */}
        <filter id={`tpDropShadow_${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" floodColor="#001F5C" floodOpacity="0.22" />
        </filter>
      </defs>

      {/* 1. Cloud Outline (Puffy medical cloud with smooth contours, zero clipping) */}
      <path
        d="M 40 108 
           C 22 108 10 94 10 74 
           C 10 55 24 40 42 37 
           C 48 18 68 8 90 8 
           C 114 8 134 22 138 45 
           C 148 51 156 63 156 77 
           C 156 95 142 108 124 108 
           C 110 108 58 108 40 108 Z"
        stroke={`url(#tpCloudGrad_${uid})`}
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={`url(#tpCloudFill_${uid})`}
      />

      {/* 2. Medical Cross (Centered Interior, Emerald Green) */}
      <g>
        {/* Vertical arm */}
        <rect x="74" y="34" width="18" height="48" rx="5" fill={`url(#tpCrossGrad_${uid})`} />
        {/* Horizontal arm */}
        <rect x="59" y="49" width="48" height="18" rx="5" fill={`url(#tpCrossGrad_${uid})`} />
      </g>

      {/* 3. Golden-Yellow Inner Orbital Swoosh */}
      <path
        d="M 36 114 
           C 54 130 90 130 116 115 
           C 132 105 138 90 135 80 
           C 128 91 112 104 92 112 
           C 70 120 48 120 36 114 Z"
        fill={`url(#tpYellowSwoosh_${uid})`}
      />

      {/* 4. Vibrant Green Outer Orbital Swoosh */}
      <path
        d="M 24 106 
           C 22 122 44 136 70 137 
           C 98 138 122 125 136 106 
           C 127 116 102 125 76 123 
           C 46 121 30 113 24 106 Z"
        fill={`url(#tpGreenSwoosh_${uid})`}
      />

      {/* 5. Tilted 3D Pharmaceutical Capsule (White & Royal Blue with Specular Shine) */}
      <g transform="translate(94, 80) rotate(-42)" filter={`url(#tpDropShadow_${uid})`}>
        {/* Capsule Container with Precision Border */}
        <g stroke="#003580" strokeWidth="2.8">
          {/* Upper Half (Pure Medical White) */}
          <path
            d="M -13 0 
               L -13 -13 
               C -13 -20.2 -7.2 -26 0 -26 
               C 7.2 -26 13 -20.2 13 -13 
               L 13 0 Z"
            fill="#FFFFFF"
          />

          {/* Lower Half (Rich Royal Blue) */}
          <path
            d="M -13 0 
               L -13 13 
               C -13 20.2 -7.2 26 0 26 
               C 7.2 26 13 20.2 13 13 
               L 13 0 Z"
            fill={`url(#tpPillGrad_${uid})`}
          />

          {/* Dividing Seam */}
          <line x1="-13" y1="0" x2="13" y2="0" stroke="#003580" strokeWidth="2.5" />
        </g>

        {/* Specular Gloss / Gel Shine Highlight on Blue Half */}
        <path
          d="M -6 5 
             L -6 14 
             C -6 18 -3 21 0 21 
             C 2 21 3 19 3 16 
             L 3 7 
             C 3 5 1 4 -1 4 
             C -4 4 -6 4 -6 5 Z"
          fill="#FFFFFF"
          opacity="0.85"
        />

        {/* Soft Specular Reflection on White Half */}
        <path
          d="M -6 -6 
             L -6 -15 
             C -6 -19 -3 -22 0 -22 
             C 2 -22 3 -20 3 -17 
             L 3 -6 Z"
          fill="#FFFFFF"
          opacity="0.55"
        />
      </g>
    </svg>
  );
};

/**
 * Full Tena Pharma Brand Logo Component:
 * - Left: The official Cloud + Cross + Capsule + Swoosh Emblem
 * - Middle: Vertical divider line
 * - Right: "Tena Pharma" + "Ethiopian Cloud Pharmacy Management System"
 */
export const TenaPharmaLogo: React.FC<TenaPharmaLogoProps> = ({
  variant = 'full',
  size = 'md',
  className = '',
  theme = 'light',
}) => {
  const isDark = theme === 'dark';

  // Badge/Icon-only variant
  if (variant === 'icon') {
    const sizeClasses = {
      sm: 'w-7 h-7',
      md: 'w-9 h-9',
      lg: 'w-11 h-11',
      xl: 'w-16 h-16',
      custom: '',
    }[size];

    return (
      <div className={`inline-flex items-center justify-center shrink-0 ${sizeClasses} ${className}`}>
        <TenaPharmaIcon className="w-full h-full object-contain drop-shadow-xs" />
      </div>
    );
  }

  // Full Brand Logo with Wordmark & Subtitle
  const iconSizeClass = {
    sm: 'w-8 h-8',
    md: 'w-11 h-11',
    lg: 'w-14 h-14',
    xl: 'w-20 h-20',
    custom: '',
  }[size];

  const titleSizeClass = {
    sm: 'text-base',
    md: 'text-xl',
    lg: 'text-2xl',
    xl: 'text-4xl',
    custom: '',
  }[size];

  const subtitleSizeClass = {
    sm: 'text-[9px]',
    md: 'text-[11px]',
    lg: 'text-xs',
    xl: 'text-sm',
    custom: '',
  }[size];

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      {/* 1. Cropped Cloud Icon Emblem */}
      <div className={`shrink-0 ${iconSizeClass}`}>
        <TenaPharmaIcon className="w-full h-full object-contain" />
      </div>

      {/* 2. Vertical Divider Bar */}
      <div
        className={`w-0.5 rounded-full shrink-0 ${
          size === 'sm' ? 'h-6' : size === 'lg' ? 'h-10' : size === 'xl' ? 'h-14' : 'h-8'
        } ${isDark ? 'bg-emerald-500/50' : 'bg-[#00873D]'}`}
      />

      {/* 3. Wordmark & Subtitle */}
      <div className="flex flex-col justify-center leading-none text-left">
        <div className={`font-black tracking-tight flex items-baseline gap-1 ${titleSizeClass}`}>
          <span className={isDark ? 'text-sky-400 font-extrabold' : 'text-[#0057B7] font-black'}>
            Tena
          </span>
          <span className={isDark ? 'text-emerald-400 font-extrabold' : 'text-[#009639] font-black'}>
            Pharma
          </span>
        </div>
        <p
          className={`font-semibold tracking-normal mt-1 leading-tight ${subtitleSizeClass} ${
            isDark ? 'text-slate-300' : 'text-slate-800'
          }`}
        >
          Ethiopian Cloud Pharmacy Management System
        </p>
      </div>
    </div>
  );
};
