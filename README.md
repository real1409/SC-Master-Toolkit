# SC-Master-Toolkit
Lightweight Chrome Extension to bulk-manage, sync, edit, and backup SoundCloud playlists &amp; liked tracks.
# ⚡ SC Master Toolkit (SoundCloud Playlist & Likes Manager)

A lightweight, 100% client-side **Manifest V3 Chrome Extension** to bulk-sync SoundCloud Liked Songs into playlists, grab public playlists/mixes, edit/move tracks in bulk, and export library backups — with zero external servers, zero subscriptions, and zero ads.

---

## ✨ Features

* **🔄 1-Click Sync Native Likes → Playlists:** Scans your entire Liked Songs library via SoundCloud's internal API and packs tracks into Private sets (`Likes 1`, `Likes 2`... at 450 tracks/set to stay safely below SoundCloud's 500-track cap). Automatically skips duplicates on future runs.
* **📥 Grab Any Screen Playlist / Auto-Mix:** Instantly pull all tracks from any public playlist, album, or SoundCloud mix (`Daily Drops`, stations, etc.) into an independent custom playlist series (`Playlist 1, 2...` or custom prefixes) with zero Like rate-limit risk.
* **❤️ Safe Drip-Like Queue:** Queue full playlists into persistent browser storage (`chrome.storage.local`), inspect/filter/remove queued songs, and drip-like safely in batches of 25 with an automatic emergency brake on `429` cooldowns.
* **🗂️ Deep Track & Playlist Editor:**
  * Bulk **Merge**, **Delete**, or **Make Private** multiple playlists at once.
  * Expand any playlist (`▾ Open`) to multi-select tracks, **Copy** or **Cut (Move)** tracks to existing/new playlists, delete selected songs, or reorder track positions (`Top`, `Bottom`, `Move to #`).
* **🔀 Reverse & Shuffle:** Reverse or shuffle single playlists, or chain multi-part sets (`Likes 1 → 4`) together so your oldest Liked tracks play first.
* **💾 UTF-8 Library Backup:** Export your native Liked Songs or any selected playlists into `.CSV` (Excel/Google Sheets), readable `.TXT`, or raw track URLs (`yt-dlp` ready).
* **🌐 Bilingual UI (`EN` ⇄ `VI`):** Defaults to English with an instant 1-click header toggle.

---

## 🛠️ Installation (Chrome / Edge / Brave)

1. Click the green **`<> Code`** button at the top of this page -> select **`Download ZIP`**.
2. **Extract (Unzip)** the downloaded file into a permanent folder on your computer.
3. Open your browser and navigate to `chrome://extensions` (or `edge://extensions` / `brave://extensions`).
4. Enable **Developer mode** (toggle in the top-right corner).
5. Click **Load unpacked** (top-left) and select the extracted folder containing `manifest.json` and `content.js`.
6. Open or refresh **SoundCloud** — click the orange **`⚡ Toolkit`** button in the top navigation bar!

---

## 🔒 Privacy & Transparency

* **100% Local Execution:** No analytics, no tracking, and no third-party backend servers.
* **Auditable Single-File Source:** All logic lives inside plain, unminified `content.js` so anyone can inspect every line before loading.
