import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { MatTableModule } from '@angular/material/table';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { MatSortModule } from '@angular/material/sort';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatRippleModule } from '@angular/material/core';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { I18nModule } from 'src/app/common/i18n/i18n.module';
import { PaginatorTexts } from 'src/app/common/i18n/paginator-texts';
import { TrackRoutingModule } from './track-routing.module';
import { TrackViewComponent } from './track-view/track-view.component';
import { TrackListComponent } from './track-list/track-list.component';
import { ContactListComponent } from './contact-list/contact-list.component';
import { ContactDetailComponent } from './contact-detail/contact-detail.component';
import { TrackTabsComponent } from './track-tabs/track-tabs.component';
import { InsightsComponent } from './insights/insights.component';
import { PrivacyComponent } from './privacy/privacy.component';



@NgModule({
  declarations: [
    TrackViewComponent,
    TrackListComponent,
    ContactListComponent,
    ContactDetailComponent,
    InsightsComponent,
    PrivacyComponent
  ],
  imports: [
    CommonModule,
    I18nModule,
    TrackTabsComponent,
    TrackRoutingModule,

    FormsModule,
    ReactiveFormsModule,
    
    // Material Modules
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatTooltipModule,
    MatRippleModule,
    MatChipsModule,
    MatProgressSpinnerModule
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }]
})
export class TrackModule { }
