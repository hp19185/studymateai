import 'pdf-parse/worker'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  const { documentId } = await request.json()

  // Get the document record
  const { data: document, error: fetchError } = await supabase
    .from('documents')
    .select('*')
    .eq('id', documentId)
    .single()

  if (fetchError || !document) {
    return NextResponse.json({ error: 'Document not found' }, { status: 404 })
  }

  // Download the file from Storage
  try {
  const { data: fileData, error: downloadError } = await supabase.storage
    .from('documents')
    .download(document.storage_path)

  if (downloadError || !fileData) {
    throw new Error('Failed to download file')
  }

  const arrayBuffer = await fileData.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  const { PDFParse } = await import('pdf-parse')
  const parser = new PDFParse({ data: buffer })
  const parsed = await parser.getText()
  await parser.destroy()

  if (!parsed.text || parsed.text.trim().length < 20) {
    await supabase
      .from('documents')
      .update({ status: 'extraction_failed' })
      .eq('id', documentId)

    return NextResponse.json(
      { error: 'No readable text found. This PDF may be a scanned image without a text layer.' },
      { status: 422 }
    )
  }

  const { error: updateError } = await supabase
    .from('documents')
    .update({
      extracted_text: parsed.text,
      status: 'extracted',
    })
    .eq('id', documentId)

  if (updateError) {
    throw new Error('Failed to save extracted text')
  }

  return NextResponse.json({ success: true, textLength: parsed.text.length })
} catch (err) {
  await supabase
    .from('documents')
    .update({ status: 'extraction_failed' })
    .eq('id', documentId)

  const message = err instanceof Error ? err.message : 'Unknown error'
  return NextResponse.json({ error: message }, { status: 500 })
}
}