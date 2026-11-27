const { createWorker } = require("tesseract.js");
const path = require("path");

async function extractTextFromImage(imageBuffer) {
    const worker = await createWorker("eng", 1, {
        langPath: path.resolve(__dirname, "..", ".."),
        gzip: false
    });

    try {
        const result = await worker.recognize(imageBuffer);

        const text = String(result.data.text || "").trim();
        if (!text) throw new Error("No readable text was found in this image");
        return text;
    } finally {
        await worker.terminate();
    }
}

module.exports = {
    extractTextFromImage
};
