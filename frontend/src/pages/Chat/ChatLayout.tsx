import "./ChatLayout.css";
import Sidebar from "./Sidebar";
import ChatMain from "./components/ChatMain";
import useChatLayout from "./hooks/useChatLayout";

const ChatLayout = () => {
    const {
        user,
        messages,
        chatSessions,
        activeChatId,
        activeChatTitle,
        loading,
        sending,
        isSidebarOpen,
        setIsSidebarOpen,
        handleNewChat,
        handleSelectChat,
        handleDeleteChat,
        handleEditChat,
        handleLogout,
        handleSendMessage,
        handleStop,
    } = useChatLayout();

    const formattedSidebarSessions = chatSessions.map((session) => ({
        id: session.id,
        title: session.title || "New Chat",
        messages: session.messages,
    }));

    return (
        <div className="chat-layout">
            <Sidebar
                user={user}
                chatSessions={formattedSidebarSessions}
                activeChatId={activeChatId}
                isOpen={isSidebarOpen}
                onToggle={() =>
                    setIsSidebarOpen((isOpen) => !isOpen)
                }
                onSelectChat={handleSelectChat}
                onNewChat={handleNewChat}
                onDeleteChat={handleDeleteChat}
                onEditChat={handleEditChat}
                onLogout={handleLogout}
            />
            <ChatMain
                title={activeChatTitle}
                sidebarOpen={isSidebarOpen}
                messages={messages}
                loading={loading}
                sending={sending}
                onOpenSidebar={() => setIsSidebarOpen(true)}
                onCloseSidebar={() => setIsSidebarOpen(false)}
                onSend={handleSendMessage}
                onStop={handleStop}
            />
        </div>
    );
};

export default ChatLayout;
