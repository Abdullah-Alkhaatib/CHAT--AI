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

export const generateAllResponse = async (
    prompt: string,
    images?: {
        buffer: Buffer;
        mimetype: string;
    }[],
    history: ChatHistoryMessage[] = [],
    generateTitle = false
): Promise<{ response: string; title?: string }> => {
    try {
        const contents: GeminiMessage[] = history.map((message) => ({
            role: message.role === "assistant" ? "model" : "user",
            parts: [
                {
                    text: message.content,
                },
            ],
        }));

        const currentParts: any[] = [
            {
                text: prompt,
            },
        ];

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
            currentParts[0].text = `${prompt}\n\nRespond to the user normally. Also, because this is the first message in a new conversation, create a concise conversation title (2–6 words) that summarizes the user's requested topic, not a copy of their prompt. Use the user's language. Return exactly this format:\nTITLE: <title>\nRESPONSE: <your full response>`;
        }

        const result = await gemini.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents,
        });

        const text = result.text ?? "No response from Gemini API";
        if (!generateTitle) return { response: text };

        const titleMatch = text.match(/^TITLE:\s*(.+?)\s*\r?\nRESPONSE:\s*([\s\S]*)$/i);
        if (!titleMatch) return { response: text };

        return {
            title: titleMatch[1].replace(/^['"“”]|['"“”]$/g, "").slice(0, 60),
            response: titleMatch[2].trim() || text,
        };

    } catch (error) {
        console.error("Error generating response:", error);
        throw new Error("Failed to generate response from Gemini API");
    }
};