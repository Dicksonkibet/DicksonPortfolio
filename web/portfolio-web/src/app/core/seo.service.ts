import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

const SITE = 'https://portfolio.devken.co.ke';
const DEFAULT_TITLE = 'Free Portfolio Website Builder | DevKen Portfolio';
const DEFAULT_DESC = "Create a professional portfolio for free. Showcase your projects, skills and experience, and share one link with employers and clients. Free while we're growing.";

/** Keeps the title, description, canonical link and robots tag correct for the page being shown (index.html holds the defaults). */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private title = inject(Title); private meta = inject(Meta); private doc = inject(DOCUMENT);

  /** path like '/u/jane'. Pass index=false for pages that should stay out of search results. */
  set(o: { title: string; description: string; path: string; index?: boolean }) {
    this.title.setTitle(o.title);
    this.meta.updateTag({ name: 'description', content: o.description });
    this.meta.updateTag({ name: 'robots', content: o.index === false ? 'noindex, nofollow' : 'index, follow' });
    this.meta.updateTag({ property: 'og:title', content: o.title });
    this.meta.updateTag({ property: 'og:description', content: o.description });
    this.meta.updateTag({ property: 'og:url', content: SITE + o.path });
    let link = this.doc.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) { link = this.doc.createElement('link'); link.rel = 'canonical'; this.doc.head.appendChild(link); }
    link.href = SITE + o.path;
  }

  /** Adds (or replaces) a JSON-LD block that helps search engines understand the page. */
  jsonLd(id: string, data: object) {
    let el = this.doc.getElementById(id) as HTMLScriptElement | null;
    if (!el) { el = this.doc.createElement('script'); el.id = id; el.type = 'application/ld+json'; this.doc.head.appendChild(el); }
    el.textContent = JSON.stringify(data);
  }
  removeJsonLd(id: string) { this.doc.getElementById(id)?.remove(); }

  /** The platform's own landing page. */
  home() { this.set({ title: DEFAULT_TITLE, description: DEFAULT_DESC, path: '/' }); }
  /** Sign-in/dashboard pages: useful to people, useless in search. */
  private() { this.set({ title: 'DevKen Portfolio', description: DEFAULT_DESC, path: '/', index: false }); }
}
