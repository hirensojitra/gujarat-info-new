import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

import { DataDeletionInstructionsRoutingModule } from './data-deletion-instructions-routing.module';
import { DataDeletionInstructionsComponent } from '../data-deletion-instructions/data-deletion-instructions.component';


@NgModule({
  declarations: [
    DataDeletionInstructionsComponent
  ],
  imports: [
    CommonModule,
    RouterModule,
    DataDeletionInstructionsRoutingModule
  ]
})
export class DataDeletionInstructionsModule { }
