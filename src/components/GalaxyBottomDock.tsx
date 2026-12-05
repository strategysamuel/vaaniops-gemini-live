import { useState, type FormEvent, type ReactNode } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Mic,
  MicOff,
  OctagonX,
  PhoneOff,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { GALAXY_MENUS, type GalaxyMenuId } from '../lib/speechMenuRouter';
import type {
  AgentState,
  PendingConfirmationSummary,
  SessionMode,
  TranscriptEntry,
} from '../types/vaani';

interface GalaxyBottomDockProps {
  mode: SessionMode;
  connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
  agentState: AgentState;
  transcripts: TranscriptEntry[];
  pendingConfirmation: PendingConfirmationSummary | null;
  errorMessage: string | null;
  isMuted: boolean;
  demoListening: boolean;
  activeMenu: GalaxyMenuId;
  dockCollapsed: boolean;
  menuPanel?: ReactNode;
  onToggleDock: () => void;
  onSelectMenu: (menu: GalaxyMenuId) => void;
  onStartLive: () => void;
  onStopLive: () => void;
  onToggleMute: () => void;
  onInterrupt: () => void;
  onSendCommand: (text: string) => void;
  onStartDemoMic: () => void;
  onSwitchMode: (mode: SessionMode) => void;
}

const STATE_LABELS: Record<AgentState, string> = {
  idle: 'Standby',
  listening: 'Listening',
  understanding: 'Understanding',
  checking_records: 'Checking records',
  awaiting_confirmation: 'Awaiting confirmation',
  executing: 'Executing',
  speaking: 'Speaking',
  completed: 'Completed',
  interrupted: 'Interrupted',
};

export function GalaxyBottomDock({
  mode,
  connectionStatus,
  agentState,
  transcripts,
  pendingConfirmation,
  errorMessage,
  isMuted,
  demoListening,
  activeMenu,
  dockCollapsed,
  menuPanel,
  onToggleDock,
  onSelectMenu,
  onStartLive,
  onStopLive,
  onToggleMute,
  onInterrupt,
  onSendCommand,
  onStartDemoMic,
  onSwitchMode,
}: GalaxyBottomDockProps) {
  const [inputText, setInputText] = useState('');
  const [showFullTranscript, setShowFullTranscript] = useState(false);

  const isLiveConnected = mode === 'live' && connectionStatus === 'connected';
  const isConnecting = mode === 'live' && connectionStatus === 'connecting';
  const isSpeaking = agentState === 'speaking';
  const speechActive = agentState !== 'idle' || transcripts.length > 0;

  const latestUser = [...transcripts].reverse().find((t) => t.speaker === 'user');
  const latestVaani = [...transcripts].reverse().find((t) => t.speaker === 'vaaniops');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    onSendCommand(inputText);
    setInputText('');
  };

  const handleVoiceAction = () => {
    if (mode === 'demo') {
      onStartDemoMic();
      return;
    }
    if (isLiveConnected || isConnecting) {
      onStopLive();
    } else {
      onStartLive();
    }
  };

  return (
    <div className="fixed z-30 bottom-4 left-1/2 -translate-x-1/2 w-[calc(100vw-24px)] max-w-[960px] flex flex-col items-center gap-2 pointer-events-none">
      {/* Error Alert above dock */}
      {errorMessage && (
        <div
          role="alert"
          className="pointer-events-auto w-full px-4 py-2.5 rounded-xl bg-[#2A0B0E]/92 border border-red-400/35 flex flex-wrap items-center justify-between gap-2 text-xs text-red-100"
        >
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-300 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          {mode === 'live' && (
            <button
              type="button"
              onClick={() => onSwitchMode('demo')}
              className="px-2.5 py-1 rounded-md bg-red-900/80 hover:bg-red-800 text-white font-medium whitespace-nowrap cursor-pointer"
            >
              Switch to Demo Mode
            </button>
          )}
        </div>
      )}

      {/* Transaction Confirmation Guardrail Overlay (auto-surfaces on write proposals) */}
      {pendingConfirmation && (
        <div
          role="region"
          aria-label="Transaction confirmation required"
          className="pointer-events-auto w-full px-4 py-3 rounded-xl bg-[#1F1505]/92 border border-amber-400/45 flex flex-col gap-1.5 shadow-xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
              <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              <span>Confirmation Required Before Data Mutation</span>
            </div>
            <span className="font-mono text-[11px] text-amber-200/75">
              Say &ldquo;Yes&rdquo;, &ldquo;Confirm&rdquo;, &ldquo;Haan&rdquo;, or &ldquo;ஆம்&rdquo;
            </span>
          </div>
          <p className="text-sm text-amber-50 leading-snug">{pendingConfirmation.description}</p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-amber-200/80">
              {pendingConfirmation.caseId && <span>Case: {pendingConfirmation.caseId}</span>}
              {pendingConfirmation.itemName && (
                <span>
                  Item: {pendingConfirmation.quantity ?? 1} × {pendingConfirmation.itemName}
                </span>
              )}
              {pendingConfirmation.officerName && (
                <span>Officer: {pendingConfirmation.officerName}</span>
              )}
              {pendingConfirmation.slot && <span>Slot: {pendingConfirmation.slot}</span>}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSendCommand('Yes, confirm.')}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Confirm
              </button>
              <button
                type="button"
                onClick={onInterrupt}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0B1710] hover:bg-[#14291E] border border-amber-300/30 text-amber-100 text-xs font-medium whitespace-nowrap cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compact Speech-Triggered Operational Menu Tray (sits cleanly inside bottom dock footprint) */}
      {!dockCollapsed && menuPanel}

      {/* Live Speech Transcript Ribbon (appears cleanly when speaking or listening) */}
      {speechActive && !dockCollapsed && (
        <div className="pointer-events-auto w-full px-4 py-2 rounded-xl bg-[#040E09]/82 border border-emerald-300/18 flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 font-mono">
              <span
                className={`font-semibold ${
                  agentState === 'interrupted'
                    ? 'text-red-300'
                    : agentState === 'awaiting_confirmation'
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                }`}
              >
                {STATE_LABELS[agentState]}
              </span>
              <span aria-hidden="true" className="text-emerald-200/25">
                ·
              </span>
              <span className="text-emerald-100/55">
                {mode === 'live' ? 'Gemini Live Audio' : 'Demo Mode'}
              </span>
            </div>

            {transcripts.length > 0 && (
              <button
                type="button"
                onClick={() => setShowFullTranscript((prev) => !prev)}
                className="text-[11px] text-emerald-200/70 hover:text-emerald-200 flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <MessageSquare className="w-3 h-3" aria-hidden="true" />
                {showFullTranscript
                  ? 'Hide transcript'
                  : `Transcript (${transcripts.length})`}
              </button>
            )}
          </div>

          {showFullTranscript ? (
            <div className="max-h-40 overflow-y-auto divide-y divide-emerald-200/10 pt-1">
              {transcripts.map((t) => (
                <div key={t.id} className="py-1.5 text-xs flex gap-2">
                  <span
                    className={`font-semibold shrink-0 ${
                      t.speaker === 'user'
                        ? 'text-emerald-300'
                        : t.speaker === 'vaaniops'
                          ? 'text-[#E9F3EC]'
                          : 'text-amber-300'
                    }`}
                  >
                    {t.speaker === 'user'
                      ? 'You:'
                      : t.speaker === 'vaaniops'
                        ? 'VaaniOps:'
                        : 'System:'}
                  </span>
                  <span
                    className={
                      t.interrupted
                        ? 'text-emerald-100/45 line-through'
                        : 'text-emerald-50/90'
                    }
                  >
                    {t.text}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-0.5 text-xs">
              {latestUser && (
                <p className="text-emerald-200/85 truncate">
                  <span className="text-emerald-400/80 font-medium mr-1.5">You:</span>
                  {latestUser.text}
                </p>
              )}
              {latestVaani && (
                <p
                  className={`truncate ${
                    latestVaani.interrupted
                      ? 'text-emerald-100/45 line-through'
                      : 'text-[#E9F3EC]'
                  }`}
                >
                  <span className="text-emerald-100/60 font-medium mr-1.5">VaaniOps:</span>
                  {latestVaani.text}
                </p>
              )}
              {!latestUser && !latestVaani && (
                <p className="text-emerald-100/55">
                  Speak in Tanglish, Tamil, Hindi, Hinglish, or English — the matching operational menu will surface automatically.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Collapse / Expand Cinema Toggle Tab */}
      <button
        type="button"
        onClick={onToggleDock}
        aria-label={dockCollapsed ? 'Show command dock' : 'Hide command dock for full galaxy view'}
        className="pointer-events-auto px-3 py-1 rounded-t-lg bg-[#040E09]/84 border border-b-0 border-emerald-300/20 text-[11px] font-medium text-emerald-100/75 hover:text-emerald-100 flex items-center gap-1.5 transition-colors cursor-pointer -mb-2"
      >
        {dockCollapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            Show Controls
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            Hide Controls
          </>
        )}
      </button>

      {/* Main Unified Bottom Control Dock */}
      {!dockCollapsed && (
        <div className="pointer-events-auto w-full rounded-2xl bg-[#040E09]/84 border border-emerald-300/20 p-3 flex flex-col gap-2.5 shadow-2xl">
          {/* Row 1: Voice Actions + Contextual Menu Tabs + Mode Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Voice Action Cluster */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleVoiceAction}
                disabled={isConnecting}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isLiveConnected || demoListening
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-emerald-700/90 hover:bg-emerald-600 text-white'
                }`}
              >
                {isLiveConnected ? (
                  <>
                    <PhoneOff className="w-3.5 h-3.5" aria-hidden="true" />
                    End Live
                  </>
                ) : mode === 'demo' ? (
                  <>
                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                    {demoListening ? 'Listening...' : 'Speak'}
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                    {isConnecting ? 'Connecting...' : 'Start Voice'}
                  </>
                )}
              </button>

              {isLiveConnected && (
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#0D2117] hover:bg-[#143022] border border-emerald-200/15 text-emerald-100 text-xs flex items-center gap-1 transition-colors cursor-pointer"
                >
                  {isMuted ? (
                    <MicOff className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  ) : (
                    <Mic className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={onInterrupt}
                disabled={!isSpeaking && !pendingConfirmation && agentState === 'idle'}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-red-950/75 hover:bg-red-900/80 disabled:opacity-35 disabled:cursor-not-allowed border border-red-400/30 text-red-100 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <OctagonX className="w-3.5 h-3.5" aria-hidden="true" />
                Stop
              </button>

              <button
                type="button"
                onClick={() => onSelectMenu(activeMenu === 'camera' ? 'none' : 'camera')}
                aria-pressed={activeMenu === 'camera'}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  activeMenu === 'camera'
                    ? 'bg-emerald-600 border-emerald-400/50 text-white'
                    : 'bg-[#0D2117] hover:bg-[#143022] border-emerald-200/20 text-emerald-100'
                }`}
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                Camera
              </button>
            </div>

            {/* Orbital Menu Selectors */}
            <nav
              aria-label="Galaxy operational menus"
              className="flex items-center gap-1 overflow-x-auto max-w-full"
            >
              <button
                type="button"
                onClick={() => onSelectMenu('none')}
                className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer ${
                  activeMenu === 'none'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-300/35'
                    : 'text-emerald-100/60 hover:text-emerald-100'
                }`}
              >
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                Galaxy
              </button>
              {GALAXY_MENUS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMenu(activeMenu === m.id ? 'none' : m.id)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeMenu === m.id
                      ? 'bg-emerald-600 text-white'
                      : 'text-emerald-100/65 hover:text-emerald-100 hover:bg-[#0D2117]'
                  }`}
                >
                  {m.shortLabel}
                </button>
              ))}
            </nav>

            {/* Live vs Demo Segmented Mode */}
            <div
              role="group"
              aria-label="Session mode"
              className="flex items-center gap-0.5 p-0.5 bg-[#040B08] border border-emerald-200/15 rounded-lg shrink-0"
            >
              <button
                type="button"
                onClick={() => onSwitchMode('live')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'live'
                    ? 'bg-emerald-600 text-white'
                    : 'text-emerald-100/60 hover:text-emerald-100'
                }`}
              >
                Live
              </button>
              <button
                type="button"
                onClick={() => onSwitchMode('demo')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'demo'
                    ? 'bg-emerald-600 text-white'
                    : 'text-emerald-100/60 hover:text-emerald-100'
                }`}
              >
                Demo
              </button>
            </div>
          </div>

          {/* Row 2: Quick Voice/Text Command Bar */}
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder='Ask about seeds, plant disease, motor repair, weather, officer complaints, or domestic/export buyers...'
              aria-label="Send command to VaaniOps"
              className="flex-1 min-w-0 bg-[#040B08] border border-emerald-200/15 focus:border-emerald-400/55 focus:outline-none rounded-lg px-3.5 py-2 text-xs sm:text-sm text-[#E9F3EC] placeholder:text-emerald-100/35"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
