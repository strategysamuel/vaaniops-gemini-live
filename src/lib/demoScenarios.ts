export interface DemoStep {
  stepNumber: number;
  title: string;
  language: 'Tanglish' | 'Tamil' | 'Hinglish' | 'Hindi' | 'English';
  utterance: string;
  expectedBehavior: string;
  isInterruption?: boolean;
}

export interface MultilingualSample {
  id: string;
  language: 'Tanglish' | 'Tamil' | 'Hinglish' | 'Hindi' | 'English';
  label: string;
  command: string;
  translation?: string;
}

export const HACKATHON_DEMO_STEPS: DemoStep[] = [
  {
    stepNumber: 1,
    title: 'Query urgent cases in Tanglish',
    language: 'Tanglish',
    utterance: 'Hosur-la urgent tomato cases check pannunga.',
    expectedBehavior: 'Calls find_cases(Hosur, high) and reports FS-1042 (Meena) & FS-1044 (Selvi).',
  },
  {
    stepNumber: 2,
    title: 'Check Bio-control stock (tolerant match)',
    language: 'Tanglish',
    utterance: 'Bio-control kit stock-la irukka?',
    expectedBehavior: 'Calls check_inventory("Bio-control kit") and reports BIO-01 available & reserved count.',
  },
  {
    stepNumber: 3,
    title: 'Request reservation & field visit',
    language: 'Tanglish',
    utterance:
      'FS-1042-ku one kit reserve panni, Ravi-kitta tomorrow morning visit book pannunga.',
    expectedBehavior:
      'Reads back exact case, item, quantity, officer, and time slot — waits for explicit confirmation without mutating DB.',
  },
  {
    stepNumber: 4,
    title: 'Explicit confirmation to execute',
    language: 'Tanglish',
    utterance: 'Yes, confirm pannunga.',
    expectedBehavior:
      'Executes reserve_inventory(BIO-01, 1, FS-1042) & book_visit(FS-1042, OF-12, Tomorrow 10:00 AM), updates timeline & inventory.',
  },
  {
    stepNumber: 5,
    title: 'Send WhatsApp confirmation in Tamil',
    language: 'Tanglish',
    utterance: 'FS-1042-ku Tamil-la WhatsApp confirmation anuppunga.',
    expectedBehavior:
      'Calls send_confirmation(FS-1042, Tamil) and logs the localized WhatsApp confirmation message.',
  },
  {
    stepNumber: 6,
    title: 'Propose another reservation to test barge-in',
    language: 'English',
    utterance: 'Reserve two Bio-control kits for FS-1044 and book Ravi tomorrow.',
    expectedBehavior: 'Enters Awaiting Confirmation state and begins reading back the proposal.',
  },
  {
    stepNumber: 7,
    title: 'Interrupt mid-response & pivot task',
    language: 'English',
    utterance: 'Stop. Do not reserve anything yet. First tell me the available quantity.',
    expectedBehavior:
      'Stops speech immediately, cancels pending action, runs check_inventory(BIO-01), and answers only the available count.',
    isInterruption: true,
  },
];

export const MULTILINGUAL_SAMPLES: MultilingualSample[] = [
  {
    id: 'farmer-seeds',
    language: 'Tanglish',
    label: 'Certified seed advisory',
    command: 'Tomato sowing-ku best disease-resistant seed variety enna irukku? Price sollunga.',
    translation: 'Ask for disease-resistant tomato seed variety, price, and FPO depot stock.',
  },
  {
    id: 'farmer-disease',
    language: 'Hinglish',
    label: 'Plant disease diagnosis',
    command: 'Mirch ke paudhe baarish ke baad murjha rahe hain, kya bimari hai aur safe upay batao?',
    translation: 'Chilli plants wilting after rain — safe biological & cultural steps + extension officer referral.',
  },
  {
    id: 'farmer-motor',
    language: 'Tanglish',
    label: 'Borewell motor repair',
    command: 'Hosur-la en borewell 3-phase motor starter trip aaguthu, mechanic book pannunga.',
    translation: 'Troubleshoots starter trip safely and proposes booking a local Hosur motor technician.',
  },
  {
    id: 'farmer-weather',
    language: 'Tamil',
    label: 'Live weather & spray check',
    command: 'ஓசூரில் இன்றைய வானிலை எப்படி உள்ளது? மழை வருமா?',
    translation: 'Fetches live Hosur weather, rain chance, wind speed, and spray/irrigation advisory.',
  },
  {
    id: 'farmer-complaint',
    language: 'Tanglish',
    label: 'Lodge complaint to officer',
    command: 'Hosur-la daily farm power cut irukku, officer Ravi-kitta complaint lodge pannunga.',
    translation: 'Proposes and logs a tracked officer complaint ticket after confirmation.',
  },
  {
    id: 'farmer-buyers',
    language: 'English',
    label: 'Domestic & export buyers',
    command: 'Find domestic and international export buyers for Hosur tomatoes and chillies with rates.',
    translation: 'Lists verified Indian wholesale buyers and Dubai/Singapore/EU export buyers with MOQ & APEDA specs.',
  },
  {
    id: 'farmer-camera-scan',
    language: 'Tanglish',
    label: 'Camera leaf & motor scan',
    command: 'Camera open pannunga, en tomato leaf disease photo eduthu check pannanum.',
    translation: 'Automatically surfaces the Camera Field Inspector tray for live photo diagnosis.',
  },
  {
    id: 'farmer-neem-stock',
    language: 'Hindi',
    label: 'Neem oil & Trichoderma stock',
    command: 'नीम ऑयल और ट्राइकोडर्मा का स्टॉक डिपो में कितना उपलब्ध है?',
    translation: 'Checks real-time FPO stock for NEEM-05 and TRIC-03 bio-inputs.',
  },
  {
    id: 'farmer-onion-disease',
    language: 'Tamil',
    label: 'Onion purple blotch care',
    command: 'சூளகிரி வெங்காயப் பயிரில் ஊதா புள்ளி நோய் வந்துள்ளது, பாதுகாப்பான தீர்வு என்ன?',
    translation: 'Diagnoses Onion Purple Blotch and suggests drip timing & FPO biological care.',
  },
  {
    id: 'farmer-solar-motor',
    language: 'Hinglish',
    label: 'Solar pump VFD fault',
    command: 'Denkanikottai mein 7.5HP solar pump VFD error dikha raha hai, mechanic kaun available hai?',
    translation: 'Matches Kaveri Solar & VFD Motor Care (MTR-03) and shares safe electrical checklist.',
  },
  {
    id: 'farmer-uk-export',
    language: 'English',
    label: 'UK & Gulf okra/mango export',
    command: 'Show international buyers for Okra and Mango exports to London and Abu Dhabi.',
    translation: 'Filters international buyers with air-freight specs, GlobalG.A.P. & FOB rates.',
  },
  {
    id: 'farmer-ragi-seeds',
    language: 'Tanglish',
    label: 'Rainfed Ragi & Okra seeds',
    command: 'Dryland-ku drought-tolerant Ragi illa Okra certified seeds enna rate-la irukku?',
    translation: 'Recommends TNAU CO-15 Ragi and Arka Anamika Okra with FPO depot pack pricing.',
  },
];
