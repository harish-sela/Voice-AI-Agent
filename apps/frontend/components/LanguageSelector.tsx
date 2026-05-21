"use client"
import React from 'react'

export default function LanguageSelector({ lang, setLang }: { lang: string; setLang: (l: string) => void }) {
  return (
    <select value={lang} onChange={(e) => setLang(e.target.value)} className="rounded-md border px-2 py-1">
      <option value="en">English</option>
      <option value="hi">Hindi</option>
      <option value="ta">Tamil</option>
    </select>
  )
}
