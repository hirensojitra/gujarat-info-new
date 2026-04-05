import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PartyManagerComponent } from './party-manager/party-manager.component';
import { CandidateManagerComponent } from './candidate-manager/candidate-manager.component';
import { CandidateDetailComponent } from './candidate-manager/candidate-detail/candidate-detail.component';
import { OrganizationManagerComponent } from './organization-manager/organization-manager.component';
import { ElectionPosterHubComponent } from './election-poster-hub/election-poster-hub.component';
import { OrgPosterDetailComponent } from './election-poster-hub/org-poster-detail/org-poster-detail.component';

const routes: Routes = [
  { path: 'parties',       component: PartyManagerComponent },
  { path: 'organizations', component: OrganizationManagerComponent },

  // Candidate — list + detail split
  { path: 'candidates',     component: CandidateManagerComponent },
  { path: 'candidates/new', component: CandidateDetailComponent },
  { path: 'candidates/:id', component: CandidateDetailComponent },

  // Poster Hub — list + org-detail split
  { path: 'poster-hub',          component: ElectionPosterHubComponent },
  { path: 'poster-hub/:orgId',   component: OrgPosterDetailComponent },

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
