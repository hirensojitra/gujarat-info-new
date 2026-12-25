import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AdminHeaderComponent } from './admin-header.component';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { AngularBootstrapSidebar } from 'projects/angular-bootstrap-sidebar/src/public-api';
import { I18nModule } from 'src/app/common/i18n/i18n.module';

@NgModule({
  declarations: [AdminHeaderComponent],
  imports: [I18nModule, CommonModule, RouterModule, SharedModule, AngularBootstrapSidebar],
  exports: [AdminHeaderComponent],
})
export class AdminHeaderModule {}
