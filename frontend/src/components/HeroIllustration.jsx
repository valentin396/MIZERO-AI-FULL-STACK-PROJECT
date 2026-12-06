// A Rwandan landscape scene: terraced green hills, lake, sun, and the
// items people lose most often. Pure SVG, so it stays sharp at any size.
export default function HeroIllustration() {
  return (
    <svg viewBox="0 0 520 440" className="w-full h-auto drop-shadow-sm" role="img" aria-label="Rwandan hills with a backpack, phone, keys, wallet and ID card">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E6F6FF" /><stop offset="1" stopColor="#FFF9DB" /></linearGradient>
        <linearGradient id="h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4ADE80" /><stop offset="1" stopColor="#16A34A" /></linearGradient>
        <linearGradient id="h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#22C55E" /><stop offset="1" stopColor="#0F5132" /></linearGradient>
        <linearGradient id="bag" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1F9D55" /><stop offset="1" stopColor="#0F5132" /></linearGradient>
        <linearGradient id="lake" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#38BDF8" /><stop offset="1" stopColor="#0284C7" /></linearGradient>
        <clipPath id="frame"><rect x="10" y="10" width="500" height="420" rx="36" /></clipPath>
      </defs>
      <g clipPath="url(#frame)">
        <rect width="520" height="440" fill="url(#sky)" />
        <circle cx="400" cy="92" r="46" fill="#FAD201" opacity=".9" />
        <circle cx="400" cy="92" r="66" fill="#FAD201" opacity=".18" />
        <g fill="#fff" opacity=".9"><ellipse cx="120" cy="80" rx="46" ry="14" /><ellipse cx="150" cy="70" rx="30" ry="12" /><ellipse cx="300" cy="130" rx="36" ry="10" /></g>
        <path d="M0 250 C70 190 130 200 190 235 C250 180 330 170 400 225 C450 200 490 205 530 230 V440 H0Z" fill="#86EFAC" opacity=".7" />
        <path d="M-10 290 C60 235 150 240 230 280 C310 235 400 240 540 285 V440 H-10Z" fill="url(#h1)" />
        <path d="M0 292 C80 262 160 270 230 294 M60 318 C140 292 220 300 300 322 M200 300 C290 276 380 284 520 310" stroke="#0F5132" strokeOpacity=".25" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M0 340 C100 300 200 320 300 340 C390 322 460 316 530 330 V440 H0Z" fill="url(#h2)" />
        <path d="M320 262 C350 250 400 252 430 266 C410 286 350 288 320 262Z" fill="url(#lake)" opacity=".9" />
      </g>
      <ellipse cx="260" cy="400" rx="170" ry="14" fill="#0F5132" opacity=".18" />
      {/* backpack */}
      <g className="animate-float" style={{ transformOrigin: '250px 300px' }}>
        <rect x="190" y="170" width="140" height="190" rx="30" fill="url(#bag)" />
        <rect x="208" y="264" width="104" height="74" rx="18" fill="#0B3D26" opacity=".55" />
        <path d="M216 270 H304" stroke="#86EFAC" strokeWidth="3" strokeDasharray="5 6" strokeLinecap="round" />
        <rect x="204" y="150" width="112" height="44" rx="18" fill="#22C55E" />
        <path d="M236 152 C236 132 284 132 284 152" stroke="#0B3D26" strokeWidth="9" fill="none" strokeLinecap="round" />
        <circle cx="260" cy="300" r="9" fill="#FAD201" />
        <rect x="236" y="214" width="48" height="24" rx="12" fill="#fff" opacity=".9" />
        <text x="260" y="231" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0F5132" fontFamily="Plus Jakarta Sans, sans-serif">MIZERO</text>
      </g>
      {/* phone */}
      <g transform="translate(96 232) rotate(-9)">
        <rect width="72" height="136" rx="14" fill="#12211A" />
        <rect x="6" y="10" width="60" height="108" rx="8" fill="#E6F6FF" />
        <rect x="14" y="20" width="44" height="8" rx="4" fill="#15803D" opacity=".85" />
        <rect x="14" y="36" width="34" height="6" rx="3" fill="#12211A" opacity=".25" />
        <rect x="14" y="48" width="44" height="30" rx="8" fill="#FAD201" opacity=".85" />
        <circle cx="36" cy="63" r="8" fill="#fff" />
        <rect x="14" y="86" width="44" height="22" rx="8" fill="#15803D" />
      </g>
      {/* ID card */}
      <g transform="translate(332 300) rotate(7)">
        <rect width="118" height="76" rx="10" fill="#fff" stroke="#E3E9E5" strokeWidth="2" />
        <rect width="118" height="16" rx="10" fill="#00A1DE" />
        <rect y="10" width="118" height="6" fill="#00A1DE" />
        <rect x="10" y="26" width="30" height="36" rx="5" fill="#DCFCE7" />
        <circle cx="25" cy="38" r="7" fill="#15803D" opacity=".7" />
        <rect x="48" y="28" width="58" height="6" rx="3" fill="#12211A" opacity=".7" />
        <rect x="48" y="40" width="44" height="5" rx="2.5" fill="#12211A" opacity=".25" />
        <rect x="48" y="51" width="50" height="5" rx="2.5" fill="#12211A" opacity=".25" />
      </g>
      {/* keys */}
      <g transform="translate(360 215) rotate(-14)">
        <circle r="13" fill="none" stroke="#D97706" strokeWidth="6" />
        <rect x="10" y="-4" width="48" height="8" rx="4" fill="#D97706" />
        <rect x="42" y="2" width="6" height="12" fill="#D97706" />
        <rect x="52" y="2" width="6" height="9" fill="#D97706" />
      </g>
      {/* wallet */}
      <g transform="translate(120 372)">
        <rect width="92" height="54" rx="12" fill="#92400E" />
        <rect y="10" width="92" height="12" fill="#78350F" />
        <rect x="62" y="22" width="30" height="22" rx="8" fill="#B45309" />
        <circle cx="76" cy="33" r="4" fill="#FAD201" />
      </g>
      {/* location pin */}
      <g transform="translate(398 128)" className="animate-float" style={{ animationDelay: '-2s' }}>
        <path d="M24 0C37 0 48 11 48 24 48 42 24 66 24 66S0 42 0 24C0 11 11 0 24 0Z" fill="#DC2626" />
        <circle cx="24" cy="24" r="10" fill="#fff" />
        <path d="M19.5 24l3 3 6-6.5" stroke="#15803D" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
