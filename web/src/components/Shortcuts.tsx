"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const SEARCH = 'input[aria-label="Search cities"], input[aria-label="Filter cities"]';

const typing = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

/**
 * Keyboard shortcuts:
 *   /   focus the city search on this page
 *   g a / g d / g c   go to Atlas, Discover, Compare
 * (Ctrl/Cmd+K for the guide lives in the command bar.)
 */
export function Shortcuts() {
  const router = useRouter();

  useEffect(() => {
    let pendingG = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (e.key === "/") {
        const input = document.querySelector<HTMLInputElement>(SEARCH);
        if (input) {
          e.preventDefault();
          input.focus();
          input.scrollIntoView({ block: "center", behavior: "smooth" });
        }
        return;
      }
      if (e.key === "g") {
        pendingG = Date.now();
        return;
      }
      if (Date.now() - pendingG < 800) {
        const to = { a: "/atlas", d: "/discover", c: "/compare", m: "/method" }[e.key];
        if (to) router.push(to);
        pendingG = 0;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return null;
}
