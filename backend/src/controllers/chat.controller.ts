import { Response } from "express";
import { AuthRequest } from "../types/auth.types";
import { generateAllResponse } from "../services/gemini.service";
import Chat from "../models/Chat";
import { uploadImageBuffer, deleteImage } from "../utils/uploadImage";
import { extractFileContent } from "../services/files/file-extractor.service";
import { uploadFileBuffer, deleteFile } from "../services/files/file-storage.service";

export const chat = async (req: AuthRequest, res: Response) => {

    const uploadedImages: {
        url: string;
        publicId: string;
    }[] = [];

    const storedFiles: {
        url: string;
        publicId: string;
        name: string;
        mimetype: string;
        size: number;
        content: string;
    }[] = [];

    try {
        const { chatId } = req.body; // استقبلنا الـ chatId عشان نعرف أي شات عم نحكي فيه
        const prompt =
            typeof req.body.prompt === "string" ? req.body.prompt : "";
        const uploadedFiles = req.files as {
            [fieldname: string]: Express.Multer.File[];
        };
        const images = uploadedFiles?.image || [];
        const files = uploadedFiles?.file || [];

        if (!prompt.trim() && images.length === 0 && files.length === 0) {
            return res.status(400).json({
                success: false,
                message: "A prompt or attachment is required",
            });
        }

        if (!req.user || !req.user.userId) {
            return res.status(401).json({
                success: false,
                message: "User not authenticated",
            });
        }

        let chatDoc;

        // لو تم إرسال chatId حقيقي، بنبحث عنه بالداتابيس
        if (chatId && chatId.length === 24) { // للتأكد أنه MongoDB ObjectId صالح
            chatDoc = await Chat.findOne({
                _id: chatId,
                userId: req.user.userId,
            });
        }

        // لو ما في chatId أو ما لقينا الشات، بننشئ شات جديد كلياً
        if (!chatDoc) {
            chatDoc = new Chat({
                userId: req.user.userId,
                messages: [],
            });
        }

        // استخراج الـ history الخاص بهذا الشات فقط للـ AI
        const history = chatDoc.messages.map((message) => ({
            role: message.role,
            content: message.content,
        }));

        const previousFiles = chatDoc.messages
            .flatMap((message) => message.files || [])
            .filter((file) => Boolean(file.content))
            .slice(-5)
            .map((file) => ({
                name: file.name,
                content: file.content,
            }));

        for (const image of images) {
            const uploadResult = await uploadImageBuffer(
                image.buffer,
                "chat-ai"
            );

            uploadedImages.push({
                url: uploadResult.url,
                publicId: uploadResult.publicId,
            });
        }

        for (const file of files) {
            const extracted = await extractFileContent(file);

            const uploadResult = await uploadFileBuffer(
                file.buffer,
                file.originalname,
                file.mimetype
            );

            storedFiles.push({
                url: uploadResult.url,
                publicId: uploadResult.publicId,
                name: extracted.name,
                mimetype: extracted.mimetype,
                size: extracted.size,
                content: extracted.content,
            });
        }

        // توليد الرد من Gemini
        const isNewChat = chatDoc.isNew;
        const generated = await generateAllResponse(
            prompt,
            images,
            history,
            isNewChat,
            [
                ...previousFiles,
                ...storedFiles.map((file) => ({
                    name: file.name,
                    content: file.content,
                })),
            ].slice(-5)
        );
        const response = generated.response;

        if (isNewChat && generated.title) {
            chatDoc.title = generated.title;
        } else if (isNewChat) {
            chatDoc.title =
                prompt.trim().slice(0, 60) ||
                (images.length > 0 && files.length > 0
                    ? "Image and file question"
                    : images.length > 0
                        ? "Image question"
                        : "File analysis");
        }

        // حفظ رسالة المستخدم
        chatDoc.messages.push({
            role: "user",
            content: prompt,
            ...(uploadedImages.length > 0 && {
                images: uploadedImages,
            }),
            ...(storedFiles.length > 0 && {
                files: storedFiles,
            }),
        });

        // حفظ رد الـ AI
        chatDoc.messages.push({
            role: "assistant",
            content: response,
        });

        await chatDoc.save();

        return res.status(200).json({
            success: true,
            message: "Response generated successfully",
            data: {
                response,
                title: chatDoc.title,
                chatId: chatDoc._id,
                messages: chatDoc.messages,
                ...(uploadedImages.length > 0 && {
                    images: uploadedImages,
                }),
                ...(storedFiles.length > 0 && {
                    files: storedFiles.map((file) => ({
                        url: file.url,
                        publicId: file.publicId,
                        name: file.name,
                        mimetype: file.mimetype,
                        size: file.size,
                    })),
                }),
            },
        });

    } catch (error) {
        console.error("Chat error:", error);

        await Promise.allSettled([
            ...uploadedImages.map((image) =>
                deleteImage(image.publicId)
            ),
            ...storedFiles.map((file) =>
                deleteFile(file.publicId)
            ),
        ]);

        return res.status(500).json({
            success: false,
            message: (error as Error).message,
        });
    }
};

export const getChat = async (req: AuthRequest, res: Response) => {
    try {
        if (!req.user || !req.user.userId) {
            return res.status(401).json({
                success: false,
                message: "User not authenticated",
            });
        }

        const chatId = req.query.chatId ? String(req.query.chatId) : undefined;

        // لو طالبين شات محدد بالـ ID
        if (chatId && chatId.length === 24) {
            const singleChat = await Chat.findOne({
                _id: chatId,
                userId: req.user.userId,
            });

            return res.status(200).json({
                success: true,
                data: singleChat ? singleChat.messages : [],
            });
        }

        // لو ما حددنا شات، بنجيب كل الشاتات الخاصة باليوزر (عشان Sidebar)
        const allChats = await Chat.find({ userId: req.user.userId }).sort({ updatedAt: -1 });

        return res.status(200).json({
            success: true,
            data: allChats, // بنرجع مصفوفة الشاتات كلها
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: (error as Error).message,
        });
    }
};


export const deleteChat = async (
    req: AuthRequest,
    res: Response
) => {
    try {
        if (!req.user || !req.user.userId) {
            return res.status(401).json({
                success: false,
                message: "User not authenticated",
            });
        }

        const { chatId } = req.params;

        if (!chatId || chatId.length !== 24) {
            return res.status(400).json({
                success: false,
                message: "Invalid chat ID",
            });
        }

        // مهم جدًا:
        // نتأكد أن الشات ملك لهذا المستخدم
        const chatDoc = await Chat.findOne({
            _id: chatId,
            userId: req.user.userId,
        });

        if (!chatDoc) {
            return res.status(404).json({
                success: false,
                message: "Chat not found",
            });
        }

        // نجمع كل صور الشات
        const images = chatDoc.messages.flatMap(
            (message) => message.images || []
        );

        const files = chatDoc.messages.flatMap(
            (message) => message.files || []
        );

        // حذف الصور والملفات من Cloudinary
        const deletionResults = await Promise.allSettled([
            ...images.map((image) => deleteImage(image.publicId)),
            ...files.map((file) => deleteFile(file.publicId)),
        ]);

        const hasDeletionError = deletionResults.some(
            (result) => result.status === "rejected"
        );

        if (hasDeletionError) {
            throw new Error("Failed to delete some chat attachments from Cloudinary");
        }

        // حذف الشات من MongoDB
        await Chat.deleteOne({
            _id: chatDoc._id,
            userId: req.user.userId,
        });

        return res.status(200).json({
            success: true,
            message: "Chat and attachments deleted successfully",
        });

    } catch (error) {
        console.error("Delete chat error:", error);

        return res.status(500).json({
            success: false,
            message: (error as Error).message,
        });
    }
};

export const editChat = async (req: AuthRequest, res: Response) => {
    try {
        if (!req.user || !req.user.userId) {
            return res.status(401).json({
                success: false,
                message: "User not authenticated",
            });
        }

        const { chatId } = req.params;
        const { title } = req.body;

        if (!chatId || chatId.length !== 24) {
            return res.status(400).json({
                success: false,
                message: "Invalid chat ID",
            });
        }

        if (!title || typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: "Chat title is required",
            });
        }

        const trimmedTitle = title.trim();

        if (trimmedTitle.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Chat title cannot exceed 100 characters",
            });
        }

        const chatDoc = await Chat.findOne({
            _id: chatId,
            userId: req.user.userId,
        });

        if (!chatDoc) {
            return res.status(404).json({
                success: false,
                message: "Chat not found",
            });
        }

        chatDoc.title = trimmedTitle;

        await chatDoc.save();

        return res.status(200).json({
            success: true,
            message: "Chat title updated successfully",
            data: {
                chatId: chatDoc._id,
                title: chatDoc.title,
            },
        });

    } catch (error) {
        console.error("Edit chat error:", error);

        return res.status(500).json({
            success: false,
            message: (error as Error).message,
        });
    }
}