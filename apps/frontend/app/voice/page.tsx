import dynamic from 'next/dynamic'
import React from 'react'

const VoiceAssistant = dynamic(() => import('../../components/VoiceAssistant'), { ssr: false })

export default function VoicePage() {
  return (
    <section className="py-8">
      <div className="glass">
        <VoiceAssistant />
      </div>
    </section>
  )
}
