import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import "./ChatLayout.css";
import Sidebar from "./Sidebar";
import ChatMain from "./components/ChatMain";
import useChatLayout from "./hooks/useChatLayout";

declare global {
    interface Window {
        showDirectoryPicker?: (options?: {
            mode?: "read" | "readwrite";
        }) => Promise<BrowserDirectoryHandle>;
    }
}
type BrowserFileHandle = {
    kind: "file";
    name: string;
    getFile(): Promise<File>;
    createWritable(): Promise<{
        write(data: string): Promise<void>;
        close(): Promise<void>;
    }>;
};
type BrowserDirectoryHandle = {
    kind: "directory";
    name: string;
    values(): AsyncIterable<BrowserDirectoryHandle | BrowserFileHandle>;
    getDirectoryHandle(
        name: string,
        options?: { create?: boolean },
    ): Promise<BrowserDirectoryHandle>;
    getFileHandle(
        name: string,
        options?: { create?: boolean },
    ): Promise<BrowserFileHandle>;
    removeEntry(name: string): Promise<void>;
    queryPermission(options: {
        mode: "read" | "readwrite";
    }): Promise<PermissionState>;
    requestPermission(options: {
        mode: "read" | "readwrite";
    }): Promise<PermissionState>;
};
type ProjectOperation = {
    type: "create" | "update" | "delete";
    path: string;
    content?: string;
    explanation?: string;
};
type ProjectFile = { path: string; content: string };
type AppliedProjectChange = {
    operation: ProjectOperation;
    originalContent?: string;
};
const ignoredDirectories = new Set([
    ".git",
    "node_modules",
    "dist",
    "build",
    "coverage",
    ".next",
    ".turbo",
    "vendor",
]);
const sourceExtensions = new Set([
    ".ts",
    ".tsx",
    ".js",
    ".jsx",
    ".json",
    ".html",
    ".css",
    ".scss",
    ".md",
    ".py",
    ".java",
    ".go",
    ".rs",
    ".cs",
    ".php",
    ".rb",
    ".vue",
    ".svelte",
    ".xml",
    ".yaml",
    ".yml",
    ".toml",
    ".sql",
    ".sh",
    ".txt",
]);
const sensitivePath = (path: string) =>
    /(^|\/)\.env(?:\.|$)/i.test(path) ||
    /(^|\/)(secrets?|credentials?)(\/|\.|$)/i.test(path) ||
    /\.(pem|key|p12|pfx)$/i.test(path) ||
    /(secret|credential)/i.test(path.split("/").pop() || "");

const readProjectFiles = async (
    root: BrowserDirectoryHandle,
): Promise<ProjectFile[]> => {
    const files: ProjectFile[] = [];
    let total = 0;
    const walk = async (
        directory: BrowserDirectoryHandle,
        prefix = "",
    ): Promise<void> => {
        for await (const entry of directory.values()) {
            if (files.length >= 60 || total >= 120000) return;
            const path = prefix ? `${prefix}/${entry.name}` : entry.name;
            if (entry.kind === "directory") {
                if (!ignoredDirectories.has(entry.name.toLowerCase()))
                    await walk(entry, path);
                continue;
            }
            const normalized = path.replace(/\\/g, "/");
            const extension = normalized
                .slice(normalized.lastIndexOf("."))
                .toLowerCase();
            if (sensitivePath(normalized) || !sourceExtensions.has(extension))
                continue;
            const file = await entry.getFile();
            if (file.size > 500000) continue;
            const content = (await file.text()).slice(
                0,
                Math.min(20000, 120000 - total),
            );
            if (content.includes("\u0000")) continue;
            files.push({ path: normalized, content });
            total += content.length;
        }
    };
    await walk(root);
    return files;
};

const PROJECT_DB = "chat-ai-project-workspace";
const PROJECT_STORE = "handles";
const openProjectStore = (): Promise<IDBDatabase> =>
    new Promise((resolve, reject) => {
        const request = indexedDB.open(PROJECT_DB, 1);
        request.onupgradeneeded = () =>
            request.result.createObjectStore(PROJECT_STORE);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
const saveProjectHandle = async (
    handle: BrowserDirectoryHandle,
    chatId: string | null,
) => {
    const db = await openProjectStore();
    await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(PROJECT_STORE, "readwrite");
        tx.objectStore(PROJECT_STORE).put(handle, chatId || "active");
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
    db.close();
};
const removeProjectHandle = async (chatId: string | null) => {
    try {
        const db = await openProjectStore();
        await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(PROJECT_STORE, "readwrite");
            tx.objectStore(PROJECT_STORE).delete(chatId || "active");
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
        db.close();
    } catch {
        /* Ignore unavailable IndexedDB. */
    }
};
const loadProjectHandle = async (
    chatId: string | null,
): Promise<BrowserDirectoryHandle | null> => {
    try {
        const db = await openProjectStore();
        const handle = await new Promise<BrowserDirectoryHandle | null>(
            (resolve, reject) => {
                const request = db
                    .transaction(PROJECT_STORE, "readonly")
                    .objectStore(PROJECT_STORE)
                    .get(chatId || "active");
                request.onsuccess = () => resolve(request.result || null);
                request.onerror = () => reject(request.error);
            },
        );
        db.close();
        return handle;
    } catch {
        return null;
    }
};

const ChatLayout = () => {
    const { accessToken } = useAuth();
    const [project, setProject] = useState<BrowserDirectoryHandle | null>(null);
    const [projectFiles, setProjectFiles] = useState<ProjectFile[]>([]);
    const [projectStatus, setProjectStatus] = useState("");
    const [projectBusy, setProjectBusy] = useState(false);
    const [projectPlanning, setProjectPlanning] = useState(false);
    const projectPlanAbortRef = useRef<AbortController | null>(null);
    const [projectPlan, setProjectPlan] = useState<ProjectOperation[]>([]);
    const [originalFiles, setOriginalFiles] = useState<Map<string, string>>(
        new Map(),
    );
    const [appliedProjectChanges, setAppliedProjectChanges] = useState<
        AppliedProjectChange[] | null
    >(null);
    const [projectConfirmation, setProjectConfirmation] = useState<{
        title: string;
        message: string;
        confirmLabel: string;
        destructive?: boolean;
        onConfirm: () => void | Promise<void>;
    } | null>(null);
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
        recordCodingChat,
    } = useChatLayout();

    useEffect(() => {
        void restoreProject(activeChatId || null);
        // Restore the folder linked to the active chat once on mount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const clearProject = async () => {
        await removeProjectHandle(activeChatId || null);
        setProject(null);
        setProjectFiles([]);
        setOriginalFiles(new Map());
        setProjectPlan([]);
        setAppliedProjectChanges(null);
        setProjectStatus(
            "Project folder removed from this chat. Your files were not deleted.",
        );
    };

    const restoreProject = async (chatId: string | null) => {
        const handle = await loadProjectHandle(chatId);
        if (!handle) {
            setProject(null);
            setProjectFiles([]);
            setOriginalFiles(new Map());
            setProjectPlan([]);
            return;
        }
        try {
            const permission = await handle.queryPermission({ mode: "readwrite" });
            if (
                permission !== "granted" &&
                (await handle.queryPermission({ mode: "read" })) !== "granted"
            ) {
                setProject(null);
                setProjectStatus(
                    "Project folder is saved. Choose it again to restore access.",
                );
                return;
            }
            const files = await readProjectFiles(handle);
            const originals = new Map<string, string>();
            for (const item of files) {
                const parts = item.path.split("/");
                let directory = handle;
                for (const part of parts.slice(0, -1))
                    directory = await directory.getDirectoryHandle(part);
                originals.set(
                    item.path,
                    await (
                        await (
                            await directory.getFileHandle(parts[parts.length - 1])
                        ).getFile()
                    ).text(),
                );
            }
            setProject(handle);
            setProjectFiles(files);
            setOriginalFiles(originals);
            setProjectPlan([]);
            setAppliedProjectChanges(null);
            setProjectStatus(
                `${files.length} source files restored from ${handle.name}.`,
            );
        } catch {
            setProject(null);
            setProjectStatus(
                "Project folder is saved. Choose it again to restore access.",
            );
        }
    };

    const startNewChat = () => {
        if (appliedProjectChanges) {
            setProjectStatus(
                "Keep or undo the current project changes before starting a new chat.",
            );
            return;
        }
        void removeProjectHandle(null);
        setProject(null);
        setProjectFiles([]);
        setOriginalFiles(new Map());
        setProjectPlan([]);
        setAppliedProjectChanges(null);
        setProjectStatus("");
        handleNewChat();
    };

    const selectChat = (chatId: string) => {
        if (appliedProjectChanges) {
            setProjectStatus(
                "Keep or undo the current project changes before switching chats.",
            );
            return;
        }
        void restoreProject(chatId);
        handleSelectChat(chatId);
    };

    const chooseProject = async () => {
        if (appliedProjectChanges) {
            setProjectStatus(
                "Keep or undo the current project changes before changing folders.",
            );
            return;
        }
        if (!window.showDirectoryPicker) {
            setProjectStatus(
                "Project folders require Chrome or Edge on localhost or HTTPS.",
            );
            return;
        }
        try {
            const handle = await window.showDirectoryPicker({ mode: "read" });
            setProject(handle);
            setProjectPlan([]);
            setAppliedProjectChanges(null);
            setProjectStatus(`Reading ${handle.name}…`);
            try {
                await saveProjectHandle(handle, activeChatId || null);
            } catch {
                /* Browser may not support persistent directory handles. */
            }
            const files = await readProjectFiles(handle);
            setProjectFiles(files);
            const originals = new Map<string, string>();
            for (const item of files) {
                const parts = item.path.split("/");
                let directory = handle;
                for (const part of parts.slice(0, -1))
                    directory = await directory.getDirectoryHandle(part);
                originals.set(
                    item.path,
                    await (
                        await (
                            await directory.getFileHandle(parts[parts.length - 1])
                        ).getFile()
                    ).text(),
                );
            }
            setOriginalFiles(originals);
            setProjectStatus(
                `${files.length} source files ready. Secrets and generated folders are excluded.`,
            );
        } catch (error) {
            if (error instanceof DOMException && error.name === "AbortError") return;
            setProjectStatus(
                error instanceof Error
                    ? error.message
                    : "Could not read project folder.",
            );
        }
    };

    const requestProjectPlan = async (
        instruction: string,
        images: File[] = [],
    ) => {
        const task =
            instruction.trim() ||
            (images.length
                ? "Analyze the attached image and use it as a visual reference for the project."
                : "");
        if (!project || !accessToken || !task) {
            setProjectStatus("Choose a folder and enter a coding task first.");
            return;
        }
        if (appliedProjectChanges) {
            setProjectStatus(
                "Keep or undo the current project changes before requesting another plan.",
            );
            return;
        }
        const controller = new AbortController();
        projectPlanAbortRef.current = controller;
        setProjectPlanning(true);
        setProjectBusy(true);
        setProjectStatus("Analyzing project…");
        setProjectPlan([]);
        let codingChatId: string | undefined;
        try {
            codingChatId = await recordCodingChat(
                task,
                project.name,
                "start",
                undefined,
                undefined,
                images,
            );
            if (controller.signal.aborted) return;
            await saveProjectHandle(project, codingChatId);
            await removeProjectHandle(null);
            const apiUrl = process.env.REACT_APP_API_URL || "http://localhost:5000";
            const formData = new FormData();
            formData.append("instruction", task);
            formData.append("projectName", project.name);
            formData.append("files", JSON.stringify(projectFiles));
            if (images[0]) {
                formData.append("imageAttached", "true");
                formData.append("image", images[0]);
            }
            const response = await fetch(
                `${apiUrl.replace(/\/$/, "")}/api/coding-agent/plan`,
                {
                    method: "POST",
                    headers: { Authorization: `Bearer ${accessToken}` },
                    body: formData,
                    signal: controller.signal,
                },
            );
            const result = await response.json().catch(() => null);
            if (controller.signal.aborted) return;
            if (!response.ok || !result?.success)
                throw new Error(
                    result?.message ||
                    (response.status === 503
                        ? "The AI model is temporarily busy. Your files are unchanged; retry shortly."
                        : `Request failed (${response.status})`),
                );
            const operations = Array.isArray(result.data?.operations)
                ? result.data.operations
                : [];
            const summary =
                result.data.summary || "Review the proposed changes below.";
            setProjectPlan(operations);
            setProjectStatus(
                operations.length
                    ? summary
                    : result.data.questions?.join(" ") ||
                    "No file changes were proposed. Add more detail and try again.",
            );
            await recordCodingChat(
                task,
                project.name,
                "complete",
                summary,
                codingChatId,
            );
        } catch (error) {
            if (
                controller.signal.aborted ||
                (error instanceof DOMException && error.name === "AbortError")
            ) {
                setProjectPlan([]);
                setProjectStatus(
                    "Request stopped. Your project files were not changed.",
                );
                return;
            }
            const message =
                error instanceof Error
                    ? error.message
                    : "Could not create a coding plan.";
            setProjectStatus(message);
            if (codingChatId) {
                try {
                    await recordCodingChat(
                        task,
                        project.name,
                        "complete",
                        `I couldn't prepare the coding plan: ${message}`,
                        codingChatId,
                    );
                } catch {
                    /* Keep the visible error even if history update fails. */
                }
            }
        } finally {
            if (projectPlanAbortRef.current === controller)
                projectPlanAbortRef.current = null;
            setProjectPlanning(false);
            setProjectBusy(false);
        }
    };

    const stopProjectPlan = () => {
        if (!projectPlanning || !projectPlanAbortRef.current) return;
        projectPlanAbortRef.current.abort();
        projectPlanAbortRef.current = null;
        setProjectPlanning(false);
        setProjectBusy(false);
    };

    const rejectProjectPlan = () => {
        if (!projectPlan.length || projectBusy) return;
        setProjectPlan([]);
        setProjectStatus(
            "Proposed changes rejected. Your project files were not changed.",
        );
    };

    const applyProjectPlan = async (selected: number[]) => {
        if (!project || !selected.length) return;
        const operationsToApply = selected
            .map((index) => projectPlan[index])
            .filter((operation): operation is ProjectOperation => Boolean(operation));
        if (appliedProjectChanges) {
            setProjectStatus(
                "Keep or undo the previous changes before applying another plan.",
            );
            return;
        }
        const deletes = operationsToApply.filter(
            (operation) => operation.type === "delete",
        );
        setProjectConfirmation({
            title: deletes.length
                ? "Apply these project changes?"
                : "Apply selected changes?",
            message: `${operationsToApply.length} change${operationsToApply.length === 1 ? "" : "s"} will be written to ${project.name}.${deletes.length ? ` ${deletes.length} file${deletes.length === 1 ? "" : "s"} will be deleted.` : ""} You can undo them afterward.`,
            confirmLabel: deletes.length ? "Apply changes" : "Apply changes",
            destructive: deletes.length > 0,
            onConfirm: () => {
                setProjectConfirmation(null);
                void performProjectPlan(operationsToApply);
            },
        });
        return;
    };

    const performProjectPlan = async (operationsToApply: ProjectOperation[]) => {
        if (!project) return;
        setProjectBusy(true);
        try {
            const permission =
                (await project.queryPermission({ mode: "readwrite" })) === "granted"
                    ? "granted"
                    : await project.requestPermission({ mode: "readwrite" });
            if (permission !== "granted") {
                setProjectStatus(
                    "Write permission was not granted. No files were changed.",
                );
                return;
            }
            const paths = operationsToApply.map((operation) =>
                operation.path.replace(/\\/g, "/").toLowerCase(),
            );
            if (new Set(paths).size !== paths.length)
                throw new Error(
                    "Plan contains duplicate paths. Generate a fresh plan.",
                );
            const prepared: Array<{ operation: ProjectOperation; parts: string[] }> =
                [];
            for (const operation of operationsToApply) {
                const parts = operation.path.replace(/\\/g, "/").split("/");
                if (
                    parts.some(
                        (part) =>
                            !part ||
                            part === "." ||
                            part === ".." ||
                            ignoredDirectories.has(part.toLowerCase()),
                    ) ||
                    sensitivePath(operation.path)
                )
                    throw new Error(`Blocked unsafe path: ${operation.path}`);
                let directory = project;
                let missingParent = false;
                for (const part of parts.slice(0, -1)) {
                    if (missingParent) break;
                    try {
                        directory = await directory.getDirectoryHandle(part);
                    } catch (error) {
                        if (
                            operation.type === "create" &&
                            error instanceof DOMException &&
                            error.name === "NotFoundError"
                        ) {
                            missingParent = true;
                            break;
                        }
                        throw error;
                    }
                }
                const filename = parts[parts.length - 1];
                if (operation.type === "create" && !missingParent) {
                    try {
                        await directory.getFileHandle(filename);
                        throw new Error(`File already exists: ${operation.path}`);
                    } catch (error) {
                        if (
                            error instanceof Error &&
                            error.message.startsWith("File already exists:")
                        )
                            throw error;
                        if (
                            !(error instanceof DOMException && error.name === "NotFoundError")
                        )
                            throw error;
                    }
                } else if (operation.type !== "create") {
                    const current = await (
                        await directory.getFileHandle(filename)
                    ).getFile();
                    const snapshot = originalFiles.get(operation.path);
                    if (snapshot === undefined || (await current.text()) !== snapshot)
                        throw new Error(
                            `${operation.path} changed since planning. Nothing was applied; create a fresh plan.`,
                        );
                }
                prepared.push({ operation, parts });
            }
            const changesToUndo: AppliedProjectChange[] = prepared.map(
                ({ operation }) => ({
                    operation,
                    originalContent:
                        operation.type === "create"
                            ? undefined
                            : originalFiles.get(operation.path),
                }),
            );
            for (const { operation, parts } of prepared) {
                let directory = project;
                for (const part of parts.slice(0, -1))
                    directory = await directory.getDirectoryHandle(part, {
                        create: operation.type === "create",
                    });
                const filename = parts[parts.length - 1];
                if (operation.type === "delete") {
                    await directory.removeEntry(filename);
                    continue;
                }
                const file = await directory.getFileHandle(filename, {
                    create: operation.type === "create",
                });
                const writable = await file.createWritable();
                await writable.write(operation.content || "");
                await writable.close();
            }
            const refreshed = await readProjectFiles(project);
            const originals = new Map<string, string>();
            for (const item of refreshed) {
                const parts = item.path.split("/");
                let directory = project;
                for (const part of parts.slice(0, -1))
                    directory = await directory.getDirectoryHandle(part);
                originals.set(
                    item.path,
                    await (
                        await (
                            await directory.getFileHandle(parts[parts.length - 1])
                        ).getFile()
                    ).text(),
                );
            }
            setProjectFiles(refreshed);
            setOriginalFiles(originals);
            setProjectPlan([]);
            setAppliedProjectChanges(changesToUndo);
            setProjectStatus(
                "Changes are in your project and visible in VS Code. Choose Keep to finish or Undo to restore the previous files.",
            );
        } catch (error) {
            setProjectStatus(
                error instanceof Error ? error.message : "Could not apply changes.",
            );
        } finally {
            setProjectBusy(false);
        }
    };

    const finishProjectChanges = () => {
        if (!appliedProjectChanges || projectBusy) return;
        setAppliedProjectChanges(null);
        setProjectStatus(
            "Changes kept in your project. They remain available in VS Code.",
        );
    };

    const undoProjectChanges = async () => {
        if (!project || !appliedProjectChanges || projectBusy) return;
        setProjectConfirmation({
            title: "Undo these changes?",
            message:
                "The previous versions of changed files will be restored, newly created files removed, and deleted files restored. Files changed since applying will be left untouched.",
            confirmLabel: "Undo changes",
            destructive: true,
            onConfirm: () => {
                setProjectConfirmation(null);
                void performUndoProjectChanges();
            },
        });
    };

    const performUndoProjectChanges = async () => {
        if (!project || !appliedProjectChanges || projectBusy) return;
        setProjectBusy(true);
        try {
            const permission =
                (await project.queryPermission({ mode: "readwrite" })) === "granted"
                    ? "granted"
                    : await project.requestPermission({ mode: "readwrite" });
            if (permission !== "granted") {
                setProjectStatus(
                    "Write permission was not granted. Changes were not undone.",
                );
                return;
            }
            const paths = appliedProjectChanges.map(({ operation }) =>
                operation.path.replace(/\\/g, "/").toLowerCase(),
            );
            if (new Set(paths).size !== paths.length)
                throw new Error(
                    "Undo stopped: duplicate paths were found. No files were changed.",
                );
            const prepared: Array<{ change: AppliedProjectChange; parts: string[] }> =
                [];
            for (const change of appliedProjectChanges) {
                const { operation } = change;
                const parts = operation.path.replace(/\\/g, "/").split("/");
                if (
                    parts.some(
                        (part) =>
                            !part ||
                            part === "." ||
                            part === ".." ||
                            ignoredDirectories.has(part.toLowerCase()),
                    ) ||
                    sensitivePath(operation.path)
                )
                    throw new Error(`Undo blocked for unsafe path: ${operation.path}`);
                let directory = project;
                for (const part of parts.slice(0, -1))
                    directory = await directory.getDirectoryHandle(part);
                const filename = parts[parts.length - 1];
                if (operation.type === "create") {
                    const file = await (
                        await directory.getFileHandle(filename)
                    ).getFile();
                    if ((await file.text()) !== (operation.content || ""))
                        throw new Error(
                            `Undo stopped: ${operation.path} changed after applying. No files were undone.`,
                        );
                } else if (operation.type === "delete") {
                    try {
                        await directory.getFileHandle(filename);
                        throw new Error(
                            `Undo stopped: ${operation.path} now exists. No files were undone.`,
                        );
                    } catch (error) {
                        if (
                            error instanceof Error &&
                            error.message.startsWith("Undo stopped:")
                        )
                            throw error;
                        if (
                            !(error instanceof DOMException && error.name === "NotFoundError")
                        )
                            throw error;
                    }
                } else {
                    const file = await (
                        await directory.getFileHandle(filename)
                    ).getFile();
                    if ((await file.text()) !== (operation.content || ""))
                        throw new Error(
                            `Undo stopped: ${operation.path} changed after applying. No files were undone.`,
                        );
                }
                prepared.push({ change, parts });
            }
            for (const { change, parts } of prepared) {
                let directory = project;
                for (const part of parts.slice(0, -1))
                    directory = await directory.getDirectoryHandle(part, {
                        create: change.operation.type === "delete",
                    });
                const filename = parts[parts.length - 1];
                if (change.operation.type === "create") {
                    await directory.removeEntry(filename);
                    continue;
                }
                const file = await directory.getFileHandle(filename, {
                    create: change.operation.type === "delete",
                });
                const writable = await file.createWritable();
                await writable.write(change.originalContent || "");
                await writable.close();
            }
            const refreshed = await readProjectFiles(project);
            const originals = new Map<string, string>();
            for (const item of refreshed) {
                const parts = item.path.split("/");
                let directory = project;
                for (const part of parts.slice(0, -1))
                    directory = await directory.getDirectoryHandle(part);
                originals.set(
                    item.path,
                    await (
                        await (
                            await directory.getFileHandle(parts[parts.length - 1])
                        ).getFile()
                    ).text(),
                );
            }
            setProjectFiles(refreshed);
            setOriginalFiles(originals);
            setAppliedProjectChanges(null);
            setProjectStatus(
                "Changes undone. The original project files have been restored.",
            );
        } catch (error) {
            setProjectStatus(
                error instanceof Error
                    ? error.message
                    : "Could not undo project changes.",
            );
        } finally {
            setProjectBusy(false);
        }
    };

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
                onToggle={() => setIsSidebarOpen((isOpen) => !isOpen)}
                onSelectChat={selectChat}
                onNewChat={startNewChat}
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
                projectName={project?.name || null}
                projectStatus={projectStatus}
                onClearProject={() => void clearProject()}
                projectPlan={projectPlan}
                projectBusy={projectBusy}
                projectPlanning={projectPlanning}
                onStopProjectPlan={stopProjectPlan}
                originalFiles={originalFiles}
                onChooseProject={() => void chooseProject()}
                onCreateProjectPlan={(instruction, images) =>
                    void requestProjectPlan(instruction, images)
                }
                onApplyProjectPlan={(selected) => void applyProjectPlan(selected)}
                onRejectProjectPlan={rejectProjectPlan}
                appliedProjectChanges={Boolean(appliedProjectChanges)}
                onKeepProjectChanges={finishProjectChanges}
                onUndoProjectChanges={() => void undoProjectChanges()}
                projectConfirmation={
                    projectConfirmation
                        ? {
                            title: projectConfirmation.title,
                            message: projectConfirmation.message,
                            confirmLabel: projectConfirmation.confirmLabel,
                            destructive: projectConfirmation.destructive,
                        }
                        : null
                }
                onConfirmProjectAction={() => void projectConfirmation?.onConfirm()}
                onCancelProjectAction={() => setProjectConfirmation(null)}
            />
        </div>
    );
};

export default ChatLayout;
