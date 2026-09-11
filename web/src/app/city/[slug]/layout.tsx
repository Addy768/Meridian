import type { Metadata } from "next";

const titleCase = (slug: string) =>
  decodeURIComponent(slug)
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const name = titleCase(slug);
  return {
    title: name,
    description: `What it really costs to live in ${name}: monthly budget, Meridian Index, live weather and local news.`,
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
