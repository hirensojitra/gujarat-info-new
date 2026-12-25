import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { TrackViewComponent } from './track-view/track-view.component';
import { TrackListComponent } from './track-list/track-list.component';
import { ContactListComponent } from './contact-list/contact-list.component';
import { ContactDetailComponent } from './contact-detail/contact-detail.component';
import { InsightsComponent } from './insights/insights.component';
import { PrivacyComponent } from './privacy/privacy.component';

const routes: Routes = [
  {
    path: '',
    component: TrackListComponent,
    data: { title: 'Tracking' },
  },
  {
    path: 'privacy',
    component: PrivacyComponent,
    data: { title: 'Privacy and data' },
  },
  {
    path: 'insights',
    component: InsightsComponent,
    data: { title: 'Insights' },
  },
  {
    path: 'contacts',
    component: ContactListComponent,
    data: { title: 'Contacts' },
  },
  {
    path: 'contacts/:id',
    component: ContactDetailComponent,
    data: { title: 'Contact' },
    canDeactivate: [(c: ContactDetailComponent) => c.canLeave()],
  },
  {
    path: ':imgParam',
    component: TrackViewComponent,
    data: { title: 'Tracking' },
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class TrackRoutingModule { }
