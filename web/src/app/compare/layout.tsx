import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Compare cities",
  description: "Two cities side by side: spend by category, household budgets, pay and conditions.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
