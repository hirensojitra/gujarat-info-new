/** Languages the app itself is written in. A state may use more; those come as their texts are ready. */
export interface AppLanguage {
  code: string;
  local_name: string;
}

export const LANGUAGES: AppLanguage[] = [
  { code: 'en', local_name: 'English' },
  { code: 'gu', local_name: 'ગુજરાતી' },
  { code: 'hi', local_name: 'हिन्दी' },
];

export const DEFAULT_LANGUAGE = 'en';
export const LANGUAGE_COOKIE = 'pn_lang';
export const STATE_COOKIE = 'pn_state';

export function cookieValue(cookies: string | undefined, name: string): string {
  return new RegExp(`(?:^|;\\s*)${name}=([^;]*)`).exec(cookies || '')?.[1] || '';
}

/** The visitor's own choice, else the language named in the link (?lang=gu), else English. */
export function wantedLanguage(cookies: string | undefined, inLink: unknown): string {
  const known = (code: unknown) => LANGUAGES.some((lang) => lang.code === code);
  const chosen = cookieValue(cookies, LANGUAGE_COOKIE);
  if (known(chosen)) return chosen;
  return known(inLink) ? (inLink as string) : DEFAULT_LANGUAGE;
}
