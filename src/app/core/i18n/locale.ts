import { registerLocaleData } from '@angular/common';
import localeEsCo from '@angular/common/locales/es-CO';

/** The panel and its public pages speak Colombian Spanish (dates, numbers, plurals). */
export const APP_LOCALE = 'es-CO';

registerLocaleData(localeEsCo, APP_LOCALE);
