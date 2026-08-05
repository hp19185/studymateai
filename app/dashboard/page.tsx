import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import LogoutButton from './logout-button'
import UploadForm from './upload-form'
import DocumentRow from './document-row'

export default async function DashboardPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: documents } = await supabase
    .from('documents')
    .select('*')
    .order('created_at', { ascending: false })

  return (
    <main className="flex min-h-screen flex-col p-8">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <LogoutButton />
      </div>
      <p className="text-gray-500 mt-2">Welcome, {user.email}</p>

      <div className="mt-8">
        <UploadForm />
      </div>

      <div className="mt-8">
        <h2 className="font-semibold mb-2">Your Documents</h2>
        {documents && documents.length > 0 ? (
          <ul className="space-y-2">
            {documents.map((doc) => (
              <DocumentRow key={doc.id} document={doc} />
            ))}
          </ul>
        ) : (
          <p className="text-gray-400 text-sm">No documents uploaded yet.</p>
        )}
      </div>
    </main>
  )
}