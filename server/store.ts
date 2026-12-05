import type {
  ActionLogEntry,
  ConfirmationDispatch,
  FarmerCase,
  FieldOfficer,
  FieldVisit,
  InventoryItem,
  MarketBuyer,
  MotorRepairTicket,
  MotorTechnician,
  OfficerComplaint,
  OperationalSnapshot,
  PlantDiseaseGuide,
  SeedVariety,
  VisionInspectionRecord,
  WeatherReport,
} from '../src/types/vaani.ts';

type SnapshotListener = (snapshot: OperationalSnapshot) => void;

function createSeedCases(): FarmerCase[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'FS-1042',
      farmerName: 'Meena',
      village: 'Hosur',
      crop: 'Tomato',
      issue: 'Leaf curl and whitefly',
      priority: 'high',
      status: 'open',
      reservedItems: [],
      updatedAt: now,
    },
    {
      id: 'FS-1043',
      farmerName: 'Ravi',
      village: 'Krishnagiri',
      crop: 'Chilli',
      issue: 'Wilting after rain',
      priority: 'medium',
      status: 'open',
      reservedItems: [],
      updatedAt: now,
    },
    {
      id: 'FS-1044',
      farmerName: 'Selvi',
      village: 'Hosur',
      crop: 'Tomato',
      issue: 'Fruit borer',
      priority: 'high',
      status: 'open',
      reservedItems: [],
      updatedAt: now,
    },
    {
      id: 'FS-1045',
      farmerName: 'Karthik',
      village: 'Shoolagiri',
      crop: 'Onion',
      issue: 'Purple blotch lesions on foliage',
      priority: 'high',
      status: 'scheduled',
      assignedOfficerId: 'OF-22',
      assignedOfficerName: 'Anitha R',
      scheduledSlot: 'Today 4:30 PM',
      reservedItems: [{ sku: 'TRIC-03', itemName: 'Trichoderma viride Bio-Fungicide', quantity: 2 }],
      updatedAt: now,
    },
    {
      id: 'FS-1046',
      farmerName: 'Anitha',
      village: 'Denkanikottai',
      crop: 'Rose',
      issue: 'Powdery mildew inside polyhouse',
      priority: 'medium',
      status: 'scheduled',
      assignedOfficerId: 'OF-19',
      assignedOfficerName: 'Karthikeyan S',
      scheduledSlot: 'Today 5:00 PM',
      reservedItems: [{ sku: 'NEEM-05', itemName: 'Cold-pressed Neem Oil 1500ppm', quantity: 2 }],
      updatedAt: now,
    },
    {
      id: 'FS-1047',
      farmerName: 'Murugan',
      village: 'Bagalur',
      crop: 'Paddy',
      issue: 'Brown plant hopper patches near bund',
      priority: 'high',
      status: 'open',
      reservedItems: [],
      updatedAt: now,
    },
    {
      id: 'FS-1048',
      farmerName: 'Kavitha',
      village: 'Bargur',
      crop: 'Groundnut',
      issue: 'Tikka late leaf spot yellowing',
      priority: 'medium',
      status: 'scheduled',
      assignedOfficerId: 'OF-25',
      assignedOfficerName: 'Prakash M',
      scheduledSlot: 'Tomorrow 9:30 AM',
      reservedItems: [{ sku: 'MICRO-08', itemName: 'Chelated Zinc & Boron Foliar Pack', quantity: 1 }],
      updatedAt: now,
    },
    {
      id: 'FS-1049',
      farmerName: 'Suresh',
      village: 'Hosur',
      crop: 'French Beans',
      issue: 'Aphid cluster & early pod rust',
      priority: 'low',
      status: 'open',
      reservedItems: [],
      updatedAt: now,
    },
    {
      id: 'FS-1050',
      farmerName: 'Deepa',
      village: 'Krishnagiri',
      crop: 'Mango',
      issue: 'Mango hopper honeydew & sooty mould on panicles',
      priority: 'high',
      status: 'scheduled',
      assignedOfficerId: 'OF-07',
      assignedOfficerName: 'Lakshmi Devi',
      scheduledSlot: 'Today 4:00 PM',
      reservedItems: [{ sku: 'NEEM-05', itemName: 'Cold-pressed Neem Oil 1500ppm', quantity: 3 }],
      updatedAt: now,
    },
  ];
}

function createSeedInventory(): InventoryItem[] {
  return [
    {
      sku: 'BIO-01',
      name: 'Bio-control treatment kit',
      category: 'Biological Input',
      unit: 'kit',
      available: 18,
      reserved: 2,
      aliases: [
        'biocontrol',
        'bio control',
        'bio-control',
        'bio control kit',
        'bio-control kit',
        'bio kit',
        'biokit',
        'bio treatment',
        'bio control treatment kit',
        'organic kit',
        'bio01',
      ],
    },
    {
      sku: 'TRAP-01',
      name: 'Yellow sticky trap pack',
      category: 'Pest Monitoring',
      unit: 'pack',
      available: 44,
      reserved: 4,
      aliases: [
        'yellow sticky trap',
        'sticky trap',
        'yellow trap',
        'trap pack',
        'sticky pad',
        'whitefly trap',
        'trap01',
      ],
    },
    {
      sku: 'CHEM-09',
      name: 'Chemical spray kit',
      category: 'Crop Protection',
      unit: 'kit',
      available: 12,
      reserved: 1,
      aliases: [
        'chemical spray',
        'chemical kit',
        'spray kit',
        'chemical spray kit',
        'chem09',
        'chem 09',
      ],
    },
    {
      sku: 'NEEM-05',
      name: 'Cold-pressed Neem Oil 1500ppm',
      category: 'Biological Input',
      unit: 'litre',
      available: 36,
      reserved: 5,
      aliases: [
        'neem oil',
        'neem',
        'azadirachtin',
        'veppennai',
        'neem spray',
        'neem05',
      ],
    },
    {
      sku: 'TRIC-03',
      name: 'Trichoderma viride Bio-Fungicide',
      category: 'Soil & Root Care',
      unit: 'kg',
      available: 28,
      reserved: 6,
      aliases: [
        'trichoderma',
        'bio fungicide',
        'root rot drench',
        'wilt powder',
        'tric03',
      ],
    },
    {
      sku: 'PHER-04',
      name: 'Helicoverpa Pheromone Lure & Funnel Pack',
      category: 'Pest Monitoring',
      unit: 'pack',
      available: 52,
      reserved: 8,
      aliases: [
        'pheromone trap',
        'pheromone lure',
        'borer trap',
        'funnel trap',
        'pher04',
      ],
    },
    {
      sku: 'DRIP-07',
      name: '16mm Inline Drip Lateral Repair Kit',
      category: 'Irrigation Spares',
      unit: 'kit',
      available: 19,
      reserved: 3,
      aliases: [
        'drip kit',
        'drip pipe',
        'drip repair',
        'lateral joiner',
        'drip07',
      ],
    },
    {
      sku: 'MICRO-08',
      name: 'Chelated Zinc & Boron Foliar Pack',
      category: 'Plant Nutrition',
      unit: 'pack',
      available: 31,
      reserved: 4,
      aliases: [
        'micronutrient',
        'zinc boron',
        'boron',
        'foliar nutrition',
        'micro08',
      ],
    },
    {
      sku: 'CAP-10',
      name: '50µF Heavy-Duty Motor Start Capacitor',
      category: 'Electrical Spares',
      unit: 'unit',
      available: 14,
      reserved: 2,
      aliases: [
        'capacitor',
        'motor capacitor',
        'starter capacitor',
        'condenser',
        'cap10',
      ],
    },
  ];
}

function createSeedOfficers(): FieldOfficer[] {
  return [
    {
      id: 'OF-12',
      name: 'Ravi Kumar',
      area: 'Hosur',
      nextSlot: 'Tomorrow 10:00 AM',
      bookedSlots: [],
      phoneMasked: '+91 98*** **412',
    },
    {
      id: 'OF-07',
      name: 'Lakshmi Devi',
      area: 'Krishnagiri',
      nextSlot: 'Tomorrow 2:00 PM',
      bookedSlots: ['Today 4:00 PM'],
      phoneMasked: '+91 97*** **809',
    },
    {
      id: 'OF-19',
      name: 'Karthikeyan S',
      area: 'Denkanikottai',
      nextSlot: 'Tomorrow 11:30 AM',
      bookedSlots: ['Today 5:00 PM'],
      phoneMasked: '+91 95*** **314',
    },
    {
      id: 'OF-22',
      name: 'Anitha R',
      area: 'Shoolagiri & Bagalur',
      nextSlot: 'Tomorrow 10:30 AM',
      bookedSlots: ['Today 4:30 PM'],
      phoneMasked: '+91 98*** **627',
    },
    {
      id: 'OF-25',
      name: 'Prakash M',
      area: 'Bargur & Pochampalli',
      nextSlot: 'Tomorrow 2:30 PM',
      bookedSlots: ['Tomorrow 9:30 AM'],
      phoneMasked: '+91 94*** **195',
    },
  ];
}

function createSeedVisits(): FieldVisit[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'VIS-894',
      caseId: 'FS-1048',
      farmerName: 'Kavitha',
      village: 'Bargur',
      officerId: 'OF-25',
      officerName: 'Prakash M',
      slot: 'Tomorrow 9:30 AM',
      status: 'scheduled',
      createdAt: now,
    },
    {
      id: 'VIS-893',
      caseId: 'FS-1045',
      farmerName: 'Karthik',
      village: 'Shoolagiri',
      officerId: 'OF-22',
      officerName: 'Anitha R',
      slot: 'Today 4:30 PM',
      status: 'scheduled',
      createdAt: now,
    },
    {
      id: 'VIS-892',
      caseId: 'FS-1050',
      farmerName: 'Deepa',
      village: 'Krishnagiri',
      officerId: 'OF-07',
      officerName: 'Lakshmi Devi',
      slot: 'Today 4:00 PM',
      status: 'scheduled',
      createdAt: now,
    },
    {
      id: 'VIS-891',
      caseId: 'FS-1046',
      farmerName: 'Anitha',
      village: 'Denkanikottai',
      officerId: 'OF-19',
      officerName: 'Karthikeyan S',
      slot: 'Today 5:00 PM',
      status: 'scheduled',
      createdAt: now,
    },
  ];
}

function createSeedComplaints(): OfficerComplaint[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'CMP-2401',
      farmerName: 'Muthu',
      village: 'Hosur',
      category: 'Power Supply & Voltage',
      description: '3-phase farm feeder voltage dropping below 320V after 2 PM daily, tripping submersible starters.',
      priority: 'high',
      assignedOfficerId: 'OF-12',
      assignedOfficerName: 'Ravi Kumar',
      status: 'logged',
      createdAt: now,
    },
    {
      id: 'CMP-2402',
      farmerName: 'Saravanan',
      village: 'Krishnagiri',
      category: 'Irrigation Canal Silting',
      description: 'Branch canal sluice gate silted near Kelavarapalli ayacut blocking evening irrigation turn.',
      priority: 'high',
      assignedOfficerId: 'OF-07',
      assignedOfficerName: 'Lakshmi Devi',
      status: 'in_review',
      createdAt: now,
    },
    {
      id: 'CMP-2403',
      farmerName: 'Revathi',
      village: 'Denkanikottai',
      category: 'Seed Germination Quality',
      description: 'Private dealer chilli pro-tray batch #884 showing <55% germination; requested FPO lab check.',
      priority: 'medium',
      assignedOfficerId: 'OF-19',
      assignedOfficerName: 'Karthikeyan S',
      status: 'in_review',
      createdAt: now,
    },
    {
      id: 'CMP-2404',
      farmerName: 'Velu',
      village: 'Shoolagiri',
      category: 'Crop Insurance / Weather Loss',
      description: 'Heavy wind gusts damaged 1.5 acres staked tomato; requested PMFBY block crop-loss survey.',
      priority: 'high',
      assignedOfficerId: 'OF-22',
      assignedOfficerName: 'Anitha R',
      status: 'logged',
      createdAt: now,
    },
    {
      id: 'CMP-2405',
      farmerName: 'Prabhu',
      village: 'Bagalur',
      category: 'Cold Chain & Dispatch Bay',
      description: 'Export reefer truck delayed 4 hours at collection hub; allocated priority cooling bay slot.',
      priority: 'medium',
      assignedOfficerId: 'OF-12',
      assignedOfficerName: 'Ravi Kumar',
      status: 'resolved',
      createdAt: now,
    },
  ];
}

function createSeedVarieties(): SeedVariety[] {
  return [
    {
      id: 'SEED-TOM-01',
      crop: 'Tomato',
      variety: 'Arka Rakshak F1',
      season: 'Kharif & Rabi (Irrigated)',
      durationDays: 140,
      resistance: 'Triple resistant: Tomato Leaf Curl Virus, Bacterial Wilt, Early Blight',
      spacing: '90 cm × 45 cm raised bed',
      pricePerPack: '₹420 / 10g pack',
      stockPacks: 64,
      bioPrimingNote: 'Treat nursery trays with Trichoderma viride before sowing.',
    },
    {
      id: 'SEED-TOM-06',
      crop: 'Tomato',
      variety: 'US-440 Export Hybrid',
      season: 'Year-round (Irrigated)',
      durationDays: 135,
      resistance: 'Heat-tolerant, firm transport skin, tolerant to TLCV and fruit cracking',
      spacing: '100 cm × 45 cm staked beds',
      pricePerPack: '₹510 / 10g pack',
      stockPacks: 42,
      bioPrimingNote: 'Ideal for Dubai & Bengaluru Grade-A crate shipments.',
    },
    {
      id: 'SEED-CHL-02',
      crop: 'Chilli',
      variety: 'Arka Meghana F1',
      season: 'Kharif & Post-Monsoon',
      durationDays: 150,
      resistance: 'Tolerant to powdery mildew and thrips; high-yield fresh & dry',
      spacing: '60 cm × 45 cm with drainage ridges',
      pricePerPack: '₹390 / 10g pack',
      stockPacks: 48,
      bioPrimingNote: 'Avoid waterlogged beds; use raised nursery pro-trays.',
    },
    {
      id: 'SEED-ONI-03',
      crop: 'Onion',
      variety: 'Arka Kalyan (Red)',
      season: 'Kharif & Late Kharif',
      durationDays: 110,
      resistance: 'Moderately resistant to purple blotch; strong export bulb skin',
      spacing: '15 cm × 10 cm flat beds',
      pricePerPack: '₹680 / 500g pack',
      stockPacks: 35,
      bioPrimingNote: 'Use well-rotted FYM and drip irrigation for uniform bulb size.',
    },
    {
      id: 'SEED-PAD-04',
      crop: 'Paddy',
      variety: 'BPT-5204 (Sona Masoori)',
      season: 'Samba / Kharif',
      durationDays: 145,
      resistance: 'Medium slender grain, strong domestic market demand',
      spacing: '20 cm × 15 cm SRI / line planting',
      pricePerPack: '₹1,150 / 25kg bag',
      stockPacks: 29,
      bioPrimingNote: 'Soak seeds 12 hours and treat with Pseudomonas fluorescens.',
    },
    {
      id: 'SEED-GND-05',
      crop: 'Groundnut',
      variety: 'TMV-7 / VRI-8',
      season: 'Rainfed & Irrigated',
      durationDays: 105,
      resistance: 'Drought-tolerant, high oil content, bold kernel grade',
      spacing: '30 cm × 10 cm',
      pricePerPack: '₹1,480 / 15kg bag',
      stockPacks: 22,
      bioPrimingNote: 'Inoculate with Rhizobium culture before sowing.',
    },
    {
      id: 'SEED-BNS-07',
      crop: 'French Beans',
      variety: 'Arka Komal (Selection 9)',
      season: 'Rabi & Cool Plateau',
      durationDays: 65,
      resistance: 'Stringless tender pods, tolerant to rust and bean mosaic',
      spacing: '45 cm × 15 cm',
      pricePerPack: '₹540 / 500g pack',
      stockPacks: 41,
      bioPrimingNote: 'Fast 65-day cash crop suitable for Hosur–Bagalur intercropping.',
    },
    {
      id: 'SEED-OKR-10',
      crop: 'Okra (Bhindi)',
      variety: 'Arka Anamika',
      season: 'Kharif & Summer',
      durationDays: 55,
      resistance: 'Resistant to Yellow Vein Mosaic Virus (YVMV); dark green export pods',
      spacing: '45 cm × 30 cm',
      pricePerPack: '₹460 / 100g pack',
      stockPacks: 53,
      bioPrimingNote: 'Soak seeds 6 hours in warm water for uniform 90%+ germination.',
    },
    {
      id: 'SEED-RAG-09',
      crop: 'Finger Millet (Ragi)',
      variety: 'CO-15 (TNAU)',
      season: 'Rainfed Kharif',
      durationDays: 115,
      resistance: 'Blast-resistant, non-lodging, drought-resilient for dryland plots',
      spacing: '30 cm × 10 cm',
      pricePerPack: '₹620 / 5kg bag',
      stockPacks: 38,
      bioPrimingNote: 'Treat with Azospirillum & Phosphobacteria bio-fertilizers.',
    },
    {
      id: 'SEED-MAR-08',
      crop: 'Marigold',
      variety: 'Pusa Narangi Gainda',
      season: 'All Seasons (Trap + Flower)',
      durationDays: 70,
      resistance: 'Repels root-knot nematodes & attracts fruit borer away from tomato',
      spacing: '40 cm × 40 cm border rows',
      pricePerPack: '₹310 / 25g pack',
      stockPacks: 57,
      bioPrimingNote: 'Plant 1 border row per 16 tomato rows for IPM & festival flower income.',
    },
  ];
}

function createSeedDiseases(): PlantDiseaseGuide[] {
  return [
    {
      id: 'DIS-01',
      crop: 'Tomato',
      diseaseName: 'Tomato Leaf Curl Virus (Whitefly vector)',
      symptoms: 'Upward curling & yellowing of young leaves, stunted shoots, flower drop.',
      triggerCondition: 'Warm dry weather with high whitefly population.',
      safeFieldSteps:
        'Rogue severely infected plants early, install Yellow Sticky Traps (TRAP-01), deploy Bio-control kit (BIO-01), and book field officer Ravi Kumar for inspection.',
      recommendedInputSku: 'BIO-01',
      severity: 'high',
    },
    {
      id: 'DIS-02',
      crop: 'Tomato',
      diseaseName: 'Tomato Fruit Borer (Helicoverpa)',
      symptoms: 'Circular entry holes in green/ripe fruits with frass near calyx.',
      triggerCondition: 'Flowering to fruiting stage under humid nights.',
      safeFieldSteps:
        'Hand-pick damaged fruits, set up pheromone/sticky traps (PHER-04), apply biological control kit (BIO-01), and consult extension officer before any chemical spray.',
      recommendedInputSku: 'BIO-01',
      severity: 'high',
    },
    {
      id: 'DIS-03',
      crop: 'Chilli',
      diseaseName: 'Phytophthora Wilt & Root Rot',
      symptoms: 'Sudden drooping of green leaves after heavy rain; dark brown stem base.',
      triggerCondition: 'Waterlogging and poor drainage after continuous rainfall.',
      safeFieldSteps:
        'Open field drainage channels immediately, stop excess irrigation, apply Trichoderma bio-drench (TRIC-03), and schedule Krishnagiri officer Lakshmi Devi.',
      recommendedInputSku: 'TRIC-03',
      severity: 'high',
    },
    {
      id: 'DIS-04',
      crop: 'Onion',
      diseaseName: 'Purple Blotch & Stemphylium Blight',
      symptoms: 'Sunken purplish-brown lesions on leaves with yellow halos.',
      triggerCondition: 'High morning dew, humidity > 80%, and dense planting.',
      safeFieldSteps:
        'Improve airflow, switch to morning drip irrigation, remove severely blighted foliage, and request extension officer evaluation.',
      recommendedInputSku: 'TRIC-03',
      severity: 'medium',
    },
    {
      id: 'DIS-05',
      crop: 'Paddy',
      diseaseName: 'Leaf Blast & Brown Plant Hopper',
      symptoms: 'Spindle-shaped grey-center leaf spots or hopperburn patches at tiller base.',
      triggerCondition: 'Excess nitrogen fertilizer and standing water humidity.',
      safeFieldSteps:
        'Drain field for 3–4 days to break hopper cycle, avoid excess urea top-dressing, and contact the block agricultural extension officer.',
      recommendedInputSku: 'NEEM-05',
      severity: 'high',
    },
    {
      id: 'DIS-06',
      crop: 'Tomato',
      diseaseName: 'Early Blight (Alternaria solani)',
      symptoms: 'Concentric target-ring dark brown spots starting on lower older leaves.',
      triggerCondition: 'Warm humid nights alternating with morning dew.',
      safeFieldSteps:
        'Prune lower touching leaves, mulch beds to prevent soil splash, apply biological Trichoderma/Neem shield, and avoid overhead evening watering.',
      recommendedInputSku: 'BIO-01',
      severity: 'medium',
    },
    {
      id: 'DIS-07',
      crop: 'Chilli',
      diseaseName: 'Thrips & Upward Leaf Curl Complex',
      symptoms: 'Boat-shaped upward leaf rolling, silvery streaks on undersides, bud drop.',
      triggerCondition: 'Dry hot spell following transplanting.',
      safeFieldSteps:
        'Install blue/yellow sticky traps (TRAP-01), apply cold-pressed Neem oil (NEEM-05) in late afternoon, and maintain even drip moisture.',
      recommendedInputSku: 'NEEM-05',
      severity: 'medium',
    },
    {
      id: 'DIS-08',
      crop: 'Groundnut',
      diseaseName: 'Tikka Late Leaf Spot',
      symptoms: 'Dark brown circular spots with bright yellow halos leading to leaf drop.',
      triggerCondition: 'Cloudy weather and high humidity 45–60 days after sowing.',
      safeFieldSteps:
        'Remove volunteer groundnut plants, maintain crop rotation with ragi/maize, apply micronutrient boost (MICRO-08), and consult officer Prakash M.',
      recommendedInputSku: 'MICRO-08',
      severity: 'medium',
    },
    {
      id: 'DIS-09',
      crop: 'Mango',
      diseaseName: 'Mango Hopper & Sooty Mould',
      symptoms: 'Swarms of wedge-shaped hoppers on panicles, sticky honeydew, black mould.',
      triggerCondition: 'Dense shaded canopy during flowering stage.',
      safeFieldSteps:
        'Prune overcrowded inner branches after harvest, use Neem oil spray before full bloom, and avoid spraying during peak bee pollination hours.',
      recommendedInputSku: 'NEEM-05',
      severity: 'high',
    },
    {
      id: 'DIS-10',
      crop: 'French Beans',
      diseaseName: 'Anthracnose & Pod Rust',
      symptoms: 'Sunken reddish-brown spots on pods and rusty pustules under leaves.',
      triggerCondition: 'Cool plateau nights with prolonged leaf wetness.',
      safeFieldSteps:
        'Use certified disease-free Arka Komal seeds, avoid walking through wet crop rows, and book field inspection if >10% pods show lesions.',
      recommendedInputSku: 'TRIC-03',
      severity: 'medium',
    },
  ];
}

function createSeedTechnicians(): MotorTechnician[] {
  return [
    {
      id: 'MTR-01',
      name: 'Murugan Electricals & Borewell',
      area: 'Hosur',
      specialty: '3-phase submersible pumps, auto-starter panels, capacitor & coil rewind',
      nextSlot: 'Today 4:30 PM',
      calloutFee: '₹350 visit + parts',
      phoneMasked: '+91 94*** **218',
    },
    {
      id: 'MTR-02',
      name: 'Senthil Agri Pump Works',
      area: 'Krishnagiri',
      specialty: 'Openwell monoblock motors, impeller jam, foot-valve & drip pressure pumps',
      nextSlot: 'Tomorrow 9:00 AM',
      calloutFee: '₹300 visit + parts',
      phoneMasked: '+91 96*** **674',
    },
    {
      id: 'MTR-03',
      name: 'Kaveri Solar & VFD Motor Care',
      area: 'Hosur & Denkanikottai',
      specialty: 'Solar DC/AC water pumps, VFD inverter faults, phase preventer repair',
      nextSlot: 'Tomorrow 11:30 AM',
      calloutFee: '₹400 visit + diagnostics',
      phoneMasked: '+91 99*** **503',
    },
    {
      id: 'MTR-04',
      name: 'Sri Balaji Submersible Rewinding',
      area: 'Shoolagiri',
      specialty: '5HP–10HP oil & water-filled borewell motor rewind, chain-block crane pullout',
      nextSlot: 'Today 5:30 PM',
      calloutFee: '₹450 visit + parts',
      phoneMasked: '+91 93*** **841',
    },
    {
      id: 'MTR-05',
      name: 'Vignesh Drip & Pressure Pump Tech',
      area: 'Bagalur',
      specialty: 'Drip booster pumps, Venturi fertigation valves, pressure switches & disc filters',
      nextSlot: 'Tomorrow 8:30 AM',
      calloutFee: '₹300 visit + seals',
      phoneMasked: '+91 97*** **119',
    },
    {
      id: 'MTR-06',
      name: 'Annai Star-Delta & GSM Auto-Starter',
      area: 'Bargur',
      specialty: 'Mobile GSM pump controllers, dry-run relays, single-phase preventers & coils',
      nextSlot: 'Tomorrow 1:00 PM',
      calloutFee: '₹350 visit + relay',
      phoneMasked: '+91 98*** **562',
    },
  ];
}

function createSeedMotorRepairs(): MotorRepairTicket[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'MR-401',
      farmerName: 'Senthilvel',
      village: 'Hosur',
      motorType: '5HP 3-Phase Submersible',
      faultSummary: 'Auto-starter overload relay tripping after 4 minutes; capacitor bulge suspected',
      technicianId: 'MTR-01',
      technicianName: 'Murugan Electricals & Borewell',
      slot: 'Today 4:30 PM',
      status: 'scheduled',
      createdAt: now,
    },
    {
      id: 'MR-402',
      farmerName: 'Chinnasamy',
      village: 'Krishnagiri',
      motorType: '3HP Openwell Monoblock',
      faultSummary: 'Low discharge pressure and foot-valve airlock after rain silt entry',
      technicianId: 'MTR-02',
      technicianName: 'Senthil Agri Pump Works',
      slot: 'Tomorrow 9:00 AM',
      status: 'scheduled',
      createdAt: now,
    },
    {
      id: 'MR-403',
      farmerName: 'Latha',
      village: 'Denkanikottai',
      motorType: '7.5HP Solar VFD Pump',
      faultSummary: 'VFD error E-04 dry-run sensor false trigger during morning startup',
      technicianId: 'MTR-03',
      technicianName: 'Kaveri Solar & VFD Motor Care',
      slot: 'Tomorrow 11:30 AM',
      status: 'scheduled',
      createdAt: now,
    },
    {
      id: 'MR-404',
      farmerName: 'Nagaraj',
      village: 'Bagalur',
      motorType: '5HP Drip Booster Pump',
      faultSummary: 'Line pressure stuck at 0.8 bar; mechanical shaft seal leak',
      technicianId: 'MTR-05',
      technicianName: 'Vignesh Drip & Pressure Pump Tech',
      slot: 'Tomorrow 8:30 AM',
      status: 'scheduled',
      createdAt: now,
    },
  ];
}

function createSeedWeather(): WeatherReport[] {
  const now = new Date().toISOString();
  return [
    {
      location: 'Hosur',
      temperatureC: 27,
      humidityPct: 68,
      windKmh: 11,
      rainChancePct: 35,
      condition: 'Partly Cloudy, Light Evening Breeze',
      advisory:
        'Good morning window for bio-control application before 10 AM; light rain possible late evening.',
      source: 'fpo-agromet',
      updatedAt: now,
    },
    {
      location: 'Krishnagiri',
      temperatureC: 29,
      humidityPct: 74,
      windKmh: 14,
      rainChancePct: 60,
      condition: 'Scattered Showers Expected',
      advisory:
        'Clear drainage channels in chilli plots before afternoon rain; postpone foliar sprays until dry.',
      source: 'fpo-agromet',
      updatedAt: now,
    },
    {
      location: 'Denkanikottai',
      temperatureC: 24,
      humidityPct: 78,
      windKmh: 9,
      rainChancePct: 25,
      condition: 'Cool Plateau Mist & Mild Sun',
      advisory:
        'Open polyhouse side vents by 8:30 AM to prevent rose powdery mildew condensation.',
      source: 'fpo-agromet',
      updatedAt: now,
    },
    {
      location: 'Shoolagiri',
      temperatureC: 28,
      humidityPct: 64,
      windKmh: 13,
      rainChancePct: 40,
      condition: 'Warm & Partly Cloudy',
      advisory:
        'Switch onion plots to morning drip only; avoid evening overhead watering to curb purple blotch.',
      source: 'fpo-agromet',
      updatedAt: now,
    },
    {
      location: 'Bagalur',
      temperatureC: 26,
      humidityPct: 62,
      windKmh: 17,
      rainChancePct: 20,
      condition: 'Clear Morning, Gusty Afternoon Wind',
      advisory:
        'Tighten tomato bamboo staking ropes before afternoon gusts; ideal dry window for harvesting crates.',
      source: 'fpo-agromet',
      updatedAt: now,
    },
    {
      location: 'Bargur',
      temperatureC: 31,
      humidityPct: 52,
      windKmh: 12,
      rainChancePct: 15,
      condition: 'Hot & Dry Sunny Conditions',
      advisory:
        'Run evening drip irrigation for groundnut & mango orchards to reduce moisture stress and flower drop.',
      source: 'fpo-agromet',
      updatedAt: now,
    },
  ];
}

function createSeedBuyers(): MarketBuyer[] {
  return [
    {
      id: 'BUY-DOM-01',
      name: 'Safal FPO Fresh Procurement (Bengaluru)',
      marketType: 'domestic',
      location: 'Bengaluru, Karnataka',
      country: 'India',
      crops: ['Tomato', 'Chilli', 'Beans', 'Cabbage'],
      priceRange: '₹24–₹31 / kg (Grade A)',
      minOrderQty: '500 kg (FPO pooled)',
      requirements: 'Clean crate grading, no fruit borer damage, same-day dispatch',
      paymentTerms: 'NEFT within 48 hours',
      contactMasked: '+91 80*** **910',
    },
    {
      id: 'BUY-DOM-02',
      name: 'Koyambedu Agro Wholesale Hub',
      marketType: 'domestic',
      location: 'Chennai, Tamil Nadu',
      country: 'India',
      crops: ['Tomato', 'Onion', 'Groundnut', 'Paddy'],
      priceRange: '₹22–₹28 / kg (Tomato) · ₹32/kg (Onion)',
      minOrderQty: '1,000 kg',
      requirements: 'Standard 25kg crates or 50kg mesh sacks; weighbridge slip',
      paymentTerms: 'Same-day UPI / RTGS on unloading',
      contactMasked: '+91 44*** **341',
    },
    {
      id: 'BUY-DOM-03',
      name: 'Deccan Spice & Chilli Processors',
      marketType: 'domestic',
      location: 'Guntur & Hyderabad',
      country: 'India',
      crops: ['Chilli', 'Turmeric', 'Coriander'],
      priceRange: '₹165–₹195 / kg (Dry Chilli)',
      minOrderQty: '300 kg',
      requirements: 'Moisture < 11%, stemless or whole sun-dried lots',
      paymentTerms: '70% on loading, 30% on quality test',
      contactMasked: '+91 86*** **782',
    },
    {
      id: 'BUY-DOM-04',
      name: 'Reliance Fresh & JioMart FPO Collection Hub',
      marketType: 'domestic',
      location: 'Coimbatore & Salem, TN',
      country: 'India',
      crops: ['Tomato', 'French Beans', 'Okra', 'Onion'],
      priceRange: '₹26–₹36 / kg (Graded)',
      minOrderQty: '400 kg (FPO batch)',
      requirements: 'Pre-cooled plastic crates, <3% blemish tolerance, barcode lot tag',
      paymentTerms: 'Direct NEFT in 24 hours',
      contactMasked: '+91 42*** **518',
    },
    {
      id: 'BUY-DOM-05',
      name: 'BigBasket & Nilgiris Farm Direct',
      marketType: 'domestic',
      location: 'Bengaluru South, Karnataka',
      country: 'India',
      crops: ['French Beans', 'Tomato', 'Rose', 'Marigold'],
      priceRange: '₹34–₹48 / kg (Beans) · ₹90/bunch (Rose)',
      minOrderQty: '250 kg / 300 bunches',
      requirements: 'Morning harvest before 9 AM, residue-tested FPO certificate',
      paymentTerms: 'NEFT within 48 hours',
      contactMasked: '+91 80*** **274',
    },
    {
      id: 'BUY-DOM-06',
      name: 'Salem & Erode Oil Millers Co-op',
      marketType: 'domestic',
      location: 'Salem, Tamil Nadu',
      country: 'India',
      crops: ['Groundnut', 'Finger Millet', 'Paddy'],
      priceRange: '₹68–₹78 / kg (Groundnut) · ₹38/kg (Ragi)',
      minOrderQty: '500 kg',
      requirements: 'Sun-dried pods (<8% moisture), clean winnowed sacks',
      paymentTerms: 'Same-day RTGS on weighment',
      contactMasked: '+91 42*** **892',
    },
    {
      id: 'BUY-INT-01',
      name: 'Al Aweer Gulf Fresh Produce LLC',
      marketType: 'international',
      location: 'Dubai',
      country: 'UAE',
      crops: ['Tomato', 'Green Chilli', 'Onion', 'Okra'],
      priceRange: '₹58–₹74 / kg FOB (USD 700–890/MT)',
      minOrderQty: '3 MT (FPO consolidated air/reefer)',
      requirements: 'APEDA registration, Phytosanitary certificate, residue-free MRL lab report',
      paymentTerms: 'Letter of Credit / 50% advance via FPO export desk',
      contactMasked: '+971 4*** **620',
    },
    {
      id: 'BUY-INT-02',
      name: 'SingaFresh Agri Imports Pte Ltd',
      marketType: 'international',
      location: 'Singapore',
      country: 'Singapore',
      crops: ['Tomato', 'Onion', 'Curry Leaf', 'Chilli'],
      priceRange: '₹62–₹82 / kg FOB (USD 750–980/MT)',
      minOrderQty: '2 MT (Air-freight cold chain)',
      requirements: 'GlobalG.A.P. or FPO traceability QR, SFA residue compliance, 5kg ventilated cartons',
      paymentTerms: 'Wire transfer 7 days from B/L',
      contactMasked: '+65 6*** **415',
    },
    {
      id: 'BUY-INT-03',
      name: 'Rotterdam Organic Spice & Nut Trading BV',
      marketType: 'international',
      location: 'Rotterdam',
      country: 'Netherlands (EU)',
      crops: ['Dry Chilli', 'Groundnut', 'Turmeric'],
      priceRange: '₹240–₹290 / kg FOB (USD 2,900+/MT)',
      minOrderQty: '5 MT (FPO collective container)',
      requirements: 'EU Organic / NPOP certificate, aflatoxin-free lab report, APEDA IEC',
      paymentTerms: 'Irrevocable L/C at sight',
      contactMasked: '+31 10*** **889',
    },
    {
      id: 'BUY-INT-04',
      name: 'Lulu Hypermarket GCC Produce Desk',
      marketType: 'international',
      location: 'Abu Dhabi & Doha',
      country: 'UAE / Qatar',
      crops: ['Tomato', 'Okra', 'Mango', 'Green Chilli'],
      priceRange: '₹64–₹92 / kg FOB (USD 780–1,100/MT)',
      minOrderQty: '3 MT (Reefer / Kempegowda Air Cargo)',
      requirements: 'APEDA packhouse grading, 4kg corrugated export boxes, cold-chain 10°C',
      paymentTerms: 'SWIFT wire within 10 days of AWB',
      contactMasked: '+971 2*** **491',
    },
    {
      id: 'BUY-INT-05',
      name: 'KL Fresh & Spice Importers Sdn Bhd',
      marketType: 'international',
      location: 'Kuala Lumpur',
      country: 'Malaysia',
      crops: ['Onion', 'Dry Chilli', 'Groundnut', 'Curry Leaf'],
      priceRange: '₹54–₹76 / kg FOB (USD 650–920/MT)',
      minOrderQty: '4 MT (Chennai Port sea reefer)',
      requirements: 'MAQIS import permit match, Phytosanitary cert, 10kg mesh bags',
      paymentTerms: '50% advance, 50% against B/L copy',
      contactMasked: '+60 3*** **732',
    },
    {
      id: 'BUY-INT-06',
      name: 'Thames Valley Ethnic Produce Ltd',
      marketType: 'international',
      location: 'London',
      country: 'United Kingdom',
      crops: ['Okra', 'Mango', 'French Beans', 'Green Chilli'],
      priceRange: '₹95–₹135 / kg FOB (USD 1,150–1,620/MT)',
      minOrderQty: '1.5 MT (BLR–LHR Air Freight)',
      requirements: 'GlobalG.A.P., UK DEFRA Phytosanitary cert, zero fruit-fly hot-water treatment',
      paymentTerms: 'Direct TT within 7 days of Heathrow clearance',
      contactMasked: '+44 20*** **308',
    },
  ];
}

function createSeedVisionInspections(): VisionInspectionRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'VIS-IMG-A412',
      category: 'plant_disease',
      question: 'Hosur tomato young leaves curling upward with tiny white flies underneath',
      diagnosis:
        'Visual signs match Tomato Leaf Curl Virus (TLCV) transmitted by whitefly. Immediately remove heavily stunted plants to stop spread, hang Yellow Sticky Traps (TRAP-01, 44 packs in FPO stock) at canopy height, and apply the Bio-control treatment kit (BIO-01, 18 kits available). Book Hosur officer Ravi Kumar (OF-12) to inspect neighbouring rows before considering any chemical intervention.',
      matchedDbItems: [
        'Tomato: Tomato Leaf Curl Virus (Whitefly vector)',
        'FPO Stock: Bio-control treatment kit (BIO-01, 18 avail)',
        'FPO Stock: Yellow sticky trap pack (TRAP-01, 44 avail)',
      ],
      webSources: [
        {
          title: 'ICAR-IIHR Tomato Leaf Curl Virus IPM Advisory',
          uri: 'https://www.iihr.res.in/',
        },
        {
          title: 'TNAU Agritech Portal — Crop Protection (Tomato)',
          uri: 'https://agritech.tnau.ac.in/',
        },
      ],
      usedInternetSearch: true,
      latencyMs: 1420,
      createdAt: now,
    },
    {
      id: 'VIS-IMG-B209',
      category: 'motor_repair',
      question: '5HP borewell panel capacitor swollen and starter trips on startup',
      diagnosis:
        'SAFETY FIRST: Switch off the main 3-phase isolator before touching the starter box. The swollen cylindrical start capacitor indicates dielectric failure causing excessive startup current and overload relay tripping. FPO depot has 50µF Heavy-Duty Capacitors (CAP-10, 14 units avail), and Murugan Electricals & Borewell (MTR-01, Hosur) is available Today 4:30 PM for safe replacement and phase check.',
      matchedDbItems: [
        'Technician: Murugan Electricals & Borewell (MTR-01, Hosur — Today 4:30 PM)',
        'FPO Stock: 50µF Heavy-Duty Motor Start Capacitor (CAP-10, 14 avail)',
      ],
      webSources: [],
      usedInternetSearch: false,
      latencyMs: 1180,
      createdAt: now,
    },
  ];
}

function createSeedConfirmations(): ConfirmationDispatch[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'MSG-703',
      caseId: 'FS-1045',
      farmerName: 'Karthik',
      channel: 'WhatsApp',
      language: 'Tamil',
      message:
        'வணக்கம் கார்த்திக், வழக்கு FS-1045-க்கு 2× Trichoderma viride (TRIC-03) ஒதுக்கப்பட்டுள்ளது. அதிகாரி அனிதா (OF-22) இன்று மாலை 4:30 மணிக்கு சூளகிரி வயலுக்கு வருகை தருவார்.',
      sentAt: now,
    },
    {
      id: 'MSG-702',
      caseId: 'FS-1050',
      farmerName: 'Deepa',
      channel: 'WhatsApp',
      language: 'English',
      message:
        'VaaniOps Confirmed: Case FS-1050 (Krishnagiri Mango) — 3× Cold-pressed Neem Oil (NEEM-05) reserved. Field Officer Lakshmi Devi (OF-07) scheduled Today 4:00 PM.',
      sentAt: now,
    },
    {
      id: 'MSG-701',
      caseId: 'FS-1048',
      farmerName: 'Kavitha',
      channel: 'SMS',
      language: 'Hindi',
      message:
        'नमस्ते कविता, केस FS-1048 के लिए 1× Zinc-Boron पैक (MICRO-08) रिज़र्व है। अधिकारी प्रकाश (OF-25) कल सुबह 9:30 बजे बरगूर खेत का दौरा करेंगे।',
      sentAt: now,
    },
  ];
}

function createSeedActionLog(): ActionLogEntry[] {
  const base = Date.now();
  const ts = (minsAgo: number) => new Date(base - minsAgo * 60_000).toISOString();
  return [
    Object.freeze({
      id: 'ACT-9006',
      timestamp: ts(4),
      sessionId: 'SEED-FPO-01',
      toolName: 'find_buyers',
      args: { crop: 'Tomato', market_type: 'all' },
      status: 'success' as const,
      summary: 'Matched 4 domestic & 3 international buyers for Hosur Tomato (₹22–₹92/kg FOB)',
      result: { total_buyers: 7 },
      latencyMs: 340,
      mode: 'live' as const,
      isWriteAction: false,
    }),
    Object.freeze({
      id: 'ACT-9005',
      timestamp: ts(11),
      sessionId: 'SEED-FPO-01',
      toolName: 'book_motor_repair',
      args: { village: 'Hosur', motor_type: '5HP 3-Phase Submersible', technician: 'MTR-01' },
      status: 'success' as const,
      summary: 'Booked Murugan Electricals (MTR-01) for Today 4:30 PM — Ticket MR-401',
      result: { ticket_id: 'MR-401' },
      latencyMs: 485,
      mode: 'live' as const,
      isWriteAction: true,
    }),
    Object.freeze({
      id: 'ACT-9004',
      timestamp: ts(19),
      sessionId: 'SEED-FPO-01',
      toolName: 'lodge_complaint',
      args: { farmer_name: 'Muthu', village: 'Hosur', category: 'Power Supply & Voltage' },
      status: 'success' as const,
      summary: 'Logged complaint CMP-2401 (3-phase voltage drop) assigned to Ravi Kumar (OF-12)',
      result: { complaint_id: 'CMP-2401' },
      latencyMs: 410,
      mode: 'live' as const,
      isWriteAction: true,
    }),
    Object.freeze({
      id: 'ACT-9003',
      timestamp: ts(27),
      sessionId: 'SEED-FPO-01',
      toolName: 'send_confirmation',
      args: { case_id: 'FS-1045', language: 'Tamil' },
      status: 'success' as const,
      summary: 'Dispatched Tamil WhatsApp confirmation MSG-703 to Karthik (Shoolagiri)',
      result: { dispatch_id: 'MSG-703' },
      latencyMs: 295,
      mode: 'live' as const,
      isWriteAction: true,
    }),
    Object.freeze({
      id: 'ACT-9002',
      timestamp: ts(34),
      sessionId: 'SEED-FPO-01',
      toolName: 'book_visit',
      args: { case_id: 'FS-1045', officer: 'OF-22', slot: 'Today 4:30 PM' },
      status: 'success' as const,
      summary: 'Scheduled Anitha R (OF-22) for FS-1045 Onion Purple Blotch — VIS-893',
      result: { visit_id: 'VIS-893' },
      latencyMs: 440,
      mode: 'live' as const,
      isWriteAction: true,
    }),
    Object.freeze({
      id: 'ACT-9001',
      timestamp: ts(42),
      sessionId: 'SEED-FPO-01',
      toolName: 'reserve_inventory',
      args: { sku: 'TRIC-03', quantity: 2, case_id: 'FS-1045' },
      status: 'success' as const,
      summary: 'Reserved 2× Trichoderma viride (TRIC-03) for Case FS-1045 (28 avail left)',
      result: { sku: 'TRIC-03', available: 28, reserved: 6 },
      latencyMs: 380,
      mode: 'live' as const,
      isWriteAction: true,
    }),
  ];
}

export class OperationalStore {
  private cases: FarmerCase[] = createSeedCases();
  private inventory: InventoryItem[] = createSeedInventory();
  private officers: FieldOfficer[] = createSeedOfficers();
  private visits: FieldVisit[] = createSeedVisits();
  private seeds: SeedVariety[] = createSeedVarieties();
  private diseases: PlantDiseaseGuide[] = createSeedDiseases();
  private technicians: MotorTechnician[] = createSeedTechnicians();
  private motorRepairs: MotorRepairTicket[] = createSeedMotorRepairs();
  private weatherReports: WeatherReport[] = createSeedWeather();
  private complaints: OfficerComplaint[] = createSeedComplaints();
  private buyers: MarketBuyer[] = createSeedBuyers();
  private visionInspections: VisionInspectionRecord[] = createSeedVisionInspections();
  private confirmations: ConfirmationDispatch[] = createSeedConfirmations();
  private actionLog: ActionLogEntry[] = createSeedActionLog();
  private latencySamples: number[] = [380, 440, 295, 410, 485, 340];
  private listeners = new Set<SnapshotListener>();

  public subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      try {
        listener(snap);
      } catch {
        // Ignore individual listener failures
      }
    }
  }

  public recordLatency(ms: number): void {
    if (!Number.isFinite(ms) || ms < 0) return;
    const rounded = Math.round(ms);
    this.latencySamples.push(rounded);
    if (this.latencySamples.length > 50) {
      this.latencySamples.shift();
    }
    this.emit();
  }

  public reset(): OperationalSnapshot {
    this.cases = createSeedCases();
    this.inventory = createSeedInventory();
    this.officers = createSeedOfficers();
    this.visits = createSeedVisits();
    this.seeds = createSeedVarieties();
    this.diseases = createSeedDiseases();
    this.technicians = createSeedTechnicians();
    this.motorRepairs = createSeedMotorRepairs();
    this.weatherReports = createSeedWeather();
    this.complaints = createSeedComplaints();
    this.buyers = createSeedBuyers();
    this.visionInspections = createSeedVisionInspections();
    this.confirmations = createSeedConfirmations();
    this.actionLog = createSeedActionLog();
    this.latencySamples = [380, 440, 295, 410, 485, 340];
    this.emit();
    return this.getSnapshot();
  }

  public getCases(): FarmerCase[] {
    return this.cases;
  }

  public getInventory(): InventoryItem[] {
    return this.inventory;
  }

  public getOfficers(): FieldOfficer[] {
    return this.officers;
  }

  public getVisits(): FieldVisit[] {
    return this.visits;
  }

  public getSeeds(): SeedVariety[] {
    return this.seeds;
  }

  public getDiseases(): PlantDiseaseGuide[] {
    return this.diseases;
  }

  public getTechnicians(): MotorTechnician[] {
    return this.technicians;
  }

  public getMotorRepairs(): MotorRepairTicket[] {
    return this.motorRepairs;
  }

  public getWeatherReports(): WeatherReport[] {
    return this.weatherReports;
  }

  public getComplaints(): OfficerComplaint[] {
    return this.complaints;
  }

  public getBuyers(): MarketBuyer[] {
    return this.buyers;
  }

  public addVisit(visit: FieldVisit): void {
    this.visits.unshift(visit);
  }

  public addMotorRepair(ticket: MotorRepairTicket): void {
    this.motorRepairs.unshift(ticket);
  }

  public addComplaint(complaint: OfficerComplaint): void {
    this.complaints.unshift(complaint);
  }

  public addVisionInspection(record: VisionInspectionRecord): void {
    this.visionInspections.unshift(record);
    if (this.visionInspections.length > 10) {
      this.visionInspections.pop();
    }
  }

  public upsertWeatherReport(report: WeatherReport): void {
    const idx = this.weatherReports.findIndex(
      (w) => w.location.toLowerCase() === report.location.toLowerCase(),
    );
    if (idx >= 0) {
      this.weatherReports[idx] = report;
    } else {
      this.weatherReports.unshift(report);
      if (this.weatherReports.length > 8) {
        this.weatherReports.pop();
      }
    }
  }

  public addConfirmation(dispatch: ConfirmationDispatch): void {
    this.confirmations.unshift(dispatch);
  }

  public appendActionLog(entry: ActionLogEntry): void {
    // Immutable append-only audit trail (newest first for UI, original entries frozen)
    this.actionLog.unshift(Object.freeze({ ...entry }));
    if (entry.latencyMs >= 0) {
      this.latencySamples.push(Math.round(entry.latencyMs));
      if (this.latencySamples.length > 50) {
        this.latencySamples.shift();
      }
    }
    this.emit();
  }

  public notifyChanged(): void {
    this.emit();
  }

  public getSnapshot(): OperationalSnapshot {
    const openUrgentCases = this.cases.filter(
      (c) => c.priority === 'high' && c.status !== 'resolved',
    ).length;
    const bioKit = this.inventory.find((i) => i.sku === 'BIO-01');
    const lastLatencyMs =
      this.latencySamples.length > 0
        ? this.latencySamples[this.latencySamples.length - 1]
        : null;
    const avgLatencyMs =
      this.latencySamples.length > 0
        ? Math.round(
            this.latencySamples.reduce((acc, v) => acc + v, 0) /
              this.latencySamples.length,
          )
        : null;
    const completedActions = this.actionLog.filter(
      (a) => a.status === 'success',
    ).length;

    return {
      cases: this.cases.map((c) => ({
        ...c,
        reservedItems: [...c.reservedItems],
      })),
      inventory: this.inventory.map((i) => ({ ...i, aliases: [...i.aliases] })),
      officers: this.officers.map((o) => ({
        ...o,
        bookedSlots: [...o.bookedSlots],
      })),
      visits: [...this.visits],
      seeds: [...this.seeds],
      diseases: [...this.diseases],
      technicians: [...this.technicians],
      motorRepairs: [...this.motorRepairs],
      weatherReports: [...this.weatherReports],
      complaints: [...this.complaints],
      buyers: this.buyers.map((b) => ({ ...b, crops: [...b.crops] })),
      visionInspections: this.visionInspections.map((v) => ({
        ...v,
        matchedDbItems: [...v.matchedDbItems],
        webSources: [...v.webSources],
      })),
      confirmations: [...this.confirmations],
      actionLog: [...this.actionLog],
      metrics: {
        lastLatencyMs,
        avgLatencyMs,
        completedActions,
        openUrgentCases,
        availableBioControlKits: bioKit ? bioKit.available : 0,
        targetCaseToActionSeconds: 60,
        pilotTargetCostRange: '₹1–₹2 / min',
      },
      serverConfigured: Boolean(
        process.env.GEMINI_API_KEY &&
          process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY' &&
          process.env.GEMINI_API_KEY !== 'YOUR_GEMINI_API_KEY',
      ),
    };
  }
}

export const operationalStore = new OperationalStore();
