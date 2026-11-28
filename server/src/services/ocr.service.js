const { createWorker } = require("tesseract.js");
const path = require("path");
const { PDFParse } = require("pdf-parse");

const MAX_PDF_PAGES = 10;
let ocrWorkerQueue = Promise.resolve();

async function createOcrWorker() {
    const worker = await createWorker("eng", 1, {
        langPath: path.resolve(__dirname, "..", ".."),
        gzip: false,
    });
    await worker.setParameters({ preserve_inter_word_spaces: "1" });
    return worker;
}

async function withOcrWorker(task) {
    const previousTask = ocrWorkerQueue;
    let releaseTask;
    ocrWorkerQueue = new Promise((resolve) => {
        releaseTask = resolve;
    });
    await previousTask;

    let worker;
    try {
        worker = await createOcrWorker();
        return await task(worker);
    } finally {
        if (worker) {
            await worker.terminate().catch((error) => {
                console.warn("Unable to terminate OCR worker cleanly:", error.message);
            });
        }
        releaseTask();
    }
}

async function recognizeImage(worker, imageBuffer) {
    const result = await worker.recognize(imageBuffer);
    const text = String(result?.data?.text || "").trim();
    if (!text) throw new Error("No readable text was found in this image");

    return {
        text,
        ...assessOcrQuality(result.data, text),
    };
}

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
    return withOcrWorker((worker) => recognizeImage(worker, imageBuffer));
}

async function extractPdfDetails(pdfBuffer) {
    const parser = new PDFParse({ data: pdfBuffer });
    try {
        const parsed = await parser.getText({ first: MAX_PDF_PAGES });
        const embeddedText = String(parsed?.text || "").trim();
        const textQuality = assessOcrQuality(
            { words: embeddedText.split(/\s+/).filter(Boolean) },
            embeddedText
        );

        if (embeddedText && textQuality.qualityStatus !== "poor") {
            return {
                ...textQuality,
                text: embeddedText,
                extractionMethod: "pdf_text",
            };
        }

        const pageResults = [];
        const pageCount = Math.min(Number(parsed?.total) || MAX_PDF_PAGES, MAX_PDF_PAGES);
        await withOcrWorker(async (worker) => {
            for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
                try {
                    const rendered = await parser.getScreenshot({
                        partial: [pageNumber],
                        desiredWidth: 1400,
                        imageBuffer: true,
                        imageDataUrl: false,
                    });
                    const page = rendered?.pages?.[0];
                    if (!page?.data) throw new Error("This page could not be rendered");
                    pageResults.push({
                        page: pageNumber,
                        ...(await recognizeImage(worker, page.data)),
                    });
                } catch (error) {
                    pageResults.push({ page: pageNumber, error: error.message });
                }
            }
        });

        const readablePages = pageResults.filter((page) => page.text);
        const text = readablePages
            .map((page) => `Page ${page.page}\n${page.text}`)
            .join("\n\n");
        if (!text) {
            throw new Error("No readable text was found in this PDF. Try a clearer PDF or upload the pages as images.");
        }

        const confidences = readablePages
            .map((page) => page.confidence)
            .filter((value) => Number.isFinite(value));
        const confidence = confidences.length
            ? Math.round(confidences.reduce((sum, value) => sum + value, 0) / confidences.length)
            : null;
        const quality = assessOcrQuality({ confidence }, text);
        quality.uncertainSections = pageResults
            .filter((page) => page.error)
            .map((page) => `Page ${page.page}: ${page.error}`)
            .concat(...readablePages.flatMap((page) => page.uncertainSections || []));

        return {
            ...quality,
            text,
            extractionMethod: "pdf_ocr",
            pagesProcessed: pageResults.length,
        };
    } finally {
        await parser.destroy();
    }
}

async function extractDocumentDetails(fileBuffer, mimeType) {
    if (mimeType === "application/pdf") {
        return extractPdfDetails(fileBuffer);
    }
    return extractOcrDetails(fileBuffer);
}

async function extractTextFromImage(imageBuffer) {
    const details = await extractOcrDetails(imageBuffer);
    return details.text;
}

module.exports = {
    extractTextFromImage,
    extractOcrDetails,
    extractPdfDetails,
    extractDocumentDetails,
    assessOcrQuality,
};
