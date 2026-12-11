import React, { useEffect, useState } from 'react';

interface SplashScreenProps {
  durationMs?: number;
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  durationMs = 2500,
  onComplete,
}) => {
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, Math.max(400, durationMs - 320));

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, durationMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [durationMs, onComplete]);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden select-none transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(ellipse at 50% 42%, #ffe478 0%, #ffa818 38%, #e86200 74%, #9a2f00 100%)',
      }}
    >
      {/* Rotating Golden Sunburst Rays */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[190vmax] h-[190vmax] opacity-25 animate-[spin_26s_linear_infinite]"
        style={{
          background:
            'repeating-conic-gradient(from 0deg, rgba(255,250,205,0.55) 0deg 10deg, transparent 10deg 22.5deg)',
        }}
      />

      {/* Glossy Top Specular Arc */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-1/2 left-1/2 -translate-x-1/2 w-[140vw] h-[95vh] rounded-full bg-gradient-to-b from-white/35 via-white/10 to-transparent blur-xl"
      />

      {/* Landscape-First Studio Splash Content */}
      <div className="relative z-10 flex flex-col items-center justify-center w-full max-w-[780px] px-6 py-4 text-center">
        {/* Custom Cartoon Vector Emblem: Fierce Golden King Snake Wearing Crown */}
        <div className="animate-splash-pop relative w-36 h-36 sm:w-44 sm:h-44 [@media(max-height:430px)]:w-28 [@media(max-height:430px)]:h-28 mb-2.5 sm:mb-3.5 drop-shadow-[0_14px_26px_rgba(92,28,0,0.55)]">
          <svg
            viewBox="0 0 240 240"
            className="w-full h-full overflow-visible"
            role="img"
            aria-label="Gaurav Studios Golden King Snake Emblem"
          >
            <defs>
              <radialGradient id="medallionBg" cx="50%" cy="40%" r="60%">
                <stop offset="0%" stopColor="#1e75cc" />
                <stop offset="65%" stopColor="#124a8a" />
                <stop offset="100%" stopColor="#092852" />
              </radialGradient>
              <linearGradient id="goldRim" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fff9c4" />
                <stop offset="35%" stopColor="#ffd43b" />
                <stop offset="75%" stopColor="#f58a00" />
                <stop offset="100%" stopColor="#a64b00" />
              </linearGradient>
              <linearGradient id="snakeGold" x1="20%" y1="0%" x2="80%" y2="100%">
                <stop offset="0%" stopColor="#fff39e" />
                <stop offset="32%" stopColor="#ffcb2b" />
                <stop offset="72%" stopColor="#f08c00" />
                <stop offset="100%" stopColor="#9c4200" />
              </linearGradient>
              <linearGradient id="snakeBelly" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fff7c2" />
                <stop offset="100%" stopColor="#f2b238" />
              </linearGradient>
              <linearGradient id="crownGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fffbd1" />
                <stop offset="48%" stopColor="#ffd633" />
                <stop offset="100%" stopColor="#d97706" />
              </linearGradient>
              <linearGradient id="eyeGlow" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#d9ff66" />
                <stop offset="100%" stopColor="#00d67a" />
              </linearGradient>
            </defs>

            {/* Outer Gilded Shield Medallion */}
            <circle cx="120" cy="128" r="96" fill="url(#goldRim)" stroke="#5c2100" strokeWidth="5" />
            <circle cx="120" cy="128" r="85" fill="url(#medallionBg)" stroke="#ffe885" strokeWidth="3" />

            {/* Subtle Honeycomb Accent inside Medallion */}
            <g opacity="0.22" stroke="#7dd3fc" strokeWidth="1.5" fill="none">
              <polygon points="120,64 142,77 142,102 120,115 98,102 98,77" />
              <polygon points="82,112 104,125 104,150 82,163 60,150 60,125" />
              <polygon points="158,112 180,125 180,150 158,163 136,150 136,125" />
            </g>

            {/* Coiled Muscular Golden Snake Body */}
            <path
              d="M52 162 C44 128, 72 108, 120 112 C168 116, 196 134, 186 168 C178 194, 148 206, 118 204 C82 202, 58 188, 52 162 Z"
              fill="url(#snakeGold)"
              stroke="#4d1c00"
              strokeWidth="5.5"
              strokeLinejoin="round"
            />
            {/* Metallic Belly Scales */}
            <path
              d="M74 176 C94 192, 146 194, 168 174 C156 196, 134 202, 116 201 C92 200, 78 190, 74 176 Z"
              fill="url(#snakeBelly)"
              stroke="#78350f"
              strokeWidth="2.5"
            />
            {/* Flared King Cobra Hood */}
            <path
              d="M66 138 C52 108, 74 74, 120 72 C166 74, 188 108, 174 138 C164 156, 146 164, 120 164 C94 164, 76 156, 66 138 Z"
              fill="url(#snakeGold)"
              stroke="#4d1c00"
              strokeWidth="5.5"
              strokeLinejoin="round"
            />
            {/* Inner Hood Royal Markings */}
            <path
              d="M84 134 C76 112, 92 90, 120 88 C148 90, 164 112, 156 134"
              fill="none"
              stroke="#fff4b8"
              strokeWidth="4"
              strokeLinecap="round"
              opacity="0.7"
            />

            {/* Fierce Sculpted King Snake Head */}
            <path
              d="M78 108 C78 78, 98 66, 120 66 C142 66, 162 78, 162 108 C162 128, 144 152, 120 156 C96 152, 78 128, 78 108 Z"
              fill="url(#snakeGold)"
              stroke="#4d1c00"
              strokeWidth="5.5"
              strokeLinejoin="round"
            />
            {/* Glossy Forehead Highlight */}
            <ellipse cx="120" cy="84" rx="22" ry="9" fill="#fff9cc" opacity="0.65" />

            {/* Fierce Angled Eyebrows & Glowing Eyes */}
            <path
              d="M84 96 L112 106 L108 119 C96 121, 86 112, 84 96 Z"
              fill="url(#eyeGlow)"
              stroke="#3b1200"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <path
              d="M156 96 L128 106 L132 119 C144 121, 154 112, 156 96 Z"
              fill="url(#eyeGlow)"
              stroke="#3b1200"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {/* Slit Pupils + Crisp White Specular Dots */}
            <ellipse cx="100" cy="109" rx="3.4" ry="8" fill="#091a12" />
            <ellipse cx="140" cy="109" rx="3.4" ry="8" fill="#091a12" />
            <circle cx="96" cy="104" r="2.6" fill="#ffffff" />
            <circle cx="136" cy="104" r="2.6" fill="#ffffff" />

            {/* Bold Brow Ridges */}
            <path d="M80 92 L114 104" stroke="#4d1c00" strokeWidth="6" strokeLinecap="round" />
            <path d="M160 92 L126 104" stroke="#4d1c00" strokeWidth="6" strokeLinecap="round" />

            {/* Open Fierce Grin, Sharp Fangs & Forked Crimson Tongue */}
            <path
              d="M96 130 Q120 144 144 130 Q138 148 120 150 Q102 148 96 130 Z"
              fill="#59091d"
              stroke="#3b1200"
              strokeWidth="3"
            />
            {/* Twin Fangs */}
            <polygon points="103,132 109,144 114,134" fill="#ffffff" stroke="#3b1200" strokeWidth="1.6" />
            <polygon points="137,132 131,144 126,134" fill="#ffffff" stroke="#3b1200" strokeWidth="1.6" />
            {/* Forked Tongue */}
            <path
              d="M120 145 L120 169 L111 180 M120 169 L129 180"
              fill="none"
              stroke="#ff2b55"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Jeweled Royal Crown Sitting Heroically on the Snake's Head */}
            <g transform="translate(120, 66)">
              <path
                d="M-38 4 L-46 -34 L-18 -14 L0 -46 L18 -14 L46 -34 L38 4 Z"
                fill="url(#crownGrad)"
                stroke="#5c2100"
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              {/* Crown Base Band */}
              <rect
                x="-38"
                y="-4"
                width="76"
                height="12"
                rx="5"
                fill="#ffb703"
                stroke="#5c2100"
                strokeWidth="3.5"
              />
              {/* Ruby, Sapphire & Emerald Jewels */}
              <circle cx="0" cy="-14" r="7" fill="#ff244c" stroke="#5c0a18" strokeWidth="2" />
              <circle cx="-2" cy="-16" r="2.2" fill="#ffffff" opacity="0.85" />
              <circle cx="-24" cy="-11" r="5" fill="#38e8ff" stroke="#083c59" strokeWidth="1.8" />
              <circle cx="24" cy="-11" r="5" fill="#38ff7a" stroke="#0b4f22" strokeWidth="1.8" />
              {/* Crown Tip Pearls */}
              <circle cx="-46" cy="-36" r="5.5" fill="#fffde7" stroke="#5c2100" strokeWidth="2.5" />
              <circle cx="0" cy="-48" r="6.5" fill="#fffde7" stroke="#5c2100" strokeWidth="2.5" />
              <circle cx="46" cy="-36" r="5.5" fill="#fffde7" stroke="#5c2100" strokeWidth="2.5" />
            </g>

            {/* Decorative Glossy Star Sparkles */}
            <path d="M36 68 L41 56 L46 68 L58 73 L46 78 L41 90 L36 78 L24 73 Z" fill="#fffde7" />
            <path d="M196 58 L200 49 L204 58 L213 62 L204 66 L200 75 L196 66 L187 62 Z" fill="#fff59d" />
          </svg>
        </div>

        {/* Flagship Game Title */}
        <h1
          className="font-display text-4xl sm:text-6xl [@media(max-height:430px)]:text-3xl font-black tracking-tight leading-none text-white"
          style={{
            WebkitTextStroke: '2.5px #5e2000',
            textShadow: '0 6px 0 #5e2000, 0 12px 24px rgba(80,22,0,0.55)',
          }}
        >
          HUNGRY SNAKE ZONE
        </h1>

        {/* Smooth Animated Loading Bar (2.5 Seconds) */}
        <div className="mt-4 sm:mt-6 w-full max-w-[340px]">
          <div className="h-4 sm:h-5 w-full rounded-full bg-[#4a1a00]/70 border-2 border-[#fff0a6]/80 p-0.5 shadow-[0_6px_16px_rgba(74,26,0,0.45),inset_0_2px_4px_rgba(0,0,0,0.5)] overflow-hidden">
            <div
              className="animate-splash-load h-full rounded-full bg-gradient-to-r from-[#38ff7a] via-[#ffe566] to-[#ff7b00] shadow-[inset_0_2px_2px_rgba(255,255,255,0.75)]"
              style={{ animationDuration: `${durationMs}ms` }}
            />
          </div>
          <div className="mt-1.5 text-[11px] font-extrabold tracking-[0.22em] text-[#fff6cc] uppercase drop-shadow-[0_1px_2px_rgba(80,22,0,0.85)]">
            Loading Royal Arena...
          </div>
        </div>
      </div>
    </div>
  );
};
