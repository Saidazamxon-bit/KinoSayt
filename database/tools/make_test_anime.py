#!/usr/bin/env python3
"""
Generates database/test-anime.sql (40 anime rows = 38 titles, two of them with a 2nd season)
and simple SVG posters/backdrops in uploads/demo/. Run from the project root:

    python3 database/tools/make_test_anime.py

Titles, years and studios are real; descriptions are short summaries written for this test set.
Videos are public test streams (not anime): replace them from the admin panel.
"""
import hashlib
import html
import os
import textwrap

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SQL_OUT = os.path.join(ROOT, 'database', 'test-anime.sql')
IMG_DIR = os.path.join(ROOT, 'uploads', 'demo')

VIDEOS = [
    ('https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', 'application/x-mpegURL'),
    ('https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8', 'application/x-mpegURL'),
    ('https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8', 'application/x-mpegURL'),
]

# slug, title_uz, title_orig, romaji, english, year, type, status, rating, audio, studio, genres, real_eps, seeded_eps, flags, description
# flags: f = featured, p = premium, franchise:season given separately
A = [
    ('hujum-titanlarga', 'Titanlarga hujum', '進撃の巨人', 'Shingeki no Kyojin', 'Attack on Titan', 2013, 'serial', 'completed', 9.0, 'uzb', 'Wit Studio',
     ['action', 'drama', 'fantasy', 'mystery'], 25, 12, 'f', 'Insoniyat ulkan devor ortida yashaydi. Titanlar shaharni vayron qilgach, yosh Eren ularni yo‘q qilishga qasam ichadi.', ('hujum-titanlarga', 1)),
    ('hujum-titanlarga-2-fasl', 'Titanlarga hujum 2-fasl', '進撃の巨人 Season 2', 'Shingeki no Kyojin Season 2', 'Attack on Titan Season 2', 2017, 'serial', 'completed', 8.9, 'uzb', 'Wit Studio',
     ['action', 'drama', 'fantasy', 'mystery'], 12, 12, 'p', 'Devor ichida yangi titanlar paydo bo‘ladi va razvedka korpusi do‘stlari orasidagi sirlarni ochadi.', ('hujum-titanlarga', 2)),
    ('iblislar-qotili', 'Iblislar qotili', '鬼滅の刃', 'Kimetsu no Yaiba', 'Demon Slayer', 2019, 'serial', 'completed', 8.5, 'uzb', 'ufotable',
     ['action', 'fantasy', 'supernatural'], 26, 12, 'f', 'Oilasi iblislar tomonidan o‘ldirilgan Tanjiro iblisga aylangan singlisini qutqarish uchun qilichboz bo‘ladi.', None),
    ('jujutsu-kaisen', 'Jujutsu Kaisen', '呪術廻戦', 'Jujutsu Kaisen', 'Jujutsu Kaisen', 2020, 'serial', 'completed', 8.6, 'both', 'MAPPA',
     ['action', 'fantasy', 'supernatural'], 24, 12, 'f', 'Itadori la’natlangan barmoqni yutib yuboradi va la’natlarga qarshi kurashuvchi sehrgarlar maktabiga qabul qilinadi.', ('jujutsu-kaisen', 1)),
    ('jujutsu-kaisen-2-fasl', 'Jujutsu Kaisen 2-fasl', '呪術廻戦 第2期', 'Jujutsu Kaisen 2nd Season', 'Jujutsu Kaisen Season 2', 2023, 'serial', 'completed', 8.8, 'both', 'MAPPA',
     ['action', 'fantasy', 'supernatural'], 23, 10, 'p', 'Gojo va Getoning o‘tmishi, so‘ng Shibuyadagi dahshatli voqealar.', ('jujutsu-kaisen', 2)),
    ('mening-qahramonlik-akademiyam', 'Mening qahramonlik akademiyam', '僕のヒーローアカデミア', 'Boku no Hero Academia', 'My Hero Academia', 2016, 'serial', 'completed', 7.9, 'uzb', 'Bones',
     ['action', 'comedy'], 13, 13, '', 'Kuchsiz tug‘ilgan Izuku eng buyuk qahramondan qudrat oladi va qahramonlar akademiyasiga kiradi.', None),
    ('bir-zarbali-odam', 'Bir zarbali odam', 'ワンパンマン', 'One Punch Man', 'One Punch-Man', 2015, 'serial', 'completed', 8.5, 'uzb', 'Madhouse',
     ['action', 'comedy', 'sci-fi'], 12, 12, '', 'Saitama har qanday dushmanni bir zarbada yengadi va shu sababli zerikishdan aziyat chekadi.', None),
    ('olim-daftari', 'O‘lim daftari', 'デスノート', 'Death Note', 'Death Note', 2006, 'serial', 'completed', 8.6, 'uzb', 'Madhouse',
     ['mystery', 'psychological', 'thriller', 'supernatural'], 37, 12, 'f', 'Iste’dodli talaba Light nomi yozilgan odamni o‘ldiradigan daftarni topib oladi. Uni L ismli detektiv ta’qib qiladi.', None),
    ('polat-alkimyogar', 'Po‘lat alkimyogar: Birodarlik', '鋼の錬金術師 FULLMETAL ALCHEMIST', 'Hagane no Renkinjutsushi: Fullmetal Alchemist', 'Fullmetal Alchemist: Brotherhood', 2009, 'serial', 'completed', 9.1, 'sub', 'Bones',
     ['action', 'adventure', 'drama', 'fantasy'], 64, 12, '', 'Aka-uka Elriklar onasini tiriltirishga urinib, katta to‘lov to‘laydilar va falsafa toshini izlab yo‘lga chiqadilar.', None),
    ('naruto', 'Naruto', 'ナルト', 'Naruto', 'Naruto', 2002, 'serial', 'completed', 8.0, 'uzb', 'Studio Pierrot',
     ['action', 'adventure', 'fantasy'], 220, 12, '', 'Qishloqdoshlari chetlatgan yosh nindzya Naruto Xokage bo‘lishni orzu qiladi.', None),
    ('one-piece', 'Van Pis', 'ワンピース', 'One Piece', 'One Piece', 1999, 'serial', 'ongoing', 8.7, 'both', 'Toei Animation',
     ['action', 'adventure', 'comedy', 'fantasy'], 1100, 12, 'f', 'Rezina tanali Luffi afsonaviy xazina — Van Pisni topib, qaroqchilar qiroli bo‘lish uchun dengizga chiqadi.', None),
    ('josus-oila', 'Josus oila', 'SPY×FAMILY', 'Spy x Family', 'Spy x Family', 2022, 'serial', 'completed', 8.5, 'uzb', 'Wit Studio',
     ['action', 'comedy', 'slice-of-life'], 25, 12, '', 'Josus, yollanma qotil va fikrlarni o‘qiy oladigan qiz — har biri o‘z sirini yashirgan soxta oila.', None),
    ('arra-odam', 'Arra odam', 'チェンソーマン', 'Chainsaw Man', 'Chainsaw Man', 2022, 'serial', 'completed', 8.5, 'sub', 'MAPPA',
     ['action', 'fantasy', 'horror'], 12, 12, '', 'Qarzga botgan Denji arra-iblis bilan birlashib, iblis ovchisiga aylanadi.', None),
    ('steins-gate', 'Steins;Gate', 'シュタインズ・ゲート', 'Steins;Gate', 'Steins;Gate', 2011, 'serial', 'completed', 9.1, 'sub', 'White Fox',
     ['drama', 'sci-fi', 'psychological', 'thriller'], 24, 12, '', 'O‘zini aqldan ozgan olim deb ataydigan Okabe o‘tmishga xabar yuborish usulini kashf etadi.', None),
    ('kod-geass', 'Kod Geass', 'コードギアス 反逆のルルーシュ', 'Code Geass: Hangyaku no Lelouch', 'Code Geass: Lelouch of the Rebellion', 2006, 'serial', 'completed', 8.7, 'uzb', 'Sunrise',
     ['action', 'drama', 'mecha', 'sci-fi'], 25, 12, '', 'Surgundagi shahzoda Lelush har kimga buyruq bera oladigan kuchga ega bo‘ladi va imperiyaga qarshi chiqadi.', None),
    ('tokio-gul', 'Tokio guli', '東京喰種', 'Tokyo Ghoul', 'Tokyo Ghoul', 2014, 'serial', 'completed', 7.8, 'uzb', 'Studio Pierrot',
     ['action', 'drama', 'horror', 'mystery', 'supernatural'], 12, 12, '', 'Talaba Kaneki yarim gulga aylanadi va ikki dunyo orasida qoladi.', None),
    ('qilich-sanati-onlayn', 'Qilich san’ati onlayn', 'ソードアート・オンライン', 'Sword Art Online', 'Sword Art Online', 2012, 'serial', 'completed', 7.2, 'uzb', 'A-1 Pictures',
     ['action', 'adventure', 'fantasy', 'romance'], 25, 12, '', 'O‘n ming o‘yinchi virtual o‘yinda qamalib qoladi: o‘yinda o‘lish — hayotda o‘lish demak.', None),
    ('hunter-x-hunter', 'Hunter x Hunter', 'ハンター×ハンター', 'Hunter x Hunter (2011)', 'Hunter x Hunter', 2011, 'serial', 'completed', 9.0, 'sub', 'Madhouse',
     ['action', 'adventure', 'fantasy'], 148, 12, '', 'Gon yo‘qolgan otasini topish uchun Ovchi imtihonidan o‘tishga qaror qiladi.', None),
    ('mob-psixo-100', 'Mob Psixo 100', 'モブサイコ100', 'Mob Psycho 100', 'Mob Psycho 100', 2016, 'serial', 'completed', 8.5, 'sub', 'Bones',
     ['action', 'comedy', 'supernatural'], 12, 12, '', 'Kuchli ekstrasens bola Mob oddiy maktab hayotini istaydi, ammo his-tuyg‘ulari portlashga yaqin.', None),
    ('vinland-dostoni', 'Vinland dostoni', 'ヴィンランド・サガ', 'Vinland Saga', 'Vinland Saga', 2019, 'serial', 'completed', 8.8, 'uzb', 'Wit Studio',
     ['action', 'adventure', 'drama'], 24, 12, '', 'Otasining qotilidan o‘ch olishni istagan Torfinn vikinglar orasida ulg‘ayadi.', None),
    ('frieren', 'Frieren: Safardan keyin', '葬送のフリーレン', 'Sousou no Frieren', "Frieren: Beyond Journey's End", 2023, 'serial', 'completed', 9.3, 'both', 'Madhouse',
     ['adventure', 'drama', 'fantasy'], 28, 12, 'fp', 'Qahramonlar safari tugagach, elf sehrgar Frieren insonlarni tushunish uchun yangi sayohatga chiqadi.', None),
    ('haikyuu', 'Haikyuu!!', 'ハイキュー!!', 'Haikyuu!!', 'Haikyu!!', 2014, 'serial', 'completed', 8.4, 'uzb', 'Production I.G',
     ['comedy', 'drama', 'sports'], 25, 12, '', 'Bo‘yi past, ammo sakrashi kuchli Xinata voleybol jamoasining yulduzi bo‘lishni orzu qiladi.', None),
    ('bleach', 'Bleach', 'ブリーチ', 'Bleach', 'Bleach', 2004, 'serial', 'completed', 7.9, 'uzb', 'Studio Pierrot',
     ['action', 'adventure', 'supernatural'], 366, 12, '', 'Arvohlarni ko‘ra oladigan Ichigo shinigami kuchiga ega bo‘lib, yovuz ruhlarga qarshi kurashadi.', None),
    ('doktor-stoun', 'Doktor Stoun', 'ドクターストーン', 'Dr. Stone', 'Dr. Stone', 2019, 'serial', 'completed', 8.3, 'uzb', 'TMS Entertainment',
     ['adventure', 'comedy', 'sci-fi'], 24, 12, '', 'Butun insoniyat toshga aylanadi. Ming yildan keyin uyg‘ongan Senku sivilizatsiyani ilm bilan qayta tiklaydi.', None),
    ('re-zero', 'Re:Zero — Boshqa dunyoda hayot', 'Re:ゼロから始める異世界生活', 'Re:Zero kara Hajimeru Isekai Seikatsu', 'Re:Zero − Starting Life in Another World', 2016, 'serial', 'completed', 8.2, 'sub', 'White Fox',
     ['drama', 'fantasy', 'psychological', 'thriller'], 25, 12, '', 'Boshqa dunyoga tushib qolgan Subaru har safar o‘lganda vaqtda orqaga qaytadi.', None),
    ('sening-isming', 'Sening isming', '君の名は。', 'Kimi no Na wa.', 'Your Name.', 2016, 'film', 'completed', 8.8, 'uzb', 'CoMix Wave Films',
     ['drama', 'romance', 'supernatural'], 1, 1, 'f', 'Shahar yigiti va qishloq qizi tushlarida tanalarini almashtira boshlaydi.', None),
    ('ruhlar-olib-ketgan', 'Ruhlar olib ketgan qiz', '千と千尋の神隠し', 'Sen to Chihiro no Kamikakushi', 'Spirited Away', 2001, 'film', 'completed', 8.8, 'uzb', 'Studio Ghibli',
     ['adventure', 'fantasy', 'supernatural'], 1, 1, '', 'Chixiro ruhlar dunyosiga adashib kiradi va ota-onasini qutqarish uchun hammomda ishlaydi.', None),
    ('jimjit-ovoz', 'Jimjit ovoz', '聲の形', 'Koe no Katachi', 'A Silent Voice', 2016, 'film', 'completed', 8.9, 'sub', 'Kyoto Animation',
     ['drama', 'romance'], 1, 1, '', 'Maktabda kar qizni xafa qilgan Shoya yillar o‘tib undan kechirim so‘rashga urinadi.', None),
    ('havo-bilan-birga', 'Havo bilan birga', '天気の子', 'Tenki no Ko', 'Weathering with You', 2019, 'film', 'completed', 8.2, 'uzb', 'CoMix Wave Films',
     ['drama', 'fantasy', 'romance'], 1, 1, '', 'Tokioda doim yomg‘ir yog‘adi. Ibodat bilan quyoshni chiqara oladigan qiz bilan tanishgan Xodakaning hikoyasi.', None),
    ('suzume', 'Suzume', 'すずめの戸締まり', 'Suzume no Tojimari', 'Suzume', 2022, 'film', 'completed', 8.0, 'both', 'CoMix Wave Films',
     ['adventure', 'fantasy'], 1, 1, '', 'Suzume Yaponiya bo‘ylab ofat olib keluvchi sirli eshiklarni yopish uchun safarga chiqadi.', None),
    ('mononoke-malika', 'Mononoke malika', 'もののけ姫', 'Mononoke Hime', 'Princess Mononoke', 1997, 'film', 'completed', 8.7, 'uzb', 'Studio Ghibli',
     ['action', 'adventure', 'fantasy'], 1, 1, '', 'La’natlangan shahzoda Ashitaka o‘rmon xudolari va odamlar o‘rtasidagi urushga guvoh bo‘ladi.', None),
    ('kovboy-bibop', 'Kovboy Bibop', 'カウボーイビバップ', 'Cowboy Bebop', 'Cowboy Bebop', 1998, 'serial', 'completed', 8.8, 'sub', 'Sunrise',
     ['action', 'drama', 'sci-fi'], 26, 12, '', '2071-yil. Bebop kemasidagi mukofot ovchilari koinot bo‘ylab jinoyatchilarni quvadi.', None),
    ('evangelion', 'Neon Genezis Evangelion', '新世紀エヴァンゲリオン', 'Shinseiki Evangelion', 'Neon Genesis Evangelion', 1995, 'serial', 'completed', 8.4, 'sub', 'Gainax',
     ['action', 'drama', 'mecha', 'psychological', 'sci-fi'], 26, 12, '', 'O‘smir Shinji ulkan robot Evada insoniyatni Farishtalardan himoya qilishga majbur.', None),
    ('kok-qulf', 'Ko‘k qulf', 'ブルーロック', 'Blue Lock', 'Blue Lock', 2022, 'serial', 'ongoing', 8.0, 'uzb', '8bit',
     ['drama', 'sports'], 24, 8, '', 'Yaponiyaning eng yaxshi hujumchisini tanlash uchun 300 nafar futbolchi yopiq dasturga yig‘iladi.', None),
    ('yolgiz-daraja', 'Yolg‘iz daraja oshirish', '俺だけレベルアップな件', 'Ore dake Level Up na Ken', 'Solo Leveling', 2024, 'serial', 'completed', 8.3, 'uzb', 'A-1 Pictures',
     ['action', 'adventure', 'fantasy'], 12, 12, 'f', 'Eng kuchsiz ovchi Sung Jin-Vu faqat o‘zi daraja oshira oladigan sirli tizimga ega bo‘ladi.', None),
    ('kaydzyu-8', 'Kaydzyu №8', '怪獣8号', 'Kaijuu 8-gou', 'Kaiju No. 8', 2024, 'serial', 'ongoing', 8.0, 'uzb', 'Production I.G',
     ['action', 'sci-fi'], 12, 8, '', 'Yirtqich hayvonlarni tozalovchi Kafka bir kuni o‘zi kaydzyuga aylanib qoladi.', None),
    ('oshi-no-ko', 'Oshi no Ko', '【推しの子】', 'Oshi no Ko', 'Oshi no Ko', 2023, 'serial', 'completed', 8.6, 'sub', 'Doga Kobo',
     ['drama', 'mystery', 'supernatural'], 11, 11, '', 'Shou-biznesning yorqin va qorong‘i tomonlari haqida — sevimli aydolining bolalari bo‘lib qayta tug‘ilgan egizaklar hikoyasi.', None),
    ('dandadan', 'Dandadan', 'ダンダダン', 'Dandadan', 'Dan Da Dan', 2024, 'serial', 'ongoing', 8.5, 'both', 'Science SARU',
     ['action', 'comedy', 'sci-fi', 'supernatural'], 12, 8, '', 'Arvohlarga ishonadigan qiz va o‘zga sayyoraliklarga ishonadigan yigit ikkalasi ham haq ekanini bilib oladi.', None),
    ('qora-bede', 'Qora beda', 'ブラッククローバー', 'Black Clover', 'Black Clover', 2017, 'serial', 'completed', 8.1, 'uzb', 'Studio Pierrot',
     ['action', 'comedy', 'fantasy'], 170, 12, '', 'Sehrsiz tug‘ilgan Asta sehrgarlar qiroli bo‘lish uchun anti-sehrli qilich bilan kurashadi.', None),
    ('tokio-qasoskorlari', 'Tokio qasoskorlari', '東京リベンジャーズ', 'Tokyo Revengers', 'Tokyo Revengers', 2021, 'serial', 'completed', 7.9, 'uzb', 'Liden Films',
     ['action', 'drama', 'supernatural'], 24, 12, '', 'Takemichi 12 yil orqaga qaytadi va sobiq sevgilisini qutqarish uchun to‘da ichiga kiradi.', None),
]

FILM_MIN = {'sening-isming': 106, 'ruhlar-olib-ketgan': 125, 'jimjit-ovoz': 130, 'havo-bilan-birga': 112, 'suzume': 122, 'mononoke-malika': 134}


def sq(v):
    if v is None:
        return 'NULL'
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace('\\', '\\\\').replace("'", "''") + "'"


def hue(slug, k=0):
    return int(hashlib.md5((slug + str(k)).encode()).hexdigest()[:6], 16) % 360


def wrap(title, width):
    return textwrap.wrap(title, width=width)[:4] or [title]


def poster_svg(a):
    slug, title, orig = a[0], a[1], a[2]
    h1, h2 = hue(slug), (hue(slug) + 40 + hue(slug, 1) % 80) % 360
    lines = wrap(title, 14)
    y0 = 450 - 40 - 38 * (len(lines) - 1) - 30
    text = ''.join(f'<text x="24" y="{y0 + i * 38}" font-size="34" font-weight="800">{html.escape(l)}</text>' for i, l in enumerate(lines))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450" viewBox="0 0 300 450">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl({h1},70%,42%)"/><stop offset="1" stop-color="hsl({h2},65%,14%)"/></linearGradient>
<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".8"/></linearGradient></defs>
<rect width="300" height="450" fill="url(#g)"/>
<circle cx="{200 + hue(slug, 2) % 80}" cy="{90 + hue(slug, 3) % 90}" r="{70 + hue(slug, 4) % 60}" fill="hsl({h2},80%,70%)" opacity=".22"/>
<circle cx="{40 + hue(slug, 5) % 60}" cy="{200 + hue(slug, 6) % 60}" r="{40 + hue(slug, 7) % 40}" fill="#fff" opacity=".08"/>
<text x="24" y="52" font-size="22" fill="#fff" opacity=".55" font-family="'Hiragino Sans','Noto Sans JP',sans-serif">{html.escape(orig[:12])}</text>
<rect width="300" height="450" fill="url(#s)"/>
<g fill="#fff" font-family="Outfit,'Segoe UI',Arial,sans-serif">{text}</g>
</svg>'''


def backdrop_svg(a):
    slug, title = a[0], a[1]
    h1, h2 = hue(slug), (hue(slug) + 40 + hue(slug, 1) % 80) % 360
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
<defs><radialGradient id="g" cx=".75" cy=".3" r=".9"><stop offset="0" stop-color="hsl({h1},70%,45%)"/><stop offset=".6" stop-color="hsl({h2},60%,16%)"/><stop offset="1" stop-color="#07070a"/></radialGradient></defs>
<rect width="1280" height="720" fill="url(#g)"/>
<circle cx="{900 + hue(slug, 2) % 200}" cy="{200 + hue(slug, 3) % 150}" r="{180 + hue(slug, 4) % 120}" fill="hsl({h2},80%,70%)" opacity=".16"/>
<circle cx="{700 + hue(slug, 5) % 200}" cy="{520 + hue(slug, 6) % 100}" r="{90 + hue(slug, 7) % 80}" fill="#fff" opacity=".06"/>
<text x="1240" y="680" text-anchor="end" font-size="120" font-weight="800" fill="#fff" opacity=".07" font-family="Outfit,Arial,sans-serif">{html.escape(title[:18])}</text>
</svg>'''


def main():
    os.makedirs(os.path.join(IMG_DIR, 'posters'), exist_ok=True)
    os.makedirs(os.path.join(IMG_DIR, 'backdrops'), exist_ok=True)
    studios = sorted({a[10] for a in A})
    out = [
        '-- =====================================================================',
        '-- test-anime.sql — 40 ta SINOV anime (38 nom, 2 tasi 2-fasl bilan)',
        '-- yani-baza.sql va yani-baza-qoshimcha.sql dan KEYIN import qiling.',
        '-- Rasmlar: uploads/demo/ (oddiy SVG muqovalar). Videolar: ochiq sinov',
        '-- oqimlari (anime emas). Admin paneldan haqiqiysiga almashtiring.',
        '-- Qayta import qilish xavfsiz: avval shu sinov yozuvlari o‘chiriladi.',
        '-- =====================================================================',
        'SET NAMES utf8mb4;',
        "SET time_zone = '+00:00';",
        '',
        "DELETE FROM `anime` WHERE `slug` IN (" + ', '.join(sq(a[0]) for a in A) + ');',
        '',
        '-- Studiyalar (anilist_id — AniList dagi haqiqiy ID emas, sinov uchun)',
        'INSERT INTO `studios` (`anilist_id`, `slug`, `name`, `is_animation_studio`) VALUES',
        ',\n'.join(f"  ({3900000000 + i}, {sq(s.lower().replace(' ', '-').replace('.', ''))}, {sq(s)}, 1)" for i, s in enumerate(studios)),
        'ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);',
        '',
        'INSERT INTO `anime` (`slug`, `title_uz`, `title_orig`, `title_romaji`, `title_english`, `description`, `year`, `type`, `status`, `rating`,',
        '                     `poster`, `backdrop`, `views`, `audio_lang`, `franchise_key`, `season_number`, `is_featured`, `is_premium`, `content_updated_at`) VALUES',
    ]
    rows = []
    n = len(A)
    for i, a in enumerate(A):
        (slug, t, o, r, e, y, typ, st, rt, au, studio, genres, real, seeded, flags, desc, fr) = a
        views = 500 + (hue(slug, 9) * 97) % 24000
        rows.append('  (' + ', '.join([
            sq(slug), sq(t), sq(o), sq(r), sq(e), sq(desc), str(y), sq(typ), sq(st), str(rt),
            sq(f'uploads/demo/posters/{slug}.svg'), sq(f'uploads/demo/backdrops/{slug}.svg'), str(views), sq(au),
            sq(fr[0]) if fr else 'NULL', str(fr[1]) if fr else 'NULL', '1' if 'f' in flags else '0', '1' if 'p' in flags else '0',
            f'UTC_TIMESTAMP() - INTERVAL {(n - i) * 7} HOUR',
        ]) + ')')
        with open(os.path.join(IMG_DIR, 'posters', slug + '.svg'), 'w') as f:
            f.write(poster_svg(a))
        with open(os.path.join(IMG_DIR, 'backdrops', slug + '.svg'), 'w') as f:
            f.write(backdrop_svg(a))
    out.append(',\n'.join(rows) + ';')
    out.append('')
    out.append('-- Janrlar va studiyalar')
    for a in A:
        out.append(f"INSERT IGNORE INTO `anime_genres` (`anime_id`, `genre_id`) SELECT a.id, g.id FROM anime a JOIN genres g ON g.slug IN ({', '.join(sq(g) for g in a[11])}) WHERE a.slug = {sq(a[0])};")
    for a in A:
        sslug = a[10].lower().replace(' ', '-').replace('.', '')
        out.append(f"INSERT IGNORE INTO `anime_studios` (`anime_id`, `studio_id`, `is_main`) SELECT a.id, s.id, 1 FROM anime a JOIN studios s ON s.slug = {sq(sslug)} WHERE a.slug = {sq(a[0])};")
    out.append('')
    out.append('-- Qismlar. Har bir qism alohida VALUES bilan qo‘shiladi: episodes triggerlari anime jadvalini')
    out.append('-- yangilaydi, shuning uchun INSERT ... SELECT ... FROM anime ishlamaydi (MySQL 1442).')
    vid = 0
    for i, a in enumerate(A):
        slug, typ, st, seeded = a[0], a[6], a[7], a[13]
        out.append(f"SET @a = (SELECT id FROM anime WHERE slug = {sq(slug)});")
        eps = []
        if typ == 'film':
            mins = FILM_MIN.get(slug, 110)
            eps.append(f"(@a, 1, 'Film', {mins * 60}, UTC_TIMESTAMP() - INTERVAL {30 + i} DAY)")
        else:
            for k in range(1, seeded + 1):
                # ongoing: last episode came out recently, so "yangi qismlar" has something to show
                ago = (seeded - k) * 7 + (1 if st == 'ongoing' else 40 + i)
                eps.append(f"(@a, {k}, {sq(f'{k}-qism')}, 1440, UTC_TIMESTAMP() - INTERVAL {ago} DAY - INTERVAL {i} HOUR)")
            if st == 'ongoing':
                for j, k in enumerate(range(seeded + 1, seeded + 3)):
                    eps.append(f"(@a, {k}, {sq(f'{k}-qism')}, 1440, UTC_TIMESTAMP() + INTERVAL {1 + j * 7 + i % 5} DAY + INTERVAL {(i * 3) % 12} HOUR)")
        out.append('INSERT INTO `episodes` (`anime_id`, `number`, `title`, `duration_sec`, `published_at`) VALUES ' + ', '.join(eps) + ';')
        url, mime = VIDEOS[vid % len(VIDEOS)]
        vid += 1
        out.append("INSERT INTO `video_sources` (`episode_id`, `provider`, `audio_lang`, `url`, `quality`, `mime_type`) "
                   f"SELECT e.id, 'direct', {sq('sub' if a[9] == 'sub' else 'uzb')}, {sq(url)}, 'auto', {sq(mime)} FROM episodes e WHERE e.anime_id = @a;")
    out.append('')
    out.append('-- Qismlar sonini qayta hisoblash (hosting triggerlarga ruxsat bermagan bo‘lsa ham to‘g‘ri chiqadi)')
    out.append("UPDATE `anime` a SET a.`episodes_count` = (SELECT COUNT(*) FROM `episodes` e WHERE e.`anime_id` = a.`id` AND e.`published_at` IS NOT NULL AND e.`published_at` <= UTC_TIMESTAMP())")
    out.append("  WHERE a.`slug` IN (" + ', '.join(sq(a[0]) for a in A) + ');')
    out.append('')
    out.append('-- Tugadi: 40 ta anime.')
    with open(SQL_OUT, 'w') as f:
        f.write('\n'.join(out) + '\n')
    print('anime rows:', len(A), '->', SQL_OUT)


if __name__ == '__main__':
    main()
