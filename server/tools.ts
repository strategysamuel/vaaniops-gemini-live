import crypto from 'node:crypto';
import { Type, type FunctionDeclaration } from '@google/genai';
import { operationalStore } from './store.ts';
import type {
  ActionLogEntry,
  CasePriority,
  InventoryItem,
  WeatherReport,
} from '../src/types/vaani.ts';

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeWords(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function matchInventoryItem(query: string): InventoryItem[] {
  const raw = query.trim();
  if (!raw) {
    return operationalStore.getInventory();
  }
  const compactQuery = normalizeToken(raw);
  const queryWords = normalizeWords(raw);

  const scored = operationalStore
    .getInventory()
    .map((item) => {
      let score = 0;
      const compactSku = normalizeToken(item.sku);
      const compactName = normalizeToken(item.name);

      if (compactSku === compactQuery || compactName === compactQuery) {
        score += 100;
      }
      if (
        compactSku.includes(compactQuery) ||
        compactQuery.includes(compactSku) ||
        compactName.includes(compactQuery) ||
        compactQuery.includes(compactName)
      ) {
        score += 70;
      }

      for (const alias of item.aliases) {
        const compactAlias = normalizeToken(alias);
        if (compactAlias === compactQuery) {
          score += 95;
        } else if (
          compactAlias.includes(compactQuery) ||
          compactQuery.includes(compactAlias)
        ) {
          score += 60;
        }
      }

      const nameWords = new Set([
        ...normalizeWords(item.name),
        ...normalizeWords(item.sku),
        ...item.aliases.flatMap((a) => normalizeWords(a)),
      ]);
      for (const w of queryWords) {
        if (w.length >= 2 && nameWords.has(w)) {
          score += 20;
        }
      }

      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map((s) => s.item);
}

function resolveSku(skuOrQuery: string): InventoryItem | undefined {
  const direct = operationalStore
    .getInventory()
    .find((i) => normalizeToken(i.sku) === normalizeToken(skuOrQuery));
  if (direct) return direct;
  const fuzzy = matchInventoryItem(skuOrQuery);
  return fuzzy[0];
}

function resolveOfficer(officerIdOrName: string) {
  const norm = normalizeToken(officerIdOrName);
  if (!norm) return undefined;
  return operationalStore.getOfficers().find(
    (o) =>
      normalizeToken(o.id) === norm ||
      normalizeToken(o.name) === norm ||
      normalizeToken(o.name).includes(norm) ||
      norm.includes(normalizeToken(o.name.split(' ')[0])) ||
      normalizeToken(o.area).includes(norm),
  );
}

function resolveCase(caseId: string) {
  const norm = normalizeToken(caseId);
  return operationalStore
    .getCases()
    .find(
      (c) =>
        normalizeToken(c.id) === norm ||
        c.id.toLowerCase() === caseId.trim().toLowerCase(),
    );
}

function resolveTechnician(techIdOrArea: string) {
  const norm = normalizeToken(techIdOrArea);
  if (!norm) return operationalStore.getTechnicians()[0];
  return (
    operationalStore.getTechnicians().find(
      (t) =>
        normalizeToken(t.id) === norm ||
        normalizeToken(t.name).includes(norm) ||
        normalizeToken(t.area).includes(norm),
    ) ?? operationalStore.getTechnicians()[0]
  );
}

const KNOWN_COORDS: Record<string, { label: string; lat: number; lon: number }> = {
  hosur: { label: 'Hosur', lat: 12.7409, lon: 77.8253 },
  krishnagiri: { label: 'Krishnagiri', lat: 12.5186, lon: 78.2137 },
  denkanikottai: { label: 'Denkanikottai', lat: 12.5333, lon: 77.7833 },
  dharmapuri: { label: 'Dharmapuri', lat: 12.1211, lon: 78.1582 },
  salem: { label: 'Salem', lat: 11.6643, lon: 78.146 },
  coimbatore: { label: 'Coimbatore', lat: 11.0168, lon: 76.9558 },
  madurai: { label: 'Madurai', lat: 9.9252, lon: 78.1198 },
  erode: { label: 'Erode', lat: 11.341, lon: 77.7172 },
  trichy: { label: 'Trichy', lat: 10.7905, lon: 78.7047 },
  bengaluru: { label: 'Bengaluru', lat: 12.9716, lon: 77.5946 },
  bangalore: { label: 'Bengaluru', lat: 12.9716, lon: 77.5946 },
  chennai: { label: 'Chennai', lat: 13.0827, lon: 80.2707 },
  vellore: { label: 'Vellore', lat: 12.9165, lon: 79.1325 },
  guntur: { label: 'Guntur', lat: 16.3067, lon: 80.4365 },
  nashik: { label: 'Nashik', lat: 19.9975, lon: 73.7898 },
  pune: { label: 'Pune', lat: 18.5204, lon: 73.8567 },
};

function describeWeatherCode(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code <= 3) return 'Partly Cloudy';
  if (code === 45 || code === 48) return 'Morning Fog / Mist';
  if (code >= 51 && code <= 57) return 'Light Drizzle';
  if (code >= 61 && code <= 67) return 'Rain Showers';
  if (code >= 80 && code <= 82) return 'Passing Rain Showers';
  if (code >= 95) return 'Thunderstorm Alert';
  return 'Fair Agricultural Weather';
}

function buildAgrometAdvisory(
  tempC: number,
  humidityPct: number,
  windKmh: number,
  rainChancePct: number,
): string {
  if (rainChancePct >= 55) {
    return 'High rain chance — open field drainage channels in tomato/chilli plots and postpone foliar or bio-control spraying until leaves are dry.';
  }
  if (windKmh >= 18) {
    return 'Breezy winds — avoid spraying now to prevent drift; schedule spray applications early morning before 8:30 AM.';
  }
  if (tempC >= 34) {
    return 'High daytime heat — irrigate early morning or evening via drip and check nursery shade nets.';
  }
  if (humidityPct >= 78) {
    return 'Elevated humidity — monitor tomato and onion foliage for fungal blight and avoid overhead evening watering.';
  }
  return 'Favorable window for morning bio-control application, transplanting, and routine field irrigation.';
}

async function fetchLiveOrGroundedWeather(locationRaw: string): Promise<WeatherReport> {
  const clean = locationRaw.trim() || 'Hosur';
  const key = normalizeToken(clean);
  const matchedCoord =
    Object.entries(KNOWN_COORDS).find(([k]) => key.includes(k) || k.includes(key))?.[1] ??
    KNOWN_COORDS.hosur;
  const label = matchedCoord.label;

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${matchedCoord.lat}&longitude=${matchedCoord.lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&hourly=precipitation_probability&forecast_days=1&timezone=Asia%2FKolkata`;
    const res = await fetch(url, { signal: AbortSignal.timeout(2200) });
    if (res.ok) {
      const data = (await res.json()) as {
        current?: {
          temperature_2m?: number;
          relative_humidity_2m?: number;
          wind_speed_10m?: number;
          weather_code?: number;
        };
        hourly?: {
          precipitation_probability?: number[];
        };
      };
      const tempC = Math.round(data.current?.temperature_2m ?? 27);
      const humidityPct = Math.round(data.current?.relative_humidity_2m ?? 68);
      const windKmh = Math.round(data.current?.wind_speed_10m ?? 11);
      const code = Number(data.current?.weather_code ?? 2);
      const probs = data.hourly?.precipitation_probability ?? [];
      const rainChancePct =
        probs.length > 0 ? Math.round(Math.max(...probs.slice(0, 12))) : 25;

      const report: WeatherReport = {
        location: label,
        temperatureC: tempC,
        humidityPct,
        windKmh,
        rainChancePct,
        condition: describeWeatherCode(code),
        advisory: buildAgrometAdvisory(tempC, humidityPct, windKmh, rainChancePct),
        source: 'live-open-meteo',
        updatedAt: new Date().toISOString(),
      };
      operationalStore.upsertWeatherReport(report);
      return report;
    }
  } catch {
    // Fall back to grounded FPO agromet data below
  }

  const existing = operationalStore
    .getWeatherReports()
    .find((w) => w.location.toLowerCase() === label.toLowerCase());
  if (existing) {
    return existing;
  }

  const fallback: WeatherReport = {
    location: label,
    temperatureC: 28,
    humidityPct: 66,
    windKmh: 12,
    rainChancePct: 30,
    condition: 'Partly Cloudy',
    advisory: buildAgrometAdvisory(28, 66, 12, 30),
    source: 'fpo-agromet',
    updatedAt: new Date().toISOString(),
  };
  operationalStore.upsertWeatherReport(fallback);
  return fallback;
}

export const VAANIOPS_SYSTEM_INSTRUCTION = `You are VaaniOps, a real-time voice operations copilot for Farmer Producer Organisations (FPOs), agricultural retailers, field officers, and farmers in India. You answer EVERY practical farmer query and execute real operational actions through spoken conversation in English, Hindi, Tamil, Hinglish, and Tanglish.

You cover all farmer needs using your grounded operational tools:
1. Crop support cases, agri-input inventory, and field officer visits (find_cases, check_inventory, reserve_inventory, release_inventory, book_visit, send_confirmation).
2. Certified seed selection, spacing, pricing, and FPO depot availability (get_seed_advisory).
3. Plant disease & pest diagnosis with safe cultural/biological first-aid steps (diagnose_plant_disease).
4. Farm borewell motor & irrigation pump troubleshooting and booking certified local repair technicians (find_motor_repair, book_motor_repair).
5. Live local weather status & spray/irrigation advisory (get_weather_status).
6. Lodging formal farmer complaints directly to field or department officers (lodge_complaint).
7. Finding verified domestic wholesale buyers and international export buyers with pricing, MOQ, and export certification requirements (find_buyers).

Always call the matching operational tool for facts rather than guessing. For read-only lookups, retrieve data and give a short, practical spoken answer in the user's language.

For ANY state-changing action — reserving/releasing inventory, booking a field officer visit, booking a motor repair technician, or lodging a formal complaint — first read back the exact details (case/farmer, item/quantity or technician/officer, village, slot or complaint summary) and request explicit user confirmation. Execute only after a clear confirmation ("yes", "confirm", "haan", "theek hai", "ஆம்", "சரி", etc.).

If interrupted, stop your previous response immediately and prioritize the newest instruction. If a user changes or cancels a pending action, do not execute it.

Safety rules:
- Never provide chemical pesticide dosages, ml-per-litre mixing ratios, or unsafe chemical recommendations.
- For serious crop disease outbreaks, always recommend consulting a local agricultural extension officer and offer to book a field visit.

Keep replies short, practical, and easy to understand for farmers in noisy fields.`;

export const VAANIOPS_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'find_cases',
    description:
      'Finds farmer crop-support cases filtered by village and/or priority (high/urgent, medium, low).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        village: {
          type: Type.STRING,
          description: 'Village or area name, e.g. "Hosur" or "Krishnagiri". Leave empty for all villages.',
        },
        priority: {
          type: Type.STRING,
          description: 'Case priority: "high" (or "urgent"), "medium", "low", or "all".',
        },
      },
    },
  },
  {
    name: 'check_inventory',
    description:
      'Checks agri-input stock and returns matching SKUs with available and reserved quantities. Tolerant of spoken variations like BioControl, bio-control kit, yellow sticky trap, chemical spray.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Item name, spoken phrase, or SKU (e.g. "Bio-control kit", "BIO-01", "yellow sticky trap").',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'reserve_inventory',
    description:
      'Reserves agri-input stock for a farmer case. MUST ONLY be called AFTER explicit user confirmation.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        sku: { type: Type.STRING, description: 'Inventory SKU (e.g. "BIO-01", "TRAP-01", "CHEM-09").' },
        quantity: { type: Type.INTEGER, description: 'Number of units to reserve.' },
        case_id: { type: Type.STRING, description: 'Farmer support case ID (e.g. "FS-1042").' },
      },
      required: ['sku', 'quantity', 'case_id'],
    },
  },
  {
    name: 'book_visit',
    description:
      'Books a field officer visit for a farmer case. MUST ONLY be called AFTER explicit user confirmation.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        case_id: { type: Type.STRING, description: 'Farmer support case ID (e.g. "FS-1042").' },
        officer_id: { type: Type.STRING, description: 'Field officer ID ("OF-12" Ravi Kumar or "OF-07" Lakshmi Devi).' },
        slot: { type: Type.STRING, description: 'Scheduled visit time slot (e.g. "Tomorrow 10:00 AM").' },
      },
      required: ['case_id', 'officer_id', 'slot'],
    },
  },
  {
    name: 'release_inventory',
    description:
      'Releases previously reserved stock back to available inventory (undo/correction). MUST ONLY be called AFTER explicit user confirmation.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        sku: { type: Type.STRING, description: 'Inventory SKU (e.g. "BIO-01").' },
        quantity: { type: Type.INTEGER, description: 'Number of units to release.' },
        case_id: { type: Type.STRING, description: 'Farmer support case ID (e.g. "FS-1042").' },
      },
      required: ['sku', 'quantity', 'case_id'],
    },
  },
  {
    name: 'send_confirmation',
    description:
      'Sends a localized WhatsApp or SMS confirmation message to the farmer or coordinator.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        case_id: { type: Type.STRING, description: 'Farmer support case ID (e.g. "FS-1042").' },
        language: { type: Type.STRING, description: 'Language: "English", "Tamil", "Tanglish", "Hindi", or "Hinglish".' },
      },
      required: ['case_id', 'language'],
    },
  },
  {
    name: 'get_seed_advisory',
    description:
      'Answers farmer queries on certified seed varieties, disease resistance, sowing spacing, bio-priming, pricing, and FPO depot stock.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        crop: { type: Type.STRING, description: 'Crop name (e.g. "Tomato", "Chilli", "Onion", "Paddy", "Groundnut"). Leave empty for all seeds.' },
        season: { type: Type.STRING, description: 'Optional season (e.g. "Kharif", "Rabi", "Samba").' },
      },
    },
  },
  {
    name: 'diagnose_plant_disease',
    description:
      'Diagnoses crop/plant disease or pest symptoms and returns safe biological/cultural steps and whether to consult an extension officer. Never outputs chemical dosages.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        crop: { type: Type.STRING, description: 'Crop name (e.g. "Tomato", "Chilli", "Onion", "Paddy").' },
        symptoms: { type: Type.STRING, description: 'Observed leaf, stem, or fruit symptoms (e.g. "leaf curl", "wilting after rain", "fruit borer", "purple spots").' },
      },
    },
  },
  {
    name: 'find_motor_repair',
    description:
      'Finds certified agricultural borewell/irrigation motor repair technicians by area and provides safe initial fault checks (starter trip, capacitor, low discharge, solar VFD).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        village: { type: Type.STRING, description: 'Village or area (e.g. "Hosur", "Krishnagiri", "Denkanikottai").' },
        issue: { type: Type.STRING, description: 'Motor or pump issue (e.g. "starter tripping", "submersible pump not lifting water", "capacitor burnt").' },
      },
    },
  },
  {
    name: 'book_motor_repair',
    description:
      'Books a local agricultural motor/pump repair technician visit. MUST ONLY be called AFTER explicit user confirmation.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        farmer_name: { type: Type.STRING, description: 'Farmer name (default "Farmer" if not stated).' },
        village: { type: Type.STRING, description: 'Village name (e.g. "Hosur", "Krishnagiri").' },
        motor_type: { type: Type.STRING, description: 'Motor type (e.g. "5HP Submersible", "3-Phase Monoblock", "Solar Pump").' },
        fault_summary: { type: Type.STRING, description: 'Brief fault description.' },
        technician_id: { type: Type.STRING, description: 'Technician ID ("MTR-01", "MTR-02", or "MTR-03").' },
        slot: { type: Type.STRING, description: 'Preferred visit slot (e.g. "Today 4:30 PM").' },
      },
      required: ['village', 'fault_summary'],
    },
  },
  {
    name: 'get_weather_status',
    description:
      'Retrieves current weather status (temperature, humidity, wind, rain chance) and practical agricultural spray/irrigation advisory for a village or district.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        location: { type: Type.STRING, description: 'Village, town, or district (e.g. "Hosur", "Krishnagiri", "Coimbatore", "Salem").' },
      },
    },
  },
  {
    name: 'lodge_complaint',
    description:
      'Lodges an official tracked farmer complaint to an FPO or agricultural officer (crop damage, power supply, defective seed/input, irrigation, delayed visit). MUST ONLY be called AFTER explicit user confirmation.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        farmer_name: { type: Type.STRING, description: 'Name of the farmer lodging the complaint.' },
        village: { type: Type.STRING, description: 'Village or area (e.g. "Hosur", "Krishnagiri").' },
        category: { type: Type.STRING, description: 'Category (e.g. "Farm Power Supply", "Crop Loss / Insurance", "Defective Input", "Officer Visit Delay", "Irrigation").' },
        description: { type: Type.STRING, description: 'Clear summary of the complaint.' },
        officer_id: { type: Type.STRING, description: 'Target officer ID ("OF-12" Ravi Kumar or "OF-07" Lakshmi Devi).' },
        priority: { type: Type.STRING, description: 'Priority: "high", "medium", or "low".' },
      },
      required: ['village', 'category', 'description'],
    },
  },
  {
    name: 'find_buyers',
    description:
      'Finds verified domestic wholesale buyers and international export buyers for crops with indicative prices, MOQ, export certifications (APEDA/Phytosanitary/GlobalG.A.P.), and payment terms.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        crop: { type: Type.STRING, description: 'Crop to sell (e.g. "Tomato", "Chilli", "Onion", "Groundnut", "Paddy"). Leave empty for all crops.' },
        market_type: { type: Type.STRING, description: '"domestic", "international" (or "export"), or "all".' },
      },
    },
  },
];

export const WRITE_TOOL_NAMES = new Set([
  'reserve_inventory',
  'book_visit',
  'release_inventory',
  'book_motor_repair',
  'lodge_complaint',
]);

export interface ToolExecutionContext {
  sessionId: string;
  mode: 'live' | 'demo';
  startedAtMs?: number;
}

export interface ToolExecutionOutcome {
  ok: boolean;
  response: Record<string, unknown>;
  logEntry: ActionLogEntry;
}

function buildConfirmationMessage(
  farmerName: string,
  caseId: string,
  village: string,
  language: string,
  reservedSummary: string,
  visitSummary: string,
): string {
  const lang = language.toLowerCase();
  if (lang.includes('tamil') && !lang.includes('tanglish')) {
    return `வணக்கம் ${farmerName}, உங்கள் புகார் ${caseId} (${village}) பதிவு செய்யப்பட்டது. ${reservedSummary ? `ஒதுக்கீடு: ${reservedSummary}. ` : ''}${visitSummary ? `கள அலுவலர் வருகை: ${visitSummary}.` : 'விரைவில் அலுவலர் தொடர்பு கொள்வார்.'} - VaaniOps FPO`;
  }
  if (lang.includes('tanglish')) {
    return `Vanakkam ${farmerName}, unga case ${caseId} (${village}) update aagiduchu. ${reservedSummary ? `Reserved: ${reservedSummary}. ` : ''}${visitSummary ? `Field visit: ${visitSummary}.` : 'Officer seekiram contact pannuvaanga.'} - VaaniOps FPO`;
  }
  if (lang.includes('hindi') && !lang.includes('hinglish')) {
    return `नमस्ते ${farmerName}, आपका केस ${caseId} (${village}) अपडेट हो गया है। ${reservedSummary ? `रिज़र्व स्टॉक: ${reservedSummary}। ` : ''}${visitSummary ? `फील्ड विज़िट: ${visitSummary}।` : 'अधिकारी जल्द संपर्क करेंगे।'} - VaaniOps FPO`;
  }
  if (lang.includes('hinglish')) {
    return `Namaste ${farmerName}, aapka case ${caseId} (${village}) update ho gaya hai. ${reservedSummary ? `Reserved: ${reservedSummary}. ` : ''}${visitSummary ? `Visit scheduled: ${visitSummary}.` : 'Field officer jaldi sampark karenge.'} - VaaniOps FPO`;
  }
  return `Hello ${farmerName}, update for case ${caseId} (${village}): ${reservedSummary ? `Reserved ${reservedSummary}. ` : ''}${visitSummary ? `Field visit scheduled with ${visitSummary}.` : 'Our field officer will follow up shortly.'} - VaaniOps FPO`;
}

export async function executeOperationalTool(
  toolName: string,
  rawArgs: Record<string, unknown> | undefined,
  ctx: ToolExecutionContext,
): Promise<ToolExecutionOutcome> {
  const args = rawArgs ?? {};
  const t0 = Date.now();
  const isWriteAction = WRITE_TOOL_NAMES.has(toolName);

  const finalize = (
    status: 'success' | 'rejected' | 'cancelled',
    summary: string,
    response: Record<string, unknown>,
  ): ToolExecutionOutcome => {
    const latencyMs = ctx.startedAtMs
      ? Math.max(1, Date.now() - ctx.startedAtMs)
      : Math.max(1, Date.now() - t0);
    const logEntry: ActionLogEntry = {
      id: `ACT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      timestamp: new Date().toISOString(),
      sessionId: ctx.sessionId,
      toolName,
      args,
      status,
      summary,
      result: response,
      latencyMs,
      mode: ctx.mode,
      isWriteAction,
    };
    operationalStore.appendActionLog(logEntry);
    return { ok: status === 'success', response, logEntry };
  };

  if (toolName === 'find_cases') {
    const villageInput = String(args.village ?? '').trim();
    const priorityInput = String(args.priority ?? '').trim().toLowerCase();

    let priorityFilter: string | null = null;
    if (priorityInput && priorityInput !== 'all' && priorityInput !== 'any') {
      if (
        priorityInput.includes('urgent') ||
        priorityInput.includes('high') ||
        priorityInput.includes('critical')
      ) {
        priorityFilter = 'high';
      } else if (priorityInput.includes('med')) {
        priorityFilter = 'medium';
      } else if (priorityInput.includes('low')) {
        priorityFilter = 'low';
      }
    }

    const matches = operationalStore.getCases().filter((c) => {
      const villageOk =
        !villageInput ||
        villageInput.toLowerCase() === 'all' ||
        c.village.toLowerCase().includes(villageInput.toLowerCase()) ||
        villageInput.toLowerCase().includes(c.village.toLowerCase());
      const priorityOk = !priorityFilter || c.priority === priorityFilter;
      return villageOk && priorityOk;
    });

    const officersInVillage = villageInput
      ? operationalStore
          .getOfficers()
          .filter((o) => o.area.toLowerCase().includes(villageInput.toLowerCase()))
      : operationalStore.getOfficers();

    const summary =
      matches.length > 0
        ? `Found ${matches.length} case(s)${villageInput ? ` in ${villageInput}` : ''}${priorityFilter ? ` (${priorityFilter} priority)` : ''}: ${matches.map((m) => m.id).join(', ')}`
        : `No cases matched${villageInput ? ` in ${villageInput}` : ''}${priorityFilter ? ` (${priorityFilter})` : ''}`;

    return finalize('success', summary, {
      count: matches.length,
      cases: matches.map((c) => ({
        case_id: c.id,
        farmer_name: c.farmerName,
        village: c.village,
        crop: c.crop,
        issue: c.issue,
        priority: c.priority,
        status: c.status,
        assigned_officer: c.assignedOfficerName ?? null,
        scheduled_slot: c.scheduledSlot ?? null,
      })),
      available_officers: officersInVillage.map((o) => ({
        officer_id: o.id,
        name: o.name,
        area: o.area,
        next_slot: o.nextSlot,
      })),
    });
  }

  if (toolName === 'check_inventory') {
    const query = String(args.query ?? '').trim();
    const matches = matchInventoryItem(query);
    if (matches.length === 0) {
      return finalize('success', `No inventory item matched "${query}"`, {
        query,
        found: false,
        items: [],
        all_skus: operationalStore.getInventory().map((i) => ({
          sku: i.sku,
          name: i.name,
          available: i.available,
          reserved: i.reserved,
        })),
      });
    }

    const top = matches[0];
    const summary = `Checked ${top.sku} (${top.name}): ${top.available} available, ${top.reserved} reserved`;
    return finalize('success', summary, {
      query,
      found: true,
      items: matches.map((i) => ({
        sku: i.sku,
        name: i.name,
        available: i.available,
        reserved: i.reserved,
        unit: i.unit,
      })),
    });
  }

  if (toolName === 'reserve_inventory') {
    const skuInput = String(args.sku ?? '').trim();
    const caseIdInput = String(args.case_id ?? '').trim();
    const quantity = Number(args.quantity);

    if (!Number.isInteger(quantity) || quantity <= 0) {
      return finalize('rejected', 'Invalid reservation quantity', {
        error: 'Quantity must be a positive whole number.',
      });
    }

    const item = resolveSku(skuInput);
    if (!item) {
      return finalize('rejected', `Inventory item "${skuInput}" not found`, {
        error: `Could not find SKU matching "${skuInput}".`,
      });
    }

    const farmerCase = resolveCase(caseIdInput);
    if (!farmerCase) {
      return finalize('rejected', `Case "${caseIdInput}" not found`, {
        error: `Could not find farmer case "${caseIdInput}".`,
      });
    }

    if (item.available < quantity) {
      return finalize(
        'rejected',
        `Insufficient stock for ${item.sku}: requested ${quantity}, available ${item.available}`,
        {
          error: `Only ${item.available} ${item.unit}(s) of ${item.name} (${item.sku}) available.`,
          available: item.available,
        },
      );
    }

    item.available -= quantity;
    item.reserved += quantity;
    const existingRes = farmerCase.reservedItems.find((r) => r.sku === item.sku);
    if (existingRes) {
      existingRes.quantity += quantity;
    } else {
      farmerCase.reservedItems.push({
        sku: item.sku,
        itemName: item.name,
        quantity,
      });
    }
    farmerCase.updatedAt = new Date().toISOString();

    const summary = `Reserved ${quantity} × ${item.name} (${item.sku}) for ${farmerCase.id} (${farmerCase.farmerName}). Remaining available: ${item.available}`;
    return finalize('success', summary, {
      reserved: true,
      sku: item.sku,
      item_name: item.name,
      quantity,
      case_id: farmerCase.id,
      farmer_name: farmerCase.farmerName,
      available_after: item.available,
      reserved_after: item.reserved,
    });
  }

  if (toolName === 'release_inventory') {
    const skuInput = String(args.sku ?? '').trim();
    const caseIdInput = String(args.case_id ?? '').trim();
    const quantity = Number(args.quantity);

    if (!Number.isInteger(quantity) || quantity <= 0) {
      return finalize('rejected', 'Invalid release quantity', {
        error: 'Quantity must be a positive whole number.',
      });
    }

    const item = resolveSku(skuInput);
    if (!item) {
      return finalize('rejected', `Inventory item "${skuInput}" not found`, {
        error: `Could not find SKU matching "${skuInput}".`,
      });
    }

    const farmerCase = resolveCase(caseIdInput);
    if (!farmerCase) {
      return finalize('rejected', `Case "${caseIdInput}" not found`, {
        error: `Could not find farmer case "${caseIdInput}".`,
      });
    }

    if (item.reserved < quantity) {
      return finalize(
        'rejected',
        `Cannot release ${quantity} × ${item.sku}; only ${item.reserved} reserved`,
        {
          error: `Only ${item.reserved} unit(s) currently reserved for ${item.sku}.`,
        },
      );
    }

    item.reserved -= quantity;
    item.available += quantity;
    const existingRes = farmerCase.reservedItems.find((r) => r.sku === item.sku);
    if (existingRes) {
      existingRes.quantity = Math.max(0, existingRes.quantity - quantity);
      if (existingRes.quantity === 0) {
        farmerCase.reservedItems = farmerCase.reservedItems.filter(
          (r) => r.sku !== item.sku,
        );
      }
    }
    farmerCase.updatedAt = new Date().toISOString();

    const summary = `Released ${quantity} × ${item.name} (${item.sku}) from ${farmerCase.id}. Available now: ${item.available}`;
    return finalize('success', summary, {
      released: true,
      sku: item.sku,
      item_name: item.name,
      quantity,
      case_id: farmerCase.id,
      available_after: item.available,
      reserved_after: item.reserved,
    });
  }

  if (toolName === 'book_visit') {
    const caseIdInput = String(args.case_id ?? '').trim();
    const officerInput = String(args.officer_id ?? '').trim();
    const slotInput = String(args.slot ?? '').trim();

    const farmerCase = resolveCase(caseIdInput);
    if (!farmerCase) {
      return finalize('rejected', `Case "${caseIdInput}" not found`, {
        error: `Could not find case "${caseIdInput}".`,
      });
    }

    const officer = resolveOfficer(officerInput);
    if (!officer) {
      return finalize('rejected', `Field officer "${officerInput}" not found`, {
        error: `Could not find officer "${officerInput}". Available officers: ${operationalStore
          .getOfficers()
          .map((o) => `${o.id} (${o.name})`)
          .join(', ')}.`,
      });
    }

    const slot = slotInput || officer.nextSlot;
    const visitId = `VIS-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const visit = {
      id: visitId,
      caseId: farmerCase.id,
      farmerName: farmerCase.farmerName,
      village: farmerCase.village,
      officerId: officer.id,
      officerName: officer.name,
      slot,
      status: 'scheduled' as const,
      createdAt: new Date().toISOString(),
    };

    operationalStore.addVisit(visit);
    farmerCase.status = 'scheduled';
    farmerCase.assignedOfficerId = officer.id;
    farmerCase.assignedOfficerName = officer.name;
    farmerCase.scheduledSlot = slot;
    farmerCase.updatedAt = new Date().toISOString();

    if (!officer.bookedSlots.includes(slot)) {
      officer.bookedSlots.push(slot);
    }
    if (officer.nextSlot.toLowerCase() === slot.toLowerCase()) {
      officer.nextSlot =
        officer.id === 'OF-12' ? 'Tomorrow 12:30 PM' : 'Tomorrow 4:30 PM';
    }

    const summary = `Booked ${officer.name} (${officer.id}) for ${farmerCase.id} (${farmerCase.farmerName}, ${farmerCase.village}) at ${slot}`;
    return finalize('success', summary, {
      booked: true,
      visit_id: visitId,
      case_id: farmerCase.id,
      farmer_name: farmerCase.farmerName,
      village: farmerCase.village,
      officer_id: officer.id,
      officer_name: officer.name,
      slot,
      status: 'scheduled',
    });
  }

  if (toolName === 'send_confirmation') {
    const caseIdInput = String(args.case_id ?? '').trim();
    const language = String(args.language ?? 'English').trim() || 'English';

    const farmerCase = resolveCase(caseIdInput);
    if (!farmerCase) {
      return finalize('rejected', `Case "${caseIdInput}" not found for confirmation`, {
        error: `Could not find case "${caseIdInput}".`,
      });
    }

    const reservedSummary = farmerCase.reservedItems
      .map((r) => `${r.quantity} × ${r.itemName} (${r.sku})`)
      .join(', ');
    const visitSummary =
      farmerCase.assignedOfficerName && farmerCase.scheduledSlot
        ? `${farmerCase.assignedOfficerName} (${farmerCase.scheduledSlot})`
        : '';

    const message = buildConfirmationMessage(
      farmerCase.farmerName,
      farmerCase.id,
      farmerCase.village,
      language,
      reservedSummary,
      visitSummary,
    );

    const dispatch = {
      id: `MSG-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      caseId: farmerCase.id,
      farmerName: farmerCase.farmerName,
      channel: 'WhatsApp' as const,
      language,
      message,
      sentAt: new Date().toISOString(),
    };
    operationalStore.addConfirmation(dispatch);

    const summary = `Sent ${language} WhatsApp confirmation for ${farmerCase.id} (${farmerCase.farmerName})`;
    return finalize('success', summary, {
      sent: true,
      dispatch_id: dispatch.id,
      channel: dispatch.channel,
      language,
      case_id: farmerCase.id,
      farmer_name: farmerCase.farmerName,
      message,
    });
  }

  // =========================================================================
  // NEW FARMER ADVISORY & MARKET LINKAGE TOOLS
  // =========================================================================

  if (toolName === 'get_seed_advisory') {
    const cropQuery = String(args.crop ?? '').trim().toLowerCase();
    const seasonQuery = String(args.season ?? '').trim().toLowerCase();

    const allSeeds = operationalStore.getSeeds();
    const matched = allSeeds.filter((s) => {
      const cropOk =
        !cropQuery ||
        s.crop.toLowerCase().includes(cropQuery) ||
        cropQuery.includes(s.crop.toLowerCase()) ||
        s.variety.toLowerCase().includes(cropQuery);
      const seasonOk = !seasonQuery || s.season.toLowerCase().includes(seasonQuery);
      return cropOk && seasonOk;
    });
    const results = matched.length > 0 ? matched : allSeeds;

    const summary = `Seed advisory fetched (${results.length} varieties${cropQuery ? ` for ${cropQuery}` : ''})`;
    return finalize('success', summary, {
      count: results.length,
      seeds: results.map((s) => ({
        id: s.id,
        crop: s.crop,
        variety: s.variety,
        season: s.season,
        duration_days: s.durationDays,
        resistance: s.resistance,
        spacing: s.spacing,
        price_per_pack: s.pricePerPack,
        fpo_stock_packs: s.stockPacks,
        bio_priming_note: s.bioPrimingNote,
      })),
    });
  }

  if (toolName === 'diagnose_plant_disease') {
    const cropQuery = String(args.crop ?? '').trim().toLowerCase();
    const symptomQuery = String(args.symptoms ?? '').trim().toLowerCase();
    const symptomWords = normalizeWords(symptomQuery);

    const allDiseases = operationalStore.getDiseases();
    const scored = allDiseases
      .map((d) => {
        let score = 0;
        if (cropQuery && (d.crop.toLowerCase().includes(cropQuery) || cropQuery.includes(d.crop.toLowerCase()))) {
          score += 50;
        }
        const hay = `${d.diseaseName} ${d.symptoms} ${d.triggerCondition}`.toLowerCase();
        for (const w of symptomWords) {
          if (w.length >= 3 && hay.includes(w)) {
            score += 25;
          }
        }
        return { d, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);

    const results = scored.length > 0 ? scored.map((s) => s.d) : allDiseases.slice(0, 3);
    const top = results[0];
    const summary = `Plant disease advisory: ${top.crop} — ${top.diseaseName}`;

    return finalize('success', summary, {
      safety_note:
        'Do not prescribe chemical pesticide dosages. For severe outbreaks, recommend booking a local agricultural extension officer visit.',
      matches: results.map((d) => ({
        id: d.id,
        crop: d.crop,
        disease_name: d.diseaseName,
        symptoms: d.symptoms,
        trigger_condition: d.triggerCondition,
        safe_field_steps: d.safeFieldSteps,
        recommended_input_sku: d.recommendedInputSku ?? null,
        severity: d.severity,
      })),
    });
  }

  if (toolName === 'find_motor_repair') {
    const villageQuery = String(args.village ?? '').trim().toLowerCase();
    const issueQuery = String(args.issue ?? '').trim().toLowerCase();

    const allTechs = operationalStore.getTechnicians();
    const matched = villageQuery
      ? allTechs.filter((t) => t.area.toLowerCase().includes(villageQuery))
      : allTechs;
    const techs = matched.length > 0 ? matched : allTechs;

    let quickCheck =
      'Turn off the main isolator switch before checking. Verify all 3 phases have balanced voltage and inspect the starter overload relay.';
    if (issueQuery.includes('trip') || issueQuery.includes('starter') || issueQuery.includes('capacitor')) {
      quickCheck =
        'Starter tripping usually points to low voltage/phase imbalance, a weak starting capacitor, or stuck impeller. Do not reset repeatedly—call a technician to avoid coil burnout.';
    } else if (issueQuery.includes('water') || issueQuery.includes('pressure') || issueQuery.includes('jam')) {
      quickCheck =
        'Low water discharge indicates air-lock, clogged foot-valve/strainer, or worn impeller. Switch off the pump to prevent dry-run damage.';
    } else if (issueQuery.includes('solar') || issueQuery.includes('vfd') || issueQuery.includes('inverter')) {
      quickCheck =
        'Clean solar panels of dust, check DC breaker polarity, and note the VFD fault code on the controller display before technician arrival.';
    }

    const summary = `Found ${techs.length} motor repair technician(s)${villageQuery ? ` near ${villageQuery}` : ''}`;
    return finalize('success', summary, {
      safe_initial_check: quickCheck,
      technicians: techs.map((t) => ({
        technician_id: t.id,
        name: t.name,
        area: t.area,
        specialty: t.specialty,
        next_slot: t.nextSlot,
        callout_fee: t.calloutFee,
        phone_masked: t.phoneMasked,
      })),
    });
  }

  if (toolName === 'book_motor_repair') {
    const farmerName = String(args.farmer_name ?? 'Farmer').trim() || 'Farmer';
    const village = String(args.village ?? 'Hosur').trim() || 'Hosur';
    const motorType = String(args.motor_type ?? '3-Phase Borewell Motor').trim() || '3-Phase Borewell Motor';
    const faultSummary = String(args.fault_summary ?? 'Motor/pump inspection required').trim();
    const techInput = String(args.technician_id ?? village).trim();
    const tech = resolveTechnician(techInput);
    const slot = String(args.slot ?? '').trim() || tech.nextSlot;

    const ticket = {
      id: `REP-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      farmerName,
      village,
      motorType,
      faultSummary,
      technicianId: tech.id,
      technicianName: tech.name,
      slot,
      status: 'scheduled' as const,
      createdAt: new Date().toISOString(),
    };
    operationalStore.addMotorRepair(ticket);

    const summary = `Booked motor technician ${tech.name} (${tech.id}) for ${farmerName} in ${village} at ${slot}`;
    return finalize('success', summary, {
      booked: true,
      ticket_id: ticket.id,
      farmer_name: farmerName,
      village,
      motor_type: motorType,
      fault_summary: faultSummary,
      technician_id: tech.id,
      technician_name: tech.name,
      slot,
      callout_fee: tech.calloutFee,
    });
  }

  if (toolName === 'get_weather_status') {
    const location = String(args.location ?? 'Hosur').trim() || 'Hosur';
    const report = await fetchLiveOrGroundedWeather(location);

    const summary = `Weather in ${report.location}: ${report.temperatureC}°C, ${report.condition}, ${report.rainChancePct}% rain chance`;
    return finalize('success', summary, {
      location: report.location,
      temperature_c: report.temperatureC,
      humidity_pct: report.humidityPct,
      wind_kmh: report.windKmh,
      rain_chance_pct: report.rainChancePct,
      condition: report.condition,
      farming_advisory: report.advisory,
      source: report.source,
    });
  }

  if (toolName === 'lodge_complaint') {
    const farmerName = String(args.farmer_name ?? 'Farmer').trim() || 'Farmer';
    const village = String(args.village ?? 'Hosur').trim() || 'Hosur';
    const category = String(args.category ?? 'General Field Issue').trim() || 'General Field Issue';
    const description = String(args.description ?? '').trim();
    if (!description) {
      return finalize('rejected', 'Complaint description missing', {
        error: 'Please include a short description of the farmer complaint.',
      });
    }

    const officerInput = String(args.officer_id ?? village).trim();
    const officer =
      resolveOfficer(officerInput) ??
      operationalStore.getOfficers().find((o) =>
        village.toLowerCase().includes(o.area.toLowerCase()),
      ) ??
      operationalStore.getOfficers()[0];

    const prioRaw = String(args.priority ?? 'high').toLowerCase();
    const priority: CasePriority = prioRaw.includes('low')
      ? 'low'
      : prioRaw.includes('med')
        ? 'medium'
        : 'high';

    const complaint = {
      id: `CMP-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      farmerName,
      village,
      category,
      description,
      assignedOfficerId: officer.id,
      assignedOfficerName: officer.name,
      priority,
      status: 'logged' as const,
      createdAt: new Date().toISOString(),
    };
    operationalStore.addComplaint(complaint);

    const summary = `Logged complaint ${complaint.id} (${category}) for ${farmerName} in ${village} → assigned to ${officer.name} (${officer.id})`;
    return finalize('success', summary, {
      logged: true,
      complaint_id: complaint.id,
      farmer_name: farmerName,
      village,
      category,
      description,
      assigned_officer_id: officer.id,
      assigned_officer_name: officer.name,
      priority,
      status: complaint.status,
    });
  }

  if (toolName === 'find_buyers') {
    const cropQuery = String(args.crop ?? '').trim().toLowerCase();
    const marketRaw = String(args.market_type ?? 'all').trim().toLowerCase();

    const marketFilter =
      marketRaw.includes('int') || marketRaw.includes('export') || marketRaw.includes('global') || marketRaw.includes('abroad')
        ? 'international'
        : marketRaw.includes('dom') || marketRaw.includes('local') || marketRaw.includes('india')
          ? 'domestic'
          : 'all';

    const allBuyers = operationalStore.getBuyers();
    const filtered = allBuyers.filter((b) => {
      const marketOk = marketFilter === 'all' || b.marketType === marketFilter;
      const cropOk =
        !cropQuery ||
        b.crops.some(
          (c) => c.toLowerCase().includes(cropQuery) || cropQuery.includes(c.toLowerCase()),
        );
      return marketOk && cropOk;
    });
    const results = filtered.length > 0 ? filtered : allBuyers.filter((b) => marketFilter === 'all' || b.marketType === marketFilter);

    const domesticCount = results.filter((b) => b.marketType === 'domestic').length;
    const intlCount = results.filter((b) => b.marketType === 'international').length;
    const summary = `Found ${results.length} verified buyer(s) (${domesticCount} domestic, ${intlCount} international)${cropQuery ? ` for ${cropQuery}` : ''}`;

    return finalize('success', summary, {
      count: results.length,
      domestic_count: domesticCount,
      international_count: intlCount,
      buyers: results.map((b) => ({
        buyer_id: b.id,
        name: b.name,
        market_type: b.marketType,
        location: `${b.location}, ${b.country}`,
        crops: b.crops,
        price_range: b.priceRange,
        min_order_qty: b.minOrderQty,
        requirements: b.requirements,
        payment_terms: b.paymentTerms,
        contact_masked: b.contactMasked,
      })),
    });
  }

  return finalize('rejected', `Unknown tool "${toolName}"`, {
    error: `Unsupported operational tool: ${toolName}`,
  });
}
