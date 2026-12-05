import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CloudRain, Globe2, Mic, Wrench, X } from 'lucide-react';
import { getGalaxyMenuMeta, type GalaxyMenuId } from '../lib/speechMenuRouter';
import type { OperationalSnapshot, SessionMode, VisionInspectionRecord } from '../types/vaani';
import { ActionTimeline } from './ActionTimeline';
import { CameraInspectPanel } from './CameraInspectPanel';
import { DemoScenarioDeck } from './DemoScenarioDeck';

interface GalaxyMenuDrawerProps {
  activeMenu: GalaxyMenuId;
  triggerSource: 'voice' | 'manual';
  latestSpeechHint?: string;
  snapshot: OperationalSnapshot;
  mode: SessionMode;
  isLiveConnected: boolean;
  onClose: () => void;
  onRunCommand: (command: string) => void;
  onSwitchToDemoAndRun: (command: string) => void;
  onResetData: () => void;
  onSendVideoFrame: (base64Jpeg: string) => void;
  onAnalyzeImage: (params: {
    imageBase64: string;
    mimeType: string;
    question?: string;
  }) => Promise<VisionInspectionRecord | null>;
}

export function GalaxyMenuDrawer({
  activeMenu,
  triggerSource,
  latestSpeechHint = '',
  snapshot,
  mode,
  isLiveConnected,
  onClose,
  onRunCommand,
  onSwitchToDemoAndRun,
  onResetData,
  onSendVideoFrame,
  onAnalyzeImage,
}: GalaxyMenuDrawerProps) {
  const [caseTab, setCaseTab] = useState<'all' | 'urgent' | 'complaints'>('all');
  const [advisoryTab, setAdvisoryTab] = useState<'seeds' | 'diseases'>('seeds');
  const [weatherMotorTab, setWeatherMotorTab] = useState<'weather' | 'motor'>('weather');
  const [buyerFilter, setBuyerFilter] = useState<'all' | 'domestic' | 'international'>('all');
  const [timelineTab, setTimelineTab] = useState<'log' | 'metrics'>('log');

  // Auto-select the exact sub-tab matching the farmer's spoken query or executed tool
  useEffect(() => {
    const hint = latestSpeechHint.toLowerCase();
    const lastTool = snapshot.actionLog[0]?.toolName;

    if (activeMenu === 'cases') {
      if (
        lastTool === 'lodge_complaint' ||
        /\b(complaint|complain|lodge|grievance|power|electric)\b/.test(hint) ||
        latestSpeechHint.includes('புகார்') ||
        latestSpeechHint.includes('शिकायत')
      ) {
        setCaseTab('complaints');
      }
    } else if (activeMenu === 'advisory') {
      if (
        lastTool === 'diagnose_plant_disease' ||
        /\b(disease|blight|mildew|rot|curl|wilt|borer|whitefly|pest|fungus|noi|rog|bimari)\b/.test(
          hint,
        )
      ) {
        setAdvisoryTab('diseases');
      } else if (
        lastTool === 'get_seed_advisory' ||
        /\b(seed|variety|sowing|nursery|arka|vithai|beej)\b/.test(hint)
      ) {
        setAdvisoryTab('seeds');
      }
    } else if (activeMenu === 'weather_motor') {
      if (
        lastTool === 'find_motor_repair' ||
        lastTool === 'book_motor_repair' ||
        /\b(motor|pump|borewell|starter|capacitor|mechanic|technician|repair|submersible)\b/.test(
          hint,
        ) ||
        latestSpeechHint.includes('மோட்டார்') ||
        latestSpeechHint.includes('मोटर')
      ) {
        setWeatherMotorTab('motor');
      } else if (
        lastTool === 'get_weather_status' ||
        /\b(weather|rain|forecast|temp|humidity|wind|mazhai|mausam|baarish)\b/.test(hint)
      ) {
        setWeatherMotorTab('weather');
      }
    } else if (activeMenu === 'buyers') {
      if (
        /\b(export|international|dubai|singapore|europe|abroad)\b/.test(hint) ||
        latestSpeechHint.includes('ஏற்றுமதி') ||
        latestSpeechHint.includes('निर्यात')
      ) {
        setBuyerFilter('international');
      } else if (/\b(domestic|local|mandi|india)\b/.test(hint)) {
        setBuyerFilter('domestic');
      } else {
        setBuyerFilter('all');
      }
    } else if (activeMenu === 'timeline') {
      if (/\b(metric|metrics|latency|cost|kpi|sla)\b/.test(hint)) {
        setTimelineTab('metrics');
      }
    }
  }, [activeMenu, latestSpeechHint, snapshot.actionLog]);

  const meta = getGalaxyMenuMeta(activeMenu);

  const filteredCases = snapshot.cases.filter((c) => {
    if (caseTab === 'urgent') return c.priority === 'high';
    return true;
  });

  const filteredBuyers = snapshot.buyers.filter((b) => {
    if (buyerFilter === 'all') return true;
    return b.marketType === buyerFilter;
  });

  return (
    <AnimatePresence mode="wait">
      {activeMenu !== 'none' && meta && (
        <motion.section
          key={activeMenu}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          aria-label={meta.label}
          className={`pointer-events-auto w-full ${
            activeMenu === 'camera'
              ? 'max-h-[304px] sm:max-h-[320px]'
              : 'max-h-[250px] sm:max-h-[268px]'
          } flex flex-col bg-[#040E09]/76 border border-emerald-300/22 rounded-xl overflow-hidden shadow-xl`}
        >
          {/* Compact Single-Row Contextual Header */}
          <div className="px-4 py-2 border-b border-emerald-200/12 bg-[#06140D]/82 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <h2 className="font-display text-sm font-semibold text-[#E9F3EC] tracking-tight truncate">
                {meta.label}
              </h2>
              <span aria-hidden="true" className="hidden sm:inline text-emerald-200/25">
                ·
              </span>
              <span className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono text-emerald-300/80 whitespace-nowrap">
                {triggerSource === 'voice' && (
                  <Mic className="w-3 h-3 shrink-0" aria-hidden="true" />
                )}
                {triggerSource === 'voice' ? 'Auto-displayed by speech' : 'Galaxy sector'}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeMenu === 'cases' && (
                <div
                  role="group"
                  aria-label="Filter cases or complaints"
                  className="flex items-center gap-0.5 p-0.5 bg-[#040B08]/80 border border-emerald-200/12 rounded-md"
                >
                  {(
                    [
                      { id: 'all', label: 'Cases' },
                      { id: 'urgent', label: 'Urgent' },
                      {
                        id: 'complaints',
                        label: `Complaints (${snapshot.complaints.length})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCaseTab(tab.id)}
                      className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        caseTab === tab.id
                          ? 'bg-emerald-600 text-white'
                          : 'text-emerald-100/60 hover:text-emerald-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}

              {activeMenu === 'advisory' && (
                <div
                  role="group"
                  aria-label="Seeds or plant diseases"
                  className="flex items-center gap-0.5 p-0.5 bg-[#040B08]/80 border border-emerald-200/12 rounded-md"
                >
                  {(
                    [
                      { id: 'seeds', label: 'Certified Seeds' },
                      { id: 'diseases', label: 'Plant Diseases' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setAdvisoryTab(tab.id)}
                      className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        advisoryTab === tab.id
                          ? 'bg-emerald-600 text-white'
                          : 'text-emerald-100/60 hover:text-emerald-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}

              {activeMenu === 'weather_motor' && (
                <div
                  role="group"
                  aria-label="Weather or motor repair"
                  className="flex items-center gap-0.5 p-0.5 bg-[#040B08]/80 border border-emerald-200/12 rounded-md"
                >
                  {(
                    [
                      { id: 'weather', label: 'Weather Status' },
                      {
                        id: 'motor',
                        label: `Motor Repair (${snapshot.technicians.length})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setWeatherMotorTab(tab.id)}
                      className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        weatherMotorTab === tab.id
                          ? 'bg-emerald-600 text-white'
                          : 'text-emerald-100/60 hover:text-emerald-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}

              {activeMenu === 'buyers' && (
                <div
                  role="group"
                  aria-label="Filter buyer markets"
                  className="flex items-center gap-0.5 p-0.5 bg-[#040B08]/80 border border-emerald-200/12 rounded-md"
                >
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'domestic', label: 'Domestic' },
                      { id: 'international', label: 'International' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setBuyerFilter(tab.id)}
                      className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        buyerFilter === tab.id
                          ? 'bg-emerald-600 text-white'
                          : 'text-emerald-100/60 hover:text-emerald-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}

              {activeMenu === 'timeline' && (
                <div
                  role="group"
                  aria-label="Action log or metrics"
                  className="flex items-center gap-0.5 p-0.5 bg-[#040B08]/80 border border-emerald-200/12 rounded-md"
                >
                  {(
                    [
                      { id: 'log', label: `Log (${snapshot.actionLog.length})` },
                      { id: 'metrics', label: 'Metrics' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTimelineTab(tab.id)}
                      className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        timelineTab === tab.id
                          ? 'bg-emerald-600 text-white'
                          : 'text-emerald-100/60 hover:text-emerald-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close operational menu tray"
                className="min-h-[28px] min-w-[28px] rounded-md bg-[#040B08]/70 hover:bg-[#11261B] border border-emerald-200/15 text-emerald-100/75 hover:text-emerald-100 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Compact Scrollable Horizontal Body (Leaves Center 3D Galaxy Unobstructed) */}
          <div className="flex-1 overflow-y-auto">
            {/* 1. CASES & OFFICER COMPLAINTS */}
            {activeMenu === 'cases' && caseTab !== 'complaints' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-emerald-200/10">
                {filteredCases.length === 0 ? (
                  <div className="col-span-full px-4 py-6 text-center text-xs text-emerald-100/55">
                    No cases match the selected filter.
                  </div>
                ) : (
                  filteredCases.map((c) => (
                    <div
                      key={c.id}
                      className="px-4 py-3 flex flex-col gap-1 border-b border-emerald-200/10"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs min-w-0">
                          <span className="font-mono font-semibold text-emerald-300 shrink-0">
                            {c.id}
                          </span>
                          <span aria-hidden="true" className="text-emerald-200/25">
                            ·
                          </span>
                          <span className="font-medium text-[#E9F3EC] truncate">
                            {c.farmerName}
                          </span>
                        </div>
                        <span
                          className={`text-[11px] font-medium shrink-0 ${
                            c.priority === 'high'
                              ? 'text-red-300'
                              : c.priority === 'medium'
                                ? 'text-amber-300'
                                : 'text-emerald-200/70'
                          }`}
                        >
                          {c.priority === 'high'
                            ? 'High'
                            : c.priority === 'medium'
                              ? 'Medium'
                              : 'Low'}
                        </span>
                      </div>
                      <div className="text-xs text-emerald-100/80 leading-snug">
                        {c.village} · {c.crop} — {c.issue}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-emerald-100/55 pt-0.5">
                        <span
                          className={
                            c.status === 'scheduled'
                              ? 'text-emerald-300 font-medium'
                              : 'text-emerald-100/65'
                          }
                        >
                          {c.status === 'scheduled' ? 'Visit Scheduled' : 'Open'}
                        </span>
                        {c.assignedOfficerName && c.scheduledSlot && (
                          <span className="font-mono text-emerald-200/85 truncate">
                            {c.assignedOfficerName} · {c.scheduledSlot}
                          </span>
                        )}
                      </div>
                      {c.reservedItems.length > 0 && (
                        <div className="text-[11px] font-mono text-emerald-300 truncate">
                          Reserved:{' '}
                          {c.reservedItems.map((r) => `${r.quantity}× ${r.sku}`).join(', ')}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {activeMenu === 'cases' && caseTab === 'complaints' && (
              <div className="divide-y divide-emerald-200/10">
                {snapshot.complaints.length === 0 ? (
                  <div className="px-4 py-6 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="text-xs text-emerald-100/65">
                      No officer complaints lodged yet. Speak in any language to lodge a complaint (e.g. farm power cut, defective input, crop damage).
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onRunCommand(
                          'Hosur-la 3-phase farm power cut daily aaguthu, officer Ravi-kitta complaint lodge pannunga.',
                        )
                      }
                      className="px-3 py-1.5 rounded-md bg-emerald-600/90 hover:bg-emerald-500 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Try Sample Complaint
                    </button>
                  </div>
                ) : (
                  snapshot.complaints.map((cmp) => (
                    <div
                      key={cmp.id}
                      className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-mono font-semibold text-amber-300">{cmp.id}</span>
                          <span aria-hidden="true" className="text-emerald-200/25">
                            ·
                          </span>
                          <span className="font-medium text-[#E9F3EC]">{cmp.category}</span>
                          <span aria-hidden="true" className="text-emerald-200/25">
                            ·
                          </span>
                          <span className="text-emerald-100/65">
                            {cmp.farmerName} ({cmp.village})
                          </span>
                        </div>
                        <p className="text-xs text-emerald-100/80 leading-snug mt-0.5">
                          {cmp.description}
                        </p>
                      </div>
                      <div className="text-[11px] font-mono text-emerald-200/80 whitespace-nowrap shrink-0">
                        Assigned: {cmp.assignedOfficerName} ({cmp.assignedOfficerId})
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* 2. SEEDS & PLANT DISEASE ADVISORY */}
            {activeMenu === 'advisory' && advisoryTab === 'seeds' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-emerald-200/10">
                {snapshot.seeds.map((s) => (
                  <div
                    key={s.id}
                    className="px-4 py-3 flex flex-col gap-1 border-b border-emerald-200/10"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#E9F3EC] truncate">
                        {s.crop} · {s.variety}
                      </span>
                      <span className="font-mono text-[11px] text-emerald-300 shrink-0 tabular-nums">
                        {s.stockPacks} packs
                      </span>
                    </div>
                    <div className="text-[11px] text-emerald-100/65 font-mono">
                      {s.pricePerPack} · {s.durationDays} days · {s.season}
                    </div>
                    <p className="text-[11px] text-emerald-100/80 leading-snug">{s.resistance}</p>
                    <p className="text-[11px] text-emerald-200/60 leading-snug">
                      Spacing: {s.spacing} · {s.bioPrimingNote}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {activeMenu === 'advisory' && advisoryTab === 'diseases' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-emerald-200/10">
                {snapshot.diseases.map((d) => (
                  <div
                    key={d.id}
                    className="px-4 py-3 flex flex-col gap-1 border-b border-emerald-200/10"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#E9F3EC]">
                        {d.crop} — {d.diseaseName}
                      </span>
                      <span
                        className={`text-[11px] font-medium shrink-0 ${
                          d.severity === 'high' ? 'text-red-300' : 'text-amber-300'
                        }`}
                      >
                        {d.severity === 'high' ? 'High Risk' : 'Moderate'}
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-100/75 leading-snug">
                      Symptoms: {d.symptoms}
                    </p>
                    <p className="text-[11px] text-emerald-200/85 leading-snug">
                      Safe steps: {d.safeFieldSteps}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* 3. WEATHER STATUS & MOTOR REPAIR */}
            {activeMenu === 'weather_motor' && weatherMotorTab === 'weather' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-emerald-200/10">
                {snapshot.weatherReports.map((w) => (
                  <div
                    key={w.location}
                    className="px-4 py-3 flex flex-col gap-1.5 border-b border-emerald-200/10"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E9F3EC]">
                        <CloudRain className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
                        <span>{w.location}</span>
                        <span aria-hidden="true" className="text-emerald-200/25">
                          ·
                        </span>
                        <span className="font-normal text-emerald-100/75">{w.condition}</span>
                      </div>
                      <span className="font-mono tabular-nums text-base font-semibold text-sky-300 shrink-0">
                        {w.temperatureC}°C
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono tabular-nums text-emerald-100/65">
                      <span>Rain: {w.rainChancePct}%</span>
                      <span>Humidity: {w.humidityPct}%</span>
                      <span>Wind: {w.windKmh} km/h</span>
                      <span className="text-emerald-300/75">
                        {w.source === 'live-open-meteo' ? 'Live Feed' : 'FPO Agromet'}
                      </span>
                    </div>
                    <p className="text-xs text-emerald-50/90 leading-snug">{w.advisory}</p>
                  </div>
                ))}
              </div>
            )}

            {activeMenu === 'weather_motor' && weatherMotorTab === 'motor' && (
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-emerald-200/10">
                <div className="divide-y divide-emerald-200/10">
                  {snapshot.technicians.map((t) => (
                    <div key={t.id} className="px-4 py-2.5 flex flex-col gap-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-[#E9F3EC] min-w-0">
                          <Wrench className="w-3 h-3 text-emerald-300 shrink-0" aria-hidden="true" />
                          <span className="truncate">{t.name}</span>
                          <span className="font-mono text-[11px] text-emerald-300 shrink-0">
                            {t.id}
                          </span>
                        </div>
                        <span className="text-[11px] text-emerald-100/70 shrink-0">{t.area}</span>
                      </div>
                      <p className="text-[11px] text-emerald-100/75 leading-snug">{t.specialty}</p>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-emerald-200/70">
                        <span>Next: {t.nextSlot} · {t.calloutFee}</span>
                        <span>{t.phoneMasked}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="px-4 py-2.5 flex flex-col gap-1.5">
                  <h3 className="text-[11px] font-semibold text-emerald-200/80">
                    Booked Motor Repair Dispatches ({snapshot.motorRepairs.length})
                  </h3>
                  {snapshot.motorRepairs.length === 0 ? (
                    <p className="text-xs text-emerald-100/55 leading-snug">
                      No motor repair visits booked yet. Describe a borewell pump or starter fault aloud to troubleshoot and book a local mechanic.
                    </p>
                  ) : (
                    <div className="divide-y divide-emerald-200/10">
                      {snapshot.motorRepairs.map((rep) => (
                        <div key={rep.id} className="py-1.5 first:pt-0 last:pb-0 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-emerald-300 font-medium">
                              {rep.id} · {rep.motorType}
                            </span>
                            <span className="text-[11px] text-emerald-100/60">{rep.slot}</span>
                          </div>
                          <div className="text-[11px] text-emerald-100/80">
                            {rep.technicianName} · {rep.village} — {rep.faultSummary}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 4. DOMESTIC & INTERNATIONAL BUYERS */}
            {activeMenu === 'buyers' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-emerald-200/10">
                {filteredBuyers.map((b) => (
                  <div
                    key={b.id}
                    className="px-4 py-3 flex flex-col gap-1 border-b border-emerald-200/10"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#E9F3EC] truncate">
                        {b.name}
                      </span>
                      <span
                        className={`text-[11px] font-mono shrink-0 flex items-center gap-1 ${
                          b.marketType === 'international' ? 'text-amber-300' : 'text-emerald-300'
                        }`}
                      >
                        {b.marketType === 'international' && (
                          <Globe2 className="w-3 h-3" aria-hidden="true" />
                        )}
                        {b.marketType === 'international' ? 'Export' : 'Domestic'}
                      </span>
                    </div>
                    <div className="text-[11px] text-emerald-100/65">
                      {b.location}, {b.country} · Crops: {b.crops.join(', ')}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-emerald-300 font-medium">
                      {b.priceRange} · MOQ {b.minOrderQty}
                    </div>
                    <p className="text-[11px] text-emerald-100/70 leading-snug">
                      {b.requirements} · Pay: {b.paymentTerms}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* 5. INVENTORY */}
            {activeMenu === 'inventory' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-emerald-200/10">
                {snapshot.inventory.map((item) => {
                  const total = item.available + item.reserved;
                  const availPct = total > 0 ? Math.round((item.available / total) * 100) : 0;
                  return (
                    <div
                      key={item.sku}
                      className="px-4 py-3 flex flex-col gap-2 border-b border-emerald-200/10"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#E9F3EC] truncate">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-emerald-100/55 font-mono truncate">
                            {item.sku} · {item.category}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div className="text-base font-semibold text-emerald-300 leading-tight">
                            {item.available}
                            <span className="text-[10px] font-normal text-emerald-100/55 ml-1">
                              avail
                            </span>
                          </div>
                          <div className="text-[11px] text-amber-200/85">
                            {item.reserved} reserved
                          </div>
                        </div>
                      </div>
                      <div
                        aria-label={`${item.name} availability ${availPct}%`}
                        className="h-1.5 w-full rounded-full bg-[#040B08]/90 overflow-hidden"
                      >
                        <div
                          className="h-full bg-emerald-400 transition-all duration-300"
                          style={{ width: `${availPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 6. FIELD OFFICERS & VISITS */}
            {activeMenu === 'officers' && (
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-emerald-200/10">
                <div className="divide-y divide-emerald-200/10">
                  {snapshot.officers.map((officer) => (
                    <div key={officer.id} className="px-4 py-2.5 flex flex-col gap-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-medium text-[#E9F3EC]">
                          {officer.name}
                          <span className="font-mono text-[11px] text-emerald-300 ml-2">
                            {officer.id}
                          </span>
                        </div>
                        <span className="text-[11px] text-emerald-100/70">{officer.area}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-100/55">
                        <span>Next slot: {officer.nextSlot}</span>
                        <span className="font-mono">{officer.phoneMasked}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="px-4 py-2.5 flex flex-col gap-1.5">
                  <h3 className="text-[11px] font-semibold text-emerald-200/80">
                    Confirmed Field Visits ({snapshot.visits.length})
                  </h3>
                  {snapshot.visits.length === 0 ? (
                    <p className="text-xs text-emerald-100/50 leading-snug">
                      No visits booked yet. Confirm a voice booking to assign a field officer slot.
                    </p>
                  ) : (
                    <div className="divide-y divide-emerald-200/10">
                      {snapshot.visits.map((visit) => (
                        <div
                          key={visit.id}
                          className="py-1.5 first:pt-0 last:pb-0 flex flex-col gap-0.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-emerald-300 font-medium">
                              {visit.caseId} · {visit.farmerName}
                            </span>
                            <span className="font-mono text-[11px] text-emerald-100/55">
                              {visit.id}
                            </span>
                          </div>
                          <div className="text-[11px] text-emerald-100/80">
                            {visit.officerName} · {visit.slot} · {visit.village}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 7. ACTION TIMELINE & METRICS */}
            {activeMenu === 'timeline' && timelineTab === 'log' && (
              <ActionTimeline
                actionLog={snapshot.actionLog}
                confirmations={snapshot.confirmations}
              />
            )}

            {activeMenu === 'timeline' && timelineTab === 'metrics' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 divide-x divide-emerald-200/10">
                {[
                  {
                    label: 'Voice Latency',
                    value:
                      snapshot.metrics.lastLatencyMs !== null
                        ? `${snapshot.metrics.lastLatencyMs} ms`
                        : '—',
                    sub:
                      snapshot.metrics.avgLatencyMs !== null
                        ? `Avg ${snapshot.metrics.avgLatencyMs} ms`
                        : 'Awaiting turn',
                    tone: 'text-emerald-300',
                  },
                  {
                    label: 'Actions',
                    value: String(snapshot.metrics.completedActions),
                    sub: 'Verified tools',
                    tone: 'text-[#E9F3EC]',
                  },
                  {
                    label: 'Urgent Cases',
                    value: String(snapshot.metrics.openUrgentCases),
                    sub: 'High-priority',
                    tone:
                      snapshot.metrics.openUrgentCases > 0
                        ? 'text-amber-300'
                        : 'text-emerald-300',
                  },
                  {
                    label: 'BIO-01 Kits',
                    value: String(snapshot.metrics.availableBioControlKits),
                    sub: 'Available stock',
                    tone: 'text-emerald-300',
                  },
                  {
                    label: 'Case-to-Action',
                    value: `< ${snapshot.metrics.targetCaseToActionSeconds}s`,
                    sub: 'Target SLA',
                    tone: 'text-[#E9F3EC]',
                  },
                  {
                    label: 'Pilot Cost',
                    value: snapshot.metrics.pilotTargetCostRange,
                    sub: 'Per minute',
                    tone: 'text-[#E9F3EC]',
                  },
                ].map((m) => (
                  <div key={m.label} className="px-3.5 py-3 flex flex-col gap-0.5">
                    <span className="text-[11px] text-emerald-100/60 truncate">{m.label}</span>
                    <span className={`font-mono tabular-nums text-base font-semibold ${m.tone}`}>
                      {m.value}
                    </span>
                    <span className="text-[10px] text-emerald-100/45 truncate">{m.sub}</span>
                  </div>
                ))}
              </div>
            )}

            {/* 8. DEMO SCENARIO DECK */}
            {activeMenu === 'demo' && (
              <DemoScenarioDeck
                mode={mode}
                isLiveConnected={isLiveConnected}
                onRunCommand={onRunCommand}
                onSwitchToDemoAndRun={onSwitchToDemoAndRun}
                onResetData={onResetData}
              />
            )}

            {/* 9. CAMERA FIELD INSPECTOR */}
            {activeMenu === 'camera' && (
              <CameraInspectPanel
                isLiveConnected={isLiveConnected}
                latestInspection={snapshot.visionInspections[0] ?? null}
                onSendVideoFrame={onSendVideoFrame}
                onAnalyzeImage={onAnalyzeImage}
                onQuickFollowUp={onRunCommand}
              />
            )}
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
