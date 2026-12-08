import { test } from "node:test";
import assert from "node:assert/strict";
import { countLeadKpis } from "../lib/business/list-kpis.ts";
import { DEFAULT_BUSINESS_QUERY, filtersToSearchParams, searchParamsToFilters } from "../lib/business/query-builder.ts";

test("the leads list starts on latest first with no assignee chosen", () => {
  assert.equal(DEFAULT_BUSINESS_QUERY.sortBy, "-createdAt");
  assert.equal(DEFAULT_BUSINESS_QUERY.assigneeId, "");
  assert.equal(filtersToSearchParams(DEFAULT_BUSINESS_QUERY).toString(), "");
});

test("sort order and the responsible person survive a round trip through the URL", () => {
  const url = filtersToSearchParams({ ...DEFAULT_BUSINESS_QUERY, sortBy: "+createdAt", assigneeId: "u1", assigneeName: "Neha Kapoor" });
  assert.equal(url.get("owner"), "u1");
  const read = searchParamsToFilters(new URLSearchParams(url.toString()));
  assert.equal(read.sortBy, "+createdAt");
  assert.equal(read.assigneeId, "u1");
  assert.equal(read.assigneeName, "Neha Kapoor");
});

test("a dashboard link's owner fills the Assigned to filter", () => {
  assert.equal(searchParamsToFilters(new URLSearchParams("owner=none")).assigneeId, "none");
});

test("totals are counted from the rows shown", () => {
  assert.deepEqual(
    countLeadKpis([
      { isActive: true, leadStatus: "INTERESTED" },
      { isActive: false, leadStatus: "WON" },
      { isActive: true, leadStatus: "NEW" },
    ]),
    { total: 3, active: 2, new: 1, interested: 1, won: 1 },
  );
  assert.equal(countLeadKpis([]).total, 0);
});
