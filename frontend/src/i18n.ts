import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import mr from './locales/mr/translation.json';
import en from './locales/en/translation.json';
import hi from './locales/hi/translation.json';
let saved: string | null = null;
try { saved = localStorage.getItem('lang'); } catch { /* storage blocked */ }
i18n.on('languageChanged', l => {
  document.documentElement.lang = l;
  try { localStorage.setItem('lang', l); } catch { /* storage blocked */ }
});
i18n.use(initReactI18next).init({
  lng: saved ?? 'mr', fallbackLng: 'mr', interpolation: { escapeValue: false },
  resources: { mr: { translation: mr }, en: { translation: en }, hi: { translation: hi } },
});
export default i18n;
