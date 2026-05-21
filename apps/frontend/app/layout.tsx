import '../styles/globals.css'
import React from 'react'

export const metadata = {
  title: 'Voice AI — App',
  description: 'Real-time multilingual voice assistant',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="container">
          <header className="py-6">
            <h1 className="text-2xl font-semibold">Voice AI Appointment Booking</h1>
          </header>
          <main>{children}</main>
        </div>
      </body>
    </html>
  )
}
