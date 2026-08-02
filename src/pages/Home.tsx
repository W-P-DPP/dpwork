import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ChatInput from '@/components/ChatInput'
import { useChatStore } from '@/store/chat'
import { DEFAULT_CHAT_CONFIG } from '~/shared/constant/App'
import { Button } from '@/components/ui/button'
import test from 'node:test'

function Home() {
  const [inputValue, setInputValue] = useState('')
  const navigate = useNavigate()
  const clear = useChatStore((s) => s.clear)
  const setChatConfig = useChatStore((s) => s.setChatConfig)

  const handleSend = (message: string) => {
    if (!message.trim()) return
    // 先读取当前配置（权限模式、工具等），再清空会话状态
    const previousConfig = useChatStore.getState().chatConfig
    clear()
    setChatConfig({ ...(previousConfig ?? DEFAULT_CHAT_CONFIG), prompt: message })
    navigate('/chat')
  }
  const notify = ()=>{
    window.sys.notify('test',"test")
  }

  return (
    <div className="flex flex-col h-full">
      <Button onClick={()=>notify()}>notify</Button>
      {/* 中间内容区 */}
      <div className="flex-1 flex flex-col items-center justify-center">
        {/* 问候语 */}
        <h1 className="font-bold text-2xl text-gray-800 dark:text-gray-200">有什么可以帮忙的？</h1>
        {/* 输入框区 */}
        <ChatInput
          value={inputValue}
          onChange={setInputValue} 
          onSend={handleSend}
          placeholder={`向 ${import.meta.env.VITE_APP_NAME} 发送消息`}
        />
        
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
