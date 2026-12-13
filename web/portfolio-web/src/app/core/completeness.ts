import { Portfolio } from './models';

export type SetupStep = 'basics' | 'about' | 'experience' | 'education' | 'skills' | 'projects' | 'contact';
export interface Check { key: string; label: string; weight: number; done: boolean; step: SetupStep; }

/** Scores how complete a portfolio is (0-100) and lists what is still missing, each tied to the setup-wizard step that fixes it. */
export function completeness(d: Portfolio | null): { percent: number; checks: Check[] } {
  const p = d?.profile;
  const filled = (s?: string | null) => !!s && s.trim().length > 0;
  const skills = (d?.skills ?? []).reduce((n, g) => n + g.skills.length, 0);
  const checks: Check[] = [
    { key: 'name', label: 'Your name', weight: 5, done: filled(p?.name), step: 'basics' },
    { key: 'photo', label: 'A profile photo', weight: 10, done: filled(p?.photo), step: 'basics' },
    { key: 'title', label: 'A one-line headline', weight: 10, done: filled(p?.title), step: 'basics' },
    { key: 'profession', label: 'Your field of work', weight: 5, done: filled(p?.profession), step: 'basics' },
    { key: 'location', label: 'Your location', weight: 5, done: filled(p?.location), step: 'basics' },
    { key: 'summary', label: 'A professional summary', weight: 15, done: (p?.summary ?? '').trim().length >= 80, step: 'about' },
    { key: 'experience', label: 'At least one work experience', weight: 15, done: (d?.experience.length ?? 0) > 0, step: 'experience' },
    { key: 'education', label: 'Your education', weight: 5, done: (d?.education.length ?? 0) > 0, step: 'education' },
    { key: 'skills', label: 'Three or more skills', weight: 10, done: skills >= 3, step: 'skills' },
    { key: 'projects', label: 'At least one project', weight: 10, done: (d?.projects.length ?? 0) > 0, step: 'projects' },
    { key: 'email', label: 'A contact email', weight: 5, done: filled(p?.email), step: 'contact' },
    { key: 'links', label: 'A LinkedIn, GitHub or website link', weight: 5, done: filled(p?.linkedIn) || filled(p?.gitHub) || filled(p?.website), step: 'contact' },
  ];
  return { percent: checks.filter(c => c.done).reduce((n, c) => n + c.weight, 0), checks };
}
