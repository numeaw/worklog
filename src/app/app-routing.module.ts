// src/app/app-routing.module.ts
import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { WorklogComponent } from './pages/worklog/worklog.component'; // standalone

const routes: Routes = [
  { path: '', component: WorklogComponent },
  { path: '**', redirectTo: '' }
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes),
    WorklogComponent // ✅ นำเข้า standalone component ที่นี่
  ],
  exports: [RouterModule]
})
export class AppRoutingModule {}
