"use client";

import { useEffect } from "react";
import { useAppConfig } from "@/app/providers";

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel"] as const;

/** Tells the server the user is active so the idle timeout only fires when they are not. */
export function SessionActivity() {
  const { sessionTouchIntervalMs } = useAppConfig();
  useEffect(() => {
    if (!sessionTouchIntervalMs) return;
    let last = Date.now();
    const onActivity = () => {
      const now = Date.now();
      if (now - last < sessionTouchIntervalMs) return;
      last = now;
      void fetch("/api/session/touch", { method: "POST", cache: "no-store" })
        .then((response) => { if (response.status === 401) window.location.replace("/login"); })
        .catch(() => undefined);
    };
    for (const name of ACTIVITY_EVENTS) window.addEventListener(name, onActivity, { passive: true });
    return () => { for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, onActivity); };
  }, [sessionTouchIntervalMs]);
  return null;
}
