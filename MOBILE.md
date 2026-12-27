# MIZERO mobile apps (Android and iOS)

The apps are your React website packaged with Capacitor. They talk to the same backend
(`https://mizero-backend.onrender.com/api`, set in `frontend/vite.config.js`).
Package / bundle ID: `com.mizero.app` (permanent once you upload to a store).

## 0. Before anything: deploy the backend changes
This branch changes the backend too. Deploy it to Render first:
- New `DELETE /api/auth/me` (account deletion, required by Google Play and the App Store).
- CORS now allows the app origins `https://localhost` and `capacitor://localhost`.
- Phone and email on the match page are now shown only after the finder accepts the owner's answers (this branch includes that fix). The admin user list no longer returns password hashes, and the date parser now understands written dates and words like "yesterday" and "last Friday".

## 1. Android test APK (no Android Studio needed)
1. Push this branch to GitHub (`mobile-app`).
2. GitHub, Actions, **Android build**, **Run workflow**. Wait about 8 minutes.
3. Open the finished run, download the artifact **mizero-debug-apk**, unzip it, send the `.apk` to an Android phone and install it (allow "install unknown apps").

## 2. Signed release for Google Play (.aab)
Make an upload key once (keep the file and passwords safe, back them up):
```
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
base64 -i upload.jks | pbcopy        # Mac: copies the key as text
```
GitHub, repo Settings, Secrets and variables, Actions, add:
`ANDROID_KEYSTORE_BASE64` (the pasted text), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (upload), `ANDROID_KEY_PASSWORD`.
Run **Android build** again. The artifact **mizero-release** contains the `.aab` (upload this to Play) and a signed `.apk`.
Every run raises the version code automatically.

## 3. Google Play Console
1. Create a developer account at play.google.com/console (one-time $25, identity check).
   Personal accounts created after 13 Nov 2023 must run a **closed test with at least 12 testers for 14 days in a row** before they can apply for production. Organization accounts are exempt.
2. Create app, name "MIZERO: Lost & Found Rwanda", free, app (not game).
3. Fill in the store listing from `store/listing.md`. Upload `store/graphics/play-icon-512.png`, `store/graphics/feature-graphic-1024x500.png` and the phone screenshots in `store/screenshots/` (best: replace them with screenshots from the real app on your phone).
4. App content: privacy policy URL, account deletion URL, Data safety form, content rating, target audience, "App access" (give a demo login), ads: none.
5. Testing, Closed testing, create a track, add 12+ testers' Gmail addresses, upload the `.aab`, send them the opt-in link. They must stay opted in for 14 days.
6. After 14 days, Dashboard, Apply for production access, then create a production release with the same `.aab`.
Google requires new apps to target Android 16 (API 36). This project already does.

## 4. iOS (needs a Mac with Xcode)
1. Join the Apple Developer Program ($99 a year): developer.apple.com/programs
2. On the Mac: `cd frontend && npm install && npm run build:mobile && npx cap open ios`
3. In Xcode, click the **App** project, **Signing & Capabilities**, pick your Team, keep bundle ID `com.mizero.app` (change it if Apple says it is taken).
4. Plug in an iPhone to test (Run). To publish: Product, Archive, Distribute App, App Store Connect, Upload.
5. App Store Connect: create the app, fill in text from `store/listing.md`, add 6.7-inch iPhone screenshots (the Simulator can take them), privacy answers (same as the Data safety table), and add a demo login in "App Review Information".
6. Use TestFlight to test with friends, then Submit for Review. Apple requires in-app account deletion; this build has it.

## 5. Updating the app later
Change the website code, then run `npm run build:mobile` (it rebuilds and copies the web files into both apps) and make a new build. Bump the iOS build number in Xcode for every upload.
