import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { SettingsRoutingModule } from './settings-routing.module';
import { SettingsComponent } from './settings.component';
import { I18nModule } from 'src/app/common/i18n/i18n.module';

@NgModule({
  declarations: [SettingsComponent],
  imports: [I18nModule, CommonModule, SettingsRoutingModule],
})
export class SettingsModule {}
