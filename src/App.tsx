import { useState, useRef } from 'react'
import './App.css'
import { Button } from "@/components/ui/button"


function App() {
  const [count, setCount] = useState(0)
  const [streamText, setStreamText] = useState('')
  const [loading, setLoading] = useState(false)
  const preRef = useRef<HTMLPreElement>(null)

  const [error, setError] = useState<string | null>(null)

  const testClaude = async () => {
    setStreamText('')
    setError(null)
    setLoading(true)

    window.claude.testSDKStream(
      // onChunk：每收到一个文本增量就追加（打字机效果）
      (chunk: string) => {
        setStreamText(prev => prev + chunk)
        // 自动滚动到底部
        requestAnimationFrame(() => {
          if (preRef.current) {
            preRef.current.scrollTop = preRef.current.scrollHeight
          }
        })
      },
      // onDone：流结束
      () => {
        setLoading(false)
      },
      // onError
      (errMsg: string) => {
        setError(errMsg)
        setLoading(false)
      }
    )
  }

  return (
    <>
      <div className="card">
          <Button>Click me</Button>
        <button onClick={() => setCount((count: number) => count + 1)}>
          count is {count}
        </button>
        <button onClick={testClaude} disabled={loading}>
          {loading ? 'streaming...' : 'claude'}
        </button>
        {streamText && (
          <pre
            ref={preRef}
            style={{
              textAlign: 'left',
              marginTop: 16,
              padding: 12,
              background: '#1e1e1e',
              color: '#d4d4d4',
              borderRadius: 8,
              maxHeight: 400,
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {streamText}
            {loading && <span className="cursor-blink">▍</span>}
          </pre>
        )}
        {error && (
          <p style={{ marginTop: 16, color: '#f85149' }}>❌ {error}</p>
        )}
        {loading && !streamText && !error && (
          <p style={{ marginTop: 16, color: '#888' }}>等待响应...</p>
        )}
      </div>
    </>
  )
}

export default App
