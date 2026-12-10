import type { Metadata } from "next";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";

export const metadata: Metadata = {
  title: "Workspace",
  description: "Paste a client request, label the decisions, see the forks, read the reply and take a scope receipt.",
};

export default async function WorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ sample?: string }>;
}) {
  const params = await searchParams;
  return <WorkspaceShell initialSample={params.sample} />;
}
