
import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import * as XLSX from "xlsx";
import { parse } from "csv-parse/sync";
import path from "path";

export interface ExtractedFile {
    name: string;
    mimetype: string;
    size: number;
    content: string;
}

const MAX_EXTRACTED_TEXT_LENGTH = 100_000;

const normalizeText = (text: string): string => {
    return text
        .replace(/\0/g, "")
        .replace(/\r\n/g, "\n")
        .trim()
        .slice(0, MAX_EXTRACTED_TEXT_LENGTH);
};

export const extractFileContent = async (
    file: Express.Multer.File
): Promise<ExtractedFile> => {
    const extension = path.extname(file.originalname).toLowerCase();

    let content = "";

    switch (extension) {
        case ".pdf": {
            const parser = new PDFParse({
                data: new Uint8Array(file.buffer),
            });

            try {
                const result = await parser.getText();
                content = result.text;
            } finally {
                await parser.destroy();
            }
            break;
        }

        case ".docx": {
            const result = await mammoth.extractRawText({
                buffer: file.buffer,
            });

            content = result.value;
            break;
        }

        case ".xlsx":
        case ".xls": {
            const workbook = XLSX.read(file.buffer, {
                type: "buffer",
            });

            content = workbook.SheetNames.map((sheetName) => {
                const sheet = workbook.Sheets[sheetName];

                return `Sheet: ${sheetName}\n${XLSX.utils.sheet_to_csv(sheet)}`;
            }).join("\n\n");

            break;
        }

        case ".csv": {
            const records = parse(file.buffer, {
                bom: true,
                skip_empty_lines: true,
            });

            content = records
                .map((record: string[]) => record.join(" | "))
                .join("\n");

            break;
        }

        case ".txt":
        case ".md":
        case ".js":
        case ".jsx":
        case ".ts":
        case ".tsx":
        case ".cs":
        case ".py":
        case ".java":
        case ".html":
        case ".css":
        case ".json":
        case ".xml":
        case ".sql":
        case ".yml":
        case ".yaml": {
            content = file.buffer.toString("utf-8");
            break;
        }

        default:
            throw new Error(
                `Unsupported file type: ${extension || "unknown"}`
            );
    }

    const extractedContent = normalizeText(content);

    if (!extractedContent) {
        throw new Error(
            `No readable text found in file: ${file.originalname}`
        );
    }

    return {
        name: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
        content: extractedContent,
    };
};
