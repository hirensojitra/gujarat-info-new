import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { StopContactComponent } from './stop-contact.component';
import { I18nModule } from 'src/app/common/i18n/i18n.module';

@NgModule({
  declarations: [StopContactComponent],
  imports: [I18nModule, 
    CommonModule,
    FormsModule,
    RouterModule.forChild([
      {
        path: '',
        component: StopContactComponent,
        data: {
          title: 'Stop contact | PostNew',
          description: 'Stop PostNew from contacting your mobile number about posters.',
          robots: 'noindex, follow',
        },
      },
    ]),
  ],
})
export class StopContactModule {}
