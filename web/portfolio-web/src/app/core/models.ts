export interface Profile { name: string; title: string; summary: string; email: string; location: string; linkedIn: string; gitHub: string; photo?: string; }
export interface Project { title: string; summary: string; stack: string[]; liveUrl?: string; repoUrl?: string; }
export interface SkillGroup { category: string; skills: string[]; }
export interface Experience { role: string; company: string; period: string; highlights: string[]; }
export interface Portfolio { profile: Profile | null; projects: Project[]; skills: SkillGroup[]; experience: Experience[]; }
export type Row = { id: number; [k: string]: any };

export interface AuthUser { id: number; email: string; username: string; role: 'user' | 'superadmin'; }
export interface LoginResponse { token: string; expiresAt: string; user: AuthUser; }
export interface Account {
  id: number; email: string; username: string; role: string; isPublished: boolean; canEdit: boolean; canUploadPhoto: boolean;
  maxProjects: number; maxSkills: number; maxExperience: number; projects: number; skills: number; experience: number; messages: number;
}
export interface UserAdmin {
  id: number; email: string; username: string; role: 'user' | 'superadmin'; isActive: boolean; isPublished: boolean; canEdit: boolean; canUploadPhoto: boolean;
  maxProjects: number; maxSkills: number; maxExperience: number; adminNote: string; createdAt: string; lastLoginAt: string | null;
  projects: number; skills: number; experience: number; messages: number; updates: number;
}

export interface StorageSettings { provider: 'local' | 's3'; endpoint: string; region: string; bucket: string; accessKeyId: string; hasSecret: boolean; publicBaseUrl: string; forcePathStyle: boolean; maxPhotoKb: number; }
export interface StorageTestResult { ok: boolean; message: string; }
export interface Ticket { id: number; subject: string; message: string; status: 'open' | 'resolved'; adminReply: string; createdAt: string; repliedAt: string | null; }
export interface AdminTicket extends Ticket { userId: number; username: string; email: string; }

/** Pulls a readable message out of an API error ({error}, ASP.NET validation errors, or network failure). */
export function errMsg(e: any, fallback: string): string {
  const b = e?.error;
  if (typeof b?.error === 'string') return b.error;
  if (b?.errors) { const first = Object.values(b.errors).flat()[0]; if (typeof first === 'string') return first; }
  if (e?.status === 0) return 'Cannot reach the server.';
  if (e?.status === 429) return 'Too many attempts. Please wait a minute and try again.';
  return fallback;
}
