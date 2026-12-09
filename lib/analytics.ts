const CONTACT_CONVERSION = 'AW-18581153893/ccd4CKjTuMgdEOXQl5xF';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

/** Fires the Google Ads "Contact" conversion. Safe if the tag is blocked/not loaded. */
export function trackContactConversion() {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  window.gtag('event', 'conversion', { send_to: CONTACT_CONVERSION });
}
