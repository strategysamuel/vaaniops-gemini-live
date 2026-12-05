import { useState } from 'react';
import { Check, Copy, OctagonX, Play, RotateCcw } from 'lucide-react';
import { HACKATHON_DEMO_STEPS, MULTILINGUAL_SAMPLES } from '../lib/demoScenarios';
import type { SessionMode } from '../types/vaani';

interface DemoScenarioDeckProps {
  mode: SessionMode;
  isLiveConnected: boolean;
  onRunCommand: (command: string) => void;
  onSwitchToDemoAndRun: (command: string) => void;
  onResetData: () => void;
}

export function DemoScenarioDeck({
  mode,
  isLiveConnected,
  onRunCommand,
  onSwitchToDemoAndRun,
  onResetData,
}: DemoScenarioDeckProps) {
  const [activeTab, setActiveTab] = useState<'walkthrough' | 'languages'>('walkthrough');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    } catch {
      // Clipboard blocked in sandboxed iframe
    }
  };

  const handleDispatch = (utterance: string) => {
    if (mode === 'live' && !isLiveConnected) {
      onSwitchToDemoAndRun(utterance);
      return;
    }
    onRunCommand(utterance);
  };

  return (
    <section
      id="demo-scenario"
      aria-label="Demo scenario and multilingual sample commands"
      className="flex flex-col"
    >
      <div className="px-4 py-2.5 border-b border-emerald-200/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Demo views"
            className="flex items-center gap-0.5 p-0.5 bg-[#040B08]/80 border border-emerald-200/12 rounded-lg"
          >
            <button
              type="button"
              onClick={() => setActiveTab('walkthrough')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'walkthrough'
                  ? 'bg-emerald-600 text-white'
                  : 'text-emerald-100/65 hover:text-emerald-100'
              }`}
            >
              Guided Demo Flow
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('languages')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'languages'
                  ? 'bg-emerald-600 text-white'
                  : 'text-emerald-100/65 hover:text-emerald-100'
              }`}
            >
              5-Language Samples
            </button>
          </div>
          <span className="hidden md:inline text-[11px] text-emerald-100/50">
            Speak aloud in Gemini Live or click Send to run end-to-end
          </span>
        </div>

        <button
          type="button"
          onClick={onResetData}
          className="min-h-[30px] px-2.5 py-1 rounded-md bg-[#0B1C13]/85 hover:bg-[#143022] border border-emerald-200/15 text-emerald-100 text-[11px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3 text-emerald-300" aria-hidden="true" />
          Reset Seed Data
        </button>
      </div>

      {activeTab === 'walkthrough' ? (
        <div className="divide-y divide-emerald-200/10">
          {HACKATHON_DEMO_STEPS.map((step) => {
            const copyKey = `step-${step.stepNumber}`;
            return (
              <div
                key={step.stepNumber}
                className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-mono font-semibold text-emerald-300">
                      0{step.stepNumber}.
                    </span>
                    <span className="font-medium text-[#E9F3EC]">{step.title}</span>
                    <span aria-hidden="true" className="text-emerald-200/25">
                      ·
                    </span>
                    <span className="text-emerald-100/55">{step.language}</span>
                    {step.isInterruption && (
                      <>
                        <span aria-hidden="true" className="text-emerald-200/25">
                          ·
                        </span>
                        <span className="text-red-300 font-medium flex items-center gap-1">
                          <OctagonX className="w-3 h-3" aria-hidden="true" />
                          Interruption Test
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-emerald-50/95">
                    &ldquo;{step.utterance}&rdquo;
                  </p>
                  <p className="text-[11px] text-emerald-100/50">{step.expectedBehavior}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopy(copyKey, step.utterance)}
                    aria-label={`Copy step ${step.stepNumber} command`}
                    className="min-h-[30px] px-2.5 py-1 rounded-md bg-[#040B08]/75 hover:bg-[#10241A] border border-emerald-200/15 text-emerald-100/80 text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedId === copyKey ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        Copy
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDispatch(step.utterance)}
                    className={`min-h-[30px] px-3 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      step.isInterruption
                        ? 'bg-red-900/80 hover:bg-red-800 text-red-50'
                        : 'bg-emerald-600/90 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    <Play className="w-3 h-3" aria-hidden="true" />
                    Send
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-emerald-200/10">
          {MULTILINGUAL_SAMPLES.map((sample) => (
            <div
              key={sample.id}
              className="px-4 py-3 flex flex-col justify-between gap-2 border-b border-emerald-200/10"
            >
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-emerald-300">{sample.language}</span>
                  <span aria-hidden="true" className="text-emerald-200/25">
                    ·
                  </span>
                  <span className="text-emerald-100/60 truncate">{sample.label}</span>
                </div>
                <p className="text-xs text-[#E9F3EC] leading-snug">
                  &ldquo;{sample.command}&rdquo;
                </p>
                {sample.translation && (
                  <p className="text-[11px] text-emerald-100/50">{sample.translation}</p>
                )}
              </div>

              <div className="flex items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => handleDispatch(sample.command)}
                  className="min-h-[30px] px-2.5 py-1 rounded-md bg-emerald-600/90 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-3 h-3" aria-hidden="true" />
                  Send
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy(sample.id, sample.command)}
                  className="min-h-[30px] px-2.5 py-1 rounded-md bg-[#040B08]/75 hover:bg-[#10241A] border border-emerald-200/15 text-emerald-100/80 text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedId === sample.id ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
