/**
 * EXAMPLE ONLY — the real script used by the Plovdiv landing was not available to the author of this project.
 * Use the existing Plovdiv script as the source of truth and make sure it (a) checks `token`,
 * (b) appends a row with the fields below, (c) answers JSON {"ok":true}. Keep the token in Script Properties.
 */
function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  var props = PropertiesService.getScriptProperties();
  if (data.token !== props.getProperty('TOKEN')) return out({ ok: false, error: 'forbidden' });
  var sheet = SpreadsheetApp.openById(props.getProperty('SHEET_ID')).getSheetByName('istanbul') ||
              SpreadsheetApp.openById(props.getProperty('SHEET_ID')).insertSheet('istanbul');
  sheet.appendRow([data.submitted_at, data.tour_id, data.language, data.name, data.phone, data.departure_city, data.travelers,
                   data.dinner, data.comment, data.source, data.utm_source || '', data.utm_medium || '', data.utm_campaign || '',
                   data.utm_term || '', data.utm_content || '', data.submission_id]);
  return out({ ok: true });
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
