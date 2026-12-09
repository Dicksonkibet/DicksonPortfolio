export interface Field { key: string; label: string; type?: 'text' | 'textarea' | 'number'; hint?: string; }
export interface Resource { path: string; title: string; columns: string[]; fields: Field[]; readOnly?: boolean; }
const t = (key: string, label: string, hint?: string): Field => ({ key, label, hint });
export const RESOURCES: Resource[] = [
  { path: 'projects', title: 'Projects', columns: ['title', 'stack', 'sortOrder'], fields: [t('title', 'Title'), { key: 'summary', label: 'Summary', type: 'textarea' }, t('stack', 'Stack', 'Comma separated'), t('liveUrl', 'Live URL'), t('repoUrl', 'Repo URL'), { key: 'sortOrder', label: 'Order', type: 'number' }] },
  { path: 'experience', title: 'Experience', columns: ['role', 'company', 'period'], fields: [t('role', 'Role'), t('company', 'Company'), t('period', 'Period'), { key: 'highlights', label: 'Highlights', type: 'textarea', hint: 'Separate bullets with |' }, { key: 'sortOrder', label: 'Order', type: 'number' }] },
  { path: 'skills', title: 'Skills', columns: ['category', 'name'], fields: [t('category', 'Category'), t('name', 'Skill')] },
  { path: 'profile', title: 'Profile', columns: ['name', 'title', 'email'], fields: [t('name', 'Name'), t('title', 'Title'), { key: 'summary', label: 'Summary', type: 'textarea' }, t('email', 'Email'), t('location', 'Location'), t('linkedIn', 'LinkedIn URL'), t('gitHub', 'GitHub URL')] },
  { path: 'messages', title: 'Messages', readOnly: true, columns: ['name', 'email', 'message', 'createdAt'], fields: [] },
];
