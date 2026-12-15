"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";

const links = [
  { href: "/workspace", label: "Workspace" },
  { href: "/scope", label: "Scope" },
  { href: "/briefs", label: "My briefs" },
];

export function SiteHeader({ children }: { children?: ReactNode }) {
  const pathname = usePathname();

  return (
    <header className="print-hide sticky top-0 z-30 border-b border-ink/10 bg-mist/85 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 rounded-full border border-ink/10 bg-white/70 p-1 sm:flex" aria-label="Main">
          {links.map((link) => {
            const active = pathname === link.href || (link.href === "/briefs" && pathname.startsWith("/briefs"));
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  active ? "bg-ink text-white" : "text-ink/65 hover:bg-ink/5 hover:text-ink"
                }`}
                aria-current={active ? "page" : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">{children}</div>
      </div>
    </header>
  );
}
