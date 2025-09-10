import { Routes } from '@angular/router';
import { WorklogComponent } from './pages/worklog/worklog.component';

export const routes: Routes = [
  { path: '', component: WorklogComponent },  // หน้าแรก → Worklog
  { path: '**', redirectTo: '' }              // กันกรณี path ไม่เจอ
];
