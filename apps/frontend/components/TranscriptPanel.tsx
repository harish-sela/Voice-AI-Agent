"use client"

import React from 'react'

export interface TranscriptItem {
  id: string
  text: string
  isFinal: boolean
  seq: number
}

export default function TranscriptPanel({
  transcripts,
  listening,
}: {
  transcripts: TranscriptItem[]
  listening?: boolean
}) {
  return (
    <section>
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium">Transcript</h4>
        {listening ? <span className="text-xs text-indigo-600">Listening...</span> : null}
      </div>
      <div className="mt-2 max-h-72 space-y-2 overflow-auto rounded-md bg-white p-3">
        {transcripts.length === 0 ? (
          <div className="text-sm text-gray-400">No transcripts yet</div>
        ) : (
          transcripts.map((item) => (
            <div key={item.id} className="rounded border border-gray-100 p-2">
              <div className="text-sm text-gray-800">{item.text}</div>
              <div className="mt-1 text-xs text-gray-400">
                #{item.seq} · {item.isFinal ? 'final' : 'partial'}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  )
}
