import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { HttpClientModule } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { AppRoutingModule } from './app-routing.module';

import { AppComponent } from './app.component';
import { WorklogComponent } from './pages/worklog/worklog.component'; // ถ้า Worklog ไม่ใช่ standalone

@NgModule({
  declarations: [
    AppComponent,
    // ถ้า WorklogComponent เป็น non-standalone ให้ประกาศที่นี่ด้วย
    // WorklogComponent
  ],
  imports: [
    BrowserModule,
    HttpClientModule,
    FormsModule,
    AppRoutingModule,
    // ถ้า WorklogComponent เป็น standalone ให้ import แทนประกาศ
    // WorklogComponent
  ],
  providers: [],
  bootstrap: [AppComponent]
})
export class AppModule {}
