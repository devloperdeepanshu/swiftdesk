import { useEffect } from 'react';

export const SITE_URL = (process.env.REACT_APP_SITE_URL || 'https://swiftdesk-oxa9.onrender.com').replace(/\/+$/, '');

// Per-route title, description and canonical link for a single-page app.
export function usePageMeta({ title, description, path, jsonLd }) {
  const data = jsonLd ? JSON.stringify(jsonLd) : '';
  useEffect(() => {
    const previousTitle = document.title;
    const meta = document.querySelector('meta[name="description"]');
    const previousDescription = meta?.getAttribute('content');
    document.title = title;
    if (description) meta?.setAttribute('content', description);

    const added = [];
    const add = (tag, attrs, text) => {
      const el = document.createElement(tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      if (text) el.textContent = text;
      document.head.appendChild(el);
      added.push(el);
    };
    if (path) add('link', { rel: 'canonical', href: `${SITE_URL}${path}` });
    if (data) add('script', { type: 'application/ld+json' }, data);

    return () => {
      document.title = previousTitle;
      if (previousDescription) meta.setAttribute('content', previousDescription);
      added.forEach((el) => el.remove());
    };
  }, [title, description, path, data]);
}
