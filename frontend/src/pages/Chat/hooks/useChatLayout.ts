import { useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "../../../context/AuthContext";
import api from "../../../services/api";
import { logoutUser } from "../../../services/auth.service";
import {
    deleteChat,
    editChat,
    getChat,
    sendMessage,
} from "../../../services/chat.service";
import { ChatMessage } from "../../../types/chat.types";

interface ChatSession {
    id: string;
    title?: string;
    messages: ChatMessage[];
    updatedAt?: string;
}

const getChatTitle = (
    messages: ChatMessage[],
    generatedTitle?: string
) => {
    const title = generatedTitle?.trim();
    if (title) return title.slice(0, 60);

    const firstUserPrompt = messages.find(
        (message) => message.role === "user"
    )?.content;

    if (!firstUserPrompt) return "New Chat";

    const trimmedPrompt = firstUserPrompt.trim();
    return trimmedPrompt.length > 28
        ? `${trimmedPrompt.slice(0, 28)}...`
        : trimmedPrompt;
};

const useChatLayout = () => {
    const { user, logout } = useAuth();

    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
    const [activeChatId, setActiveChatId] = useState<string | null>(() =>
        localStorage.getItem("activeChatId")
    );
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(
        () => localStorage.getItem("chatSidebarOpen") !== "false"
    );
    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        localStorage.setItem("chatSidebarOpen", String(isSidebarOpen));
    }, [isSidebarOpen]);

    useEffect(() => {
        const fetchSessions = async () => {
            setLoading(true);

            try {
                const response = await getChat();
                const sessions = response.data || [];
                const formattedSessions: ChatSession[] = sessions.map(
                    (session: any) => ({
                        id: session._id,
                        title:
                            session.title ||
                            getChatTitle(session.messages || []),
                        messages: session.messages || [],
                        updatedAt: session.updatedAt,
                    })
                );

                setChatSessions(formattedSessions);

                const savedChatId = localStorage.getItem("activeChatId");
                const savedChat = formattedSessions.find(
                    (session) => session.id === savedChatId
                );

                if (savedChat) {
                    setActiveChatId(savedChat.id);
                    setMessages(savedChat.messages);
                } else {
                    setActiveChatId(null);
                    setMessages([]);
                    localStorage.removeItem("activeChatId");
                }
            } catch (error) {
                console.error("Failed to load chat sessions:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchSessions();
    }, []);

    const activeChatTitle = useMemo(() => {
        const current = chatSessions.find(
            (session) => session.id === activeChatId
        );
        return current?.title || "New Chat";
    }, [activeChatId, chatSessions]);

    const handleNewChat = () => {
        setMessages([]);
        setActiveChatId(null);
        localStorage.removeItem("activeChatId");

        if (window.innerWidth <= 768) {
            setIsSidebarOpen(false);
        }
    };

    const handleSelectChat = (chatId: string) => {
        const selectedSession = chatSessions.find(
            (session) => session.id === chatId
        );

        if (!selectedSession) return;

        setActiveChatId(chatId);
        setMessages(selectedSession.messages);
        localStorage.setItem("activeChatId", chatId);

        if (window.innerWidth <= 768) {
            setIsSidebarOpen(false);
        }
    };

    const handleDeleteChat = async (chatId: string) => {
        const chatToDelete = chatSessions.find(
            (session) => session.id === chatId
        );

        if (!chatToDelete) return;

        try {
            await deleteChat(chatId);

            const remainingSessions = chatSessions.filter(
                (session) => session.id !== chatId
            );
            setChatSessions(remainingSessions);

            if (activeChatId === chatId) {
                const nextSession = remainingSessions[0];

                if (nextSession) {
                    setActiveChatId(nextSession.id);
                    setMessages(nextSession.messages);
                    localStorage.setItem("activeChatId", nextSession.id);
                } else {
                    setActiveChatId(null);
                    setMessages([]);
                    localStorage.removeItem("activeChatId");
                }
            }
        } catch (error) {
            console.error("Failed to delete chat:", error);
            window.alert("Failed to delete chat. Please try again.");
        }
    };

    const handleEditChat = async (chatId: string, newTitle: string) => {
        const trimmedTitle = newTitle.trim();
        if (!trimmedTitle) return;

        try {
            await editChat(chatId, trimmedTitle);
            setChatSessions((previousSessions) =>
                previousSessions.map((session) =>
                    session.id === chatId
                        ? { ...session, title: trimmedTitle }
                        : session
                )
            );
        } catch (error) {
            console.error("Failed to edit chat:", error);
            window.alert("Failed to edit chat. Please try again.");
            throw error;
        }
    };

    const handleLogout = async () => {
        try {
            const refreshToken = localStorage.getItem("refreshToken");
            if (refreshToken) {
                await logoutUser(refreshToken);
            }
        } catch (error) {
            console.error("Failed to logout:", error);
        } finally {
            logout();
        }
    };

    const handleSendMessage = async (
        prompt: string,
        images: File[],
        files: File[]
    ) => {
        if (!prompt.trim() && images.length === 0 && files.length === 0) {
            return;
        }

        const controller = new AbortController();
        abortControllerRef.current = controller;
        setSending(true);

        const previewImageUrls = images.map((image) =>
            URL.createObjectURL(image)
        );
        const userMessage: ChatMessage = {
            role: "user",
            content: prompt,
            ...(previewImageUrls.length > 0 && {
                images: previewImageUrls.map((url) => ({ url })),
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

        setMessages([...messages, userMessage]);

        try {
            const response = await sendMessage(
                prompt,
                images,
                activeChatId || undefined,
                controller.signal,
                files
            );
            const responseData = response.data;
            const newChatId = responseData.chatId;
            const generatedTitle = (
                responseData.title || responseData.chatTitle
            ) as string | undefined;
            const cloudinaryImages = responseData.images || [];

            previewImageUrls.forEach((url) => URL.revokeObjectURL(url));

            const savedUserMessage: ChatMessage = {
                role: "user",
                content: prompt,
                ...(cloudinaryImages.length > 0 && {
                    images: cloudinaryImages,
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
            const assistantMessage: ChatMessage = {
                role: "assistant",
                content: responseData.response,
            };
            const finalMessages = [
                ...messages,
                savedUserMessage,
                assistantMessage,
            ];

            setMessages(finalMessages);
            setActiveChatId(newChatId);
            localStorage.setItem("activeChatId", newChatId);
            setChatSessions((previousSessions) => {
                const existingIndex = previousSessions.findIndex(
                    (session) => session.id === newChatId
                );
                const existingSession = previousSessions.find(
                    (session) => session.id === newChatId
                );
                const updatedSession: ChatSession = {
                    id: newChatId,
                    title:
                        existingSession?.title ||
                        getChatTitle(finalMessages, generatedTitle),
                    messages: finalMessages,
                };

                if (existingIndex >= 0) {
                    const updatedSessions = [...previousSessions];
                    updatedSessions[existingIndex] = updatedSession;
                    return updatedSessions;
                }

                return [updatedSession, ...previousSessions];
            });
        } catch (error: any) {
            if (
                error.name === "CanceledError" ||
                error.name === "AbortError"
            ) {
                console.log("🛑 تم إيقاف البحث.");
            } else {
                console.error("Failed to send message:", error);
                const errorMessage =
                    error?.response?.data?.message ||
                    error?.message ||
                    "تعذر إرسال الرسالة أو قراءة الملف. تأكد من نوع الملف وحجمه ثم حاول مجددًا.";

                setMessages((currentMessages) => [
                    ...currentMessages,
                    {
                        role: "assistant",
                        content: `تعذر معالجة طلبك: ${errorMessage}`,
                    },
                ]);
            }
        } finally {
            setSending(false);
            abortControllerRef.current = null;
        }
    };

    const handleStop = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            setSending(false);
        }
    };

    const recordCodingChat = async (instruction: string, projectName: string, phase: "start" | "complete", summary?: string, chatId?: string, images: File[] = []) => {
        const previewUrls = phase === "start" ? images.map((image) => URL.createObjectURL(image)) : [];
        if (phase === "start") {
            setMessages((current) => [
                ...current,
                { role: "user", content: instruction, ...(previewUrls.length ? { images: previewUrls.map((url) => ({ url })) } : {}) },
                { role: "assistant", content: "Analyzing your project and preparing a reviewable plan…" },
            ]);
        }
        const formData = new FormData();
        if (chatId || activeChatId) formData.append("chatId", chatId || activeChatId || "");
        formData.append("instruction", instruction);
        formData.append("projectName", projectName);
        formData.append("phase", phase);
        if (summary) formData.append("summary", summary);
        if (phase === "start" && images[0]) formData.append("image", images[0]);
        let response;
        try {
            response = await api.post("/coding-agent/record", formData);
        } catch (error) {
            if (phase === "start") {
                setMessages((current) => current.map((message, index) =>
                    index === current.length - 1 && message.role === "assistant" && message.content === "Analyzing your project and preparing a reviewable plan…"
                        ? { ...message, content: "Could not save the image or start the project request. Please try again." }
                        : message
                ));
            }
            previewUrls.forEach((url) => URL.revokeObjectURL(url));
            throw error;
        }
        previewUrls.forEach((url) => URL.revokeObjectURL(url));
        const data = response.data.data;
        const newChatId = data.chatId as string;
        const savedMessages = data.messages as ChatMessage[];
        const title = (data.title as string) || getChatTitle(savedMessages);
        setMessages(savedMessages);
        setActiveChatId(newChatId);
        localStorage.setItem("activeChatId", newChatId);
        setChatSessions((previous) => {
            const updated: ChatSession = { id: newChatId, title, messages: savedMessages };
            return [updated, ...previous.filter((session) => session.id !== newChatId)];
        });
        return newChatId;
    };

    return {
        user,
        messages,
        chatSessions,
        activeChatId: activeChatId || "",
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
        recordCodingChat,
    };
};

export default useChatLayout;
