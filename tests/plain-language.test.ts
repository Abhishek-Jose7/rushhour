import { describe, expect, it } from "vitest";
import { implementedFamilies } from "../src/rules/registry.js";
import { PLAIN_LANGUAGE_RULES, placeNameFromRoute } from "../src/report/plain-language.js";

const banned = /\b(?:N\+1|await|ORM|query|payload|hydration|client component|RPS|p95|baseline|stale|static analysis|severity|confidence|rule ids?|file paths?|route paths?)\b/i;

describe("plain language for every implemented rule", () => {
  it("has short, jargon-free copy for every implemented rule", () => {
    const rules = [...new Set(implementedFamilies())];
    for (const id of rules) {
      const copy = PLAIN_LANGUAGE_RULES[id];
      expect(copy, id + " needs plain-language copy").toBeDefined();
      expect(copy.title.trim().split(/\s+/).length, id + " title must be at most 10 words").toBeLessThanOrEqual(10);
      for (const sentence of [copy.title, copy.whatUsersFeel, copy.howToFix]) {
        expect(sentence, id + " contains jargon: " + sentence).not.toMatch(banned);
      }
      expect(copy.whatUsersFeel.trim()).toMatch(/[.!?]$/);
      expect(copy.howToFix.trim()).toMatch(/[.!?]$/);
      expect(copy.whatUsersFeel.split(/[.!?]+/).filter(Boolean)).toHaveLength(1);
      expect(copy.howToFix.split(/[.!?]+/).filter(Boolean)).toHaveLength(1);
      expect(["Slow pages", "Heavy database use", "Could break under load", "AI features"]).toContain(copy.group);
    }
  });

  it("lets app owners replace technical places with names they recognize", () => {
    expect(placeNameFromRoute("/api/v1/export/account.json")).toBe("Account export");
    expect(placeNameFromRoute("/api/v1/export/account.json", { "/api/v1/export/account.json": "Download my data" })).toBe("Download my data");
  });
});
