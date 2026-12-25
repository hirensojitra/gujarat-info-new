import { I18nModule } from '../../i18n/i18n.module';
// src/app/common/component/loader/loader.module.ts
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LoaderComponent } from './loader.component';

@NgModule({
  declarations: [LoaderComponent],
  imports: [I18nModule, CommonModule],
  exports: [LoaderComponent]
})
export class LoaderModule {}
