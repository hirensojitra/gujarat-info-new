import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, InjectionToken, PLATFORM_ID, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { DEFAULT_LANGUAGE, HOME_STATE, LANGUAGE_COOKIE, STATE_COOKIE, wantedLanguage, wantedState } from './languages';

/** English text → the same text in one language. */
export type Texts = Record<string, string>;
export type TextValues = Record<string, string | number>;

/** The visitor's language, given by the web server, which reads it from the request. */
export const REQUEST_LANGUAGE = new InjectionToken<string>('REQUEST_LANGUAGE');
/** The same for the code of their state. */
export const REQUEST_STATE = new InjectionToken<string>('REQUEST_STATE');

/** Loaded only when that language is chosen. English is what the pages are written in. */
const TEXTS: Record<string, () => Promise<{ default: Texts }>> = {
  gu: () => import('./texts.gu'),
  hi: () => import('./texts.hi'),
};

/**
 * The language of the app. Pages hold the English text and pass it through the
 * `t` pipe (or `t()` here); a text without a translation shows in English.
 *
 *   {{ 'Try again' | t }}
 *   {{ '{n} poster|{n} posters' | t: { n: total } }}   one | many
 */
@Injectable({ providedIn: 'root' })
export class I18n {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly requested = inject(REQUEST_LANGUAGE, { optional: true });
  private readonly requestedState = inject(REQUEST_STATE, { optional: true });
  private readonly texts = signal<Texts>({});

  readonly lang = signal(DEFAULT_LANGUAGE);
  /** The code of the state the visitor chose, such as GJ. */
  readonly state = signal(HOME_STATE);
  /** After the language was changed by the visitor. */
  readonly changed = new Subject<void>();

  /** Before the first page shows, so it shows in the right language at once. */
  async start(): Promise<void> {
    if (!this.isBrowser) {
      this.state.set(this.requestedState || HOME_STATE);
      return this.show(this.requested || DEFAULT_LANGUAGE);
    }
    const address = new URL(window.location.href);
    const inLink = address.searchParams.get('lang');
    this.state.set(wantedState(this.document.cookie));
    const lang = wantedLanguage(this.document.cookie, inLink);
    if (inLink !== null) {
      // The choice is remembered, so the address no longer needs to say it.
      if (lang === inLink) this.remember(LANGUAGE_COOKIE, lang);
      address.searchParams.delete('lang');
      window.history.replaceState(window.history.state, '', address.pathname + address.search + address.hash);
    }
    await this.show(lang);
  }

  /** Change the language and remember it. */
  async use(lang: string): Promise<void> {
    this.remember(LANGUAGE_COOKIE, lang);
    await this.show(lang);
    this.changed.next();
  }

  useState(code: string): void {
    this.state.set(code);
    this.remember(STATE_COOKIE, code);
  }

  t(text: string, values?: TextValues): string {
    let out = this.texts()[text] ?? text;
    if (!values) return out;
    const forms = out.split('|');
    if (forms.length > 1) out = values['n'] === 1 ? forms[0] : forms[1];
    return out.replace(/\{(\w+)\}/g, (_, name) => {
      const value = values[name] ?? '';
      return typeof value === 'number' ? value.toLocaleString('en-IN') : value;
    });
  }

  /** For links people send each other: opens in this language for someone who has not chosen one. */
  inLink(url: string): string {
    return this.lang() === DEFAULT_LANGUAGE ? url : `${url}${url.includes('?') ? '&' : '?'}lang=${this.lang()}`;
  }

  private async show(lang: string): Promise<void> {
    try {
      this.texts.set(TEXTS[lang] ? (await TEXTS[lang]()).default : {});
      this.lang.set(lang);
    } catch {
      // The texts did not load (no internet): stay in the language on screen.
      return;
    }
    this.document.documentElement.lang = lang;
  }

  private remember(name: string, value: string): void {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    this.document.cookie = `${name}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  }
}
