import { test } from "node:test";
import assert from "node:assert/strict";
import { roleLabel } from "../lib/auth/role-label.ts";

test("roles read naturally", () => {
  assert.equal(roleLabel("SUPERADMIN"), "Super Admin");
  assert.equal(roleLabel("superadmin"), "Super Admin");
  assert.equal(roleLabel("SUPER_ADMIN"), "Super Admin");
  assert.equal(roleLabel("ADMIN"), "Admin");
  assert.equal(roleLabel("MANAGER"), "Manager");
  assert.equal(roleLabel("SALES"), "Sales");
  assert.equal(roleLabel("USER"), "User");
});

test("an unknown or missing role never shows as blank", () => {
  assert.equal(roleLabel("TEAM_LEAD"), "Team Lead");
  assert.equal(roleLabel(""), "User");
  assert.equal(roleLabel(undefined), "User");
  assert.equal(roleLabel(null), "User");
});
