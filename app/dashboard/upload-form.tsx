'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function UploadForm() {
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')
  const supabase = createClient()
  const router = useRouter()

  const handleUpload = async () => {
    if (!file) {
      setMessage('Please select a file first.')
      return
    }
    const maxSizeMB = 10
    if (file.size > maxSizeMB * 1024 * 1024) {
      setMessage(`File too large. Please upload a PDF under ${maxSizeMB}MB.`)
      return
  }

    setUploading(true)
    setMessage('')

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setMessage('You must be logged in.')
      setUploading(false)
      return
    }

    const filePath = `${user.id}/${Date.now()}_${file.name}`

    const { error: uploadError } = await supabase.storage
      .from('documents')
      .upload(filePath, file)

    if (uploadError) {
      setMessage(`Upload failed: ${uploadError.message}`)
      setUploading(false)
      return
    }

    const { error: dbError } = await supabase
      .from('documents')
      .insert({
        user_id: user.id,
        filename: file.name,
        storage_path: filePath,
      })

    setUploading(false)

    if (dbError) {
      setMessage(`File uploaded, but failed to save record: ${dbError.message}`)
    } else {
      setMessage('File uploaded successfully!')
      setFile(null)
      router.refresh()
    }
  }

  return (
    <div className="border rounded p-4 max-w-md">
      <h2 className="font-semibold mb-2">Upload a PDF</h2>
      <input
        type="file"
        accept="application/pdf"
        onChange={(e) => setFile(e.target.files?.[0] || null)}
        className="mb-2 block"
      />
      <button
        onClick={handleUpload}
        disabled={uploading}
        className="bg-black text-white px-4 py-2 rounded text-sm"
      >
        {uploading ? 'Uploading...' : 'Upload'}
      </button>
      {message && <p className="text-sm mt-2">{message}</p>}
    </div>
  )
}