import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { VerifyEmailRoutingModule } from './verify-email-routing.module';
import { VerifyEmailComponent } from './verify-email.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { I18nModule } from 'src/app/common/i18n/i18n.module';


@NgModule({
  declarations: [
    VerifyEmailComponent
  ],
  imports: [I18nModule, 
    CommonModule,
    VerifyEmailRoutingModule,
    FormsModule,
    ReactiveFormsModule
  ]
})
export class VerifyEmailModule { }
