import { ChatMessage } from "../../../types/chat.types";
import ChatHeader from "../ChatHeader";
import ChatInput from "../ChatInput";
import MessageList from "../MessageList";

import "./ChatMain.css";

interface ChatMainProps {
    title: string;
    sidebarOpen: boolean;
    messages: ChatMessage[];
    loading: boolean;
    sending: boolean;
    onOpenSidebar: () => void;
    onCloseSidebar: () => void;
    onSend: (prompt: string, images: File[], files: File[]) => void;
    onStop: () => void;
}

const ChatMain = ({
    title,
    sidebarOpen,
    messages,
    loading,
    sending,
    onOpenSidebar,
    onCloseSidebar,
    onSend,
    onStop,
}: ChatMainProps) => (
    <>
        {sidebarOpen && (
            <div
                className="mobile-sidebar-overlay"
                onClick={onCloseSidebar}
                aria-hidden="true"
            />
        )}

        <main className="chat-main">
            {!sidebarOpen && (
                <button
                    type="button"
                    onClick={onOpenSidebar}
                    className="sidebar-open-trigger-btn"
                    title="Open sidebar"
                    aria-label="Open sidebar"
                >
                    <svg
                        aria-hidden="true"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                    >
                        <rect
                            x="3"
                            y="3"
                            width="18"
                            height="18"
                            rx="2"
                        />
                        <path d="M9 3v18" />
                    </svg>
                </button>
            )}

            <ChatHeader title={title} sidebarClosed={!sidebarOpen} />
            <MessageList
                messages={messages}
                loading={loading}
                sending={sending}
            />
            <ChatInput
                onSend={onSend}
                onStop={onStop}
                sending={sending}
            />
        </main>
    </>
);

export default ChatMain;
