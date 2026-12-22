# GramaKural — Village Complaint Management Platform

GramaKural is a bilingual (Tamil & English) civic complaint-to-resolution system designed for Tamil Nadu rural communities (`NECPS26252`). It connects villagers, Panchayat Secretaries, Field Workers, Panchayat Presidents, and Block Development Officers (BDOs) on one unified platform so every water, drainage, streetlight, road, sanitation, and public-facility issue is recorded, tracked, assigned, resolved with evidence, and verified by the citizen who reported it.

## User Review & Critical Decisions

> [!IMPORTANT]
> Your confirmed preferences from discovery shape the build below. Please also note two platform alignments for the backend database and external messaging integrations.

- **Confirmed — Sign-In & Role Switching**: One-click role switcher for rapid testing across all five roles, paired with a full sign-in experience (mobile number with OTP-ready demo verification for citizens and email/password credentials for officials, plus Google sign-in support once Cloud SQL auth is enabled).
- **Confirmed — Multi-Panchayat Tamil Nadu Sample Data**: Seeded with realistic Tamil Nadu districts, blocks, multiple Gram Panchayats, villages, wards, departments, field workers, citizens, and complaints across every lifecycle status (including overdue and escalated records), clearly labeled as demonstration data.
- **Confirmed — Advanced Capabilities Included**: Tamil and English voice-to-text input (with text-to-speech playback and manual fallback), Excel and PDF report exports from live database records, offline draft saving and idempotent sync queue with installable PWA support, and Gemini AI triage (classification suggestions, duplicate hints, repeat-fault insights, and official summaries).
- **Confirmed — Visual Identity**: Clean civic deep-green and teal portal on a light neutral canvas with high readability and generous accessibility.
- **Platform Alignment — PostgreSQL ORM**: The provisioned AI Studio Cloud SQL database runs PostgreSQL managed via **Drizzle ORM** rather than Prisma ORM. Every requested relational table, foreign key, index, unique constraint, and collision-safe sequence will be modeled faithfully in PostgreSQL with Drizzle.
- **Platform Alignment — External Messaging & Media**: In-app notifications and photo evidence uploads work end-to-end immediately (storing validated image uploads safely on the backend/object-ready layer). SMS, WhatsApp, voice-call, and external email gateways are built as clean provider adapter interfaces marked as *pending external setup* — the interface will never show fake SMS or WhatsApp delivery success.

---

## 1. Overview & Core Concept

- **What It Does**: Manages the complete civic complaint lifecycle:
  `REGISTERED → UNDER_REVIEW → ASSIGNED → IN_PROGRESS → RESOLVED_PENDING_CONFIRMATION → CLOSED`
  alongside controlled branches for `REJECTED` (mandatory reason), `ESCALATED` (levels 0–3), and `REOPENED` (when a citizen rejects completion evidence). Every submission generates a collision-safe, database-backed ID in the format `GK-YYYY-000001`.
- **Target Audience / Personas**:
  1. **Citizen / Villager**: Mobile-first, elderly-friendly Tamil/English interface for filing photo/GPS/voice complaints, tracking timelines, receiving updates, confirming or reopening repairs, and rating service.
  2. **Panchayat Secretary / Administrator**: Full operational workspace scoped to assigned Panchayats for verifying complaints, detecting duplicates, configuring categories/SLAs/wards, assigning and reassigning workers, monitoring escalations, and exporting reports.
  3. **Field Worker**: Mobile-friendly task queue to accept jobs, navigate to GPS pins, upload before/after photos, add remarks, and submit work for verification (cannot delete or directly close complaints).
  4. **Panchayat President**: Oversight view for Panchayat performance, overdue/escalated cases, Secretary/worker metrics, recurring issues, and escalation remarks/instructions without silently altering original records.
  5. **BDO / District Officer**: Multi-Panchayat monitoring dashboard comparing resolution performance, department throughput, repeat fault hotspots, escalated cases, and consolidated Excel/PDF reports within assigned blocks/districts.
- **Key Value**: Eliminates lost paper complaints and unverified closures by enforcing immutable audit history, non-resetting escalation timers, photo evidence before closure, and citizen-confirmed resolution.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Zero-State Entry & Sign-In**: Clean civic portal screen featuring the GramaKural brand mark, Tamil/English language toggle, public complaint ID lookup (`GK-2026-000001`), full login/register form (citizen mobile + OTP-ready demo code or official credentials), and a clearly marked Demo Access panel offering one-click switching between all five roles.
2. **Citizen Complaint Registration (including Voice & Offline)**: Touch-friendly guided form with category/subcategory cards, Tamil/English description box with microphone dictation (Web Speech API) and text-to-speech readout, photo upload with preview, GPS capture (plus interactive Leaflet map pin picker and manual landmark fallback), and Panchayat/village/ward selectors. If offline, the draft queues locally with an idempotency key and clear *Queued locally — awaiting server ID* status until synced.
3. **Secretary Verification & Smart Assignment**: Queue table and card views with multi-faceted filtering (ID, category, village, ward, department, priority, status, date range, worker). Clicking a complaint opens the detail view showing citizen photos, map pin, optional AI classification/summary and duplicate hints, and an assignment control recommending the least-loaded worker in the mapped department.
4. **Field Worker Execution & Evidence Upload**: Worker opens an assigned task, accepts it, marks it `IN_PROGRESS`, uploads progress and after-work photos, enters completion remarks, and submits it to `RESOLVED_PENDING_CONFIRMATION`.
5. **Citizen Verification, Closure & Reopen Loop**: Citizen receives an in-app notification, inspects before/after photographs side by side, and either confirms closure (with star rating and feedback) or rejects resolution with a mandatory reason to move the complaint to `REOPENED` and notify the Secretary and worker.
6. **Oversight, Escalation & Reporting (President & BDO)**: Dashboards visualize overdue/escalated queues, Panchayat-to-Panchayat comparisons, category/department/village distributions, interactive complaint hotspot maps, escalation remarks threads, and one-click Excel (`.xlsx`) and PDF (`.pdf`) exports.

### Visual Identity & Theme

- **Aesthetic Direction**: Trustworthy, sunlit modern civic technology — calm, legible, and free of visual clutter so both rural citizens on entry-level phones and district officers on wide desktops feel confident.
- **Color Palette & Mood (60-30-10 Discipline)**:
  - **60% Neutral Canvas**: Soft cool-neutral light background (`#F4F7F5` / `--background`) with crisp white surfaces (`#FFFFFF` / `--card`).
  - **30% Structural Surfaces**: Subtle hairline borders (`#DCE5E0` / `--border`), muted slate-green body text (`#334841`), and high-contrast ink headings (`#12231E`, meeting WCAG AA/AAA).
  - **10% Accent Budget**: Deep Civic Green (`#145A3E` / `--primary`) for primary actions, active navigation, and brand identity, complemented by Secondary Teal (`#0E7478` / `--accent`) for interactive highlights and charts.
  - **Semantic Data Colors (always paired with explicit text labels/icons)**: Green (`#15803D`) resolved/closed, Amber (`#B45309`) approaching SLA/in-progress/pending confirmation, Crimson (`#B91C1C`) critical/overdue/escalated/reopened.
- **Typography & Hierarchy**:
  - **Display & Headings**: `Plus Jakarta Sans` (SemiBold/Bold, balanced headlines to prevent orphan words).
  - **Body & Bilingual Script**: `Public Sans` paired with `Noto Sans Tamil` fallback so Tamil glyphs render sharply at equal visual scale and line height.
  - **IDs, Metrics & Timestamps**: `JetBrains Mono` / tabular numerals (`tabular-nums`) for complaint IDs (`GK-2026-000001`), counts, SLA countdowns, and report tables.
- **Component Styling & Restraint**:
  - **Zero-Pill Metadata**: Dates, categories, wards, and complaint metadata render as quiet unboxed inline text separated by `·` rather than wrapped in candy-colored pill badges. Status indicators pair concise semantic text labels with crisp icons.
  - **Single-Elevation Depth**: Flat bordered surfaces with hairline borders and generous whitespace — never nested cards within cards and no thick colored left accent bars.
  - **Desktop & Mobile Layouts**: Officials use a persistent `256px` sidebar + clean top bar (breadcrumbs, language toggle, notification trigger, profile/role switch). Citizens and Field Workers get a mobile-first layout with `44px+` touch targets, a fixed bottom navigation bar (kept within the 15% mobile sticky cap), and clean multi-column expansion on desktop.
  - **Motion & States**: Subtle compositor-only transitions (`<= 200ms`) for tabs, drawers, and dialogs; skeleton loaders, informative empty states, error banners, and non-blocking toast confirmations for every async action.

---

## 3. Key Product Decisions & Trade-Offs

- **Relational Database & ORM (`PostgreSQL` + `Drizzle ORM`)**:
  - *Chosen Approach*: Provision Cloud SQL for PostgreSQL and define all 23 relational entities using Drizzle ORM with explicit `.ts` module imports, indexes, foreign keys, and an atomic sequence generator for `GK-YYYY-000001`.
  - *Why*: Matches the AI Studio PostgreSQL runtime cleanly with zero cold-start overhead, strict relational integrity, Panchayat-level query isolation, and real analytical aggregations.
  - *Alternatives Considered*: Prisma ORM (not used in AI Studio Cloud SQL provisioning) and `localStorage`-only storage (violates persistence and multi-role workflow requirements).
- **Hybrid Authentication & Demo Access**:
  - *Chosen Approach*: Full backend authentication (password hashing with `scrypt`/salt, signed server-side JWT/HTTP-only or Bearer sessions, OTP-ready citizen mobile login with transparent demo code display, plus Firebase Auth integration when configured) combined with a one-click five-role Demo Switcher.
  - *Why*: Lets evaluators immediately inspect every role without leaving hard-coded passwords in frontend code, while keeping real server-side RBAC and Panchayat data isolation enforced on every API route.
- **AI-Assisted Triage via Server-Side Gemini**:
  - *Chosen Approach*: Express API routes calling `@google/genai` (`ai.interactions.create`, model `gemini-helium`, `store: false`) with structured JSON schemas for category/subcategory/priority suggestions, duplicate-complaint similarity review, repeat-fault insights, and official summaries.
  - *Why*: Fast, multilingual (handles Tamil and English input well), keeps credentials server-side, never blocks complaint submission if unavailable, and enforces human-in-the-loop review (never auto-rejects or auto-merges complaints).
- **Honest Notification & File Storage Architecture**:
  - *Chosen Approach*: Real persistent in-app notifications paired with modular provider adapter interfaces for SMS, WhatsApp, voice calls, and email (clearly marked as awaiting provider credentials in the admin Notification Settings view). Complaint and evidence photographs validate MIME type and file size on the server and persist cleanly so before/after comparisons always render without external Cloudinary keys.
  - *Why*: Keeps the core complaint-to-resolution loop 100% functional out of the box without faking external delivery status.
- **Offline Drafts & PWA Strategy**:
  - *Chosen Approach*: `vite-plugin-pwa` with Web App Manifest, install button inside the UI, connectivity indicator, and an `IndexedDB`/`localStorage` draft & submission queue keyed by client-generated UUID idempotency keys that syncs to the server and reconciles against the server's `device_sync_queue` table.
  - *Why*: Rural connectivity is intermittent; idempotency keys prevent duplicate complaints on flaky networks while refusing to fabricate official `GK-` IDs before server confirmation.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                   Browser / Installable PWA (React + TS)                   │
│  ┌──────────────────┐  ┌───────────────────┐  ┌─────────────────────────┐  │
│  │  i18n (EN / TA)  │  │  Auth & Role Ctx  │  │  Offline Draft & Sync   │  │
│  │  Voice STT / TTS │  │  5 Role Portals   │  │  Queue (Idempotency)    │  │
│  └────────┬─────────┘  └─────────┬─────────┘  └────────────┬────────────┘  │
│           │                      │                         │               │
│  ┌────────┴──────────────────────┴─────────────────────────┴────────────┐  │
│  │ Role Views: Citizen · Secretary · Field Worker · President · BDO     │  │
│  │ Shared Modules: Complaint Form · Detail & Timeline · Leaflet Map ·   │  │
│  │ Recharts Analytics · Escalation Console · Admin Masters · Reports    │  │
│  └──────────────────────────────────┬───────────────────────────────────┘  │
└─────────────────────────────────────┼──────────────────────────────────────┘
                                      │ HTTPS / REST JSON (+ Auth Bearer)
┌─────────────────────────────────────▼──────────────────────────────────────┐
│              Node.js + Express Backend (TypeScript, Port 3000)             │
│  ┌──────────────────┐  ┌───────────────────┐  ┌─────────────────────────┐  │
│  │  Auth & RBAC     │  │  Lifecycle State  │  │  SLA & Escalation       │  │
│  │  Geo Isolation   │  │  Machine Service  │  │  Engine (Deduplicated)  │  │
│  └────────┬─────────┘  └─────────┬─────────┘  └────────────┬────────────┘  │
│  ┌────────┴─────────┐  ┌─────────┴─────────┐  ┌────────────┴────────────┐  │
│  │  AI Service      │  │  Notifications    │  │  Export Engine          │  │
│  │  (Gemini Helium) │  │  In-App + Adapters│  │  (Excel .xlsx & PDF)    │  │
│  └────────┬─────────┘  └─────────┬─────────┘  └────────────┬────────────┘  │
└───────────┼──────────────────────┼─────────────────────────┼───────────────┘
            │                      │                         │
            ▼                      ▼                         ▼
┌────────────────────┐  ┌────────────────────┐  ┌───────────────────────────┐
│ Gemini API Server  │  │ SMS/WA/Voice Stubs │  │ Cloud SQL PostgreSQL      │
│ (Triage, Summary,  │  │ (Marked Pending    │  │ (23 Normalized Tables via │
│  Duplicate Hints)  │  │  External Setup)   │  │  Drizzle ORM + Seq IDs)   │
└────────────────────┘  └────────────────────┘  └───────────────────────────┘
```

### Data Model & State (23 PostgreSQL Tables)

- **Identity & Geography**: `users`, `citizens`, `staff` (role + assigned district/block/Panchayat scope), `districts`, `blocks`, `panchayats`, `villages`, `wards`.
- **Master Configuration**: `departments` (6 civic departments mapped to supported categories), `categories` (7 parent categories + all 24 subcategories with bilingual EN/TA labels), `service_level_rules` (configurable targets per category & priority: Critical immediate, High 24h, Medium 48h, Low 72h, working-hour settings).
- **Complaint Core & Audit**: `complaints` (with unique `GK-YYYY-000001` generated from a database-backed `complaint_counters` sequence, GPS coordinates, landmark, description, priority, SLA deadline, escalation level, idempotency key, soft-delete flag), `complaint_media` (citizen submission, progress, and after-work photos), `assignments` (append-only historical records with reassignment reasons), `complaint_history` (immutable lifecycle transition log), `work_updates`, `resolution_evidence`, `citizen_feedback` (ratings, confirmation/reopen cycles).
- **Governance, Intelligence & Reliability**: `escalations` (unique constraint per complaint + level to prevent duplicates, non-resetting from original deadline), `notifications` (in-app queue + channel metadata), `duplicate_links` (AI-flagged or Secretary-linked pairs for review without merging/deleting), `audit_logs` (sensitive actions), `device_sync_queue` (idempotent offline submission reconciliation).

### Interactive Component & State Mapping

- **Auth & Role Switcher**: Authenticates via `/api/auth/login`, `/api/auth/register`, `/api/auth/verify-otp`, `/api/auth/demo-switch`, `/api/auth/logout`, and `/api/auth/me`. Hydrates scoped navigation so users only ever see modules authorized for their role and geographical boundary.
- **Complaint Submission Flow**: Client validates fields, converts/compresses selected photos, captures browser GPS or Leaflet pin coordinates, optionally invokes `/api/ai/classify` to pre-fill category/priority suggestions (never mandatory), and submits to `/api/complaints` with a UUID idempotency key. When offline, stores the payload in the local queue and triggers auto-sync with visible retry controls upon reconnection.
- **Complaint Detail & State-Transition Controls**: Driven by a strict backend state machine (`PATCH /api/complaints/:id/status`, `/api/assignments`, `/api/workers/tasks/:id/*`, `/api/resolutions/:complaintId/*`, `/api/complaints/:id/reopen`). Invalid transitions return `409 Conflict` with clear feedback. Every valid action appends `complaint_history`, emits targeted `notifications`, and records `audit_logs`.
- **SLA & Escalation Engine**: Calculates deadlines server-side upon registration using `service_level_rules`. A backend evaluation job (plus manual "Run Escalation Check" trigger for authorized admins/testing) identifies approaching/overdue cases, marks overdue status, escalates cleanly through `Level 0 (Worker) → Level 1 (Secretary) → Level 2 (President) → Level 3 (BDO)` without resetting timers on reassignment, and logs remarks via `/api/escalations/:id/remarks`.
- **Analytics, Map & Exports**: Recharts visualizations (category, monthly trend, department, village, pending vs. resolved, Panchayat comparison) and Leaflet/OpenStreetMap clustering/pin view respond live to date-range (`Today`, `7d`, `30d`, `Monthly`, `Custom`) and geography filters. Excel (`.xlsx`) and PDF (`.pdf`) exports stream formatted summaries and rows generated directly from live PostgreSQL queries.
- **Master Data Administration**: Secretary/admin interface for managing categories, subcategories, departments, service-level targets, villages, wards, and field worker accounts with inline validation and soft-delete protection.
