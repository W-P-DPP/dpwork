import { create } from 'zustand'

interface UserStore {
    user_id: string

    /** 设置消息 */
    setUserID: (id: string) => void
    reset: () => void
}

export const useChatStore = create<UserStore>((set) => ({
    user_id: import.meta.env.VITE_APP_ID,


    setUserID: (id: string) => set({ user_id: id }),

    reset: () =>
        set({
            user_id: '',
        }),
}))
