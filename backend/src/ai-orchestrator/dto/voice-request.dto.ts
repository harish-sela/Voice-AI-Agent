import { SupportedLanguage } from '../../config/app-config';

export interface PatientContextDto {
  patientId: string;
  patientName?: string;
  phoneNumber?: string;
  preferredDoctorId?: string;
}

export interface VoiceTranscriptRequestDto {
  sessionId: string;
  transcript: string;
  language?: SupportedLanguage;
  patient: PatientContextDto;
}

export interface VoiceAudioRequestDto {
  sessionId: string;
  audioBase64: string;
  fileName?: string;
  contentType?: string;
  language?: SupportedLanguage;
  patient: PatientContextDto;
}

export interface TranscriptionRequestDto {
  audioBase64: string;
  fileName?: string;
  contentType?: string;
  language?: SupportedLanguage;
}

export interface LanguageDetectionRequestDto {
  text: string;
  fallbackLanguage?: SupportedLanguage;
  minConfidence?: number;
}
