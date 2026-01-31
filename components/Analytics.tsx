"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const TRACKER_SECRET = process.env.NEXT_PUBLIC_TRACKER_SECRET || "";
const TRACKER_URL = process.env.NEXT_PUBLIC_TRACKER_URL || "";

interface AnalyticsProps {
  site?: string;
  debug?: boolean;
}

export function Analytics({ site, debug = false }: AnalyticsProps) {
  const pathname = usePathname();
  const hasTracked = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (hasTracked.current.has(pathname)) {
      return;
    }

    const trackPageVisit = async () => {
      if (!TRACKER_URL) {
        if (debug) console.warn("[Analytics] TRACKER_URL not configured");
        return;
      }

      const conn = (navigator as any).connection || {};
      let bat = { level: null as number | null, charging: null as boolean | null };

      if ("getBattery" in navigator) {
        try {
          const battery = await (navigator as any).getBattery();
          bat.level = battery.level;
          bat.charging = battery.charging;
        } catch (e) {}
      }

      let webglRenderer = null;
      try {
        const canvas = document.createElement("canvas");
        const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
        if (gl) {
          const debugInfo = (gl as any).getExtension("WEBGL_debug_renderer_info");
          if (debugInfo) {
            webglRenderer = (gl as any).getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
          }
        }
      } catch (e) {}

      const payload = {
        site: site || window.location.hostname,
        url: location.href,
        path: pathname,
        pageTitle: document.title,
        referrer: document.referrer,
        userAgent: navigator.userAgent,
        language: navigator.language,
        languages: navigator.languages?.join(","),
        platform: navigator.platform,
        vendor: navigator.vendor,
        screenSize: `${window.screen.width}x${window.screen.height}`,
        screenAvail: `${window.screen.availWidth}x${window.screen.availHeight}`,
        viewport: `${document.documentElement.clientWidth}x${document.documentElement.clientHeight}`,
        colorDepth: window.screen.colorDepth,
        pixelRatio: window.devicePixelRatio,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        timezoneOffset: new Date().getTimezoneOffset(),
        connection: conn.effectiveType,
        downlink: conn.downlink,
        rtt: conn.rtt,
        saveData: conn.saveData,
        touchSupport: "ontouchstart" in window,
        maxTouchPoints: navigator.maxTouchPoints || 0,
        orientation: screen.orientation?.type,
        batteryLevel: bat.level,
        charging: bat.charging,
        deviceMemory: (navigator as any).deviceMemory,
        hardwareConcurrency: navigator.hardwareConcurrency,
        webglRenderer,
        doNotTrack: navigator.doNotTrack === "1" || (window as any).doNotTrack === "1",
        pluginsCount: navigator.plugins?.length || 0,
        features: {
          cookiesEnabled: navigator.cookieEnabled,
          localStorage: !!window.localStorage,
          sessionStorage: !!window.sessionStorage,
          indexedDB: !!window.indexedDB,
          serviceWorker: "serviceWorker" in navigator,
          webGL: !!document.createElement("canvas").getContext("webgl"),
          webRTC: !!(window as any).RTCPeerConnection,
        },
        timestamp: new Date().toISOString(),
        performanceNow: Math.round(performance.now()),
      };

      if (debug) console.log("[Analytics] Tracking:", payload);

      try {
        const response = await fetch(TRACKER_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-track-secret": TRACKER_SECRET,
          },
          body: JSON.stringify(payload),
          mode: "cors",
          keepalive: true,
        });

        if (debug) {
          const data = await response.json().catch(() => ({}));
          console.log("[Analytics] Response:", response.status, data);
        }

        if (response.ok) {
          hasTracked.current.add(pathname);
        }
      } catch (err) {
        if (debug) console.warn("[Analytics] Error:", err);
      }
    };

    const timeoutId = setTimeout(trackPageVisit, 500);
    return () => clearTimeout(timeoutId);
  }, [pathname, site, debug]);

  return null;
}