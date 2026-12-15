# FRONTIER KART RACING — Panduan Online & Local Multiplayer (Hingga 6 Pemain)

Game ini mendukung **Single-Player** (tetap 100% offline), **Local Multiplayer (Wi-Fi / Hotspot tanpa internet)**, dan **Online Multiplayer (`WSS`)** hingga **6 pemain** dalam satu room di **Windows Electron**, **Browser Laptop**, **Browser Android**, dan **Android APK**.

---

## 1. Local Multiplayer (Wi-Fi / Hotspot — 100% Tanpa Internet)

1. **Hubungkan semua perangkat** (Laptop Host, laptop lain, dan HP Android) ke **Wi-Fi** atau **Hotspot HP** yang sama.
2. **Di Laptop Windows (Electron Desktop):**
   - Buka **Frontier Kart Racing** → klik **🌐 MULTIPLAYER (ONLINE & LOKAL)**.
   - Klik **📡 JALANKAN LOCAL HOST & BUAT ROOM**.
   - Catat **Alamat HTTP LAN** (mis. `http://192.168.1.10:8765`) dan **Kode Room 6 karakter** (mis. `K7M9PQ`).
3. **Di HP Android (Browser Chrome) atau Laptop lain:**
   - Buka `http://192.168.1.10:8765` di browser (tidak perlu internet dan bebas error Mixed Content!).
   - Klik **🌐 MULTIPLAYER** → kolom alamat host sudah otomatis terisi → masukkan **Kode Room** → klik **🔗 GABUNG LOCAL ROOM**.
4. **Di Lobby (Maks. 6 Pemain):**
   - Host memilih **Lintasan**, **Waktu Balapan (Pagi/Siang/Sore/Malam)**, **Jumlah Lap**, **Battle Mode**, dan opsi **AI Bot Fill**.
   - Semua tamu klik **✅ SIAP BALAP (READY)**, lalu Host klik **🏁 MULAI BALAPAN**!

> **Catatan Firewall Windows:** Saat pertama kali menjalankan Local Host, klik **Allow Access (Private Networks)** pada dialog Windows Defender Firewall agar perangkat lain di Wi-Fi dapat terhubung ke port `8765`.

---

## 2. Online Multiplayer (`WSS` — Lintas Jaringan)

Server multiplayer menggunakan **Node.js + WebSocket (`ws`)** di folder `server/` dengan validasi server-authoritative (`20 Hz`), anti-teleport, dan sinkronisasi 6 pemain.

### Menjalankan Secara Lokal / VPS
```bash
npm run server:online
# Default port 8080, endpoint health: GET /health
```

### Deploy Cepat dengan Docker (`server/Dockerfile`)
```bash
docker build -f server/Dockerfile -t fkr-mp-server .
docker run -p 8080:8080 fkr-mp-server
```
Platform cloud seperti **Fly.io (region `sin` Singapura)**, **Railway**, atau **Render** otomatis menyediakan **HTTPS/WSS TLS**, sehingga pemain cukup memasukkan alamat `wss://<domain-server-anda>` di menu **🌍 ONLINE MULTIPLAYER**.

---

## 3. Build Android APK (Capacitor)

Konfigurasi `capacitor.config.json` sudah disiapkan dengan `cleartext: true` agar Android APK dapat terhubung ke **Online (`wss://`)** maupun **Local LAN (`ws://192.168.x.x:8765`)**:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```
Lalu pilih **Build → Build Bundle(s) / APK(s) → Build APK(s)** di Android Studio.
