import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keine automatisch erzeugte AGENTS.md: Die Arbeitsregeln stehen in CLAUDE.md.
  agentRules: false,
};

export default nextConfig;
