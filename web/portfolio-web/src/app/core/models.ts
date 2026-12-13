export interface Profile { name: string; title: string; profession: string; availability: string; summary: string; email: string; phone: string; website: string; location: string; linkedIn: string; gitHub: string; photo?: string; allowCv: boolean; }
export interface Project { title: string; summary: string; category: string; stack: string[]; liveUrl?: string; repoUrl?: string; }
export interface SkillItem { name: string; level: string; }
export interface SkillGroup { category: string; skills: SkillItem[]; }
export interface Experience { role: string; company: string; employmentType: string; location: string; period: string; highlights: string[]; }
export interface Education { institution: string; qualification: string; period: string; details: string[]; }
export interface Portfolio { profile: Profile | null; projects: Project[]; skills: SkillGroup[]; experience: Experience[]; education: Education[]; }
export type OptionLists = Record<string, string[]>;
export interface OptionSuggestion { value: string; count: number; }
export type Row = { id: number; [k: string]: any };

export interface AuthUser { id: number; email: string; username: string; role: 'user' | 'superadmin'; }
export interface LoginResponse { token: string; expiresAt: string; user: AuthUser; }
export interface RegisterResult { requiresVerification: boolean; login: LoginResponse | null; }
export interface EmailSettings { fromEmail: string; fromName: string; siteUrl: string; hasApiKey: boolean; configured: boolean; }
export interface Account {
  id: number; email: string; username: string; role: string; isPublished: boolean; canEdit: boolean; canUploadPhoto: boolean;
  maxProjects: number; maxSkills: number; maxExperience: number; projects: number; skills: number; experience: number; messages: number;
}
export interface UserAdmin {
  id: number; email: string; username: string; role: 'user' | 'superadmin'; isActive: boolean; emailVerified: boolean; isPublished: boolean; canEdit: boolean; canUploadPhoto: boolean;
  maxProjects: number; maxSkills: number; maxExperience: number; adminNote: string; createdAt: string; lastLoginAt: string | null;
  projects: number; skills: number; experience: number; messages: number; updates: number;
}

export interface StorageSettings { provider: 'local' | 's3' | 'cloudinary'; endpoint: string; region: string; bucket: string; cloudName: string; accessKeyId: string; hasSecret: boolean; publicBaseUrl: string; forcePathStyle: boolean; maxPhotoKb: number; }
export interface StorageTestResult { ok: boolean; message: string; }
export interface Ticket { id: number; subject: string; message: string; status: 'open' | 'resolved'; adminReply: string; createdAt: string; repliedAt: string | null; }
export interface AdminTicket extends Ticket { userId: number; username: string; email: string; }

/** The machine-readable code the API attaches to some errors (e.g. 'email_not_verified'). */
export const errCode = (e: any): string | undefined => e?.error?.code;

/** Pulls a readable message out of an API error ({error}, ASP.NET validation errors, or network failure). */
export function errMsg(e: any, fallback: string): string {
  const b = e?.error;
  if (typeof b?.error === 'string') return b.error;
  if (b?.errors) { const first = Object.values(b.errors).flat()[0]; if (typeof first === 'string') return first; }
  if (e?.status === 0) return 'Cannot reach the server.';
  if (e?.status === 429) return 'Too many attempts. Please wait a minute and try again.';
  return fallback;
}
