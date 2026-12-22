# Building a Branded Android APK with Capacitor (No Play Store Needed)

SwiftDesk is pre-configured with `frontend/capacitor.config.json`.
Restaurants on the **Growth (Mid Plan)** or **Pro** plan automatically get:
1. **Instant Branded Web App Install** (`Install Your App Now` with their own restaurant name & uploaded logo via `/api/public/app-manifest/:qrToken`).
2. **Direct Branded Android APK Download** once you compile their `.apk` and paste the URL in **Super Admin → Restaurants → APK**.

## Quick Steps to Build a Branded APK

```bash
cd frontend
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
```

For each restaurant requesting a custom branded APK:
1. Update `appId` (e.g. `in.swiftdesk.trialresto`) and `appName` (e.g. `Trial Restro`) in `capacitor.config.json`.
2. Replace `android/app/src/main/res/mipmap-*/ic_launcher*.png` with the restaurant's uploaded logo (use `@capacitor/assets` or Android Studio Image Asset tool).
3. Build and sync:
```bash
npm run build
npx cap sync android
```
4. Build the installable `.apk` in Android Studio (**Build → Build Bundle(s) / APK(s) → Build APK(s)**) or Gradle:
```bash
cd android && ./gradlew assembleRelease
```
5. Host the generated `.apk` file (GitHub Releases, Cloudflare R2, S3, or Drive direct link) and paste the URL into **Super Admin → Restaurants → APK**.
6. Immediately, the restaurant owner sees a green **"Download Android APK"** button right inside **"Install Your App Now"**!
