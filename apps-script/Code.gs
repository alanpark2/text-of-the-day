/**
 * Library lunch text of the day.
 *
 * Reads spreadsheet 1ZCqAVDprxSWNnJGzHRjzAf6wW4gQNVS-mQ6kBO-g7eo.
 * Push changes with `npm run script:push` (clasp). Deploy as a web app:
 * Execute as me, Who has access: Anyone. Set script property LUNCH_TOKEN.
 * The phone calls /exec?token=... because Apps Script cannot see custom headers.
 *
 * Day rule matches lib/rotation.ts. Shared examples:
 * anchor 2026-12-16, messages one/two/three, days all:
 *   2026-12-16 -> index 0 "one"
 *   2026-12-18 -> index 2 "three"
 *   2026-12-19 -> index 0 "one" (wrap)
 * days weekdays:
 *   2026-12-18 -> index 2 "three"
 *   2026-12-19 -> skip, next 2026-12-21 index 0 "one"
 *   2026-12-21 -> index 0 "one"
 */

var SPREADSHEET_ID = "1ZCqAVDprxSWNnJGzHRjzAf6wW4gQNVS-mQ6kBO-g7eo";
var SKIP_VALUES = { no: true, false: true, "0": true, n: true };

function spreadsheet_() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function doGet(e) {
  var expected = PropertiesService.getScriptProperties().getProperty("LUNCH_TOKEN") || "";
  var provided = e && e.parameter && e.parameter.token ? String(e.parameter.token) : "";
  if (!expected || provided !== expected) {
    var message = expected
      ? "Unauthorized"
      : "Set the LUNCH_TOKEN script property, then deploy a new version.";
    return json_({ ok: false, error: message });
  }
  try {
    return json_(buildPayload_());
  } catch (err) {
    return json_({
      ok: false,
      error: err && err.message ? String(err.message) : "The sheet could not be read.",
    });
  }
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function buildPayload_() {
  var spreadsheet;
  try {
    spreadsheet = spreadsheet_();
  } catch (err) {
    return {
      ok: false,
      error:
        err && err.message
          ? String(err.message)
          : "The script could not open the spreadsheet. Confirm this Google account can edit it.",
    };
  }

  var messageSheet = readSheet_(spreadsheet, "Messages");
  var phoneSheet = readSheet_(spreadsheet, "Phones");
  var settingSheet = readSheet_(spreadsheet, "Settings");
  if (!messageSheet) return { ok: false, error: "Add a tab named Messages." };
  if (!phoneSheet) return { ok: false, error: "Add a tab named Phones." };
  if (!settingSheet) return { ok: false, error: "Add a tab named Settings." };
  if (messageSheet.headers.indexOf("message") === -1) {
    return { ok: false, error: "The Messages tab needs a message column." };
  }
  if (phoneSheet.headers.indexOf("phone") === -1) {
    return { ok: false, error: "The Phones tab needs a phone column." };
  }
  if (settingSheet.headers.indexOf("key") === -1 || settingSheet.headers.indexOf("value") === -1) {
    return { ok: false, error: "The Settings tab needs key and value columns." };
  }

  var timezone = readTimezone_(settingSheet.rows);
  var settings = [];
  for (var i = 0; i < settingSheet.rows.length; i++) {
    settings.push({
      key: cellString_(settingSheet.rows[i].key, timezone),
      value: cellString_(settingSheet.rows[i].value, timezone),
    });
  }
  var parsed = parseSettings_(settings);
  if (!parsed.ok) return parsed;

  var messages = normalizeMessages_(messageSheet.rows, parsed.timezone);
  var activeMessages = messages.filter(function (message) {
    return message.active;
  });
  if (activeMessages.length === 0) {
    return { ok: false, error: "Add at least one message on the Messages tab." };
  }

  var recipients = normalizeRecipients_(phoneSheet.rows, parsed.timezone);
  var phones = recipients
    .filter(function (recipient) {
      return recipient.active;
    })
    .map(function (recipient) {
      return recipient.phone;
    });

  var today;
  try {
    today = Utilities.formatDate(new Date(), parsed.timezone, "yyyy-MM-dd");
  } catch (err) {
    return { ok: false, error: 'timezone "' + parsed.timezone + '" is not a valid IANA time zone.' };
  }
  if (!parseIsoDate_(today)) return { ok: false, error: "Could not read today's date." };
  if (dayDiff_(parsed.anchorDate, today) < 0) {
    return {
      ok: false,
      error:
        "Today (" +
        today +
        ") is before anchorDate (" +
        parsed.anchorDate +
        "). Nothing sends until then.",
    };
  }

  var messageCount = activeMessages.length;
  if (parsed.days === "weekdays" && isWeekend_(today)) {
    var nextDate = nextSendingDate_(today, parsed.days);
    var nextOffset = sendingIndex_(parsed.anchorDate, nextDate, parsed.days);
    if (nextOffset === null || nextOffset < 0) {
      return { ok: false, error: "Could not find the next weekday to send." };
    }
    var nextMessageIndex = nextOffset % messageCount;
    return {
      ok: true,
      skip: true,
      date: today,
      timezone: parsed.timezone,
      anchorDate: parsed.anchorDate,
      days: parsed.days,
      messageIndex: null,
      messageCount: messageCount,
      message: "",
      nextDate: nextDate,
      nextMessage: activeMessages[nextMessageIndex].text,
      nextMessageIndex: nextMessageIndex,
      phones: [],
      recipients: recipients,
      messages: messages,
      reason:
        "No text on " +
        formatCivilDate_(today) +
        ". The next text goes out " +
        formatCivilDate_(nextDate) +
        ".",
    };
  }

  var offset = sendingIndex_(parsed.anchorDate, today, parsed.days);
  if (offset === null || offset < 0) {
    return { ok: false, error: "Could not choose today's message." };
  }
  var messageIndex = offset % messageCount;
  var followingDate = nextSendingDate_(today, parsed.days);
  var followingOffset = sendingIndex_(parsed.anchorDate, followingDate, parsed.days);
  if (followingOffset === null || followingOffset < 0) {
    return { ok: false, error: "Could not choose the next message." };
  }
  var followingIndex = followingOffset % messageCount;
  return {
    ok: true,
    skip: false,
    date: today,
    timezone: parsed.timezone,
    anchorDate: parsed.anchorDate,
    days: parsed.days,
    messageIndex: messageIndex,
    messageCount: messageCount,
    message: activeMessages[messageIndex].text,
    nextDate: followingDate,
    nextMessage: activeMessages[followingIndex].text,
    nextMessageIndex: followingIndex,
    phones: phones,
    recipients: recipients,
    messages: messages,
    reason: "",
  };
}

function readTimezone_(rows) {
  for (var i = 0; i < rows.length; i++) {
    if (cellString_(rows[i].key, "UTC").trim().toLowerCase() === "timezone") {
      var value = cellString_(rows[i].value, "UTC").trim();
      if (value) return value;
    }
  }
  return "America/Denver";
}

function readSheet_(spreadsheet, name) {
  var wanted = name.toLowerCase();
  var sheets = spreadsheet.getSheets();
  var sheet = null;
  for (var i = 0; i < sheets.length; i++) {
    if (sheets[i].getName().trim().toLowerCase() === wanted) sheet = sheets[i];
  }
  if (!sheet) return null;
  var values = sheet.getDataRange().getValues();
  if (!values || values.length === 0) return { headers: [], rows: [] };
  var headers = [];
  for (var c = 0; c < values[0].length; c++) {
    headers.push(cellString_(values[0][c], "UTC").trim().toLowerCase());
  }
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = {};
    for (var h = 0; h < headers.length; h++) {
      if (!headers[h]) continue;
      row[headers[h]] = values[r][h];
    }
    rows.push(row);
  }
  return { headers: headers, rows: rows };
}

function cellString_(value, timeZone) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, timeZone || "America/Denver", "yyyy-MM-dd");
  }
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (typeof value === "number" && isFinite(value)) {
    if (Math.abs(value - Math.round(value)) < 1e-6) return String(Math.round(value));
    return String(value);
  }
  if (value === null || value === undefined || value === "") return "";
  return String(value).trim();
}

function parseIsoDate_(value) {
  var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value).trim());
  if (!match) return null;
  var year = Number(match[1]);
  var month = Number(match[2]);
  var day = Number(match[3]);
  var utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return { year: year, month: month, day: day };
}

function dayNumber_(iso) {
  var parsed = parseIsoDate_(iso);
  if (!parsed) throw new Error("Invalid date " + iso);
  return Math.floor(Date.UTC(parsed.year, parsed.month - 1, parsed.day) / 86400000);
}

function formatDayNumber_(day) {
  return new Date(day * 86400000).toISOString().slice(0, 10);
}

function isWeekend_(iso) {
  var weekday = new Date(dayNumber_(iso) * 86400000).getUTCDay();
  return weekday === 0 || weekday === 6;
}

function dayDiff_(from, to) {
  return dayNumber_(to) - dayNumber_(from);
}

function weekdayCountInclusive_(from, to) {
  var start = dayNumber_(from);
  var end = dayNumber_(to);
  if (end < start) return 0;
  var count = 0;
  for (var day = start; day <= end; day++) {
    var weekday = new Date(day * 86400000).getUTCDay();
    if (weekday !== 0 && weekday !== 6) count++;
  }
  return count;
}

function nextSendingDate_(today, days) {
  var day = dayNumber_(today) + 1;
  for (var i = 0; i < 14; i++) {
    var iso = formatDayNumber_(day);
    if (days === "all" || !isWeekend_(iso)) return iso;
    day++;
  }
  return formatDayNumber_(day);
}

function sendingIndex_(anchor, today, days) {
  if (dayDiff_(anchor, today) < 0) return null;
  if (days === "weekdays") {
    if (isWeekend_(today)) return null;
    return weekdayCountInclusive_(anchor, today) - 1;
  }
  return dayDiff_(anchor, today);
}

function formatCivilDate_(iso) {
  var parsed = parseIsoDate_(iso);
  if (!parsed) return iso;
  var noon = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12));
  return Utilities.formatDate(noon, "UTC", "EEEE, MMMM d, yyyy");
}

function isIncluded_(value) {
  var normalized = String(value || "").trim().toLowerCase();
  if (!normalized) return true;
  return !SKIP_VALUES[normalized];
}

function phoneKey_(phone) {
  var digits = String(phone).replace(/\D/g, "");
  return digits || String(phone).trim();
}

function normalizeMessages_(rows, timeZone) {
  var messages = [];
  var rotationIndex = 0;
  for (var i = 0; i < rows.length; i++) {
    var text = cellString_(rows[i].message, timeZone).trim();
    if (!text) continue;
    var active = isIncluded_(cellString_(rows[i].active, timeZone));
    messages.push({
      text: text,
      active: active,
      rotationIndex: active ? rotationIndex++ : null,
    });
  }
  return messages;
}

function normalizeRecipients_(rows, timeZone) {
  var seen = {};
  var recipients = [];
  for (var i = 0; i < rows.length; i++) {
    var phone = cellString_(rows[i].phone, timeZone).trim();
    if (!phone) continue;
    var key = phoneKey_(phone);
    if (seen[key]) continue;
    seen[key] = true;
    recipients.push({
      phone: phone,
      name: cellString_(rows[i].name, timeZone).trim(),
      active: isIncluded_(cellString_(rows[i].active, timeZone)),
    });
  }
  return recipients;
}

function parseSettings_(rows) {
  var values = {};
  for (var i = 0; i < rows.length; i++) {
    var key = String(rows[i].key || "").trim().toLowerCase();
    if (!key) continue;
    values[key] = String(rows[i].value || "").trim();
  }
  var anchorDate = values.anchordate || "";
  if (!anchorDate) {
    return {
      ok: false,
      error: "Add anchorDate to the Settings tab (YYYY-MM-DD). That date sends the first message.",
    };
  }
  if (!parseIsoDate_(anchorDate)) {
    return { ok: false, error: "anchorDate must be a real date in YYYY-MM-DD form." };
  }
  var timezone = values.timezone || "America/Denver";
  try {
    Utilities.formatDate(new Date(), timezone, "yyyy-MM-dd");
  } catch (err) {
    return { ok: false, error: 'timezone "' + timezone + '" is not a valid IANA time zone.' };
  }
  var days = (values.days || "all").toLowerCase();
  if (days !== "all" && days !== "weekdays") {
    return { ok: false, error: 'days must be "all" or "weekdays".' };
  }
  return { ok: true, anchorDate: anchorDate, timezone: timezone, days: days };
}
