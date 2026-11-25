# DRV Logistics & Medical Delivery Ecosystem — Portfolio & LinkedIn Showcase Kit

> **Full-Stack Mobile & Web Logistics Platform** combining a cross-platform React Native (Expo) Rider Application (`drv-mobile`) with a hardened PHP/MySQL Enterprise Dispatch, EMR, SWO, and Proof-of-Delivery Backend (`drv`).

---

## 1. Comprehensive Screenshot Gallery (All Core Modules)

All screenshots were captured in a clean `390 × 844` mobile viewport against the live DRV Mobile web preview build.

| # | Module / Screen | Preview | Key Capabilities Highlighted |
| :-: | :--- | :---: | :--- |
| **01** | **Authentication & Multi-Tenant Sign-In** | ![Login Screen](./portfolio_assets/01_login.png) | Account-scoped multi-tenant login (`Account No`, `Rider ID`, `Password`), device remember toggle (excluding passwords from persistent storage), and 256-bit SSL gateway verification. |
| **02** | **Executive Deliveries Dashboard** | ![Deliveries Dashboard](./portfolio_assets/02_dashboard.png) | Collapsible animated KPI summary cards (`Assigned`, `Active`, `Delivered` + live `67%` completion badge), header **Rider Pro Capsule** (`Lv.2 \| 4d`), instant search, status chips, and route-sequenced stop cards. |
| **03** | **Gamification: Rider Pro Hub Modal** | ![Rider Pro Hub](./portfolio_assets/03_rider_pro_hub.png) | 6-tier courier progression (*Rookie Courier* → *Elite Legend*), XP progress bar (`380 XP Total`), daily streak tracker (`4d Streak`), live **Daily Quests**, and a 6-badge **Driver Badges** trophy shelf. |
| **04** | **Delivery History & Audit Reports** | ![History & Reports](./portfolio_assets/04_history_reports.png) | 2×2 executive KPI grid (`Total Records`, `Completed` + rate pill, `In Progress`, `Proof Captured`), dynamic SQL timeframe filters (`All Time`, `Today`, `Yesterday`, `This Week`, `This Month`), status segments, and full-text search. |
| **05** | **Proof of Delivery (POD) Inspector Modal** | ![POD Viewer Modal](./portfolio_assets/05_pod_viewer_modal.png) | Bottom-sheet compliance audit modal displaying recipient contact & address, dispatch timestamps, captured digital customer signature, and high-resolution drop-off photo proof. |
| **06** | **Barcode Scanner & Manual Lookup** | ![Barcode Scanner](./portfolio_assets/06_barcode_scanner.png) | Camera-integrated barcode scanner with animated laser scan-line, web preview sample codes, and manual barcode entry modal wired directly to `/api/scan_barcode.php`. |
| **07** | **Turn-by-Turn OSRM Route Map (Light)** | ![Route Map Light](./portfolio_assets/07_route_map.png) | Real road-network driving geometry via **OSRM** (`126 min · 101.5 mi`), CartoDB Voyager cartography, numbered stop markers, and an interactive bottom-sheet stop carousel with one-tap navigation. |
| **08** | **Receiving & POD Capture Workflow** | ![Receiving POD Capture](./portfolio_assets/08_receiving_pod_capture.png) | Structured two-step Proof of Delivery workflow: **Step 1** Camera/Gallery drop-off photo upload + **Step 2** Embedded HTML5 Canvas digital signature pad, route/driver metadata, and automatic XP award trigger. |
| **09** | **Rider Profile & Account Hub** | ![Profile Screen](./portfolio_assets/09_profile_settings.png) | Active session summary, inline **Rider Pro Status** card with quick link to the full hub, direct **Delivery History & Reports** entry point, and appearance controls. |
| **10** | **Luxury Theme Engine & Rider Telemetry** | ![Theme Engine](./portfolio_assets/10_profile_theme_engine.png) | Dual-mode Light/Dark switcher + **6 Luxury Color Presets** (*Onyx*, *Sapphire*, *Emerald*, *Amethyst*, *Amber*, *Crimson*) persisted via `AsyncStorage`, plus verified Rider ID, Account, and API Gateway status. |
| **11** | **Dark Obsidian Mode — Dashboard** | ![Dark Mode Dashboard](./portfolio_assets/11_dark_mode_dashboard.png) | High-contrast Dark Obsidian semantic token palette with adaptive monochrome Onyx primary accents, crisp card elevation borders, and distraction-free night-shift readability. |
| **12** | **Dark Obsidian Mode — OSRM Route Map** | ![Dark Mode Route Map](./portfolio_assets/12_dark_mode_route_map.png) | CartoDB **Dark Matter** obsidian map tiles paired with a high-visibility glowing sky-blue OSRM driving polyline (`126 min · 101.5 mi`) for low-glare evening dispatch navigation. |

---

## 2. Complete System Module Inventory (Mobile + Backend + Web Portal)

Rather than a single-purpose tracker, **DRV** is a complete 18-module healthcare & commercial logistics suite spanning mobile field operations, REST API services, and enterprise back-office administration:

### A. Mobile Application Modules (`drv-mobile` — React Native & Expo)
1. **Authentication & Multi-Tenant Session Manager** (`LoginScreen.js`, `AuthContext.js`) — Account-scoped authentication, secure `AsyncStorage` session handling (strictly excluding passwords), and configurable API gateway routing.
2. **Executive Deliveries Dashboard** (`DashboardScreen.js`) — Animated scroll-collapsing KPI cards, real-time filtering (`All`, `Active`, `Done`), search, route-ordered stop cards, `tel:` call links, and direct map jump actions.
3. **Gamification Engine ("Rider Pro Hub")** (`GamificationContext.js`, `RiderProModal.js`, `CelebrationModal.js`) — 6 progression levels, dynamic XP engine (`+100` base, `+50` priority route, `+25` signature, `+25` photo), daily streaks, quests, achievement badges, and animated celebration modals.
4. **Delivery History & Audit Reports** (`HistoryScreen.js`) — Real-time aggregated KPIs (`Total`, `Completed`, `In Progress`, `Proof Captured`), timeframe/status filtering, and instant search across historical dispatches.
5. **Proof of Delivery (POD) Inspector** (`PodViewerModal.js`) — Verifiable audit viewer for signatures, drop-off photographs, timestamps, notes, and Google Maps coordinate deep-links.
6. **Barcode Scanner & Lookup** (`ScanScreen.js`) — Live camera barcode scanning with animated scan-line, web preview simulator, and manual barcode entry.
7. **Turn-by-Turn Road Routing & Cartography** (`RouteMapScreen.js`) — OSRM driving geometry, adaptive Light (Voyager) & Dark (Dark Matter) CartoDB tiles, ETA/mileage telemetry, and swipeable stop carousel.
8. **Receiving & POD Capture** (`ReceivingScreen.js`) — Dual-proof capture (camera/gallery photo + interactive signature canvas), delivery cancellation, and instant gamification sync.
9. **Profile & Luxury Theme Engine** (`ProfileScreen.js`, `ThemeContext.js`) — 6 color presets, Dark/Light semantic token system, persistent user preferences, and session/gateway diagnostics.

### B. REST API Gateway Modules (`drv/api/` — PHP 8 & MySQL)
10. **Authentication & Session API** (`login.php`, `cors.php`) — `password_verify()` hash verification, multi-tenant business status checks, and hardened HTTP security headers.
11. **Dispatch & Route APIs** (`deliveries.php`, `delivery_detail.php`, `scan_barcode.php`) — Parameterized prepared-statement queries for assigned stops, single-stop inspection, and barcode lookup.
12. **POD Submission & Cancellation APIs** (`receive.php`, `cancel.php`) — Base64/multipart image & signature ingestion with extension whitelisting, binary `getimagesize()` header checks, path-traversal sanitization, and 10MB/2MB payload limits.
13. **Historical Analytics & Reporting API** (`history.php`) — Dynamic SQL timeframe & status filter engine with server-side MySQL KPI aggregation and completion rate computation.

### C. Enterprise Web Portal & Back-Office Modules (`drv/` — PHP, MySQL, Bootstrap/JS)
14. **Web Dispatch & Delivery Console** (`delivery/dashboard.php`, `for_delivery.php`, `receiving.php`, `route_map_v3.php`, `new_route_map.php`, `nominatim_proxy.php`) — Dispatcher routing, geocoding proxy, and live fleet monitoring.
15. **Service Work Orders (SWO)** (`swo/dashboard.php`, `swo_list.php`, `swo_posting.php`, `modules/swo/`) — End-to-end work order intake, assignment, and posting.
16. **EMR, Patients, Doctors & Procedures** (`modules/emr/`, `modules/patients/`, `modules/procedures/`, `classes/PatientManager.php`, `DoctorManager.php`) — Healthcare recipient records, prescribing physicians, insurance, and procedure tracking.
17. **Inventory, Bundles & Complaints** (`modules/inventory/`, `modules/complaint/`, `modules/delivery/getBundleItems.php`) — Equipment bundle assembly, stock management, and customer complaint ticket workflows.
18. **File Management, PDF Generation & Multi-Tenant Admin** (`modules/file_management/`, `pdf_template/`, `report/dashboard.php`, `setting/change_appearance.php`, `classes/AccountManager.php`, `BusinessManager.php`, `Logger.php`) — Automated PDF delivery receipts, executive reporting, activity logging, and per-tenant branding.

---

## 3. LinkedIn Post Variants

### Option 1: Visual Product Showcase (For Recruiters & Network)

> 🚚 **Just wrapped up a major milestone on DRV Mobile — a full-stack Medical & Commercial Delivery Platform!**
>
> Last-mile logistics apps are often clunky, slow, and frustrating for drivers in the field. I built **DRV Mobile** (React Native / Expo + PHP/MySQL) to give couriers an Apple-grade mobile experience while giving dispatchers airtight, auditable Proof of Delivery.
>
> ✨ **What's inside the app:**
> 📦 **Executive Deliveries Dashboard** — Scroll-collapsing KPI cards, live completion metrics, and route-sequenced stop cards.
> 🗺️ **Turn-by-Turn OSRM Road Routing** — Real driving geometry (not straight lines!), live ETA/mileage, and adaptive **Dark Obsidian Cartography** for night shifts.
> 📸 **Verifiable Proof of Delivery (POD)** — Drop-off photo capture + embedded digital signature pad + interactive **POD Audit Inspector Modal**.
> 🏆 **"Rider Pro Hub" Gamification** — 6 progression tiers, XP rewards, daily streaks, quests, and unlockable achievement badges to keep drivers engaged.
> 📊 **Delivery History & Reports** — Real-time KPI aggregations with dynamic timeframe (`Today`, `This Week`, `This Month`) and status filtering.
> 🎨 **Luxury Theme Engine** — Instant Dark/Light mode + 6 curated accent presets (*Onyx*, *Sapphire*, *Emerald*, *Amethyst*, *Amber*, *Crimson*).
>
> Swipe through the screenshots below to see all 12 screens in action! 👇
>
> What feature do you think matters most in field-service mobile apps — offline resilience, route UX, or driver gamification? Let me know in the comments!
>
> #ReactNative #Expo #FullStackDevelopment #MobileAppDevelopment #LogisticsTech #PHP #MySQL #UIUXDesign #SoftwareEngineering #Portfolio

---

### Option 2: Engineering Deep Dive (Technical Architecture & Problem Solving)

> ⚙️ **Engineering Deep Dive: Building a Cross-Platform Logistics & Proof-of-Delivery Ecosystem (React Native + Expo + PHP/MySQL)**
>
> Scaling a field-delivery app across iOS, Android, and Web preview while integrating with an enterprise healthcare/logistics PHP backend (`drv`) surfaced some genuinely interesting engineering challenges. Here's how I architected **DRV Mobile** and solved the toughest edge cases:
>
> **1. Real Driving Geometry Over Straight-Line Approximations**
> Rather than drawing misleading Euclidean lines between delivery pins, `RouteMapScreen` queries the OSRM `/route/v1/driving/` engine to render actual road-network polylines with live ETA and mileage telemetry. On web and mobile, it pairs with CartoDB's Voyager (Light) and Dark Matter (Obsidian) tile layers for adaptive day/night contrast.
>
> **2. Security Hardening on POD Media Ingestion (`receive.php`)**
> Proof-of-delivery endpoints are prime targets for arbitrary file upload and path traversal attacks. On the PHP backend, I enforced:
> • Strict extension whitelisting (`jpg`, `jpeg`, `png`, `webp`) + binary header verification via `getimagesize()`
> • Regex sanitization on dynamic tenant & barcode directory segments
> • Payload guardrails (10MB cap on photos, 2MB cap on base64 signatures)
> • 100% parameterized `mysqli` prepared statements (`bind_param`) across every API endpoint
> • `password_verify()` hashing + strict exclusion of passwords from client-side `AsyncStorage`
>
> **3. Cross-Platform React Native Web Stability & Adaptive Contrast**
> Shipping the exact same codebase to native mobile and web preview exposed subtle platform gaps:
> • Replaced undefined `Easing.sine` with `Easing.inOut(Easing.ease)` and guarded `useNativeDriver: Platform.OS !== 'web'`
> • Added web fallback URLs and `.catch()` guards around `Linking.canOpenURL()` for external turn-by-turn navigation and `tel:` dialers
> • Built a semantic token Theme Engine (`ThemeContext`) that dynamically inverts monochrome `Onyx` primary tokens (`#09090b` → `#f4f4f5`) and switches route polylines to high-contrast sky-blue (`#38bdf8`) in Dark Mode so active controls never disappear on dark surfaces.
>
> **4. Server-Side KPI Aggregation with Resilient Client Fallbacks**
> The `history.php` endpoint computes total dispatches, completion rates, and proof-captured counts directly in MySQL using dynamic parameterized `WHERE` clauses (`America/Chicago` timezone-normalized), while `HistoryScreen.js` maintains client-side fallback derivation so KPI cards never render blank during rolling backend deployments.
>
> Full architecture diagram, module breakdown, and screenshots are in the portfolio case study. Happy to chat architecture with anyone building field-ops or cross-platform React Native apps!
>
> #SoftwareArchitecture #ReactNative #Expo #PHP #MySQL #AppSecurity #GIS #OSRM #FullStackEngineer #SystemDesign

---

## 4. Web Portfolio Case Study

### Executive Summary
**DRV** is a full-stack, multi-tenant medical and commercial delivery ecosystem designed to bridge back-office dispatch operations with real-time field execution. Built with a **React Native (Expo)** cross-platform mobile client (`drv-mobile`) and a hardened **PHP 8 / MySQL** REST API & enterprise web platform (`drv`), the system replaces paper manifests and disconnected tracking tools with an auditable, gamified, and visually refined logistics workflow.

### Problem & Solution
- **The Problem**: Field couriers handling sensitive medical equipment and priority deliveries frequently rely on fragmented workflows — paper delivery slips, manual phone calls, external mapping apps, and unverified drop-offs. This leads to lost proof-of-delivery records, inefficient routing, low driver engagement, and compliance risks during audits.
- **The Solution**: DRV unifies the entire delivery lifecycle inside a single responsive mobile app synchronized with the enterprise web portal:
  - **Dispatch & Routing**: Real-time stop lists with OSRM road-network routing and interactive stop carousels.
  - **Verification & Compliance**: Mandatory dual-proof capture (drop-off photo + digital signature) stored securely on the backend and immediately inspectable via the **POD Viewer Modal** and **Delivery History** audit logs.
  - **Driver Retention**: The **Rider Pro Hub** gamifies daily dispatch milestones with XP, streaks, quests, and badges, transforming routine compliance (capturing signatures and photos) into rewarding progression.

### Tech Stack
| Layer | Technologies |
| :--- | :--- |
| **Mobile & Web Preview Client** | React Native `0.88`, Expo `~58`, React `19`, React Navigation (Native Stack + Bottom Tabs), `react-native-web`, `AsyncStorage`, `expo-camera`, `expo-image-picker`, `expo-location`, `expo-haptics`, `@expo/vector-icons` |
| **Mapping & GIS** | OSRM Driving Route API (`/route/v1/driving/`), CartoDB Voyager & Dark Matter Tiles, Nominatim Geocoding Proxy, WebView/Leaflet Map Bridge |
| **Backend API & Web Portal** | PHP 8 (Strict Types, OOP Managers & Controllers), MySQL / `mysqli` Prepared Statements, Composer, PDF Generation Templates |
| **Security & Hardening** | `password_verify()`, Binary Image Header Inspection (`getimagesize()`), Regex Path-Traversal Sanitization, Payload Size Guardrails, HTTP Security Headers (`X-Content-Type-Options`, `X-Frame-Options`, `X-XSS-Protection`, `Referrer-Policy`) |

### System Architecture Flowchart

```mermaid
flowchart TD
    subgraph Client["DRV Mobile Client (React Native / Expo — iOS, Android & Web)"]
        Login["LoginScreen & AuthContext"]
        Dash["DashboardScreen (KPIs & Stops)"]
        Gamify["GamificationContext (Rider Pro Hub & Celebration)"]
        Hist["HistoryScreen & PodViewerModal"]
        Scan["ScanScreen (Barcode & Manual Lookup)"]
        Map["RouteMapScreen (OSRM + CartoDB Tiles)"]
        Recv["ReceivingScreen (Photo + Signature Pad)"]
        Prof["ProfileScreen & ThemeContext (6 Presets + Dark/Light)"]
    end

    subgraph External["External GIS & Mapping Services"]
        OSRM["OSRM Routing Engine (Road Geometry & ETA)"]
        Carto["CartoDB Raster Tiles (Voyager / Dark Matter)"]
    end

    subgraph API["DRV REST API Gateway (PHP 8 + Security Headers)"]
        ApiLogin["/api/login.php"]
        ApiDel["/api/deliveries.php & delivery_detail.php"]
        ApiHist["/api/history.php (Dynamic SQL KPIs)"]
        ApiScan["/api/scan_barcode.php"]
        ApiRecv["/api/receive.php & cancel.php (POD Validation)"]
    end

    subgraph Backend["Enterprise Web Portal & Data Layer (PHP / MySQL)"]
        WebPortal["Web Admin (Dispatch, SWO, EMR, Inventory, Complaints, Reports)"]
        DB[("MySQL Multi-Tenant Database")]
        Uploads[("Sanitized POD Media Storage (Photos & Signatures)")]
    end

    Login --> ApiLogin
    Dash --> ApiDel
    Dash --> Gamify
    Hist --> ApiHist
    Scan --> ApiScan
    Map --> OSRM
    Map --> Carto
    Map --> ApiDel
    Recv --> ApiRecv
    Recv --> Gamify
    Prof --> ThemeContext["AsyncStorage Preferences"]

    ApiLogin --> DB
    ApiDel --> DB
    ApiHist --> DB
    ApiScan --> DB
    ApiRecv --> DB
    ApiRecv --> Uploads
    WebPortal --> DB
    WebPortal --> Uploads
```

### Key Engineering Challenges & Solutions

| Engineering Challenge | Root Cause | Implemented Solution |
| :--- | :--- | :--- |
| **Securing POD Photo & Signature Uploads Against RCE & Path Traversal** | Base64 and multipart file uploads from mobile clients can carry spoofed extensions, oversized payloads, or `../` path sequences. | Enforced strict extension whitelisting (`jpg`, `jpeg`, `png`, `webp`), binary image validation via `@getimagesize()`, regex path sanitization on `acc_no` and `barcode`, and hard payload caps (10MB photo / 2MB signature) in `drv/api/receive.php`. |
| **Cross-Platform Animation & Linking Crashes on Web Preview** | `ScanScreen` referenced an undefined `Easing.sine` helper and `RouteMapScreen` used `Platform.select` without a `web` key, causing `Linking.canOpenURL(undefined)` rejections. | Standardized animations to `Easing.inOut(Easing.ease)` with `useNativeDriver: Platform.OS !== 'web'`, added web fallback navigation URLs, and wrapped all `Linking` calls (`tel:`, maps) in `.catch()` handlers. |
| **Dark Mode Monochrome Contrast Failure (`Onyx` Accent)** | Using the `Onyx` (`#09090b`) accent in Dark Mode rendered active tab icons, badges, and polylines nearly invisible against `#0c0d10` dark surfaces. | Enhanced `ThemeContext.js` to dynamically invert `Onyx` dark-mode tokens (`primary: '#f4f4f5'`, `textOnPrimary: '#09090b'`) and elevate the dark map route polyline to `#38bdf8` sky-blue for high legibility on CartoDB Dark Matter tiles. |
| **Rolling Backend Compatibility for Aggregated History KPIs** | When the client added the 4th KPI card (`Proof Captured`), older API deployments omitting `summary.total_with_proof` rendered a blank metric. | Added a resilient client-side fallback in `HistoryScreen.js` that derives `total_with_proof` from `has_photo` / `has_signature` / media URLs whenever the backend summary omits the field. |
| **Gamification State Drift After Delivery Completion** | `recordDelivery()` persisted `nextStreak` to `AsyncStorage` but did not update React state, requiring an app restart to reflect streak increments. | Added immediate `setStreak(nextStreak)` synchronization in `GamificationContext.js` and normalized priority-route detection across both `delivery.route` and `delivery.route_type` in `ReceivingScreen.js`. |
| **Receiving Form Header Overlap & Visual Hierarchy** | Negative top margin (`marginTop: -8`) on `cardDesc` caused the subtitle to collide vertically with the uppercase `PROOF OF DELIVERY` header. | Corrected vertical spacing (`marginTop: 4`) in `ReceivingScreen.js` to restore crisp typographic separation across mobile and web viewports. |
