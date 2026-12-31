import { translate } from '@/lib/translate';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

type Lang = 'en' | 'hi' | 'kn';

interface LanguageContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
  /** Translate an English sentence (looked up in i18nExtra). Not listed = shown in English. */
  tx: (english: string) => string;
}

// eslint-disable-next-line react-refresh/only-export-components
export const LANGS: { code: Lang; label: string; short: string }[] = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'hi', label: 'हिन्दी', short: 'हिं' },
  { code: 'kn', label: 'ಕನ್ನಡ', short: 'ಕನ್' },
];

const translations: Record<string, Record<Lang, string>> = {
  'nav.home': { en: 'Home', hi: 'होम', kn: 'ಮುಖಪುಟ' },
  'nav.jobs': { en: 'Jobs', hi: 'नौकरियां', kn: 'ಉದ್ಯೋಗಗಳು' },
  'nav.courses': { en: 'Courses', hi: 'पाठ्यक्रम', kn: 'ಕೋರ್ಸ್‌ಗಳು' },
  'nav.schemes': { en: 'Schemes', hi: 'योजनाएं', kn: 'ಯೋಜನೆಗಳು' },
  'nav.companies': { en: 'Companies', hi: 'कंपनियां', kn: 'ಕಂಪನಿಗಳು' },
  'nav.about': { en: 'About', hi: 'हमारे बारे में', kn: 'ನಮ್ಮ ಬಗ್ಗೆ' },
  'nav.login': { en: 'Login', hi: 'लॉगिन', kn: 'ಲಾಗಿನ್' },
  'nav.register': { en: 'Register', hi: 'रजिस्टर', kn: 'ನೋಂದಣಿ' },
  'nav.dashboard': { en: 'Dashboard', hi: 'डैशबोर्ड', kn: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' },
  'nav.logout': { en: 'Logout', hi: 'लॉगआउट', kn: 'ಲಾಗ್‌ಔಟ್' },
  'hero.title': { en: 'Find Skills. Find Jobs. Build Your Future.', hi: 'कौशल पाएं। नौकरी पाएं। अपना भविष्य बनाएं।', kn: 'ಕೌಶಲ್ಯ ಕಲಿಯಿರಿ. ಉದ್ಯೋಗ ಪಡೆಯಿರಿ. ನಿಮ್ಮ ಭವಿಷ್ಯ ರೂಪಿಸಿ.' },
  'hero.subtitle': {
    en: 'Discover skill training courses, job openings, and government schemes in your area — all in one place.',
    hi: 'अपने क्षेत्र में कौशल प्रशिक्षण पाठ्यक्रम, नौकरी विज्ञापन और सरकारी योजनाएं खोजें — सब एक जगह।', kn: 'ನಿಮ್ಮ ಪ್ರದೇಶದ ಕೌಶಲ್ಯ ತರಬೇತಿ ಕೋರ್ಸ್‌ಗಳು, ಉದ್ಯೋಗ ಅವಕಾಶಗಳು ಮತ್ತು ಸರ್ಕಾರಿ ಯೋಜನೆಗಳನ್ನು ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ ಕಂಡುಕೊಳ್ಳಿ.'
  },
  'hero.search': { en: 'Search', hi: 'खोजें', kn: 'ಹುಡುಕಿ' },
  'hero.skillPlaceholder': { en: 'Skill (e.g., Electrician)', hi: 'कौशल (जैसे, इलेक्ट्रीशियन)', kn: 'ಕೌಶಲ್ಯ (ಉದಾ., ಎಲೆಕ್ಟ್ರೀಷಿಯನ್)' },
  'hero.cityPlaceholder': { en: 'City (e.g., Moodbidri)', hi: 'शहर (जैसे, मूडबिद्री)', kn: 'ಊರು (ಉದಾ., ಮೂಡಬಿದಿರೆ)' },
  'jobs.title': { en: 'Job Openings', hi: 'नौकरी विज्ञापन', kn: 'ಉದ್ಯೋಗ ಅವಕಾಶಗಳು' },
  'courses.title': { en: 'Training Courses', hi: 'प्रशिक्षण पाठ्यक्रम', kn: 'ತರಬೇತಿ ಕೋರ್ಸ್‌ಗಳು' },
  'schemes.title': { en: 'Government Schemes', hi: 'सरकारी योजनाएं', kn: 'ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು' },
  'companies.title': { en: 'Hiring Companies', hi: 'भर्ती करने वाली कंपनियां', kn: 'ನೇಮಕ ಮಾಡುವ ಕಂಪನಿಗಳು' },
  'common.apply': { en: 'Apply Now', hi: 'अभी आवेदन करें', kn: 'ಈಗಲೇ ಅರ್ಜಿ ಹಾಕಿ' },
  'common.viewDetails': { en: 'View Details', hi: 'विवरण देखें', kn: 'ವಿವರ ನೋಡಿ' },
  'common.loading': { en: 'Loading...', hi: 'लोड हो रहा है...', kn: 'ಲೋಡ್ ಆಗುತ್ತಿದೆ...' },
  'common.noResults': { en: 'No results found', hi: 'कोई परिणाम नहीं मिला', kn: 'ಯಾವುದೇ ಫಲಿತಾಂಶ ಸಿಗಲಿಲ್ಲ' },
  'common.save': { en: 'Save', hi: 'सहेजें', kn: 'ಉಳಿಸಿ' },
  'common.cancel': { en: 'Cancel', hi: 'रद्द करें', kn: 'ರದ್ದುಮಾಡಿ' },
};

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => { const v = localStorage.getItem('lang'); return v === 'hi' || v === 'kn' ? v : 'en'; });
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const t = (key: string) => translations[key]?.[lang] ?? key;
  const tx = (english: string) => translate(english, lang);

  const handleSetLang = (l: Lang) => {
    setLang(l);
    localStorage.setItem('lang', l);
    document.documentElement.lang = l;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang: handleSetLang, t, tx }}>
      {children}
    </LanguageContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLang must be used within LanguageProvider');
  return ctx;
}
