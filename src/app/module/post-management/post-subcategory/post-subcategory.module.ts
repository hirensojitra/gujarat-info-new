import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { PostSubcategoryRoutingModule } from './post-subcategory-routing.module';
import { PostSubcategoryComponent } from './post-subcategory.component';
import { SharedModule } from 'src/app/common/shared/shared.module';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { I18nModule } from 'src/app/common/i18n/i18n.module';


@NgModule({
  declarations: [
    PostSubcategoryComponent
  ],
  imports: [
      I18nModule,
      CommonModule,
      PostSubcategoryRoutingModule,
      SharedModule,
      ReactiveFormsModule,
      FormsModule
    ]
})
export class PostSubcategoryModule { }
