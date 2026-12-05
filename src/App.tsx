import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, PhoneOff } from 'lucide-react';
import { useVaaniSession } from './hooks/useVaaniSession';
import { GalaxyCommandScene } from './components/GalaxyCommandScene';
import { GalaxyMenuDrawer } from './components/GalaxyMenuDrawer';
import { GalaxyBottomDock } from './components/GalaxyBottomDock';
import {
  resolveSpeechTriggeredMenu,
  type GalaxyMenuId,
} from './lib/speechMenuRouter';

export default function App() {
  const {
    snapshot,
    mode,
    connectionStatus,
    agentState,
    transcripts,
    pendingConfirmation,
    errorMessage,
    audioLevel,
    isMuted,
    demoListening,
    startLiveSession,
    stopLiveSession,
    sendCommand,
    sendVideoFrame,
    analyzeCameraImage,
    triggerInterrupt,
    startDemoMicCapture,
    toggleMute,
    switchMode,
    resetSeedData,
  } = useVaaniSession();

  const [activeMenu, setActiveMenu] = useState<GalaxyMenuId>('none');
  const [menuTriggerSource, setMenuTriggerSource] = useState<'voice' | 'manual'>('manual');
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const lastAutoToolIdRef = useRef<string | null>(null);
  const lastAutoTranscriptKeyRef = useRef<string>('');

  const isLiveConnected = mode === 'live' && connectionStatus === 'connected';
  const isConnecting = mode === 'live' && connectionStatus === 'connecting';

  // Automatic Speech-to-Menu Routing: when speech or tool execution starts,
  // smoothly display the matching operational menu in the 3D galaxy HUD.
  useEffect(() => {
    const latestTool = snapshot.actionLog[0];
    const latestUser = [...transcripts].reverse().find((t) => t.speaker === 'user');
    const latestVaani = [...transcripts].reverse().find((t) => t.speaker === 'vaaniops');

    const transcriptKey = `${latestUser?.id ?? ''}:${latestUser?.text ?? ''}|${latestVaani?.id ?? ''}:${latestVaani?.text ?? ''}`;
    const toolChanged = Boolean(latestTool && latestTool.id !== lastAutoToolIdRef.current);
    const speechChanged = transcriptKey !== lastAutoTranscriptKeyRef.current && transcripts.length > 0;

    if (!toolChanged && !speechChanged && agentState !== 'interrupted') {
      return;
    }

    if (toolChanged && latestTool) {
      lastAutoToolIdRef.current = latestTool.id;
    }
    if (speechChanged) {
      lastAutoTranscriptKeyRef.current = transcriptKey;
    }

    const detected = resolveSpeechTriggeredMenu({
      latestUserText: latestUser?.text ?? '',
      latestVaaniText: latestVaani?.text ?? '',
      latestTool: toolChanged ? latestTool : undefined,
      agentState,
    });

    if (detected && detected !== 'none') {
      setActiveMenu(detected);
      setMenuTriggerSource('voice');
      setDockCollapsed(false);
    }
  }, [transcripts, snapshot.actionLog, agentState]);

  // Keyboard shortcuts: Escape closes active menu, H toggles dock visibility
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (inInput) return;

      if (e.key === 'Escape') {
        setActiveMenu('none');
      } else if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleManualSelectMenu = useCallback((menu: GalaxyMenuId) => {
    setActiveMenu(menu);
    setMenuTriggerSource('manual');
    if (menu !== 'none') {
      setDockCollapsed(false);
    }
  }, []);

  const handleCoreClick = useCallback(() => {
    if (mode === 'demo') {
      startDemoMicCapture();
      return;
    }
    if (isLiveConnected || isConnecting) {
      stopLiveSession();
    } else {
      void startLiveSession();
    }
  }, [isConnecting, isLiveConnected, mode, startDemoMicCapture, startLiveSession, stopLiveSession]);

  const handleSwitchToDemoAndRun = useCallback(
    (command: string) => {
      switchMode('demo');
      window.setTimeout(() => {
        void sendCommand(command);
      }, 40);
    },
    [sendCommand, switchMode],
  );

  const connectionLabel =
    mode === 'demo'
      ? 'Demo Mode'
      : connectionStatus === 'connected'
        ? 'Gemini Live Connected'
        : connectionStatus === 'connecting'
          ? 'Connecting Gemini Live'
          : connectionStatus === 'error'
            ? 'Gemini Live Error'
            : 'Gemini Live Standby';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#040B08] text-[#E9F3EC] select-none">
      {/* Full-Viewport 3D Rotating Spiral Galaxy + JARVIS Neural Core */}
      <GalaxyCommandScene
        agentState={agentState}
        audioLevel={audioLevel}
        isLiveConnected={isLiveConnected}
        isConnecting={isConnecting}
        demoListening={demoListening}
        activeMenu={activeMenu}
        urgentCaseCount={snapshot.metrics.openUrgentCases}
        bioStockCount={snapshot.metrics.availableBioControlKits}
        onSelectMenu={handleManualSelectMenu}
        onCoreClick={handleCoreClick}
      />

      {/* Minimal Top Bar Overlay (solid translucent dark forest, zero backdrop-filter over WebGL) */}
      <header className="fixed top-0 inset-x-0 z-30 h-16 px-4 sm:px-6 bg-[#040B08]/88 border-b border-emerald-200/10 flex items-center justify-between gap-6">
        {/* Zone 1: Brand Title */}
        <div className="flex items-baseline gap-2.5 whitespace-nowrap shrink-0">
          <span className="font-display text-lg font-bold tracking-tight text-[#E9F3EC]">
            VaaniOps
          </span>
          <span className="hidden sm:inline text-xs text-emerald-200/60">
            FPO Field Command Center
          </span>
        </div>

        {/* Zone 2: Live Compact Telemetry (unboxed tabular text with · separators) */}
        <div className="hidden lg:flex items-center gap-3 text-xs font-mono tabular-nums text-emerald-100/70 whitespace-nowrap">
          <span className="flex items-center gap-2 text-[#E9F3EC]">
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-full ${
                connectionStatus === 'connected'
                  ? 'bg-emerald-400'
                  : connectionStatus === 'connecting'
                    ? 'bg-amber-400'
                    : connectionStatus === 'error'
                      ? 'bg-red-400'
                      : 'bg-emerald-200/35'
              }`}
            />
            {connectionLabel}
          </span>
          <span aria-hidden="true" className="text-emerald-200/25">
            ·
          </span>
          <span>
            Latency:{' '}
            <strong className="text-emerald-300 font-medium">
              {snapshot.metrics.lastLatencyMs !== null
                ? `${snapshot.metrics.lastLatencyMs}ms`
                : '—'}
            </strong>
          </span>
          <span aria-hidden="true" className="text-emerald-200/25">
            ·
          </span>
          <span>
            Urgent:{' '}
            <strong className="text-amber-300 font-medium">
              {snapshot.metrics.openUrgentCases}
            </strong>
          </span>
          <span aria-hidden="true" className="text-emerald-200/25">
            ·
          </span>
          <span>
            BIO-01:{' '}
            <strong className="text-emerald-300 font-medium">
              {snapshot.metrics.availableBioControlKits} kits
            </strong>
          </span>
          <span aria-hidden="true" className="text-emerald-200/25">
            ·
          </span>
          <span>Actions: {snapshot.metrics.completedActions}</span>
        </div>

        {/* Zone 3: Single Primary Action */}
        <div className="shrink-0">
          {isLiveConnected ? (
            <button
              type="button"
              onClick={stopLiveSession}
              className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#0E2419] hover:bg-[#163525] border border-emerald-200/20 text-[#E9F3EC] text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PhoneOff className="w-3.5 h-3.5 text-red-300" aria-hidden="true" />
              End Live
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (mode !== 'live') switchMode('live');
                window.setTimeout(() => void startLiveSession(), 30);
              }}
              className="min-h-[38px] px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              Start Live Voice
            </button>
          )}
        </div>
      </header>

      {/* Unified Collapsible Bottom Control Dock + Non-Intrusive Holographic Operational Menu Tray */}
      <GalaxyBottomDock
        mode={mode}
        connectionStatus={connectionStatus}
        agentState={agentState}
        transcripts={transcripts}
        pendingConfirmation={pendingConfirmation}
        errorMessage={errorMessage}
        isMuted={isMuted}
        demoListening={demoListening}
        activeMenu={activeMenu}
        dockCollapsed={dockCollapsed}
        menuPanel={
          <GalaxyMenuDrawer
            activeMenu={activeMenu}
            triggerSource={menuTriggerSource}
            latestSpeechHint={
              [...transcripts].reverse().find((t) => t.speaker === 'user')?.text ?? ''
            }
            snapshot={snapshot}
            mode={mode}
            isLiveConnected={isLiveConnected}
            onClose={() => setActiveMenu('none')}
            onRunCommand={(cmd) => void sendCommand(cmd)}
            onSwitchToDemoAndRun={handleSwitchToDemoAndRun}
            onResetData={() => void resetSeedData()}
            onSendVideoFrame={sendVideoFrame}
            onAnalyzeImage={analyzeCameraImage}
          />
        }
        onToggleDock={() => setDockCollapsed((prev) => !prev)}
        onSelectMenu={handleManualSelectMenu}
        onStartLive={() => void startLiveSession()}
        onStopLive={stopLiveSession}
        onToggleMute={toggleMute}
        onInterrupt={() => void triggerInterrupt()}
        onSendCommand={(cmd) => void sendCommand(cmd)}
        onStartDemoMic={startDemoMicCapture}
        onSwitchMode={switchMode}
      />
    </div>
  );
}
