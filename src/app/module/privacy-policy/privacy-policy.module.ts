import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

import { PrivacyPolicyRoutingModule } from './privacy-policy-routing.module';
import { PrivacyPolicyComponent } from './privacy-policy.component';
import { I18nModule } from 'src/app/common/i18n/i18n.module';


@NgModule({
  declarations: [
    PrivacyPolicyComponent
  ],
  imports: [I18nModule, 
    CommonModule,
    RouterModule,
    PrivacyPolicyRoutingModule
  ]
})
export class PrivacyPolicyModule { }
