import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import { DataDeletionInstructionsRoutingModule } from './data-deletion-instructions-routing.module';
import { DataDeletionInstructionsComponent } from '../data-deletion-instructions/data-deletion-instructions.component';


@NgModule({
  declarations: [
    DataDeletionInstructionsComponent
  ],
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    DataDeletionInstructionsRoutingModule
  ]
})
export class DataDeletionInstructionsModule { }
