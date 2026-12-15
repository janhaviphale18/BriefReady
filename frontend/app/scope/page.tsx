import type { Metadata } from "next";
import { ScopeShell } from "@/components/scope/ScopeShell";

export const metadata: Metadata = {
  title: "Scope",
  description:
    "Turn a client request into an evidence-backed Scope DNA, compare two parallel builds, freeze a baseline and watch for drift.",
};

export default function ScopePage() {
  return <ScopeShell />;
}
