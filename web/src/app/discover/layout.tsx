import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Where can we afford?",
  description: "Price your household in 160 cities and see where it fits.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
