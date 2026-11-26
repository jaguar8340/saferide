import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { API } from "@/lib/api";

// Captured at first script load – before client-side redirects (e.g. /preise → /#pricing) drop the query.
const LANDING_SEARCH = typeof window !== "undefined" ? window.location.search : "";
const LANDING_REF = typeof document !== "undefined" ? document.referrer : "";
const SKIP_PATH = /^\/(admin|portal|agb|preview|formular)(\/|$)/;
const SECTIONS = new Set(["#about", "#pricing", "#services", "#contact"]);

function optedOut() {
  try {
    const q = new URLSearchParams(LANDING_SEARCH).get("notrack") ?? new URLSearchParams(window.location.search).get("notrack");
    if (q === "1") localStorage.setItem("sr_no_track", "1");
    if (q === "0") localStorage.removeItem("sr_no_track");
    return localStorage.getItem("sr_no_track") === "1" || !!localStorage.getItem("saferide_admin_token");
  } catch {
    return false;
  }
}

function send(endpoint, body) {
  try {
    fetch(`${API}/track/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* statistics must never break the site */
  }
}

function landingInfo() {
  const p = new URLSearchParams(LANDING_SEARCH);
  let ref = LANDING_REF;
  try {
    if (ref && new URL(ref).host === window.location.host) ref = "";
  } catch {
    ref = "";
  }
  return {
    ref,
    utm_source: p.get("utm_source") || "",
    utm_medium: p.get("utm_medium") || "",
    utm_campaign: p.get("utm_campaign") || "",
    utm_term: p.get("utm_term") || "",
    gclid: p.has("gclid") || p.has("gbraid") || p.has("wbraid"),
    fbclid: p.has("fbclid"),
    landing: true,
  };
}

const trackPath = (loc) => loc.pathname + (loc.pathname === "/" && SECTIONS.has(loc.hash) ? loc.hash : "");

/** Cookie-free page-view counter for the public website (admin/portal pages and admins are skipped). */
export default function VisitTracker() {
  const location = useLocation();
  const landingSent = useRef(false);
  const current = useRef("");

  useEffect(() => {
    const t = setTimeout(() => {
      if (SKIP_PATH.test(location.pathname) || optedOut()) return;
      const path = trackPath(location);
      if (path === current.current) return;
      current.current = path;
      const body = {
        path,
        title: (document.title || "").slice(0, 190),
        w: window.screen?.width || 0,
        tp: navigator.maxTouchPoints || 0,
      };
      if (!landingSent.current) {
        Object.assign(body, landingInfo());
        landingSent.current = true;
      }
      send("hit", body);
    }, 500);
    return () => clearTimeout(t);
  }, [location]);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState !== "visible" || !current.current) return;
      if (SKIP_PATH.test(window.location.pathname) || optedOut()) return;
      send("ping", { path: current.current });
    }, 45000);
    return () => clearInterval(id);
  }, []);

  return null;
}
