import { Portfolio } from '../../core/models';

export type CvTemplate = 'modern' | 'classic';
export interface CvOptions {
  template: CvTemplate;
  /** hex colour used by the modern template */
  accent: string;
  includePhoto: boolean;
  includePhone: boolean;
  includeSummary: boolean;
  includeExperience: boolean;
  includeEducation: boolean;
  includeSkills: boolean;
  includeProjects: boolean;
  /** tighter spacing and smaller type, to help a CV fit on fewer pages */
  compact: boolean;
}
export const CV_ACCENTS = [
  { name: 'Emerald', hex: '#0f9d77' }, { name: 'Indigo', hex: '#4f46e5' }, { name: 'Navy', hex: '#1e3a8a' },
  { name: 'Slate', hex: '#334155' }, { name: 'Crimson', hex: '#be123c' },
];
export const DEFAULT_CV_OPTIONS: CvOptions = {
  template: 'modern', accent: '#0f9d77',
  includePhoto: false, includePhone: true, includeSummary: true, includeExperience: true,
  includeEducation: true, includeSkills: true, includeProjects: true, compact: false,
};

const GREY = '#5b6470', INK = '#111827', RULE = '#d7dce2';
const PAGE_W = 595.28 - 80;              // A4 width minus the 40pt side margins
const MAX_PROJECTS = 5;                  // keeps a typical CV to two pages

const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const host = (u: string) => clean(u).replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
const has = (s: string | null | undefined) => clean(s).length > 0;

/** Pure function: turns portfolio data into a pdfmake document definition (easy to test, no browser needed). */
export function buildCvDefinition(d: Portfolio, o: CvOptions, photoDataUrl?: string | null): any {
  const p = d.profile;
  const name = clean(p?.name) || 'Your Name';
  const modern = o.template === 'modern';
  const accent = modern ? o.accent : INK;
  const headline = clean(p?.title) || clean(p?.profession);
  const k = o.compact ? 0.78 : 1;                    // spacing multiplier
  const base = o.compact ? 9 : 9.5;                  // body font size
  const showPhoto = !!photoDataUrl && o.includePhoto;

  // ---- contact lines ----
  const contacts: { text: string; link?: string }[] = [];
  if (has(p?.email)) contacts.push({ text: clean(p!.email), link: 'mailto:' + clean(p!.email) });
  if (o.includePhone && has(p?.phone)) contacts.push({ text: clean(p!.phone), link: 'tel:' + clean(p!.phone).replace(/[^\d+]/g, '') });
  if (has(p?.location)) contacts.push({ text: clean(p!.location) });
  if (has(p?.website)) contacts.push({ text: host(p!.website), link: clean(p!.website) });
  if (has(p?.linkedIn)) contacts.push({ text: host(p!.linkedIn), link: clean(p!.linkedIn) });
  if (has(p?.gitHub)) contacts.push({ text: host(p!.gitHub), link: clean(p!.gitHub) });
  const linkStyle = { color: modern ? accent : INK, decoration: 'underline' };
  const contactRun = (c: { text: string; link?: string }) => c.link ? { text: c.text, link: c.link, ...linkStyle } : { text: c.text };

  // ---- header ----
  const header: any[] = [];
  if (modern) {
    const nameBlock = { stack: [
      { text: name, fontSize: 26, bold: true, color: accent, lineHeight: 1.05 },
      ...(headline ? [{ text: headline, fontSize: 12, color: INK, margin: [0, 4, 0, 0] }] : []),
      ...(has(p?.availability) ? [{ text: clean(p!.availability), fontSize: 9, color: GREY, margin: [0, 3, 0, 0] }] : []),
    ] };
    const contactBlock = { stack: contacts.map(c => ({ ...contactRun(c), fontSize: 9, alignment: 'right', margin: [0, 0, 0, 2] })), width: 'auto' };
    const cols: any[] = [];
    if (showPhoto) cols.push({ image: photoDataUrl, width: 66, height: 66, margin: [0, 0, 14, 0] });
    cols.push({ ...nameBlock, width: '*' }, contactBlock);
    header.push({ columns: cols, columnGap: 10 }, { canvas: [{ type: 'rect', x: 0, y: 0, w: PAGE_W, h: 2.5, color: accent }], margin: [0, 12 * k, 0, 2] });
  } else {
    if (showPhoto) header.push({ image: photoDataUrl, width: 60, height: 60, alignment: 'center', margin: [0, 0, 0, 6] });
    header.push({ text: name.toUpperCase(), fontSize: 22, bold: true, alignment: 'center', characterSpacing: 1.5 });
    if (headline) header.push({ text: headline, fontSize: 11, alignment: 'center', color: GREY, margin: [0, 3, 0, 0] });
    if (contacts.length) {
      const parts: any[] = [];
      contacts.forEach((c, i) => { if (i) parts.push({ text: '   |   ', color: GREY }); parts.push(contactRun(c)); });
      header.push({ text: parts, fontSize: 9, alignment: 'center', margin: [0, 6, 0, 0] });
    }
    header.push({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: PAGE_W, y2: 0, lineWidth: 1, lineColor: INK }], margin: [0, 10 * k, 0, 0] });
  }

  // ---- building blocks ----
  const section = (title: string) => [
    { text: title.toUpperCase(), fontSize: 10, bold: true, color: accent, characterSpacing: 1.2, margin: [0, 14 * k, 0, 3], keepWithNext: true } as any,
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: PAGE_W, y2: 0, lineWidth: modern ? 0.7 : 0.9, lineColor: modern ? RULE : INK }], margin: [0, 0, 0, 7 * k], keepWithNext: true } as any,
  ];
  const bullets = (items: string[]) => {
    const list = (items ?? []).map(clean).filter(Boolean);
    return list.length ? { ul: list.map(t => ({ text: t, margin: [0, 0, 0, 1.5] })), margin: [8, 3, 0, 0], markerColor: accent } : null;
  };
  const entry = (left: string, right: string, sub: any[], items: string[]) => {
    const b = bullets(items);
    return {
      unbreakable: true, margin: [0, 0, 0, 9 * k],
      stack: [
        { columns: [{ text: left, bold: true, fontSize: base + 1, width: '*' }, { text: right, color: GREY, fontSize: 9, alignment: 'right', width: 'auto' }] },
        ...(sub.length ? [{ text: sub, fontSize: base, margin: [0, 1, 0, 0] }] : []),
        ...(b ? [b] : []),
      ],
    };
  };
  /** "Company  ·  Type  ·  Location" with the first part emphasised */
  const subline = (first: string, ...rest: string[]) => {
    const runs: any[] = [];
    if (first) runs.push({ text: first, color: INK, italics: true });
    rest.filter(Boolean).forEach(r => { if (runs.length) runs.push({ text: '  ·  ', color: GREY }); runs.push({ text: r, color: GREY }); });
    return runs;
  };

  const body: any[] = [];

  if (o.includeSummary && has(p?.summary)) body.push(...section('Profile'), { text: clean(p!.summary), alignment: 'left', margin: [0, 0, 0, 2] });

  if (o.includeExperience && d.experience.length) {
    body.push(...section('Experience'));
    for (const e of d.experience) body.push(entry(clean(e.role), clean(e.period), subline(clean(e.company), clean(e.employmentType), clean(e.location)), e.highlights));
  }

  if (o.includeEducation && d.education.length) {
    body.push(...section('Education'));
    for (const e of d.education) body.push(entry(clean(e.qualification), clean(e.period), subline(clean(e.institution)), e.details));
  }

  const groups = d.skills.filter(g => g.skills.length);
  if (o.includeSkills && groups.length) {
    body.push(...section('Skills'));
    for (const g of groups) {
      body.push({ margin: [0, 0, 0, 3 * k], text: [
        { text: clean(g.category) + ':  ', bold: true },
        { text: g.skills.map(s => clean(s.name)).filter(Boolean).join('  ·  ') },
      ] });
    }
  }

  if (o.includeProjects && d.projects.length) {
    body.push(...section('Selected projects'));
    for (const pr of d.projects.slice(0, MAX_PROJECTS)) {
      const links: any[] = [];
      if (has(pr.liveUrl)) links.push({ text: host(pr.liveUrl!), link: clean(pr.liveUrl), ...linkStyle });
      if (has(pr.repoUrl)) { if (links.length) links.push({ text: '   ' }); links.push({ text: host(pr.repoUrl!), link: clean(pr.repoUrl), ...linkStyle }); }
      const sub = [clean(pr.category), pr.stack.map(clean).filter(Boolean).join(', ')].filter(Boolean).join('  ·  ');
      body.push({
        unbreakable: true, margin: [0, 0, 0, 9 * k],
        stack: [
          { text: clean(pr.title), bold: true, fontSize: base + 1 },
          ...(sub ? [{ text: sub, color: GREY, fontSize: 9, margin: [0, 1, 0, 0] }] : []),
          ...(has(pr.summary) ? [{ text: clean(pr.summary), margin: [0, 2, 0, 0] }] : []),
          ...(links.length ? [{ text: links, fontSize: 9, margin: [0, 2, 0, 0] }] : []),
        ],
      });
    }
  }

  return {
    pageSize: 'A4', pageMargins: [40, 42, 40, 46],
    info: { title: `${name} - CV`, author: name, subject: 'Curriculum Vitae' },
    defaultStyle: { font: 'Roboto', fontSize: base, lineHeight: 1.28, color: INK },
    content: [...header, ...body],
    footer: (page: number, pages: number) => pages > 1 ? { text: `${name}  ·  ${page} / ${pages}`, alignment: 'center', fontSize: 8, color: GREY, margin: [0, 18, 0, 0] } : null,
  };
}

/** Downloads a photo and converts it to a data URL so it can be embedded. Returns null if it can't be read (e.g. the storage blocks cross-site reads). */
export async function loadPhotoDataUrl(url: string | undefined | null): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:')) return url;
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!/^image\/(jpeg|png)$/.test(blob.type)) return await rasterise(blob);   // webp etc. -> JPEG
    return await new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => bad(r.error); r.readAsDataURL(blob); });
  } catch { return null; }
}
async function rasterise(blob: Blob): Promise<string | null> {
  try {
    const bmp = await createImageBitmap(blob);
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const ctx = c.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0); bmp.close();
    return c.toDataURL('image/jpeg', 0.9);
  } catch { return null; }
}

// pdfmake (about 1.5 MB with fonts) is loaded only when someone actually asks for a CV, so it never slows the normal pages.
async function pdfMake(): Promise<any> {
  const [lib, fonts] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
  const pdf: any = (lib as any).default ?? lib;
  pdf.vfs = (fonts as any).default ?? fonts;
  return pdf;
}

export function cvFileName(d: Portfolio): string {
  const base = clean(d.profile?.name).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'CV';
  return `${base}-CV.pdf`;
}

/** Builds the CV and saves it. Resolves to true when the photo was requested but could not be included. */
export async function downloadCv(d: Portfolio, o: CvOptions): Promise<{ photoMissing: boolean }> {
  const photo = o.includePhoto ? await loadPhotoDataUrl(d.profile?.photo) : null;
  const pdf = await pdfMake();
  pdf.createPdf(buildCvDefinition(d, o, photo)).download(cvFileName(d));
  return { photoMissing: o.includePhoto && !!d.profile?.photo && !photo };
}

export async function cvBlob(d: Portfolio, o: CvOptions): Promise<{ blob: Blob; photoMissing: boolean }> {
  const photo = o.includePhoto ? await loadPhotoDataUrl(d.profile?.photo) : null;
  const pdf = await pdfMake();
  const blob: Blob = await new Promise(res => pdf.createPdf(buildCvDefinition(d, o, photo)).getBlob((b: Blob) => res(b)));
  return { blob, photoMissing: o.includePhoto && !!d.profile?.photo && !photo };
}