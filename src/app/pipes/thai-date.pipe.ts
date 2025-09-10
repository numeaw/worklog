// src/app/pipes/thai-date.pipe.ts
import { Pipe, PipeTransform } from '@angular/core';
import { formatDate } from '@angular/common';

@Pipe({ name: 'thaiDate', standalone: true })
export class ThaiDatePipe implements PipeTransform {
  transform(value: string | Date | null | undefined, format: string = 'dd/MM/yyyy HH:mm'): string {
    if (!value) return '';
    const d = new Date(value);
    const y = d.getFullYear();
    return formatDate(d, format, 'th-TH').replace(y.toString(), (y + 543).toString());
  }
}
