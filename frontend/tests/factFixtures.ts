import { buildProjectFromAnalysis } from "@/lib/scope/build";
import type { AnalysisResponse, ScopeFact } from "@/lib/types";

export const at = "2026-12-16T09:00:00.000Z";
export const request =
  "We need a homepage, gallery and contact page. Add a contact form. Payment is taken at the counter. We already have a domain and will use Vercel for hosting.";

export function fact(
  key: string,
  decisionKey: string,
  title: string,
  value: string,
  status: ScopeFact["status"],
  quote: string,
): ScopeFact {
  const start = Math.max(0, request.indexOf(quote));
  return {
    id: `fact-${key}`,
    key,
    decisionKey,
    title,
    value,
    status,
    quote,
    start,
    end: start + quote.length,
    reason: "Test fact.",
    source: "request",
  };
}

export function factAnalysis(facts: ScopeFact[]): AnalysisResponse {
  return {
    engine: "rules",
    provider: "rules",
    attempts: 0,
    saved: false,
    sample: false,
    requirements: [],
    facts,
    vagueTerms: [],
    forks: [],
    notice: "",
    analysedAt: at,
  };
}

export function factProject() {
  const facts = [
    fact("pages", "pages", "Pages", "Three pages: Home, Gallery, Contact", "Confirmed", "We need a homepage, gallery and contact page."),
    fact("contact", "contact", "Contact route", "A contact form and email address", "Confirmed", "Add a contact form."),
    fact("paymentMethod", "payment", "Payment method", "Payment taken offline", "Confirmed", "Payment is taken at the counter."),
    fact("onlinePayment", "payment", "Online payment", "No online payment", "Excluded", "Payment is taken at the counter."),
    fact("hosting", "hosting", "Hosting", "Hosting handled", "Confirmed", "will use Vercel for hosting."),
    fact("domain", "hosting", "Domain", "Client owns the domain", "Confirmed", "We already have a domain"),
  ];
  return buildProjectFromAnalysis(request, factAnalysis(facts), "Asha", at);
}
