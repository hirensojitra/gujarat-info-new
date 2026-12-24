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
          title: 'Stop contact | PostNew',
          description: 'Ask PostNew not to contact your mobile number about posters again.',
          robots: 'noindex, follow',
        },
      },
    ]),
  ],
})
export class StopContactModule {}
