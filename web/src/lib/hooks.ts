"use client";

import { useEffect, useState } from "react";

/** True after the first client render; gates motion to avoid hydration drift. */
export function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setM(true), 0);
    return () => clearTimeout(id);
  }, []);
  return m;
}

export function useMdUp() {
  const [md, setMd] = useState(true);
  useEffect(() => {
    const q = window.matchMedia("(min-width: 768px)");
    const on = () => setMd(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return md;
}
