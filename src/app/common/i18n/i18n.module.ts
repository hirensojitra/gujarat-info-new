import { NgModule } from '@angular/core';
import { LanguageSwitchComponent } from './language-switch.component';
import { DayPipe } from './day.pipe';
import { TPipe } from './t.pipe';

/** The `t` and `day` pipes and the language button, for pages that belong to a module. */
@NgModule({ imports: [TPipe, DayPipe, LanguageSwitchComponent], exports: [TPipe, DayPipe, LanguageSwitchComponent] })
export class I18nModule {}
