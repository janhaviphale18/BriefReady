import type { Metadata } from "next";
import { ScopeShell } from "@/components/scope/ScopeShell";

export const metadata: Metadata = {
  title: "Workspace",
  description:
    "Paste a client request, label the decisions with evidence, explore the graph, simulate parallel builds, read replies, freeze baselines and track drift.",
};

export default async function WorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ sample?: string }>;
}) {
  const params = await searchParams;
  return <ScopeShell initialSample={params.sample} />;
}
