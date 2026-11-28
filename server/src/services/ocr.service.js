const { createWorker } = require("tesseract.js");
const path = require("path");

/**
 * Assesses OCR extraction quality from Tesseract result data without altering
 * the raw extracted text.
 */
function assessOcrQuality(data = {}, rawText = "") {
    const confidence = Number.isFinite(Number(data.confidence))
        ? Math.round(Number(data.confidence))
        : null;

    const lines = rawText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

    const words = Array.isArray(data.words) ? data.words : [];
    const lowConfidenceLines = [];

    if (Array.isArray(data.lines) && data.lines.length > 0) {
        for (const line of data.lines) {
            const lineText = String(line.text || "").replace(/\s+/g, " ").trim();
            if (!lineText) continue;
            const lineConf = Number(line.confidence);
            if (Number.isFinite(lineConf) && lineConf < 55) {
                lowConfidenceLines.push(
                    `${lineText.slice(0, 80)}${lineText.length > 80 ? "..." : ""} (OCR confidence: ${Math.round(lineConf)}%)`
                );
            }
        }
    }

    // Detect high ratio of non-alphanumeric noise characters
    const nonSpaceChars = rawText.replace(/\s+/g, "");
    const alphaNumChars = nonSpaceChars.replace(/[^a-zA-Z0-9.,:/%\-+()<>]/g, "");
    const readableRatio = nonSpaceChars.length > 0
        ? alphaNumChars.length / nonSpaceChars.length
        : 0;

    let qualityStatus = "good";
    if (
        rawText.length < 25 ||
        (confidence !== null && confidence < 45) ||
        readableRatio < 0.55
    ) {
        qualityStatus = "poor";
    } else if (
        (confidence !== null && confidence < 72) ||
        lowConfidenceLines.length >= 3 ||
        readableRatio < 0.75
    ) {
        qualityStatus = "fair";
    }

    const uncertainSections = lowConfidenceLines.slice(0, 6);
    if (qualityStatus === "poor" && uncertainSections.length === 0) {
        uncertainSections.push("Overall image clarity or text legibility is low.");
    }

    return {
        confidence,
        qualityStatus,
        uncertainSections,
        stats: {
            lineCount: lines.length,
            wordCount: words.length || rawText.split(/\s+/).filter(Boolean).length,
            charCount: rawText.length,
            readableRatio: Number(readableRatio.toFixed(2)),
        },
    };
}

/**
 * Extracts raw text and OCR quality metadata from an image buffer.
 * Preserves inter-word spaces to keep laboratory table columns aligned.
 */
async function extractOcrDetails(imageBuffer) {
    const worker = await createWorker("eng", 1, {
        langPath: path.resolve(__dirname, "..", ".."),
        gzip: false,
    });

    try {
        await worker.setParameters({
            preserve_inter_word_spaces: "1",
        });

        const result = await worker.recognize(imageBuffer);
        const text = String(result?.data?.text || "").trim();
        if (!text) {
            throw new Error("No readable text was found in this image");
        }

        const quality = assessOcrQuality(result.data, text);
        return {
            text,
            ...quality,
        };
    } finally {
        await worker.terminate();
    }
}

async function extractTextFromImage(imageBuffer) {
    const details = await extractOcrDetails(imageBuffer);
    return details.text;
}

module.exports = {
    extractTextFromImage,
    extractOcrDetails,
    assessOcrQuality,
};
