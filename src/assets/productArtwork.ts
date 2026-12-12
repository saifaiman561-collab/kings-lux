import { FinishPresetKey, FINISH_PRESETS, Model3DType } from '../utils/storeLogic';

/**
 * Generates a high-contrast studio SVG data URI for each luxury product and selected finish.
 * Guarantees 100% zero-404 crisp rendering across cards, cart thumbnails, and galleries.
 */
export function getProductStudioArtwork(
  modelType: Model3DType,
  finishKey: FinishPresetKey = 'royal-gold'
): string {
  const finish = FINISH_PRESETS[finishKey] || FINISH_PRESETS['royal-gold'];
  const primary = finish.primaryHex;
  const secondary = finish.secondaryHex;
  const accent = finish.accentHex;

  let subjectSvg = '';

  if (modelType === 'chronograph') {
    subjectSvg = `
      <!-- Watch Strap Top & Bottom -->
      <rect x="172" y="28" width="56" height="70" rx="8" fill="${secondary}" stroke="${primary}" stroke-width="1.5" opacity="0.9"/>
      <line x1="182" y1="45" x2="218" y2="45" stroke="${primary}" stroke-width="1" opacity="0.4"/>
      <line x1="182" y1="65" x2="218" y2="65" stroke="${primary}" stroke-width="1" opacity="0.4"/>
      <rect x="172" y="202" width="56" height="70" rx="8" fill="${secondary}" stroke="${primary}" stroke-width="1.5" opacity="0.9"/>
      <line x1="182" y1="235" x2="218" y2="235" stroke="${primary}" stroke-width="1" opacity="0.4"/>
      <line x1="182" y1="255" x2="218" y2="255" stroke="${primary}" stroke-width="1" opacity="0.4"/>
      <!-- Crown & Pushers -->
      <rect x="274" y="138" width="14" height="24" rx="3" fill="url(#goldGrad)" stroke="${accent}" stroke-width="1"/>
      <rect x="268" y="104" width="12" height="14" rx="2" transform="rotate(-20 268 104)" fill="${primary}"/>
      <rect x="268" y="182" width="12" height="14" rx="2" transform="rotate(20 268 182)" fill="${primary}"/>
      <!-- Octagonal Royal Bezel -->
      <polygon points="168,72 232,72 276,116 276,184 232,228 168,228 124,184 124,116" fill="url(#goldGrad)" stroke="${accent}" stroke-width="2"/>
      <!-- Inner Dial -->
      <circle cx="200" cy="150" r="62" fill="#0B0B0E" stroke="${primary}" stroke-width="2.5"/>
      <circle cx="200" cy="150" r="54" fill="none" stroke="${primary}" stroke-width="0.75" stroke-dasharray="3 6" opacity="0.7"/>
      <!-- Skeleton Bridges & Tourbillon Cage -->
      <circle cx="200" cy="178" r="18" fill="none" stroke="${primary}" stroke-width="1.8"/>
      <circle cx="200" cy="178" r="8" fill="${primary}" opacity="0.85"/>
      <circle cx="174" cy="138" r="13" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.75"/>
      <circle cx="226" cy="138" r="13" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.75"/>
      <!-- Watch Hands -->
      <line x1="200" y1="150" x2="178" y2="122" stroke="${accent}" stroke-width="4" stroke-linecap="round"/>
      <line x1="200" y1="150" x2="236" y2="118" stroke="${primary}" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="200" cy="150" r="5" fill="${accent}"/>
    `;
  } else if (modelType === 'parfum') {
    subjectSvg = `
      <!-- Sculpted Imperial Crown Cap -->
      <polygon points="176,42 224,42 232,76 168,76" fill="url(#goldGrad)" stroke="${accent}" stroke-width="1.5"/>
      <rect x="184" y="76" width="32" height="16" fill="${primary}" stroke="${accent}" stroke-width="1"/>
      <!-- Cut-Crystal Flacon Body -->
      <polygon points="146,92 254,92 268,118 260,248 140,248 132,118" fill="url(#darkGlass)" stroke="${primary}" stroke-width="2"/>
      <!-- Inner Amber Elixir Glow -->
      <polygon points="154,114 246,114 248,236 152,236" fill="${primary}" opacity="0.22"/>
      <!-- Engraved Royal Gold Plaque -->
      <rect x="164" y="134" width="72" height="68" rx="4" fill="#0B0B0F" stroke="url(#goldGrad)" stroke-width="2"/>
      <rect x="170" y="140" width="60" height="56" rx="2" fill="none" stroke="${accent}" stroke-width="0.7" opacity="0.6"/>
      <text x="200" y="164" text-anchor="middle" fill="${primary}" font-family="Playfair Display, serif" font-size="11" font-weight="bold" letter-spacing="2">KINGS LUX</text>
      <text x="200" y="182" text-anchor="middle" fill="${accent}" font-family="monospace" font-size="8" letter-spacing="1.5">EXTRAIT 100ML</text>
      <!-- Base Plinth -->
      <rect x="138" y="248" width="124" height="12" rx="3" fill="url(#goldGrad)"/>
    `;
  } else if (modelType === 'signet') {
    subjectSvg = `
      <!-- Outer Sculpted Ring Shank -->
      <ellipse cx="200" cy="166" rx="74" ry="64" fill="none" stroke="url(#goldGrad)" stroke-width="22"/>
      <ellipse cx="200" cy="166" rx="64" ry="54" fill="none" stroke="#09090B" stroke-width="6" opacity="0.7"/>
      <!-- Octagonal Signet Table Top -->
      <polygon points="162,74 238,74 264,100 264,142 238,168 162,168 136,142 136,100" fill="url(#goldGrad)" stroke="${accent}" stroke-width="2"/>
      <!-- Inlaid Black Onyx Stone -->
      <polygon points="170,84 230,84 250,104 250,138 230,158 170,158 150,138 150,104" fill="#0A0A0D" stroke="${primary}" stroke-width="1.5"/>
      <!-- Raised Royal Crest Insignia -->
      <polygon points="200,98 216,120 200,144 184,120" fill="url(#goldGrad)" stroke="${accent}" stroke-width="1"/>
      <circle cx="200" cy="121" r="4" fill="#0A0A0D"/>
    `;
  } else {
    subjectSvg = `
      <!-- Titanium Headband Arch -->
      <path d="M 122 155 A 78 82 0 0 1 278 155" fill="none" stroke="url(#goldGrad)" stroke-width="12" stroke-linecap="round"/>
      <path d="M 132 145 A 68 72 0 0 1 268 145" fill="none" stroke="${secondary}" stroke-width="6" stroke-linecap="round"/>
      <!-- Left & Right CNC Earcups -->
      <g transform="rotate(-8 126 184)">
        <rect x="98" y="142" width="44" height="84" rx="22" fill="url(#darkGlass)" stroke="url(#goldGrad)" stroke-width="2.5"/>
        <ellipse cx="120" cy="184" rx="12" ry="26" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.8"/>
        <rect x="136" y="148" width="14" height="72" rx="7" fill="#141418" stroke="${primary}" stroke-width="1"/>
      </g>
      <g transform="rotate(8 274 184)">
        <rect x="258" y="142" width="44" height="84" rx="22" fill="url(#darkGlass)" stroke="url(#goldGrad)" stroke-width="2.5"/>
        <ellipse cx="280" cy="184" rx="12" ry="26" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.8"/>
        <rect x="250" y="148" width="14" height="72" rx="7" fill="#141418" stroke="${primary}" stroke-width="1"/>
      </g>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="800" height="600">
    <defs>
      <radialGradient id="studioBg" cx="50%" cy="45%" r="65%">
        <stop offset="0%" stop-color="#1E1D24"/>
        <stop offset="55%" stop-color="#111115"/>
        <stop offset="100%" stop-color="#09090B"/>
      </radialGradient>
      <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${accent}"/>
        <stop offset="50%" stop-color="${primary}"/>
        <stop offset="100%" stop-color="#785C12"/>
      </linearGradient>
      <linearGradient id="darkGlass" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#272730"/>
        <stop offset="50%" stop-color="#131318"/>
        <stop offset="100%" stop-color="#09090C"/>
      </linearGradient>
      <radialGradient id="floorGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${primary}" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="${primary}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="400" height="300" fill="url(#studioBg)"/>
    <!-- Studio Rim Pedestal & Contact Shadow -->
    <ellipse cx="200" cy="266" rx="118" ry="18" fill="url(#floorGlow)"/>
    <ellipse cx="200" cy="266" rx="86" ry="10" fill="#050507" opacity="0.75"/>
    <ellipse cx="200" cy="264" rx="92" ry="11" fill="none" stroke="${primary}" stroke-width="1" opacity="0.35"/>
    ${subjectSvg}
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
