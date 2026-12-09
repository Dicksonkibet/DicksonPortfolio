export interface Profile { name: string; title: string; summary: string; email: string; location: string; linkedIn: string; gitHub: string; photo?: string; }
export interface Project { title: string; summary: string; stack: string[]; liveUrl?: string; repoUrl?: string; }
export interface SkillGroup { category: string; skills: string[]; }
export interface Experience { role: string; company: string; period: string; highlights: string[]; }
export interface Portfolio { profile: Profile | null; projects: Project[]; skills: SkillGroup[]; experience: Experience[]; }
export type Row = { id: number; [k: string]: any };
