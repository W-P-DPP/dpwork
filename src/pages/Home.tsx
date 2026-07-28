import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUp } from 'lucide-react'
import { Textarea } from '@/components/ui/textarea'

function Home() {
  const [inputValue, setInputValue] = useState('')
  const navigate = useNavigate()

  const handleSend = () => {
    if (!inputValue.trim()) return
    navigate('/chat', { state: { message: inputValue.trim() } })
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* 中间内容区 */}
      <div className="flex-1 flex flex-col items-center justify-center">
        {/* 问候语 */}
        <h1 className="font-bold text-2xl text-gray-800 dark:text-gray-200">有什么可以帮忙的？</h1>
        {/* 输入框区 */}
        <div className="w-full pb-4 px-4">
          <div className="mx-auto w-[70%]">
            <div className="relative flex items-end gap-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl shadow-sm px-4 py-3">
              <Textarea
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`向 ${import.meta.env.VITE_APP_NAME} 发送消息`}
                rows={5}
                className="flex-1 border-0 shadow-none resize-none field-sizing-content min-h-[100px] max-h-60 overflow-y-auto bg-transparent text-sm placeholder:text-gray-400 focus-visible:ring-0 focus-visible:ring-offset-0 py-0"
              />
              <button
                onClick={handleSend}
                disabled={!inputValue.trim()}
                className={`shrink-0 flex items-center justify-center w-8 h-8 rounded-full transition-colors ${
                  inputValue.trim()
                    ? 'bg-gray-800 dark:bg-gray-200 text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-300'
                    : 'bg-gray-200 dark:bg-gray-800 text-gray-400 cursor-not-allowed'
                }`}
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
        
        {/* 流式输出区 */}
        {/* {streamText && (
          <pre
            ref={preRef}
            className="w-full max-w-2xl text-left mt-4 p-4 bg-[#1e1e1e] text-[#d4d4d4] rounded-lg max-h-96 overflow-auto whitespace-pre-wrap break-words"
          >
            {streamText}
            {loading && <span className="cursor-blink">▍</span>}
          </pre>
        )}
        {error && (
          <p className="mt-4 text-[#f85149]">❌ {error}</p>
        )}
        {loading && !streamText && !error && (
          <p className="mt-4 text-gray-500">等待响应...</p>
        )} */}
      </div>


    </div>
  )
}

export default Home
