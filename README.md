# Kinora — filmlar, seriallar va anime platformasi

React (Vite) frontend (Outfit shrifti, to‘q sariq urg‘u rangi) + PHP REST API + MySQL 8. Katalog, qismlar, video manbalari va hisoblar `c4304_mediayuifilm` bazasidan olinadi.

## Tuzilma

```
src/                 React ilova
  components/        Navbar, TabBar, Hero, Row, MediaCard, VideoPlayer, Mascot (Kiko), Icon, Logo…
  pages/             Home, Details, Watch, Browse, Search, Profile, Library, Auth, Static (About/Contact/404)
  services/          http.js (API klient), catalog.js (baza → TMDB → demo), images.js
  store/             AuthContext, LibraryContext (sevimlilar, ro‘yxat, progress), ToastContext
  styles/            tokens.css (dizayn tizimi), base, components, pages, player
  data/              janrlar, mamlakatlar, oflayn demo katalog
api/                 PHP REST API (index.php router + lib/)
database/            yani-baza.sql (sxema), yani-baza-qoshimcha.sql (qo‘shimchalar), sinov-malumotlar.sql
```

## Ma'lumotlar bazasi

Sayt `c4304_mediayuifilm` bazasidagi (YuiFilm sxemasi) jadvallardan ishlaydi:

| Jadval | Saytda |
|---|---|
| `anime` | katalog, bosh sahifa qatorlari, batafsil sahifa (har bir fasl alohida yozuv, `franchise_key` + `season_number` bilan bog‘lanadi) |
| `episodes` | qismlar ro‘yxati, jadval (`published_at` kelajakda = rejalashtirilgan) |
| `video_sources` | pleyer manbalari (`direct` / `r2` / `s3` — mp4 yoki m3u8, `embed` — iframe, `telegram` Bot API havolasi server orqali uzatiladi) |
| `genres`, `anime_genres`, `studios`, `characters` | filtrlar, janrlar, studiya, qahramonlar |
| `users`, `user_sessions`, `login_attempts` | ro‘yxatdan o‘tish, kirish, 5 xato urinishdan keyin 15 daqiqa blok |
| `watchlists`, `watch_history` | sevimlilar (`favorite`), ko‘raman (`plan_to_watch`), davom ettirish |

`database/` papkasi:

1. `yani-baza.sql` — asosiy sxema (DIQQAT: jadvallarni o‘chirib qayta yaratadi, faqat bo‘sh bazaga).
2. `yani-baza-qoshimcha.sql` — sayt uchun yetishmagan qismlar. **Mavjud bazaga ham xavfsiz**, hech narsa o‘chirmaydi, qayta ishga tushirsa bo‘ladi:
   - `users`: `avatar_key`, `bio`, `country`, `language` (profil sahifasi)
   - `anime`: `trailer_url`, `is_premium`, `is_featured` (bosh sahifa slayderi)
   - `episodes`: `description`, `thumbnail`, `is_premium`
   - yangi jadvallar: `video_subtitles` (WebVTT), `contact_messages` (aloqa formasi), `subscriptions` (Premium)
   - `genres` ga o‘zbekcha nomlar, `trg_anime_bu` triggeri yangi ustunlarni ham hisobga oladi
3. `test-anime.sql` — 40 ta sinov anime (38 nom, 2 tasida 2-fasl), qismlar, rejadagi qismlar, video manbalar. Muqovalar `uploads/demo/` dagi SVG, videolar ochiq sinov oqimlari. Qayta import qilish xavfsiz. `database/tools/make_test_anime.py` yaratadi.
4. `sinov-malumotlar.sql` — eski kichik namuna (5 ta soxta anime).

`yani-baza-qoshimcha.sql` `users.is_admin` ustunini ham qo‘shadi: `is_admin = 1` foydalanuvchi `/admin` panelga kiradi.

> Hosting `CREATE TRIGGER` ga ruxsat bermasa (1419, SUPER yo‘q) yoki EVENT ishlamasa ham sayt to‘g‘ri ishlaydi: qismlar soni, ko‘rib bo‘lingan belgisi va rejadagi qismlar chiqishi PHP tomonidan ham hisoblanadi.

> Eslatma: `episodes` triggerlari `anime` jadvalini yangilaydi, shuning uchun `INSERT INTO episodes ... SELECT ... FROM anime` MySQL 1442 xatosini beradi. ID'larni oldin o‘zgaruvchi yoki vaqtinchalik jadvalga oling.

## Ishga tushirish

```bash
npm install
cp .env.example .env        # DB_* va MEDIA_BASE_URL ni kiriting
mysql -u USER -p c4304_mediayuifilm < database/yani-baza-qoshimcha.sql
npm run api                 # PHP API: http://127.0.0.1:8000
npm run dev                 # Frontend: http://localhost:5173 (/api avtomatik proksi)
```

`/api/health` javobida `catalog: true` bo‘lsa, sayt ma’lumotlarni bazadan oladi. API ishlamasa — ichki demo katalog ko‘rsatiladi.

## Admin panel

`/admin` — faqat `users.is_admin = 1` uchun: statistika, anime CRUD (poster/fon yuklash, janr, studiya, fasllar, e’lon/slayder/premium), qismlar (bittalab yoki oraliq bilan, video havola shabloni `{n}` / `{nn}`), video manbalar va `.vtt` subtitrlar, janrlar, studiyalar, foydalanuvchilar (bloklash, admin, Premium berish), aloqa xabarlari. API: `api/lib/admin.php` (`/api/admin/*`).

## Production (Vercel + PHP hosting)

- **Frontend — Vercel.** `vercel.json` `/api/*` va `/uploads/*` ni PHP hostingga yo‘naltiradi (bir domen — CORS va cookie muammosi yo‘q), qolgan yo‘llar `index.html`.
- **Backend — PHP hosting.** `deploy/package-backend.sh` → `kino-backend.zip` (`kino/` papkasi + `sql/` + `OQING.txt`). Sozlamalar `api/config.php` da (`api/config.example.php` dan nusxa). Baza `api/install.php` orqali o‘rnatiladi (kalit: `INSTALL_KEY`), keyin bu faylni o‘chiring.
- Apache `.htaccess` fayllari `config.php`, `lib/`, `storage/` ni yopadi, `uploads/` da PHP ishlamaydi. Rewrite ishlamasa API `index.php?r=/health` ko‘rinishida ham ishlaydi.

## API

| Metod | Yo‘l | Tavsif |
|---|---|---|
| GET | `/api/health` | server, baza, katalog holati |
| GET | `/api/catalog/section?key=featured\|updated\|latest\|tv\|ongoing\|popularMovies\|topRated` | bosh sahifa qatorlari |
| GET | `/api/catalog/discover?kind=anime\|tv\|movie&genre=&year=&type=&audio=&status=&sort=&page=` | katalog va filtrlar |
| GET | `/api/catalog/title?id=` | anime (id yoki slug; eski slug `slug_redirects` orqali) |
| GET | `/api/catalog/episodes?id=&season=` | faslning e’lon qilingan qismlari |
| GET | `/api/catalog/search?q=` | nom, sinonim, janr, qahramon bo‘yicha qidiruv |
| GET | `/api/catalog/schedule` | 7 kunlik chiqish jadvali |
| GET | `/api/video?type=tv&id=&season=&episode=` | qism manbalari va subtitrlar (premium tekshiruvi bilan) |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | hisob (Bearer token) |
| GET | `/api/auth/me` | joriy foydalanuvchi |
| PUT | `/api/user/profile`, `/api/user/password` | profil |
| GET | `/api/library` | sevimlilar, ro‘yxat, ko‘rish tarixi |
| POST/DELETE | `/api/library/list`, `/api/library/progress` | ro‘yxat / davom ettirish |
| POST | `/api/contact` | aloqa formasi |
