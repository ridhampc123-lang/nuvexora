"use client";

import React, { useEffect, useState } from "react";
import Script from "next/script";

const STORAGE_KEY = "Softverra:cookie-consent";

function hasAnalyticsConsent(): boolean {
  if (typeof window === "undefined") return false;
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (!stored) return false;
  if (stored === "accepted") return true;
  if (stored === "rejected") return false;
  try {
    const parsed = JSON.parse(stored) as { analytics?: boolean };
    return Boolean(parsed.analytics);
  } catch {
    return false;
  }
}

export function GoogleAnalytics() {
  const gaId = process.env.NEXT_PUBLIC_GA_ID;
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (!gaId) return;
    const syncConsent = () => setEnabled(hasAnalyticsConsent());
    syncConsent();
    window.addEventListener("softverra:cookie-consent-updated", syncConsent);
    return () => {
      window.removeEventListener("softverra:cookie-consent-updated", syncConsent);
    };
  }, [gaId]);

  if (!gaId || !enabled) {
    return null;
  }

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
        strategy="afterInteractive"
      />
      <Script id="softverra-ga4" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          gtag('config', '${gaId}', { anonymize_ip: true });
        `}
      </Script>
    </>
  );
}
