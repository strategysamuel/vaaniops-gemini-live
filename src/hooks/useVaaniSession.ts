import { useCallback, useEffect, useRef, useState } from 'react';
import { VaaniAudioEngine, type MicSettingsReport } from '../lib/audioEngine';
import type {
  AgentState,
  OperationalSnapshot,
  PendingConfirmationSummary,
  SessionMode,
  TranscriptEntry,
  VisionInspectionRecord,
} from '../types/vaani';

const EMPTY_SNAPSHOT: OperationalSnapshot = {
  cases: [],
  inventory: [],
  officers: [],
  visits: [],
  seeds: [],
  diseases: [],
  technicians: [],
  motorRepairs: [],
  weatherReports: [],
  complaints: [],
  buyers: [],
  visionInspections: [],
  confirmations: [],
  actionLog: [],
  metrics: {
    lastLatencyMs: null,
    avgLatencyMs: null,
    completedActions: 0,
    openUrgentCases: 0,
    availableBioControlKits: 0,
    targetCaseToActionSeconds: 60,
    pilotTargetCostRange: '₹1–₹2 / min',
  },
  serverConfigured: false,
};

type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

function getWsUrl(path: string): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${path}`;
}

export function useVaaniSession() {
  const [snapshot, setSnapshot] = useState<OperationalSnapshot>(EMPTY_SNAPSHOT);
  const [mode, setMode] = useState<SessionMode>('live');
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [agentState, setAgentState] = useState<AgentState>('idle');
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [pendingConfirmation, setPendingConfirmation] =
    useState<PendingConfirmationSummary | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [micReport, setMicReport] = useState<MicSettingsReport | null>(null);
  const [demoListening, setDemoListening] = useState<boolean>(false);

  const audioEngineRef = useRef<VaaniAudioEngine | null>(null);
  const liveWsRef = useRef<WebSocket | null>(null);
  const stateWsRef = useRef<WebSocket | null>(null);
  const speechRecRef = useRef<SpeechRecognitionInstance | null>(null);
  const demoSessionIdRef = useRef<string>(
    `DEMO-${Math.random().toString(16).slice(2, 8).toUpperCase()}`,
  );
  const agentStateRef = useRef<AgentState>('idle');
  const modeRef = useRef<SessionMode>('live');
  const stateResetTimerRef = useRef<number | null>(null);

  agentStateRef.current = agentState;
  modeRef.current = mode;

  const getAudioEngine = useCallback(() => {
    if (!audioEngineRef.current) {
      audioEngineRef.current = new VaaniAudioEngine();
    }
    return audioEngineRef.current;
  }, []);

  const appendOrMergeTranscript = useCallback(
    (speaker: 'user' | 'vaaniops' | 'system', chunk: string, isFinal = false) => {
      const cleaned = chunk;
      if (!cleaned) return;
      setTranscripts((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.speaker === speaker && !last.isFinal && speaker !== 'system') {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...last,
            text: `${last.text}${cleaned}`,
            isFinal,
          };
          return updated;
        }
        return [
          ...prev,
          {
            id: `TR-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
            speaker,
            text: cleaned.trimStart(),
            timestamp: new Date().toISOString(),
            isFinal,
          },
        ];
      });
    },
    [],
  );

  const finalizeCurrentTranscripts = useCallback((markInterrupted = false) => {
    setTranscripts((prev) =>
      prev.map((entry, idx) =>
        idx === prev.length - 1
          ? {
              ...entry,
              isFinal: true,
              interrupted: markInterrupted && entry.speaker === 'vaaniops' ? true : entry.interrupted,
            }
          : entry.isFinal
            ? entry
            : { ...entry, isFinal: true },
      ),
    );
  }, []);

  // Connect to /ws/state for live server-authoritative operational DB updates
  useEffect(() => {
    let active = true;
    let reconnectTimer: number | null = null;

    const fetchInitial = async () => {
      try {
        const res = await fetch('/api/state');
        if (res.ok && active) {
          const data = (await res.json()) as OperationalSnapshot;
          setSnapshot(data);
        }
      } catch {
        // Retry via WS
      }
    };
    void fetchInitial();

    const connectStateWs = () => {
      if (!active) return;
      const ws = new WebSocket(getWsUrl('/ws/state'));
      stateWsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type?: string;
            snapshot?: OperationalSnapshot;
          };
          if (msg.type === 'snapshot' && msg.snapshot) {
            setSnapshot(msg.snapshot);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (active) {
          reconnectTimer = window.setTimeout(connectStateWs, 2000);
        }
      };
    };

    connectStateWs();

    return () => {
      active = false;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      stateWsRef.current?.close();
    };
  }, []);

  const stopDemoSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const speakDemoReply = useCallback((text: string, language: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    if (language === 'tamil') utterance.lang = 'ta-IN';
    else if (language === 'hindi') utterance.lang = 'hi-IN';
    else utterance.lang = 'en-IN';
    utterance.rate = 1.03;

    utterance.onstart = () => {
      setAgentState('speaking');
      setAudioLevel(0.45);
    };
    utterance.onend = () => {
      setAudioLevel(0);
      setAgentState((curr) =>
        curr === 'speaking' ? 'listening' : curr,
      );
    };
    utterance.onerror = () => {
      setAudioLevel(0);
    };
    window.speechSynthesis.speak(utterance);
  }, []);

  const stopLiveSession = useCallback(() => {
    if (stateResetTimerRef.current) {
      window.clearTimeout(stateResetTimerRef.current);
      stateResetTimerRef.current = null;
    }
    const engine = audioEngineRef.current;
    engine?.stopCapture();
    engine?.stopPlaybackImmediate();
    stopDemoSpeech();
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // Ignore
      }
      speechRecRef.current = null;
    }
    if (liveWsRef.current) {
      liveWsRef.current.close();
      liveWsRef.current = null;
    }
    setDemoListening(false);
    setConnectionStatus('disconnected');
    setAgentState('idle');
    setAudioLevel(0);
    setIsMuted(false);
  }, [stopDemoSpeech]);

  useEffect(() => {
    return () => {
      stopLiveSession();
      audioEngineRef.current?.dispose();
    };
  }, [stopLiveSession]);

  const startLiveSession = useCallback(async () => {
    setErrorMessage(null);
    stopLiveSession();

    if (modeRef.current === 'demo') {
      setConnectionStatus('connected');
      setSessionId(demoSessionIdRef.current);
      setAgentState('listening');
      appendOrMergeTranscript(
        'system',
        'Demo Mode active. Speak via browser microphone or click any sample command below. All backend tools and inventory updates execute live.',
        true,
      );
      return;
    }

    setConnectionStatus('connecting');
    const engine = getAudioEngine();
    engine.ensureOutputContext();

    let micStarted = false;
    try {
      const ws = new WebSocket(getWsUrl('/ws/live'));
      liveWsRef.current = ws;

      ws.onopen = async () => {
        try {
          const report = await engine.startCapture(
            (base64Pcm16k) => {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'audio', data: base64Pcm16k }));
              }
            },
            (lvl) => setAudioLevel(lvl),
          );
          micStarted = true;
          setMicReport(report);
        } catch (micErr) {
          const msg =
            micErr instanceof Error
              ? micErr.message
              : 'Microphone permission was denied.';
          setErrorMessage(
            `Microphone access unavailable (${msg}). You can still send commands using the text bar or sample buttons while connected to Gemini Live.`,
          );
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type?: string;
            status?: string;
            sessionId?: string;
            state?: AgentState;
            text?: string;
            data?: string;
            message?: string;
            pending?: PendingConfirmationSummary | null;
            awaitingConfirmation?: boolean;
          };

          if (msg.type === 'status') {
            if (msg.sessionId) setSessionId(msg.sessionId);
            if (msg.status === 'connected') {
              setConnectionStatus('connected');
              setAgentState('listening');
            } else if (msg.status === 'connecting') {
              setConnectionStatus('connecting');
            } else if (msg.status === 'disconnected') {
              setConnectionStatus('disconnected');
              setAgentState('idle');
            }
          } else if (msg.type === 'agent_state' && msg.state) {
            setAgentState(msg.state);
          } else if (msg.type === 'input_transcript' && msg.text) {
            appendOrMergeTranscript('user', msg.text, false);
          } else if (msg.type === 'output_transcript' && msg.text) {
            // Finalize any open user bubble before starting VaaniOps speech text
            setTranscripts((prev) => {
              const last = prev[prev.length - 1];
              if (last && last.speaker === 'user' && !last.isFinal) {
                const updated = [...prev];
                updated[updated.length - 1] = { ...last, isFinal: true };
                return [
                  ...updated,
                  {
                    id: `TR-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
                    speaker: 'vaaniops',
                    text: msg.text!.trimStart(),
                    timestamp: new Date().toISOString(),
                    isFinal: false,
                  },
                ];
              }
              if (last && last.speaker === 'vaaniops' && !last.isFinal) {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  ...last,
                  text: `${last.text}${msg.text}`,
                };
                return updated;
              }
              return [
                ...prev,
                {
                  id: `TR-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
                  speaker: 'vaaniops',
                  text: msg.text!.trimStart(),
                  timestamp: new Date().toISOString(),
                  isFinal: false,
                },
              ];
            });
          } else if (msg.type === 'audio' && msg.data) {
            engine.enqueueOutputPcm24k(
              msg.data,
              (lvl) => setAudioLevel(lvl),
              () => {
                setAudioLevel(0);
              },
            );
          } else if (msg.type === 'interrupted') {
            engine.stopPlaybackImmediate();
            finalizeCurrentTranscripts(true);
            setPendingConfirmation(null);
            setAgentState('interrupted');
            setAudioLevel(0);
            if (stateResetTimerRef.current) window.clearTimeout(stateResetTimerRef.current);
            stateResetTimerRef.current = window.setTimeout(() => {
              if (liveWsRef.current?.readyState === WebSocket.OPEN) {
                setAgentState('listening');
              }
            }, 2200);
          } else if (msg.type === 'pending_confirmation') {
            setPendingConfirmation(msg.pending ?? null);
          } else if (msg.type === 'turn_complete') {
            finalizeCurrentTranscripts(false);
            if (!msg.awaitingConfirmation) {
              setAgentState('completed');
              if (stateResetTimerRef.current) window.clearTimeout(stateResetTimerRef.current);
              stateResetTimerRef.current = window.setTimeout(() => {
                if (liveWsRef.current?.readyState === WebSocket.OPEN) {
                  setAgentState('listening');
                }
              }, 1600);
            }
          } else if (msg.type === 'error' && msg.message) {
            setErrorMessage(msg.message);
            setConnectionStatus('error');
            setAgentState('idle');
            if (micStarted) engine.stopCapture();
          }
        } catch {
          // Ignore malformed WS message
        }
      };

      ws.onerror = () => {
        setErrorMessage(
          'Could not establish WebSocket connection to Gemini Live bridge. Verify the server is running or switch to Demo Mode.',
        );
        setConnectionStatus('error');
        engine.stopCapture();
      };

      ws.onclose = () => {
        engine.stopCapture();
        setAudioLevel(0);
        setConnectionStatus((prev) => (prev === 'error' ? 'error' : 'disconnected'));
        setAgentState('idle');
      };
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to start Gemini Live session.',
      );
      setConnectionStatus('error');
    }
  }, [appendOrMergeTranscript, finalizeCurrentTranscripts, getAudioEngine, stopLiveSession]);

  const sendCommand = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;
      setErrorMessage(null);

      // If connected to Gemini Live, send directly over the Live WebSocket!
      if (modeRef.current === 'live' && liveWsRef.current?.readyState === WebSocket.OPEN) {
        if (agentStateRef.current === 'speaking') {
          getAudioEngine().stopPlaybackImmediate();
        }
        appendOrMergeTranscript('user', text, true);
        liveWsRef.current.send(JSON.stringify({ type: 'text', text }));
        return;
      }

      // If in Live mode but not connected yet, guide the user clearly or auto-run Demo Mode if they're in Demo Mode
      if (modeRef.current === 'live') {
        setErrorMessage(
          'Start the Gemini Live session first to send voice/text commands to Gemini Live, or switch to Demo Mode.',
        );
        return;
      }

      // Demo Mode execution (uses real backend tools & store)
      stopDemoSpeech();
      setConnectionStatus('connected');
      setSessionId(demoSessionIdRef.current);
      appendOrMergeTranscript('user', text, true);
      setAgentState('understanding');

      try {
        const res = await fetch('/api/demo/turn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: demoSessionIdRef.current,
            text,
          }),
        });
        if (!res.ok) {
          throw new Error('Failed to execute command in Demo Mode.');
        }
        const data = (await res.json()) as {
          reply: string;
          language: string;
          agentState: AgentState;
          pendingConfirmation: PendingConfirmationSummary | null;
          interrupted: boolean;
          snapshot: OperationalSnapshot;
        };

        setSnapshot(data.snapshot);
        setPendingConfirmation(data.pendingConfirmation);
        if (data.interrupted) {
          finalizeCurrentTranscripts(true);
        }
        appendOrMergeTranscript('vaaniops', data.reply, true);
        setAgentState(data.agentState);
        speakDemoReply(data.reply, data.language);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Demo command failed.');
        setAgentState('idle');
      }
    },
    [appendOrMergeTranscript, finalizeCurrentTranscripts, getAudioEngine, speakDemoReply, stopDemoSpeech],
  );

  const triggerInterrupt = useCallback(async () => {
    getAudioEngine().stopPlaybackImmediate();
    stopDemoSpeech();
    setAudioLevel(0);
    finalizeCurrentTranscripts(true);
    setPendingConfirmation(null);
    setAgentState('interrupted');

    if (modeRef.current === 'live' && liveWsRef.current?.readyState === WebSocket.OPEN) {
      liveWsRef.current.send(JSON.stringify({ type: 'interrupt' }));
    } else if (modeRef.current === 'demo') {
      try {
        const res = await fetch('/api/demo/interrupt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: demoSessionIdRef.current }),
        });
        if (res.ok) {
          const data = (await res.json()) as { snapshot: OperationalSnapshot };
          setSnapshot(data.snapshot);
        }
      } catch {
        // Ignore
      }
    }

    appendOrMergeTranscript(
      'system',
      'Interrupted active output — pending unconfirmed actions cancelled.',
      true,
    );
  }, [appendOrMergeTranscript, finalizeCurrentTranscripts, getAudioEngine, stopDemoSpeech]);

  const startDemoMicCapture = useCallback(() => {
    const SpeechRecCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      setErrorMessage(
        'Browser speech recognition is not supported here. Click any sample command below or type in the command bar.',
      );
      return;
    }

    stopDemoSpeech();
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // Ignore
      }
    }

    const rec = new SpeechRecCtor();
    rec.lang = 'en-IN';
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        void sendCommand(transcript);
      }
    };
    rec.onerror = () => {
      setDemoListening(false);
    };
    rec.onend = () => {
      setDemoListening(false);
    };
    speechRecRef.current = rec;
    setDemoListening(true);
    setAgentState('listening');
    rec.start();
  }, [sendCommand, stopDemoSpeech]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      audioEngineRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const switchMode = useCallback(
    (nextMode: SessionMode) => {
      if (nextMode === modeRef.current) return;
      stopLiveSession();
      setErrorMessage(null);
      setPendingConfirmation(null);
      setMode(nextMode);
      if (nextMode === 'demo') {
        setConnectionStatus('connected');
        setSessionId(demoSessionIdRef.current);
        setAgentState('listening');
      }
    },
    [stopLiveSession],
  );

  const resetSeedData = useCallback(async () => {
    try {
      const res = await fetch('/api/reset', { method: 'POST' });
      if (res.ok) {
        const fresh = (await res.json()) as OperationalSnapshot;
        setSnapshot(fresh);
        setPendingConfirmation(null);
        setTranscripts([]);
        setErrorMessage(null);
      }
    } catch {
      setErrorMessage('Failed to reset operational data.');
    }
  }, []);

  const sendVideoFrame = useCallback((base64Jpeg: string) => {
    if (
      modeRef.current === 'live' &&
      liveWsRef.current?.readyState === WebSocket.OPEN &&
      base64Jpeg
    ) {
      liveWsRef.current.send(JSON.stringify({ type: 'video', data: base64Jpeg }));
    }
  }, []);

  const analyzeCameraImage = useCallback(
    async (params: {
      imageBase64: string;
      mimeType: string;
      question?: string;
    }): Promise<VisionInspectionRecord | null> => {
      setErrorMessage(null);
      const q =
        params.question?.trim() ||
        'Camera capture: diagnose crop disease, seed, or motor problem.';
      appendOrMergeTranscript('user', `[Camera] ${q}`, true);
      setAgentState('checking_records');

      try {
        const res = await fetch('/api/vision/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: params.imageBase64,
            mimeType: params.mimeType,
            question: params.question,
            sessionId: sessionId ?? demoSessionIdRef.current,
          }),
        });
        const data = (await res.json()) as {
          record?: VisionInspectionRecord;
          snapshot?: OperationalSnapshot;
          error?: string;
        };
        if (!res.ok || !data.record) {
          throw new Error(data.error || 'Unable to analyze camera image.');
        }

        if (data.snapshot) {
          setSnapshot(data.snapshot);
        }
        appendOrMergeTranscript('vaaniops', data.record.diagnosis, true);
        setAgentState('completed');
        // Read aloud cleanly when not actively speaking over Gemini Live
        if (!(modeRef.current === 'live' && liveWsRef.current?.readyState === WebSocket.OPEN)) {
          speakDemoReply(data.record.diagnosis, 'english');
        }
        return data.record;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Camera inspection failed.';
        setErrorMessage(msg);
        setAgentState('idle');
        return null;
      }
    },
    [appendOrMergeTranscript, sessionId, speakDemoReply],
  );

  return {
    snapshot,
    mode,
    connectionStatus,
    sessionId,
    agentState,
    transcripts,
    pendingConfirmation,
    errorMessage,
    audioLevel,
    isMuted,
    micReport,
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
  };
}
