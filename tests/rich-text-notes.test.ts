import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  formatActivityLogNote,
  isRichTextEmpty,
  isRichTextHtml,
  normalizeLinkUrl,
  normalizeNoteContentForSave,
  plainTextToHtml,
  richTextToEditableHtml,
  richTextToPlainText,
  richTextToRenderableHtml,
  sanitizeRichTextHtml,
} from "../lib/notes/rich-text.ts";
import { getActivityMessages } from "../lib/audit-logs/activity-messages.ts";

describe("Rich text notes utilities", () => {
  test("detects HTML vs plain text accurately including angle-bracket comparisons", () => {
    assert.equal(isRichTextHtml("<p>Hello</p>"), true);
    assert.equal(isRichTextHtml("<strong>Bold</strong>"), true);
    assert.equal(isRichTextHtml("<script>alert(1)</script>"), true);
    assert.equal(isRichTextHtml("<img src=x onerror=alert(1)>"), true);
    assert.equal(isRichTextHtml("Plain follow-up note"), false);
    assert.equal(isRichTextHtml("Budget < 50k and > 20k"), false);
    assert.equal(isRichTextHtml(""), false);
    assert.equal(isRichTextHtml(null), false);
  });

  test("preserves existing plain-text notes with paragraphs and line breaks", () => {
    const legacy = "Spoke with Rahul.\nWill share quote.\n\nNext call on Friday.";
    assert.equal(
      plainTextToHtml(legacy),
      "<p>Spoke with Rahul.<br />Will share quote.</p><p>Next call on Friday.</p>",
    );
    assert.equal(
      richTextToRenderableHtml(legacy),
      "<p>Spoke with Rahul.<br />Will share quote.</p><p>Next call on Friday.</p>",
    );
    assert.equal(
      richTextToEditableHtml("Budget < 50k & > 20k"),
      "<p>Budget &lt; 50k &amp; &gt; 20k</p>",
    );
    assert.equal(richTextToPlainText("Budget < 50k & > 20k"), "Budget < 50k & > 20k");
  });

  test("preserves supported Tiptap formatting through sanitization", () => {
    const html = [
      '<h2 style="text-align:center">Meeting Recap</h2>',
      '<p style="text-align:right"><strong>Bold</strong>, <em>italic</em>, and <u>underlined</u> text.</p>',
      "<ul><li><p>Point one</p></li><li><p>Point two</p></li></ul>",
      "<ol><li><p>Step 1</p></li><li><p>Step 2</p></li></ol>",
      '<p><a href="https://example.com/proposal">View proposal</a></p>',
    ].join("");

    const sanitized = sanitizeRichTextHtml(html);
    assert.ok(sanitized.includes('<h2 style="text-align:center">Meeting Recap</h2>'));
    assert.ok(sanitized.includes('<p style="text-align:right">'));
    assert.ok(sanitized.includes("<strong>Bold</strong>"));
    assert.ok(sanitized.includes("<em>italic</em>"));
    assert.ok(sanitized.includes("<u>underlined</u>"));
    assert.ok(sanitized.includes("<ul>"));
    assert.ok(sanitized.includes("<ol>"));
    assert.ok(
      sanitized.includes(
        '<a href="https://example.com/proposal" target="_blank" rel="noopener noreferrer nofollow">View proposal</a>',
      ),
    );

    // Reloading through edit/render pipeline keeps formatting intact.
    assert.equal(richTextToEditableHtml(sanitized), sanitized);
    assert.equal(richTextToRenderableHtml(sanitized), sanitized);
  });

  test("strips dangerous HTML, scripts, event handlers, unsafe links, and arbitrary styles", () => {
    const malicious =
      '<script>alert("xss")</script>' +
      '<img src="x" onerror="alert(1)">' +
      '<iframe src="https://evil.example"></iframe>' +
      '<p style="color:red; position:fixed; text-align:center" onclick="evil()">Hello</p>' +
      '<a href="javascript:alert(1)">Bad JS</a> ' +
      '<a href="data:text/html,<script>alert(1)</script>">Bad Data</a> ' +
      '<a href="//evil.example/phish">Bad ProtoRel</a> ' +
      '<a href="mailto:sales@example.com">Email</a> ' +
      '<a href="tel:+919876543210">Phone</a>';

    const sanitized = sanitizeRichTextHtml(malicious);
    assert.equal(sanitized.includes("<script"), false);
    assert.equal(sanitized.includes("alert("), false);
    assert.equal(sanitized.includes("<img"), false);
    assert.equal(sanitized.includes("<iframe"), false);
    assert.equal(sanitized.includes("onclick"), false);
    assert.equal(sanitized.includes("onerror"), false);
    assert.equal(sanitized.includes("javascript:"), false);
    assert.equal(sanitized.includes("data:text/html"), false);
    assert.equal(sanitized.includes("//evil.example"), false);
    assert.equal(sanitized.includes("position:fixed"), false);
    assert.equal(sanitized.includes("color:red"), false);
    assert.ok(sanitized.includes('style="text-align:center"'));
    assert.ok(sanitized.includes('<a href="mailto:sales@example.com" rel="noopener noreferrer">Email</a>'));
    assert.ok(sanitized.includes('<a href="tel:+919876543210" rel="noopener noreferrer">Phone</a>'));
  });

  test("keeps user-escaped literal HTML safe without executing or stripping text", () => {
    const escaped = "<p>&lt;script&gt;not a script&lt;/script&gt;</p>";
    assert.equal(richTextToRenderableHtml(escaped), escaped);
    assert.equal(richTextToPlainText(escaped), "<script>not a script</script>");
  });

  test("extracts readable plain text and detects empty HTML states", () => {
    assert.equal(isRichTextEmpty(""), true);
    assert.equal(isRichTextEmpty("   "), true);
    assert.equal(isRichTextEmpty("<p></p>"), true);
    assert.equal(isRichTextEmpty("<p>   <br /></p>"), true);
    assert.equal(isRichTextEmpty("<p>&nbsp;</p>"), true);
    assert.equal(isRichTextEmpty("<ul><li><p></p></li></ul>"), true);
    assert.equal(isRichTextEmpty("<p>Follow up</p>"), false);

    assert.equal(normalizeNoteContentForSave("<p><br></p>"), "");
    assert.equal(
      normalizeNoteContentForSave("<p><strong>Saved</strong></p>"),
      "<p><strong>Saved</strong></p>",
    );
    assert.equal(
      normalizeNoteContentForSave("Plain legacy text"),
      "<p>Plain legacy text</p>",
    );
    assert.equal(
      richTextToPlainText("<h2>Summary</h2><p>Spoke with <strong>owner</strong>.</p><ul><li>Demo</li><li>Quote</li></ul>"),
      "Summary Spoke with owner. Demo Quote",
    );
  });

  test("validates and normalizes URLs safely", () => {
    assert.equal(normalizeLinkUrl("https://hasvik.com/crm"), "https://hasvik.com/crm");
    assert.equal(normalizeLinkUrl("http://example.com"), "http://example.com/");
    assert.equal(normalizeLinkUrl("example.com"), "https://example.com/");
    assert.equal(normalizeLinkUrl("mailto:hi@example.com"), "mailto:hi@example.com");
    assert.equal(normalizeLinkUrl("tel:+919876543210"), "tel:+919876543210");
    assert.equal(normalizeLinkUrl("javascript:alert(1)"), null);
    assert.equal(normalizeLinkUrl("vbscript:msgbox(1)"), null);
    assert.equal(normalizeLinkUrl("data:text/html,hi"), null);
    assert.equal(normalizeLinkUrl("//evil.com"), null);
    assert.equal(normalizeLinkUrl("not a url"), null);
    assert.equal(normalizeLinkUrl(""), null);
  });

  test("formats activity log notes preserving plain text when unformatted and sanitizing HTML when formatted", () => {
    const plain = formatActivityLogNote({
      title: "Call Follow up",
      outcome: "Connected",
      intent: "Demo Request",
      notesHtml: "<p>Customer asked for demo tomorrow.</p>",
    });
    assert.equal(
      plain,
      "[Call Follow up] Outcome: Connected\nCustomer Intent: Demo Request\nNotes: Customer asked for demo tomorrow.",
    );

    const formatted = formatActivityLogNote({
      title: "Call Follow up",
      outcome: "Connected",
      intent: "Demo Request",
      notesHtml: "<p><strong>Important:</strong> send deck</p><script>alert(1)</script>",
    });
    assert.ok(formatted.includes("<strong>[Call Follow up] Outcome:</strong> Connected"));
    assert.ok(formatted.includes("<strong>Important:</strong> send deck"));
    assert.equal(formatted.includes("<script"), false);
  });

  test("hides raw HTML from audit activity messages for note updates", () => {
    assert.deepEqual(
      getActivityMessages("UPDATE", [
        { field: "content", label: "Note", value: "<p><strong>Updated</strong></p>" },
        { field: "notes", label: "Notes", value: "<ul><li>Item</li></ul>" },
      ]),
      ["Note updated", "Notes updated"],
    );
    assert.deepEqual(
      getActivityMessages("UPDATE", [
        { field: "notes", label: "Notes", value: "Called customer" },
      ]),
      ["Notes changed to Called customer"],
    );
  });
});
