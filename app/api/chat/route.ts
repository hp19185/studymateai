import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import Anthropic from '@anthropic-ai/sdk'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

async function embedQuery(text: string): Promise<number[]> {
  const response = await fetch('https://api.voyageai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.VOYAGE_API_KEY}`,
    },
    body: JSON.stringify({
      input: [text],
      model: 'voyage-3',
    }),
  })

  const data = await response.json()
  return data.data[0].embedding
}

export async function POST(request: NextRequest) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  const { documentId, question } = await request.json()

  if (!question || !documentId) {
    return NextResponse.json({ error: 'Missing documentId or question' }, { status: 400 })
  }

  // Step 1: Embed the user's question
  const queryEmbedding = await embedQuery(question)

  // Step 2: Retrieve the most relevant chunks
  const { data: matches, error: matchError } = await supabase.rpc('match_chunks', {
    query_embedding: queryEmbedding,
    match_document_id: documentId,
    match_user_id: user.id,
    match_count: 5,
  })

  if (matchError) {
    return NextResponse.json({ error: matchError.message }, { status: 500 })
  }

  // Step 3: Build context from retrieved chunks
  const context = matches.map((m: { content: string }) => m.content).join('\n\n---\n\n')

  // Step 4: Call Claude with the context + question
  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1000,
    system: `You are a helpful study assistant. Answer the user's question based ONLY on the following context from their document. If the answer isn't in the context, say so honestly.\n\nContext:\n${context}`,
    messages: [{ role: 'user', content: question }],
  })

  const answer = message.content
  .filter((block) => block.type === 'text')
  .map((block) => (block as { text: string }).text)
  .join('')

  // Save both messages to the database
  await supabase.from('messages').insert([
  { document_id: documentId, user_id: user.id, role: 'user', content: question },
  { document_id: documentId, user_id: user.id, role: 'assistant', content: answer },
])

return NextResponse.json({ answer })
}