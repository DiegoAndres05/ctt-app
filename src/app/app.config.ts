import {
  ApplicationConfig,
  ErrorHandler,
  LOCALE_ID,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { AppErrorHandler } from './core/error/error-handler';
import { sessionInterceptor } from './core/auth/interceptors/session.interceptor';
import { AppTitleStrategy } from './core/i18n/app-title.strategy';
import { APP_LOCALE } from './core/i18n/locale';
import { routes } from './app.routes';

/**
 * Root providers.
 *
 * Change detection is zoneless: Angular 22 applications are zoneless by default and the
 * workspace carries no `zone.js` dependency. Session state is therefore driven purely by
 * signals in `AuthService`.
 *
 * `withComponentInputBinding()` is what lets the login screen receive `returnUrl` and `reason`
 * from the query string as inputs.
 *
 * `LOCALE_ID` is Colombian Spanish (registered in `core/i18n/locale.ts`) so Angular pipes and
 * plurals format in Spanish; `AppTitleStrategy` names each browser tab after its route.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch(), withInterceptors([sessionInterceptor])),
    { provide: ErrorHandler, useClass: AppErrorHandler },
    { provide: LOCALE_ID, useValue: APP_LOCALE },
    { provide: TitleStrategy, useClass: AppTitleStrategy },
  ],
};
