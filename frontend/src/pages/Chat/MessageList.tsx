import { useEffect, useRef, useState } from "react";

import { ChatMessage } from "../../types/chat.types";

import Message from "./Message";

import "./MessageList.css";

interface ProjectOperation {
    type: "create" | "update" | "delete";
    path: string;
    content?: string;
    explanation?: string;
}

interface ProjectConfirmation {
    title: string;
    message: string;
    confirmLabel: string;
    destructive?: boolean;
}

interface MessageListProps {
    messages: ChatMessage[];
    loading: boolean;
    sending: boolean;
    projectPlan?: ProjectOperation[];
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
    projectConfirmation?: ProjectConfirmation | null;
    onConfirmProjectAction?: () => void;
    onCancelProjectAction?: () => void;
    projectName?: string | null;
    projectStatus?: string;
    onChooseProject?: () => void;
    onClearProject?: () => void;
}

const MessageList = ({
    messages,
    loading,
    sending,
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
}: MessageListProps) => {
    const [selectedProjectOperations, setSelectedProjectOperations] = useState<
        number[]
    >([]);
    useEffect(() => {
        setSelectedProjectOperations((projectPlan || []).map((_, index) => index));
    }, [projectPlan]);
    const [zoomedImageUrl, setZoomedImageUrl] = useState<string | null>(null);

    const [highlightedMessageIndex, setHighlightedMessageIndex] = useState<
        number | null
    >(null);

    const scrollerRef = useRef<HTMLDivElement | null>(null);

    const previousMessageCountRef = useRef(0);

    useEffect(() => {
        const scroller = scrollerRef.current;

        if (!scroller) {
            return;
        }

        scroller.scrollTo({
            top: scroller.scrollHeight,
            behavior: "smooth",
        });
    }, [messages, loading, sending]);

    useEffect(() => {
        if (loading) {
            previousMessageCountRef.current = messages.length;
            return;
        }

        const previousCount = previousMessageCountRef.current;

        if (messages.length > previousCount && messages.length > 0) {
            const newestIndex = messages.length - 1;

            setHighlightedMessageIndex(newestIndex);

            const timer = window.setTimeout(() => {
                setHighlightedMessageIndex((current) =>
                    current === newestIndex ? null : current,
                );
            }, 1800);

            previousMessageCountRef.current = messages.length;

            return () => {
                window.clearTimeout(timer);
            };
        }

        previousMessageCountRef.current = messages.length;
    }, [messages, loading]);

    if (loading) {
        return (
            <div className="message-list" ref={scrollerRef}>
                <div className="message-list-container">
                    <p className="message-list-loading">Loading chat...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="message-list" ref={scrollerRef}>
            <div className="message-list-container">
                {!messages.length && !sending && (
                    <div className="message-list-empty">
                        <span aria-hidden="true">✦</span>
                        <h2>What’s on your mind?</h2>
                        <p>Ask a question or attach an image to get started.</p>
                        {onChooseProject && (
                            <div className="chat-project-start">
                                <div className="chat-project-actions">
                                    <button type="button" onClick={onChooseProject}>
                                        {projectName
                                            ? `📁 ${projectName} · Change folder`
                                            : "📁 Choose project folder"}
                                    </button>
                                    {projectName && onClearProject && (
                                        <button
                                            type="button"
                                            className="chat-project-remove"
                                            onClick={onClearProject}
                                            aria-label="Remove project folder from this chat"
                                            title="Remove folder from this chat"
                                        >
                                            ×
                                        </button>
                                    )}
                                </div>
                                {projectStatus && <small role="status">{projectStatus}</small>}
                                {projectName && (
                                    <small>
                                        Describe a project change in the message box below.
                                    </small>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {!!messages.length && onChooseProject && (
                    <div className="chat-project-toolbar">
                        <span>{projectName ? `📁 ${projectName}` : "Coding agent"}</span>
                        <button type="button" onClick={onChooseProject}>
                            {projectName ? "Change folder" : "Choose project folder"}
                        </button>
                        {projectName && onClearProject && (
                            <button
                                type="button"
                                className="chat-project-remove"
                                onClick={onClearProject}
                                aria-label="Remove project folder from this chat"
                                title="Remove folder from this chat"
                            >
                                ×
                            </button>
                        )}
                        {projectStatus && <small role="status">{projectStatus}</small>}
                    </div>
                )}

                {projectConfirmation && (
                    <div
                        className="chat-project-confirm-backdrop"
                        role="presentation"
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget)
                                onCancelProjectAction?.();
                        }}
                    >
                        <section
                            className="chat-project-confirm"
                            role="alertdialog"
                            aria-modal="true"
                            aria-labelledby="project-confirm-title"
                            aria-describedby="project-confirm-message"
                        >
                            <h2 id="project-confirm-title">{projectConfirmation.title}</h2>
                            <p id="project-confirm-message">{projectConfirmation.message}</p>
                            <div className="chat-project-confirm-actions">
                                <button
                                    type="button"
                                    className="chat-project-confirm-cancel"
                                    onClick={onCancelProjectAction}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    className={
                                        projectConfirmation.destructive
                                            ? "chat-project-confirm-destructive"
                                            : "chat-project-confirm-primary"
                                    }
                                    onClick={onConfirmProjectAction}
                                >
                                    {projectConfirmation.confirmLabel}
                                </button>
                            </div>
                        </section>
                    </div>
                )}

                {appliedProjectChanges && (
                    <section
                        className="chat-project-plan chat-project-review-actions"
                        aria-label="Review applied changes"
                    >
                        <h3>Changes applied to your project</h3>
                        <p>
                            They are visible in VS Code. Keep them or undo to restore the
                            previous files.
                        </p>
                        <div className="chat-project-plan-actions">
                            <button
                                type="button"
                                disabled={projectBusy}
                                onClick={onKeepProjectChanges}
                            >
                                Keep changes
                            </button>
                            <button
                                type="button"
                                className="chat-project-reject"
                                disabled={projectBusy}
                                onClick={onUndoProjectChanges}
                            >
                                Undo changes
                            </button>
                        </div>
                    </section>
                )}

                {projectPlan && projectPlan.length > 0 && (
                    <section className="chat-project-plan">
                        <h3>
                            Review proposed changes{" "}
                            <small>
                                {selectedProjectOperations.length}/{projectPlan.length} selected
                            </small>
                        </h3>
                        {projectPlan.map((operation, index) => (
                            <details key={`${operation.path}-${index}`} open={index === 0}>
                                <summary>
                                    <input
                                        type="checkbox"
                                        checked={selectedProjectOperations.includes(index)}
                                        onChange={() =>
                                            setSelectedProjectOperations((current) =>
                                                current.includes(index)
                                                    ? current.filter((item) => item !== index)
                                                    : [...current, index],
                                            )
                                        }
                                    />
                                    <span className={`chat-project-op ${operation.type}`}>
                                        {operation.type}
                                    </span>
                                    <code>{operation.path}</code>
                                </summary>
                                <p>{operation.explanation}</p>
                                {operation.type !== "delete" && (
                                    <pre>
                                        <span className="chat-diff-heading">Original</span>
                                        {(originalFiles?.get(operation.path) || "")
                                            .split("\n")
                                            .map((line, lineIndex) => (
                                                <span className="chat-diff-old" key={`o-${lineIndex}`}>
                                                    − {line}
                                                    {"\n"}
                                                </span>
                                            ))}
                                        <span className="chat-diff-heading">Proposed</span>
                                        {(operation.content || "")
                                            .split("\n")
                                            .map((line, lineIndex) => (
                                                <span className="chat-diff-new" key={`n-${lineIndex}`}>
                                                    + {line}
                                                    {"\n"}
                                                </span>
                                            ))}
                                    </pre>
                                )}
                                {operation.type === "delete" && (
                                    <p className="chat-project-delete-warning">
                                        This file will be deleted only after approval.
                                    </p>
                                )}
                            </details>
                        ))}
                        <div className="chat-project-plan-actions">
                            <button
                                type="button"
                                disabled={!selectedProjectOperations.length || projectBusy}
                                onClick={() => onApplyProjectPlan?.(selectedProjectOperations)}
                            >
                                Approve and apply selected
                            </button>
                            <button
                                type="button"
                                className="chat-project-reject"
                                disabled={projectBusy}
                                onClick={onRejectProjectPlan}
                            >
                                Reject changes
                            </button>
                        </div>
                    </section>
                )}

                {messages.map((message, index) => (
                    <Message
                        key={`${message.role}-${index}`}
                        message={message}
                        isNew={index === highlightedMessageIndex}
                        onImageClick={setZoomedImageUrl}
                    />
                ))}

                {(sending || projectPlanning) && (
                    <div className="typing-message">
                        <div className="typing-dots">
                            <span></span>
                            <span></span>
                            <span></span>
                        </div>
                    </div>
                )}
            </div>

            {zoomedImageUrl && (
                <button
                    type="button"
                    className="message-image-modal"
                    aria-label="Close image preview"
                    onClick={() => setZoomedImageUrl(null)}
                >
                    <img
                        className="message-image-modal-content"
                        src={zoomedImageUrl}
                        alt="Zoomed chat attachment"
                    />
                </button>
            )}
        </div>
    );
};

export default MessageList;
