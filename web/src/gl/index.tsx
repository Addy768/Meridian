"use client";

import dynamic from "next/dynamic";

/**
 * three.js is ~600 KB; load the scene after the page renders so text and data
 * appear first. The placeholder matches the scene's void colour to avoid a flash.
 */
export const Tunnel = dynamic(() => import("./Tunnel").then((m) => m.Tunnel), {
  ssr: false,
  loading: () => <div aria-hidden className="fixed inset-0 -z-10 bg-void" />,
});
