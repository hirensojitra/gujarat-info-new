import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { SupportRoutingModule } from './support-routing.module';
import { SupportComponent } from './support/support.component';


@NgModule({
  declarations: [
    SupportComponent
  ],
  imports: [
    CommonModule,
    SupportRoutingModule,
    FormsModule
  ]
})
export class SupportModule { }
