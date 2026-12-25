import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { LatestRoutingModule } from './latest-routing.module';
import { LatestComponent } from './latest.component';
import { CandidateShowcaseComponent } from './candidate-showcase/candidate-showcase.component';
import { OrgShowcaseComponent } from './org-showcase/org-showcase.component';
import { SharedModule } from 'src/app/common/shared/shared.module';
import { PosterContactDialogComponent } from '../poster/parts/poster-contact-dialog.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { I18nModule } from 'src/app/common/i18n/i18n.module';


@NgModule({
  declarations: [
    LatestComponent,
    CandidateShowcaseComponent,
    OrgShowcaseComponent
  ],
  imports: [I18nModule, 
    CommonModule,
    LatestRoutingModule,
    SharedModule,
    FormsModule,
    ReactiveFormsModule,
    PosterContactDialogComponent
  ]
})
export class LatestModule { }
