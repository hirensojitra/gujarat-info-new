import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

import { ElectionRoutingModule } from './election-routing.module';
import { SharedModule } from 'src/app/common/shared/shared.module';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { PartyManagerComponent } from './party-manager/party-manager.component';
import { CandidateManagerComponent } from './candidate-manager/candidate-manager.component';
import { CandidateDetailComponent } from './candidate-manager/candidate-detail/candidate-detail.component';
import { OrganizationManagerComponent } from './organization-manager/organization-manager.component';
import { ElectionPosterHubComponent } from './election-poster-hub/election-poster-hub.component';
import { OrgPosterDetailComponent } from './election-poster-hub/org-poster-detail/org-poster-detail.component';

@NgModule({
  declarations: [
    PartyManagerComponent,
    CandidateManagerComponent,
    CandidateDetailComponent,
    OrganizationManagerComponent,
    ElectionPosterHubComponent,
    OrgPosterDetailComponent,
  ],
  imports: [
    CommonModule,
    RouterModule,
    ElectionRoutingModule,
    SharedModule,
    FormsModule,
    ReactiveFormsModule,
  ]
})
export class ElectionModule { }
