"use client"

import React, { useEffect, useRef } from 'react'

export interface AiResponseItem {
  id: string
  text: string
  audioSrc?: string
  seq: number
}

export default function AIResponsePanel({
  responses,
  thinking,
}: {
  responses: AiResponseItem[]
  thinking?: boolean
}) {
  const latestAudioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    const latest = responses[responses.length - 1]
    if (!latest?.audioSrc || !latestAudioRef.current) return
    latestAudioRef.current.play().catch(() => undefined)
  }, [responses])

  return (
    <section>
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium">AI Responses</h4>
        {thinking ? <span className="text-xs text-indigo-600">Thinking...</span> : null}
      </div>
      <div className="mt-2 max-h-72 space-y-3 overflow-auto rounded-md bg-white p-3">
        {responses.length === 0 ? (
          <div className="text-sm text-gray-400">No responses yet</div>
        ) : (
          responses.map((response, index) => (
            <div key={response.id} className="rounded border border-gray-100 p-2">
              <div className="text-sm text-gray-800">{response.text}</div>
              {response.audioSrc ? (
                <audio
                  ref={index === responses.length - 1 ? latestAudioRef : undefined}
                  className="mt-2 w-full"
                  src={response.audioSrc}
                  controls
                />
              ) : null}
            </div>
          ))
        )}
      </div>
    </section>
  )
}
