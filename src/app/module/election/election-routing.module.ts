import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PartyManagerComponent } from './party-manager/party-manager.component';
import { CandidateManagerComponent } from './candidate-manager/candidate-manager.component';
import { CandidateDetailComponent } from './candidate-manager/candidate-detail/candidate-detail.component';
import { OrganizationManagerComponent } from './organization-manager/organization-manager.component';
import { ElectionPosterHubComponent } from './election-poster-hub/election-poster-hub.component';
import { OrgPosterDetailComponent } from './election-poster-hub/org-poster-detail/org-poster-detail.component';
import { DelimitationManagerComponent } from './delimitation-manager/delimitation-manager.component';
import { MigrationDashboardComponent } from './migration-dashboard/migration-dashboard.component';

const routes: Routes = [
  { path: 'parties',       component: PartyManagerComponent, data: { title: 'Parties · Election | PostNew' } },
  { path: 'organizations', component: OrganizationManagerComponent, data: { title: 'Organizations · Election | PostNew' } },

  // Candidate — list + detail split
  { path: 'candidates',     component: CandidateManagerComponent, data: { title: 'Candidates · Election | PostNew' } },
  { path: 'candidates/new', component: CandidateDetailComponent, data: { title: 'New candidate · Election | PostNew' } },
  { path: 'candidates/:id', component: CandidateDetailComponent, data: { title: 'Candidate profile · Election | PostNew' } },

  // Poster Hub — list + org-detail split
  { path: 'poster-hub',          component: ElectionPosterHubComponent, data: { title: 'Poster hub · Election | PostNew' } },
  { path: 'poster-hub/:orgId',   component: OrgPosterDetailComponent, data: { title: 'Organization posters · Election | PostNew' } },

  // Delimitation Manager
  { path: 'delimitation', component: DelimitationManagerComponent, data: { title: 'Delimitation · Election | PostNew' } },

  // Migration Dashboard (one-time admin utility)
  { path: 'migration', component: MigrationDashboardComponent, data: { title: 'Migration · Election | PostNew' } },

  // Template editor (lazy) — unchanged
  {
    path: 'template-editor',
    loadChildren: () =>
      import('./template-editor/template-editor.module').then(m => m.TemplateEditorModule)
  },

  { path: '', redirectTo: 'candidates', pathMatch: 'full' }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ElectionRoutingModule { }

