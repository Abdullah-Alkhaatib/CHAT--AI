import {
    useEffect,
    useState,
    useRef,
    useMemo,
} from "react";

import Sidebar from "./Sidebar";
import ChatHeader from "./ChatHeader";
import MessageList from "./MessageList";
import ChatInput from "./ChatInput";

import {
    getChat,
    sendMessage,
    deleteChat,
    editChat,
} from "../../services/chat.service";

import { logoutUser } from "../../services/auth.service";
import { useAuth } from "../../context/AuthContext";

import { ChatMessage } from "../../types/chat.types";

import "./ChatLayout.css";

interface ChatSession {
    id: string;

    title?: string;

    messages: ChatMessage[];

    updatedAt?: string;
}


const getChatTitle = (
    chatMessages: ChatMessage[],
    generatedTitle?: string
) => {
    const title = generatedTitle?.trim();
    if (title) return title.slice(0, 60);
    const firstUserPrompt =
        chatMessages.find(
            (message) =>
                message.role === "user"
        )?.content;

    if (!firstUserPrompt) {
        return "New Chat";
    }

    const trimmed =
        firstUserPrompt.trim();

    return trimmed.length > 28
        ? `${trimmed.slice(0, 28)}...`
        : trimmed;
};


const ChatLayout = () => {

    const { user, logout } = useAuth();


    // =========================================================
    // STATE
    // =========================================================

    const [messages, setMessages] =
        useState<ChatMessage[]>([]);

    const [chatSessions, setChatSessions] =
        useState<ChatSession[]>([]);

    const [activeChatId, setActiveChatId] =
        useState<string | null>(() => {
            return localStorage.getItem(
                "activeChatId"
            );
        });

    const [loading, setLoading] =
        useState(true);

    const [sending, setSending] =
        useState(false);

    const [isSidebarOpen, setIsSidebarOpen] =
        useState(() => {
            return localStorage.getItem("chatSidebarOpen") !== "false";
        });

    useEffect(() => {
        localStorage.setItem("chatSidebarOpen", String(isSidebarOpen));
    }, [isSidebarOpen]);

    const abortControllerRef =
        useRef<AbortController | null>(null);


    // =========================================================
    // GET ALL CHATS
    // =========================================================

    useEffect(() => {

        const fetchSessions = async () => {

            setLoading(true);

            try {

                const response =
                    await getChat();

                const sessions =
                    response.data || [];


                const formattedSessions =
                    sessions.map(
                        (session: any) => ({
                            id: session._id,

                            /*
                             * مهم:
                             * نستخدم title المحفوظ
                             * في MongoDB.
                             *
                             * وإذا الشات قديم وما عنده title
                             * نستخدم أول رسالة.
                             */

                            title:
                                session.title ||
                                getChatTitle(
                                    session.messages ||
                                    []
                                ),

                            messages:
                                session.messages ||
                                [],

                            updatedAt:
                                session.updatedAt,
                        })
                    );


                setChatSessions(
                    formattedSessions
                );


                // =================================================
                // Restore the selected chat only when one was saved.
                // A missing id means the user was on a fresh chat.
                // =================================================

                if (
                    formattedSessions.length >
                    0
                ) {

                    const savedChatId =
                        localStorage.getItem(
                            "activeChatId"
                        );


                    const savedChat =
                        formattedSessions.find(
                            (
                                session: ChatSession
                            ) =>
                                session.id ===
                                savedChatId
                        );


                    if (savedChat) {

                        setActiveChatId(
                            savedChat.id
                        );

                        setMessages(
                            savedChat.messages
                        );

                    } else {
                        setActiveChatId(null);
                        setMessages([]);
                        localStorage.removeItem("activeChatId");
                    }

                } else {

                    setActiveChatId(null);

                    setMessages([]);

                    localStorage.removeItem(
                        "activeChatId"
                    );
                }

            } catch (error) {

                console.error(
                    "Failed to load chat sessions:",
                    error
                );

            } finally {

                setLoading(false);
            }
        };


        fetchSessions();

    }, []);


    // =========================================================
    // ACTIVE CHAT TITLE
    // =========================================================

    const activeChatTitle =
        useMemo(() => {

            const current =
                chatSessions.find(
                    (session) =>
                        session.id ===
                        activeChatId
                );

            return (
                current?.title ||
                "New Chat"
            );

        }, [
            activeChatId,
            chatSessions,
        ]);


    // =========================================================
    // NEW CHAT
    // =========================================================

    const handleNewChat = () => {

        setMessages([]);

        setActiveChatId(null);

        localStorage.removeItem(
            "activeChatId"
        );


        if (window.innerWidth <= 768) {

            setIsSidebarOpen(false);
        }
    };


    // =========================================================
    // SELECT EXISTING CHAT
    // =========================================================

    const handleSelectChat = (
        chatId: string
    ) => {

        const selectedSession =
            chatSessions.find(
                (
                    session: ChatSession
                ) =>
                    session.id ===
                    chatId
            );


        if (!selectedSession) {
            return;
        }


        setActiveChatId(chatId);

        setMessages(
            selectedSession.messages
        );

        localStorage.setItem(
            "activeChatId",
            chatId
        );


        if (window.innerWidth <= 768) {

            setIsSidebarOpen(false);
        }
    };


    // =========================================================
    // DELETE CHAT
    // =========================================================

    const handleDeleteChat = async (
        chatId: string
    ) => {

        const chatToDelete =
            chatSessions.find(
                (session) =>
                    session.id ===
                    chatId
            );


        if (!chatToDelete) {
            return;
        }


        try {

            await deleteChat(chatId);


            const remainingSessions =
                chatSessions.filter(
                    (session) =>
                        session.id !==
                        chatId
                );


            setChatSessions(
                remainingSessions
            );


            // =================================================
            // IF CURRENT CHAT WAS DELETED
            // =================================================

            if (
                activeChatId === chatId
            ) {

                if (
                    remainingSessions.length >
                    0
                ) {

                    const nextSession =
                        remainingSessions[0];


                    setActiveChatId(
                        nextSession.id
                    );

                    setMessages(
                        nextSession.messages
                    );

                    localStorage.setItem(
                        "activeChatId",
                        nextSession.id
                    );

                } else {

                    setActiveChatId(null);

                    setMessages([]);

                    localStorage.removeItem(
                        "activeChatId"
                    );
                }
            }

        } catch (error) {

            console.error(
                "Failed to delete chat:",
                error
            );

            window.alert(
                "Failed to delete chat. Please try again."
            );
        }
    };


    // =========================================================
    // EDIT CHAT
    // =========================================================

    const handleEditChat = async (
        chatId: string,
        newTitle: string
    ) => {

        const trimmedTitle =
            newTitle.trim();


        if (!trimmedTitle) {
            return;
        }


        try {

            await editChat(
                chatId,
                trimmedTitle
            );


            setChatSessions(
                (prevSessions) =>
                    prevSessions.map(
                        (session) =>
                            session.id ===
                                chatId
                                ? {
                                    ...session,
                                    title:
                                        trimmedTitle,
                                }
                                : session
                    )
            );

        } catch (error) {

            console.error(
                "Failed to edit chat:",
                error
            );

            window.alert(
                "Failed to edit chat. Please try again."
            );

            throw error;
        }
    };


    // =========================================================
    // LOGOUT
    // =========================================================

    const handleLogout = async () => {

        try {

            const refreshToken =
                localStorage.getItem(
                    "refreshToken"
                );


            if (refreshToken) {

                await logoutUser(
                    refreshToken
                );
            }

        } catch (error) {

            console.error(
                "Failed to logout:",
                error
            );

        } finally {

            logout();
        }
    };


    // =========================================================
    // SEND MESSAGE
    // =========================================================

    const handleSendMessage = async (
        prompt: string,
        images: File[],
        files: File[]
    ) => {

        if (
            !prompt.trim() &&
            images.length === 0 &&
            files.length === 0
        ) {
            return;
        }


        // =====================================================
        // ABORT CONTROLLER
        // =====================================================

        const controller =
            new AbortController();

        abortControllerRef.current =
            controller;

        setSending(true);


        // =====================================================
        // LOCAL IMAGE PREVIEW
        // =====================================================

        const previewImageUrls =
            images.map(
                (image) =>
                    URL.createObjectURL(
                        image
                    )
            );


        const userMessage: ChatMessage = {
            role: "user",
            content: prompt,

            ...(previewImageUrls.length > 0 && {
                images: previewImageUrls.map((url) => ({
                    url,
                })),
            }),

            ...(files.length > 0 && {
                files: files.map((file) => ({
                    name: file.name,
                    mimetype: file.type,
                    size: file.size,
                    url: "",
                })),
            }),
        };


        // =====================================================
        // SHOW USER MESSAGE
        // =====================================================

        const nextMessages = [
            ...messages,
            userMessage,
        ];

        setMessages(nextMessages);


        // =====================================================
        // SEND TO BACKEND
        // =====================================================

        try {

            const response =
                await sendMessage(
                    prompt,
                    images,
                    activeChatId ||
                    undefined,
                    controller.signal,
                    files
                );


            const responseData =
                response.data;


            // =================================================
            // CHAT ID
            // =================================================

            const newChatId =
                responseData.chatId;


            // =================================================
            // AI RESPONSE
            // =================================================

            const aiResponseText =
                responseData.response;
            const generatedTitle =
                (responseData.title || responseData.chatTitle) as string | undefined;


            // =================================================
            // CLOUDINARY IMAGES
            // =================================================

            const cloudinaryImages =
                responseData.images || [];


            // =================================================
            // REVOKE LOCAL PREVIEW URLS
            // =================================================

            previewImageUrls.forEach(
                (url) => {

                    URL.revokeObjectURL(
                        url
                    );
                }
            );


            // =================================================
            // SAVED USER MESSAGE
            // =================================================

            const savedUserMessage:
                ChatMessage = {
                role: "user",

                content: prompt,

                ...(cloudinaryImages.length >
                    0 && {
                    images:
                        cloudinaryImages,
                }),
                ...(responseData.files?.length > 0
                    ? { files: responseData.files }
                    : files.length > 0
                        ? {
                            files: files.map((file) => ({
                                name: file.name,
                                mimetype: file.type,
                                size: file.size,
                                url: "",
                            })),
                        }
                        : {}),
            };


            // =================================================
            // AI MESSAGE
            // =================================================

            const assistantMessage:
                ChatMessage = {
                role: "assistant",

                content:
                    aiResponseText,
            };


            // =================================================
            // FINAL MESSAGES
            // =================================================

            const finalMessages = [
                ...messages,
                savedUserMessage,
                assistantMessage,
            ];


            setMessages(
                finalMessages
            );


            // =================================================
            // SET ACTIVE CHAT
            // =================================================

            setActiveChatId(
                newChatId
            );

            localStorage.setItem(
                "activeChatId",
                newChatId
            );


            // =================================================
            // UPDATE SIDEBAR
            // =================================================

            setChatSessions(
                (prevSessions) => {

                    const existingIndex =
                        prevSessions.findIndex(
                            (session) =>
                                session.id ===
                                newChatId
                        );


                    const existingSession =
                        prevSessions.find(
                            (session) =>
                                session.id ===
                                newChatId
                        );


                    const updatedSession:
                        ChatSession = {

                        id: newChatId,

                        /*
                         * إذا الشات موجود مسبقًا
                         * وكان عنده title مخصص،
                         * لا نرجع نغيّره لأول رسالة.
                         */

                        title:
                            existingSession?.title ||
                            getChatTitle(
                                finalMessages,
                                generatedTitle
                            ),

                        messages:
                            finalMessages,
                    };


                    // =================================================
                    // CHAT موجود
                    // =================================================

                    if (
                        existingIndex >= 0
                    ) {

                        const updated = [
                            ...prevSessions,
                        ];

                        updated[
                            existingIndex
                        ] =
                            updatedSession;

                        return updated;
                    }


                    // =================================================
                    // CHAT جديد
                    // =================================================

                    return [
                        updatedSession,
                        ...prevSessions,
                    ];
                }
            );

        } catch (error: any) {

            if (
                error.name ===
                "CanceledError" ||
                error.name ===
                "AbortError"
            ) {

                console.log(
                    "🛑 تم إيقاف البحث."
                );

            } else {
                console.error("Failed to send message:", error);
                const errorMessage =
                    error?.response?.data?.message ||
                    error?.message ||
                    "تعذر إرسال الرسالة أو قراءة الملف. تأكد من نوع الملف وحجمه ثم حاول مجددًا.";

                setMessages((current) => [
                    ...current,
                    {
                        role: "assistant",
                        content: `تعذر معالجة طلبك: ${errorMessage}`,
                    },
                ]);
            }

        } finally {

            setSending(false);

            abortControllerRef.current =
                null;
        }
    };


    // =========================================================
    // STOP GENERATION
    // =========================================================

    const handleStop = () => {

        if (
            abortControllerRef.current
        ) {

            abortControllerRef.current.abort();

            setSending(false);
        }
    };


    // =========================================================
    // SIDEBAR DATA
    // =========================================================

    const formattedSidebarSessions =
        chatSessions.map(
            (session) => ({
                id: session.id,

                title:
                    session.title ||
                    "New Chat",

                messages:
                    session.messages,
            })
        );

    return (
        <div className="chat-layout">

            <Sidebar
                user={user}

                chatSessions={
                    formattedSidebarSessions
                }

                activeChatId={
                    activeChatId || ""
                }

                isOpen={
                    isSidebarOpen
                }

                onToggle={() =>
                    setIsSidebarOpen(
                        !isSidebarOpen
                    )
                }

                onSelectChat={
                    handleSelectChat
                }

                onNewChat={
                    handleNewChat
                }

                onDeleteChat={
                    handleDeleteChat
                }

                onEditChat={
                    handleEditChat
                }

                onLogout={
                    handleLogout
                }
            />

            {isSidebarOpen && (
                <div
                    className="mobile-sidebar-overlay"
                    onClick={() =>
                        setIsSidebarOpen(
                            false
                        )
                    }
                    aria-hidden="true"
                />
            )}

            <main className="chat-main">

                {!isSidebarOpen && (
                    <button
                        type="button"
                        onClick={() =>
                            setIsSidebarOpen(
                                true
                            )
                        }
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

                <ChatHeader
                    title={
                        activeChatTitle
                    }
                    sidebarClosed={!isSidebarOpen}
                />

                <MessageList
                    messages={
                        messages
                    }

                    loading={
                        loading
                    }

                    sending={
                        sending
                    }
                />

                <ChatInput
                    onSend={
                        handleSendMessage
                    }

                    onStop={
                        handleStop
                    }

                    sending={
                        sending
                    }
                />

            </main>

        </div>
    );
};

export default ChatLayout;