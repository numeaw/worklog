import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgFor, NgIf, NgClass } from '@angular/common';
import { DatePipe } from '@angular/common';
import { TaskService, Task, TaskLog } from '../../services/task.service';
import { StatusService, StatusRow } from '../../services/status.service';
import { ThaiDatePipe } from '../../pipes/thai-date.pipe';
import { CommonModule, SlicePipe } from '@angular/common';

@Component({
  selector: 'app-worklog',
  standalone: true,
  imports: [FormsModule, NgFor, NgIf, NgClass, ThaiDatePipe,CommonModule,SlicePipe],
  templateUrl: './worklog.component.html',
  styleUrls: ['./worklog.component.scss']
})
export class WorklogComponent implements OnInit {
  tasks: Task[] = [];
  filteredTasks: Task[] = [];
  searchTerm: string = '';
  // ฟอร์มเพิ่มงาน
  newTask = '';
  newDetail = '';
  newStatusId: number | null = null;     // <-- ใช้ id ของสถานะ
  assigner = '';
  assignedAt: string = ''; // จาก input datetime-local
  // ฟิลเตอร์
  filterStatusId: 'all' | 'open' | 'today' | number = 'all';
  private readonly OPEN_STATUS = new Set([1, 2, 3, 4, 5]); // ✅ เพิ่ม 4,5

  // ตัวเลือกสถานะจาก API
  statusOptions: StatusRow[] = [];

  //------------
   showLogModal = false;
  logLoading = false;
  logError = '';
  logs: TaskLog[] = [];
  activeTaskTitle = '';
  activeTaskId?: number;
  //------------
  imageFiles: File[] = [];
  imagePreviews: string[] = [];
  // worklog.component.ts (เพิ่มตัวแปรโหมดแก้ไข)
  editingId: number | null = null;
  editModel: Task | null = null;
  // ไฟล์สำหรับโหมดแก้ไข
  editFiles: File[] = [];
  editPreviews: string[] = [];
  
  showDetailModal = false;
  detailTask?: Task
  // --- Toast state ---
  toastVisible = false;
  toastMessage = '';
  toastType: 'success' | 'error' | 'info' = 'success';
  toastIcon: 'check' | 'x' | 'info' | null = null;
  private toastTimer?: any;


  titleOptions: string[] = [
    "P' ผึ้ง",
    "P' ต้อม",
    "P' วัฒน์",
    "P' จู",
    "P' หนุ่ม",
    "ต้องฝอย",
    "Meaw",
  ];

  courtOptions = [
    { id: 1, name: 'ศาลอาญา' },
    { id: 2, name: 'ศาลอาญากรุงเทพใต้' },
    { id: 3, name: 'ศาลภาษี' }
  ];
 // ฟอร์มเพิ่มงาน
  courtId: number | null = 1;  // ✅ ค่าเริ่มต้น

  whenFilter: 'any' | 'today' = 'any';

  detailWorkDays: {date: string; note?: string|null}[] = [];

  workedToday = new Set<number>();

  // เพิ่มตัวแปรไว้บนคลาส
  finishedFrom: string | null = null;  // 'YYYY-MM-DD'
  finishedTo:   string | null = null;

  // ตัวแปรช่วงวันที่ "รับงาน"
  assignedFrom: string | null = null;   // 'YYYY-MM-DD'
  assignedTo:   string | null = null;

  page = 1;
  pageSize = 30;

  private refreshWorkedToday() {
  this.api.getWorkedTodayIds().subscribe({
    next: (ids) => this.workedToday = new Set(ids || []),
    error: _ => this.workedToday = new Set()
  });
}

  constructor(
    private api: TaskService,
    private statusService: StatusService
  ) {}

  ngOnInit(): void {
    // โหลดสถานะก่อน เพื่อให้ dropdown/label ใช้งานได้
    this.statusService.list().subscribe({
      next: rows => {
        this.statusOptions = rows;
        // ตั้งค่า default เป็น 'todo' ถ้ามี ไม่งั้นเอาแถวแรก
        const todo = rows.find(x => x.id === 1);
        this.newStatusId = todo ? todo.id : (rows[0]?.id ?? null);
      },
      error: err => console.error('โหลดสถานะไม่สำเร็จ', err)
    });


    // เช็ค API แล้วโหลดงาน
    this.api.health().subscribe({ next: _ => this.load(), error: _ => {} });

    const now = new Date();
    const tzOffset = now.getTimezoneOffset() * 60000; // หน่วย ms
    const localISOTime = new Date(now.getTime() - tzOffset).toISOString().slice(0,16);
    this.assignedAt = localISOTime;

    this.refreshWorkedToday();
  }

 load(): void {
  this.api.list().subscribe({
    next: r => { 
      this.tasks = r; 
      this.applyFilters(); // ⬅️ ใช้ตัวใหม่ แทน applyFilter()
    },
    error: err => console.error('โหลดรายการไม่สำเร็จ', err)
  });
}


  // applyFilter(): void {
  //   this.filteredTasks =
  //     this.filterStatusId === 'all'
  //       ? this.tasks
  //       : this.tasks.filter(t => t.status_id === this.filterStatusId);
  // }

  // เปลี่ยนสถานะ (ในโหมดวันนี้จะกลายเป็น "วันนี้ ∩ สถานะนั้น")
  setFilter(v: 'all' | 'open' | number) {
    // ถ้ากด 'ทั้งหมด' → ปิดโหมดวันนี้ + ล้างคำค้น
    if (v === 'all') {
      this.whenFilter = 'any';
      this.searchTerm = '';
    }
    this.filterStatusId = typeof v === 'number' ? v : v; // คงเดิม
    this.resetPage();
    this.applyFilters();
  }


  onFilesSelected(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    this.imageFiles = files;

    // สร้าง preview
    this.imagePreviews = [];
    for (const f of files) {
      const url = URL.createObjectURL(f);
      this.imagePreviews.push(url);
    }
  }

  addTask(): void {
    const title = this.newTask.trim();
    if (!title || this.newStatusId == null) return;

    // แปลง datetime-local เป็น ISO (AD)
    const assignedISO = this.assignedAt ? new Date(this.assignedAt).toISOString() : undefined;

   this.api.createWithFiles({
      title,
      detail: this.newDetail || undefined,
      status_id: this.newStatusId,
      assigner: this.assigner || undefined,
      assigned_at: assignedISO,
      court_id: this.courtId ?? undefined   // ✅ เพิ่มส่งศาล
    }, this.imageFiles).subscribe({
      next: _ => {
        this.newTask = '';
        this.newDetail = '';
        this.assigner = '';
        // this.assignedAt = '';
        this.imageFiles = [];
        this.imagePreviews = [];
        const now = new Date();
        const tzOffset = now.getTimezoneOffset() * 60000; // หน่วย ms
        const localISOTime = new Date(now.getTime() - tzOffset).toISOString().slice(0,16);
        this.assignedAt = localISOTime;
        this.load();
        this.showToast('บันทึกงานเรียบร้อย', 'success');   // << เพิ่มบรรทัดนี้
      },
      error: err => {
        console.error('เพิ่มงานไม่สำเร็จ', err);
        this.showToast('บันทึกไม่สำเร็จ', 'error');         // << และบรรทัดนี้
      }
    });

  }

  markDone(task: Task): void {
    const DONE_ID = 6;

    // ถ้าเสร็จอยู่แล้ว
    if (task.status_id === DONE_ID) {
      this.showToast(`งาน ${task.detail} ทำเสร็จอยู่แล้ว`, 'info', 'info');
      return;
    }

    const done = this.statusOptions.find(s => s.id == DONE_ID);
    if (!done) {
      this.showToast('ไม่พบสถานะ Done', 'error', 'x');
      return;
    }

    this.updateStatus(
      task,
      done.id,
      `ทำเสร็จแล้ว: #${task.detail}${task.title ? ' — ' + task.title : ''}`
    );
  }

  updateStatus(task: Task, statusId: number, successMsg?: string): void {
    if (!task.id) return;
    this.api.update(task.id, { ...task, status_id: statusId }).subscribe({
      next: _ => {
        if (successMsg) this.showToast(successMsg, 'success', 'check');
        this.load();
      },
      error: err => {
        console.error('เปลี่ยนสถานะไม่สำเร็จ', err);
        this.showToast('เปลี่ยนสถานะไม่สำเร็จ', 'error', 'x');
      }
    });
  }

  deleteTask(id?: number): void {
    if (!id) return;

    // ถ้าเปิดโมดัลรายละเอียดของ task นี้อยู่ ให้ปิดก่อน
    if (this.showDetailModal && this.detailTask?.id === id) {
      this.closeDetail();
    }

    this.api.remove(id).subscribe({
      next: _ => {
        this.showToast(`ลบงาน #${id} เรียบร้อย`, 'success');
        this.load();
      },
      error: err => {
        console.error('ลบงานไม่สำเร็จ', err);

        // เดาง่าย ๆ ว่าเป็นปัญหา Foreign Key (เช่น ยังมี logs/attachments อ้างถึง)
        const raw = (err?.error?.error || err?.message || '').toString();
        if (/foreign key/i.test(raw)) {
          this.showToast('ลบไม่ได้: ยังมีข้อมูลที่อ้างถึงงานนี้ (เช่น ประวัติสถานะ/ไฟล์แนบ) ', 'error');
        } else {
          this.showToast('ลบงานไม่สำเร็จ', 'error');
        }
      }
    });
  }


  // ---- helpers สำหรับ badge/label จาก status_id ----
  statusById(id?: number) { return this.statusOptions.find(s => s.id === id); }

   searchData(): void {
    this.resetPage();
    this.applyFilters();
  }

   /*applyFilters() {
    const raw = (this.searchTerm || '').trim().toLowerCase();
    const tokens = raw.length ? raw.split(/\s+/).filter(Boolean) : [];

    this.filteredTasks = (this.tasks || []).filter(t => {
      // 1) ฟิลเตอร์สถานะ (ของเดิม)
      const sid = Number(t.status_id);
      const matchStatus =
        this.filterStatusId === 'all'
          ? true
          : this.filterStatusId === 'open'
            ? this.OPEN_STATUS.has(sid)
            : sid === Number(this.filterStatusId);
      if (!matchStatus) return false;

      // 2) ฟิลเตอร์ "วันนี้" (ใหม่)
      const matchWhen =
        this.whenFilter === 'any' ? true : this.isTouchedToday(t);
      if (!matchWhen) return false;

      // 3) ฟิลเตอร์คำค้น (ของเดิม)
      if (!tokens.length) return true;
      const haystack = [
        t.id, t.title, t.detail, t.assigner,
        // ถ้าต้องการค้นชื่อศาล: this.courtNameById(t.court_id),
      ].filter(Boolean).join(' ').toLowerCase();

      return tokens.every(tok => haystack.includes(tok));
    });
  }*/


  openLogs(task: Task): void {
    if (!task.id) return;
    this.activeTaskId = task.id;
    this.activeTaskTitle = task.title;
    this.showLogModal = true;
    this.logError = '';
    this.logLoading = true;

    this.api.getLogs(task.id).subscribe({
      next: rows => {
        this.logs = rows;        // ควรได้ข้อมูลตาม API /api/tasks/:id/logs
        this.logLoading = false;
      },
      error: err => {
        console.error('โหลด log ไม่สำเร็จ', err);
        this.logError = 'ไม่สามารถโหลดประวัติได้';
        this.logLoading = false;
      }
    });
  }

  // ปิดโมดัล
  closeLogs(): void {
    this.showLogModal = false;
    this.logs = [];
    this.activeTaskId = undefined;
    this.activeTaskTitle = '';
    this.logError = '';
  }

  // เข้าโหมดแก้ไข
  startEdit(task: Task) {
    if (!task?.id) return;
    if (this.showDetailModal) this.closeDetail();

    this.editingId = task.id!;

    let assignedLocal = '';
    if (task.assigned_at) {
      const d = new Date(task.assigned_at);
      const tzOffset = d.getTimezoneOffset() * 60000; // ลบ timezone ออก
      assignedLocal = new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
    }

    this.editModel = {
      ...task,
      assigned_at: assignedLocal
    };
    this.editFiles = [];
    this.editPreviews = [];

    this.showToast(`เข้าโหมดแก้ไข: #${task.detail}${task.title ? ' — ' + task.title : ''}`, 'info');
  }



  // ออกจากโหมดแก้ไข
  cancelEdit() {
    this.editingId = null;
    this.editModel = null;
    this.editFiles = [];
    this.editPreviews = [];
  }

  // เลือกไฟล์เพิ่ม (โหมดแก้ไข)
  onEditFilesSelected(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    this.editFiles = files;
    this.editPreviews = [];
    for (const f of files) {
      this.editPreviews.push(URL.createObjectURL(f));
    }
  }

  // บันทึกการแก้ไข
  saveEdit() {
    if (!this.editingId || !this.editModel) return;

    const payload: Task = {
      title: this.editModel.title?.trim() || '',
      detail: this.editModel.detail || null as any,
      status_id: this.editModel.status_id ?? null as any,
      assigner: this.editModel.assigner || null as any,
      court_id: this.editModel.court_id ?? null as any,
      assigned_at: this.editModel.assigned_at
        ? new Date(this.editModel.assigned_at).toISOString()
        : null,
  
    };

    this.api.update(this.editingId, payload).subscribe({
      next: _ => {
        if (this.editFiles.length) {
          // มีไฟล์แนบเพิ่มเติม → อัปโหลดต่อ
          this.api.uploadAttachments(this.editingId!, this.editFiles).subscribe({
            next: __ => {
              this.showToast('บันทึกการแก้ไขเรียบร้อย', 'success', 'check'); // ไอคอนสีดำ
              this.load();
              this.cancelEdit();
            },
            error: err => {
              console.error('อัปโหลดไฟล์ไม่สำเร็จ', err);
              // บันทึกข้อมูลสำเร็จแล้ว แต่อัปโหลดแนบไม่ผ่าน
              this.showToast('บันทึกสำเร็จ แต่แนบไฟล์ไม่สำเร็จ ', 'info');
              this.load();
              this.cancelEdit();
            }
          });
        } else {
          // ไม่มีไฟล์แนบเพิ่มเติม
          this.showToast('บันทึกการแก้ไขเรียบร้อย', 'success', 'check'); // ไอคอนสีดำ
          this.load();
          this.cancelEdit();
        }
      },
      error: err => {
        console.error('บันทึกการแก้ไขไม่สำเร็จ', err);
        this.showToast('บันทึกการแก้ไขไม่สำเร็จ', 'error');
      }
    });
  }


  // ===== เมธอดเปิด/ปิดโมดัลรายละเอียด =====
  openDetail(task: Task) {
    this.detailTask = task;
    this.showDetailModal = true;

    // โหลดวันทำงานของงานนี้
    if (task?.id) {
      this.api.getWorkdays(task.id).subscribe({
        next: res => this.detailWorkDays = res.days || [],
        error: _ => this.detailWorkDays = []
      });
    } else {
      this.detailWorkDays = [];
    }
  }


  closeDetail(): void {
    this.showDetailModal = false;
    this.detailTask = undefined;
  }

  openImage(url: string): void {
    window.open(url, '_blank');
  }

  showToast(
    message: string,
    type: 'success' | 'error' | 'info' = 'success',
    icon?: 'check' | 'x' | 'info'
  ): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastMessage = message;
    this.toastType = type;
    this.toastIcon = icon ?? (type === 'success' ? 'check' : type === 'error' ? 'x' : 'info');
    this.toastVisible = true;
    this.toastTimer = setTimeout(() => (this.toastVisible = false), 2800);
  }

  courtNameById(id?: number | null): string {
    if (id == null) return '-';
    const c = this.courtOptions?.find(x => Number(x.id) === Number(id));
    return c?.name ?? '-';
  }

  // จำนวนวันตั้งแต่รับงานจนถึงตอนนี้ เฉพาะงานที่ยังไม่เสร็จ (status_id != 4)
  daysOpen(t: Task): number | string {
    if (!t?.assigned_at) return '-';            // ไม่กำหนดวัน → ไม่แสดง
    const DONE_ID = 6;
    if (t.status_id === DONE_ID) return '-';    // เสร็จแล้ว → ไม่ต้องแสดงวันค้าง

    const start = new Date(t.assigned_at).getTime();
    const now   = Date.now();
    if (isNaN(start)) return '-';

    // ปัดลงเป็นจำนวนวันเต็ม
    const days = Math.floor((now - start) / 86_400_000);
    return days >= 0 ? days : 0;
  }


  // setWhen(v: 'any' | 'today') {
  //   this.whenFilter = v;
  //   this.applyFilters();
  // }

  // คำนวณขอบเขตของ "วันนี้" (ตามเวลาเครื่องผู้ใช้)
  private startOfToday(): number {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  private endOfToday(): number {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  }
  private isTodayISO(iso?: string | null): boolean {
    if (!iso) return false;
    const t = new Date(iso).getTime();
    if (isNaN(t)) return false;
    return t >= this.startOfToday() && t <= this.endOfToday();
  }

  /** ถือว่า "ถูกแตะต้องวันนี้" ถ้าอย่างน้อยหนึ่งในนี้เป็นวันนี้:
   *  - updated_at (แก้ไข/เปลี่ยนสถานะ)
   *  - created_at (เพิ่งสร้างวันนี้)
   *  - แนบไฟล์วันนี้ (task.attachments[i].created_at เป็นวันนี้)
   */
  isTouchedToday(t: Task): boolean {
    return !!t?.id && this.workedToday.has(t.id);
  }

  markWorkedToday(task: Task): void {
    if (!task?.id) return;
    this.api.touchToday(task.id).subscribe({
      next: (res) => {
        task.updated_at = res.updated_at;
        this.workedToday.add(task.id!);  // ✅ ทำวันนี้แล้ว
        this.applyFilters();
        this.showToast('บันทึกว่าทำรายการนี้วันนี้แล้ว', 'success', 'check');
      },
      error: _ => this.showToast('บันทึกไม่สำเร็จ', 'error', 'x')
    });
  }



  // กด "ดู" เพื่อดึงและแสดงในโมดัลรายละเอียด (หรือ tooltip)
  loadWorkDays(task: Task) {
    if (!task?.id) return;
    this.api.getWorkdays(task.id).subscribe({
      next: res => {
        this.detailWorkDays = res.days; // เก็บไว้โชว์ในโมดัล
        (task as any).work_days = res.days_total;
        this.openDetail(task);          // เปิดโมดัลเดิมที่คุณใช้แสดงรายละเอียด
      }
    });
  }

 // โหลด ids งานที่ทำวันนี้ แล้วตั้งโหมด "วันนี้เท่านั้น"
  setWhen(v: 'any' | 'today') {
    this.whenFilter = v;
    this.resetPage(); 
    if (v === 'today') {
      this.filterStatusId = 'all';  // เริ่มจาก "รายการของวันนี้ทั้งหมด"
      this.searchTerm = '';         // ไม่เอาคำค้นมาบวก
      this.api.getWorkedTodayIds().subscribe({
        next: ids => { this.workedToday = new Set(ids || []); this.applyFilters(); },
        error: _   => { this.workedToday = new Set();         this.applyFilters(); }
      });
    } else {
      this.applyFilters();
    }
  }


  // เช็คว่าเป็นงานที่ทำวันนี้ (อิง task_work_logs)
  isWorkedToday(t: Task): boolean {
    return !!t?.id && this.workedToday.has(t.id);
  }

  // กรองใน applyFilters ให้ดู workedToday เมื่อเลือก "วันนี้"
  /*applyFilters() {
    const tasks = this.tasks || [];

    // ✅ โหมด "วันนี้เท่านั้น"
    if (this.whenFilter === 'today') {
      let base = tasks.filter(t => this.isWorkedToday(t));
      if (this.filterStatusId === 'all') { this.filteredTasks = base; return; }
      if (this.filterStatusId === 'open') {
        this.filteredTasks = base.filter(t => this.OPEN_STATUS.has(Number(t.status_id)));
        return;
      }
      this.filteredTasks = base.filter(t => Number(t.status_id) === Number(this.filterStatusId));
      return;
    }

    // ✅ all + ไม่พิมพ์ค้นหา → แสดงทุกงานแบบดิบ ๆ
    if (this.filterStatusId === 'all' && !(this.searchTerm || '').trim()) {
      this.filteredTasks = tasks.slice();
      return;
    }

    // โหมดปกติ: สถานะ + คำค้น
    const raw = (this.searchTerm || '').trim().toLowerCase();
    const tokens = raw ? raw.split(/\s+/).filter(Boolean) : [];

    this.filteredTasks = tasks.filter(t => {
      const sid = Number(t.status_id);

      const matchStatus =
        this.filterStatusId === 'all' ? true
        : this.filterStatusId === 'open' ? this.OPEN_STATUS.has(sid)
        : sid === Number(this.filterStatusId);
      if (!matchStatus) return false;

      if (!tokens.length) return true;
      const haystack = `${t.id ?? ''} ${t.title ?? ''} ${t.detail ?? ''} ${t.assigner ?? ''}`.toLowerCase();
      return tokens.every(tok => haystack.includes(tok));
    });
  }*/

    applyFilters() {
      const tasks = this.tasks || [];

      // โหมด "วันนี้เท่านั้น" (จาก task_work_logs) — ไม่เอาเงื่อนไขอื่นมาบวก
      if (this.whenFilter === 'today') {
        let base = tasks.filter(t => this.isWorkedToday(t));  // ใช้ชุด id วันนี้
        if (this.filterStatusId === 'all') { this.filteredTasks = base; return; }
        if (this.filterStatusId === 'open') {
          this.filteredTasks = base.filter(t => this.OPEN_STATUS.has(Number(t.status_id)));
          return;
        }
        this.filteredTasks = base.filter(t => Number(t.status_id) === Number(this.filterStatusId));
        return;
      }

      // โหมดปกติ: สถานะ + คำค้น + ⬅ ช่วงวันเสร็จ (ใหม่)
      const raw = (this.searchTerm || '').trim().toLowerCase();
      const tokens = raw ? raw.split(/\s+/).filter(Boolean) : [];

      this.filteredTasks = tasks.filter(t => {
        // 1) สถานะ
        const sid = Number(t.status_id);
        const matchStatus =
          this.filterStatusId === 'all'
            ? true
            : this.filterStatusId === 'open'
              ? this.OPEN_STATUS.has(sid)
              : sid === Number(this.filterStatusId);
        if (!matchStatus) return false;

        //ช่วง "วันที่รับงาน" (ใหม่)
        if (!this.isInAssignedRange(t)) return false;

        // 2) ช่วงวันที่เสร็จงาน (finished_at)
        if (!this.isInFinishedRange(t)) return false;

        // 3) คำค้น
        if (!tokens.length) return true;
        const haystack = `${t.id ?? ''} ${t.title ?? ''} ${t.detail ?? ''} ${t.assigner ?? ''}`.toLowerCase();
        return tokens.every(tok => haystack.includes(tok));
      });
      if (this.pageStart >= this.filteredTasks.length) this.page = 1;
    }


  searchFinishedRange() {
    this.whenFilter = 'any'; // กันไม่ให้ทับโหมด "วันนี้"
    this.applyFilters();     // ✅ กรองบนหน้า
  }

  // ล้างช่วง
  clearFinishedRange() {
    this.finishedFrom = this.finishedTo = null;
    this.resetPage();
    this.applyFilters();
  }

  // ช่วยเปลี่ยน Date → 'YYYY-MM-DD'
  private toYMD(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
  }

  // เช็กว่า task อยู่ในช่วง finished_at ที่เลือกไหม
  private isInFinishedRange(t: Task): boolean {
    // ถ้าไม่ตั้งช่วง → ผ่าน
    if (!this.finishedFrom && !this.finishedTo) return true;

    // งานที่ยังไม่เสร็จ (finished_at ว่าง) → ตัดออก
    if (!t.finished_at) return false;

    const ymd = this.toYMD(new Date(t.finished_at)); // เทียบเฉพาะวัน
    if (this.finishedFrom && ymd < this.finishedFrom) return false;
    if (this.finishedTo   && ymd > this.finishedTo)   return false;
    return true;
  }

  //ค้นวันที่รับงาน
  clearAssignedRange() {
    this.assignedFrom = this.assignedTo = null;
    this.resetPage();
    this.applyFilters();
  }

  // เช็กว่าอยู่ในช่วง "วันที่รับงาน" ไหม
  private isInAssignedRange(t: Task): boolean {
    // ไม่ตั้งช่วง → ผ่าน
    if (!this.assignedFrom && !this.assignedTo) return true;

    // ถ้าไม่มีวันที่รับงาน → ตัดออก
    if (!t.assigned_at) return false;

    // เทียบแบบวัน (ไม่สนเวลา)
    const ymd = this.toYMD(new Date(t.assigned_at));

    if (this.assignedFrom && ymd < this.assignedFrom) return false;
    if (this.assignedTo   && ymd > this.assignedTo)   return false;
    return true;
  }
  
  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredTasks.length / this.pageSize));
  }
  get pageStart(): number {
    return (this.page - 1) * this.pageSize;
  }
  get pageEnd(): number {
    return this.pageStart + this.pageSize;
  }

  nextPage() { if (this.page < this.totalPages) this.page++; }
  prevPage() { if (this.page > 1) this.page--; }
  goToPage(n: number) {
    const p = Math.min(Math.max(1, n), this.totalPages);
    this.page = p;
  }
  private resetPage() { this.page = 1; }



}
