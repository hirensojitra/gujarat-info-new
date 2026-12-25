import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import { DataDeletionInstructionsRoutingModule } from './data-deletion-instructions-routing.module';
import { DataDeletionInstructionsComponent } from '../data-deletion-instructions/data-deletion-instructions.component';
import { I18nModule } from 'src/app/common/i18n/i18n.module';


@NgModule({
  declarations: [
    DataDeletionInstructionsComponent
  ],
  imports: [I18nModule, 
    CommonModule,
    FormsModule,
    RouterModule,
    DataDeletionInstructionsRoutingModule
  ]
})
export class DataDeletionInstructionsModule { }
