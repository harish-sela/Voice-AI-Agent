"use client"

import React, { useRef, useState } from 'react'
import { blobToBase64, pickSupportedMimeType } from '../services/audio'

interface MicrophoneButtonProps {
  disabled?: boolean
  onChunk: (chunk: { base64: string; mimeType: string; isFinal: boolean }) => void
  onRecordingChange?: (recording: boolean) => void
  onPermissionChange?: (state: PermissionState | 'unsupported') => void
  onError?: (message: string) => void
}

export default function MicrophoneButton({
  disabled,
  onChunk,
  onRecordingChange,
  onPermissionChange,
  onError,
}: MicrophoneButtonProps) {
  const [recording, setRecording] = useState(false)
  const [permissionState, setPermissionState] = useState<PermissionState | 'unsupported' | 'unknown'>('unknown')
  const mediaRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const mimeTypeRef = useRef('audio/webm')

  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setPermissionState('unsupported')
      onPermissionChange?.('unsupported')
      onError?.('Audio recording is not supported in this browser.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })

      const mimeType = pickSupportedMimeType()
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      mimeTypeRef.current = recorder.mimeType || mimeType || 'audio/webm'
      streamRef.current = stream
      mediaRef.current = recorder

      recorder.ondataavailable = async (event) => {
        if (!event.data.size) return

        try {
          const base64 = await blobToBase64(event.data)
          onChunk({
            base64,
            mimeType: mimeTypeRef.current,
            isFinal: recorder.state === 'inactive',
          })
        } catch (error) {
          onError?.(error instanceof Error ? error.message : 'Unable to process audio chunk.')
        }
      }

      recorder.onerror = () => {
        onError?.('Recording failed. Please try again.')
      }

      recorder.start(500)
      setPermissionState('granted')
      onPermissionChange?.('granted')
      setRecording(true)
      onRecordingChange?.(true)
    } catch (error) {
      setPermissionState('denied')
      onPermissionChange?.('denied')
      onError?.(error instanceof Error ? error.message : 'Microphone permission was denied.')
    }
  }

  function stopRecording() {
    const recorder = mediaRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.requestData()
      recorder.stop()
    }

    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    mediaRef.current = null
    setRecording(false)
    onRecordingChange?.(false)
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={() => (recording ? stopRecording() : startRecording())}
        disabled={disabled}
        className={`inline-flex min-w-28 items-center justify-center rounded-md px-4 py-2 text-sm font-medium text-white transition ${
          recording ? 'bg-red-600 hover:bg-red-700' : 'bg-indigo-600 hover:bg-indigo-700'
        } disabled:cursor-not-allowed disabled:bg-gray-400`}
      >
        {recording ? 'Stop' : 'Record'}
      </button>

      <div className="text-sm text-gray-600">
        {recording ? 'Streaming microphone audio' : 'Ready to record'}
        {permissionState !== 'unknown' ? ` · Mic ${permissionState}` : ''}
      </div>
    </div>
  )
}
