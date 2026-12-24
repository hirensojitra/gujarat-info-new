import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DataDeletionInstructionsComponent } from './data-deletion-instructions.component';

const routes: Routes = [{
  path: '',
  component: DataDeletionInstructionsComponent,
  data: {
    title: 'તમારી માહિતી કાઢી નખાવો (Data Deletion) | PostNew',
    description: 'PostNew પરથી તમારો મોબાઇલ નંબર, પોસ્ટર ફોર્મ અને એકાઉન્ટ કેવી રીતે કઢાવવાં.',
    robots: 'index, follow',
    canonical: 'https://www.postnew.in/data-deletion-instructions',
  }
}];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class DataDeletionInstructionsRoutingModule { }
