import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ChatInterface from './chat-interface'

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  const { data: document, error } = await supabase
    .from('documents')
    .select('*')
    .eq('id', id)
    .single()

  if (error || !document) {
    redirect('/dashboard')
  }
  const { data: pastMessages } = await supabase
  .from('messages')
  .select('*')
  .eq('document_id', id)
  .order('created_at', { ascending: true })

  return (
    <main className="flex min-h-screen flex-col p-8">
      <a href="/dashboard" className="text-sm text-gray-500 mb-4">
        ← Back to Dashboard
      </a>
      <h1 className="text-2xl font-bold mb-4">{document.filename}</h1>

      {document.status !== 'ready' ? (
        <p className="text-gray-400">
          This document isn&apos;t ready for chat yet (status: {document.status}).
          Go back and finish processing it first.
        </p>
      ) : (
        <ChatInterface documentId={document.id} initialMessages={pastMessages || []} />
      )}
    </main>
  )
}