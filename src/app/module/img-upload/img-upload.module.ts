import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { ImgUploadRoutingModule } from './img-upload-routing.module';
import { ImgUploadComponent } from './img-upload.component';
import { FormsModule } from '@angular/forms';
import { I18nModule } from 'src/app/common/i18n/i18n.module';


@NgModule({
  declarations: [
    ImgUploadComponent
  ],
  imports: [
    I18nModule,
    CommonModule,
    ImgUploadRoutingModule,
    FormsModule
  ]
})
export class ImgUploadModule { }
