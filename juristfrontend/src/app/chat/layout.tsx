'use client'
import { ChatProvider } from "@/context/ChatContext";

export default function ChatLayout({
                                          children,
                                      }: {
    children: React.ReactNode;
}) {
    return (
        <ChatProvider>
            <div className="relative bg-black h-screen overflow-hidden" >
                <div className="relative z-10 flex flex-col h-full">
                    <main className="flex-grow overflow-hidden">
                        {children}
                    </main>
                </div>
            </div>
        </ChatProvider>
    );
}
