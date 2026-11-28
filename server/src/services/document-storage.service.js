const { Readable } = require("node:stream");
const { randomUUID } = require("node:crypto");
const supabase = require("../config/supabase");

const cloudinary = require("cloudinary").v2;

function getCloudinaryClient() {
    const config = {
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME?.trim(),
        api_key: process.env.CLOUDINARY_API_KEY?.trim(),
        api_secret: process.env.CLOUDINARY_API_SECRET?.trim(),
    };
    const configured = Object.values(config).filter(Boolean).length;
    if (configured === 0) return null;
    if (configured !== 3) {
        throw new Error("Cloudinary requires CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.");
    }
    cloudinary.config({ ...config, secure: true });
    return cloudinary;
}

function uploadToCloudinary(fileBuffer, userId, extension) {
    const client = getCloudinaryClient();
    const publicId = `medzyra/${userId}/${randomUUID()}${extension.toLowerCase()}`;

    return new Promise((resolve, reject) => {
        const uploadStream = client.uploader.upload_stream({
            resource_type: "raw",
            type: "authenticated",
            public_id: publicId,
            unique_filename: false,
            overwrite: false,
        }, (error, result) => {
            if (error) return reject(error);
            if (!result?.asset_id || !result?.public_id) {
                return reject(new Error("Cloudinary did not return the uploaded document identifiers."));
            }
            resolve({
                storageProvider: "cloudinary",
                filePath: `cloudinary:${result.asset_id}`,
                cloudinaryAssetId: result.asset_id,
                cloudinaryPublicId: result.public_id,
                cloudinaryResourceType: result.resource_type || "raw",
                cloudinaryFormat: result.format || extension.replace(/^\./, "").toLowerCase(),
            });
        });
        Readable.from([fileBuffer]).pipe(uploadStream);
    });
}

async function uploadDocumentFile({ fileBuffer, userId, extension, mimeType }) {
    const client = getCloudinaryClient();
    if (client) return uploadToCloudinary(fileBuffer, userId, extension);

    const filePath = `${userId}/${Date.now()}-${randomUUID()}${extension}`;
    const { error } = await supabase.storage.from("medical-documents").upload(filePath, fileBuffer, {
        contentType: mimeType,
        upsert: false,
    });
    if (error) throw new Error(error.message);
    return {
        storageProvider: "supabase",
        filePath,
        cloudinaryAssetId: null,
        cloudinaryPublicId: null,
        cloudinaryResourceType: null,
        cloudinaryFormat: null,
    };
}

function cloudinaryDownloadUrl(document, expiresInSeconds = 300) {
    const client = getCloudinaryClient();
    if (!client) throw new Error("Cloudinary storage is not configured on the backend.");
    const publicId = document.cloudinary_public_id || document.cloudinaryPublicId;
    const format = document.cloudinary_format || document.cloudinaryFormat;
    if (!publicId || !format) {
        throw new Error("Cloudinary document metadata is incomplete.");
    }
    return client.utils.private_download_url(
        publicId,
        format,
        {
            resource_type: document.cloudinary_resource_type || document.cloudinaryResourceType || "raw",
            type: "authenticated",
            expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds,
        }
    );
}

async function downloadDocumentFile(document) {
    if (document.storage_provider === "cloudinary") {
        const response = await fetch(cloudinaryDownloadUrl(document, 300));
        if (!response.ok) {
            throw new Error(`Failed to download document from Cloudinary (HTTP ${response.status}).`);
        }
        return Buffer.from(await response.arrayBuffer());
    }

    const { data, error } = await supabase.storage.from("medical-documents").download(document.file_path);
    if (error) throw new Error(`Failed to download document: ${error.message}`);
    return Buffer.from(await data.arrayBuffer());
}

async function getDocumentSignedUrl(document, expiresInSeconds = 300) {
    if (document.storage_provider === "cloudinary") {
        return cloudinaryDownloadUrl(document, expiresInSeconds);
    }
    const { data, error } = await supabase.storage
        .from("medical-documents")
        .createSignedUrl(document.file_path, expiresInSeconds);
    if (error) throw error;
    return data?.signedUrl || null;
}

async function deleteDocumentFile(document) {
    if (document.storage_provider === "cloudinary") {
        const client = getCloudinaryClient();
        const publicId = document.cloudinary_public_id || document.cloudinaryPublicId;
        if (!client || !publicId) {
            throw new Error("Cloudinary document metadata is incomplete or storage is not configured.");
        }
        const result = await client.uploader.destroy(publicId, {
            resource_type: document.cloudinary_resource_type || document.cloudinaryResourceType || "raw",
            type: "authenticated",
            invalidate: true,
        });
        if (result?.result !== "ok" && result?.result !== "not found") {
            throw new Error("Cloudinary could not delete the document.");
        }
        return;
    }
    const { error } = await supabase.storage.from("medical-documents").remove([document.file_path]);
    if (error) throw error;
}

module.exports = {
    uploadDocumentFile,
    downloadDocumentFile,
    getDocumentSignedUrl,
    deleteDocumentFile,
};
