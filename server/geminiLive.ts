import crypto from 'node:crypto';
import {
  GoogleGenAI,
  Modality,
  type LiveServerMessage,
  type Session,
} from '@google/genai';
import type WebSocket from 'ws';
import { operationalStore } from './store.ts';
import {
  VAANIOPS_SYSTEM_INSTRUCTION,
  VAANIOPS_TOOL_DECLARATIONS,
  WRITE_TOOL_NAMES,
  executeOperationalTool,
} from './tools.ts';
import type { AgentState, PendingConfirmationSummary } from '../src/types/vaani.ts';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey === 'YOUR_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function safeSend(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function detectConfirmationPrompt(text: string): PendingConfirmationSummary | null {
  const lower = text.toLowerCase();
  const asksConfirm =
    lower.includes('confirm') ||
    lower.includes('shall i') ||
    lower.includes('should i') ||
    lower.includes('proceed') ||
    lower.includes('உறுதி') ||
    lower.includes('பண்ணலாமா') ||
    lower.includes('பண்ணட்டுமா') ||
    lower.includes('कन्फर्म') ||
    lower.includes('पुष्टि') ||
    lower.includes('करूँ') ||
    lower.includes('karun') ||
    lower.includes('kar doon');

  const mentionsAction =
    lower.includes('reserve') ||
    lower.includes('book') ||
    lower.includes('release') ||
    lower.includes('visit') ||
    lower.includes('kit') ||
    lower.includes('complaint') ||
    lower.includes('lodge') ||
    lower.includes('motor') ||
    lower.includes('technician') ||
    lower.includes('repair') ||
    lower.includes('ஒதுக்க') ||
    lower.includes('புகார்') ||
    lower.includes('रिज़र्व') ||
    lower.includes('बुक') ||
    lower.includes('शिकायत');

  if (!asksConfirm || !mentionsAction) {
    return null;
  }

  const caseMatch = text.match(/FS-\d{4}/i);
  const qtyMatch = text.match(/\b(\d+|one|two|three)\s+(?:bio|kit|pack|trap|chemical)/i);
  const slotMatch = text.match(/(?:tomorrow|today)\s+(?:at\s+)?\d{1,2}:\d{2}\s*(?:AM|PM)?/i);

  let officerName: string | undefined;
  if (lower.includes('ravi')) officerName = 'Ravi Kumar (OF-12)';
  else if (lower.includes('lakshmi')) officerName = 'Lakshmi Devi (OF-07)';

  let itemName: string | undefined;
  if (lower.includes('bio')) itemName = 'Bio-control treatment kit (BIO-01)';
  else if (lower.includes('trap') || lower.includes('sticky')) itemName = 'Yellow sticky trap pack (TRAP-01)';
  else if (lower.includes('chemical') || lower.includes('spray')) itemName = 'Chemical spray kit (CHEM-09)';

  let quantity: number | undefined;
  if (qtyMatch) {
    const rawQty = qtyMatch[1].toLowerCase();
    quantity =
      rawQty === 'one' ? 1 : rawQty === 'two' ? 2 : rawQty === 'three' ? 3 : Number(rawQty);
  }

  return {
    description: text.trim(),
    caseId: caseMatch ? caseMatch[0].toUpperCase() : undefined,
    itemName,
    quantity: Number.isFinite(quantity) ? quantity : undefined,
    officerName,
    slot: slotMatch ? slotMatch[0] : undefined,
    createdAt: new Date().toISOString(),
  };
}

export async function attachGeminiLiveBridge(clientWs: WebSocket): Promise<void> {
  const sessionId = `LIVE-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const ai = getGeminiClient();

  if (!ai) {
    safeSend(clientWs, {
      type: 'error',
      code: 'MISSING_API_KEY',
      message:
        'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets, or switch to Demo Mode to test the full operational workflow.',
    });
    clientWs.close(1011, 'GEMINI_API_KEY missing');
    return;
  }

  let session: Session | null = null;
  let closed = false;
  let turnStartedAtMs: number | null = null;
  let firstAudioSentForTurn = false;
  let currentOutputTranscript = '';
  let pendingConfirmation: PendingConfirmationSummary | null = null;
  let lastState: AgentState | null = null;

  const setState = (state: AgentState) => {
    if (lastState === state) return;
    lastState = state;
    safeSend(clientWs, { type: 'agent_state', state });
  };

  clientWs.on('close', () => {
    closed = true;
    try {
      session?.close();
    } catch {
      // Ignore close error
    }
    session = null;
  });

  try {
    safeSend(clientWs, {
      type: 'status',
      status: 'connecting',
      sessionId,
      model: 'gemini-3.8-live',
    });

    session = await ai.live.connect({
      model: 'gemini-3.8-live',
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction: VAANIOPS_SYSTEM_INSTRUCTION,
        tools: [{ functionDeclarations: VAANIOPS_TOOL_DECLARATIONS }],
      },
      callbacks: {
        onmessage: (message: LiveServerMessage) => {
          if (closed) return;

          const serverContent = message.serverContent;

          if (serverContent?.interrupted) {
            firstAudioSentForTurn = false;
            currentOutputTranscript = '';
            if (pendingConfirmation) {
              operationalStore.appendActionLog({
                id: `ACT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
                timestamp: new Date().toISOString(),
                sessionId,
                toolName: 'pending_action_cancelled',
                args: { reason: 'user_interrupted' },
                status: 'cancelled',
                summary: `Cancelled pending unconfirmed action due to user interruption`,
                result: { cancelled: true, previousProposal: pendingConfirmation.description },
                latencyMs: turnStartedAtMs ? Math.max(1, Date.now() - turnStartedAtMs) : 0,
                mode: 'live',
                isWriteAction: false,
              });
              pendingConfirmation = null;
            }
            safeSend(clientWs, { type: 'pending_confirmation', pending: null });
            safeSend(clientWs, { type: 'interrupted' });
            setState('interrupted');
            return;
          }

          if (serverContent?.inputTranscription?.text) {
            if (!turnStartedAtMs) {
              turnStartedAtMs = Date.now();
              firstAudioSentForTurn = false;
            }
            setState('understanding');
            safeSend(clientWs, {
              type: 'input_transcript',
              text: serverContent.inputTranscription.text,
            });
          }

          if (serverContent?.outputTranscription?.text) {
            currentOutputTranscript += serverContent.outputTranscription.text;
            safeSend(clientWs, {
              type: 'output_transcript',
              text: serverContent.outputTranscription.text,
            });
          }

          const parts = serverContent?.modelTurn?.parts ?? [];
          for (const part of parts) {
            if (part.inlineData?.data) {
              let latencyMs: number | undefined;
              if (!firstAudioSentForTurn) {
                firstAudioSentForTurn = true;
                if (turnStartedAtMs) {
                  latencyMs = Math.max(1, Date.now() - turnStartedAtMs);
                  operationalStore.recordLatency(latencyMs);
                }
              }
              setState('speaking');
              safeSend(clientWs, {
                type: 'audio',
                data: part.inlineData.data,
                latencyMs,
              });
            }
          }

          if (message.toolCall?.functionCalls?.length) {
            const calls = message.toolCall.functionCalls;
            const hasWrite = calls.some((c) => c.name && WRITE_TOOL_NAMES.has(c.name));
            setState(hasWrite ? 'executing' : 'checking_records');

            void (async () => {
              const functionResponses = await Promise.all(
                calls.map(async (call) => {
                  const name = call.name ?? 'unknown';
                  const args = (call.args ?? {}) as Record<string, unknown>;
                  const outcome = await executeOperationalTool(name, args, {
                    sessionId,
                    mode: 'live',
                    startedAtMs: turnStartedAtMs ?? undefined,
                  });

                  if (WRITE_TOOL_NAMES.has(name) && outcome.ok) {
                    pendingConfirmation = null;
                    safeSend(clientWs, { type: 'pending_confirmation', pending: null });
                  }

                  safeSend(clientWs, {
                    type: 'tool_executed',
                    entry: outcome.logEntry,
                  });

                  return {
                    id: call.id,
                    name,
                    response: outcome.response,
                  };
                }),
              );

              if (!closed) {
                session?.sendToolResponse({ functionResponses });
              }
            })();
          }

          if (serverContent?.turnComplete) {
            if (!firstAudioSentForTurn && !currentOutputTranscript.trim()) {
              // Intermediate turn boundary right after a tool call; wait for spoken reply
              return;
            }
            const detected = detectConfirmationPrompt(currentOutputTranscript);
            if (detected) {
              pendingConfirmation = detected;
              safeSend(clientWs, { type: 'pending_confirmation', pending: detected });
              setState('awaiting_confirmation');
            } else {
              setState('completed');
            }
            safeSend(clientWs, {
              type: 'turn_complete',
              awaitingConfirmation: Boolean(detected),
            });
            currentOutputTranscript = '';
            turnStartedAtMs = null;
            firstAudioSentForTurn = false;
          }
        },
        onerror: (err: unknown) => {
          const msg =
            err instanceof Error
              ? err.message
              : typeof err === 'object' && err !== null && 'message' in err
                ? String((err as { message: unknown }).message)
                : 'Gemini Live session encountered an error.';
          safeSend(clientWs, {
            type: 'error',
            code: 'LIVE_SESSION_ERROR',
            message: msg,
          });
        },
        onclose: () => {
          if (!closed) {
            safeSend(clientWs, {
              type: 'status',
              status: 'disconnected',
              sessionId,
            });
          }
        },
      },
    });

    if (closed) {
      try {
        session.close();
      } catch {
        // Ignore close error
      }
      session = null;
      return;
    }

    safeSend(clientWs, {
      type: 'status',
      status: 'connected',
      sessionId,
      model: 'gemini-3.8-live',
    });
    setState('listening');
  } catch (err: unknown) {
    const msg =
      err instanceof Error
        ? err.message
        : 'Unable to connect to Gemini Live API.';
    safeSend(clientWs, {
      type: 'error',
      code: 'LIVE_CONNECT_FAILED',
      message: msg,
    });
    clientWs.close(1011, 'Live connect failed');
    return;
  }

  clientWs.on('message', (raw) => {
    if (closed || !session) return;
    try {
      const parsed = JSON.parse(raw.toString()) as {
        type?: string;
        data?: string;
        text?: string;
      };

      if (parsed.type === 'audio' && typeof parsed.data === 'string' && parsed.data.length > 0) {
        session.sendRealtimeInput({
          audio: {
            data: parsed.data,
            mimeType: 'audio/pcm;rate=16000',
          },
        });
      } else if (
        parsed.type === 'video' &&
        typeof parsed.data === 'string' &&
        parsed.data.length > 0 &&
        parsed.data.length < 1_200_000
      ) {
        session.sendRealtimeInput({
          video: {
            data: parsed.data,
            mimeType: 'image/jpeg',
          },
        });
      } else if (parsed.type === 'text' && typeof parsed.text === 'string') {
        const cleanText = parsed.text.trim().slice(0, 1000);
        if (!cleanText) return;
        turnStartedAtMs = Date.now();
        firstAudioSentForTurn = false;
        currentOutputTranscript = '';
        setState('understanding');
        session.sendClientContent({
          turns: [{ role: 'user', parts: [{ text: cleanText }] }],
          turnComplete: true,
        });
      } else if (parsed.type === 'interrupt') {
        if (pendingConfirmation) {
          operationalStore.appendActionLog({
            id: `ACT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
            timestamp: new Date().toISOString(),
            sessionId,
            toolName: 'pending_action_cancelled',
            args: { reason: 'manual_stop' },
            status: 'cancelled',
            summary: 'Operator stopped speech and cancelled pending confirmation',
            result: { cancelled: true },
            latencyMs: 12,
            mode: 'live',
            isWriteAction: false,
          });
          pendingConfirmation = null;
          safeSend(clientWs, { type: 'pending_confirmation', pending: null });
        }
        setState('interrupted');
        safeSend(clientWs, { type: 'interrupted' });
      }
    } catch {
      // Ignore malformed client frames
    }
  });
}
