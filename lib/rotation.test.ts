import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildLunchPayload,
  isIncluded,
  normalizeRecipients,
  parseRemotePayload,
  type MessageInput,
  type PhoneInput,
  type SettingInput,
} from "./rotation.ts";

const three: MessageInput[] = [
  { message: "one", active: "" },
  { message: "two", active: "" },
  { message: "three", active: "" },
];

const phones: PhoneInput[] = [{ phone: "555-0100", name: "Ada", active: "" }];

function settings(days: string): SettingInput[] {
  return [
    { key: "anchorDate", value: "2026-12-16" },
    { key: "timezone", value: "America/Denver" },
    { key: "days", value: days },
  ];
}

function payload(today: string, days = "all", messages: MessageInput[] = three) {
  return buildLunchPayload({
    messages,
    phones,
    settings: settings(days),
    today,
  });
}

describe("calendar rotation", () => {
  it("sends the first message on the anchor date", () => {
    const result = payload("2026-12-16");
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.skip, false);
    assert.equal(result.messageIndex, 0);
    assert.equal(result.message, "one");
  });

  it("selects the third message on 2026-12-18", () => {
    const result = payload("2026-12-18");
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.messageIndex, 2);
    assert.equal(result.message, "three");
    assert.equal(result.messageCount, 3);
  });

  it("wraps to the first message after the last row", () => {
    const result = payload("2026-12-19");
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.skip, false);
    assert.equal(result.messageIndex, 0);
    assert.equal(result.message, "one");
  });
});

describe("weekdays", () => {
  it("uses the same index on a Friday before any weekend", () => {
    const result = payload("2026-12-18", "weekdays");
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.skip, false);
    assert.equal(result.messageIndex, 2);
    assert.equal(result.message, "three");
  });

  it("skips Saturday and points Monday at the next message", () => {
    const result = payload("2026-12-19", "weekdays");
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.skip, true);
    assert.deepEqual(result.phones, []);
    assert.equal(result.message, "");
    assert.equal(result.nextDate, "2026-12-21");
    assert.equal(result.nextMessageIndex, 0);
    assert.equal(result.nextMessage, "one");
  });

  it("continues on Monday without counting the weekend", () => {
    const result = payload("2026-12-21", "weekdays");
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.skip, false);
    assert.equal(result.messageIndex, 0);
    assert.equal(result.message, "one");
  });
});

describe("sheet rows", () => {
  it("skips blank and inactive messages", () => {
    const result = payload("2026-12-16", "all", [
      { message: "  one  ", active: "" },
      { message: "   ", active: "" },
      { message: "hidden", active: "no" },
      { message: "two", active: "false" },
      { message: "three", active: "0" },
      { message: "four", active: "n" },
      { message: "five", active: "yes" },
    ]);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.messageCount, 2);
    assert.equal(result.message, "one");
    assert.equal(result.messages.filter((message) => message.active).length, 2);
    assert.equal(result.messages.find((message) => message.text === "hidden")?.rotationIndex, null);
  });

  it("texts each number once and keeps the first cell text", () => {
    const recipients = normalizeRecipients([
      { phone: "555-0100", name: "Ada", active: "" },
      { phone: "5550100", name: "Ada again", active: "" },
      { phone: "(555) 0100", name: "Ada third", active: "" },
      { phone: "555-0148", name: "Jordan", active: "no" },
      { phone: "   ", name: "Nobody", active: "" },
    ]);
    assert.deepEqual(
      recipients.map((recipient) => recipient.phone),
      ["555-0100", "555-0148"],
    );
    assert.equal(recipients[0]?.active, true);
    assert.equal(recipients[1]?.active, false);
  });

  it("treats a blank active cell as included", () => {
    assert.equal(isIncluded(""), true);
    assert.equal(isIncluded(" YES "), true);
    assert.equal(isIncluded("No"), false);
  });

  it("refuses a missing anchor date", () => {
    const result = buildLunchPayload({
      messages: three,
      phones,
      settings: [{ key: "timezone", value: "America/Denver" }],
      today: "2026-12-16",
    });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.match(result.error, /anchorDate/);
  });

  it("refuses a day before the anchor date", () => {
    const result = payload("2026-12-15");
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.match(result.error, /before anchorDate/);
  });

  it("refuses an unknown days value", () => {
    const result = payload("2026-12-16", "weekends");
    assert.equal(result.ok, false);
  });

  it("refuses a sheet with no active messages", () => {
    const result = payload("2026-12-16", "all", [{ message: "later", active: "no" }]);
    assert.equal(result.ok, false);
  });
});

describe("remote payload", () => {
  it("keeps a successful payload and drops an error", () => {
    const built = payload("2026-12-18");
    const parsed = parseRemotePayload(built);
    assert.equal(parsed.ok, true);
    if (!parsed.ok || !built.ok) return;
    assert.equal(parsed.payload.message, "three");

    const failed = parseRemotePayload({ ok: false, error: "Add anchorDate to the Settings tab." });
    assert.equal(failed.ok, false);
    if (failed.ok) return;
    assert.match(failed.error, /anchorDate/);
  });

  it("rejects a payload that is not the expected shape", () => {
    const parsed = parseRemotePayload({ ok: true, skip: false });
    assert.equal(parsed.ok, false);
  });
});
