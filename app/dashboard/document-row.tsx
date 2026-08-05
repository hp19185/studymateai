'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type Document = {
  id: string
  filename: string
  status: string
}

export default function DocumentRow({ document }: { document: Document }) {
  const [processing, setProcessing] = useState(false)
  const router = useRouter()

  const callApi = async (endpoint: string) => {
    setProcessing(true)
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documentId: document.id }),
    })
    setProcessing(false)

    if (res.ok) {
      router.refresh()
    } else {
      const data = await res.json()
      alert(`Failed: ${data.error}`)
    }
  }

  return (
    <li className="border rounded p-3 flex justify-between items-center">
      <a href={`/documents/${document.id}`} className="hover:underline">
        {document.filename}
      </a>
      <div className="flex items-center gap-2">
        <span className="text-xs text-gray-400">{document.status}</span>

        {document.status === 'uploaded' && (
          <button
            onClick={() => callApi('/api/extract')}
            disabled={processing}
            className="text-xs border px-2 py-1 rounded"
          >
            {processing ? 'Processing...' : 'Extract Text'}
          </button>
        )}
        {document.status === 'extraction_failed' && (
          <span className="text-xs text-red-500">
              No readable text found (scanned PDF?)
          </span>
)}

        {document.status === 'extracted' && (
          <button
            onClick={() => callApi('/api/embed')}
            disabled={processing}
            className="text-xs border px-2 py-1 rounded"
          >
            {processing ? 'Processing...' : 'Generate Embeddings'}
          </button>
        )}
      </div>
    </li>
  )
}