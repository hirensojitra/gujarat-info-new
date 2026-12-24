import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { TwoStepComponent } from './two-step.component';

@NgModule({
  declarations: [TwoStepComponent],
  imports: [
    CommonModule,
    FormsModule,
    RouterModule.forChild([
      { path: '', component: TwoStepComponent, data: { title: 'PostNew | Two-step sign-in', robots: 'noindex' } },
    ]),
  ],
})
export class TwoStepModule {}
