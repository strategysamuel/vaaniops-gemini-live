import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { operationalStore } from './store.ts';
import type { VisionInspectionRecord, VisionSource } from '../src/types/vaani.ts';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BASE64_LENGTH = 5_600_000; // ~4 MB decoded

function getVisionClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey === 'YOUR_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function classifyCategory(
  question: string,
  diagnosis: string,
): VisionInspectionRecord['category'] {
  const hay = `${question} ${diagnosis}`.toLowerCase();
  if (
    /\b(motor|pump|borewell|starter|capacitor|wire|wiring|coil|impeller|valve|pipe|solar|inverter|electrical)\b/.test(
      hay,
    )
  ) {
    return 'motor_repair';
  }
  if (/\b(seed|packet|germination|variety|sowing|nursery)\b/.test(hay)) {
    return 'seed_check';
  }
  if (
    /\b(leaf|leaves|curl|blight|wilt|borer|whitefly|fungus|mildew|spot|pest|insect|rot|crop|plant|tomato|chilli|onion|paddy|disease)\b/.test(
      hay,
    )
  ) {
    return 'plant_disease';
  }
  return 'general';
}

function extractMatchedDbItems(
  category: VisionInspectionRecord['category'],
  text: string,
): string[] {
  const lower = text.toLowerCase();
  const hits: string[] = [];

  if (category === 'plant_disease' || lower.includes('whitefly') || lower.includes('curl') || lower.includes('borer') || lower.includes('wilt')) {
    for (const d of operationalStore.getDiseases()) {
      if (
        lower.includes(d.crop.toLowerCase()) ||
        lower.includes(d.diseaseName.split(' ')[0].toLowerCase())
      ) {
        hits.push(`${d.crop}: ${d.diseaseName}`);
      }
    }
    const bio = operationalStore.getInventory().find((i) => i.sku === 'BIO-01');
    const trap = operationalStore.getInventory().find((i) => i.sku === 'TRAP-01');
    if (bio) hits.push(`FPO Stock: ${bio.name} (${bio.sku}, ${bio.available} avail)`);
    if (trap && (lower.includes('whitefly') || lower.includes('curl') || lower.includes('trap') || lower.includes('insect'))) {
      hits.push(`FPO Stock: ${trap.name} (${trap.sku}, ${trap.available} avail)`);
    }
  }

  if (category === 'motor_repair') {
    for (const t of operationalStore.getTechnicians()) {
      hits.push(`Technician: ${t.name} (${t.id}, ${t.area} — ${t.nextSlot})`);
    }
  }

  if (category === 'seed_check') {
    for (const s of operationalStore.getSeeds()) {
      if (lower.includes(s.crop.toLowerCase()) || lower.includes(s.variety.toLowerCase())) {
        hits.push(`Seed: ${s.crop} ${s.variety} (${s.pricePerPack}, ${s.stockPacks} packs)`);
      }
    }
  }

  return Array.from(new Set(hits)).slice(0, 4);
}

function extractSafeWebSources(response: unknown): VisionSource[] {
  const r = response as {
    candidates?: Array<{
      groundingMetadata?: {
        groundingChunks?: Array<{
          web?: { uri?: string; title?: string };
        }>;
      };
    }>;
  };
  const chunks = r?.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const seen = new Set<string>();
  const out: VisionSource[] = [];

  for (const ch of chunks) {
    const uri = ch?.web?.uri?.trim();
    const title = ch?.web?.title?.trim();
    if (!uri || seen.has(uri)) continue;
    if (!uri.startsWith('https://') && !uri.startsWith('http://')) continue;
    seen.add(uri);
    out.push({
      uri,
      title: title || new URL(uri).hostname,
    });
    if (out.length >= 4) break;
  }
  return out;
}

export interface AnalyzeFarmerImageInput {
  imageBase64: string;
  mimeType: string;
  question?: string;
  language?: string;
  sessionId?: string;
}

export async function analyzeFarmerImage(
  input: AnalyzeFarmerImageInput,
): Promise<VisionInspectionRecord> {
  const startedAt = Date.now();
  const mimeType = ALLOWED_MIME_TYPES.has(input.mimeType)
    ? input.mimeType
    : 'image/jpeg';
  const cleanBase64 = input.imageBase64
    .replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '')
    .trim();

  if (!cleanBase64 || cleanBase64.length > MAX_BASE64_LENGTH) {
    throw new Error('Please capture or upload a valid image under 4 MB.');
  }

  const question =
    (input.question ?? '').trim().slice(0, 500) ||
    'Identify the plant disease, pest, seed issue, or farm motor/pump problem shown in this image and give practical next steps.';
  const language = (input.language ?? 'auto').trim();
  const sessionId = (input.sessionId ?? 'VISION-CAM').trim().slice(0, 64);

  const ai = getVisionClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to enable AI camera inspection.',
    );
  }

  const snap = operationalStore.getSnapshot();
  const dbContext = JSON.stringify({
    fpo_diseases: snap.diseases.map((d) => ({
      crop: d.crop,
      disease: d.diseaseName,
      symptoms: d.symptoms,
      safeSteps: d.safeFieldSteps,
      sku: d.recommendedInputSku,
    })),
    fpo_inventory: snap.inventory.map((i) => ({
      sku: i.sku,
      name: i.name,
      available: i.available,
    })),
    fpo_seeds: snap.seeds.map((s) => ({
      crop: s.crop,
      variety: s.variety,
      resistance: s.resistance,
      price: s.pricePerPack,
      stock: s.stockPacks,
    })),
    motor_technicians: snap.technicians.map((t) => ({
      id: t.id,
      name: t.name,
      area: t.area,
      specialty: t.specialty,
      nextSlot: t.nextSlot,
      fee: t.calloutFee,
    })),
    field_officers: snap.officers.map((o) => ({
      id: o.id,
      name: o.name,
      area: o.area,
      nextSlot: o.nextSlot,
    })),
  });

  const systemInstruction = `You are VaaniOps Field Vision Assistant for Indian farmers and FPO officers.
Inspect the farmer's camera photo carefully (it may show a crop leaf/fruit disease, pest, seed packet, soil condition, or an agricultural borewell motor/pump/starter fault).
Combine:
1. The provided FPO operational database (inventory SKUs, local technicians, certified seeds, field officers).
2. Live Google Search grounding for accurate agricultural pathology, ICAR/TNAU extension guidance, or motor electrical troubleshooting when helpful.

Rules:
- Keep the response concise (4-6 short sentences), practical, and easy to read or speak aloud in a busy field.
- Match the user's language if they asked in Tamil, Tanglish, Hindi, or Hinglish; otherwise respond in clear simple English (or ${language !== 'auto' ? language : 'matching the prompt language'}).
- State what you see in the image, the likely problem, safe immediate steps, and which FPO item/technician/officer can help.
- SAFETY RULE: NEVER give chemical pesticide dosages or ml-per-litre mixing ratios. For severe crop disease outbreaks, always advise consulting a local agricultural extension officer (such as Ravi Kumar OF-12 or Lakshmi Devi OF-07).
- For electrical/motor panels, always warn to switch off the main 3-phase isolator before touching wires.`;

  const promptText = `Farmer question: "${question}"

FPO Operational Database:
${dbContext}

Analyze the attached image using both the FPO database above and Google Search if needed, and provide a clear, actionable solution.`;

  const contentsPayload = {
    parts: [
      {
        inlineData: {
          mimeType,
          data: cleanBase64,
        },
      },
      { text: promptText },
    ],
  };

  // Tiered execution:
  // 1) Primary: gemini-4-hydrogen + Google Search grounding + FPO database
  // 2) Fallback on search quota/503: gemini-4-hydrogen + FPO database
  // 3) Fallback on transient high demand: gemini-3.1-flash-lite + FPO database
  const attempts: Array<{ model: string; useSearch: boolean }> = [
    { model: 'gemini-4-hydrogen', useSearch: true },
    { model: 'gemini-4-hydrogen', useSearch: false },
    { model: 'gemini-3.1-flash-lite', useSearch: false },
  ];

  let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
  let lastError: unknown = null;

  for (const attempt of attempts) {
    try {
      response = await ai.models.generateContent({
        model: attempt.model,
        contents: contentsPayload,
        config: attempt.useSearch
          ? {
              systemInstruction,
              tools: [{ googleSearch: {} }],
            }
          : {
              systemInstruction,
            },
      });
      break;
    } catch (err) {
      lastError = err;
      const errStr = err instanceof Error ? err.message : String(err);
      const isRetryable =
        errStr.includes('429') ||
        errStr.includes('503') ||
        errStr.includes('RESOURCE_EXHAUSTED') ||
        errStr.includes('UNAVAILABLE');
      if (!isRetryable) {
        throw err;
      }
    }
  }

  if (!response) {
    const rawMsg = lastError instanceof Error ? lastError.message : 'Vision service temporarily unavailable.';
    if (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) {
      throw new Error('Gemini API quota temporarily exceeded. Please wait a moment and try again.');
    }
    throw new Error('Vision inspection is temporarily busy. Please try capturing the photo again.');
  }

  const diagnosisText =
    response.text?.trim() ||
    'I could not clearly identify the issue from this image. Please capture a sharper close-up in good daylight or consult your local FPO field officer.';

  const webSources = extractSafeWebSources(response);
  const category = classifyCategory(question, diagnosisText);
  const matchedDbItems = extractMatchedDbItems(category, `${question} ${diagnosisText}`);
  const latencyMs = Math.max(1, Date.now() - startedAt);

  const record: VisionInspectionRecord = {
    id: `VIS-IMG-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    category,
    question,
    diagnosis: diagnosisText,
    matchedDbItems,
    webSources,
    usedInternetSearch: webSources.length > 0,
    latencyMs,
    createdAt: new Date().toISOString(),
  };

  operationalStore.addVisionInspection(record);
  operationalStore.appendActionLog({
    id: `ACT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    timestamp: record.createdAt,
    sessionId,
    toolName: 'vision_inspect',
    args: { category, question: question.slice(0, 120), mimeType },
    status: 'success',
    summary: `AI Camera Inspection (${category.replace('_', ' ')}): ${diagnosisText.slice(0, 110)}${diagnosisText.length > 110 ? '…' : ''}`,
    result: {
      inspection_id: record.id,
      matched_db_items: matchedDbItems,
      web_sources_count: webSources.length,
    },
    latencyMs,
    mode: 'live',
    isWriteAction: false,
  });

  return record;
}
