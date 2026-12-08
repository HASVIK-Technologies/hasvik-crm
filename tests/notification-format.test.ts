import { test } from "node:test";
import assert from "node:assert/strict";
import { groupByDay, leadWording, notificationKind, notificationTarget, relativeTime } from "../lib/notifications/format.ts";

const now = new Date(2026, 11, 8, 15, 0);
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString();
const id = "0123456789abcdef01234567";

test("only in-app record pages can be opened", () => {
  assert.equal(notificationTarget(`/follow-ups/${id}`), `/follow-ups/${id}`);
  assert.equal(notificationTarget(`/businesses/${id}`), `/businesses/${id}`);
  assert.equal(notificationTarget("https://example.com"), undefined);
  assert.equal(notificationTarget("//example.com"), undefined);
});

test("the icon follows what the notification is about", () => {
  assert.equal(notificationKind({ actionUrl: `/follow-ups/${id}` }), "follow-up");
  assert.equal(notificationKind({ actionUrl: `/businesses/${id}` }), "lead");
  assert.equal(notificationKind({ title: "Meeting reminder" }), "follow-up");
  assert.equal(notificationKind({ title: "Welcome" }), "general");
});

test("server wording is shown as leads", () => {
  assert.equal(leadWording("Business assigned: a business for you"), "Lead assigned: a lead for you");
});

test("times read naturally", () => {
  assert.equal(relativeTime(at(8, 14, 59), new Date(2026, 11, 8, 14, 59, 30)), "Just now");
  assert.equal(relativeTime(at(8, 14, 45), now), "15 min ago");
  assert.equal(relativeTime(at(8, 11), now), "4 hr ago");
  assert.equal(relativeTime(at(7, 23), now), "Yesterday");
  assert.match(relativeTime(at(1, 9), now), /1 Dec/);
  assert.equal(relativeTime("nonsense", now), "");
});

test("notifications are grouped into today and earlier", () => {
  const groups = groupByDay([{ createdAt: at(8, 10) }, { createdAt: at(6, 10) }], now);
  assert.deepEqual(groups.map((g) => [g.label, g.items.length]), [["Today", 1], ["Earlier", 1]]);
  assert.deepEqual(groupByDay([], now), []);
});
