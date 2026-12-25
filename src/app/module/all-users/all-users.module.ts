import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AllUsersRoutingModule } from './all-users-routing.module';
import { AllUsersComponent } from './all-users.component';
import { SharedModule } from 'src/app/common/shared/shared.module';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { I18nModule } from 'src/app/common/i18n/i18n.module';

@NgModule({
  declarations: [AllUsersComponent],
  imports: [
    I18nModule,
    CommonModule,
    AllUsersRoutingModule,
    SharedModule,
    FormsModule,
    ReactiveFormsModule
  ]
})
export class AllUsersModule { }
