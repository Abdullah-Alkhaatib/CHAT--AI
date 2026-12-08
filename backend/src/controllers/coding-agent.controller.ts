import { Request, Response } from "express";
import { AuthRequest } from "../types/auth.types";
import Chat from "../models/Chat";
import { planCodeChanges } from "../services/coding-agent.service";
import { uploadImageBuffer } from "../utils/uploadImage";

export const recordCodingPlan = async (req: AuthRequest, res: Response) => {
    try {
        if (!req.user?.userId)
            return res
                .status(401)
                .json({ success: false, message: "User not authenticated" });
        const { chatId, instruction, projectName, summary, phase } = req.body ?? {};
        if (typeof instruction !== "string" || !instruction.trim()) {
            return res.status(400).json({ success: false, message: "Instruction is required" });
        }
        if (phase !== "start" && typeof summary !== "string") {
            return res.status(400).json({ success: false, message: "Plan summary is required" });
        }
        const imageFile = (req as AuthRequest & { file?: Express.Multer.File }).file;
        const uploadedImage = imageFile ? await uploadImageBuffer(imageFile.buffer, "chat-ai") : null;
        let chat =
            chatId && /^[a-f\d]{24}$/i.test(chatId)
                ? await Chat.findOne({ _id: chatId, userId: req.user.userId })
                : null;
        if (!chat) chat = new Chat({ userId: req.user.userId, messages: [] });
        const cleanInstruction = instruction.trim().slice(0, 8000);
        const pendingText = "Analyzing your project and preparing a reviewable plan…";
        if (phase === "start") {
            chat.messages.push({ role: "user", content: cleanInstruction, ...(uploadedImage ? { images: [uploadedImage] } : {}) });
            chat.messages.push({ role: "assistant", content: pendingText });
        } else {
            const lastAssistant = chat.messages[chat.messages.length - 1];
            if (lastAssistant?.role === "assistant" && lastAssistant.content === pendingText) {
                chat.messages[chat.messages.length - 1] = { role: "assistant", content: summary.trim().slice(0, 2000) };
            } else {
                chat.messages.push({ role: "user", content: cleanInstruction });
                chat.messages.push({ role: "assistant", content: summary.trim().slice(0, 2000) });
            }
        }
        if (!chat.title || chat.title === "New Chat") {
            const normalizedTitle = cleanInstruction.replace(/\s+/g, " ").trim();
            chat.title = normalizedTitle.length > 48 ? `${normalizedTitle.slice(0, 45)}...` : normalizedTitle;
        }
        await chat.save();
        return res
            .status(200)
            .json({
                success: true,
                data: { chatId: chat._id, title: chat.title, messages: chat.messages },
            });
    } catch (error) {
        return res
            .status(500)
            .json({
                success: false,
                message: error instanceof Error ? error.message : "Could not save coding task to chat history",
            });
    }
};

const MAX_FILES = 80;
const MAX_FILE_CHARS = 30_000;
const MAX_TOTAL_CONTEXT_CHARS = 120_000;

export const createCodingPlan = async (req: Request, res: Response) => {
    try {
        const { instruction, projectName, files: rawFiles, history: rawHistory } = req.body ?? {};
        const files = typeof rawFiles === "string" ? JSON.parse(rawFiles) : rawFiles;
        const history = typeof rawHistory === "string" ? JSON.parse(rawHistory) : rawHistory;

        if (typeof instruction !== "string" || instruction.trim().length < 2) {
            return res
                .status(400)
                .json({ success: false, message: "A coding instruction is required" });
        }
        if (!Array.isArray(files) || files.length > MAX_FILES) {
            return res
                .status(400)
                .json({
                    success: false,
                    message: `Provide up to ${MAX_FILES} project files`,
                });
        }

        let totalContextChars = 0;
        const normalizedFiles = files.map((file: any) => {
            if (
                !file ||
                typeof file.path !== "string" ||
                typeof file.content !== "string"
            ) {
                throw new Error(
                    "Each file must include a relative path and text content",
                );
            }
            const remaining = Math.max(
                0,
                MAX_TOTAL_CONTEXT_CHARS - totalContextChars,
            );
            const content = file.content.slice(
                0,
                Math.min(MAX_FILE_CHARS, remaining),
            );
            totalContextChars += content.length;
            return { path: file.path, content };
        });

        const normalizedHistory = Array.isArray(history)
            ? history
                .slice(-8)
                .filter(
                    (item: any) =>
                        (item?.role === "user" || item?.role === "assistant") &&
                        typeof item.content === "string",
                )
            : [];

        const image = (req as Request & { file?: Express.Multer.File }).file;
        if (req.headers["content-type"]?.includes("multipart/form-data") && req.body.imageAttached === "true" && !image) {
            return res.status(400).json({ success: false, message: "The attached image did not reach the server. Please attach it again." });
        }
        const plan = await planCodeChanges(
            instruction.trim().slice(0, 8000),
            typeof projectName === "string"
                ? projectName.slice(0, 200)
                : "VS Code workspace",
            normalizedFiles,
            normalizedHistory,
            image ? { mimeType: image.mimetype, data: image.buffer.toString("base64") } : undefined,
        );

        return res.status(200).json({ success: true, data: plan });
    } catch (error) {
        const status = Number((error as any)?.status || (error as any)?.code);
        const unavailable = [408, 429, 500, 502, 503, 504].includes(status);
        return res.status(unavailable ? 503 : 400).json({
            success: false,
            message: unavailable
                ? "The AI model is temporarily busy. Your project files were not changed; please retry in a moment."
                : error instanceof Error
                    ? error.message
                    : "Could not create coding plan",
        });
    }
};
