import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Atlas",
  description: "Every city by monthly cost and how far local pay stretches.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
