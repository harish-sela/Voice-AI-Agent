export type SupportedLanguage = 'en' | 'hi' | 'ta';

export const SUPPORTED_LANGUAGES: Record<SupportedLanguage, string> = {
  en: 'English',
  hi: 'Hindi',
  ta: 'Tamil',
};

export function getEnv(name: string, fallback: string): string {
  const value = process.env[name];
  return value === undefined || value === '' ? fallback : value;
}

export function getCorsOrigins(): string[] {
  return getEnv('CORS_ORIGIN', 'http://localhost:3000,http://127.0.0.1:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export const appConfig = {
  openAiModel: getEnv('OPENAI_MODEL', 'gpt-5.4-mini'),
  aiServiceUrl: getEnv('AI_SERVICE_URL', 'http://127.0.0.1:8088'),
  appointmentSlotMinutes: Number(getEnv('APPOINTMENT_SLOT_MINUTES', '30')),
  workdayStartHour: Number(getEnv('WORKDAY_START_HOUR', '9')),
  workdayEndHour: Number(getEnv('WORKDAY_END_HOUR', '17')),
};
