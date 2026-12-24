import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { StopContactComponent } from './stop-contact.component';

@NgModule({
  declarations: [StopContactComponent],
  imports: [
    CommonModule,
    FormsModule,
    RouterModule.forChild([
      {
        path: '',
        component: StopContactComponent,
        data: {
          title: 'સંપર્ક બંધ કરો | PostNew',
          description: 'PostNew પોસ્ટર અંગે તમારા મોબાઇલ નંબર પર સંપર્ક બંધ કરાવો.',
          robots: 'noindex, follow',
        },
      },
    ]),
  ],
})
export class StopContactModule {}
