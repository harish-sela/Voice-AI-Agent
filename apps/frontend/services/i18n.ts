const dict: Record<string, Record<string, string>> = {
  en: { assistant_title: 'Voice Assistant' },
  hi: { assistant_title: 'वॉइस असिस्टेंट' },
  ta: { assistant_title: 'குரல் உதவியாளர்' },
}

export function t(key: string, lang = 'en') {
  return dict[lang]?.[key] ?? dict['en'][key] ?? key
}
