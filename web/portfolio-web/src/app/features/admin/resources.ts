import { Field } from '../../shared/field.component';
export type { Field };
export interface Resource { path: string; title: string; icon?: string; subtitle?: string; columns: string[]; fields: Field[]; readOnly?: boolean; single?: boolean; }
const t = (key: string, label: string, extra: Partial<Field> = {}): Field => ({ key, label, ...extra });
const order: Field = { key: 'sortOrder', label: 'Order', type: 'number', hint: 'smaller shows first' };

// Field groups are shared with the setup wizard so both places stay in sync.
export const PROFILE_BASICS: Field[] = [
  t('name', 'Full name', { required: true }),
  t('title', 'Headline', { hint: 'e.g. Full Stack Developer (.NET, Angular)', placeholder: 'What you do, in one line' }),
  t('profession', 'Field of work', { type: 'select', options: 'professions', other: true }),
  t('availability', 'Open to', { type: 'select', options: 'availability', other: true }),
  t('location', 'Location', { placeholder: 'City, Country' }),
];
export const PROFILE_ABOUT: Field[] = [
  { key: 'summary', label: 'Professional summary', type: 'textarea', rows: 7, hint: '3-5 sentences: who you are, what you do best, what you want next' },
];
export const PROFILE_CONTACT: Field[] = [
  t('email', 'Public email'),
  t('phone', 'Phone', { placeholder: '+254 …' }),
  { key: 'showPhone', label: 'Show my phone number on my public page', type: 'checkbox', hint: 'Off keeps it private. It can still appear on a CV you download yourself.' },
  t('website', 'Website', { placeholder: 'https://…' }),
  t('linkedIn', 'LinkedIn URL', { placeholder: 'https://linkedin.com/in/…' }),
  t('gitHub', 'GitHub URL', { placeholder: 'https://github.com/…' }),
  { key: 'allowCv', label: 'Let visitors download my CV', type: 'checkbox', hint: 'Adds a "Download CV" button to your page.' },
];
export const EXPERIENCE_FIELDS: Field[] = [
  t('role', 'Role', { required: true }), t('company', 'Company', { required: true }),
  t('employmentType', 'Type', { type: 'select', options: 'employmentTypes', other: true }),
  t('location', 'Location'), t('period', 'Period', { placeholder: 'Jan 2024 – Present' }),
  { key: 'highlights', label: 'Highlights', type: 'textarea', hint: 'Separate bullets with |', placeholder: 'Built X that did Y | Led Z' }, order,
];
export const EDUCATION_FIELDS: Field[] = [
  t('qualification', 'Qualification', { required: true, placeholder: 'BSc Computer Science' }), t('institution', 'Institution', { required: true }),
  t('period', 'Period', { placeholder: '2021 – 2025' }),
  { key: 'details', label: 'Details', type: 'textarea', rows: 3, hint: 'Separate bullets with |', placeholder: 'Second Class Honours | Final-year project …' }, order,
];
export const PROJECT_FIELDS: Field[] = [
  t('title', 'Title', { required: true }), t('category', 'Type', { type: 'select', options: 'projectCategories', other: true }),
  { key: 'summary', label: 'Summary', type: 'textarea', rows: 4 }, t('stack', 'Tech stack', { hint: 'Comma separated' }),
  t('liveUrl', 'Live URL', { placeholder: 'https://…' }), t('repoUrl', 'Repo URL', { placeholder: 'https://…' }), order,
];
export const SKILL_FIELDS: Field[] = [
  t('category', 'Category', { required: true, type: 'select', options: 'skillCategories', other: true }), t('name', 'Skill', { required: true }),
  t('level', 'Level', { type: 'select', options: 'skillLevels' }),
];

export const RESOURCES: Resource[] = [
  { path: 'projects', icon: 'folder', subtitle: 'Showcase the work you are proudest of', title: 'Projects', columns: ['title', 'category', 'stack', 'sortOrder'], fields: PROJECT_FIELDS },
  { path: 'experience', icon: 'briefcase', subtitle: 'Your career history and highlights', title: 'Experience', columns: ['role', 'company', 'period'], fields: EXPERIENCE_FIELDS },
  { path: 'education', icon: 'award', subtitle: 'Degrees, diplomas and certificates', title: 'Education', columns: ['qualification', 'institution', 'period'], fields: EDUCATION_FIELDS },
  { path: 'skills', icon: 'bolt', subtitle: 'Technologies and tools you work with', title: 'Skills', columns: ['category', 'name', 'level'], fields: SKILL_FIELDS },
  { path: 'profile', icon: 'user', subtitle: 'Your public identity and contact details', title: 'Profile', single: true, columns: ['photo', 'name', 'title', 'profession'],
    fields: [{ key: 'photo', label: 'Profile photo', type: 'image' }, ...PROFILE_BASICS, ...PROFILE_ABOUT, ...PROFILE_CONTACT] },
  { path: 'messages', icon: 'mail', subtitle: 'Messages sent from your contact form', title: 'Messages', readOnly: true, columns: ['name', 'email', 'message', 'createdAt'], fields: [] },
];
