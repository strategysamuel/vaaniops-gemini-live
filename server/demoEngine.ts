import crypto from 'node:crypto';
import { operationalStore } from './store.ts';
import { executeOperationalTool } from './tools.ts';
import type {
  ActionLogEntry,
  AgentState,
  PendingConfirmationSummary,
} from '../src/types/vaani.ts';

interface PendingDemoPlan {
  summary: PendingConfirmationSummary;
  actions: Array<{ toolName: string; args: Record<string, unknown> }>;
  language: 'english' | 'tanglish' | 'tamil' | 'hinglish' | 'hindi';
}

const demoSessionPlans = new Map<string, PendingDemoPlan>();

function detectLanguage(
  text: string,
): 'english' | 'tanglish' | 'tamil' | 'hinglish' | 'hindi' {
  if (/[\u0B80-\u0BFF]/.test(text)) return 'tamil';
  if (/[\u0900-\u097F]/.test(text)) return 'hindi';
  const lower = text.toLowerCase();
  if (
    /\b(pannunga|irukka|panni|kitta|la|ku|sollunga|venum|sari|aama|enna|epdi|irukku|aaguthu|kudunga)\b/.test(
      lower,
    ) ||
    lower.includes('-la') ||
    lower.includes('-ku') ||
    lower.includes('-kitta')
  ) {
    return 'tanglish';
  }
  if (
    /\b(hai|hain|karo|karna|dikhao|batao|haan|nahi|kitna|chahiye|kal|subah|bhej|kaisa|bechna|kharid)\b/.test(
      lower,
    )
  ) {
    return 'hinglish';
  }
  return 'english';
}

function isConfirmationPhrase(text: string): boolean {
  const lower = text.trim().toLowerCase();
  return (
    /^(yes|yeah|yep|confirm|confirmed|ok|okay|go ahead|proceed|do it|sure|haan|ha|theek hai|kar do|confirm karo|ஆம்|சரி|ஆமா|confirm pannunga|pannunga|sari|aama)\b/.test(
      lower,
    ) ||
    lower.includes('yes confirm') ||
    lower.includes('ஆம் உறுதி') ||
    lower.includes('हाँ कन्फर्म')
  );
}

function isStopOrCancel(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    /\b(stop|cancel|wait|hold on|do not reserve|don't reserve|mat karo|ruko|niruthu|vendaam|vendam)\b/.test(
      lower,
    ) ||
    text.includes('நிறுத்து') ||
    text.includes('வேண்டாம்') ||
    text.includes('रुको') ||
    text.includes('मत')
  );
}

function isPesticideDosageRequest(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    /\b(dosage|dose|ml per litre|ml per liter|spray ratio|mix chemical|how much pesticide|pesticide amount)\b/.test(
      lower,
    ) ||
    (lower.includes('pesticide') && (lower.includes('how much') || lower.includes('ml')))
  );
}

function extractCrop(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('tomato') || lower.includes('tamatar') || text.includes('தக்காளி') || text.includes('टमाटर')) return 'Tomato';
  if (lower.includes('chilli') || lower.includes('chili') || lower.includes('mirch') || text.includes('மிளகாய்') || text.includes('मिर्च')) return 'Chilli';
  if (lower.includes('onion') || lower.includes('pyaz') || lower.includes('pyaaz') || text.includes('வெங்காயம்') || text.includes('प्याज')) return 'Onion';
  if (lower.includes('paddy') || lower.includes('rice') || lower.includes('dhan') || text.includes('நெல்') || text.includes('धान')) return 'Paddy';
  if (lower.includes('groundnut') || lower.includes('peanut') || text.includes('நிலக்கடலை') || text.includes('मूंगफली')) return 'Groundnut';
  return '';
}

function extractVillage(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('krishnagiri') || text.includes('கிருஷ்ணகிரி') || text.includes('कृष्णागिरी')) return 'Krishnagiri';
  if (lower.includes('denkanikottai')) return 'Denkanikottai';
  if (lower.includes('coimbatore') || text.includes('கோவை')) return 'Coimbatore';
  if (lower.includes('salem') || text.includes('சேலம்')) return 'Salem';
  if (lower.includes('madurai')) return 'Madurai';
  if (lower.includes('dharmapuri')) return 'Dharmapuri';
  if (lower.includes('hosur') || text.includes('ஓசூர்') || text.includes('होसूर')) return 'Hosur';
  return '';
}

export interface DemoTurnResponse {
  reply: string;
  language: string;
  agentState: AgentState;
  latencyMs: number;
  executedTools: ActionLogEntry[];
  pendingConfirmation: PendingConfirmationSummary | null;
  interrupted: boolean;
}

export function clearDemoPending(sessionId: string): void {
  const hadPlan = demoSessionPlans.get(sessionId);
  if (hadPlan) {
    demoSessionPlans.delete(sessionId);
    operationalStore.appendActionLog({
      id: `ACT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      timestamp: new Date().toISOString(),
      sessionId,
      toolName: 'pending_action_cancelled',
      args: { reason: 'user_interrupted' },
      status: 'cancelled',
      summary: 'Cancelled pending unconfirmed action on interruption',
      result: { cancelled: true, previousProposal: hadPlan.summary.description },
      latencyMs: 18,
      mode: 'demo',
      isWriteAction: false,
    });
  }
}

export async function processDemoTurn(
  sessionId: string,
  rawText: string,
): Promise<DemoTurnResponse> {
  const startedAt = Date.now();
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const lang = detectLanguage(text);
  const executedTools: ActionLogEntry[] = [];

  // 1. Safety guardrail: refuse pesticide dosage advice
  if (isPesticideDosageRequest(text)) {
    const reply =
      lang === 'tanglish'
        ? 'Sorry, pesticide dosage alavu solla mudiyadhu. Serious crop issue-ku unga local agricultural extension officer-a contact pannunga. Field visit book pannalama?'
        : lang === 'hinglish'
          ? 'Maaf kijiye, main pesticide dosage ya chemical mix ratio nahi bata sakta. Gambhir fasal samasya ke liye local agricultural extension officer se sampark karein. Kya main field officer visit book karun?'
          : 'I cannot provide pesticide dosage or chemical mixing recommendations. For serious crop issues, please consult your local agricultural extension officer. Would you like me to schedule a field officer visit instead?';
    const latencyMs = Math.max(115, Date.now() - startedAt + 115);
    operationalStore.recordLatency(latencyMs);
    return {
      reply,
      language: lang,
      agentState: 'completed',
      latencyMs,
      executedTools,
      pendingConfirmation: demoSessionPlans.get(sessionId)?.summary ?? null,
      interrupted: false,
    };
  }

  // 2. Handle interruption + immediate new instruction
  if (isStopOrCancel(text)) {
    const hadPending = demoSessionPlans.has(sessionId);
    if (hadPending) {
      clearDemoPending(sessionId);
    } else {
      operationalStore.appendActionLog({
        id: `ACT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        timestamp: new Date().toISOString(),
        sessionId,
        toolName: 'session_interrupted',
        args: { utterance: text },
        status: 'cancelled',
        summary: 'Interrupted active response and cleared unconfirmed actions',
        result: { interrupted: true },
        latencyMs: 24,
        mode: 'demo',
        isWriteAction: false,
      });
    }

    if (
      lower.includes('available') ||
      lower.includes('quantity') ||
      lower.includes('stock') ||
      lower.includes('kit') ||
      lower.includes('irukka') ||
      lower.includes('kitna')
    ) {
      const query = lower.includes('trap')
        ? 'Yellow sticky trap pack'
        : lower.includes('chem')
          ? 'Chemical spray kit'
          : 'Bio-control treatment kit';
      const inv = await executeOperationalTool(
        'check_inventory',
        { query },
        { sessionId, mode: 'demo', startedAtMs: startedAt },
      );
      executedTools.push(inv.logEntry);
      const items =
        (inv.response.items as Array<{
          sku: string;
          name: string;
          available: number;
          reserved: number;
        }>) ?? [];
      const item = items[0];
      const reply = item
        ? `Stopped. Nothing reserved. ${item.name} (${item.sku}) currently has ${item.available} units available and ${item.reserved} reserved.`
        : 'Stopped. Nothing reserved. I could not find that item in inventory.';
      const latencyMs = Math.max(142, Date.now() - startedAt + 138);
      operationalStore.recordLatency(latencyMs);
      return {
        reply,
        language: lang,
        agentState: 'interrupted',
        latencyMs,
        executedTools,
        pendingConfirmation: null,
        interrupted: true,
      };
    }

    const reply =
      lang === 'tanglish'
        ? 'Okay, stop panniten. Pending action cancel aagiduchu. Aduthu enna check pannanum?'
        : lang === 'hinglish'
          ? 'Theek hai, maine rok diya aur pending action cancel kar diya hai. Aage kya check karna hai?'
          : 'Stopped. Pending unconfirmed action cancelled. What would you like me to check next?';
    const latencyMs = Math.max(95, Date.now() - startedAt + 95);
    operationalStore.recordLatency(latencyMs);
    return {
      reply,
      language: lang,
      agentState: 'interrupted',
      latencyMs,
      executedTools,
      pendingConfirmation: null,
      interrupted: true,
    };
  }

  // 3. Explicit confirmation of pending write action
  const pending = demoSessionPlans.get(sessionId);
  if (pending && isConfirmationPhrase(text)) {
    demoSessionPlans.delete(sessionId);
    const summaries: string[] = [];

    for (const action of pending.actions) {
      const outcome = await executeOperationalTool(action.toolName, action.args, {
        sessionId,
        mode: 'demo',
        startedAtMs: startedAt,
      });
      executedTools.push(outcome.logEntry);
      summaries.push(outcome.logEntry.summary);
    }

    const replyLang = pending.language;
    let reply: string;
    if (replyLang === 'tanglish') {
      reply = `Confirmed! ${summaries.join('. ')}. Vera ethavathu help venuma?`;
    } else if (replyLang === 'tamil') {
      reply = `உறுதி செய்யப்பட்டது! ${summaries.join('. ')}. வேறு ஏதாவது உதவி தேவையா?`;
    } else if (replyLang === 'hinglish') {
      reply = `Confirmed! ${summaries.join('. ')}. Kya aur koi madad chahiye?`;
    } else if (replyLang === 'hindi') {
      reply = `पुष्टि हो गई! ${summaries.join('. ')}। क्या कोई और सहायता चाहिए?`;
    } else {
      reply = `Confirmed! ${summaries.join('. ')}. Let me know if you need anything else.`;
    }

    const latencyMs = Math.max(185, Date.now() - startedAt + 172);
    operationalStore.recordLatency(latencyMs);
    return {
      reply,
      language: replyLang,
      agentState: 'completed',
      latencyMs,
      executedTools,
      pendingConfirmation: null,
      interrupted: false,
    };
  }

  // 4. Lodge Complaint to Officers (requires explicit confirmation!)
  if (
    /\b(complaint|complain|lodge|report officer|grievance|power cut|electricity|voltage|defective seed|insurance claim)\b/.test(
      lower,
    ) ||
    text.includes('புகார்') ||
    text.includes('शिकायत')
  ) {
    const village = extractVillage(text) || 'Hosur';
    const officer =
      operationalStore.getOfficers().find((o) => o.area.toLowerCase() === village.toLowerCase()) ??
      operationalStore.getOfficers()[0];
    const category =
      lower.includes('power') || lower.includes('electric') || lower.includes('voltage')
        ? 'Farm Power Supply'
        : lower.includes('seed') || lower.includes('input') || lower.includes('fertilizer')
          ? 'Defective Agri-Input'
          : lower.includes('water') || lower.includes('canal') || lower.includes('irrigation')
            ? 'Irrigation & Canal Issue'
            : lower.includes('insurance') || lower.includes('damage') || lower.includes('rain')
              ? 'Crop Damage & Insurance'
              : 'Officer Escalation / Field Support';

    const proposal = `I will lodge a "${category}" complaint for ${village} assigned to officer ${officer.name} (${officer.id}) with details: "${text}". Shall I confirm?`;
    const reply =
      lang === 'tanglish'
        ? `Confirm pannalama? ${village}-la "${category}" complaint-a officer ${officer.name} (${officer.id})-kitta register panren. Confirm sollunga.`
        : lang === 'hinglish'
          ? `Kya main confirm karun? ${village} ke liye "${category}" ki shikayat officer ${officer.name} (${officer.id}) ko darj kar raha hoon.`
          : proposal;

    const summary: PendingConfirmationSummary = {
      description: proposal,
      officerName: `${officer.name} (${officer.id})`,
      slot: category,
      createdAt: new Date().toISOString(),
    };
    demoSessionPlans.set(sessionId, {
      summary,
      actions: [
        {
          toolName: 'lodge_complaint',
          args: {
            farmer_name: 'Field Farmer',
            village,
            category,
            description: text,
            officer_id: officer.id,
            priority: 'high',
          },
        },
      ],
      language: lang,
    });

    const latencyMs = Math.max(158, Date.now() - startedAt + 148);
    operationalStore.recordLatency(latencyMs);
    return {
      reply,
      language: lang,
      agentState: 'awaiting_confirmation',
      latencyMs,
      executedTools,
      pendingConfirmation: summary,
      interrupted: false,
    };
  }

  // 5. Weather Status (real live Open-Meteo + FPO agromet advisory; skip if query is asking about plant disease after rain)
  const isDiseaseQuery =
    (/\b(disease|blight|mildew|rot|curl|yellowing|spots|fungus|pest|insect|whitefly|borer|wilt|murjha|symptoms|noi|rog|bimari)\b/.test(
      lower,
    ) ||
      text.includes('நோய்') ||
      text.includes('रोग') ||
      text.includes('बीमारी')) &&
    !lower.includes('case') &&
    !lower.includes('fs-');

  if (
    !isDiseaseQuery &&
    (/\b(weather|rain|forecast|temperature|humidity|wind|monsoon|mazhai|vannilai|mausam|barish|baarish)\b/.test(
      lower,
    ) ||
      text.includes('வானிலை') ||
      text.includes('மழை') ||
      text.includes('मौसम') ||
      text.includes('बारिश'))
  ) {
    const location = extractVillage(text) || 'Hosur';
    const outcome = await executeOperationalTool(
      'get_weather_status',
      { location },
      { sessionId, mode: 'demo', startedAtMs: startedAt },
    );
    executedTools.push(outcome.logEntry);
    const w = outcome.response as {
      location: string;
      temperature_c: number;
      humidity_pct: number;
      wind_kmh: number;
      rain_chance_pct: number;
      condition: string;
      farming_advisory: string;
    };

    const reply =
      lang === 'tanglish'
        ? `${w.location} weather ippo ${w.temperature_c}°C, ${w.condition}. Rain chance ${w.rain_chance_pct}%, wind ${w.wind_kmh} km/h. Advice: ${w.farming_advisory}`
        : lang === 'hinglish'
          ? `${w.location} ka mausam abhi ${w.temperature_c}°C, ${w.condition} hai. Baarish ki sambhavna ${w.rain_chance_pct}% hai. Salah: ${w.farming_advisory}`
          : `${w.location} weather is ${w.temperature_c}°C (${w.condition}), humidity ${w.humidity_pct}%, rain chance ${w.rain_chance_pct}%. Advisory: ${w.farming_advisory}`;

    const latencyMs = Math.max(145, Date.now() - startedAt + 80);
    operationalStore.recordLatency(latencyMs);
    return {
      reply,
      language: lang,
      agentState: 'completed',
      latencyMs,
      executedTools,
      pendingConfirmation: pending?.summary ?? null,
      interrupted: false,
    };
  }

  // 6. Motor & Pump Repair (lookup or confirmation-gated technician booking)
  if (
    /\b(motor|pump|borewell|starter|capacitor|winding|impeller|submersible|mechanic|technician|repair)\b/.test(
      lower,
    ) ||
    text.includes('மோட்டார்') ||
    text.includes('பம்ப்') ||
    text.includes('मोटर') ||
    text.includes('पंप')
  ) {
    const village = extractVillage(text) || 'Hosur';
    const wantsBookMotor =
      lower.includes('book') ||
      lower.includes('send mechanic') ||
      lower.includes('call technician') ||
      lower.includes('schedule') ||
      lower.includes('anuppunga');

    const lookup = await executeOperationalTool(
      'find_motor_repair',
      { village, issue: text },
      { sessionId, mode: 'demo', startedAtMs: startedAt },
    );
    executedTools.push(lookup.logEntry);
    const techs =
      (lookup.response.technicians as Array<{
        technician_id: string;
        name: string;
        area: string;
        next_slot: string;
        callout_fee: string;
      }>) ?? [];
    const topTech = techs[0];
    const quickCheck = String(lookup.response.safe_initial_check ?? '');

    if (wantsBookMotor && topTech) {
      const proposal = `I will book motor technician ${topTech.name} (${topTech.technician_id}) for ${village} at ${topTech.next_slot} (${topTech.callout_fee}). Shall I confirm?`;
      const summary: PendingConfirmationSummary = {
        description: proposal,
        officerName: `${topTech.name} (${topTech.technician_id})`,
        slot: topTech.next_slot,
        createdAt: new Date().toISOString(),
      };
      demoSessionPlans.set(sessionId, {
        summary,
        actions: [
          {
            toolName: 'book_motor_repair',
            args: {
              farmer_name: 'Field Farmer',
              village,
              motor_type: lower.includes('solar') ? 'Solar Pump' : '3-Phase Borewell Motor',
              fault_summary: text,
              technician_id: topTech.technician_id,
              slot: topTech.next_slot,
            },
          },
        ],
        language: lang,
      });

      const latencyMs = Math.max(155, Date.now() - startedAt + 145);
      operationalStore.recordLatency(latencyMs);
      return {
        reply: `${quickCheck} ${proposal}`,
        language: lang,
        agentState: 'awaiting_confirmation',
        latencyMs,
        executedTools,
        pendingConfirmation: summary,
        interrupted: false,
      };
    }

    const techLine = topTech
      ? `Nearest technician: ${topTech.name} (${topTech.area}), next slot ${topTech.next_slot}, ${topTech.callout_fee}.`
      : '';
    const reply =
      lang === 'tanglish'
        ? `${quickCheck} ${techLine} Technician visit book pannalama?`
        : lang === 'hinglish'
          ? `${quickCheck} ${techLine} Kya main technician visit book kar doon?`
          : `${quickCheck} ${techLine} Would you like me to book this technician?`;

    const latencyMs = Math.max(148, Date.now() - startedAt + 140);
    operationalStore.recordLatency(latencyMs);
    return {
      reply,
      language: lang,
      agentState: 'completed',
      latencyMs,
      executedTools,
      pendingConfirmation: pending?.summary ?? null,
      interrupted: false,
    };
  }

  // 7. Find Domestic & International Buyers
  if (
    /\b(buyer|buyers|export|international|domestic|sell|mandi|market|wholesale|dubai|singapore|europe|price|rate|vyapari|bechna|virkka)\b/.test(
      lower,
    ) ||
    text.includes('விற்பனை') ||
    text.includes('ஏற்றுமதி') ||
    text.includes('வாங்குபவர்') ||
    text.includes('खरीदार') ||
    text.includes('निर्यात') ||
    text.includes('मंडी')
  ) {
    const crop = extractCrop(text);
    const asksIntl =
      lower.includes('export') ||
      lower.includes('international') ||
      lower.includes('dubai') ||
      lower.includes('singapore') ||
      lower.includes('abroad') ||
      text.includes('ஏற்றுமதி') ||
      text.includes('निर्यात');
    const asksDom =
      lower.includes('domestic') || lower.includes('local') || lower.includes('mandi');
    const marketType =
      asksIntl && asksDom
        ? 'all'
        : asksIntl
          ? 'international'
          : asksDom
            ? 'domestic'
            : 'all';

    const outcome = await executeOperationalTool(
      'find_buyers',
      { crop, market_type: marketType },
      { sessionId, mode: 'demo', startedAtMs: startedAt },
    );
    executedTools.push(outcome.logEntry);
    const buyers =
      (outcome.response.buyers as Array<{
        name: string;
        market_type: string;
        location: string;
        price_range: string;
        min_order_qty: string;
      }>) ?? [];

    const highlights = buyers
      .slice(0, 3)
      .map((b) => `${b.name} (${b.market_type === 'international' ? 'Export' : 'Domestic'}, ${b.location}) at ${b.price_range}, MOQ ${b.min_order_qty}`)
      .join('; ');

    const reply =
      lang === 'tanglish'
        ? `${crop || 'Crop'} sale-ku ${buyers.length} verified buyers irukkaanga: ${highlights}.`
        : lang === 'hinglish'
          ? `${crop || 'Fasal'} bechne ke liye ${buyers.length} verified buyers mile hain: ${highlights}.`
          : `Found ${buyers.length} verified buyers${crop ? ` for ${crop}` : ''}: ${highlights}.`;

    const latencyMs = Math.max(150, Date.now() - startedAt + 142);
    operationalStore.recordLatency(latencyMs);
    return {
      reply,
      language: lang,
      agentState: 'completed',
      latencyMs,
      executedTools,
      pendingConfirmation: pending?.summary ?? null,
      interrupted: false,
    };
  }

  // 8. Certified Seed Advisory
  if (
    /\b(seed|seeds|variety|sowing|nursery|germination|arka|hybrid|vithai|vidhai|beej)\b/.test(
      lower,
    ) ||
    text.includes('விதை') ||
    text.includes('बीज')
  ) {
    const crop = extractCrop(text);
    const outcome = await executeOperationalTool(
      'get_seed_advisory',
      { crop },
      { sessionId, mode: 'demo', startedAtMs: startedAt },
    );
    executedTools.push(outcome.logEntry);
    const seeds =
      (outcome.response.seeds as Array<{
        crop: string;
        variety: string;
        resistance: string;
        price_per_pack: string;
        fpo_stock_packs: number;
      }>) ?? [];
    const top = seeds[0];

    const reply = top
      ? lang === 'tanglish'
        ? `${top.crop}-ku best seed: ${top.variety} (${top.price_per_pack}, FPO stock ${top.fpo_stock_packs} packs). Resistance: ${top.resistance}.`
        : lang === 'hinglish'
          ? `${top.crop} ke liye behtareen beej hai ${top.variety} (${top.price_per_pack}, FPO stock ${top.fpo_stock_packs} packs). ${top.resistance}.`
          : `Recommended ${top.crop} seed: ${top.variety} (${top.price_per_pack}, ${top.fpo_stock_packs} packs in FPO stock). ${top.resistance}.`
      : 'No matching seed varieties found.';

    const latencyMs = Math.max(145, Date.now() - startedAt + 135);
    operationalStore.recordLatency(latencyMs);
    return {
      reply,
      language: lang,
      agentState: 'completed',
      latencyMs,
      executedTools,
      pendingConfirmation: pending?.summary ?? null,
      interrupted: false,
    };
  }

  // 9. Plant Disease Diagnosis (when asking about disease/symptoms rather than case lookup)
  if (isDiseaseQuery) {
    const crop = extractCrop(text);
    const symptomsForTool = lower.includes('murjha') ? `${text} wilting after rain` : text;
    const outcome = await executeOperationalTool(
      'diagnose_plant_disease',
      { crop, symptoms: symptomsForTool },
      { sessionId, mode: 'demo', startedAtMs: startedAt },
    );
    executedTools.push(outcome.logEntry);
    const matches =
      (outcome.response.matches as Array<{
        crop: string;
        disease_name: string;
        safe_field_steps: string;
      }>) ?? [];
    const top = matches[0];

    const reply = top
      ? lang === 'tanglish'
        ? `${top.crop}-la ithu ${top.disease_name} aaga irukkalam. Safe steps: ${top.safe_field_steps} Serious outbreak-ku local extension officer visit book pannalama?`
        : lang === 'hinglish'
          ? `${top.crop} mein yeh ${top.disease_name} ho sakta hai. Surakshit upay: ${top.safe_field_steps} Kya main field officer visit book karun?`
          : `Likely ${top.disease_name} in ${top.crop}. Safe first steps: ${top.safe_field_steps} For severe spread, please consult your local agricultural extension officer.`
      : 'Please describe the crop and leaf/fruit symptoms so I can check our disease guide or book a field officer.';

    const latencyMs = Math.max(150, Date.now() - startedAt + 140);
    operationalStore.recordLatency(latencyMs);
    return {
      reply,
      language: lang,
      agentState: 'completed',
      latencyMs,
      executedTools,
      pendingConfirmation: pending?.summary ?? null,
      interrupted: false,
    };
  }

  // 10. Send WhatsApp/SMS confirmation
  if (
    lower.includes('whatsapp') ||
    lower.includes('sms') ||
    (lower.includes('send') && lower.includes('confirm')) ||
    lower.includes('anupp') ||
    lower.includes('bhej') ||
    text.includes('அனுப்பு') ||
    text.includes('भेज')
  ) {
    const caseMatch = text.match(/FS-\d{4}/i);
    const caseId = caseMatch ? caseMatch[0].toUpperCase() : 'FS-1042';
    const targetLang =
      lower.includes('tamil') && !lower.includes('tanglish')
        ? 'Tamil'
        : lower.includes('tanglish')
          ? 'Tanglish'
          : lower.includes('hindi') && !lower.includes('hinglish')
            ? 'Hindi'
            : lower.includes('hinglish')
              ? 'Hinglish'
              : lang === 'tamil'
                ? 'Tamil'
                : lang === 'tanglish'
                  ? 'Tanglish'
                  : lang === 'hindi'
                    ? 'Hindi'
                    : lang === 'hinglish'
                      ? 'Hinglish'
                      : 'English';

    const outcome = await executeOperationalTool(
      'send_confirmation',
      { case_id: caseId, language: targetLang },
      { sessionId, mode: 'demo', startedAtMs: startedAt },
    );
    executedTools.push(outcome.logEntry);

    const reply =
      lang === 'tanglish'
        ? `${caseId}-ku ${targetLang} WhatsApp confirmation anuppiyachu.`
        : lang === 'hinglish'
          ? `${caseId} ke liye ${targetLang} WhatsApp confirmation bhej diya gaya hai.`
          : `Sent ${targetLang} WhatsApp confirmation for case ${caseId}.`;
    const latencyMs = Math.max(160, Date.now() - startedAt + 150);
    operationalStore.recordLatency(latencyMs);
    return {
      reply,
      language: lang,
      agentState: 'completed',
      latencyMs,
      executedTools,
      pendingConfirmation: null,
      interrupted: false,
    };
  }

  // 11. Release / undo inventory (requires confirmation first!)
  if (
    lower.includes('release') ||
    lower.includes('undo') ||
    lower.includes('return stock') ||
    lower.includes('wapas')
  ) {
    const caseMatch = text.match(/FS-\d{4}/i);
    const caseId = caseMatch ? caseMatch[0].toUpperCase() : 'FS-1042';
    const qtyMatch = text.match(/\b(\d+)\b/);
    const quantity = qtyMatch ? Number(qtyMatch[1]) : 1;
    const sku = lower.includes('trap')
      ? 'TRAP-01'
      : lower.includes('chem')
        ? 'CHEM-09'
        : 'BIO-01';
    const itemName =
      sku === 'TRAP-01'
        ? 'Yellow sticky trap pack'
        : sku === 'CHEM-09'
          ? 'Chemical spray kit'
          : 'Bio-control treatment kit';

    const proposal = `I will release ${quantity} ${itemName} (${sku}) from case ${caseId} back to available stock. Shall I confirm?`;
    const summary: PendingConfirmationSummary = {
      description: proposal,
      caseId,
      itemName: `${itemName} (${sku})`,
      quantity,
      createdAt: new Date().toISOString(),
    };
    demoSessionPlans.set(sessionId, {
      summary,
      actions: [{ toolName: 'release_inventory', args: { sku, quantity, case_id: caseId } }],
      language: lang,
    });

    const latencyMs = Math.max(155, Date.now() - startedAt + 148);
    operationalStore.recordLatency(latencyMs);
    return {
      reply: proposal,
      language: lang,
      agentState: 'awaiting_confirmation',
      latencyMs,
      executedTools,
      pendingConfirmation: summary,
      interrupted: false,
    };
  }

  // 12. Propose Reserve Inventory and/or Book Visit (MUST ask confirmation first!)
  const wantsReserve =
    lower.includes('reserve') ||
    lower.includes('allocate') ||
    text.includes('ஒதுக்க') ||
    text.includes('रिज़र्व');
  const wantsBook =
    lower.includes('book') ||
    lower.includes('visit') ||
    lower.includes('schedule') ||
    text.includes('வருகை') ||
    text.includes('विज़िट');

  if (wantsReserve || wantsBook) {
    const caseMatch = text.match(/FS-\d{4}/i);
    const caseId = caseMatch ? caseMatch[0].toUpperCase() : 'FS-1042';
    const matchedCase = operationalStore
      .getCases()
      .find((c) => c.id.toLowerCase() === caseId.toLowerCase());

    const actions: Array<{ toolName: string; args: Record<string, unknown> }> = [];
    const parts: string[] = [];

    let itemName: string | undefined;
    let quantity: number | undefined;
    let officerName: string | undefined;
    let slot: string | undefined;

    if (wantsReserve) {
      const sku = lower.includes('trap')
        ? 'TRAP-01'
        : lower.includes('chem')
          ? 'CHEM-09'
          : 'BIO-01';
      const invItem = operationalStore.getInventory().find((i) => i.sku === sku);
      const qtyWordMatch = lower.match(/\b(one|two|three|1|2|3|4|5)\b/);
      quantity = qtyWordMatch
        ? qtyWordMatch[1] === 'one'
          ? 1
          : qtyWordMatch[1] === 'two'
            ? 2
            : qtyWordMatch[1] === 'three'
              ? 3
              : Number(qtyWordMatch[1])
        : 1;
      itemName = invItem ? `${invItem.name} (${invItem.sku})` : sku;
      actions.push({
        toolName: 'reserve_inventory',
        args: { sku, quantity, case_id: caseId },
      });
      parts.push(
        `reserve ${quantity} ${invItem?.name ?? sku} for case ${caseId}${matchedCase ? ` (${matchedCase.farmerName})` : ''}`,
      );
    }

    if (wantsBook) {
      const wantsLakshmi =
        lower.includes('lakshmi') ||
        lower.includes('of-07') ||
        lower.includes('krishnagiri') ||
        matchedCase?.village === 'Krishnagiri';
      const officer = operationalStore
        .getOfficers()
        .find((o) => (wantsLakshmi ? o.id === 'OF-07' : o.id === 'OF-12'));
      const officerId = officer?.id ?? 'OF-12';
      officerName = officer ? `${officer.name} (${officer.id})` : 'Ravi Kumar (OF-12)';
      slot =
        lower.includes('2:00') || lower.includes('afternoon')
          ? 'Tomorrow 2:00 PM'
          : officer?.nextSlot ?? 'Tomorrow 10:00 AM';

      actions.push({
        toolName: 'book_visit',
        args: { case_id: caseId, officer_id: officerId, slot },
      });
      parts.push(`book ${officer?.name ?? 'Ravi Kumar'} for ${slot}`);
    }

    const proposalEn = `I will ${parts.join(' and ')}. Shall I confirm?`;
    const reply =
      lang === 'tanglish'
        ? `Confirm pannalama? ${proposalEn}`
        : lang === 'tamil'
          ? `உறுதிப்படுத்தலாமா? ${caseId}-க்கு ${wantsReserve ? `${quantity} Bio-control treatment kit ஒதுக்கி, ` : ''}${wantsBook ? `${officerName} (${slot}) வருகை பதிவு செய்கிறேன்.` : ''} உறுதி செய்யலாமா?`
          : lang === 'hinglish'
            ? `${proposalEn} Haan ya confirm bolein.`
            : lang === 'hindi'
              ? `क्या मैं पुष्टि करूँ? ${caseId} के लिए ${wantsReserve ? `${quantity} बायो-कंट्रोल किट रिज़र्व` : ''}${wantsReserve && wantsBook ? ' और ' : ''}${wantsBook ? `${officerName} की ${slot} विज़िट बुक` : ''} कर दूँ?`
              : proposalEn;

    const summary: PendingConfirmationSummary = {
      description: proposalEn,
      caseId,
      itemName,
      quantity,
      officerName,
      slot,
      createdAt: new Date().toISOString(),
    };
    demoSessionPlans.set(sessionId, {
      summary,
      actions,
      language: lang,
    });

    const latencyMs = Math.max(168, Date.now() - startedAt + 162);
    operationalStore.recordLatency(latencyMs);
    return {
      reply,
      language: lang,
      agentState: 'awaiting_confirmation',
      latencyMs,
      executedTools,
      pendingConfirmation: summary,
      interrupted: false,
    };
  }

  // 13. Check Inventory (read-only)
  if (
    lower.includes('stock') ||
    lower.includes('inventory') ||
    lower.includes('bio') ||
    lower.includes('trap') ||
    lower.includes('spray') ||
    lower.includes('kit') ||
    lower.includes('available') ||
    text.includes('ஸ்டாக்') ||
    text.includes('स्टॉक')
  ) {
    const query = lower.includes('trap')
      ? 'Yellow sticky trap pack'
      : lower.includes('chem') || lower.includes('spray')
        ? 'Chemical spray kit'
        : 'Bio-control kit';

    const outcome = await executeOperationalTool(
      'check_inventory',
      { query },
      { sessionId, mode: 'demo', startedAtMs: startedAt },
    );
    executedTools.push(outcome.logEntry);

    const items =
      (outcome.response.items as Array<{
        sku: string;
        name: string;
        available: number;
        reserved: number;
      }>) ?? [];
    const item = items[0];

    let reply: string;
    if (!item) {
      reply = 'That item was not found in FPO inventory.';
    } else if (lang === 'tanglish') {
      reply = `Aama, ${item.name} (${item.sku}) stock-la irukku: ${item.available} available, ${item.reserved} reserved.`;
    } else if (lang === 'tamil') {
      reply = `ஆம், ${item.name} (${item.sku}) கையிருப்பில் உள்ளது: ${item.available} கிடைக்கும், ${item.reserved} ஒதுக்கப்பட்டுள்ளது.`;
    } else if (lang === 'hinglish') {
      reply = `Haan, ${item.name} (${item.sku}) stock mein hai: ${item.available} available hain aur ${item.reserved} reserved hain.`;
    } else if (lang === 'hindi') {
      reply = `हाँ, ${item.name} (${item.sku}) स्टॉक में उपलब्ध है: ${item.available} उपलब्ध और ${item.reserved} रिज़र्व हैं।`;
    } else {
      reply = `Yes, ${item.name} (${item.sku}) is in stock: ${item.available} available and ${item.reserved} reserved.`;
    }

    const latencyMs = Math.max(145, Date.now() - startedAt + 139);
    operationalStore.recordLatency(latencyMs);
    return {
      reply,
      language: lang,
      agentState: 'completed',
      latencyMs,
      executedTools,
      pendingConfirmation: pending?.summary ?? null,
      interrupted: false,
    };
  }

  // 14. Find Cases (read-only — default for case/village/urgent queries)
  const village = extractVillage(text);
  const priority =
    lower.includes('urgent') ||
    lower.includes('high') ||
    text.includes('அவசர') ||
    text.includes('अर्जेंट') ||
    text.includes('ज़रूरी')
      ? 'high'
      : lower.includes('medium')
        ? 'medium'
        : '';

  const outcome = await executeOperationalTool(
    'find_cases',
    { village, priority },
    { sessionId, mode: 'demo', startedAtMs: startedAt },
  );
  executedTools.push(outcome.logEntry);

  const cases =
    (outcome.response.cases as Array<{
      case_id: string;
      farmer_name: string;
      village: string;
      crop: string;
      issue: string;
      priority: string;
      status: string;
    }>) ?? [];

  const listSummary = cases
    .map((c) => `${c.case_id} (${c.farmer_name}, ${c.crop} — ${c.issue})`)
    .join('; ');

  let reply: string;
  if (cases.length === 0) {
    reply = 'No matching farmer support cases found right now.';
  } else if (lang === 'tanglish') {
    reply = `${village || 'All villages'}-la ${cases.length} ${priority === 'high' ? 'urgent high-priority ' : ''}case open-la irukku: ${listSummary}. Stock check pannalama illa visit book pannalama?`;
  } else if (lang === 'tamil') {
    reply = `${village || 'அனைத்து கிராமங்களிலும்'} ${cases.length} அவசர வழக்குகள் திறந்த நிலையில் உள்ளன: ${listSummary}. கையிருப்பு பார்க்கலாமா?`;
  } else if (lang === 'hinglish') {
    reply = `${village || 'Sabhi gaon'} mein ${cases.length} ${priority === 'high' ? 'urgent high-priority ' : ''}cases open hain: ${listSummary}. Kya stock check karun?`;
  } else if (lang === 'hindi') {
    reply = `${village || 'सभी गाँवों'} में ${cases.length} ज़रूरी केस खुले हैं: ${listSummary}। क्या स्टॉक चेक करूँ?`;
  } else {
    reply = `There are ${cases.length} open ${priority === 'high' ? 'high-priority ' : ''}cases${village ? ` in ${village}` : ''}: ${listSummary}.`;
  }

  const latencyMs = Math.max(152, Date.now() - startedAt + 144);
  operationalStore.recordLatency(latencyMs);
  return {
    reply,
    language: lang,
    agentState: 'completed',
    latencyMs,
    executedTools,
    pendingConfirmation: pending?.summary ?? null,
    interrupted: false,
  };
}
