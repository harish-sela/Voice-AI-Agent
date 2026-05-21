"use client"

import React, { useEffect, useMemo, useRef, useState } from 'react'
import MicrophoneButton from './MicrophoneButton'
import TranscriptPanel, { TranscriptItem } from './TranscriptPanel'
import AIResponsePanel, { AiResponseItem } from './AIResponsePanel'
import AppointmentCard from './AppointmentCard'
import LanguageSelector from './LanguageSelector'
import {
  AiResponsePayload,
  AudioChunkPayload,
  LatencyPayload,
  TranscriptUpdatePayload,
  VoiceSocket,
  createWS,
  sendWs,
} from '../services/ws'
import { audioSourceFromBase64 } from '../services/audio'
import { t } from '../services/i18n'

type ConnectionState = 'connecting' | 'connected' | 'disconnected' | 'error'

export default function VoiceAssistant() {
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting')
  const [transcript, setTranscript] = useState<TranscriptItem[]>([])
  const [responses, setResponses] = useState<AiResponseItem[]>([])
  const [latencies, setLatencies] = useState<LatencyPayload[]>([])
  const [lang, setLang] = useState('en')
  const [recording, setRecording] = useState(false)
  const [waitingForTranscript, setWaitingForTranscript] = useState(false)
  const [waitingForAi, setWaitingForAi] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const wsRef = useRef<VoiceSocket | null>(null)
  const seqRef = useRef(0)

  const sessionId = useMemo(() => {
    if (typeof window === 'undefined') return 'session-ssr'
    const existing = window.sessionStorage.getItem('voice-session-id')
    if (existing) return existing
    const next = crypto.randomUUID()
    window.sessionStorage.setItem('voice-session-id', next)
    return next
  }, [])

  useEffect(() => {
    const ws = createWS()
    wsRef.current = ws
    setConnectionState('connecting')

    ws.on('connect', () => {
      setConnectionState('connected')
      setError(null)
      sendWs(ws, 'init_session', {
        sessionId,
        patientId: 'browser-demo',
        language: lang,
      })
    })

    ws.on('disconnect', () => {
      setConnectionState('disconnected')
      setRecording(false)
    })

    ws.on('connect_error', () => {
      setConnectionState('error')
      setError('Socket connection failed.')
    })

    ws.on('transcript_update', (payload: TranscriptUpdatePayload) => {
      setWaitingForTranscript(false)
      setWaitingForAi(payload.isFinal)
      setTranscript((items) => upsertTranscript(items, payload))
    })

    ws.on('ai_response', (payload: AiResponsePayload) => {
      setWaitingForAi(false)
      setResponses((items) => [
        ...items,
        {
          id: `${payload.seq}-${Date.now()}`,
          text: payload.response,
          seq: payload.seq,
          audioSrc: payload.audioBase64
            ? audioSourceFromBase64(payload.audioBase64, payload.audioMimeType)
            : payload.audioUrl,
        },
      ])
    })

    ws.on('latency', (payload: LatencyPayload) => {
      setLatencies((items) => [...items.slice(-4), payload])
    })

    ws.on('error', (payload: { message?: string }) => {
      setError(payload.message ?? 'Voice service returned an error.')
    })

    return () => {
      ws.removeAllListeners()
      ws.close()
    }
  }, [lang, sessionId])

  function handleAudioChunk(chunk: { base64: string; mimeType: string; isFinal: boolean }) {
    const seq = ++seqRef.current
    const payload: AudioChunkPayload = {
      sessionId,
      chunk: chunk.base64,
      seq,
      timestamp: Date.now(),
      mimeType: chunk.mimeType,
      isFinal: chunk.isFinal,
    }

    const sent = sendWs(wsRef.current, 'audio_chunk', payload)
    if (!sent) {
      setError('WebSocket is not connected.')
      return
    }

    setWaitingForTranscript(true)
    setError(null)
  }

  const connected = connectionState === 'connected'

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">{t('assistant_title', lang)}</h3>
          <div className="flex items-center gap-3">
            <ConnectionBadge state={connectionState} />
            <LanguageSelector lang={lang} setLang={setLang} />
          </div>
        </div>

        <div className="mb-4 rounded-md border border-gray-200 bg-white p-3">
          <MicrophoneButton
            disabled={!connected}
            onChunk={handleAudioChunk}
            onRecordingChange={setRecording}
            onError={setError}
          />
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-gray-500">
            {waitingForTranscript ? <span>Transcribing audio...</span> : null}
            {waitingForAi ? <span>Generating AI response...</span> : null}
            {error ? <span className="text-red-600">{error}</span> : null}
          </div>
        </div>

        <TranscriptPanel transcripts={transcript} listening={recording || waitingForTranscript} />
      </div>

      <aside className="space-y-4">
        <AIResponsePanel responses={responses} thinking={waitingForAi} />
        <LatencyPanel latencies={latencies} />
        <AppointmentCard />
      </aside>
    </div>
  )
}

function upsertTranscript(items: TranscriptItem[], payload: TranscriptUpdatePayload): TranscriptItem[] {
  const next: TranscriptItem = {
    id: String(payload.seq),
    text: payload.transcript,
    isFinal: payload.isFinal,
    seq: payload.seq,
  }

  const index = items.findIndex((item) => item.seq === payload.seq)
  if (index === -1) return [...items, next]

  return items.map((item, itemIndex) => (itemIndex === index ? next : item))
}

function ConnectionBadge({ state }: { state: ConnectionState }) {
  const color =
    state === 'connected'
      ? 'bg-green-100 text-green-700'
      : state === 'connecting'
      ? 'bg-amber-100 text-amber-700'
      : 'bg-red-100 text-red-700'

  return <span className={`rounded px-2 py-1 text-xs font-medium ${color}`}>{state}</span>
}

function LatencyPanel({ latencies }: { latencies: LatencyPayload[] }) {
  return (
    <section>
      <h4 className="text-sm font-medium">Latency</h4>
      <div className="mt-2 space-y-2 rounded-md bg-white p-3">
        {latencies.length === 0 ? (
          <div className="text-sm text-gray-400">No latency events yet</div>
        ) : (
          latencies.map((latency, index) => (
            <div key={`${latency.event}-${index}`} className="flex items-center justify-between text-sm">
              <span className="text-gray-600">{latency.stage ?? latency.event}</span>
              <span className="font-medium text-gray-900">{Math.round(latency.ms)}ms</span>
            </div>
          ))
        )}
      </div>
    </section>
  )
}
