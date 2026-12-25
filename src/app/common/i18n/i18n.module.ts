import { NgModule } from '@angular/core';
import { LanguageSwitchComponent } from './language-switch.component';
import { TPipe } from './t.pipe';

/** The `t` pipe and the language button, for pages that belong to a module. */
@NgModule({ imports: [TPipe, LanguageSwitchComponent], exports: [TPipe, LanguageSwitchComponent] })
export class I18nModule {}
