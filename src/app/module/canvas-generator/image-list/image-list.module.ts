import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { I18nModule } from 'src/app/common/i18n/i18n.module';

import { ImageListRoutingModule } from './image-list-routing.module';
import { ImageListComponent } from './image-list.component';
import { SharedModule } from 'src/app/common/shared/shared.module';
import { FormsModule } from '@angular/forms';


@NgModule({
  declarations: [
    ImageListComponent
  ],
  imports: [
    CommonModule,
    I18nModule,
    ImageListRoutingModule,
    SharedModule,
    FormsModule
  ]
})
export class ImageListModule { }
