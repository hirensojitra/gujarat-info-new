import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { PosterRoutingModule } from './poster-routing.module';
import { PosterComponent } from './poster.component';
import { SharedModule } from '../../common/shared/shared.module';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { PosterCropDialogComponent } from './parts/poster-crop-dialog.component';
import { PosterContactDialogComponent } from './parts/poster-contact-dialog.component';
import { PosterReadyComponent } from './parts/poster-ready.component';
import { PosterMoreComponent } from './parts/poster-more.component';
import { I18nModule } from 'src/app/common/i18n/i18n.module';


@NgModule({
  declarations: [
    PosterComponent
  ],
  imports: [I18nModule, 
    CommonModule,
    PosterRoutingModule,
    SharedModule,
    FormsModule,
    ReactiveFormsModule,
    PosterCropDialogComponent,
    PosterContactDialogComponent,
    PosterReadyComponent,
    PosterMoreComponent,
  ],
  exports: [
    PosterComponent
  ]
})
export class PosterModule { }
