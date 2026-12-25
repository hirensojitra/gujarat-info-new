// src/app/app.module.ts
import { APP_INITIALIZER, NgModule, inject } from '@angular/core';
import {
  BrowserModule,
  provideClientHydration,
} from '@angular/platform-browser';
import createUploadLink from 'apollo-upload-client/createUploadLink.mjs';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { LayoutModule } from './layout/layout.module';

import {
  HTTP_INTERCEPTORS,
  HttpClientModule,
  provideHttpClient,
  withFetch,
  withInterceptors,
} from '@angular/common/http';
import { authTokenInterceptor } from './common/interceptor/auth-token.interceptor';

import { LoaderModule } from './common/component/loader/loader.module';
import { ToastModule } from './common/component/toast/toast.module';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { HttpLoaderInterceptor } from './common/interceptor/http-loader.interceptor';

import { provideApollo } from 'apollo-angular';
import { ApolloLink, InMemoryCache } from '@apollo/client/core';
import { environment } from '../environments/environment';
import { CookieService } from 'ngx-cookie-service';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { AuthGuard } from './common/guards/auth.guard';

import { I18n } from './common/i18n/i18n.service';
import { ConfirmDialogComponent } from './common/component/confirm-dialog/confirm-dialog.component';
@NgModule({
  declarations: [AppComponent],
  imports: [
    BrowserModule,
    AppRoutingModule,
    LayoutModule,
    HttpClientModule,
    LoaderModule,
    ToastModule,
    ConfirmDialogComponent,
    BrowserAnimationsModule
  ],
  providers: [
    provideClientHydration(),
    provideHttpClient(withFetch(), withInterceptors([authTokenInterceptor])),

    AuthGuard,
    { provide: APP_INITIALIZER, useFactory: (i18n: I18n) => () => i18n.start(), deps: [I18n], multi: true },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: HttpLoaderInterceptor,
      multi: true,
    },
    CookieService,
    // ─── Apollo GraphQL Setup ──────────────────────────────────────────
    provideApollo(() => {
      const cookieService = inject(CookieService);
      // The session is the server's HttpOnly cookie (sent because of
      // credentials: 'include' below). X-Session-Cookie tells the server this
      // page doesn't want sign-in tokens in answers. The older readable
      // `token` cookie is still sent until the session check moves it over.
      const authLink = new ApolloLink((operation, forward) => {
        const legacy = cookieService.get('token');
        operation.setContext(({ headers = {} }: { headers?: Record<string, string> }) => ({
          headers: {
            ...headers,
            'X-Session-Cookie': '1',
            ...(legacy && !headers['Authorization'] ? { Authorization: `Bearer ${legacy}` } : {}),
          },
        }));
        return forward(operation);
      });

      const uploadLink = createUploadLink({
        uri: `${environment.GraphApi}/graphql`,
        credentials: 'include',
      }) as ApolloLink;

      return {
        link: authLink.concat(uploadLink),
        cache: new InMemoryCache(),
        connectToDevTools: false,
      };
    }),
    provideAnimationsAsync(),

    // ───────────────────────────────────────────────────────────────────
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
