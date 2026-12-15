# 🏁 FRONTIER KART RACING

Game balap mobil kart 3D arcade battle bergaya kartun low-poly yang dapat dimainkan langsung di **Browser (PC & Android — WebView / GitHub Pages)**, **Windows Desktop (Electron)**, maupun **Android APK (Capacitor)**!

### 🎮 Mainkan Langsung di Browser (GitHub Pages)
👉 **[https://k01209825-lab.github.io/frontier-kart-racing/](https://k01209825-lab.github.io/frontier-kart-racing/)**

---

## ✨ Fitur Utama

- **🌐 Online & Local Multiplayer (Hingga 6 Pemain)**:
  - **Online Multiplayer (`WSS`)**: Lintas jaringan via server WebSocket Node.js server-authoritative (`20 Hz`), anti-cheat, 6 Power-Up tersinkronisasi, reconnect grace period `15s`, dan papan nama 3D.
  - **Local Multiplayer (Wi-Fi / Hotspot — 100% Tanpa Internet)**: Laptop Windows Electron berperan sebagai Local Host Server tertanam (`http://<IP-LAN>:8765`), sedangkan HP Android & laptop lain langsung bergabung dengan kode room 6 karakter.
- **🌤️ Dynamic Time of Day System (4 Suasana Waktu 3D)**:
  - **Pagi**, **Siang**, **Sore (Golden Hour)**, dan **Malam** lengkap dengan kubah langit 3D, matahari/bulan, bintang berkelip, lampu jalan, lampu sorot kart volumetrik, dan kunang-kunang malam di *Jungle Rush*.
- **🎢 7 Lintasan 3D Roller-Coaster & Lingkungan Imersif**:
  - **Sunset Lagoon**, **Jungle Rush**, **Desert Canyon**, **Snow Mountain**, **Volcano Island**, **Skyfall Extreme**, dan **Coconut Bay Circuit** lengkap dengan tribun penonton kartun, jalur rahasia, rintangan bergerak, dan event cuaca regional.
- **🏆 Career Mode (5 Wilayah Kejuaraan & 5 Boss Rival) + Time Trial**:
  - Sistem poin kejuaraan, 5 Boss Rival berkarakter, Misi Harian, Achievement, Level/XP, dan penyimpanan progres otomatis (`localStorage`).
- **🏎️ Garage 8 Kart Orisinal + Skin + Upgrade**:
  - Warna cat glossy cerah (sRGB + `MeshPhysicalMaterial` clearcoat), 5 komponen upgrade, preview 3D interaktif dengan switcher waktu.
- **⚡ Battle Racing & 6 Power-Up Kartun**:
  - 🚀 **Turbo Boost** • 🫧 **Bubble Shield** • 🎨 **Paint Splash** • ⚪ **Foam Launcher** • 🍌 **Banana Trap** • 🧲 **Magnet Coin**.
- **🎨 Preset Grafis Lengkap**: **LOW / MEDIUM / HIGH / ULTRA** + skala resolusi & Motion Blur opsional, optimal untuk Laptop maupun HP Android.

---

## 🎮 Kontrol

- **PC / Laptop**: `W/A/S/D` atau `↑/↓/←/→` (Kemudi & Gas/Rem) • `Space / Shift` (Drift + Mini-Turbo) • `E / Q` (Gunakan Power-Up) • `Esc / P` (Pause) • `F11` (Fullscreen).
- **Android / Touchscreen**: Tombol multi-touch layar sentuh (`◀`, `▶`, `⚡ ITEM`, `GAS`, `REM`, `DRIFT`) otomatis aktif.

---

## 🚀 Menjalankan Secara Lokal / Server Multiplayer

```bash
# Install dependensi
npm install

# Jalankan aplikasi Windows Desktop (Electron)
npm start

# Jalankan Server Multiplayer Online (WSS) atau Local LAN
npm run server:online
npm run server:local

# Uji integrasi otomatis 6 pemain
npm run test:mp
```

Panduan lengkap **Local Wi-Fi/Hotspot**, **Deploy Online WSS (`server/Dockerfile`)**, dan **Build Android APK (Capacitor)** tersedia di [MULTIPLAYER_SETUP.md](./MULTIPLAYER_SETUP.md).
