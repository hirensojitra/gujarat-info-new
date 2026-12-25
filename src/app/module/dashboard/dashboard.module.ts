import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

import { DashboardRoutingModule } from './dashboard-routing.module';
import { DashboardComponent } from './dashboard.component';
import { I18nModule } from 'src/app/common/i18n/i18n.module';

@NgModule({
  declarations: [DashboardComponent],
  imports: [I18nModule, CommonModule, RouterModule, DashboardRoutingModule],
})
export class DashboardModule {}
