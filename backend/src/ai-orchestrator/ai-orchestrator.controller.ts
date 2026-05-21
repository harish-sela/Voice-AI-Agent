import { Body, Controller, Post } from '@nestjs/common';
import { AiOrchestratorService } from './ai-orchestrator.service';
import type {
  LanguageDetectionRequestDto,
  TranscriptionRequestDto,
  VoiceAudioRequestDto,
  VoiceTranscriptRequestDto,
} from './dto/voice-request.dto';

@Controller('ai')
export class AiOrchestratorController {
  constructor(private readonly orchestrator: AiOrchestratorService) {}

  @Post('transcript')
  handleTranscript(@Body() request: VoiceTranscriptRequestDto) {
    return this.orchestrator.handleTranscript(request);
  }

  @Post('audio')
  handleAudio(@Body() request: VoiceAudioRequestDto) {
    return this.orchestrator.handleAudio(request);
  }

  @Post('transcription')
  transcribe(@Body() request: TranscriptionRequestDto) {
    return this.orchestrator.transcribe(request);
  }

  @Post('language-detection')
  detectLanguage(@Body() request: LanguageDetectionRequestDto) {
    return this.orchestrator.detectLanguage(request);
  }
}
