import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { TrackRoutingModule } from './track-routing.module';
import { TrackViewComponent } from './track-view/track-view.component';
import { TrackListComponent } from './track-list/track-list.component';
import { PageSidebarModule } from 'src/app/common/component/page-sidebar/page-sidebar.module';


@NgModule({
  declarations: [
    TrackViewComponent,
    TrackListComponent
  ],
  imports: [
    CommonModule,
    TrackRoutingModule,
    PageSidebarModule
  ]
})
export class TrackModule { }
