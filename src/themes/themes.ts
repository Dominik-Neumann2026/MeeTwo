export interface AppTheme {
  id: string;
  name: string;
  subtitle: string;
  category: 'Architectural' | 'Editorial' | 'Nature' | 'Luxury' | 'Industrial' | 'Atmospheric';
  mode: 'dark' | 'light';
  fontDisplay: string;
  fontSans: string;
  fontLabel: string;
  radius: string;
  radiusSm: string;
  radiusLabel: string;
  borderWidth: string;
  letterSpacingDisplay: string;
  pattern: string;
  patternSize: string;
  shadow: string;
  heroImage: string;
  secondaryImage: string;
  heroFilter: string;
  heroPosition: string;
  colors: {
    bg: string;
    sidebar: string;
    surface: string;
    surfaceAlt: string;
    border: string;
    text: string;
    muted: string;
    accent: string;
    accentHover: string;
    accentFg: string;
    accentSoft: string;
    scrim: string;
  };
}

export const THEME_IMAGES = {
  obsidian: '/src/assets/images/hero_obsidian_command_1796157737678.jpg',
  nordic: '/src/assets/images/hero_nordic_glass_1796157738366.jpg',
  kyoto: '/src/assets/images/hero_kyoto_sanctuary_1796157738816.jpg',
  emerald: '/src/assets/images/hero_emerald_conservatory_1796157739984.jpg',
  sahara: '/src/assets/images/hero_sahara_monolith_1796157739312.jpg',
  abyss: '/src/assets/images/hero_abyss_horizon_1796157740333.jpg',
  welcome: '/src/assets/images/meetwo_welcome_card_1796154311116.jpg',
  rank: '/src/assets/images/meetwo_rank_banner_1796154311938.jpg',
  mascot: '/src/assets/images/meetwo_mascot_avatar_1796154309157.jpg',
} as const;

export const THEMES: AppTheme[] = [
  {
    id: 'obsidian-studio',
    name: 'Obsidian Studio',
    subtitle: 'Dunkler Basalt, Kobalt-Akzente & präzise Architektur',
    category: 'Architectural',
    mode: 'dark',
    fontDisplay: "'Plus Jakarta Sans', system-ui, sans-serif",
    fontSans: "'DM Sans', system-ui, sans-serif",
    fontLabel: 'Plus Jakarta Sans',
    radius: '12px',
    radiusSm: '8px',
    radiusLabel: '12px',
    borderWidth: '1px',
    letterSpacingDisplay: '-0.02em',
    pattern: 'radial-gradient(rgba(148, 163, 184, 0.08) 1px, transparent 1px)',
    patternSize: '26px 26px',
    shadow: '0 2px 10px rgba(0, 0, 0, 0.35)',
    heroImage: THEME_IMAGES.obsidian,
    secondaryImage: THEME_IMAGES.abyss,
    heroFilter: 'contrast(1.04) saturate(1.02)',
    heroPosition: 'center 45%',
    colors: {
      bg: '#080C14',
      sidebar: '#0C1220',
      surface: '#111927',
      surfaceAlt: '#0A101B',
      border: '#1E293B',
      text: '#F1F5F9',
      muted: '#94A3B8',
      accent: '#3B82F6',
      accentHover: '#2563EB',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(59, 130, 246, 0.14)',
      scrim: 'linear-gradient(105deg, rgba(8,12,20,0.92) 0%, rgba(8,12,20,0.68) 52%, rgba(8,12,20,0.3) 100%)',
    },
  },
  {
    id: 'nordic-daylight',
    name: 'Nordic Daylight',
    subtitle: 'Skandinavische Klarheit, Fjord-Blau & kühler Travertin',
    category: 'Architectural',
    mode: 'light',
    fontDisplay: "'Manrope', system-ui, sans-serif",
    fontSans: "'Public Sans', system-ui, sans-serif",
    fontLabel: 'Manrope',
    radius: '12px',
    radiusSm: '8px',
    radiusLabel: '12px',
    borderWidth: '1px',
    letterSpacingDisplay: '-0.025em',
    pattern: 'linear-gradient(to right, rgba(15, 23, 42, 0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.03) 1px, transparent 1px)',
    patternSize: '40px 40px',
    shadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
    heroImage: THEME_IMAGES.nordic,
    secondaryImage: THEME_IMAGES.obsidian,
    heroFilter: 'brightness(0.98) contrast(1.02)',
    heroPosition: 'center 50%',
    colors: {
      bg: '#F4F7FA',
      sidebar: '#FFFFFF',
      surface: '#FFFFFF',
      surfaceAlt: '#EEF2F7',
      border: '#DCE3EC',
      text: '#0F172A',
      muted: '#526277',
      accent: '#1D4ED8',
      accentHover: '#1E40AF',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(29, 78, 216, 0.1)',
      scrim: 'linear-gradient(105deg, rgba(15,23,42,0.82) 0%, rgba(15,23,42,0.52) 55%, rgba(15,23,42,0.18) 100%)',
    },
  },
  {
    id: 'kyoto-sakura',
    name: 'Kyoto Sakura',
    subtitle: 'Warmes Reispapier, Kirschblüte & japanische Editorial-Serif',
    category: 'Editorial',
    mode: 'light',
    fontDisplay: "'Cormorant Garamond', Georgia, serif",
    fontSans: "'DM Sans', system-ui, sans-serif",
    fontLabel: 'Cormorant Garamond',
    radius: '16px',
    radiusSm: '10px',
    radiusLabel: '16px',
    borderWidth: '1px',
    letterSpacingDisplay: '-0.01em',
    pattern: 'radial-gradient(rgba(190, 24, 93, 0.05) 1px, transparent 1px)',
    patternSize: '28px 28px',
    shadow: '0 2px 10px rgba(80, 42, 38, 0.06)',
    heroImage: THEME_IMAGES.kyoto,
    secondaryImage: THEME_IMAGES.sahara,
    heroFilter: 'saturate(1.06) contrast(1.02)',
    heroPosition: 'center 42%',
    colors: {
      bg: '#FBF6F4',
      sidebar: '#FFFDFC',
      surface: '#FFFFFF',
      surfaceAlt: '#F5ECE9',
      border: '#E9D8D3',
      text: '#231817',
      muted: '#6E5A57',
      accent: '#BE185D',
      accentHover: '#9D174D',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(190, 24, 93, 0.1)',
      scrim: 'linear-gradient(105deg, rgba(35,24,23,0.86) 0%, rgba(35,24,23,0.52) 56%, rgba(35,24,23,0.18) 100%)',
    },
  },
  {
    id: 'emerald-botanical',
    name: 'Emerald Botanical',
    subtitle: 'Dunkles Gewächshaus, tiefes Tannengrün & organischer Serif',
    category: 'Nature',
    mode: 'dark',
    fontDisplay: "'Fraunces', Georgia, serif",
    fontSans: "'Plus Jakarta Sans', system-ui, sans-serif",
    fontLabel: 'Fraunces',
    radius: '16px',
    radiusSm: '10px',
    radiusLabel: '16px',
    borderWidth: '1px',
    letterSpacingDisplay: '-0.015em',
    pattern: 'radial-gradient(rgba(16, 185, 129, 0.08) 1px, transparent 1px)',
    patternSize: '30px 30px',
    shadow: '0 4px 16px rgba(0, 0, 0, 0.4)',
    heroImage: THEME_IMAGES.emerald,
    secondaryImage: THEME_IMAGES.kyoto,
    heroFilter: 'contrast(1.06) saturate(1.08)',
    heroPosition: 'center 48%',
    colors: {
      bg: '#06130F',
      sidebar: '#0A1C16',
      surface: '#0F241D',
      surfaceAlt: '#081813',
      border: '#1B3A2F',
      text: '#ECFDF5',
      muted: '#86B3A2',
      accent: '#10B981',
      accentHover: '#059669',
      accentFg: '#041A12',
      accentSoft: 'rgba(16, 185, 129, 0.16)',
      scrim: 'linear-gradient(105deg, rgba(6,19,15,0.92) 0%, rgba(6,19,15,0.65) 55%, rgba(6,19,15,0.28) 100%)',
    },
  },
  {
    id: 'swiss-editorial',
    name: 'Swiss Editorial',
    subtitle: 'Galerie-Weiß, scharfes 2px-Raster & Schweizer Signalrot',
    category: 'Editorial',
    mode: 'light',
    fontDisplay: "'Archivo', system-ui, sans-serif",
    fontSans: "'DM Sans', system-ui, sans-serif",
    fontLabel: 'Archivo',
    radius: '2px',
    radiusSm: '2px',
    radiusLabel: '2px Sharp',
    borderWidth: '1px',
    letterSpacingDisplay: '-0.03em',
    pattern: 'linear-gradient(to right, rgba(0, 0, 0, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 0, 0, 0.04) 1px, transparent 1px)',
    patternSize: '32px 32px',
    shadow: 'none',
    heroImage: THEME_IMAGES.nordic,
    secondaryImage: THEME_IMAGES.sahara,
    heroFilter: 'grayscale(0.85) contrast(1.18)',
    heroPosition: 'center 40%',
    colors: {
      bg: '#F8F8F8',
      sidebar: '#FFFFFF',
      surface: '#FFFFFF',
      surfaceAlt: '#F0F0F0',
      border: '#D4D4D4',
      text: '#0A0A0A',
      muted: '#525252',
      accent: '#DC2626',
      accentHover: '#B91C1C',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(220, 38, 38, 0.1)',
      scrim: 'linear-gradient(105deg, rgba(10,10,10,0.88) 0%, rgba(10,10,10,0.58) 54%, rgba(10,10,10,0.22) 100%)',
    },
  },
  {
    id: 'sahara-sandstone',
    name: 'Sahara Sandstone',
    subtitle: 'Sonnenwarmer Sandstein, Ocker-Akzente & klassische Antiqua',
    category: 'Architectural',
    mode: 'light',
    fontDisplay: "'Playfair Display', Georgia, serif",
    fontSans: "'Lora', Georgia, serif",
    fontLabel: 'Playfair Display',
    radius: '8px',
    radiusSm: '6px',
    radiusLabel: '8px',
    borderWidth: '1px',
    letterSpacingDisplay: '-0.015em',
    pattern: 'radial-gradient(rgba(180, 83, 9, 0.06) 1px, transparent 1px)',
    patternSize: '24px 24px',
    shadow: '0 2px 8px rgba(68, 43, 21, 0.07)',
    heroImage: THEME_IMAGES.sahara,
    secondaryImage: THEME_IMAGES.kyoto,
    heroFilter: 'contrast(1.04) saturate(1.06)',
    heroPosition: 'center 52%',
    colors: {
      bg: '#F5EFE6',
      sidebar: '#FAF6F0',
      surface: '#FFFDF9',
      surfaceAlt: '#EDE3D5',
      border: '#DFCEB8',
      text: '#241B13',
      muted: '#6B5846',
      accent: '#B45309',
      accentHover: '#92400E',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(180, 83, 9, 0.12)',
      scrim: 'linear-gradient(105deg, rgba(36,27,19,0.86) 0%, rgba(36,27,19,0.52) 55%, rgba(36,27,19,0.18) 100%)',
    },
  },
  {
    id: 'midnight-velvet',
    name: 'Midnight Velvet',
    subtitle: 'Tiefes Aubergine, weiche 18px-Kurven & Amethyst-Kontrast',
    category: 'Atmospheric',
    mode: 'dark',
    fontDisplay: "'Bricolage Grotesque', system-ui, sans-serif",
    fontSans: "'Manrope', system-ui, sans-serif",
    fontLabel: 'Bricolage Grotesque',
    radius: '18px',
    radiusSm: '12px',
    radiusLabel: '18px Plush',
    borderWidth: '1px',
    letterSpacingDisplay: '-0.02em',
    pattern: 'radial-gradient(rgba(168, 85, 247, 0.09) 1px, transparent 1px)',
    patternSize: '28px 28px',
    shadow: '0 4px 20px rgba(0, 0, 0, 0.45)',
    heroImage: THEME_IMAGES.rank,
    secondaryImage: THEME_IMAGES.obsidian,
    heroFilter: 'hue-rotate(28deg) saturate(1.15) contrast(1.05)',
    heroPosition: 'center 50%',
    colors: {
      bg: '#0C0714',
      sidebar: '#120B1E',
      surface: '#191128',
      surfaceAlt: '#10091B',
      border: '#2D2044',
      text: '#F5F0FF',
      muted: '#A799C2',
      accent: '#A855F7',
      accentHover: '#9333EA',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(168, 85, 247, 0.18)',
      scrim: 'linear-gradient(105deg, rgba(12,7,20,0.92) 0%, rgba(12,7,20,0.68) 55%, rgba(12,7,20,0.28) 100%)',
    },
  },
  {
    id: 'arctic-frost',
    name: 'Arctic Frost',
    subtitle: 'Eiskristall-Hellblau, Polar-Marine & klare Geometrie',
    category: 'Atmospheric',
    mode: 'light',
    fontDisplay: "'Outfit', system-ui, sans-serif",
    fontSans: "'DM Sans', system-ui, sans-serif",
    fontLabel: 'Outfit',
    radius: '14px',
    radiusSm: '10px',
    radiusLabel: '14px',
    borderWidth: '1px',
    letterSpacingDisplay: '-0.02em',
    pattern: 'radial-gradient(rgba(2, 132, 199, 0.07) 1px, transparent 1px)',
    patternSize: '22px 22px',
    shadow: '0 2px 10px rgba(12, 74, 110, 0.06)',
    heroImage: THEME_IMAGES.nordic,
    secondaryImage: THEME_IMAGES.abyss,
    heroFilter: 'hue-rotate(-8deg) saturate(1.15) brightness(1.03)',
    heroPosition: 'center 35%',
    colors: {
      bg: '#EDF5FB',
      sidebar: '#F8FBFE',
      surface: '#FFFFFF',
      surfaceAlt: '#E2EFF8',
      border: '#C7DFEE',
      text: '#0A2239',
      muted: '#4A6982',
      accent: '#0284C7',
      accentHover: '#0369A1',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(2, 132, 199, 0.12)',
      scrim: 'linear-gradient(105deg, rgba(10,34,57,0.84) 0%, rgba(10,34,57,0.52) 55%, rgba(10,34,57,0.2) 100%)',
    },
  },
  {
    id: 'solar-flare',
    name: 'Solar Flare',
    subtitle: 'Vulkanischer Basalt, Glut-Orange & kraftvolle Condensed-Type',
    category: 'Industrial',
    mode: 'dark',
    fontDisplay: "'Oswald', system-ui, sans-serif",
    fontSans: "'Manrope', system-ui, sans-serif",
    fontLabel: 'Oswald',
    radius: '6px',
    radiusSm: '4px',
    radiusLabel: '6px',
    borderWidth: '1px',
    letterSpacingDisplay: '0.01em',
    pattern: 'repeating-linear-gradient(-45deg, rgba(249, 115, 22, 0.03) 0px, rgba(249, 115, 22, 0.03) 1px, transparent 1px, transparent 14px)',
    patternSize: '20px 20px',
    shadow: '0 3px 14px rgba(0, 0, 0, 0.45)',
    heroImage: THEME_IMAGES.sahara,
    secondaryImage: THEME_IMAGES.obsidian,
    heroFilter: 'brightness(0.76) contrast(1.22) saturate(1.25)',
    heroPosition: 'center 58%',
    colors: {
      bg: '#120B07',
      sidebar: '#19100B',
      surface: '#21150E',
      surfaceAlt: '#150D08',
      border: '#3A261A',
      text: '#FFF5EB',
      muted: '#B89B86',
      accent: '#F97316',
      accentHover: '#EA580C',
      accentFg: '#160B04',
      accentSoft: 'rgba(249, 115, 22, 0.16)',
      scrim: 'linear-gradient(105deg, rgba(18,11,7,0.93) 0%, rgba(18,11,7,0.65) 55%, rgba(18,11,7,0.28) 100%)',
    },
  },
  {
    id: 'ocean-abyss',
    name: 'Ocean Abyss',
    subtitle: 'Tiefsee-Navy, Küsten-Observatorium & präzises Türkis',
    category: 'Atmospheric',
    mode: 'dark',
    fontDisplay: "'Urbanist', system-ui, sans-serif",
    fontSans: "'Public Sans', system-ui, sans-serif",
    fontLabel: 'Urbanist',
    radius: '14px',
    radiusSm: '9px',
    radiusLabel: '14px',
    borderWidth: '1px',
    letterSpacingDisplay: '-0.015em',
    pattern: 'radial-gradient(rgba(6, 182, 212, 0.09) 1px, transparent 1px)',
    patternSize: '26px 26px',
    shadow: '0 4px 18px rgba(0, 0, 0, 0.42)',
    heroImage: THEME_IMAGES.abyss,
    secondaryImage: THEME_IMAGES.nordic,
    heroFilter: 'contrast(1.06) saturate(1.1)',
    heroPosition: 'center 50%',
    colors: {
      bg: '#04101B',
      sidebar: '#071726',
      surface: '#0B2033',
      surfaceAlt: '#061421',
      border: '#163550',
      text: '#E6F7FC',
      muted: '#7CA6BE',
      accent: '#06B6D4',
      accentHover: '#0891B2',
      accentFg: '#03151C',
      accentSoft: 'rgba(6, 182, 212, 0.16)',
      scrim: 'linear-gradient(105deg, rgba(4,16,27,0.92) 0%, rgba(4,16,27,0.62) 55%, rgba(4,16,27,0.22) 100%)',
    },
  },
  {
    id: 'champagne-atelier',
    name: 'Champagne Atelier',
    subtitle: 'Espresso-Noir, gebürstetes Champagner-Gold & Cinzel-Luxus',
    category: 'Luxury',
    mode: 'dark',
    fontDisplay: "'Cinzel', Georgia, serif",
    fontSans: "'DM Sans', system-ui, sans-serif",
    fontLabel: 'Cinzel',
    radius: '4px',
    radiusSm: '3px',
    radiusLabel: '4px Atelier',
    borderWidth: '1px',
    letterSpacingDisplay: '0.02em',
    pattern: 'linear-gradient(to right, rgba(212, 175, 55, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(212, 175, 55, 0.04) 1px, transparent 1px)',
    patternSize: '48px 48px',
    shadow: '0 4px 20px rgba(0, 0, 0, 0.5)',
    heroImage: THEME_IMAGES.obsidian,
    secondaryImage: THEME_IMAGES.sahara,
    heroFilter: 'sepia(0.35) contrast(1.12) brightness(0.84)',
    heroPosition: 'center 50%',
    colors: {
      bg: '#100E0B',
      sidebar: '#16130F',
      surface: '#1D1914',
      surfaceAlt: '#13100D',
      border: '#332C22',
      text: '#F7F1E3',
      muted: '#A99C84',
      accent: '#D4AF37',
      accentHover: '#C29B24',
      accentFg: '#14110A',
      accentSoft: 'rgba(212, 175, 55, 0.16)',
      scrim: 'linear-gradient(105deg, rgba(16,14,11,0.93) 0%, rgba(16,14,11,0.68) 55%, rgba(16,14,11,0.3) 100%)',
    },
  },
  {
    id: 'matcha-zen',
    name: 'Matcha Zen',
    subtitle: 'Tatami-Salbei, ruhiges Matcha-Grün & wohnliche Balance',
    category: 'Nature',
    mode: 'light',
    fontDisplay: "'Fraunces', Georgia, serif",
    fontSans: "'Public Sans', system-ui, sans-serif",
    fontLabel: 'Fraunces',
    radius: '14px',
    radiusSm: '10px',
    radiusLabel: '14px',
    borderWidth: '1px',
    letterSpacingDisplay: '-0.015em',
    pattern: 'radial-gradient(rgba(77, 124, 15, 0.06) 1px, transparent 1px)',
    patternSize: '24px 24px',
    shadow: '0 2px 8px rgba(30, 45, 22, 0.05)',
    heroImage: THEME_IMAGES.kyoto,
    secondaryImage: THEME_IMAGES.emerald,
    heroFilter: 'hue-rotate(38deg) saturate(0.95) brightness(0.98)',
    heroPosition: 'center 55%',
    colors: {
      bg: '#F1F4EC',
      sidebar: '#F8FAF5',
      surface: '#FFFFFF',
      surfaceAlt: '#E6ECE0',
      border: '#D0DBC6',
      text: '#1A2416',
      muted: '#576850',
      accent: '#4D7C0F',
      accentHover: '#3F6212',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(77, 124, 15, 0.12)',
      scrim: 'linear-gradient(105deg, rgba(26,36,22,0.85) 0%, rgba(26,36,22,0.52) 56%, rgba(26,36,22,0.18) 100%)',
    },
  },
  {
    id: 'crimson-noir',
    name: 'Crimson Noir',
    subtitle: 'Kino-Graphit, markantes Karmesinrot & dramatische Kontraste',
    category: 'Industrial',
    mode: 'dark',
    fontDisplay: "'Oswald', system-ui, sans-serif",
    fontSans: "'DM Sans', system-ui, sans-serif",
    fontLabel: 'Oswald',
    radius: '4px',
    radiusSm: '3px',
    radiusLabel: '4px Cinema',
    borderWidth: '1px',
    letterSpacingDisplay: '0.015em',
    pattern: 'radial-gradient(rgba(239, 68, 68, 0.07) 1px, transparent 1px)',
    patternSize: '26px 26px',
    shadow: '0 4px 18px rgba(0, 0, 0, 0.5)',
    heroImage: THEME_IMAGES.obsidian,
    secondaryImage: THEME_IMAGES.abyss,
    heroFilter: 'grayscale(0.75) contrast(1.25) brightness(0.78)',
    heroPosition: 'center 42%',
    colors: {
      bg: '#09090B',
      sidebar: '#101014',
      surface: '#16161B',
      surfaceAlt: '#0D0D11',
      border: '#272730',
      text: '#FAFAFA',
      muted: '#A1A1AA',
      accent: '#EF4444',
      accentHover: '#DC2626',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(239, 68, 68, 0.16)',
      scrim: 'linear-gradient(105deg, rgba(9,9,11,0.94) 0%, rgba(9,9,11,0.68) 55%, rgba(9,9,11,0.3) 100%)',
    },
  },
  {
    id: 'lavender-cloud',
    name: 'Lavender Cloud',
    subtitle: 'Luftiger Fliedernebel, tiefes Iris-Violett & sanfte Formen',
    category: 'Editorial',
    mode: 'light',
    fontDisplay: "'Bricolage Grotesque', system-ui, sans-serif",
    fontSans: "'DM Sans', system-ui, sans-serif",
    fontLabel: 'Bricolage Grotesque',
    radius: '18px',
    radiusSm: '12px',
    radiusLabel: '18px Soft',
    borderWidth: '1px',
    letterSpacingDisplay: '-0.02em',
    pattern: 'radial-gradient(rgba(109, 40, 217, 0.06) 1px, transparent 1px)',
    patternSize: '24px 24px',
    shadow: '0 2px 10px rgba(76, 29, 149, 0.06)',
    heroImage: THEME_IMAGES.welcome,
    secondaryImage: THEME_IMAGES.nordic,
    heroFilter: 'hue-rotate(18deg) brightness(1.02) saturate(0.95)',
    heroPosition: 'center 50%',
    colors: {
      bg: '#F5F3FB',
      sidebar: '#FCFBFF',
      surface: '#FFFFFF',
      surfaceAlt: '#ECE7F8',
      border: '#DDD5F3',
      text: '#1D1836',
      muted: '#5F587F',
      accent: '#6D28D9',
      accentHover: '#5B21B6',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(109, 40, 217, 0.11)',
      scrim: 'linear-gradient(105deg, rgba(29,24,54,0.85) 0%, rgba(29,24,54,0.55) 55%, rgba(29,24,54,0.22) 100%)',
    },
  },
  {
    id: 'titanium-brutalist',
    name: 'Titanium Brutalist',
    subtitle: 'Rohes Titan-Metall, 0px-Kanten, Monospace & Volt-Lime',
    category: 'Industrial',
    mode: 'dark',
    fontDisplay: "'Archivo', system-ui, sans-serif",
    fontSans: "'JetBrains Mono', ui-monospace, monospace",
    fontLabel: 'Archivo + Mono',
    radius: '0px',
    radiusSm: '0px',
    radiusLabel: '0px Brutalist',
    borderWidth: '1px',
    letterSpacingDisplay: '-0.02em',
    pattern: 'linear-gradient(to right, rgba(255, 255, 255, 0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.035) 1px, transparent 1px)',
    patternSize: '24px 24px',
    shadow: 'none',
    heroImage: THEME_IMAGES.abyss,
    secondaryImage: THEME_IMAGES.obsidian,
    heroFilter: 'grayscale(0.9) contrast(1.28) brightness(0.76)',
    heroPosition: 'center 60%',
    colors: {
      bg: '#111316',
      sidebar: '#16191D',
      surface: '#1C2026',
      surfaceAlt: '#13161A',
      border: '#323842',
      text: '#F3F5F7',
      muted: '#9AA3AE',
      accent: '#A3E635',
      accentHover: '#84CC16',
      accentFg: '#0F1506',
      accentSoft: 'rgba(163, 230, 53, 0.15)',
      scrim: 'linear-gradient(105deg, rgba(17,19,22,0.94) 0%, rgba(17,19,22,0.68) 55%, rgba(17,19,22,0.3) 100%)',
    },
  },
];

export const DEFAULT_THEME_ID = 'obsidian-studio';
const THEME_STORAGE_KEY = 'meetwo_theme_id';

export function getThemeById(id: string | null | undefined): AppTheme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function getStoredThemeId(): string {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && THEMES.some((t) => t.id === saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_THEME_ID;
}

export function saveThemeId(id: string): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    // ignore storage errors
  }
}

export function applyThemeToDocument(theme: AppTheme): void {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme.id);
  if (theme.mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  root.style.setProperty('--t-bg', theme.colors.bg);
  root.style.setProperty('--t-sidebar', theme.colors.sidebar);
  root.style.setProperty('--t-surface', theme.colors.surface);
  root.style.setProperty('--t-surface-alt', theme.colors.surfaceAlt);
  root.style.setProperty('--t-border', theme.colors.border);
  root.style.setProperty('--t-text', theme.colors.text);
  root.style.setProperty('--t-muted', theme.colors.muted);
  root.style.setProperty('--t-accent', theme.colors.accent);
  root.style.setProperty('--t-accent-hover', theme.colors.accentHover);
  root.style.setProperty('--t-accent-fg', theme.colors.accentFg);
  root.style.setProperty('--t-accent-soft', theme.colors.accentSoft);
  root.style.setProperty('--t-radius', theme.radius);
  root.style.setProperty('--t-radius-sm', theme.radiusSm);
  root.style.setProperty('--t-border-width', theme.borderWidth);
  root.style.setProperty('--t-shadow', theme.shadow);
  root.style.setProperty('--t-font-display', theme.fontDisplay);
  root.style.setProperty('--t-font-sans', theme.fontSans);
  root.style.setProperty('--t-pattern', theme.pattern);
  root.style.setProperty('--t-pattern-size', theme.patternSize);
  root.style.setProperty('--t-letter-spacing-display', theme.letterSpacingDisplay);
}
