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
    projectName?: string | null;
    projectStatus?: string;
    onChooseProject?: () => void;
    onClearProject?: () => void;
    projectPlan?: Array<{ type: "create" | "update" | "delete"; path: string; content?: string; explanation?: string }>;
    projectBusy?: boolean;
    projectPlanning?: boolean;
    onStopProjectPlan?: () => void;
    originalFiles?: Map<string, string>;
    onCreateProjectPlan?: (instruction: string, images: File[]) => void;
    onApplyProjectPlan?: (selected: number[]) => void;
    onRejectProjectPlan?: () => void;
    appliedProjectChanges?: boolean;
    onKeepProjectChanges?: () => void;
    onUndoProjectChanges?: () => void;
    projectConfirmation?: { title: string; message: string; confirmLabel: string; destructive?: boolean } | null;
    onConfirmProjectAction?: () => void;
    onCancelProjectAction?: () => void;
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
    projectName,
    projectStatus,
    onChooseProject,
    onClearProject,
    projectPlan,
    projectBusy,
    projectPlanning,
    onStopProjectPlan,
    originalFiles,
    onCreateProjectPlan,
    onApplyProjectPlan,
    onRejectProjectPlan,
    appliedProjectChanges,
    onKeepProjectChanges,
    onUndoProjectChanges,
    projectConfirmation,
    onConfirmProjectAction,
    onCancelProjectAction,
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
                projectName={projectName}
                projectStatus={projectStatus}
                onChooseProject={onChooseProject}
                onClearProject={onClearProject}
                projectPlan={projectPlan}
                projectBusy={projectBusy}
                projectPlanning={projectPlanning}
                onStopProjectPlan={onStopProjectPlan}
                originalFiles={originalFiles}
                onCreateProjectPlan={onCreateProjectPlan}
                onApplyProjectPlan={onApplyProjectPlan}
                onRejectProjectPlan={onRejectProjectPlan}
                appliedProjectChanges={appliedProjectChanges}
                onKeepProjectChanges={onKeepProjectChanges}
                onUndoProjectChanges={onUndoProjectChanges}
                projectConfirmation={projectConfirmation}
                onConfirmProjectAction={onConfirmProjectAction}
                onCancelProjectAction={onCancelProjectAction}
            />
            <ChatInput
                onSend={onSend}
                onStop={onStop}
                sending={sending}
                onChooseProject={onChooseProject}
                projectSelected={Boolean(projectName)}
                projectBusy={projectBusy}
                projectPlanning={projectPlanning}
                onStopProjectPlan={onStopProjectPlan}
                onCreateProjectPlan={onCreateProjectPlan}
            />
        </main>
    </>
);

export default ChatMain;
