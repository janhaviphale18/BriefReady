import { describe, expect, it } from "vitest";
import { buildForks, rankOpenDecisions, topQuestions } from "@/lib/ranking";
import { forkTemplates, templateFork } from "@/lib/decisions";
import { requirement } from "./fixtures";
import type { ForkCard } from "@/lib/types";

describe("rankOpenDecisions", () => {
  it("keeps only open decisions and sorts by priority", () => {
    const requirements = [
      requirement("pages", "Confirmed", "Five pages"),
      requirement("payment", "Missing", "Not decided"),
      requirement("ordering", "Missing", "Not decided"),
      requirement("booking", "Unclear", "Enquiry or live slots"),
    ];

    const questions = rankOpenDecisions(requirements);

    expect(questions.map((question) => question.decisionKey)).toEqual(["booking", "ordering", "payment"]);
    expect(questions.map((question) => question.rank)).toEqual([1, 2, 3]);
    expect(questions[0]?.reason).toBe("The words allow more than one outcome.");
    expect(questions[1]?.reason).toBe("Nobody has decided this. Silence becomes assumed work.");
  });

  it("puts Unclear before Missing when priority matches", () => {
    const questions = rankOpenDecisions([
      requirement("ordering", "Missing", "Not decided"),
      requirement("booking", "Unclear", "Enquiry or live slots"),
    ]);

    expect(questions[0]?.decisionKey).toBe("booking");
  });

  it("limits the question list", () => {
    const questions = topQuestions(
      [
        requirement("booking", "Unclear", "Enquiry or live slots"),
        requirement("payment", "Missing", "Not decided"),
        requirement("pages", "Missing", "Not decided"),
        requirement("launch", "Missing", "Not decided"),
      ],
      2,
    );

    expect(questions).toHaveLength(2);
    expect(questions[1]?.decisionKey).toBe("payment");
  });
});

describe("buildForks", () => {
  it("uses available AI forks and fills gaps with templates", () => {
    const available: ForkCard = {
      decisionKey: "booking",
      question: "Enquiry or live slots?",
      options: forkTemplates.booking,
      source: "gemini",
    };
    const forks = buildForks(
      [
        requirement("booking", "Unclear", "Enquiry or live slots"),
        requirement("payment", "Missing", "Not decided"),
        requirement("pages", "Missing", "Not decided"),
        requirement("launch", "Missing", "Not decided"),
      ],
      [available],
    );

    expect(forks).toHaveLength(3);
    expect(forks[0]?.source).toBe("gemini");
    expect(forks[1]?.source).toBe("template");
    expect(forks[1]?.decisionKey).toBe("payment");
    expect(forks[1]?.options).toEqual(forkTemplates.payment);
    expect(templateFork("launch").source).toBe("template");
  });

  it("returns no forks when every decision is settled", () => {
    expect(buildForks([requirement("pages", "Confirmed", "Five pages")], [])).toEqual([]);
  });
});
