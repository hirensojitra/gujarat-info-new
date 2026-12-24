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
  },
  {
    path: 'privacy',
    component: PrivacyComponent,
    title: 'Privacy and data',
  },
  {
    path: 'insights',
    component: InsightsComponent,
    title: 'Insights',
  },
  {
    path: 'contacts',
    component: ContactListComponent,
    title: 'Contacts',
  },
  {
    path: 'contacts/:id',
    component: ContactDetailComponent,
    title: 'Contact',
    canDeactivate: [(c: ContactDetailComponent) => c.canLeave()],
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
