import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface Attachment {
  file_path: string;
  file_name: string;
}

export interface Task {
  id?: number;
  title: string;
  detail?: string;
  status_id?: number;      // <-- ใช้ number (ตัวพิมพ์เล็ก) ไม่ใช่ Number
  assigner?: string;
  assigned_at?: string| null;
  created_at?: string| null;
  updated_at?: string| null;
  received_at?: string| null;
  finished_at?: string | null;
  calendar_event_id?: string;
  court_id?: number | null;
  attachments?: Attachment[];
  work_days?: number;// ถ้าคืนจำนวนวันจาก API:
}

export interface TaskLog {
  id: number;
  task_id: number;
  old_status_id: number | null;
  old_status_name?: string | null;
  old_status_code?: string | null;
  new_status_id: number;
  new_status_name?: string;
  new_status_code?: string;
  changed_at: string;     // ISO
  changed_by?: string | null;
}

// ให้รองรับ finished_at (ใหม่) และ finished_at (เก่า) ได้ทั้งคู่
export interface TouchTodayResp {
  ok: boolean;
  updated_at: string;
  finished_at?: string | null;   // ใหม่
  days_total: number;
  days_until_done: number | null;
}

@Injectable({ providedIn: 'root' })
export class TaskService {
  private base = '/api/tasks';

  constructor(private http: HttpClient) {}

  health() { return this.http.get<{ ok: boolean }>('/api/health'); }

  list() { return this.http.get<Task[]>(this.base); }

  create(data: Task) { return this.http.post<Task>(this.base, data); }

  update(id: number, data: Task) { return this.http.put<Task>(`${this.base}/${id}`, data); }

  remove(id: number) { return this.http.delete(`${this.base}/${id}`); }

  getLogs(taskId: number) {
    return this.http.get<TaskLog[]>(`${this.base}/${taskId}/logs`);
  }

  //รับไฟล์ + พรีวิว + ส่ง
  createWithFiles(data: any, files: File[]) {
    const form = new FormData();
    form.append('title', data.title);
    if (data.detail) form.append('detail', data.detail);
    if (data.status_id != null) form.append('status_id', String(data.status_id));
    if (data.assigner) form.append('assigner', data.assigner);
    if (data.assigned_at) form.append('assigned_at', data.assigned_at); // ISO string
    if (data.court_id) form.append('court_id', data.court_id); // ISO string

    for (const f of files) form.append('files', f);

    return this.http.post<Task>(this.base, form);
  }

  getAttachments(taskId: number) {
    return this.http.get<Array<{id:number; file_name:string; file_path:string; mime_type:string; size:number; created_at:string}>>(
      `${this.base}/${taskId}/attachments`
    );
  }

  // task.service.ts
  uploadAttachments(taskId: number, files: File[]) {
    const fd = new FormData();
    for (const f of files) fd.append('files', f);
    return this.http.post(`${this.base}/${taskId}/attachments`, fd);
  }

  // api.service.ts (หรือที่ใช้อยู่)
  // touchToday(id: number) {
  //   return this.http.post<{ ok: boolean; updated_at: string }>(
  //     `${this.base}/${id}/touch-today`,
  //     {}
  //   );
  // }

  // นับ/ดึงวันทำงาน
  getWorkdays(taskId: number) {
    return this.http.get<{
      days: {date: string; note?: string|null}[];
      days_total: number;
      days_until_done: number|null;
      finished_at: string|null;
    }>(`${this.base}/${taskId}/workdays`);
  }

  // บันทึก "ทำวันนี้"
  touchToday(id: number) {
    return this.http.post<{
      ok: boolean;
      updated_at: string;
      finished_at: string|null;
      days_total: number;
      days_until_done: number|null;
    }>(`${this.base}/${id}/touch-today`, {});
  }

  // บันทึก "ทำวันไหนก็ได้"
  addWorkday(taskId: number, dateISO?: string, note?: string) {
    return this.http.post<{ ok: boolean; worked_date: string }>(
      `${this.base}/${taskId}/workdays`,
      { date: dateISO, note }
    );
  }

  // api.service.ts
  getWorkedTodayIds() {
    return this.http.get<number[]>(`${this.base}/worked-today`);
  }

  getTasks() {
    return this.http.get<Task[]>(`${this.base}/tasks`);
  }

}
