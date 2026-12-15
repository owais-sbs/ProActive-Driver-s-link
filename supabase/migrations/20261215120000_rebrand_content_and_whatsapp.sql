/*
  Finish the Turbo Teach -> ProActive Driver's Link Canada rebrand in stored content,
  and replace the placeholder WhatsApp number (14165550199) with the real one.

  Safe to run more than once: every statement only touches rows that still contain
  the old values, and nothing is deleted.
*/

-- "Why choose us" section: title accent + subtitle
UPDATE public.site_content
SET
  data = replace(replace(data::text,
           'Turbo Teach?', 'ProActive Driver''s Link?'),
           'Turbo Teach', 'ProActive Driver''s Link Canada')::jsonb,
  updated_at = now()
WHERE data::text ILIKE '%turbo teach%';

-- Placeholder WhatsApp number inside any stored content (e.g. final CTA button)
UPDATE public.site_content
SET
  data = replace(data::text, 'wa.me/14165550199', 'wa.me/14168814079')::jsonb,
  updated_at = now()
WHERE data::text LIKE '%wa.me/14165550199%';

-- Site settings WhatsApp link
UPDATE public.site_settings
SET
  whatsapp = 'https://wa.me/14168814079',
  updated_at = now()
WHERE whatsapp LIKE '%14165550199%';
