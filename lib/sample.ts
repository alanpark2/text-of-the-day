import {
  buildLunchPayload,
  civilDateInTimeZone,
  type LunchPayload,
  type MessageInput,
  type PhoneInput,
  type SettingInput,
} from "./rotation";

export const SAMPLE_MESSAGES: MessageInput[] = [
  {
    message:
      "Library lunch is at noon in the meeting room. Bring a book you are willing to lend.",
    active: "",
  },
  {
    message: "The return cart is full, and the new picture books are on the front table.",
    active: "",
  },
  {
    message: "If you are coming to library lunch, the side door is open from 11:30.",
    active: "",
  },
  {
    message: "This note is turned off. It stays on the list and is never texted.",
    active: "no",
  },
  {
    message: "Library lunch is quiet hours after we eat. Phones go on the shelf by the door.",
    active: "",
  },
  {
    message: "The lunch cart has extra napkins. The holds shelf was updated this morning.",
    active: "",
  },
];

export const SAMPLE_PHONES: PhoneInput[] = [
  { phone: "555-0100", name: "Ada", active: "" },
  { phone: "555-0101", name: "Sam", active: "" },
  { phone: "555-0100", name: "Ada duplicate", active: "" },
  { phone: "555-0148", name: "Jordan", active: "no" },
];

export const SAMPLE_SETTINGS: SettingInput[] = [
  { key: "anchorDate", value: "2026-12-16" },
  { key: "timezone", value: "America/Denver" },
  { key: "days", value: "all" },
];

export function buildSamplePayload(now = new Date()): LunchPayload {
  return buildLunchPayload({
    messages: SAMPLE_MESSAGES,
    phones: SAMPLE_PHONES,
    settings: SAMPLE_SETTINGS,
    today: civilDateInTimeZone(now, "America/Denver"),
  });
}
