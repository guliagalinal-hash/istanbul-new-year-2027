# Новый год 2027 в Стамбуле — лендинг (RU/BG)

Автобусный тур 30.12.2026 – 02.01.2027, от 220 €. Отдельный проект на архитектуре лендинга Grand Hotel Plovdiv
(React 19 + TypeScript + esbuild, пре-рендер двух страниц, Cloudflare Pages + Pages Function). Проект Пловдива не затронут.

## Команды
```
npm install
npm run images        # оптимизация assets-src/images → public/images (WebP + 800 px + og.jpg)
npm run dev           # http://localhost:5173/bg/  /ru/
npm run build         # → dist/
npm run typecheck     # tsc (сайт + функции)
npm run test:inquiry  # офлайн-тесты серверной функции (Google Apps Script замокан)
python3 scripts/e2e-check.py   # браузерные проверки (Playwright) против `npm run preview`
```
URL: `/` → `/bg/` (или ранее выбранный язык), `/ru/`, `/bg/`. Переключатель RU/BG запоминает выбор (localStorage `woe_ist_lang`).

## Cloudflare Pages (preview)
1. Репозиторий `istanbul-new-year-2027` → Cloudflare Pages → Connect to Git. Build command `npm run build`, output `dist`, Node 22.
2. Variables (Build): `SITE_URL` (адрес проекта), `GTM_ID` или `GA4_ID`, `META_PIXEL_ID` (когда будут ID). **`ALLOW_INDEX` не задавать** — preview закрыт от индексации (meta robots, robots.txt, X-Robots-Tag).
3. Variables (Runtime, Encrypted): `GOOGLE_SCRIPT_URL`, `GOOGLE_SCRIPT_TOKEN` — как у лендинга Пловдива. Опционально KV `INQUIRY_KV` (лимиты/дубли между инстансами) и `ALLOWED_ORIGINS`.
4. Production: отдельное подтверждение → `ALLOW_INDEX=1`, свой домен, `SITE_URL`.

## Заявки
Одна модальная форма → `POST /api/inquiry` (`functions/api/inquiry.ts`) → Google Apps Script (тот же механизм, что в Пловдиве: `sendGoogle`).
Защита: Origin, валидация/белые списки, honeypot, лимит 5 заявок/час/IP (хэш IP), идемпотентность по `submissionId`, защита от формул в таблице,
только https://script.google.com, секреты только в переменных Cloudflare. Успех показывается **только** при ответе скрипта `{ok:true}` (или `{success:true}`).
Передаётся: `tour_id=istanbul_ny2027`, язык, имя, телефон, город, число туристов, вариант ужина, комментарий, источник открытия формы, UTM, время (клиент + сервер).
Формат ответа реального скрипта Пловдива не проверялся (код недоступен) — см. `docs/google-apps-script.example.gs`.

## Аналитика и cookies
Consent Mode v2: по умолчанию всё `denied` (inline-скрипт до любых тегов). GTM/GA4 загружаются только после согласия на аналитику/маркетинг,
Meta Pixel — только после маркетингового согласия. События: page_view, view_tour, select_new_year_dinner, form_start, generate_lead (только после ответа сервера ok),
click_phone, click_viber. (`click_email` не используется — email на сайте не показывается; `select_excursion` не используется — выбора экскурсий в форме нет.)
Meta: PageView, ViewContent, Lead. Персональные данные в события не передаются; события не дублируются.

## Данные
`src/data/*` — числа/даты/города/ужины/программа/экскурсии; `src/content/{ru,bg}.ts` — тексты. Неподтверждённое — `src/data/pending.ts` + `pending-confirmations.md` (скрыто).
Юридические данные — `src/config.ts → seller` (пусто = не показывается).

## Форма: «Другой город»
В списке городов выезда есть «Другой город / Друг град» с текстовым полем (2–60 символов, буквы/пробел/точка/апостроф/дефис). Проверка одинакова на клиенте и в `functions/api/inquiry.ts`; в Google Sheets и письмо уходит введённое название (`departure_city`), тип — в `departure_city_type`. Сценарии проверки: `docs/real-submission-tests.md`; аудит текстов: `docs/CONTENT-AUDIT.md`.
