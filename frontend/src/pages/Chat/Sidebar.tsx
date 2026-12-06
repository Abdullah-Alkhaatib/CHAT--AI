import {
    useEffect,
    useRef,
    useState,
} from "react";

import { User } from "../../types/auth.types";

import "./Sidebar.css";

interface ChatSessionSummary {
    id: string;

    title: string;

    messages: Array<{
        role: string;
        content: string;
    }>;
}

interface SidebarProps {
    user: User | null;

    chatSessions: ChatSessionSummary[];

    activeChatId: string;

    isOpen: boolean;

    onToggle: () => void;

    onSelectChat: (chatId: string) => void;

    onNewChat: () => void;

    onDeleteChat: (chatId: string) => void;

    onEditChat: (
        chatId: string,
        title: string
    ) => Promise<void>;

    onLogout: () => void;
}

const Sidebar = ({
    user,
    chatSessions,
    activeChatId,
    isOpen,
    onToggle,
    onSelectChat,
    onNewChat,
    onDeleteChat,
    onEditChat,
    onLogout,
}: SidebarProps) => {

    const userInitial =
        user?.name?.charAt(0)?.toUpperCase() || "A";

    const [editingChatId, setEditingChatId] =
        useState<string | null>(null);

    const [editingTitle, setEditingTitle] =
        useState("");

    const [chatToDelete, setChatToDelete] =
        useState<ChatSessionSummary | null>(null);

    const [openChatMenuId, setOpenChatMenuId] =
        useState<string | null>(null);

    const deleteCancelRef =
        useRef<HTMLButtonElement | null>(null);

    const editInputRef =
        useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        if (editingChatId) {
            editInputRef.current?.focus();

            editInputRef.current?.select();
        }
    }, [editingChatId]);

    const handleStartEdit = (
        event: React.MouseEvent,
        session: ChatSessionSummary
    ) => {
        event.stopPropagation();

        setEditingChatId(session.id);

        setEditingTitle(session.title);
    };

    useEffect(() => {
        if (!chatToDelete) return;

        deleteCancelRef.current?.focus();
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setChatToDelete(null);
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [chatToDelete]);

    const handleCancelEdit = () => {
        setEditingChatId(null);

        setEditingTitle("");
    };

    const handleSaveEdit = async (
        event?: React.FormEvent
    ) => {
        event?.preventDefault();

        if (!editingChatId) {
            return;
        }

        const trimmedTitle =
            editingTitle.trim();

        if (!trimmedTitle) {
            return;
        }

        try {
            await onEditChat(
                editingChatId,
                trimmedTitle
            );

            setEditingChatId(null);

            setEditingTitle("");
        } catch (error) {
            console.error(
                "Failed to edit chat:",
                error
            );
        }
    };

    const handleEditKeyDown = (
        event: React.KeyboardEvent<HTMLInputElement>
    ) => {
        if (event.key === "Enter") {
            event.preventDefault();

            handleSaveEdit();
        }

        if (event.key === "Escape") {
            event.preventDefault();

            handleCancelEdit();
        }
    };

    return (
        <aside
            className={`sidebar ${!isOpen
                    ? "sidebar-closed"
                    : ""
                }`}
        >

            {/* =================================================
                HEADER
            ================================================= */}

            <div className="sidebar-brand"><span aria-hidden="true">✦</span> AI Chat</div>
            <div className="sidebar-header">

                <button
                    type="button"
                    className="sidebar-new-chat-button"
                    onClick={onNewChat}
                >
                    <span className="sidebar-new-chat-icon">
                        +
                    </span>

                    <span className="sidebar-new-chat-text">
                        New Chat
                    </span>
                </button>


                <button
                    type="button"
                    className="sidebar-toggle-button"
                    onClick={onToggle}
                    title="Close sidebar"
                    aria-label="Close sidebar"
                >
                    <svg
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

            </div>


            {/* =================================================
                CHAT HISTORY
            ================================================= */}

            <div className="sidebar-chat-history">

                <p className="sidebar-history-title">
                    Recent Chats
                </p>


                <div className="sidebar-chat-list">

                    {chatSessions.map(
                        (session) => (

                            <div
                                key={session.id}
                                className={`sidebar-chat-row ${session.id ===
                                        activeChatId
                                        ? "sidebar-chat-row-active"
                                        : ""
                                    }`}
                            >

                                {/* =================================================
                                    CHAT / EDIT
                                ================================================= */}

                                {editingChatId ===
                                    session.id ? (

                                    <form
                                        className="sidebar-edit-form"
                                        onSubmit={
                                            handleSaveEdit
                                        }
                                        onClick={(
                                            event
                                        ) =>
                                            event.stopPropagation()
                                        }
                                    >

                                        <input
                                            ref={
                                                editInputRef
                                            }
                                            type="text"
                                            className="sidebar-edit-input"
                                            value={
                                                editingTitle
                                            }
                                            maxLength={100}
                                            onChange={(
                                                event
                                            ) =>
                                                setEditingTitle(
                                                    event
                                                        .target
                                                        .value
                                                )
                                            }
                                            onKeyDown={
                                                handleEditKeyDown
                                            }
                                            aria-label="Edit chat title"
                                        />

                                        <button
                                            type="submit"
                                            className="sidebar-save-edit-button"
                                            title="Save"
                                            aria-label="Save chat title"
                                        >
                                            <svg
                                                width="16"
                                                height="16"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            >
                                                <polyline points="20 6 9 17 4 12" />
                                            </svg>
                                        </button>


                                        <button
                                            type="button"
                                            className="sidebar-cancel-edit-button"
                                            onClick={(
                                                event
                                            ) => {
                                                event.stopPropagation();

                                                handleCancelEdit();
                                            }}
                                            title="Cancel"
                                            aria-label="Cancel editing"
                                        >
                                            <svg
                                                width="16"
                                                height="16"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            >
                                                <line
                                                    x1="18"
                                                    y1="6"
                                                    x2="6"
                                                    y2="18"
                                                />

                                                <line
                                                    x1="6"
                                                    y1="6"
                                                    x2="18"
                                                    y2="18"
                                                />
                                            </svg>
                                        </button>

                                    </form>

                                ) : (

                                    <>
                                        <button
                                            type="button"
                                            className={`sidebar-chat-item ${session.id ===
                                                    activeChatId
                                                    ? "sidebar-chat-item-active"
                                                    : ""
                                                }`}
                                            onClick={() =>
                                                onSelectChat(
                                                    session.id
                                                )
                                            }
                                        >

                                            <span className="sidebar-chat-item-title">
                                                {
                                                    session.title
                                                }
                                            </span>

                                        </button>

                                        <div className={`sidebar-chat-menu-wrap ${openChatMenuId === session.id ? "is-open" : ""}`}>
                                            <button
                                                type="button"
                                                className="sidebar-chat-menu-trigger"
                                                aria-label={`More options for ${session.title}`}
                                                aria-haspopup="menu"
                                                aria-expanded={openChatMenuId === session.id}
                                                onClick={(event) => {
                                                    event.stopPropagation();
                                                    setOpenChatMenuId(openChatMenuId === session.id ? null : session.id);
                                                }}
                                            >
                                                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                                    <circle cx="5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="19" cy="12" r="1.7" />
                                                </svg>
                                            </button>
                                            {openChatMenuId === session.id && (
                                                <div className="sidebar-chat-menu" role="menu" onClick={(event) => event.stopPropagation()}>
                                                    <button type="button" role="menuitem" onClick={(event) => { handleStartEdit(event, session); setOpenChatMenuId(null); }}>
                                                        <span aria-hidden="true">✎</span> Edit
                                                    </button>
                                                    <button type="button" role="menuitem" className="sidebar-chat-menu-delete" onClick={() => { setChatToDelete(session); setOpenChatMenuId(null); }}>
                                                        <span aria-hidden="true">⌫</span> Delete
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                    </>

                                )}

                            </div>

                        )
                    )}

                </div>

            </div>


            {chatToDelete && (
                <div
                    className="delete-dialog-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setChatToDelete(null);
                    }}
                >
                    <section className="delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-dialog-title" aria-describedby="delete-dialog-description">
                        <h2 id="delete-dialog-title">Delete this chat?</h2>
                        <p id="delete-dialog-description"><strong>“{chatToDelete.title}”</strong> will be permanently deleted. This action can’t be undone.</p>
                        <div className="delete-dialog-actions">
                            <button ref={deleteCancelRef} type="button" className="delete-dialog-cancel" onClick={() => setChatToDelete(null)}>Cancel</button>
                            <button type="button" className="delete-dialog-confirm" onClick={() => { onDeleteChat(chatToDelete.id); setChatToDelete(null); }}>Delete chat</button>
                        </div>
                    </section>
                </div>
            )}

            {/* =================================================
                FOOTER
            ================================================= */}

            <div className="sidebar-footer">

                <div className="sidebar-user-profile">

                    <div className="sidebar-user-avatar">
                        {userInitial}
                    </div>


                    <div className="sidebar-user-info">

                        <span className="sidebar-user-name">
                            {user?.name ||
                                "Guest User"}
                        </span>

                        <span className="sidebar-user-email">
                            {user?.email ||
                                "guest@example.com"}
                        </span>

                    </div>

                </div>


                <button
                    type="button"
                    className="sidebar-logout-button"
                    onClick={onLogout}
                >
                    Logout
                </button>

            </div>

        </aside>
    );
};

export default Sidebar;