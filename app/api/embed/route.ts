import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

function chunkText(text: string, chunkSize = 1000, overlap = 150): string[] {
  const chunks: string[] = []
  let start = 0

  while (start < text.length) {
    const end = start + chunkSize
    chunks.push(text.slice(start, end))
    start = end - overlap
  }

  return chunks
}

async function getEmbeddings(texts: string[]): Promise<number[][]> {
  const response = await fetch('https://api.voyageai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.VOYAGE_API_KEY}`,
    },
    body: JSON.stringify({
      input: texts,
      model: 'voyage-3',
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Voyage API error: ${errorText}`)
  }

  const data = await response.json()
  return data.data.map((item: { embedding: number[] }) => item.embedding)
}

export async function POST(request: NextRequest) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  const { documentId } = await request.json()

  try {
  const { data: document, error: fetchError } = await supabase
    .from('documents')
    .select('*')
    .eq('id', documentId)
    .single()

  if (fetchError || !document || !document.extracted_text) {
    return NextResponse.json({ error: 'Document text not found' }, { status: 404 })
  }

  const textChunks = chunkText(document.extracted_text)

  const embeddings = await getEmbeddings(textChunks)

  const rowsToInsert = textChunks.map((content, index) => ({
    document_id: documentId,
    user_id: user.id,
    content,
    embedding: embeddings[index],
    chunk_index: index,
  }))

  const { error: insertError } = await supabase
    .from('chunks')
    .insert(rowsToInsert)

  if (insertError) {
    throw new Error(insertError.message)
  }

  const { error: updateError } = await supabase
    .from('documents')
    .update({ status: 'ready' })
    .eq('id', documentId)

  if (updateError) {
    throw new Error(updateError.message)
  }

  return NextResponse.json({ success: true, chunkCount: textChunks.length })
} catch (err) {
  await supabase
    .from('documents')
    .update({ status: 'embedding_failed' })
    .eq('id', documentId)

  const message = err instanceof Error ? err.message : 'Unknown error'
  return NextResponse.json({ error: message }, { status: 500 })
}
}