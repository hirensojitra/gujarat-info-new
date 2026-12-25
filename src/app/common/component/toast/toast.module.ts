import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastComponent } from './toast.component';
import { I18nModule } from 'src/app/common/i18n/i18n.module';



@NgModule({
  declarations: [ToastComponent],
  imports: [I18nModule, 
    CommonModule
  ],
  exports: [ToastComponent]
})
export class ToastModule { }
