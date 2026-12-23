import { describe, expect, it } from "vitest";
import { email, required } from "@/app/(site)/_components/useDemoForm";
import * as legal from "@/content/site/legal";
import { faqs, helpPage, searchHelp } from "@/content/site/support";

describe("Help Center search", () => {
  it("shows every topic and no questions before a search", () => {
    for (const q of ["", "   "]) {
      expect(searchHelp(q).topics).toHaveLength(helpPage.topics.length);
      expect(searchHelp(q).questions).toEqual([]);
    }
  });

  it("matches every word, in any order and case, in topics and questions", () => {
    expect(searchHelp("desk SCANNER").topics.map((t) => t.title)).toEqual(["Front desk & scanner"]);
    expect(searchHelp("password forgot").questions.map((f) => f.id)).toEqual(["forgot-password"]);
  });

  it("finds words in answers but not in their link addresses", () => {
    expect(searchHelp("biometrics").questions.map((f) => f.id)).toEqual(["facial-recognition"]);
    expect(searchHelp("/refund-policy").questions).toEqual([]);
  });

  it("returns nothing for a word nobody wrote", () => {
    expect(searchHelp("zzz")).toEqual({ topics: [], questions: [] });
  });

  it("links topics only to questions that exist", () => {
    const ids = new Set(faqs.map((f) => `/faqs#${f.id}`));
    for (const t of helpPage.topics) if (t.href?.startsWith("/faqs#")) expect(ids.has(t.href), t.href).toBe(true);
  });
});

describe("demo form checks", () => {
  it("requires text, not spaces", () => {
    expect(required("Say it.")("  ")).toBe("Say it.");
    expect(required("Say it.")("x")).toBeUndefined();
  });

  it.each(["", "sara", "sara@", "sara@example", "a b@example.com", "@example.com"])("refuses %j as an email", (v) => {
    expect(email()(v)).toBeTruthy();
  });

  it("accepts an email, with stray spaces, and a blank one only when optional", () => {
    expect(email()(" sara@example.com ")).toBeUndefined();
    expect(email({ optional: true })("")).toBeUndefined();
    expect(email({ optional: true })("sara")).toBeTruthy();
  });
});

describe("legal pages stay drafts", () => {
  const docs = [legal.privacy, legal.terms, legal.cookies, legal.membershipPolicy, legal.refundPolicy, legal.acceptableUse];

  it("say they need legal review and keep their dates as placeholders", () => {
    expect(legal.legalDraftNote).toMatch(/^Draft for legal review\./);
    expect(legal.legalDates.join()).toBe("Effective date: [Effective Date],Last updated: [Last Updated Date]");
  });

  it.each(docs.map((d) => [d.title, d] as const))("%s keeps its [placeholders] and numbers its sections in order", (_, doc) => {
    expect(JSON.stringify(doc)).toMatch(/\[[A-Z][^\]]+\]/);
    expect(doc.sections.map((s) => Number(s.title.split(".")[0]))).toEqual(doc.sections.map((_s, i) => i + 1));
  });
});
