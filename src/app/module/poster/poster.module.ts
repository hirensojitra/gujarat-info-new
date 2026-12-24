import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { PosterRoutingModule } from './poster-routing.module';
import { PosterComponent } from './poster.component';
import { SharedModule } from '../../common/shared/shared.module';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { PosterCropDialogComponent } from './parts/poster-crop-dialog.component';
import { PosterContactDialogComponent } from './parts/poster-contact-dialog.component';
import { PosterReadyComponent } from './parts/poster-ready.component';


@NgModule({
  declarations: [
    PosterComponent
  ],
  imports: [
    CommonModule,
    PosterRoutingModule,
    SharedModule,
    FormsModule,
    ReactiveFormsModule,
    PosterCropDialogComponent,
    PosterContactDialogComponent,
    PosterReadyComponent,
  ],
  exports: [
    PosterComponent
  ]
})
export class PosterModule { }
