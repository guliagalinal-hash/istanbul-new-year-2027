# Тестовые URL для будущих кампаний (замените домен на preview/production)

UTM сохраняются только после согласия на cookies (в sessionStorage) и попадают в событие `generate_lead` и в заявку.

## Facebook / Instagram
- BG: `https://DOMAIN/bg/?utm_source=facebook&utm_medium=paid_social&utm_campaign=istanbul_ny2027_bg&utm_content=test_a`
- RU: `https://DOMAIN/ru/?utm_source=facebook&utm_medium=paid_social&utm_campaign=istanbul_ny2027_ru&utm_content=test_a`

## Telegram
- RU: `https://DOMAIN/ru/?utm_source=telegram&utm_medium=social&utm_campaign=istanbul_ny2027_ru&utm_content=channel_post`
- BG: `https://DOMAIN/bg/?utm_source=telegram&utm_medium=social&utm_campaign=istanbul_ny2027_bg&utm_content=channel_post`

## Туристические площадки
- `https://DOMAIN/bg/?utm_source=travel_portal&utm_medium=referral&utm_campaign=istanbul_ny2027_bg&utm_content=listing`
- `https://DOMAIN/ru/?utm_source=travel_portal&utm_medium=referral&utm_campaign=istanbul_ny2027_ru&utm_content=listing`

Проверка: открыть URL → «Принять все» → отправить тестовую заявку → в GA4 (DebugView) у `generate_lead` должны быть `utm_*`; в таблице заявок — те же значения.
