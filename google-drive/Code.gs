/**
 * Receives milestone projects from the roadmap website, saves them in this
 * Google Sheet, and gives each student their own status and feedback.
 *
 * Setup steps are in README.md, in the same repository as the website.
 */

// true: you get an email each time a student hands something in.
var EMAIL_ME = true;

// The address of the website. Personal links for students start with it.
var SITE = 'https://kinghighshow.github.io/AI_ML_RoadMap/';

var SHEET = 'Submissions';
var HEADERS = ['Received', 'Milestone', 'Student ID', 'Student', 'Project link', 'Status', 'Score', 'Feedback',
  'Description', 'How AI was used', 'Demo link', 'Checklist', 'Assessment', 'Student code', 'Entry id'];
var STATUSES = ['Waiting for review', 'In review', 'Changes requested', 'Approved'];
var DAILY_LIMIT = 200;   // stops a stranger from filling the sheet

var PEOPLE = 'Students';
var PEOPLE_HEADERS = ['Student ID', 'Name', 'Access', 'Progress', 'Last seen',
  'Personal link (send this to the student)', 'Private code', 'Saved data (do not edit)'];

/** The website sends a project, or a student's progress. */
function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (d && d.action === 'sync') return reply_(sync_(d));
    var problem = check_(d);
    if (problem) return reply_({ ok: false, error: problem });

    ready_();
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var sheet = book_().getSheetByName(SHEET);
      var person = person_(d.code);
      if (!person) return reply_({ ok: false, error: 'Open the personal link from your teacher first, then send again.' });
      if (!person.on) return reply_({ ok: false, error: 'Your teacher has paused your access.' });
      d.student = person.name || person.id;
      d.studentId = person.id;
      var rows = rows_(sheet);
      // The same entry sent twice (a slow connection, a second click) is saved once.
      if (rows.some(function (r) { return r[14] === d.id; })) return reply_({ ok: true });
      var dayAgo = Date.now() - 24 * 60 * 60 * 1000;
      var today = rows.filter(function (r) { return new Date(r[0]).getTime() > dayAgo; });
      if (today.length >= DAILY_LIMIT) return reply_({ ok: false, error: 'Too many entries today. Try again tomorrow.' });

      sheet.appendRow([new Date(), Number(d.milestone), safe_(d.studentId), safe_(d.student), safe_(d.link), STATUSES[0], '', '',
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
  ready_();
  if (!CODE.test(code)) return reply_({ ok: true, student: null, entries: [] });
  var person = person_(code);
  if (person && !person.on) return reply_({ ok: true, student: public_(person), entries: [] });
  var entries = rows_(book_().getSheetByName(SHEET))
    .filter(function (r) { return r[13] === code; })
    .map(function (r) {
      return { received: new Date(r[0]).toISOString(), milestone: r[1], link: r[4],
        status: String(r[5]), score: String(r[6]), feedback: String(r[7]) };
    })
    .reverse();
  return reply_({ ok: true, student: public_(person), entries: entries });
}

/** You type a student ID and a name in the Students tab. The link appears by itself. */
function onEdit(e) {
  if (e && e.range && e.range.getSheet().getName() === PEOPLE) links_(e.range.getSheet());
}

var CODE = /^[a-z][a-z0-9]{15}$/;

function check_(d) {
  if (!d || typeof d !== 'object') return 'The entry is empty.';
  if (!/^[1-5]$/.test(String(d.milestone))) return 'The milestone number is wrong.';
  if (!CODE.test(String(d.code)) || !CODE.test(String(d.id))) return 'The student code is wrong.';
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

function book_() { return SpreadsheetApp.getActiveSpreadsheet(); }

/** The student who owns a private code, or null when you have not added them. */
function person_(code) {
  var sheet = book_().getSheetByName(PEOPLE), last = sheet.getLastRow();
  if (last < 2) return null;
  var rows = sheet.getRange(2, 1, last - 1, 8).getValues();
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (r[6] === code && String(r[0]).trim()) {
      return { row: i + 2, id: String(r[0]).trim(), name: String(r[1]).trim(), on: !/^\s*off\s*$/i.test(String(r[2])), seen: r[4], saved: String(r[7] || '') };
    }
  }
  return null;
}

/** The part of a student's row that their own browser may see. */
function public_(person) { return person ? { id: person.id, name: person.name, on: person.on } : null; }

/**
 * Keeps a student's progress in the Students tab. Every item carries the time it
 * changed, so work from two devices is joined and the newest version of each item wins.
 */
function sync_(d) {
  if (!CODE.test(String(d.code))) return { ok: false, error: 'The student code is wrong.' };
  ready_();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var person = person_(d.code);
    if (!person || !person.on) return { ok: true, student: public_(person), data: {} };
    var data = {}, changed = false;
    try { data = clean_(JSON.parse(person.saved || '{}')); } catch (err) { console.error(err); }
    var sent = clean_(d.data);
    for (var k in sent) if (!data[k] || sent[k][1] > data[k][1]) { data[k] = sent[k]; changed = true; }
    var text = JSON.stringify(data), sheet = book_().getSheetByName(PEOPLE);
    if (text.length > 45000) return { ok: false, error: 'There is too much saved text.' };
    if (changed) {
      sheet.getRange(person.row, 8).setValue(text);
      sheet.getRange(person.row, 4).setValue(count_(data, 'week') + ' of 18 weeks, ' + count_(data, 'mile') + ' of 5 milestones');
    }
    if (changed || !person.seen || Date.now() - new Date(person.seen).getTime() > 600000) sheet.getRange(person.row, 5).setValue(new Date());
    SpreadsheetApp.flush();
    return { ok: true, student: public_(person), data: data };
  } finally {
    lock.releaseLock();
  }
}

function count_(data, word) {
  return Object.keys(data).filter(function (k) { return k.indexOf(word) === 0 && data[k][0] === true; }).length;
}

/** Lets through only the items the website saves: ticks, scores, the current step and unsent drafts. */
function clean_(data) {
  var out = {}, latest = Date.now() + 60000;
  if (!data || typeof data !== 'object') return out;
  Object.keys(data).forEach(function (k) {
    var item = data[k];
    if (!/^(week|mile|quiz|exam|draft|step-week|step-mile)\d{1,2}$/.test(k) || !Array.isArray(item) || typeof item[1] !== 'number') return;
    var v = item[0], fine = v === null || typeof v === 'boolean' || typeof v === 'number' || (typeof v === 'string' && v.length <= 40);
    if (/^draft/.test(k) && v && typeof v === 'object' && JSON.stringify(v).length <= 7000) fine = true;
    if (fine) out[k] = [v, Math.min(item[1], latest)];
  });
  return out;
}

/** Gives every student in the list a private code and a personal link. */
function links_(sheet) {
  var last = sheet.getLastRow();
  if (last < 2) return;
  var rows = sheet.getRange(2, 1, last - 1, 8).getValues(), seen = {}, codes = {};
  rows.forEach(function (r, i) {
    var id = String(r[0]).trim(), code = String(r[6]);
    if (!id && !code) return;
    if (!CODE.test(code) || codes[code]) code = 'a' + Utilities.getUuid().replace(/-/g, '').slice(0, 12) + Utilities.getUuid().slice(0, 3);
    codes[code] = true;
    var link = !id ? 'Add a student ID' : seen[id.toLowerCase()] ? 'This student ID is already used above' : SITE + '#me=' + code;
    if (id) seen[id.toLowerCase()] = true;
    if (r[5] !== link || r[6] !== code) sheet.getRange(i + 2, 6, 1, 2).setValues([[link, code]]);
    if (id && !String(r[2]).trim()) sheet.getRange(i + 2, 3).setValue('On');
  });
}

/** Makes the two tabs the first time, and adds the Student ID column to an older sheet. */
function ready_() {
  var sheet = book_().getSheetByName(SHEET);
  var people = book_().getSheetByName(PEOPLE);
  if (sheet && people && sheet.getRange(1, 3).getValue() === HEADERS[2] && people.getRange(1, 3).getValue() === PEOPLE_HEADERS[2]) return;
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    sheet = sheet_();
    if (sheet.getRange(1, 3).getValue() !== HEADERS[2]) {
      sheet.insertColumnBefore(3);
      sheet.getRange(1, 3).setValue(HEADERS[2]);
      sheet.setColumnWidth(3, 100);
    }
    people_();
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function people_() {
  var sheet = book_().getSheetByName(PEOPLE);
  if (sheet && sheet.getRange(1, 3).getValue() === PEOPLE_HEADERS[2]) return sheet;
  if (sheet) for (var n = 0; n < 3; n++) sheet.insertColumnBefore(3);   // an earlier version of this tab had four columns
  else sheet = book_().insertSheet(PEOPLE, 1);
  sheet.getRange(1, 1, 1, 8).setValues([PEOPLE_HEADERS]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  [110, 180, 70, 230, 140, 560, 170, 200].forEach(function (w, i) { sheet.setColumnWidth(i + 1, w); });
  sheet.getRange('A2:B').setNumberFormat('@');   // keeps an ID such as 001 as you typed it
  sheet.getRange('C2:C').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['On', 'Off'], true).build());
  return sheet;
}

/** Finds the Submissions tab, or makes it the first time. */
function sheet_() {
  var book = book_();
  var sheet = book.getSheetByName(SHEET);
  if (sheet) return sheet;
  sheet = book.insertSheet(SHEET, 0);
  sheet.appendRow(HEADERS);
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  [130, 80, 100, 120, 240, 150, 60, 360, 360, 280, 200, 280, 100, 150, 150].forEach(function (w, i) {
    sheet.setColumnWidth(i + 1, w);
  });
  sheet.getRange('A2:O').setWrap(true).setVerticalAlignment('top');
  sheet.getRange('F2:F').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build());
  return sheet;
}

function tell_(d) {
  try {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(),
      'Milestone ' + d.milestone + ' from ' + (d.studentId ? d.studentId + ' ' : '') + String(d.student).replace(/\s+/g, ' '),
      'Project: ' + d.link + '\n\n' + d.about + '\n\nReview it here: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl());
  } catch (err) {
    console.error(err);   // the entry is already saved, so a failed email is not a failed hand-in
  }
}

function reply_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

/** Run this once from the editor. It makes the two tabs and asks for permission. */
function setup() {
  ready_();
  links_(people_());
  MailApp.getRemainingDailyQuota();
}
