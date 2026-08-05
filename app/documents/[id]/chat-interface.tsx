'use client'

import { useState, useRef, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'

type Message = {
  role: 'user' | 'assistant'
  content: string
}

export default function ChatInterface({
  documentId,
  initialMessages,
}: {
  documentId: string
  initialMessages: Message[]
}) {
  const [messages, setMessages] = useState<Message[]>(initialMessages)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)

  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
}, [messages])
  
  const handleSend = async () => {
    if (!input.trim()) return

    const question = input
    setInput('')
    setMessages((prev) => [...prev, { role: 'user', content: question }])
    setLoading(true)

    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documentId, question }),
    })

    const data = await res.json()
    setLoading(false)

    if (res.ok) {
      setMessages((prev) => [...prev, { role: 'assistant', content: data.answer }])
    } else {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Error: ${data.error}` },
      ])
    }
  }

  return (
    <div className="flex flex-col max-w-2xl">
      <div className="flex flex-col gap-3 mb-4 min-h-[300px]">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`p-3 rounded max-w-[80%] ${
              msg.role === 'user'
                ? 'bg-black text-white self-end'
                : 'bg-gray-100 text-black self-start'
            }`}
          >
            {msg.role === 'assistant' ? (
              <div className="prose prose-sm max-w-none">
                <ReactMarkdown>{msg.content}</ReactMarkdown>
              </div>
            ) : (
              msg.content
            )}
          </div>
        ))}
        {loading && <div className="text-gray-400 text-sm">Thinking...</div>}
      <div ref={messagesEndRef} />
      </div>

      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Ask a question about this document..."
          className="border rounded px-4 py-2 flex-1"
        />
        <button
          onClick={handleSend}
          disabled={loading}
          className="bg-black text-white px-4 py-2 rounded"
        >
          Send
        </button>
      </div>
    </div>
  )
}