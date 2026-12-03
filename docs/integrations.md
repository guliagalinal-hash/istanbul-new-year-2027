# Интеграции: GA4, Meta Pixel, заявки

## Что подключено в коде
- **GA4 напрямую** (gtag.js), поток `NY Istanbul 2027`, Measurement ID `G-SW76R8YGJQ` (публичный ID, задан по умолчанию в `src/config.ts`, переопределяется переменной сборки `GA4_ID`).
- **GTM не подключён.** Контейнер `GTM-K4G3S6SV` невозможно проверить без доступа к GTM (назначение и теги неизвестны), поэтому GTM_ID пуст. Если задать `GTM_ID`, будет загружен только GTM, а прямой gtag отключится — одновременной отправки двух источников нет.
- **Meta Pixel** `2341022143400167`: PageView, ViewContent, Contact (клик по телефону/Viber), Lead (после ответа сервера ok). Во всех событиях `tour_id=istanbul_ny2027`, `content_ids=istanbul_ny2027`.
- **Consent Mode v2**: всё `denied` по умолчанию; Google-теги загружаются только после согласия, Meta — только после маркетингового.

## События GA4 (все содержат tour_id, language, page_location без query; где применимо — source_section)
| Событие | Когда | Доп. параметры |
|---|---|---|
| page_view | загрузка страницы (авто-page_view отключён) | page_title |
| view_tour | блок стоимости виден ≥40% | value, currency |
| open_form | открытие формы | source_section: header, hero, dinner_restaurant, dinner_cruise, no_dinner, price, extras, contacts, mobile_sticky |
| form_start | первый фокус в форме (раз на открытие) | |
| form_submit | попытка отправки (валидация пройдена) | |
| generate_lead | ответ сервера ok (один раз на заявку) | dinner_option, departure_city, travelers, utm_* |
| form_error | сервер/сеть вернули ошибку | error_type |
| select_new_year_dinner | выбор карточки ужина | dinner_option: gar_gazino, bosphorus_cruise, no_dinner (undecided — вариант по умолчанию в форме) |
| expand_itinerary | раскрытие дня программы | day_number |
| language_switch | переключатель RU/BG | language_from, language_to |
| click_phone, click_viber | клики в блоке контактов и в футере | source_section: contacts / footer |
| click_email, click_telegram, select_excursion | **не используются**: email, Telegram и выбора экскурсий на сайте нет | |

Персональные данные (имя, телефон, комментарий) не отправляются ни в GA4, ни в Meta. UTM читаются в памяти (нужны для записи заявки) и сохраняются в sessionStorage только после согласия; при переключении языка строка запроса сохраняется.

## Действия в интерфейсах (за вами)
### GA4 → Admin → Data streams → NY Istanbul 2027 → Enhanced measurement (шестерёнка)
1. **Выключите «Form interactions»** — иначе автособытия `form_start` / `form_submit` задвоятся с нашими.
2. Оставьте «Page views» включённым (наш `page_view` отправляется с `send_page_view:false`, дублей нет); при желании выключите «Page changes based on browser history events».
3. Создайте custom dimensions (Admin → Custom definitions, область Event): `tour_id`, `language`, `source_section`, `dinner_option`, `departure_city`, `error_type`. Без этого параметры видны в DebugView, но не в отчётах.
4. Отметьте `generate_lead` как key event.
5. Разделение Пловдив/Стамбул: поток (Stream) + hostname + `tour_id`. В отчётах используйте фильтр по потоку или `tour_id`.
6. Проверка: откройте сайт с `?ga_debug=1`, примите cookies → GA4 → Admin → DebugView.

### Meta
Events Manager → пиксель `2341022143400167` → Test events → откройте сайт, примите cookies (маркетинг) → должны появиться PageView, ViewContent, Contact, Lead. Для ретаргетинга Стамбула: аудитория по URL содержит `istanbul-new-year-2027` или по параметру события `tour_id = istanbul_ny2027`.

### Cloudflare Pages → Settings → Variables and Secrets (создайте для **Production и Preview**)
| Имя | Тип | Значение |
|---|---|---|
| `GOOGLE_SCRIPT_URL` | Secret | URL развёртывания Apps Script (`https://script.google.com/macros/s/…/exec`) |
| `GOOGLE_SCRIPT_TOKEN` | Secret | токен скрипта (тот же, что проверяет скрипт) |
| `SITE_URL` | Variable | `https://istanbul-new-year-2027.pages.dev` (на production — боевой адрес) |
| `NODE_VERSION` | Variable | `22` |
(`GTM_ID`, `GA4_ID`, `META_PIXEL_ID` задавать не нужно. `ALLOW_INDEX=1` — только на production после согласования.)
После добавления секретов нужен новый деплой.

## Заявки (Google Apps Script)
Сайт делает `POST /api/inquiry` → функция проверяет Origin, поля, honeypot, лимит и повтор → `POST` в Apps Script с полями:
`token, request_type (LEAD|TEST), sheet, tour_name, tour_id, language, submitted_at, client_time, name, phone, departure_city, travelers, dinner, comment, source, source_section, page_url, utm_source, utm_medium, utm_campaign, utm_content, utm_term, submission_id`.
Заявка с именем, начинающимся с `TEST`, получает `request_type=TEST`. Успех показывается только при ответе скрипта `{"ok":true}`.
Чтобы подключить механизм Пловдива, нужны: исходный код скрипта (без токенов), URL развёртывания и имя токена — см. отчёт. Если скрипт Пловдива нельзя расширить, используйте `docs/google-apps-script.example.gs` как отдельный скрипт того же владельца, с отдельным листом `Istanbul NY2027` и тем же получателем.

## Если форма на Preview выдаёт ошибку отправки
Сервер отвечает пользователю одним сообщением, причина — в логах Pages Function (Cloudflare → Pages → Functions → Real-time logs), без персональных данных:
- `not_configured` (HTTP 503) — на **Preview** не заданы `GOOGLE_SCRIPT_URL` / `GOOGLE_SCRIPT_TOKEN` (переменные Production на Preview не распространяются; Settings → Variables → Preview).
- `script_status NNN` / `script_not_ok html_page` — Apps Script не развёрнут как «Web app, доступ: Anyone», либо URL от старой версии развёртывания, либо вместо JSON пришла страница входа Google.
- `script_not_ok json` — скрипт вернул `ok:false`/`error` (чаще всего неверный токен).
- `forbidden` (403) — запрос с чужого Origin (нужен тот же адрес сайта или `ALLOWED_ORIGINS`).
Принимаемые ответы скрипта: `{ok:true}`, `{success:true}`, `{status|result:'success'|'ok'}`, простой текст `OK`.

## Meta: почему не уходил Lead (исправлено)
Собственная заглушка `fbq` всегда складывала вызовы в `fbq.queue` и не проверяла `callMethod`. Библиотека `fbevents.js` обрабатывает очередь один раз при загрузке: поэтому `PageView` (вызванный до загрузки) уходил, а всё, что вызывалось позже — `Lead`, `ViewContent`, `Contact` — оставалось в очереди и не отправлялось. Теперь используется стандартная заглушка Meta (`callMethod`/`push`/`version`), `consent` вызывается до `init`, `Lead` и `Contact` дедуплицируются по `eventID`.
Как проверять в Network: фильтр `facebook.com/tr`, поле `ev=Lead` / `ev=Contact` (длинные запросы Meta может отправлять POST — смотрите Payload). В Events Manager → Test events: Lead после отправки заявки; Contact при кликах на телефон, Viber, email.
Тесты (`scripts/e2e-analytics.py`) теперь имитируют реальный `fbevents.js` (callMethod), поэтому прежняя ошибка ими ловится.
