import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { SetPasswordRoutingModule } from './set-password-routing.module';
import { SetPasswordComponent } from './set-password.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { SharedModule } from 'src/app/common/shared/shared.module';
import { I18nModule } from 'src/app/common/i18n/i18n.module';


@NgModule({
  declarations: [
    SetPasswordComponent
  ],
  imports: [I18nModule, 
    CommonModule,
    SetPasswordRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    SharedModule
  ]
})
export class SetPasswordModule { }
