/** The app's own texts, set up as app/_layout.tsx does. */
import i18next from 'i18next';
import en from '../../../../locales/en.json';
import km from '../../../../locales/km.json';

export function texts(language: 'en' | 'km') {
  const i18n = i18next.createInstance();
  i18n.init({
    compatibilityJSON: 'v3',
    resources: { en: { translation: en }, km: { translation: km } },
    lng: language,
    fallbackLng: 'km',
    interpolation: { escapeValue: false },
    initImmediate: false,
  });
  return (key: string, options?: Record<string, unknown>): string => {
    const text = String(i18n.t(key, options));
    if (text === key) throw new Error(`no text for ${key}`);
    return text;
  };
}
