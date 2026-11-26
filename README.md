# DRV Mobile Delivery App (React Native + Expo)

A mobile application for the **DRV Delivery Management System** built with **React Native** and **Expo SDK 58**. It connects directly to the DM3/DRV PHP backend to provide delivery riders with live GPS routing, barcode scanning, proof of delivery (POD), recipient signature capture, and offline-capable workflow.

---

## 📱 Features Included

1. **Rider Authentication**:
   - Secure sign-in matching web accounts (Account No, Username, Password).
   - Dynamic Server URL configuration (easily switch between localhost, local Wi-Fi IP, and production server).

2. **Deliveries Dashboard**:
   - Live status metrics: *Total Assigned*, *On Route*, and *Delivered*.
   - Search bar by barcode, patient name, address, or route.
   - Filter tabs (*All Stops*, *On Route*, *Delivered*).
   - Pull-to-refresh to pull newly assigned stops.

3. **Live Camera Barcode Scanner**:
   - Viewfinder with animated laser line overlay.
   - Flashlight / Torch toggle button.
   - Haptic vibration feedback on successful scan.
   - Manual barcode input fallback modal.
   - Scanned item summary card with direct link to delivery execution.

4. **Route Map & GPS Navigation**:
   - OpenStreetMap / Leaflet interactive map.
   - Numbered map markers for all stops (`1, 2, 3...`) and live rider position (`🚚`).
   - Route polyline connecting stops.
   - **Google Maps / Apple Maps** one-tap launch for turn-by-turn voice GPS navigation.

5. **Receiving & Proof of Delivery (POD)**:
   - Full delivery details (Patient name, full address, route code, notes).
   - **Step 1: Photo Proof**: Snap a delivery photo using the camera or select from the gallery with retake/clear options.
   - **Step 2: Recipient E-Signature**: Touch-optimized signature canvas with clear pad button.
   - **Step 3: Confirm & Receive**: Marks item as `DELIVERED`, records timestamps, uploads photo and signature to the server.
   - **Cancel Delivery**: Reverts item back to `PENDING` if needed.

---

## 🚀 Running the App Locally

### 1. Install Dependencies
```bash
cd drv-mobile
npm install
```

### 2. Start Expo Development Server
```bash
npx expo start
```
- Press `a` to open in Android Emulator (or connect your physical Android phone with USB debugging enabled).
- Scan the QR code with the **Expo Go** app on your phone.

> **Network Note**: When testing on a physical phone via Wi-Fi, change the Server URL on the Login screen or Profile screen to your computer's local Wi-Fi IP (e.g., `http://192.168.1.50/drv`).

---

## 📦 How to Generate the `.apk` File

### Method 1: Automated GitHub Actions + EAS Cloud Build (Recommended)

This repository includes a GitHub Actions workflow at `.github/workflows/eas-build-apk.yml` that builds the Android `.apk` using Expo Application Services (EAS) whenever code is pushed to `main` or triggered manually from the **Actions** tab.

**One-time setup:**
1. Create an Expo access token at https://expo.dev/settings/access-tokens.
2. In your GitHub repository (`Xerman09/drv_dm3system_mobile_app`), go to **Settings → Secrets and variables → Actions → New repository secret**, add a secret named `EXPO_TOKEN`, and paste your token.
3. Link the project to your Expo account once locally (so `app.json` has `extra.eas.projectId` and Android credentials are initialized):
   ```bash
   npx eas-cli login
   npx eas-cli init
   ```
   Commit and push the updated `app.json`.
4. Go to the GitHub **Actions** tab → **Build Android APK (EAS)** → **Run workflow** (with profile `preview`) or push a commit to `main`. Once finished, download the `.apk` from the EAS build link printed in the workflow logs or from your Expo dashboard.

---

### Method 2: Manual Cloud Build with EAS CLI (No Android Studio needed)

The `eas.json` file is already configured with `"buildType": "apk"` in the `preview` profile:

1. **Install EAS CLI globally** (if not already installed):
   ```bash
   npm install -g eas-cli
   ```

2. **Log in to Expo**:
   ```bash
   eas login
   ```

3. **Build the APK**:
   ```bash
   eas build -p android --profile preview
   ```
   EAS will compile the project in the cloud and give you a direct download link for the standalone `.apk` file that you can install on any Android phone!

---

### Method 2: Local APK Build (Using Android SDK & Gradle)

If you have Android Studio and the Android SDK installed on your machine:

1. **Generate the native Android folder**:
   ```bash
   npx expo prebuild --platform android
   ```

2. **Compile the Release APK with Gradle**:
   ```bash
   cd android
   ./gradlew assembleRelease
   ```
   *(On Windows PowerShell, run: `.\gradlew.bat assembleRelease`)*

3. **Locate your generated `.apk` file**:
   ```
   drv-mobile/android/app/build/outputs/apk/release/app-release.apk
   ```

---

## 🛠️ Backend API Endpoints

The mobile app communicates with the DRV backend via the following REST endpoints located in `c:\xampp\htdocs\drv\drv\api\`:

- `POST /drv/api/login.php` — Rider authentication
- `GET /drv/api/deliveries.php?rider_id={id}&acc_no={acc_no}` — Fetch assigned delivery stops
- `GET /drv/api/delivery_detail.php?barcode={barcode}` — Get patient and delivery stop info
- `POST /drv/api/scan_barcode.php` — Lookup and accept scanned barcodes
- `POST /drv/api/receive.php` — Submit proof of delivery (photo + e-signature) and mark as DELIVERED
- `POST /drv/api/cancel.php` — Revert delivery to PENDING
