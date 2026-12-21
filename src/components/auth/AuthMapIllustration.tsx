export function AuthMapIllustration() {
  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0D2744]/70">
      <svg
        viewBox="0 0 560 360"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Ilustrasi peta geografis Kabupaten Jepara"
        className="block h-auto w-full select-none"
      >
        <defs>
          <pattern id="sig-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" stroke="#7CC4FA" strokeOpacity="0.1" strokeWidth="1" />
          </pattern>
          <linearGradient id="land-fill" x1="120" y1="60" x2="480" y2="320" gradientUnits="userSpaceOnUse">
            <stop stopColor="#1B4D7E" />
            <stop offset="1" stopColor="#12365A" />
          </linearGradient>
        </defs>

        {/* Ocean grid backdrop */}
        <rect width="560" height="360" fill="#0B233D" />
        <rect width="560" height="360" fill="url(#sig-grid)" />

        {/* Subtle bathymetry contour lines around the peninsula */}
        <path
          d="M-10 210 C70 190 120 140 165 95 C220 40 315 25 405 42 C465 53 515 48 570 30"
          stroke="#38BDF8"
          strokeOpacity="0.14"
          strokeWidth="1.5"
          strokeDasharray="6 6"
        />
        <path
          d="M-10 250 C85 230 145 170 195 118 C248 63 330 48 415 62 C475 72 522 65 570 50"
          stroke="#38BDF8"
          strokeOpacity="0.2"
          strokeWidth="1.5"
        />

        {/* Karimunjawa island cluster (top-left, stylized) */}
        <g opacity="0.9">
          <path
            d="M72 68 C80 58 98 56 106 64 C112 70 105 84 94 86 C80 88 66 77 72 68 Z"
            fill="#1D558A"
            stroke="#60A5FA"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          <ellipse cx="122" cy="76" rx="9" ry="5" fill="#1D558A" stroke="#60A5FA" strokeOpacity="0.4" strokeWidth="1" />
          <ellipse cx="62" cy="92" rx="6" ry="4" fill="#1D558A" stroke="#60A5FA" strokeOpacity="0.35" strokeWidth="1" />
          <text
            x="92"
            y="108"
            textAnchor="middle"
            fill="#BAE6FD"
            fontSize="10"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="600"
            letterSpacing="0.02em"
          >
            Karimunjawa
          </text>
        </g>

        {/* Stylized ferry route line from Kartini harbor to Karimunjawa */}
        <path
          d="M108 82 C145 120 185 150 228 175"
          stroke="#7DD3FC"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeDasharray="4 5"
        />

        {/* Main Jepara peninsula landmass */}
        <path
          d="M150 360 L158 318 C166 286 178 266 196 242 C210 224 218 202 225 182 C230 168 242 156 258 148 C272 140 278 124 294 114 C312 102 338 96 364 88 C392 79 425 74 462 78 C496 82 528 74 560 66 L560 360 Z"
          fill="url(#land-fill)"
          stroke="#60A5FA"
          strokeOpacity="0.42"
          strokeWidth="1.8"
        />

        {/* Inner terrain relief contour */}
        <path
          d="M362 360 C358 316 372 268 402 232 C434 194 476 176 560 172"
          stroke="#7DD3FC"
          strokeOpacity="0.16"
          strokeWidth="1.5"
        />
        <path
          d="M424 360 C422 318 438 278 468 250 C496 224 526 214 560 212"
          stroke="#7DD3FC"
          strokeOpacity="0.14"
          strokeWidth="1.5"
        />

        {/* Primary road network */}
        <path
          d="M236 360 C252 316 266 276 284 240 C300 208 328 180 356 156 C390 128 432 110 490 98 L560 88"
          stroke="#E0F2FE"
          strokeOpacity="0.35"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M284 240 C328 242 366 250 404 268 C442 286 482 302 536 306"
          stroke="#BAE6FD"
          strokeOpacity="0.25"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M225 182 C258 190 286 198 314 210 C340 221 364 238 386 262"
          stroke="#BAE6FD"
          strokeOpacity="0.22"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M326 176 C332 148 338 122 346 98"
          stroke="#BAE6FD"
          strokeOpacity="0.22"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M266 284 C306 296 346 312 384 342"
          stroke="#BAE6FD"
          strokeOpacity="0.18"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {/* Subtle geometric landmark motif (Muriasari / Mount Muria peak lines) */}
        <g stroke="#7DD3FC" strokeOpacity="0.24" strokeWidth="1.3">
          <path d="M452 282 L478 246 L504 282" />
          <path d="M482 282 L502 255 L522 282" />
        </g>

        {/* Coordinate crosshairs & compass rose */}
        <g transform="translate(500 54)" stroke="#BAE6FD" strokeOpacity="0.45">
          <circle cx="0" cy="0" r="16" strokeWidth="1" fill="#0D2744" fillOpacity="0.6" />
          <path d="M0 -11 L3 0 L0 11 L-3 0 Z" fill="#38BDF8" fillOpacity="0.7" stroke="none" />
          <text
            x="0"
            y="-20"
            textAnchor="middle"
            fill="#E0F2FE"
            fontSize="8.5"
            fontWeight="700"
            fontFamily="IBM Plex Mono, monospace"
            stroke="none"
          >
            U
          </text>
        </g>

        {/* Map Pin 1: Pantai Bandengan */}
        <g transform="translate(336 132)">
          <circle cx="0" cy="0" r="14" fill="#38BDF8" fillOpacity="0.18" />
          <path
            d="M0 -16 C-6.5 -16 -11.5 -11 -11.5 -4.5 C-11.5 3.5 0 13 0 13 C0 13 11.5 3.5 11.5 -4.5 C11.5 -11 6.5 -16 0 -16 Z"
            fill="#38BDF8"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <circle cx="0" cy="-5" r="3.6" fill="#0E2947" />
          <g transform="translate(18 -14)">
            <rect width="114" height="24" rx="12" fill="#FFFFFF" />
            <text
              x="12"
              y="15.5"
              fill="#163A5F"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Pantai Bandengan
            </text>
          </g>
        </g>

        {/* Map Pin 2: Pantai Kartini */}
        <g transform="translate(226 196)">
          <circle cx="0" cy="0" r="12" fill="#60A5FA" fillOpacity="0.2" />
          <path
            d="M0 -14 C-5.5 -14 -10 -9.5 -10 -4 C-10 3 0 11 0 11 C0 11 10 3 10 -4 C10 -9.5 5.5 -14 0 -14 Z"
            fill="#2563EB"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <circle cx="0" cy="-4.5" r="3.2" fill="#FFFFFF" />
          <g transform="translate(-108 -13)">
            <rect width="94" height="24" rx="12" fill="#FFFFFF" />
            <text
              x="11"
              y="15.5"
              fill="#163A5F"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Pantai Kartini
            </text>
          </g>
        </g>

        {/* Map Pin 3: Alun-Alun Jepara (central focal pin) */}
        <g transform="translate(302 222)">
          <circle cx="0" cy="0" r="20" fill="#38BDF8" fillOpacity="0.2" />
          <path
            d="M0 -20 C-8 -20 -14.5 -13.5 -14.5 -5.5 C-14.5 4.5 0 16 0 16 C0 16 14.5 4.5 14.5 -5.5 C14.5 -13.5 8 -20 0 -20 Z"
            fill="#FFFFFF"
            stroke="#0E2947"
            strokeWidth="1.5"
          />
          <circle cx="0" cy="-6" r="5" fill="#163A5F" />
          <circle cx="0" cy="-6" r="2" fill="#38BDF8" />
          <g transform="translate(20 -11)">
            <rect width="124" height="28" rx="14" fill="#FFFFFF" />
            <text
              x="13"
              y="13"
              fill="#163A5F"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Alun-Alun Jepara
            </text>
            <text
              x="13"
              y="22.5"
              fill="#52657A"
              fontSize="8.5"
              fontWeight="500"
              fontFamily="IBM Plex Mono, monospace"
            >
              -6.5903, 110.6681
            </text>
          </g>
        </g>

        {/* Map Pin 4: Kuliner & Cafe */}
        <g transform="translate(384 294)">
          <circle cx="0" cy="0" r="11" fill="#F59E0B" fillOpacity="0.22" />
          <path
            d="M0 -13 C-5 -13 -9.5 -8.5 -9.5 -3.5 C-9.5 2.5 0 10 0 10 C0 10 9.5 2.5 9.5 -3.5 C9.5 -8.5 5 -13 0 -13 Z"
            fill="#F59E0B"
            stroke="#FFFFFF"
            strokeWidth="1.8"
          />
          <circle cx="0" cy="-3.8" r="3" fill="#FFFFFF" />
          <g transform="translate(15 -12)">
            <rect width="102" height="24" rx="12" fill="#FFFFFF" />
            <text
              x="12"
              y="15.5"
              fill="#163A5F"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Kuliner Jepara
            </text>
          </g>
        </g>

        {/* Subtle scale bar & WGS84 caption */}
        <g transform="translate(24 334)">
          <line x1="0" y1="0" x2="48" y2="0" stroke="#BAE6FD" strokeOpacity="0.65" strokeWidth="2" />
          <line x1="0" y1="-4" x2="0" y2="4" stroke="#BAE6FD" strokeOpacity="0.65" strokeWidth="1.5" />
          <line x1="48" y1="-4" x2="48" y2="4" stroke="#BAE6FD" strokeOpacity="0.65" strokeWidth="1.5" />
          <text
            x="56"
            y="3.5"
            fill="#BAE6FD"
            fillOpacity="0.8"
            fontSize="9.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            Kab. Jepara · WGS84
          </text>
        </g>
      </svg>
    </div>
  );
}
