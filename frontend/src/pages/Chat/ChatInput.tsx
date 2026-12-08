
import {
    ClipboardEvent as ReactClipboardEvent,
    ChangeEvent,
    FormEvent,
    useEffect,
    useRef,
    useState,
} from "react";

import "./ChatInput.css";

interface ChatInputProps {
    onSend: (
        prompt: string,
        images: File[],
        files: File[]
    ) => void;
    onStop?: () => void;
    sending: boolean;
    onChooseProject?: () => void;
    projectSelected?: boolean;
    projectBusy?: boolean;
    projectPlanning?: boolean;
    onStopProjectPlan?: () => void;
    onCreateProjectPlan?: (instruction: string, images: File[]) => void;
}

interface SelectedImage {
    file: File;
    url: string;
}

const MAX_FILES = 5;
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_EXTENSIONS = [
    ".pdf", ".docx", ".xlsx", ".xls", ".csv",
    ".txt", ".md", ".js", ".jsx", ".ts", ".tsx",
    ".cs", ".py", ".java", ".html", ".css",
    ".json", ".xml", ".sql", ".yml", ".yaml",
];

const ChatInput = ({
    onSend,
    onStop,
    sending,
    onChooseProject,
    projectSelected = false,
    projectBusy = false,
    projectPlanning = false,
    onStopProjectPlan,
    onCreateProjectPlan,
}: ChatInputProps) => {
    const [prompt, setPrompt] = useState("");
    const [images, setImages] = useState<SelectedImage[]>([]);
    const [files, setFiles] = useState<File[]>([]);
    const [showAttachMenu, setShowAttachMenu] = useState(false);

    const imagesRef = useRef<SelectedImage[]>([]);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);

    useEffect(() => {
        imagesRef.current = images;
    }, [images]);

    useEffect(() => {
        return () => {
            imagesRef.current.forEach((image) =>
                URL.revokeObjectURL(image.url)
            );
        };
    }, []);

    useEffect(() => {
        const textarea = textareaRef.current;

        if (!textarea) return;

        textarea.style.height = "auto";

        const maxHeight = 160;

        if (textarea.scrollHeight <= maxHeight) {
            textarea.style.height = `${textarea.scrollHeight}px`;
            textarea.style.overflowY = "hidden";
        } else {
            textarea.style.height = `${maxHeight}px`;
            textarea.style.overflowY = "auto";
        }
    }, [prompt]);

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (sending || projectBusy) return;

        if (
            !prompt.trim() &&
            images.length === 0 &&
            files.length === 0
        ) {
            return;
        }

        if (projectSelected && onCreateProjectPlan) {
            onCreateProjectPlan(
                prompt.trim() || (images.length ? "Use the attached image as a visual reference for the project changes." : ""),
                images.map((image) => image.file)
            );
        } else {
            onSend(
                prompt,
                images.map((image) => image.file),
                files
            );
        }

        setPrompt("");
        setImages([]);
        setFiles([]);

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const handleKeyDown = (
        event: React.KeyboardEvent<HTMLTextAreaElement>
    ) => {
        if (
            event.key === "Enter" &&
            !event.shiftKey
        ) {
            event.preventDefault();

            if (
                !sending &&
                !projectBusy &&
                (
                    prompt.trim() ||
                    images.length > 0 ||
                    files.length > 0
                )
            ) {
                event.currentTarget.form?.requestSubmit();
            }
        }
    };

    const handleFileChange = (
        event: ChangeEvent<HTMLInputElement>
    ) => {
        const selectedFiles = Array.from(
            event.target.files || []
        );

        const newImages: SelectedImage[] = [];
        const newFiles: File[] = [];

        for (const file of selectedFiles) {
            if (file.type.startsWith("image/")) {
                if (images.length + newImages.length >= 10) {
                    alert("Maximum 10 images are allowed.");
                    continue;
                }

                newImages.push({
                    file,
                    url: URL.createObjectURL(file),
                });

                continue;
            }

            const extension = file.name
                .slice(file.name.lastIndexOf("."))
                .toLowerCase();

            if (!ALLOWED_EXTENSIONS.includes(extension)) {
                alert(`Unsupported file type: ${file.name}`);
                continue;
            }

            if (file.size > MAX_FILE_SIZE) {
                alert(`${file.name} exceeds the 10MB limit.`);
                continue;
            }

            if (files.length + newFiles.length >= MAX_FILES) {
                alert("Maximum 5 files are allowed.");
                break;
            }

            newFiles.push(file);
        }

        setImages((previous) => [...previous, ...newImages]);
        setFiles((previous) => [...previous, ...newFiles]);

        event.target.value = "";
    };

    const handlePasteImages = (
        event: ReactClipboardEvent<HTMLTextAreaElement>
    ) => {
        const imageFiles = Array.from(
            event.clipboardData.items
        )
            .filter((item) => item.type.startsWith("image/"))
            .map((item) => item.getAsFile())
            .filter((file): file is File => file !== null);

        if (imageFiles.length === 0) return;

        const remainingSlots = 10 - images.length;

        if (remainingSlots <= 0) {
            alert("Maximum 10 images are allowed.");
            return;
        }

        const pastedImages = imageFiles
            .slice(0, remainingSlots)
            .map((file) => ({
                file,
                url: URL.createObjectURL(file),
            }));

        setImages((previous) => [...previous, ...pastedImages]);

        event.preventDefault();
    };

    const handleRemoveImage = (imageIndex: number) => {
        setImages((previous) => {
            const imageToRemove = previous[imageIndex];

            if (imageToRemove) {
                URL.revokeObjectURL(imageToRemove.url);
            }

            return previous.filter((_, index) => index !== imageIndex);
        });
    };

    const handleRemoveFile = (fileIndex: number) => {
        setFiles((previous) =>
            previous.filter((_, index) => index !== fileIndex)
        );
    };

    const formatFileSize = (size: number) => {
        return size < 1024 * 1024
            ? `${(size / 1024).toFixed(1)} KB`
            : `${(size / (1024 * 1024)).toFixed(1)} MB`;
    };

    return (
        <div className="chat-input-wrapper">
            {(images.length > 0 || files.length > 0) && (
                <div className="chat-input-preview-list">
                    {images.map((image, index) => (
                        <div
                            key={`${image.file.name}-${index}`}
                            className="chat-input-preview-item"
                        >
                            <button
                                type="button"
                                className="chat-input-preview-remove"
                                aria-label={`Remove ${image.file.name}`}
                                onClick={() => handleRemoveImage(index)}
                            >
                                ×
                            </button>

                            <img
                                className="chat-input-preview-image"
                                src={image.url}
                                alt={image.file.name}
                            />
                        </div>
                    ))}

                    {files.map((file, index) => (
                        <div
                            key={`${file.name}-${index}`}
                            className="chat-input-file-preview"
                        >
                            <button
                                type="button"
                                className="chat-input-preview-remove"
                                aria-label={`Remove ${file.name}`}
                                onClick={() => handleRemoveFile(index)}
                            >
                                ×
                            </button>

                            <span className="chat-input-file-icon">
                                <span>FILE</span>
                            </span>

                            <div className="chat-input-file-info">
                                <span className="chat-input-file-name">
                                    {file.name}
                                </span>
                                <span className="chat-input-file-size">
                                    {formatFileSize(file.size)}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <form
                className="chat-input-container"
                onSubmit={handleSubmit}
            >
                <input
                    ref={fileInputRef}
                    type="file"
                    accept={[
                        "image/*",
                        ...ALLOWED_EXTENSIONS,
                    ].join(",")}
                    multiple
                    hidden
                    onChange={handleFileChange}
                />

                <div className="chat-input-attach-menu-wrap">
                    <button
                        type="button"
                        className="chat-input-attach-button"
                        onClick={() => setShowAttachMenu((open) => !open)}
                        disabled={sending || projectBusy}
                        aria-label="Attach or choose project"
                        aria-expanded={showAttachMenu}
                    >+</button>
                    {showAttachMenu && <div className="chat-input-attach-menu">
                        <button type="button" onClick={() => { setShowAttachMenu(false); fileInputRef.current?.click(); }}>Attach files or images</button>
                        {onChooseProject && <button type="button" onClick={() => { setShowAttachMenu(false); onChooseProject(); }}>Choose project folder</button>}
                    </div>}
                </div>

                <textarea
                    ref={textareaRef}
                    className="chat-input"
                    placeholder={projectSelected ? "Describe a project change…" : "Message AI..."}
                    rows={1}
                    value={prompt}
                    onChange={(event) => setPrompt(event.target.value)}
                    onKeyDown={handleKeyDown}
                    onPaste={handlePasteImages}
                    disabled={sending || projectBusy}
                />

                <button
                    type={sending || projectPlanning ? "button" : "submit"}
                    className={`chat-input-send-button ${sending || projectPlanning ? "is-sending" : ""
                        }`}
                    onClick={(event) => {
                        if (projectPlanning && onStopProjectPlan) {
                            event.preventDefault();
                            onStopProjectPlan();
                        } else if (sending && onStop) {
                            event.preventDefault();
                            onStop();
                        }
                    }}
                    disabled={
                        !sending &&
                        !projectBusy &&
                        !projectPlanning &&
                        !prompt.trim() &&
                        images.length === 0 &&
                        files.length === 0
                    }
                >
                    {sending || projectPlanning ? <span className="chat-input-stop-icon"></span> : projectBusy ? "…" : "↑"}
                </button>
            </form>

            {(images.length > 0 || files.length > 0) && (
                <p className="chat-input-selected-images">
                    {images.length} image(s) · {files.length} file(s) selected
                </p>
            )}

            <p className="chat-input-disclaimer">
                AI can make mistakes. Check important information.
            </p>
        </div>
    );
};

export default ChatInput;
