import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { I18nModule } from 'src/app/common/i18n/i18n.module';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import { ImageDeletedRoutingModule } from './image-deleted-routing.module';
import { ImageDeletedComponent } from './image-deleted.component';
import { SharedModule } from 'src/app/common/shared/shared.module';


@NgModule({
  declarations: [
    ImageDeletedComponent
  ],
  imports: [
    CommonModule,
    I18nModule,
    FormsModule,
    RouterModule,
    ImageDeletedRoutingModule,
    SharedModule
  ]
})
export class ImageDeletedModule { }
