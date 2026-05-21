import Link from 'next/link'

export default function Home() {
  return (
    <section className="py-8">
      <div className="glass">
        <h2 className="text-xl font-medium">Welcome</h2>
        <p className="mt-2 text-sm text-gray-600">Start a voice conversation to book appointments in multiple languages.</p>
        <div className="mt-4">
          <Link href="/voice" className="inline-block px-4 py-2 bg-indigo-600 text-white rounded-md">Open Voice Assistant</Link>
        </div>
      </div>
    </section>
  )
}
