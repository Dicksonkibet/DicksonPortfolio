import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API } from './config';
import { Portfolio, Row } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  // public
  load() { return this.http.get<Portfolio>(`${API}/portfolio`); }
  send(body: { name: string; email: string; message: string }) { return this.http.post(`${API}/contact`, body); }
  // admin (JWT attached by the interceptor)
  list(res: string) { return this.http.get<Row[]>(`${API}/admin/${res}`); }
  create(res: string, body: Partial<Row>) { return this.http.post<Row>(`${API}/admin/${res}`, body); }
  update(res: string, id: number, body: Partial<Row>) { return this.http.put<void>(`${API}/admin/${res}/${id}`, body); }
  remove(res: string, id: number) { return this.http.delete<void>(`${API}/admin/${res}/${id}`); }
}
