import type { ActionLogEntry, AgentState } from '../types/vaani';

export type GalaxyMenuId =
  | 'none'
  | 'cases'
  | 'advisory'
  | 'weather_motor'
  | 'buyers'
  | 'inventory'
  | 'officers'
  | 'timeline'
  | 'demo'
  | 'camera';

export interface GalaxyMenuMeta {
  id: Exclude<GalaxyMenuId, 'none'>;
  label: string;
  shortLabel: string;
  subtitle: string;
  accentHex: number;
  orbitAngle: number;
  orbitRadius: number;
}

// 8 evenly distributed sectors around the 3D rotating spiral galaxy (45° spacing)
export const GALAXY_MENUS: GalaxyMenuMeta[] = [
  {
    id: 'cases',
    label: 'Cases & Officer Complaints',
    shortLabel: 'Cases',
    subtitle: 'Urgent triage & lodged complaints',
    accentHex: 0xf87171,
    orbitAngle: 0.25,
    orbitRadius: 4.9,
  },
  {
    id: 'advisory',
    label: 'Seeds & Plant Disease Guide',
    shortLabel: 'Seeds/Crop',
    subtitle: 'Certified varieties & disease care',
    accentHex: 0x4ade80,
    orbitAngle: 1.04,
    orbitRadius: 5.5,
  },
  {
    id: 'weather_motor',
    label: 'Weather & Motor Repair',
    shortLabel: 'Weather/Motor',
    subtitle: 'Live agromet & borewell technicians',
    accentHex: 0x38bdf8,
    orbitAngle: 1.82,
    orbitRadius: 5.0,
  },
  {
    id: 'buyers',
    label: 'Domestic & Export Buyers',
    shortLabel: 'Buyers',
    subtitle: 'Indian mandis & international exports',
    accentHex: 0xfbbf24,
    orbitAngle: 2.61,
    orbitRadius: 5.6,
  },
  {
    id: 'inventory',
    label: 'Inventory Depot',
    shortLabel: 'Inventory',
    subtitle: 'Agri-input stock & reservations',
    accentHex: 0x34d399,
    orbitAngle: 3.39,
    orbitRadius: 4.9,
  },
  {
    id: 'officers',
    label: 'Field Officers & Visits',
    shortLabel: 'Officers',
    subtitle: 'Extension roster & schedules',
    accentHex: 0x2dd4bf,
    orbitAngle: 4.18,
    orbitRadius: 5.4,
  },
  {
    id: 'timeline',
    label: 'Action Log & Metrics',
    shortLabel: 'Timeline',
    subtitle: 'Immutable audit, WhatsApp & KPIs',
    accentHex: 0x6ee7b7,
    orbitAngle: 4.96,
    orbitRadius: 5.0,
  },
  {
    id: 'demo',
    label: 'Farmer Queries & Demo',
    shortLabel: 'Demo',
    subtitle: 'All farmer topics in 5 languages',
    accentHex: 0xa7f3d0,
    orbitAngle: 5.75,
    orbitRadius: 5.5,
  },
];

export const CAMERA_MENU_META: GalaxyMenuMeta = {
  id: 'camera',
  label: 'Camera Field Inspector',
  shortLabel: 'Camera',
  subtitle: 'Scan plant disease, seeds, or motor faults (FPO DB + Web)',
  accentHex: 0x34d399,
  orbitAngle: 0,
  orbitRadius: 5.0,
};

export function getGalaxyMenuMeta(id: GalaxyMenuId): GalaxyMenuMeta | undefined {
  if (id === 'camera') return CAMERA_MENU_META;
  return GALAXY_MENUS.find((m) => m.id === id);
}

export function detectMenuFromTool(toolName: string): GalaxyMenuId | null {
  switch (toolName) {
    case 'vision_inspect':
      return 'camera';
    case 'find_cases':
    case 'lodge_complaint':
      return 'cases';
    case 'get_seed_advisory':
    case 'diagnose_plant_disease':
      return 'advisory';
    case 'get_weather_status':
    case 'find_motor_repair':
    case 'book_motor_repair':
      return 'weather_motor';
    case 'find_buyers':
      return 'buyers';
    case 'check_inventory':
    case 'reserve_inventory':
    case 'release_inventory':
      return 'inventory';
    case 'book_visit':
      return 'officers';
    case 'send_confirmation':
    case 'pending_action_cancelled':
    case 'session_interrupted':
      return 'timeline';
    default:
      return null;
  }
}

export function detectMenuFromSpeech(text: string): GalaxyMenuId | null {
  const clean = text.trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();

  // 0. Camera / photo / visual inspection triggers
  if (
    /\b(camera|photo|picture|snapshot|capture|scan\s?(leaf|plant|crop|motor|pump|seed)|show\s?(leaf|plant|crop|motor|pump)|cam\s?on)\b/.test(
      lower,
    ) ||
    clean.includes('கேமரா') ||
    clean.includes('புகைப்படம்') ||
    clean.includes('போட்டோ') ||
    clean.includes('कैमरा') ||
    clean.includes('फोटो') ||
    clean.includes('तस्वीर')
  ) {
    return 'camera';
  }

  // 1. Seeds & Plant Disease Advisory (prioritize over incidental 'rain' mentions when disease words appear)
  if (
    (/\b(seed|seeds|variety|sowing|nursery|germination|arka|hybrid|vithai|vidhai|beej|disease|blight|mildew|rot|fungus|murjha|symptoms|noi|rog|bimari)\b/.test(
      lower,
    ) ||
      clean.includes('விதை') ||
      clean.includes('நோய்') ||
      clean.includes('बीज') ||
      clean.includes('रोग') ||
      clean.includes('बीमारी')) &&
    !/\bfs-\d{4}\b/.test(lower)
  ) {
    return 'advisory';
  }

  // 2. Weather & Motor Repair
  if (
    /\b(weather|rain|forecast|temperature|humidity|wind|monsoon|mazhai|vannilai|mausam|barish|baarish|motor|pump|borewell|starter|capacitor|winding|impeller|submersible|mechanic|technician|repair)\b/.test(
      lower,
    ) ||
    clean.includes('வானிலை') ||
    clean.includes('மழை') ||
    clean.includes('மோட்டார்') ||
    clean.includes('பம்ப்') ||
    clean.includes('मौसम') ||
    clean.includes('बारिश') ||
    clean.includes('मोटर') ||
    clean.includes('पंप')
  ) {
    return 'weather_motor';
  }

  // 3. Domestic & International Buyers
  if (
    /\b(buyer|buyers|export|international|domestic|sell|mandi|market|wholesale|dubai|singapore|europe|rotterdam|price|rate|vyapari|bechna|virkka|apeda)\b/.test(
      lower,
    ) ||
    clean.includes('விற்பனை') ||
    clean.includes('ஏற்றுமதி') ||
    clean.includes('வாங்குபவர்') ||
    clean.includes('खरीदार') ||
    clean.includes('निर्यात') ||
    clean.includes('मंडी')
  ) {
    return 'buyers';
  }

  // 4. Complaints & Farmer Cases
  if (
    /\b(complaint|complain|lodge|grievance|power cut|electricity|voltage|insurance claim)\b/.test(
      lower,
    ) ||
    clean.includes('புகார்') ||
    clean.includes('शिकायत')
  ) {
    return 'cases';
  }

  // 5. Timeline / WhatsApp / Metrics
  if (
    /\b(whatsapp|sms|timeline|audit|history|log|anupp|bhej|metric|metrics|latency|cost|kpi|sla)\b/.test(
      lower,
    ) ||
    clean.includes('வாட்ஸ்அப்') ||
    clean.includes('भेज')
  ) {
    return 'timeline';
  }

  // 6. Inventory & stock
  if (
    /\b(stock|inventory|bio[\s-]?control|biocontrol|bio\s?kit|trap|sticky|spray|chem|available|quantity|reserve|release|undo|kit|sku|irukka|kitna)\b/.test(
      lower,
    ) ||
    clean.includes('ஸ்டாக்') ||
    clean.includes('கையிருப்பு') ||
    clean.includes('ஒதுக்க') ||
    clean.includes('स्टॉक') ||
    clean.includes('रिज़र्व') ||
    clean.includes('बायो')
  ) {
    return 'inventory';
  }

  // 7. Field officers & visits
  if (
    /\b(officer|ravi|lakshmi|visit|book|schedule|slot|tomorrow|morning|afternoon|kitta|of-12|of-07)\b/.test(
      lower,
    ) ||
    clean.includes('வருகை') ||
    clean.includes('அலுவலர்') ||
    clean.includes('विज़िट') ||
    clean.includes('अधिकारी') ||
    clean.includes('लक्ष्मी')
  ) {
    return 'officers';
  }

  // 8. General farmer cases
  if (
    /\b(case|cases|urgent|high\s?priority|tomato|chilli|hosur|krishnagiri|meena|selvi|leaf\s?curl|whitefly|borer|wilt|fs-\d{4}|farmer|open)\b/.test(
      lower,
    ) ||
    clean.includes('அவசர') ||
    clean.includes('தக்காளி') ||
    clean.includes('ஓசூர்') ||
    clean.includes('வழக்கு') ||
    clean.includes('केस') ||
    clean.includes('टमाटर') ||
    clean.includes('अर्जेंट') ||
    clean.includes('होसूर')
  ) {
    return 'cases';
  }

  if (/\b(demo|sample|script|example|commands)\b/.test(lower)) {
    return 'demo';
  }

  return null;
}

export function resolveSpeechTriggeredMenu(params: {
  latestUserText: string;
  latestVaaniText: string;
  latestTool?: ActionLogEntry;
  agentState: AgentState;
}): GalaxyMenuId | null {
  const { latestUserText, latestVaaniText, latestTool, agentState } = params;

  if (latestTool) {
    const toolMenu = detectMenuFromTool(latestTool.toolName);
    if (toolMenu) return toolMenu;
  }

  const userMenu = detectMenuFromSpeech(latestUserText);
  if (userMenu) return userMenu;

  const vaaniMenu = detectMenuFromSpeech(latestVaaniText);
  if (vaaniMenu) return vaaniMenu;

  if (agentState === 'interrupted') {
    return 'timeline';
  }

  return null;
}
