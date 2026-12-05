export type CasePriority = 'high' | 'medium' | 'low';
export type CaseStatus = 'open' | 'scheduled' | 'resolved';

export interface FarmerCase {
  id: string;
  farmerName: string;
  village: string;
  crop: string;
  issue: string;
  priority: CasePriority;
  status: CaseStatus;
  assignedOfficerId?: string;
  assignedOfficerName?: string;
  scheduledSlot?: string;
  reservedItems: Array<{ sku: string; itemName: string; quantity: number }>;
  updatedAt: string;
}

export interface InventoryItem {
  sku: string;
  name: string;
  category: string;
  unit: string;
  available: number;
  reserved: number;
  aliases: string[];
}

export interface FieldOfficer {
  id: string;
  name: string;
  area: string;
  nextSlot: string;
  bookedSlots: string[];
  phoneMasked: string;
}

export interface FieldVisit {
  id: string;
  caseId: string;
  farmerName: string;
  village: string;
  officerId: string;
  officerName: string;
  slot: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  createdAt: string;
}

export interface SeedVariety {
  id: string;
  crop: string;
  variety: string;
  season: string;
  durationDays: number;
  resistance: string;
  spacing: string;
  pricePerPack: string;
  stockPacks: number;
  bioPrimingNote: string;
}

export interface PlantDiseaseGuide {
  id: string;
  crop: string;
  diseaseName: string;
  symptoms: string;
  triggerCondition: string;
  safeFieldSteps: string;
  recommendedInputSku?: string;
  severity: 'high' | 'medium';
}

export interface MotorTechnician {
  id: string;
  name: string;
  area: string;
  specialty: string;
  nextSlot: string;
  calloutFee: string;
  phoneMasked: string;
}

export interface MotorRepairTicket {
  id: string;
  farmerName: string;
  village: string;
  motorType: string;
  faultSummary: string;
  technicianId: string;
  technicianName: string;
  slot: string;
  status: 'scheduled' | 'completed';
  createdAt: string;
}

export interface WeatherReport {
  location: string;
  temperatureC: number;
  humidityPct: number;
  windKmh: number;
  rainChancePct: number;
  condition: string;
  advisory: string;
  source: 'live-open-meteo' | 'fpo-agromet';
  updatedAt: string;
}

export interface OfficerComplaint {
  id: string;
  farmerName: string;
  village: string;
  category: string;
  description: string;
  assignedOfficerId: string;
  assignedOfficerName: string;
  priority: CasePriority;
  status: 'logged' | 'in_review' | 'resolved';
  createdAt: string;
}

export interface MarketBuyer {
  id: string;
  name: string;
  marketType: 'domestic' | 'international';
  location: string;
  country: string;
  crops: string[];
  priceRange: string;
  minOrderQty: string;
  requirements: string;
  paymentTerms: string;
  contactMasked: string;
}

export interface ConfirmationDispatch {
  id: string;
  caseId: string;
  farmerName: string;
  channel: 'WhatsApp' | 'SMS';
  language: string;
  message: string;
  sentAt: string;
}

export interface ActionLogEntry {
  id: string;
  timestamp: string;
  sessionId: string;
  toolName: string;
  args: Record<string, unknown>;
  status: 'success' | 'rejected' | 'cancelled';
  summary: string;
  result: Record<string, unknown>;
  latencyMs: number;
  mode: 'live' | 'demo';
  isWriteAction: boolean;
}

export interface OperationalMetrics {
  lastLatencyMs: number | null;
  avgLatencyMs: number | null;
  completedActions: number;
  openUrgentCases: number;
  availableBioControlKits: number;
  targetCaseToActionSeconds: number;
  pilotTargetCostRange: string;
}

export interface VisionSource {
  title: string;
  uri: string;
}

export interface VisionInspectionRecord {
  id: string;
  category: 'plant_disease' | 'motor_repair' | 'seed_check' | 'general';
  question: string;
  diagnosis: string;
  matchedDbItems: string[];
  webSources: VisionSource[];
  usedInternetSearch: boolean;
  latencyMs: number;
  createdAt: string;
}

export interface OperationalSnapshot {
  cases: FarmerCase[];
  inventory: InventoryItem[];
  officers: FieldOfficer[];
  visits: FieldVisit[];
  seeds: SeedVariety[];
  diseases: PlantDiseaseGuide[];
  technicians: MotorTechnician[];
  motorRepairs: MotorRepairTicket[];
  weatherReports: WeatherReport[];
  complaints: OfficerComplaint[];
  buyers: MarketBuyer[];
  visionInspections: VisionInspectionRecord[];
  confirmations: ConfirmationDispatch[];
  actionLog: ActionLogEntry[];
  metrics: OperationalMetrics;
  serverConfigured: boolean;
}

export type AgentState =
  | 'idle'
  | 'listening'
  | 'understanding'
  | 'checking_records'
  | 'awaiting_confirmation'
  | 'executing'
  | 'speaking'
  | 'completed'
  | 'interrupted';

export interface TranscriptEntry {
  id: string;
  speaker: 'user' | 'vaaniops' | 'system';
  text: string;
  timestamp: string;
  isFinal: boolean;
  interrupted?: boolean;
  languageHint?: string;
}

export interface PendingConfirmationSummary {
  description: string;
  caseId?: string;
  itemName?: string;
  quantity?: number;
  officerName?: string;
  slot?: string;
  createdAt: string;
}

export type SessionMode = 'live' | 'demo';
