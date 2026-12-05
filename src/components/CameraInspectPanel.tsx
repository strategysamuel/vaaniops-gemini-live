import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Camera,
  CameraOff,
  Database,
  ExternalLink,
  Globe2,
  Loader2,
  Radio,
  ScanSearch,
  SwitchCamera,
  Upload,
} from 'lucide-react';
import type { VisionInspectionRecord } from '../types/vaani';

interface CameraInspectPanelProps {
  isLiveConnected: boolean;
  latestInspection: VisionInspectionRecord | null;
  onSendVideoFrame: (base64Jpeg: string) => void;
  onAnalyzeImage: (params: {
    imageBase64: string;
    mimeType: string;
    question?: string;
  }) => Promise<VisionInspectionRecord | null>;
  onQuickFollowUp: (command: string) => void;
}

const CATEGORY_LABELS: Record<VisionInspectionRecord['category'], string> = {
  plant_disease: 'Plant Disease Check',
  motor_repair: 'Motor & Pump Fault',
  seed_check: 'Seed & Germination Check',
  general: 'Field Inspection',
};

function compressImageElementToJpeg(
  source: HTMLVideoElement | HTMLImageElement,
  sourceWidth: number,
  sourceHeight: number,
  maxWidth: number,
  quality: number,
): string | null {
  if (!sourceWidth || !sourceHeight) return null;
  const scale = sourceWidth > maxWidth ? maxWidth / sourceWidth : 1;
  const targetW = Math.max(1, Math.round(sourceWidth * scale));
  const targetH = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, targetW, targetH);

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const commaIdx = dataUrl.indexOf(',');
  return commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
}

export function CameraInspectPanel({
  isLiveConnected,
  latestInspection,
  onSendVideoFrame,
  onAnalyzeImage,
  onQuickFollowUp,
}: CameraInspectPanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const liveFeedIntervalRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [streamingLive, setStreamingLive] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [capturedPreview, setCapturedPreview] = useState<{
    dataUrl: string;
    base64: string;
    mimeType: string;
  } | null>(null);

  const stopLiveFeedLoop = useCallback(() => {
    if (liveFeedIntervalRef.current !== null) {
      window.clearInterval(liveFeedIntervalRef.current);
      liveFeedIntervalRef.current = null;
    }
    setStreamingLive(false);
  }, []);

  const stopCameraTracks = useCallback(() => {
    stopLiveFeedLoop();
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, [stopLiveFeedLoop]);

  const startCamera = useCallback(
    async (requestedFacing: 'environment' | 'user') => {
      setCameraError(null);
      stopCameraTracks();

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Camera is unavailable in this browser. Use Upload Photo instead.');
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: requestedFacing },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch {
          // Fallback to default camera if facingMode constraint isn't supported (e.g. desktop webcam)
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }

        streamRef.current = stream;
        setCameraActive(true);
        setCapturedPreview(null);

        // Attach stream after state commits so <video> element is mounted
        window.requestAnimationFrame(() => {
          const videoEl = videoRef.current;
          if (videoEl && streamRef.current) {
            videoEl.srcObject = streamRef.current;
            void videoEl.play().catch(() => {
              // Autoplay may wait for metadata on some mobile browsers
            });
          }
        });
      } catch (err) {
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Camera permission denied. Allow camera access or tap Upload Photo.'
            : 'Could not access camera on this device. Tap Upload Photo to inspect a picture.';
        setCameraError(msg);
      }
    },
    [stopCameraTracks],
  );

  // Stop 1-FPS streaming if Live Voice disconnects or camera stops
  useEffect(() => {
    if (!isLiveConnected || !cameraActive) {
      stopLiveFeedLoop();
    }
  }, [cameraActive, isLiveConnected, stopLiveFeedLoop]);

  // Guaranteed hardware teardown on unmount
  useEffect(() => {
    return () => {
      stopCameraTracks();
    };
  }, [stopCameraTracks]);

  const handleToggleLiveFeed = () => {
    if (!cameraActive || !isLiveConnected) return;
    if (streamingLive) {
      stopLiveFeedLoop();
      return;
    }
    setStreamingLive(true);
    // Stream compressed 640px JPEG frame at 1 FPS to Gemini Live
    liveFeedIntervalRef.current = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;
      const base64 = compressImageElementToJpeg(
        video,
        video.videoWidth,
        video.videoHeight,
        640,
        0.72,
      );
      if (base64) {
        onSendVideoFrame(base64);
      }
    }, 1000);
  };

  const handleFlipCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      void startCamera(next);
    }
  };

  const runDiagnosis = useCallback(
    async (base64: string, mimeType: string) => {
      setIsAnalyzing(true);
      setCameraError(null);
      try {
        await onAnalyzeImage({
          imageBase64: base64,
          mimeType,
          question: question.trim() || undefined,
        });
      } finally {
        setIsAnalyzing(false);
      }
    },
    [onAnalyzeImage, question],
  );

  const handleCaptureAndDiagnose = async () => {
    if (isAnalyzing) return;

    if (cameraActive && videoRef.current && videoRef.current.readyState >= 2) {
      const video = videoRef.current;
      const base64 = compressImageElementToJpeg(
        video,
        video.videoWidth,
        video.videoHeight,
        1024,
        0.82,
      );
      if (!base64) {
        setCameraError('Camera frame is not ready yet. Please try again.');
        return;
      }
      setCapturedPreview({
        dataUrl: `data:image/jpeg;base64,${base64}`,
        base64,
        mimeType: 'image/jpeg',
      });
      await runDiagnosis(base64, 'image/jpeg');
      return;
    }

    if (capturedPreview) {
      await runDiagnosis(capturedPreview.base64, capturedPreview.mimeType);
      return;
    }

    setCameraError('Start the camera or upload a photo first.');
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCameraError(null);
    stopCameraTracks();

    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) return;

      const img = new Image();
      img.onload = () => {
        const compressed = compressImageElementToJpeg(
          img,
          img.naturalWidth,
          img.naturalHeight,
          1024,
          0.84,
        );
        if (!compressed) return;
        setCapturedPreview({
          dataUrl: `data:image/jpeg;base64,${compressed}`,
          base64: compressed,
          mimeType: 'image/jpeg',
        });
        void runDiagnosis(compressed, 'image/jpeg');
      };
      img.onerror = () => {
        setCameraError('Could not read the selected image file. Please try JPG or PNG.');
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-emerald-200/12">
      {/* Left Column: Compact Camera Viewfinder & Controls */}
      <div className="md:col-span-5 p-3 flex flex-col gap-2">
        <div className="relative h-36 sm:h-40 w-full rounded-lg bg-[#030906] border border-emerald-300/20 overflow-hidden flex items-center justify-center">
          {cameraActive ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          ) : capturedPreview ? (
            <img
              src={capturedPreview.dataUrl}
              alt="Captured field photo"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="px-4 text-center flex flex-col items-center gap-1.5">
              <Camera className="w-6 h-6 text-emerald-300/65" aria-hidden="true" />
              <p className="text-[11px] text-emerald-100/65 leading-snug max-w-[230px]">
                Show a diseased leaf, seed pack, or faulty borewell motor to diagnose using FPO records &amp; web search.
              </p>
            </div>
          )}

          {streamingLive && (
            <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#040E09]/85 border border-emerald-400/40 text-[10px] font-mono text-emerald-300 flex items-center gap-1">
              <Radio className="w-3 h-3" aria-hidden="true" />
              LIVE 1 FPS
            </div>
          )}
        </div>

        {/* Optional farmer note/question */}
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Optional note (e.g. tomato leaf curl / 5HP starter tripped)"
          aria-label="Optional question for camera inspection"
          className="w-full bg-[#040B08] border border-emerald-200/15 focus:border-emerald-400/50 focus:outline-none rounded-md px-2.5 py-1.5 text-[11px] text-[#E9F3EC] placeholder:text-emerald-100/35"
        />

        {/* Compact Action Row */}
        <div className="flex flex-wrap items-center gap-1.5">
          {cameraActive ? (
            <button
              type="button"
              onClick={stopCameraTracks}
              className="min-h-[32px] px-2.5 py-1 rounded-md bg-[#0E2419] hover:bg-[#173626] border border-emerald-200/20 text-emerald-100 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
            >
              <CameraOff className="w-3.5 h-3.5 text-red-300" aria-hidden="true" />
              Stop Cam
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startCamera(facingMode)}
              className="min-h-[32px] px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              Start Camera
            </button>
          )}

          {cameraActive && (
            <button
              type="button"
              onClick={handleFlipCamera}
              aria-label="Switch front or rear camera"
              className="min-h-[32px] px-2 py-1 rounded-md bg-[#0A1A12] hover:bg-[#122B1E] border border-emerald-200/15 text-emerald-100/85 text-[11px] flex items-center gap-1 cursor-pointer"
            >
              <SwitchCamera className="w-3.5 h-3.5" aria-hidden="true" />
              Flip
            </button>
          )}

          <button
            type="button"
            disabled={isAnalyzing || (!cameraActive && !capturedPreview)}
            onClick={() => void handleCaptureAndDiagnose()}
            className="min-h-[32px] px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Analyzing...
              </>
            ) : (
              <>
                <ScanSearch className="w-3.5 h-3.5" aria-hidden="true" />
                Capture &amp; Diagnose
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[32px] px-2.5 py-1 rounded-md bg-[#0A1A12] hover:bg-[#122B1E] border border-emerald-200/15 text-emerald-100/90 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Upload Photo
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />

          {cameraActive && isLiveConnected && (
            <button
              type="button"
              onClick={handleToggleLiveFeed}
              className={`min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 border cursor-pointer ${
                streamingLive
                  ? 'bg-emerald-600/25 border-emerald-400/50 text-emerald-200'
                  : 'bg-[#0A1A12] border-emerald-200/15 text-emerald-100/80 hover:text-emerald-100'
              }`}
            >
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
              {streamingLive ? 'Pause Live Feed' : 'Stream to Live AI'}
            </button>
          )}
        </div>

        {cameraError && (
          <p role="alert" className="text-[11px] text-amber-200 leading-snug">
            {cameraError}
          </p>
        )}
      </div>

      {/* Right Column: Grounded AI Diagnosis (FPO Database + Verified Internet Sources) */}
      <div className="md:col-span-7 p-3.5 flex flex-col gap-2.5">
        {isAnalyzing ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 py-8 text-center">
            <Loader2 className="w-5 h-5 text-emerald-300 animate-spin" aria-hidden="true" />
            <p className="text-xs font-medium text-[#E9F3EC]">
              Inspecting image with FPO database &amp; agricultural web search...
            </p>
            <p className="text-[11px] text-emerald-100/55">
              Checking crop disease symptoms, bio-control stock, motor mechanics, and verified ICAR/agronomy guides.
            </p>
          </div>
        ) : latestInspection ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 font-mono">
                <span className="font-semibold text-emerald-300">
                  {CATEGORY_LABELS[latestInspection.category]}
                </span>
                <span aria-hidden="true" className="text-emerald-200/25">
                  ·
                </span>
                <span className="text-emerald-100/60 tabular-nums">
                  {latestInspection.id} · {latestInspection.latencyMs} ms
                </span>
              </div>
              <div className="flex items-center gap-2">
                {latestInspection.category === 'motor_repair' ? (
                  <button
                    type="button"
                    onClick={() =>
                      onQuickFollowUp(
                        'Hosur-la 5HP borewell motor repair mechanic book pannunga.',
                      )
                    }
                    className="px-2 py-0.5 rounded bg-emerald-700/80 hover:bg-emerald-600 text-white text-[11px] font-medium cursor-pointer"
                  >
                    Book Mechanic
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onQuickFollowUp('Check Bio-control kit stock in Hosur.')}
                    className="px-2 py-0.5 rounded bg-emerald-700/80 hover:bg-emerald-600 text-white text-[11px] font-medium cursor-pointer"
                  >
                    Check BIO-01 Stock
                  </button>
                )}
              </div>
            </div>

            <p className="text-xs text-[#E9F3EC] leading-relaxed whitespace-pre-line">
              {latestInspection.diagnosis}
            </p>

            {/* Matched FPO Database Records */}
            {latestInspection.matchedDbItems.length > 0 && (
              <div className="pt-1.5 border-t border-emerald-200/10 flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                  <Database className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Matched FPO Database Records</span>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-mono text-emerald-100/80">
                  {latestInspection.matchedDbItems.map((item) => (
                    <span key={item}>• {item}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Verified Internet Sources from Google Search Grounding */}
            {latestInspection.webSources.length > 0 && (
              <div className="pt-1.5 border-t border-emerald-200/10 flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
                  <Globe2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Verified Internet Sources</span>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  {latestInspection.webSources.map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-sky-200/90 hover:text-sky-100 underline underline-offset-2 inline-flex items-center gap-1"
                    >
                      <span className="max-w-[220px] truncate">{src.title}</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="flex-1 flex flex-col justify-center gap-2 py-4">
            <h3 className="text-xs font-semibold text-[#E9F3EC]">
              Visual Field Diagnosis — FPO Database + Internet Grounding
            </h3>
            <p className="text-xs text-emerald-100/70 leading-relaxed">
              Capture a photo with your phone or webcam, or upload a field image. VaaniOps identifies leaf diseases, pest damage, seed issues, or borewell motor starter faults, checks available FPO stock and local mechanics, and verifies treatment guidance with live web search.
            </p>
            <p className="text-[11px] font-mono text-emerald-300/80">
              Tip: During a Live Voice session, enable &ldquo;Stream to Live AI&rdquo; to show your crop or motor while talking continuously.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
