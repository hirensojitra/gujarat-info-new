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
import { DelimitationManagerComponent } from './delimitation-manager/delimitation-manager.component';
import { MigrationDashboardComponent } from './migration-dashboard/migration-dashboard.component';

// Material Imports
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatChipsModule } from '@angular/material/chips';
import { MatRippleModule } from '@angular/material/core';

@NgModule({
  declarations: [
    PartyManagerComponent,
    CandidateManagerComponent,
    CandidateDetailComponent,
    OrganizationManagerComponent,
    ElectionPosterHubComponent,
    OrgPosterDetailComponent,
    DelimitationManagerComponent,
    MigrationDashboardComponent,
  ],
  imports: [
    CommonModule,
    RouterModule,
    ElectionRoutingModule,
    SharedModule,
    FormsModule,
    ReactiveFormsModule,
    
    // Material Modules
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatTooltipModule,
    MatChipsModule,
    MatRippleModule,
  ]
})
export class ElectionModule { }

