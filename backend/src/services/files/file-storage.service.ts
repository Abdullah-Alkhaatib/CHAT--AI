
import cloudinary from "../../utils/cloudinary";

interface UploadedFile {
    url: string;
    publicId: string;
}

export const uploadFileBuffer = (
    buffer: Buffer,
    originalName: string,
    mimetype: string
): Promise<UploadedFile> => {
    return new Promise((resolve, reject) => {
        const safeName = originalName
            .replace(/\.[^/.]+$/, "")
            .replace(/[^a-zA-Z0-9_-]/g, "_");

        const uploadStream = cloudinary.uploader.upload_stream(
            {
                resource_type: "raw",
                folder: "chat-ai/files",
                public_id: `${Date.now()}-${safeName}`,
                format: originalName.split(".").pop()?.toLowerCase(),
                context: {
                    original_name: originalName,
                    mimetype,
                },
            },
            (error, result) => {
                if (error || !result) {
                    return reject(error || new Error("File upload failed"));
                }

                resolve({
                    url: result.secure_url,
                    publicId: result.public_id,
                });
            }
        );

        uploadStream.end(buffer);
    });
};

export const deleteFile = async (publicId: string): Promise<void> => {
    await cloudinary.uploader.destroy(publicId, {
        resource_type: "raw",
    });
};
