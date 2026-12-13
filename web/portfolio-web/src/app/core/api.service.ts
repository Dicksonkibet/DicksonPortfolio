import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API } from './config';
import { Account, AdminTicket, EmailSettings, OptionLists, OptionSuggestion, Portfolio, Row, StorageSettings, StorageTestResult, Ticket, UserAdmin } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  // public
  load(username: string) { return this.http.get<Portfolio>(`${API}/portfolio/${encodeURIComponent(username)}`); }
  send(username: string, body: { name: string; email: string; message: string }) { return this.http.post(`${API}/portfolio/${encodeURIComponent(username)}/contact`, body); }
  // signed-in user: only ever their own data (JWT attached by the interceptor)
  list(res: string) { return this.http.get<Row[]>(`${API}/me/${res}`); }
  create(res: string, body: Partial<Row>) { return this.http.post<Row>(`${API}/me/${res}`, body); }
  update(res: string, id: number, body: Partial<Row>) { return this.http.put<void>(`${API}/me/${res}/${id}`, body); }
  remove(res: string, id: number) { return this.http.delete<void>(`${API}/me/${res}/${id}`); }
  account() { return this.http.get<Account>(`${API}/me`); }
  changePassword(currentPassword: string, newPassword: string) { return this.http.post<void>(`${API}/me/password`, { currentPassword, newPassword }); }
  uploadPhoto(blob: Blob) { const f = new FormData(); f.append('file', blob, 'photo.jpg'); return this.http.post<{ url: string }>(`${API}/me/photo`, f); }
  deletePhoto() { return this.http.delete<void>(`${API}/me/photo`); }
  options() { return this.http.get<OptionLists>(`${API}/options`); }
  ownPortfolio() { return this.http.get<Portfolio>(`${API}/me/portfolio`); }
  site() { return this.http.get<{ supportEmail: string }>(`${API}/site`); }
  myTickets() { return this.http.get<Ticket[]>(`${API}/me/support`); }
  createTicket(subject: string, message: string) { return this.http.post<Ticket>(`${API}/me/support`, { subject, message }); }
  // superadmin
  users() { return this.http.get<UserAdmin[]>(`${API}/superadmin/users`); }
  updateUser(id: number, body: Partial<UserAdmin>) { return this.http.put<void>(`${API}/superadmin/users/${id}`, body); }
  resetPassword(id: number, newPassword: string) { return this.http.post<void>(`${API}/superadmin/users/${id}/reset-password`, { newPassword }); }
  deleteUser(id: number) { return this.http.delete<void>(`${API}/superadmin/users/${id}`); }
  // superadmin: support inbox + settings
  adminTickets() { return this.http.get<AdminTicket[]>(`${API}/superadmin/support`); }
  replyTicket(id: number, adminReply: string, status: string) { return this.http.put<void>(`${API}/superadmin/support/${id}`, { adminReply, status }); }
  getStorage() { return this.http.get<StorageSettings>(`${API}/superadmin/settings/storage`); }
  saveStorage(body: object) { return this.http.put<void>(`${API}/superadmin/settings/storage`, body); }
  testStorage() { return this.http.post<StorageTestResult>(`${API}/superadmin/settings/storage/test`, {}); }
  saveSite(supportEmail: string) { return this.http.put<void>(`${API}/superadmin/settings/site`, { supportEmail }); }
  getOptions() { return this.http.get<OptionLists>(`${API}/superadmin/settings/options`); }
  saveOptions(lists: OptionLists) { return this.http.put<void>(`${API}/superadmin/settings/options`, lists); }
  optionSuggestions() { return this.http.get<Record<string, OptionSuggestion[]>>(`${API}/superadmin/settings/options/suggestions`); }
  getEmail() { return this.http.get<EmailSettings>(`${API}/superadmin/settings/email`); }
  saveEmail(body: object) { return this.http.put<void>(`${API}/superadmin/settings/email`, body); }
  testEmail(toEmail: string) { return this.http.post<StorageTestResult>(`${API}/superadmin/settings/email/test`, { toEmail }); }
}
