
import gemini from "../config/gemini";

interface ChatHistoryMessage {
    role: "user" | "assistant";
    content: string;
}

interface GeminiMessage {
    role: "user" | "model";
    parts: {
        text: string;
    }[];
}

interface GeminiFile {
    name: string;
    content: string;
}

const generateWithRetry = async (contents: GeminiMessage[]) => {
    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            return await gemini.models.generateContent({
                model: "gemini-3.5-flash-lite",
                contents,
            });
        } catch (error) {
            const status = (error as any)?.status;

            const isTemporaryError = [
                408,
                429,
                500,
                502,
                503,
                504,
            ].includes(Number(status));

            if (!isTemporaryError || attempt === maxAttempts) {
                throw error;
            }

            const delay = attempt * 2000;

            console.log(
                `Gemini request failed (${status}). Retrying in ${delay / 1000} seconds...`
            );

            await new Promise((resolve) => setTimeout(resolve, delay));
        }
    }

    throw new Error("Gemini API failed after multiple attempts");
};

export const generateAllResponse = async (
    prompt: string,
    images?: {
        buffer: Buffer;
        mimetype: string;
    }[],
    history: ChatHistoryMessage[] = [],
    generateTitle = false,
    files: GeminiFile[] = []
): Promise<{ response: string; title?: string }> => {
    try {
        const contents: GeminiMessage[] = history.map((message) => ({
            role: message.role === "assistant" ? "model" : "user",
            parts: [
                {
                    text:
                        message.content ||
                        "The user sent an attachment without accompanying text.",
                },
            ],
        }));

        const availableFiles = files.filter((file) => Boolean(file.content?.trim()));
        if (availableFiles.length > 0) {
            contents.unshift({
                role: "user",
                parts: [{
                    text: `Reference files attached in this conversation. Use these contents when the user asks about an attached file:\n${availableFiles.map((file) => `\n--- ${file.name} ---\n${file.content}`).join("\n")}`,
                }],
            });
            contents.splice(1, 0, {
                role: "model",
                parts: [{ text: "Understood. I will use the attached file contents as context for the user's questions." }],
            });
        }

        const fileContext = files.length > 0
            ? `\n\nThe user attached these files. Read the provided text and answer their request using the file contents. If the question refers to an attachment, treat it as referring to these files.\n${files.map((file) => `\n--- ${file.name} ---\n${file.content}`).join("\n")}`
            : "";

        const languageInstruction = /[\u0600-\u06FF]/.test(prompt)
            ? "Answer in Arabic, matching the user's Arabic dialect when practical. Do not switch to English unless the user asks."
            : "Answer in English unless the user is clearly using another language; always match the user's language.";
        const currentParts: any[] = [
            {
                text: `${languageInstruction}\n\n${prompt || (files.length ? "Please analyze the attached file(s) and summarize the main points." : "Please describe the attached image(s).")}${fileContext}`,
            },
        ];

        // إضافة الصور
        if (images && images.length > 0) {
            for (const image of images) {
                currentParts.push({
                    inlineData: {
                        mimeType: image.mimetype,
                        data: image.buffer.toString("base64"),
                    },
                });
            }
        }

        contents.push({
            role: "user",
            parts: currentParts,
        });

        if (generateTitle) {
            currentParts[0].text = `${currentParts[0].text}\n\nRespond to the user normally. Also, because this is the first message in a new conversation, create a concise conversation title (2–6 words) that summarizes the user's requested topic, not a copy of their prompt. Use the user's language. Return exactly this format:\nTITLE: <title>\nRESPONSE: <your full response>`;
        }

        const result = await generateWithRetry(contents);

        const text = result.text ?? "No response from Gemini API";

        if (!generateTitle) {
            return { response: text };
        }

        const titleMatch = text.match(
            /^TITLE:\s*(.+?)\s*\r?\nRESPONSE:\s*([\s\S]*)$/i
        );

        if (!titleMatch) {
            return { response: text };
        }

        return {
            title: titleMatch[1]
                .replace(/^['"“”]|['"“”]$/g, "")
                .slice(0, 60),
            response: titleMatch[2].trim() || text,
        };

    } catch (error) {
        console.error("Error generating response:", error);
        throw new Error("Failed to generate response from Gemini API");
    }
};
