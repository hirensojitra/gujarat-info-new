import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DataDeletionInstructionsComponent } from './data-deletion-instructions.component';

const routes: Routes = [{
  path: '',
  component: DataDeletionInstructionsComponent,
  data: {
    title: 'Delete your data | PostNew',
    description: 'How to have your mobile number, poster forms and account deleted from PostNew.',
    robots: 'index, follow',
    canonical: 'https://www.postnew.in/data-deletion-instructions',
  }
}];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class DataDeletionInstructionsRoutingModule { }
