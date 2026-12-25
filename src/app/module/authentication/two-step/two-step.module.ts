import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { TwoStepComponent } from './two-step.component';
import { I18nModule } from 'src/app/common/i18n/i18n.module';

@NgModule({
  declarations: [TwoStepComponent],
  imports: [I18nModule, 
    CommonModule,
    FormsModule,
    RouterModule.forChild([
      { path: '', component: TwoStepComponent, data: { title: 'Sign in | PostNew', robots: 'noindex' } },
    ]),
  ],
})
export class TwoStepModule {}
