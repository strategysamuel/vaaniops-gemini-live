# VaaniOps — FPO Field Command Center

**VaaniOps** is a real-time, voice-first operations copilot built for Farmer Producer Organisations (FPOs), agricultural input retailers, field officers, and farmers in India. Powered by **Gemini Live** (`gemini-3.8-live`) native audio-to-audio streaming, VaaniOps turns code-switched Indian vernacular speech (English, Hindi, Tamil, Hinglish, and Tanglish) into grounded, confirmed, auditable backend actions.

---

## App Purpose

FPO field offices and agri-input shops coordinate urgent crop-support calls, inventory reservations, and extension officer visits using phone calls, paper notebooks, and spreadsheets. VaaniOps replaces manual coordination with a hands-free voice loop:

```text
Voice Input (16kHz PCM, noise-suppressed)
  → Server WebSocket Bridge (/ws/live)
  → Gemini Live Native Audio + Structured Tool Calling
  → Grounded FPO Operational Store (Cases, Inventory, Officers, Visits)
  → Explicit Confirmation Guardrail (before any write mutation)
  → Immutable Action Log + Live Dashboard Sync (/ws/state)
  → Spoken Reply (24kHz PCM) + Voice-to-Action Latency Metrics
```

---

## Architecture

- **Frontend (`src/`)**: React 19 + TypeScript + Tailwind CSS v4 dark-green operations command center.
  - `src/lib/audioEngine.ts`: 16kHz PCM microphone capture (with browser noise suppression, echo cancellation, auto-gain control, and sample-rate downsampling) and 24kHz gapless PCM playback queue with instant barge-in cancellation.
  - `src/hooks/useVaaniSession.ts`: Manages the `/ws/live` Gemini Live audio WebSocket, `/ws/state` real-time operational DB broadcast, and explicit Demo Mode fallback.
  - `src/components/`: Modular command center panels (`VoiceCommandDeck`, `ActionTimeline`, `OperationalPanels`, `MetricsStrip`, `DemoScenarioDeck`).
- **Backend (`server.ts`, `server/`)**: Express + `ws` dual-channel WebSocket server.
  - `server/geminiLive.ts`: Server-side `@google/genai` Live API bridge (`gemini-3.8-live`). API credentials stay strictly on the server via `process.env.GEMINI_API_KEY`.
  - `server/tools.ts`: Six structured operational tools (`find_cases`, `check_inventory`, `reserve_inventory`, `book_visit`, `release_inventory`, `send_confirmation`) with tolerant inventory matching (`"BioControl"`, `"bio-control"`, `"bio control kit"` → `BIO-01`).
  - `server/store.ts`: Seeded operational data layer with immutable append-only action log and real-time pub/sub state updates.
  - `server/demoEngine.ts`: Deterministic multilingual Demo Mode engine that executes the exact same backend tools and safety guardrails when a Live session is unavailable.

---

## Environment Setup

1. Copy the template environment file:
   ```bash
   cp .env.example .env
   ```
2. Add your server-side Gemini API key in `.env` (never prefix with `VITE_` or expose to browser code):
   ```env
   GEMINI_API_KEY="your_actual_gemini_api_key"
   PORT=3000
   NODE_ENV=development
   ```

---

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser, allow microphone access, and click **Start Live Voice Session**.

To verify TypeScript types and production build locally:
```bash
npm run lint
npm run build
NODE_ENV=production npm start
```

---

## Hackathon Demo Script

Use the built-in **Demo Scenario** deck in the UI (or speak each step live in Tanglish/English):

1. **Query urgent cases (Tanglish):**
   > “Hosur-la urgent tomato cases check pannunga.”
   - VaaniOps calls `find_cases(village="Hosur", priority="high")` and summarizes `FS-1042` (Meena — leaf curl & whitefly) and `FS-1044` (Selvi — fruit borer).
2. **Check inventory (tolerant matching):**
   > “Bio-control kit stock-la irukka?”
   - VaaniOps calls `check_inventory(query="Bio-control kit")` and reports `BIO-01` (18 available, 2 reserved).
3. **Request state-changing action (confirmation guardrail):**
   > “FS-1042-ku one kit reserve panni, Ravi-kitta tomorrow morning visit book pannunga.”
   - VaaniOps does **not** mutate inventory or visits yet. It transitions to **Awaiting confirmation**, surfaces the Transaction Guardrail summary, and asks: *“I will reserve 1 Bio-control treatment kit for case FS-1042 and book Ravi Kumar for tomorrow at 10:00 AM. Shall I confirm?”*
4. **Confirm execution:**
   > “Yes, confirm pannunga.”
   - VaaniOps executes `reserve_inventory` (`BIO-01` drops to 17 available, 3 reserved) and `book_visit` (`OF-12` Ravi Kumar scheduled for `FS-1042`), logs both entries in the immutable timeline, and replies aloud.
5. **Send localized farmer notification:**
   > “FS-1042-ku Tamil-la WhatsApp confirmation anuppunga.”
   - VaaniOps calls `send_confirmation(case_id="FS-1042", language="Tamil")` and previews the Tamil WhatsApp message.
6. **Demonstrate live barge-in interruption:**
   - Start a new reservation: *“Reserve two Bio-control kits for FS-1044 and book Ravi tomorrow.”*
   - While VaaniOps is speaking, interrupt with:
     > “Stop. Do not reserve anything yet. First tell me the available quantity.”
   - VaaniOps immediately halts audio playback, cancels the pending unconfirmed action, checks `BIO-01`, and reports only the available quantity.

---

## Deploying to Google Cloud Run

```bash
# 1. Authenticate and select your Google Cloud project
gcloud auth login
gcloud config set project YOUR_GCP_PROJECT_ID

# 2. Deploy directly from source with WebSockets enabled
gcloud run deploy vaaniops \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --port 3000 \
  --session-affinity \
  --timeout 3600 \
  --set-env-vars NODE_ENV=production \
  --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest
```

> **Note:** `--timeout 3600` and `--session-affinity` keep long-lived Gemini Live WebSocket sessions stable on Cloud Run.

---

## Testing Checklist

- [ ] **Live Voice Connection**: Click *Start Live Voice Session*, verify WebSocket connects to `/ws/live`, and microphone noise suppression activates.
- [ ] **Read-Only Tool Grounding**: Ask for urgent Hosur tomato cases and verify `find_cases` appears in the Action Timeline with `FS-1042` and `FS-1044`.
- [ ] **Tolerant Inventory Matching**: Query `"BioControl"`, `"bio-control"`, and `"bio control kit"` and confirm all resolve to `BIO-01`.
- [ ] **Confirmation Safety Rule**: Request a reservation + visit and confirm stock/visits do **not** change until you say `"Yes"`, `"Confirm"`, `"Haan"`, or `"ஆம்"`.
- [ ] **Undo / Release Stock**: Ask to release 1 `BIO-01` kit from `FS-1042`, confirm, and verify available stock increments back up.
- [ ] **Interruption Handling**: Click **Stop & Interrupt** or say `"Stop. Do not reserve anything yet. First tell me the available quantity."` mid-speech; verify playback stops immediately and pending actions are cancelled.
- [ ] **Agricultural Safety Guardrail**: Ask for pesticide dosage in ml/litre and confirm VaaniOps refuses dosage advice and advises contacting a local agricultural extension officer.
- [ ] **Demo Mode Fallback**: Switch to **Demo Mode**, click through the Guided Demo Flow, and click **Reset Seed Data** to restore seeded records.

---

## Known Limitations

- **In-Memory Operational Store**: The seeded FPO database resets on server restart (or via **Reset Seed Data**). Production FPO deployments should back `server/store.ts` with PostgreSQL/Cloud SQL or Firestore.
- **Simulated Messaging Dispatch**: `send_confirmation` generates localized WhatsApp/SMS payloads in the dashboard audit trail rather than calling a live WhatsApp Business API gateway.
- **Browser Audio Policies**: Web Audio playback requires an explicit user gesture (such as clicking **Start Live Voice Session**) and HTTPS (or `localhost`) for microphone capture.
- **Demo Mode Speech**: Browser `SpeechRecognition` / `speechSynthesis` accents in Demo Mode depend on the host OS voice packs; **Gemini Live Audio** provides native multilingual Indian-language voice quality.
