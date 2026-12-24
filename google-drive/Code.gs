/**
 * Receives milestone projects from the roadmap website, saves them in this
 * Google Sheet, and gives each student their own status and feedback.
 *
 * Setup steps are in README.md, in the same repository as the website.
 */

// true: you get an email each time a student hands something in.
var EMAIL_ME = true;

var SHEET = 'Submissions';
var HEADERS = ['Received', 'Milestone', 'Student', 'Project link', 'Status', 'Score', 'Feedback',
  'Description', 'How AI was used', 'Demo link', 'Checklist', 'Assessment', 'Student code', 'Entry id'];
var STATUSES = ['Waiting for review', 'In review', 'Changes requested', 'Approved'];
var DAILY_LIMIT = 200;   // stops a stranger from filling the sheet

/** A student hands in a project. */
function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    var problem = check_(d);
    if (problem) return reply_({ ok: false, error: problem });

    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var sheet = sheet_();
      var rows = rows_(sheet);
      // The same entry sent twice (a slow connection, a second click) is saved once.
      if (rows.some(function (r) { return r[13] === d.id; })) return reply_({ ok: true });
      var dayAgo = Date.now() - 24 * 60 * 60 * 1000;
      var today = rows.filter(function (r) { return new Date(r[0]).getTime() > dayAgo; });
      if (today.length >= DAILY_LIMIT) return reply_({ ok: false, error: 'Too many entries today. Try again tomorrow.' });

      sheet.appendRow([new Date(), Number(d.milestone), safe_(d.student), safe_(d.link), STATUSES[0], '', '',
        safe_(d.about), safe_(d.ai), safe_(d.demo), safe_(d.checklist), safe_(d.assessment), d.code, d.id]);
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
    if (EMAIL_ME) tell_(d);
    return reply_({ ok: true });
  } catch (err) {
    console.error(err);
    return reply_({ ok: false, error: 'The entry could not be saved.' });
  }
}

/** The website asks for one student's entries, using that student's private code. */
function doGet(e) {
  var code = String((e && e.parameter && e.parameter.student) || '');
  if (!/^[a-z][a-z0-9]{15}$/.test(code)) return reply_({ ok: true, entries: [] });
  var entries = rows_(sheet_())
    .filter(function (r) { return r[12] === code; })
    .map(function (r) {
      return { received: new Date(r[0]).toISOString(), milestone: r[1], link: r[3],
        status: String(r[4]), score: String(r[5]), feedback: String(r[6]) };
    })
    .reverse();
  return reply_({ ok: true, entries: entries });
}

function check_(d) {
  if (!d || typeof d !== 'object') return 'The entry is empty.';
  if (!/^[1-5]$/.test(String(d.milestone))) return 'The milestone number is wrong.';
  if (!/^[a-z][a-z0-9]{15}$/.test(String(d.code)) || !/^[a-z][a-z0-9]{15}$/.test(String(d.id))) return 'The student code is wrong.';
  if (!String(d.student || '').trim()) return 'The name is missing.';
  if (!/^https?:\/\/\S+$/.test(String(d.link || ''))) return 'The project link is wrong.';
  if (d.demo && !/^https?:\/\/\S+$/.test(String(d.demo))) return 'The demo link is wrong.';
  var limits = { student: 60, link: 300, demo: 300, about: 1500, ai: 1000, checklist: 1500, assessment: 40 };
  for (var k in limits) if (String(d[k] || '').length > limits[k]) return 'One of the answers is too long.';
  return '';
}

/** Text that starts like a formula is kept as plain text. */
function safe_(value) {
  var text = String(value || '');
  return /^\s*[=+\-@]/.test(text) ? "'" + text : text;
}

function rows_(sheet) {
  var last = sheet.getLastRow();
  return last < 2 ? [] : sheet.getRange(2, 1, last - 1, HEADERS.length).getValues();
}

/** Finds the Submissions tab, or makes it the first time. */
function sheet_() {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = book.getSheetByName(SHEET);
  if (sheet) return sheet;
  sheet = book.insertSheet(SHEET, 0);
  sheet.appendRow(HEADERS);
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  [130, 80, 120, 240, 150, 60, 360, 360, 280, 200, 280, 100, 150, 150].forEach(function (w, i) {
    sheet.setColumnWidth(i + 1, w);
  });
  sheet.getRange('A2:N').setWrap(true).setVerticalAlignment('top');
  sheet.getRange('E2:E').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build());
  return sheet;
}

function tell_(d) {
  try {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(),
      'Milestone ' + d.milestone + ' from ' + String(d.student).replace(/\s+/g, ' '),
      'Project: ' + d.link + '\n\n' + d.about + '\n\nReview it here: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl());
  } catch (err) {
    console.error(err);   // the entry is already saved, so a failed email is not a failed hand-in
  }
}

function reply_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

/** Run this once from the editor. It makes the Submissions tab and asks for permission. */
function setup() {
  sheet_();
  MailApp.getRemainingDailyQuota();
}
