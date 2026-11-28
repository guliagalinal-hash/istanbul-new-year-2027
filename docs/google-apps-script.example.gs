/**
 * ПРИМЕР отдельного Apps Script для заявок Стамбула. Нужен ТОЛЬКО если действующий скрипт Пловдива нельзя безопасно
 * расширить (он не изменяется без согласования). Развёртывание: Deploy → Web app → Execute as: Me, Access: Anyone.
 * Секреты хранятся в Script properties: TOKEN, SHEET_ID, NOTIFY_EMAIL (тот же получатель, что у заявок Пловдива).
 * Сайт отправляет JSON с полями ниже и считает заявку принятой ТОЛЬКО при ответе {"ok":true}.
 */
function doPost(e) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var d = JSON.parse(e.postData.contents);
    var props = PropertiesService.getScriptProperties();
    if (!d.token || d.token !== props.getProperty('TOKEN')) return out({ ok: false, error: 'forbidden' });
    var ss = SpreadsheetApp.openById(props.getProperty('SHEET_ID'));
    var sh = ss.getSheetByName('Istanbul NY2027') || ss.insertSheet('Istanbul NY2027');
    if (sh.getLastRow() === 0) sh.appendRow(['submitted_at','request_type','tour_id','tour_name','language','name','phone','departure_city','travelers','dinner','comment','source_section','page_url','utm_source','utm_medium','utm_campaign','utm_content','utm_term','submission_id','client_time']);
    // duplicate protection by submission_id
    var ids = sh.getLastRow() > 1 ? sh.getRange(2, 19, sh.getLastRow() - 1, 1).getValues().flat() : [];
    if (ids.indexOf(d.submission_id) === -1) {
      sh.appendRow([d.submitted_at, d.request_type, d.tour_id, d.tour_name, d.language, d.name, d.phone, d.departure_city, d.travelers, d.dinner, d.comment,
                    d.source_section, d.page_url, d.utm_source || '', d.utm_medium || '', d.utm_campaign || '', d.utm_content || '', d.utm_term || '', d.submission_id, d.client_time || '']);
      var to = props.getProperty('NOTIFY_EMAIL');
      if (to) MailApp.sendEmail(to, (d.request_type === 'TEST' ? '[TEST] ' : '') + 'Заявка: Новый год в Стамбуле (' + d.language + ')',
        'Тур: ' + d.tour_name + '\nИмя: ' + d.name + '\nТелефон/Viber: ' + d.phone + '\nГород: ' + d.departure_city + '\nТуристов: ' + d.travelers +
        '\nУжин: ' + d.dinner + '\nКомментарий: ' + d.comment + '\nИсточник формы: ' + d.source_section + '\nUTM: ' + [d.utm_source, d.utm_medium, d.utm_campaign, d.utm_content, d.utm_term].join(' / ') +
        '\nСтраница: ' + d.page_url + '\nВремя: ' + d.submitted_at);
    }
    return out({ ok: true });
  } catch (err) { return out({ ok: false, error: 'exception' }); }
  finally { lock.releaseLock(); }
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
