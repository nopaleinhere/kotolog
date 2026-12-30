import flagAr from '../../assets/flags/flag-ar.png';
import flagDe from '../../assets/flags/flag-de.png';
import flagEn from '../../assets/flags/flag-en.png';
import flagEs from '../../assets/flags/flag-es.png';
import flagFr from '../../assets/flags/flag-fr.png';
import flagJa from '../../assets/flags/flag-ja.png';
import flagKo from '../../assets/flags/flag-ko.png';
import flagZh from '../../assets/flags/flag-zh.png';
import type { LanguageCode, LanguageMeta } from '../types/immersion';
import { STRINGS } from '../locales';

export const DEFAULT_LANGUAGE: LanguageCode = 'ja';

export const LANGUAGES: readonly LanguageMeta[] = [
  {
    id: 'ja',
    get label() { return STRINGS.common.languages.ja; },
    flag: flagJa,
    nativeLabel: '日本語',
    color: '#38BDF8',
    softBg: 'rgba(56, 189, 248, 0.16)',
  },
  {
    id: 'en',
    get label() { return STRINGS.common.languages.en; },
    flag: flagEn,
    nativeLabel: 'English',
    color: '#60A5FA',
    softBg: 'rgba(96, 165, 250, 0.16)',
  },
  {
    id: 'ko',
    get label() { return STRINGS.common.languages.ko; },
    flag: flagKo,
    nativeLabel: '한국어',
    color: '#A78BFA',
    softBg: 'rgba(167, 139, 250, 0.16)',
  },
  {
    id: 'zh',
    get label() { return STRINGS.common.languages.zh; },
    flag: flagZh,
    nativeLabel: '中文',
    color: '#F87171',
    softBg: 'rgba(248, 113, 113, 0.16)',
  },
  {
    id: 'es',
    get label() { return STRINGS.common.languages.es; },
    flag: flagEs,
    nativeLabel: 'Español',
    color: '#FBBF24',
    softBg: 'rgba(251, 191, 36, 0.16)',
  },
  {
    id: 'de',
    get label() { return STRINGS.common.languages.de; },
    flag: flagDe,
    nativeLabel: 'Deutsch',
    color: '#34D399',
    softBg: 'rgba(52, 211, 153, 0.16)',
  },
  {
    id: 'fr',
    get label() { return STRINGS.common.languages.fr; },
    flag: flagFr,
    nativeLabel: 'Français',
    color: '#F472B6',
    softBg: 'rgba(244, 114, 182, 0.16)',
  },
  {
    id: 'ar',
    get label() { return STRINGS.common.languages.ar; },
    flag: flagAr,
    nativeLabel: 'العربية',
    color: '#2DD4BF',
    softBg: 'rgba(45, 212, 191, 0.16)',
  },
] as const;

export const LANGUAGE_MAP: Record<LanguageCode, LanguageMeta> = {
  ja: LANGUAGES[0],
  en: LANGUAGES[1],
  ko: LANGUAGES[2],
  zh: LANGUAGES[3],
  es: LANGUAGES[4],
  de: LANGUAGES[5],
  fr: LANGUAGES[6],
  ar: LANGUAGES[7],
};
