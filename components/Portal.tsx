"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

// Renders children into <body>, outside the page transition wrapper (a CSS
// filter on an ancestor would otherwise re-anchor position:fixed elements).
export function Portal({ children }: { children: React.ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => setEl(document.body), []);
  return el ? createPortal(children, el) : null;
}
