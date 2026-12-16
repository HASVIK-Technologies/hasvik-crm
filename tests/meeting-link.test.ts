import { test } from "node:test";
import assert from "node:assert/strict";
import { isUnsupportedMeetingLinkError, meetingLinkChange, toMeetingLink, usesMeetingLink, validateMeetingLink } from "../lib/follow-ups/meeting-link.ts";

test("only meetings use a link", () => {
  assert.equal(usesMeetingLink("MEETING"), true);
  assert.equal(usesMeetingLink("meeting"), true);
  assert.equal(usesMeetingLink("CALL"), false);
  assert.equal(usesMeetingLink(""), false);
});

test("the link is optional, and https is added when missing", () => {
  assert.equal(toMeetingLink("  "), "");
  assert.equal(toMeetingLink(" meet.google.com/abc "), "https://meet.google.com/abc");
  assert.equal(validateMeetingLink(""), true);
  assert.equal(validateMeetingLink("https://zoom.us/j/123"), true);
  assert.notEqual(validateMeetingLink("hello"), true);
  assert.notEqual(validateMeetingLink("call me at five"), true);
});

test("an edit sends the link only when it changed", () => {
  assert.equal(meetingLinkChange("MEETING", "https://zoom.us/j/1", "https://zoom.us/j/1"), undefined);
  assert.equal(meetingLinkChange("MEETING", "zoom.us/j/2", "https://zoom.us/j/1"), "https://zoom.us/j/2");
  assert.equal(meetingLinkChange("MEETING", "", "https://zoom.us/j/1"), "");
  assert.equal(meetingLinkChange("CALL", "", "https://zoom.us/j/1"), undefined);
});

test("a server that rejects the field is recognised", () => {
  assert.equal(isUnsupportedMeetingLinkError("property meetingLink should not exist"), true);
  assert.equal(isUnsupportedMeetingLinkError("scheduledAt must be a valid date"), false);
});
