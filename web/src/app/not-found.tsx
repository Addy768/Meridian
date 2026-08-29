import Link from "next/link";
import { Mark } from "@/components/Mark";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_50%,#0c1640_0%,#050507_60%)] px-5 text-center">
      <Mark size={40} />
      <p className="hud mt-8">Error 404 · Coordinates unknown</p>
      <h1 className="glow-text mt-4 text-5xl font-medium tracking-tight sm:text-7xl">Beyond the map</h1>
      <Link href="/" className="hud mt-10 !text-glow hover:!text-ice">
        ← Return to the meridian
      </Link>
    </main>
  );
}
