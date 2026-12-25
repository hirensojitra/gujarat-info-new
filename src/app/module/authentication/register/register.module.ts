import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RegisterComponent } from './register.component';
import { RegisterRoutingModule } from './register-routing.module';
import { SharedModule } from 'src/app/common/shared/shared.module';
import { I18nModule } from 'src/app/common/i18n/i18n.module';

@NgModule({
  declarations: [RegisterComponent],
  imports: [I18nModule, 
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RegisterRoutingModule,
    SharedModule
  ]
})
export class RegisterModule {}
