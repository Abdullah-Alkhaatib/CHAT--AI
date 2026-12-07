import { Router } from "express";
import { chat, getChat, deleteChat, editChat } from "../controllers/chat.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import upload from "../middleware/upload.middleware";

const router = Router();

router.post(
    "/",
    authMiddleware,
    upload.fields([
        { name: "image", maxCount: 10 },
        { name: "file", maxCount: 5 },
    ]),
    chat
);

router.get("/", authMiddleware, getChat);

router.delete("/:chatId", authMiddleware, deleteChat);

router.patch("/:chatId", authMiddleware, editChat);

export default router;