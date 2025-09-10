// src/app/services/status.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface StatusRow {
  id: number;
  code: string;
  name_th: string;
}

@Injectable({ providedIn: 'root' })
export class StatusService {
  constructor(private http: HttpClient) {}

  list() {
    // ✅ /api/status ส่ง array ของสถานะ
    return this.http.get<StatusRow[]>('/api/status');
  }

  getByCode(code: string) {
    return this.http.get<StatusRow>(`/api/status/${code}`);
  }
}
