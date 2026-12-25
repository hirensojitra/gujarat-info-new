import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { AboutUsRoutingModule } from './about-us-routing.module';
import { AboutUsComponent } from './about-us.component';
import { I18nModule } from 'src/app/common/i18n/i18n.module';


@NgModule({
  declarations: [
    AboutUsComponent
  ],
  imports: [I18nModule, 
    CommonModule,
    AboutUsRoutingModule
  ]
})
export class AboutUsModule { }
