// Small helpers shared by the public blog pages and the admin blog editor.
import { useEffect } from 'react';

export const SITE_URL = 'https://www.shutterandstripessafaris.com';

// Keep in step with CATEGORIES on the server (src/controllers/journalController.js).
export const BLOG_CATEGORIES = ['Wildlife', 'Photography', 'Safari Guide', 'Destinations', 'Responsible Tourism'] as const;

export const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const escapeHtml = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// New posts are saved as HTML. The first posts were plain text with "### Heading" lines,
// **bold**, *italic* and numbered lines; this turns those into HTML so they display and edit the same way.
export const toHtml = (content: string) =>
  content.trim().startsWith('<')
    ? content
    : content
        .replace(/\r\n/g, '\n')
        .replace(/^(#{2,4} .*)$/gm, '\n$1\n') // a heading is always its own block
        .split(/\n\s*\n/)
        .map(block => block.trim())
        .filter(Boolean)
        .map(block => {
          const heading = /^(#{2,4})\s+(.*)$/.exec(block);
          if (heading) return `<h${heading[1].length}>${escapeHtml(heading[2])}</h${heading[1].length}>`;
          const text = escapeHtml(block).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\n]+)\*/g, '<em>$1</em>').replace(/\n/g, '<br />');
          return `<p>${text}</p>`;
        })
        .join('');

interface Seo {
  title: string;
  description: string;
  path: string;
  image?: string;
  keywords?: string[];
  type?: 'website' | 'article';
  jsonLd?: object;
}

// Sets the page's title, meta tags and canonical link, and puts the old ones back on leaving.
// Pass null while the data is still loading.
export const useSeo = (seo: Seo | null) => {
  const key = JSON.stringify(seo);
  useEffect(() => {
    if (!seo) return;
    const undo: (() => void)[] = [];
    const set = (selector: string, create: () => Element, attr: string, value: string) => {
      let el = document.head.querySelector(selector);
      if (el) {
        const node = el;
        const old = node.getAttribute(attr) ?? '';
        undo.push(() => node.setAttribute(attr, old));
      } else {
        const node = (el = document.head.appendChild(create()));
        undo.push(() => node.remove());
      }
      el.setAttribute(attr, value);
    };
    const meta = (attr: 'name' | 'property', name: string, value: string) =>
      set(`meta[${attr}="${name}"]`, () => {
        const el = document.createElement('meta');
        el.setAttribute(attr, name);
        return el;
      }, 'content', value);

    const url = SITE_URL + seo.path;
    const oldTitle = document.title;
    document.title = seo.title;
    undo.push(() => { document.title = oldTitle; });

    set('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }), 'href', url);
    meta('name', 'description', seo.description);
    if (seo.keywords?.length) meta('name', 'keywords', seo.keywords.join(', '));
    meta('property', 'og:title', seo.title);
    meta('property', 'og:description', seo.description);
    meta('property', 'og:type', seo.type ?? 'website');
    meta('property', 'og:url', url);
    meta('name', 'twitter:title', seo.title);
    meta('name', 'twitter:description', seo.description);
    if (seo.image) {
      const image = new URL(seo.image, SITE_URL).href;
      meta('property', 'og:image', image);
      meta('name', 'twitter:image', image);
    }
    if (seo.jsonLd) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(seo.jsonLd);
      document.head.appendChild(script);
      undo.push(() => script.remove());
    }
    return () => undo.reverse().forEach(fn => fn());
  }, [key]);
};
