# Antik (`antik-notch`)

**Antik** — Google **Antigravity** (App, IDE va `agy` CLI) uchun yaratilgan, ekran tepasida **Dynamic Island / Notch** uslubida ishlovchi, yengil va o‘zbek tilidagi **Windows va Linux** ilovasi (**Tauri v2 + Rust + React + TypeScript**).

---

## Asosiy imkoniyatlar

### Interaktiv Notch & Dizayn
- **Sichqoncha ustida avtomatik ochilish:** Kursor Notch ustiga kelganda elastik prujina animatsiyasi bilan silliq ochiladi, chiqib ketganda o‘zi yopiladi (`📌 Pin` tugmasi bilan mahkamlash mumkin).
- **Jonli ko‘zchalar + Quvvat foizi:** Tabiiy miltillovchi va ba’zi-ba’zida kursor tomon qarab qo‘yuvchi ko‘zchalar (Windows `GetCursorPos` orqali) hamda shishasimon quvvat foizi indikatori (`GetSystemPowerStatus`).
- **G‘ildirak (Scroll) bilan boshqaruv:** Orolcha ochiq paytida sichqoncha g‘ildiragini aylantirib barcha bo‘limlar o‘rtasida tez almashish.

### Google Antigravity jonli kuzatuvi
- **Orbital Hero karta va Konsol:**
  - **Binafsha-moviy nur** — Antigravity ishlayotganda (jonli taymer, faol loyiha, fayl mini-diff yoki terminal buyrug‘i).
  - **Firuza nur** — Vazifa yakunlanganda (*siz qaraguningizcha firuza yonib turadi*).
  - **Zumrad yashil nur** — Ochib ko‘rganingizdan so‘ng yashilga o‘tadi va asta-sekin so‘nadi.
- **4 bosqichli progress:** `1. O‘qish → 2. Tahrir → 3. Test → 4. Tayyor`.
- **Ikki tomonlama integratsiya:**
  - **1 bosishda Antigravity Hooks (`~/.gemini/config/hooks.json`)** — millisekund aniqlikda real vaqtda kuzatish.
  - **Lokal transcript kuzatuvchi (`~/.gemini/antigravity*/brain/**/transcript.jsonl`)** — hook o‘rnatilmaganda ham zaxira sifatida ishlaydi.

### Kundalik vositalar (O‘zbek tilida)
- **Namoz vaqtlari va eslatma:** O‘zbekistonning 13 ta shahri (Hanafiy mazhabi), bosh sahifada jonli namoz lentasi, 5/10/15 daqiqa oldin va vaqt kirganda ovozli + ekran eslatmasi.
- **Musiqa + Sinxron qo‘shiq matni (Lyrics):** Windows SMTC orqali Spotify, YouTube Music va brauzerlarni boshqarish, albom muqovasi va sinxron matn.
- **Fokus taymeri + Suv ichish eslatmasi:** `15 / 25 / 50` daqiqalik Pomodoro taymeri va kunlik suv stakanlari hisoblagichi.
- **Fayl javoni (File Shelf):** Fayllarni ekran tepasiga tortib (*Drag & Drop*) vaqtincha saqlash, tez ochish va Explorer’da ko‘rsatish.
- **Vazifalar (To-Do):** Kundalik tezkor ishlar ro‘yxati.
- **Ob-havo va Tezkor tarjimon:** Shahar ob-havosi hamda avto-til aniqlovchi `UZ ↔ EN ↔ RU` tarjimon (1 bosishda nusxalash bilan).

---

## Tezkor tugmalar va boshqaruv

| Amal | Vazifasi |
| :--- | :--- |
| **Kursor Notch ustida** | Orolchani avtomatik ochish / yopish |
| **Sichqoncha g‘ildiragi** | Ochiq holatda bo‘limlarni almashtirish |
| `Ctrl + Alt + T` | Orolchani istalgan oynadan ochish / mahkamlash |
| `Esc` | Ochiq orolchani darhol yopish |

---

## Yuklab olish (Windows & Linux)

Tayyor o‘rnatuvchi fayllarni [GitHub Releases](../../releases) bo‘limidan yuklab oling:

### Windows
- **`Antik_2.2.0_x64-setup.exe`** — standart Windows o‘rnatuvchi
- **`Antik-portable.exe`** — o‘rnatmasdan ishga tushirish uchun portativ fayl
- **`Antik_2.2.0_x64_en-US.msi`** — korporativ MSI o‘rnatuvchi

### Linux
- **`Antik_2.2.0_amd64.AppImage`** — barcha Linux distrolari uchun portativ fayl (`chmod +x Antik_*.AppImage && ./Antik_*.AppImage`)
- **`Antik_2.2.0_amd64.deb`** — Ubuntu / Debian / Linux Mint / Pop!_OS uchun (`sudo apt install ./Antik_*.deb`)
- **`Antik-2.2.0-1.x86_64.rpm`** — Fedora / openSUSE / RHEL uchun (`sudo dnf install ./Antik-*.rpm`)

> **Linux eslatmasi:** Musiqa boshqaruvi (`MPRIS`) uchun `playerctl` (yoki tizim `gdbus`), ovoz boshqaruvi uchun PipeWire (`wpctl`) yoki PulseAudio (`pactl`), fayl tanlash uchun `zenity` / `kdialog` ishlatiladi. X11 sessiyasida kursor kuzatuvi va click-through to‘liq ishlaydi; Wayland’da esa xavfsizlik sababli Orolcha to‘g‘ridan-to‘g‘ri bosish / `Ctrl+Alt+T` bilan boshqariladi.

---

## Ishlab chiqish va yig‘ish (Build)

```bash
git clone https://github.com/cybery7/antik-notch.git
cd antik-notch
npm install

# Brauzerda ko'rish (Rust shart emas):
npm run dev

# To'liq Tauri ilovasi (Windows / Linux):
npm run tauri:dev

# Installer / paket yig'ish:
npm run tauri:build
```

---

## Litsenziya

[MIT](./LICENSE)
