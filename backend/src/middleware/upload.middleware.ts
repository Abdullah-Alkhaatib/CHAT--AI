
import multer from "multer";
import path from "path";

const storage = multer.memoryStorage();

const allowedExtensions = [
    ".pdf",
    ".docx",
    ".xlsx",
    ".xls",
    ".csv",
    ".txt",
    ".md",
    ".js",
    ".jsx",
    ".ts",
    ".tsx",
    ".cs",
    ".py",
    ".java",
    ".html",
    ".css",
    ".json",
    ".xml",
    ".sql",
    ".yml",
    ".yaml",
];

const upload = multer({
    storage,
    limits: {
        fileSize: 10 * 1024 * 1024,
    },
    fileFilter: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();

        if (file.fieldname === "image") {
            if (!file.mimetype.startsWith("image/")) {
                return cb(new Error("Only image files are allowed"));
            }

            return cb(null, true);
        }

        if (file.fieldname === "file") {
            if (!allowedExtensions.includes(extension)) {
                return cb(new Error("Unsupported file type"));
            }

            return cb(null, true);
        }

        return cb(new Error("Unexpected file field"));
    },
});

export default upload;
