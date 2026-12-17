# Kinora — filmlar, seriallar va anime platformasi

React (Vite) frontend (Outfit shrifti, to‘q sariq urg‘u rangi) + PHP REST API + MySQL. Katalog ma’lumotlari TMDB’dan server orqali olinadi (API kaliti brauzerga chiqmaydi).

## Tuzilma

```
src/                 React ilova
  components/        Navbar, TabBar, Hero, Row, MediaCard, VideoPlayer, Mascot (Kiko), Icon, Logo…
  pages/             Home, Details, Watch, Browse, Search, Profile, Library, Auth, Static (About/Contact/404)
  services/          http.js (API klient), catalog.js (TMDB + demo fallback), images.js
  store/             AuthContext, LibraryContext (sevimlilar, ro‘yxat, progress), ToastContext
  styles/            tokens.css (dizayn tizimi), base, components, pages, player
  data/              janrlar, mamlakatlar, oflayn demo katalog
api/                 PHP REST API (index.php router + lib/)
database/schema.sql  MySQL sxemasi
```

## Ishga tushirish

```bash
npm install
cp .env.example .env        # TMDB_READ_TOKEN va DB sozlamalarini kiriting
mysql -u root -p < database/schema.sql
npm run api                 # PHP API: http://127.0.0.1:8000
npm run dev                 # Frontend: http://localhost:5173 (/api avtomatik proksi)
```

Lokal sinov uchun MySQL o‘rniga `DB_DRIVER=sqlite` qo‘yish mumkin — jadval avtomatik yaratiladi.

**Rejimlar:**
- TMDB kaliti bo‘lsa — jonli katalog (trend, mashhur, anime, qidiruv, aktyorlar, treylerlar).
- Kalit/server bo‘lmasa — ichki demo katalog bilan ishlaydi, autentifikatsiya brauzerda (localStorage) saqlanadi.

## Production

```bash
npm run build
```
`dist/` ichidagi fayllarni va `api/` papkasini (hamda `.env`ni) bitta domenga joylang. Apache uchun `api/.htaccess` tayyor; SPA uchun barcha boshqa yo‘llarni `index.html`ga yo‘naltiring.

## Video manbalari

Pleyer haqiqiy oqim URL’larini o‘ylab topmaydi. Litsenziyalangan manbalarni ulash:

- `video_sources` jadvali: `media_type`, `media_id` (TMDB id), `season`, `episode` (film uchun 0), `quality` (`1080p`, `720p`, `auto`), `url`, `mime` (`video/mp4` yoki `application/x-mpegURL`).
- `video_subtitles` jadvali: WebVTT subtitrlar.
- yoki `.env` dagi `VIDEO_SOURCE_TEMPLATE`, masalan `https://cdn.example.com/{type}/{id}/{season}/{episode}/master.m3u8`.

HLS (`.m3u8`) hls.js orqali ishlaydi va sifat darajalari avtomatik menyuga chiqadi. MP4 uchun har bir sifat alohida qator.

Pleyer: play/pauza, ±10 s, ovoz, to‘liq ekran, progress va buferlash, subtitr, sifat, tezlik, keyingi qism (avtomatik hisoblagich), qismlar paneli, davom ettirish. Klaviatura: Space/K, ←/→, ↑/↓, M, F, C, N. Mobil: ikki marta bosib o‘tkazish.

## API

| Metod | Yo‘l | Tavsif |
|---|---|---|
| GET | `/api/health` | server, DB va TMDB holati |
| GET | `/api/tmdb?path=/movie/popular` | TMDB proksi (oq ro‘yxat + kesh) |
| GET | `/api/video?type=tv&id=1396&season=1&episode=1` | video manbalari |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | autentifikatsiya (Bearer token) |
| GET | `/api/auth/me` | joriy foydalanuvchi |
| PUT | `/api/user/profile`, `/api/user/password` | profil sozlamalari |
| GET | `/api/library` | sevimlilar, ro‘yxat, progress |
| POST/DELETE | `/api/library/list` | sevimli / ko‘raman |
| POST/DELETE | `/api/library/progress` | davom ettirish / tarix |
| POST | `/api/contact` | aloqa formasi |

Ushbu mahsulot TMDB API’dan foydalanadi, lekin TMDB tomonidan tasdiqlanmagan.
