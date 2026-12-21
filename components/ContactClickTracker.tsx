'use client';

import { useEffect } from 'react';
import { trackContactConversion } from '@/lib/analytics';

const DEDUPE_MS = 3000;

/**
 * Counts taps on phone (tel:) and WhatsApp (wa.me / api.whatsapp.com) links as a
 * Google Ads "Contact" conversion. One delegated listener covers every such link
 * on the site (header, hero, footer, drawer, sticky button, ...), including any
 * added later. Admin pages are ignored.
 */
export function ContactClickTracker() {
  useEffect(() => {
    const lastFired: Record<string, number> = {};

    const onClick = (event: MouseEvent) => {
      if (window.location.pathname.startsWith('/admin')) return;

      const target = event.target as Element | null;
      const link = target?.closest?.('a[href]');
      if (!link) return;

      const href = (link.getAttribute('href') ?? '').trim().toLowerCase();
      const kind = href.startsWith('tel:')
        ? 'call'
        : /^https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\b/.test(href)
          ? 'whatsapp'
          : null;
      if (!kind) return;

      // Ignore accidental double-taps so one intent is one conversion.
      const now = Date.now();
      if (now - (lastFired[kind] ?? 0) < DEDUPE_MS) return;
      lastFired[kind] = now;

      trackContactConversion();
    };

    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  return null;
}
