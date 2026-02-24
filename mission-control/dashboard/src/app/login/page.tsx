'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabaseClient'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function signIn(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      },
    })

    if (error) {
      setError(error.message)
      return
    }
    setSent(true)
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
        <h1 className="text-xl font-semibold">Mission Control</h1>
        <p className="mt-1 text-sm text-zinc-400">Sign in to view tasks.</p>

        <form onSubmit={signIn} className="mt-6 space-y-3">
          <label className="block text-sm">
            Email
            <input
              className="mt-1 w-full rounded-md bg-zinc-950 border border-zinc-800 px-3 py-2"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              type="email"
              required
            />
          </label>
          <button className="w-full rounded-md bg-zinc-200 text-zinc-950 py-2 text-sm font-medium hover:bg-white">
            Send magic link
          </button>
        </form>

        {sent && (
          <div className="mt-4 text-sm text-green-200">
            Check your email for a magic link.
          </div>
        )}
        {error && (
          <div className="mt-4 text-sm text-red-200">{error}</div>
        )}

        <div className="mt-6 text-xs text-zinc-500">
          (In Supabase Dashboard: Authentication → Providers → Email must be enabled.)
        </div>
      </div>
    </div>
  )
}
