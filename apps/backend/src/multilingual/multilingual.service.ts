import { Injectable } from '@nestjs/common';

const MESSAGES: Record<string, Record<string, string>> = {
  en: { welcome: 'Welcome' },
  hi: { welcome: 'स्वागत हे' },
  ta: { welcome: 'வரவேற்கிறோம்' },
};

@Injectable()
export class MultilingualService {
  translate(key: string, lang = 'en') {
    return MESSAGES[lang]?.[key] ?? MESSAGES['en'][key] ?? key;
  }
}
