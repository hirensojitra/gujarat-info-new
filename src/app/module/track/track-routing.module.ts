import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { TrackViewComponent } from './track-view/track-view.component';
import { TrackListComponent } from './track-list/track-list.component';

const routes: Routes = [
  {
    path: '',
    component: TrackListComponent,
  },
  {
    path: ':imgParam',
    component: TrackViewComponent,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class TrackRoutingModule { }
