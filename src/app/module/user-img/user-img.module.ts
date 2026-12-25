import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { UserImgRoutingModule } from './user-img-routing.module';
import { UserImgComponent } from './user-img.component';
import { SharedModule } from '../../common/shared/shared.module';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { I18nModule } from 'src/app/common/i18n/i18n.module';


@NgModule({
  declarations: [
    UserImgComponent
  ],
  imports: [
    I18nModule,
    CommonModule,
    UserImgRoutingModule,
    SharedModule,
    FormsModule,
    ReactiveFormsModule
  ]
})
export class UserImgModule { }
