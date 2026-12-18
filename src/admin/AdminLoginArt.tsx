// Left-panel visual for the admin login: a deep cobalt gradient with a single 3D glass hard hat.
// Follows the reference card's blue glass language while keeping the panel purely visual (BG + icon).
export default function AdminLoginArt() {
  return (
    <svg
      className="absolute inset-0 h-full w-full"
      viewBox="0 0 720 660"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="3D glass construction hard hat on a deep blue background"
    >
      <defs>
        <linearGradient id="adm-art-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#273fbd" />
          <stop offset="0.45" stopColor="#15277f" />
          <stop offset="1" stopColor="#060c3c" />
        </linearGradient>
        <radialGradient id="adm-art-bloom" cx="0.72" cy="0.22" r="0.75">
          <stop offset="0" stopColor="#82acff" stopOpacity="0.62" />
          <stop offset="0.35" stopColor="#4470fb" stopOpacity="0.28" />
          <stop offset="1" stopColor="#081046" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="adm-art-bloom-2" cx="0.18" cy="0.86" r="0.65">
          <stop offset="0" stopColor="#4f4bff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#081046" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="adm-art-halo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#7da4ff" stopOpacity="0.55" />
          <stop offset="0.55" stopColor="#416bf4" stopOpacity="0.22" />
          <stop offset="1" stopColor="#1b339f" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="adm-art-shell" x1="0.12" y1="0.04" x2="0.86" y2="0.96">
          <stop offset="0" stopColor="#c5dcff" />
          <stop offset="0.2" stopColor="#7da7ff" />
          <stop offset="0.46" stopColor="#3a67f5" />
          <stop offset="0.76" stopColor="#1d3cd4" />
          <stop offset="1" stopColor="#10238f" />
        </linearGradient>
        <linearGradient id="adm-art-brim" x1="0" y1="0" x2="0.1" y2="1">
          <stop offset="0" stopColor="#8cb4ff" />
          <stop offset="0.38" stopColor="#3d6bf6" />
          <stop offset="0.78" stopColor="#1a37cb" />
          <stop offset="1" stopColor="#0e1f83" />
        </linearGradient>
        <linearGradient id="adm-art-ridge" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.65" />
          <stop offset="0.3" stopColor="#9fc0ff" stopOpacity="0.42" />
          <stop offset="0.62" stopColor="#3f6cf5" stopOpacity="0.32" />
          <stop offset="1" stopColor="#c7dcff" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id="adm-art-edge" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="0.3" stopColor="#bed6ff" stopOpacity="0.68" />
          <stop offset="0.62" stopColor="#6f95ff" stopOpacity="0.42" />
          <stop offset="1" stopColor="#e3edff" stopOpacity="0.76" />
        </linearGradient>
        <linearGradient id="adm-art-spec" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.75" />
          <stop offset="0.55" stopColor="#cfe0ff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="adm-art-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#071257" stopOpacity="0" />
          <stop offset="1" stopColor="#071257" stopOpacity="0.55" />
        </linearGradient>
        <clipPath id="adm-art-shell-clip">
          <path d="M84 232 C84 144 124 72 200 62 C276 72 316 144 316 232 C282 219 244 212 200 212 C156 212 118 219 84 232 Z" />
        </clipPath>
        <clipPath id="adm-art-brim-clip">
          <path d="M26 246 C84 230 142 222 200 222 C258 222 316 230 374 246 C380 252 378 261 368 265 C316 281 260 290 200 290 C140 290 84 281 32 265 C22 261 20 252 26 246 Z" />
        </clipPath>
        <filter id="adm-art-blur-lg" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="24" />
        </filter>
        <filter id="adm-art-blur-md" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id="adm-art-blur-sm" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>

      <rect width="720" height="660" fill="url(#adm-art-bg)" />
      <rect width="720" height="660" fill="url(#adm-art-bloom)" />
      <rect width="720" height="660" fill="url(#adm-art-bloom-2)" />
      <path d="M0 520 L720 140 L720 250 L0 630 Z" fill="#ffffff" opacity="0.035" />

      <g transform="translate(392 362)">
        <ellipse cx="0" cy="118" rx="196" ry="46" fill="#4f7bff" opacity="0.55" filter="url(#adm-art-blur-lg)" />
        <circle cx="10" cy="-18" r="238" fill="url(#adm-art-halo)" />
        <ellipse cx="6" cy="162" rx="172" ry="24" fill="#040a34" opacity="0.62" filter="url(#adm-art-blur-md)" />

        <g transform="rotate(-7) scale(1.12) translate(-200 -172)">
          <g transform="translate(0 13)" fill="#0a1a7a" opacity="0.92">
            <path d="M84 232 C84 144 124 72 200 62 C276 72 316 144 316 232 C282 219 244 212 200 212 C156 212 118 219 84 232 Z" />
            <path d="M26 246 C84 230 142 222 200 222 C258 222 316 230 374 246 C380 252 378 261 368 265 C316 281 260 290 200 290 C140 290 84 281 32 265 C22 261 20 252 26 246 Z" />
          </g>

          <path d="M84 232 C84 144 124 72 200 62 C276 72 316 144 316 232 C282 219 244 212 200 212 C156 212 118 219 84 232 Z" fill="url(#adm-art-shell)" />
          <g clipPath="url(#adm-art-shell-clip)">
            <ellipse cx="280" cy="86" rx="84" ry="58" fill="#d7e6ff" opacity="0.36" filter="url(#adm-art-blur-md)" />
            <ellipse cx="128" cy="190" rx="68" ry="62" fill="#2218a8" opacity="0.28" filter="url(#adm-art-blur-md)" />
            <path d="M296 52 C246 110 194 168 142 238 L184 238 C224 182 264 124 316 74 Z" fill="url(#adm-art-spec)" opacity="0.6" />
            <path d="M330 124 C298 162 266 196 238 230 L252 230 C276 202 304 170 332 138 Z" fill="#ffffff" opacity="0.32" />
            <path d="M78 232 C120 170 160 118 214 58 L196 58 C146 112 104 166 68 226 Z" fill="#ffffff" opacity="0.16" />
            <rect x="60" y="140" width="280" height="100" fill="url(#adm-art-shade)" />
          </g>

          <path d="M190 66 C192 60 195 56 200 56 C205 56 208 60 210 66 L238 217 C224 213 212 211 200 211 C188 211 176 213 162 217 Z" fill="url(#adm-art-ridge)" />
          <path d="M191.5 65 C193 60 196 57.5 200 57.5 C204 57.5 207 60 208.5 65" fill="none" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.72" />
          <path d="M198 58 C190 106 180 165 172 212" fill="none" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />

          <path d="M138 88 C116 126 104 178 102 224" fill="none" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.32" />
          <path d="M262 88 C284 126 296 178 298 224" fill="none" stroke="#091a72" strokeWidth="2.2" strokeLinecap="round" opacity="0.35" />
          <path d="M265 88 C287 126 299 178 301 224" fill="none" stroke="#bcd4ff" strokeWidth="1.2" strokeLinecap="round" opacity="0.4" />

          <path d="M84 232 C84 144 124 72 200 62 C276 72 316 144 316 232" fill="none" stroke="url(#adm-art-edge)" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M99 168 C110 116 146 80 194 67" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" opacity="0.72" filter="url(#adm-art-blur-sm)" />
          <path d="M99 168 C110 116 146 80 194 67" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.92" />
          <path d="M153 91 C168 78 184 70 199 67" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />

          <path d="M26 246 C84 230 142 222 200 222 C258 222 316 230 374 246 C380 252 378 261 368 265 C316 281 260 290 200 290 C140 290 84 281 32 265 C22 261 20 252 26 246 Z" fill="url(#adm-art-brim)" />
          <g clipPath="url(#adm-art-brim-clip)">
            <path d="M22 246 C84 229 142 221 200 221 C258 221 316 229 378 246 L378 254 C316 237 258 229 200 229 C142 229 84 237 22 254 Z" fill="#ffffff" opacity="0.42" />
            <path d="M286 292 C326 286 356 276 378 262 L376 274 C352 288 320 296 284 300 Z" fill="#d7b4ff" opacity="0.42" filter="url(#adm-art-blur-sm)" />
            <path d="M96 226 L152 226 L98 296 L58 296 Z" fill="#ffffff" opacity="0.16" />
            <path d="M58 290 C108 278 158 273 206 273 C258 273 308 279 352 289 L352 298 L58 298 Z" fill="#071257" opacity="0.34" />
            <ellipse cx="238" cy="258" rx="90" ry="22" fill="#bfe0ff" opacity="0.16" filter="url(#adm-art-blur-md)" />
          </g>
          <path d="M26 246 C84 230 142 222 200 222 C258 222 316 230 374 246 C380 252 378 261 368 265 C316 281 260 290 200 290 C140 290 84 281 32 265 C22 261 20 252 26 246 Z" fill="none" stroke="url(#adm-art-edge)" strokeWidth="2.2" />
          <path d="M42 249 C96 235 146 228 200 228 C254 228 304 235 358 249" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.68" />
          <circle cx="66" cy="247" r="3" fill="#ffffff" opacity="0.9" filter="url(#adm-art-blur-sm)" />
          <circle cx="66" cy="247" r="1.6" fill="#ffffff" />
          <circle cx="332" cy="244" r="2.2" fill="#ffffff" opacity="0.66" />
        </g>
      </g>
    </svg>
  );
}
