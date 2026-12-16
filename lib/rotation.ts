// Shared examples. Keep these in lib/rotation.test.ts and apps-script/Code.gs.
// anchor 2026-12-16, messages one/two/three, days all:
//   2026-12-16 -> index 0 "one"
//   2026-12-18 -> index 2 "three"
//   2026-12-19 -> index 0 "one" (wrap)
// days weekdays:
//   2026-12-18 -> index 2 "three"
//   2026-12-19 -> skip, next 2026-12-21 index 0 "one"
//   2026-12-21 -> index 0 "one"

export type DayMode = "all" | "weekdays";

export type LunchMessage = {
  text: string;
  active: boolean;
  rotationIndex: number | null;
};

export type LunchRecipient = {
  phone: string;
  name: string;
  active: boolean;
};

export type LunchSuccess = {
  ok: true;
  skip: boolean;
  date: string;
  timezone: string;
  anchorDate: string;
  days: DayMode;
  messageIndex: number | null;
  messageCount: number;
  message: string;
  nextDate: string;
  nextMessage: string;
  nextMessageIndex: number | null;
  phones: string[];
  recipients: LunchRecipient[];
  messages: LunchMessage[];
  reason: string;
};

export type LunchFailure = {
  ok: false;
  error: string;
};

export type LunchPayload = LunchSuccess | LunchFailure;

export type LunchView =
  | { source: "sample"; payload: LunchSuccess }
  | { source: "sheet"; payload: LunchSuccess; scriptUrl: string }
  | {
      source: "error";
      error: string;
      scriptConfigured: boolean;
      scriptUrl: string | null;
    };

export type MessageInput = { message: string; active: string };
export type PhoneInput = { phone: string; name: string; active: string };
export type SettingInput = { key: string; value: string };

const SKIP_VALUES = new Set(["no", "false", "0", "n"]);
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseIsoDate(
  value: string,
): { year: number; month: number; day: number } | null {
  const match = ISO_DATE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function dayNumber(iso: string): number {
  const parsed = parseIsoDate(iso);
  if (!parsed) {
    throw new Error(`Invalid date ${iso}`);
  }
  return Math.floor(Date.UTC(parsed.year, parsed.month - 1, parsed.day) / 86400000);
}

export function formatDayNumber(day: number): string {
  return new Date(day * 86400000).toISOString().slice(0, 10);
}

export function isWeekend(iso: string): boolean {
  const weekday = new Date(dayNumber(iso) * 86400000).getUTCDay();
  return weekday === 0 || weekday === 6;
}

export function dayDiff(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from);
}

export function weekdayCountInclusive(from: string, to: string): number {
  const start = dayNumber(from);
  const end = dayNumber(to);
  if (end < start) return 0;
  let count = 0;
  for (let day = start; day <= end; day += 1) {
    const weekday = new Date(day * 86400000).getUTCDay();
    if (weekday !== 0 && weekday !== 6) count += 1;
  }
  return count;
}

export function nextSendingDate(today: string, days: DayMode): string {
  let day = dayNumber(today) + 1;
  for (let i = 0; i < 14; i += 1) {
    const iso = formatDayNumber(day);
    if (days === "all" || !isWeekend(iso)) return iso;
    day += 1;
  }
  return formatDayNumber(day);
}

export function sendingIndex(
  anchor: string,
  today: string,
  days: DayMode,
): number | null {
  if (dayDiff(anchor, today) < 0) return null;
  if (days === "weekdays") {
    if (isWeekend(today)) return null;
    return weekdayCountInclusive(anchor, today) - 1;
  }
  return dayDiff(anchor, today);
}

export function formatCivilDate(iso: string): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  const noon = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(noon);
}

export function civilDateInTimeZone(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) {
    throw new Error(`Could not read the date in ${timeZone}`);
  }
  return `${year}-${month}-${day}`;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function isIncluded(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return true;
  return !SKIP_VALUES.has(normalized);
}

export function phoneKey(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits || phone.trim();
}

export function normalizeMessages(rows: MessageInput[]): LunchMessage[] {
  const messages: LunchMessage[] = [];
  let rotationIndex = 0;
  for (const row of rows) {
    const text = row.message.trim();
    if (!text) continue;
    const active = isIncluded(row.active);
    messages.push({
      text,
      active,
      rotationIndex: active ? rotationIndex++ : null,
    });
  }
  return messages;
}

export function normalizeRecipients(rows: PhoneInput[]): LunchRecipient[] {
  const seen = new Set<string>();
  const recipients: LunchRecipient[] = [];
  for (const row of rows) {
    const phone = row.phone.trim();
    if (!phone) continue;
    const key = phoneKey(phone);
    if (seen.has(key)) continue;
    seen.add(key);
    recipients.push({
      phone,
      name: row.name.trim(),
      active: isIncluded(row.active),
    });
  }
  return recipients;
}

export function parseSettings(
  rows: SettingInput[],
): { ok: true; anchorDate: string; timezone: string; days: DayMode } | LunchFailure {
  const values = new Map<string, string>();
  for (const row of rows) {
    const key = row.key.trim().toLowerCase();
    if (!key) continue;
    values.set(key, row.value.trim());
  }

  const anchorDate = values.get("anchordate") ?? "";
  if (!anchorDate) {
    return {
      ok: false,
      error:
        "Add anchorDate to the Settings tab (YYYY-MM-DD). That date sends the first message.",
    };
  }
  if (!parseIsoDate(anchorDate)) {
    return {
      ok: false,
      error: "anchorDate must be a real date in YYYY-MM-DD form.",
    };
  }

  const timezone = values.get("timezone") || "America/Denver";
  if (!isValidTimeZone(timezone)) {
    return {
      ok: false,
      error: `timezone "${timezone}" is not a valid IANA time zone.`,
    };
  }

  const daysRaw = (values.get("days") || "all").toLowerCase();
  if (daysRaw !== "all" && daysRaw !== "weekdays") {
    return { ok: false, error: 'days must be "all" or "weekdays".' };
  }

  return { ok: true, anchorDate, timezone, days: daysRaw };
}

export function buildLunchPayload(input: {
  messages: MessageInput[];
  phones: PhoneInput[];
  settings: SettingInput[];
  today: string;
}): LunchPayload {
  const settings = parseSettings(input.settings);
  if (!settings.ok) return settings;
  if (!parseIsoDate(input.today)) {
    return { ok: false, error: "Could not read today's date." };
  }

  const messages = normalizeMessages(input.messages);
  const activeMessages = messages.filter((message) => message.active);
  if (activeMessages.length === 0) {
    return { ok: false, error: "Add at least one message on the Messages tab." };
  }

  const recipients = normalizeRecipients(input.phones);
  const phones = recipients.filter((recipient) => recipient.active).map((recipient) => recipient.phone);
  const { anchorDate, timezone, days } = settings;

  if (dayDiff(anchorDate, input.today) < 0) {
    return {
      ok: false,
      error: `Today (${input.today}) is before anchorDate (${anchorDate}). Nothing sends until then.`,
    };
  }

  const messageCount = activeMessages.length;

  if (days === "weekdays" && isWeekend(input.today)) {
    const nextDate = nextSendingDate(input.today, days);
    const nextOffset = sendingIndex(anchorDate, nextDate, days);
    if (nextOffset === null || nextOffset < 0) {
      return { ok: false, error: "Could not find the next weekday to send." };
    }
    const nextMessageIndex = nextOffset % messageCount;
    return {
      ok: true,
      skip: true,
      date: input.today,
      timezone,
      anchorDate,
      days,
      messageIndex: null,
      messageCount,
      message: "",
      nextDate,
      nextMessage: activeMessages[nextMessageIndex]?.text ?? "",
      nextMessageIndex,
      phones: [],
      recipients,
      messages,
      reason: `No text on ${formatCivilDate(input.today)}. The next text goes out ${formatCivilDate(nextDate)}.`,
    };
  }

  const offset = sendingIndex(anchorDate, input.today, days);
  if (offset === null || offset < 0) {
    return { ok: false, error: "Could not choose today's message." };
  }
  const messageIndex = offset % messageCount;
  const nextDate = nextSendingDate(input.today, days);
  const nextOffset = sendingIndex(anchorDate, nextDate, days);
  if (nextOffset === null || nextOffset < 0) {
    return { ok: false, error: "Could not choose the next message." };
  }
  const nextMessageIndex = nextOffset % messageCount;

  return {
    ok: true,
    skip: false,
    date: input.today,
    timezone,
    anchorDate,
    days,
    messageIndex,
    messageCount,
    message: activeMessages[messageIndex]?.text ?? "",
    nextDate,
    nextMessage: activeMessages[nextMessageIndex]?.text ?? "",
    nextMessageIndex,
    phones,
    recipients,
    messages,
    reason: "",
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readMessages(value: unknown): LunchMessage[] | null {
  if (!Array.isArray(value)) return null;
  const messages: LunchMessage[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.text !== "string" || typeof item.active !== "boolean") {
      return null;
    }
    if (item.rotationIndex !== null && typeof item.rotationIndex !== "number") return null;
    messages.push({
      text: item.text,
      active: item.active,
      rotationIndex: item.rotationIndex === null ? null : item.rotationIndex,
    });
  }
  return messages;
}

function readRecipients(value: unknown): LunchRecipient[] | null {
  if (!Array.isArray(value)) return null;
  const recipients: LunchRecipient[] = [];
  for (const item of value) {
    if (
      !isRecord(item) ||
      typeof item.phone !== "string" ||
      typeof item.name !== "string" ||
      typeof item.active !== "boolean"
    ) {
      return null;
    }
    recipients.push({ phone: item.phone, name: item.name, active: item.active });
  }
  return recipients;
}

export function parseRemotePayload(
  value: unknown,
): { ok: true; payload: LunchSuccess } | LunchFailure {
  if (!isRecord(value)) {
    return { ok: false, error: "The script did not return a JSON object." };
  }
  if (value.ok === false) {
    const error =
      typeof value.error === "string" && value.error.trim()
        ? value.error.trim()
        : "The sheet script returned an error.";
    return { ok: false, error };
  }
  if (value.ok !== true || typeof value.skip !== "boolean") {
    return { ok: false, error: "The script returned JSON the app did not understand." };
  }
  if (value.days !== "all" && value.days !== "weekdays") {
    return { ok: false, error: "The script returned JSON the app did not understand." };
  }
  if (
    typeof value.date !== "string" ||
    typeof value.timezone !== "string" ||
    typeof value.anchorDate !== "string" ||
    typeof value.message !== "string" ||
    typeof value.nextDate !== "string" ||
    typeof value.nextMessage !== "string" ||
    typeof value.messageCount !== "number" ||
    typeof value.reason !== "string"
  ) {
    return { ok: false, error: "The script returned JSON the app did not understand." };
  }
  if (value.messageIndex !== null && typeof value.messageIndex !== "number") {
    return { ok: false, error: "The script returned JSON the app did not understand." };
  }
  if (value.nextMessageIndex !== null && typeof value.nextMessageIndex !== "number") {
    return { ok: false, error: "The script returned JSON the app did not understand." };
  }
  if (!Array.isArray(value.phones) || value.phones.some((phone) => typeof phone !== "string")) {
    return { ok: false, error: "The script returned JSON the app did not understand." };
  }
  const messages = readMessages(value.messages);
  const recipients = readRecipients(value.recipients);
  if (!messages || !recipients) {
    return { ok: false, error: "The script returned JSON the app did not understand." };
  }

  return {
    ok: true,
    payload: {
      ok: true,
      skip: value.skip,
      date: value.date,
      timezone: value.timezone,
      anchorDate: value.anchorDate,
      days: value.days,
      messageIndex: value.messageIndex === null ? null : value.messageIndex,
      messageCount: value.messageCount,
      message: value.message,
      nextDate: value.nextDate,
      nextMessage: value.nextMessage,
      nextMessageIndex: value.nextMessageIndex === null ? null : value.nextMessageIndex,
      phones: value.phones,
      recipients,
      messages,
      reason: value.reason,
    },
  };
}
