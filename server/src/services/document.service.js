const supabase = require("../config/supabase");
const { extractDocumentDetails } = require("./ocr.service");
const Groq = require("groq-sdk");

const SUPPORTED_LANGUAGES = {
    en: "English",
    hi: "Hindi",
    bn: "Bengali",
    ne: "Nepali",
};

const VALID_FINDING_STATUSES = new Set([
    "Within range",
    "Above range",
    "Below range",
    "Critical",
    "Unable to determine",
]);

function normalizeFindingStatus(rawStatus) {
    const clean = String(rawStatus || "").trim().toLowerCase();
    if (!clean || clean === "unknown" || clean === "not mentioned") return "Unable to determine";
    if (clean === "within range" || clean === "normal" || clean === "in range") return "Within range";
    if (clean === "above range" || clean === "high" || clean === "elevated") return "Above range";
    if (clean === "below range" || clean === "low") return "Below range";
    if (clean === "critical" || clean === "urgent") return "Critical";
    for (const allowed of VALID_FINDING_STATUSES) {
        if (allowed.toLowerCase() === clean) return allowed;
    }
    return "Unable to determine";
}

function asCleanString(value, fallback = "Not mentioned") {
    if (value === null || value === undefined) return fallback;
    const text = String(value).trim();
    return text || fallback;
}

function asStringArray(value) {
    if (!Array.isArray(value)) return [];
    return value
        .map((item) => (typeof item === "string" ? item.trim() : ""))
        .filter(Boolean);
}

function buildBestEffortSummaryFromText(extractedText) {
    const lines = String(extractedText || "")
        .split(/\r?\n/)
        .map((line) => line.replace(/\s+/g, " ").trim())
        .filter((line) => line.length >= 3 && /[a-zA-Z0-9]/.test(line));

    if (!lines.length) {
        return "No readable text could be extracted from this image.";
    }

    const previewLines = lines.slice(0, 6).join(" | ");
    return `Partial readable text extracted from the document: ${previewLines}${lines.length > 6 ? " ..." : ""}`;
}

function buildPoorQualityFallback(ocrDetails, language = "en", extractedText = "") {
    const langName = SUPPORTED_LANGUAGES[language] || "English";
    const qualityNote = ocrDetails?.confidence !== null
        ? `OCR confidence was ${ocrDetails.confidence}%, so parts of this document may be incomplete or misread.`
        : "The uploaded image was blurry or partially unreadable, so some information may be missing or misread.";
    const partialTextSummary = buildBestEffortSummaryFromText(extractedText);

    return {
        document_type: "Medical Document (Low-Clarity Extraction)",
        report_date: null,
        document_overview: {
            document_name: "Medical Document (Partial Read)",
            report_date: "Not mentioned",
            facility_name: "Not mentioned",
            patient_name: "Not mentioned",
            patient_age: "Not mentioned",
            doctor_name: "Not mentioned",
            extraction_quality: "poor",
        },
        document_summary: `${partialTextSummary} Because image clarity was low, please verify all details against the original document or upload a clearer photo.`,
        quality_warning: `${qualityNote} Showing only what could be read from the image; uncertain or unreadable parts were not guessed.`,
        urgent_warning: null,
        extraction_quality: {
            status: "poor",
            confidence: ocrDetails?.confidence ?? null,
            uncertain_sections: ocrDetails?.uncertainSections?.length
                ? ocrDetails.uncertainSections
                : [qualityNote],
        },
        main_findings: [],
        medical_terms: [],
        important_observations: [
            qualityNote,
            "Please retake the photo in bright, even lighting with the text flat and in focus.",
        ],
        questions_for_doctor: [
            "Could you review the original printed or handwritten document with me directly?",
        ],
        specialist_suggestions: [],
        limitations: [
            qualityNote,
            "Only clearly readable portions were included to avoid guessing medical numbers or medicine names.",
            `Requested explanation language: ${langName}.`,
        ],
        disclaimer: "This is an AI-generated explanation and not a medical diagnosis.",
        legacy: {
            document_type: "Medical Document (Low-Clarity Extraction)",
            document_date: "Not mentioned",
            overview: `${qualityNote} ${partialTextSummary}`,
            diagnosis: "Not analyzed due to low OCR quality",
            medicines: "Not analyzed due to low OCR quality",
            investigations: "Not analyzed due to low OCR quality",
            tests: "Not analyzed due to low OCR quality",
            summary: `Warning: ${qualityNote} ${partialTextSummary}`,
        },
    };
}

function normalizeStructuredAnalysis(raw, ocrDetails = null, language = "en") {
    const overviewObj = raw?.document_overview && typeof raw.document_overview === "object"
        ? raw.document_overview
        : {};

    const ocrStatus = ocrDetails?.qualityStatus || raw?.extraction_quality?.status || "good";
    const aiUncertain = asStringArray(raw?.extraction_quality?.uncertain_sections);
    const ocrUncertain = Array.isArray(ocrDetails?.uncertainSections) ? ocrDetails.uncertainSections : [];
    const mergedUncertain = Array.from(new Set([...ocrUncertain, ...aiUncertain]));

    const mainFindings = Array.isArray(raw?.main_findings)
        ? raw.main_findings
            .filter((item) => item && typeof item === "object" && (item.name || item.test_name))
            .map((item) => ({
                name: asCleanString(item.name || item.test_name, "Unnamed finding"),
                value: item.value !== undefined && item.value !== null && String(item.value).trim() !== ""
                    ? String(item.value).trim()
                    : null,
                unit: asCleanString(item.unit, ""),
                reference_range: item.reference_range !== undefined && item.reference_range !== null && String(item.reference_range).trim() !== ""
                    ? String(item.reference_range).trim()
                    : null,
                status: normalizeFindingStatus(item.status),
                simple_explanation: asCleanString(item.simple_explanation, "Discuss this result with your doctor."),
                source_location: asCleanString(item.source_location, ""),
            }))
        : [];

    const medicalTerms = Array.isArray(raw?.medical_terms)
        ? raw.medical_terms
            .map((item) => {
                if (typeof item === "string") {
                    const [term, ...rest] = item.split(":");
                    return rest.length
                        ? { term: term.trim(), simple_explanation: rest.join(":").trim() }
                        : { term: item.trim(), simple_explanation: "" };
                }
                if (item && typeof item === "object") {
                    return {
                        term: asCleanString(item.term || item.name, ""),
                        simple_explanation: asCleanString(item.simple_explanation || item.explanation, ""),
                    };
                }
                return null;
            })
            .filter((item) => item && item.term)
        : [];

    const specialistSuggestions = Array.isArray(raw?.specialist_suggestions)
        ? raw.specialist_suggestions
            .map((item) => {
                if (typeof item === "string") return { specialty: item.trim(), reason: "" };
                if (item && typeof item === "object") {
                    return {
                        specialty: asCleanString(item.specialty || item.name, ""),
                        reason: asCleanString(item.reason, ""),
                    };
                }
                return null;
            })
            .filter((item) => item && item.specialty)
        : [];

    const docType = asCleanString(raw?.document_type || overviewObj.document_name, "Medical Document");
    const reportDate = raw?.report_date || (overviewObj.report_date && overviewObj.report_date !== "Not mentioned" ? overviewObj.report_date : null);
    const facilityName = asCleanString(overviewObj.facility_name, "Not mentioned");
    const patientName = asCleanString(overviewObj.patient_name, "Not mentioned");
    const patientAge = asCleanString(overviewObj.patient_age, "Not mentioned");
    const doctorName = asCleanString(overviewObj.doctor_name, "Not mentioned");
    const documentSummary = asCleanString(
        raw?.document_summary || raw?.summary,
        "Document text was extracted. Please review the details with your healthcare provider."
    );

    const importantObservations = asStringArray(raw?.important_observations);
    let qualityWarning = raw?.quality_warning ? String(raw.quality_warning).trim() : null;
    if (ocrStatus === "poor") {
        const poorMsg = ocrDetails?.confidence !== null && ocrDetails?.confidence !== undefined
            ? `Low OCR clarity (${ocrDetails.confidence}% confidence): this summary only reflects the readable portions of the document. Please verify all numbers and names against the original or upload a clearer photo.`
            : "Low OCR clarity: this summary only reflects the readable portions of the document. Please verify all numbers and names against the original or upload a clearer photo.";
        qualityWarning = qualityWarning || poorMsg;
        if (!importantObservations.some((obs) => obs.toLowerCase().includes("ocr") || obs.toLowerCase().includes("clarity"))) {
            importantObservations.unshift(poorMsg);
        }
    } else if (ocrStatus === "fair" && !importantObservations.some((obs) => obs.toLowerCase().includes("ocr"))) {
        importantObservations.push("Some parts of the image had moderate OCR clarity; verify numbers against the original paper.");
    }

    const limitations = asStringArray(raw?.limitations);
    if (ocrDetails?.confidence !== null && ocrDetails?.confidence !== undefined) {
        limitations.unshift(`Automated OCR confidence: ${ocrDetails.confidence}% (${ocrStatus}).`);
    }
    if (mainFindings.some((f) => !f.reference_range)) {
        limitations.push("Some test results did not include a printed reference range in the extracted text.");
    }
    if (!limitations.length) {
        limitations.push("Automated text extraction may misread faint print, stamps, or handwriting.");
    }

    const formattedTests = mainFindings.length
        ? mainFindings
            .map((f) => {
                const val = f.value !== null ? `${f.value}${f.unit ? ` ${f.unit}` : ""}` : "Not mentioned";
                const ref = f.reference_range ? ` (Ref: ${f.reference_range})` : " (Ref: Not available)";
                return `${f.name}: ${val}${ref} [${f.status}]`;
            })
            .join("\n")
        : asCleanString(raw?.legacy_tests || raw?.tests, "Not mentioned");

    const overviewParts = [
        `Type: ${docType}`,
        `Date: ${reportDate || "Not mentioned"}`,
        facilityName !== "Not mentioned" ? `Facility: ${facilityName}` : null,
        doctorName !== "Not mentioned" ? `Doctor: ${doctorName}` : null,
        `OCR Quality: ${ocrStatus}`,
    ].filter(Boolean);

    return {
        document_type: docType,
        report_date: reportDate,
        document_overview: {
            document_name: docType,
            report_date: reportDate || "Not mentioned",
            facility_name: facilityName,
            patient_name: patientName,
            patient_age: patientAge,
            doctor_name: doctorName,
            extraction_quality: ocrStatus,
        },
        document_summary: documentSummary,
        quality_warning: qualityWarning,
        urgent_warning: raw?.urgent_warning ? String(raw.urgent_warning).trim() : null,
        extraction_quality: {
            status: ocrStatus,
            confidence: ocrDetails?.confidence ?? null,
            uncertain_sections: mergedUncertain,
        },
        main_findings: mainFindings,
        medical_terms: medicalTerms,
        important_observations: importantObservations,
        questions_for_doctor: asStringArray(raw?.questions_for_doctor).slice(0, 5),
        specialist_suggestions: specialistSuggestions,
        limitations: Array.from(new Set(limitations)),
        disclaimer: asCleanString(
            raw?.disclaimer,
            "This is an AI-generated explanation and not a medical diagnosis."
        ),
        language: SUPPORTED_LANGUAGES[language] || "English",
        legacy: {
            document_type: docType,
            document_date: reportDate || "Not mentioned",
            overview: asCleanString(raw?.overview, overviewParts.join(" · ")),
            diagnosis: asCleanString(raw?.diagnosis, "Not mentioned"),
            medicines: asCleanString(raw?.medicines, "Not mentioned"),
            investigations: asCleanString(raw?.investigations, "Not mentioned"),
            tests: formattedTests,
            summary: documentSummary,
        },
    };
}

async function processDocument(documentId, userId, options = {}) {
    const language = SUPPORTED_LANGUAGES[options.language] ? options.language : "en";

    // 1. Get document information
    const { data: document, error } = await supabase
        .from("documents")
        .select("*")
        .eq("id", documentId)
        .eq("user_id", userId)
        .single();

    if (error || !document) {
        throw new Error("Document not found");
    }

    // 2. Download file from Supabase Storage
    const { data: fileData, error: downloadError } = await supabase
        .storage
        .from("medical-documents")
        .download(document.file_path);

    if (downloadError) {
        throw new Error(
            `Failed to download document: ${downloadError.message}`
        );
    }

    // 3. Convert file to Buffer
    const fileBuffer = Buffer.from(
        await fileData.arrayBuffer()
    );

    // 4. Check file type
    const supportedImageType = ["image/jpeg", "image/jpg", "image/png", "image/webp"]
        .includes(document.file_type);
    if (!supportedImageType && document.file_type !== "application/pdf") {
        throw new Error(
            "This document type is not supported. Upload a JPG, PNG, WEBP image or PDF."
        );
    }

    // 5. Extract embedded PDF text or OCR the document pages.
    const ocrDetails = await extractDocumentDetails(fileBuffer, document.file_type);
    const extractedText = ocrDetails.text;

    let structuredAnalysis;
    try {
        structuredAnalysis = await analyzeDocumentText(extractedText, {
            language,
            ocrQuality: ocrDetails,
        });
    } catch (aiError) {
        console.error("Document summary generation failed; returning best-effort OCR summary with warning:", aiError.message);
        const partialSummary = buildBestEffortSummaryFromText(extractedText);
        const warningMsg = `AI explanation could not be fully generated (${aiError.message}). Showing readable OCR text instead — please verify against the original document.`;
        structuredAnalysis = ocrDetails.qualityStatus === "poor"
            ? buildPoorQualityFallback(ocrDetails, language, extractedText)
            : normalizeStructuredAnalysis(
                {
                    document_type: "Medical Document (Partial Read)",
                    report_date: null,
                    document_summary: partialSummary,
                    quality_warning: warningMsg,
                    overview: `Partial OCR text extracted. ${warningMsg}`,
                    diagnosis: "Not analyzed",
                    medicines: "Not analyzed",
                    investigations: "Not analyzed",
                    tests: "Not analyzed",
                    important_observations: [warningMsg],
                    limitations: [
                        "Full AI interpretation was unavailable; only raw readable OCR lines are summarized.",
                    ],
                },
                ocrDetails,
                language
            );
    }

    const legacyFields = structuredAnalysis.legacy;

    // 6. Save OCR text and backward-compatible fields in document_analysis
    const { data: analysis, error: analysisError } =
    await supabase
        .from("document_analysis")
        .upsert(
            {
                document_id: document.id,
                extracted_text: extractedText,
                document_type: legacyFields.document_type,
                document_date: legacyFields.document_date,
                overview: legacyFields.overview,
                diagnosis: legacyFields.diagnosis,
                medicines: legacyFields.medicines,
                investigations: legacyFields.investigations,
                tests: legacyFields.tests,
                summary: legacyFields.summary,
            },
            {
                onConflict: "document_id"
            }
        )
        .select()
        .single();

    if (analysisError) {
        throw new Error(
            `Failed to save OCR text: ${analysisError.message}`
        );
    }

    // Update document status
    const { error: statusError } = await supabase
        .from("documents")
        .update({
            status: "analyzed"
        })
        .eq("id", document.id)
        .eq("user_id", userId);
    if (statusError) throw new Error(`Failed to update document status: ${statusError.message}`);

    // 7. Return result (preserving existing keys + rich structuredAnalysis)
    return {
        documentId: document.id,
        fileName: document.file_name,
        extractedText,
        ocrQuality: {
            status: ocrDetails.qualityStatus,
            confidence: ocrDetails.confidence,
            uncertainSections: ocrDetails.uncertainSections,
            stats: ocrDetails.stats,
            method: ocrDetails.extractionMethod || "image_ocr",
            pagesProcessed: ocrDetails.pagesProcessed || null,
        },
        summary: analysis.summary,
        structuredAnalysis,
        analysis: {
            documentType: analysis.document_type,
            documentDate: analysis.document_date,
            overview: analysis.overview,
            diagnosis: analysis.diagnosis,
            medicines: analysis.medicines,
            investigations: analysis.investigations,
            tests: analysis.tests,
            summary: analysis.summary,
            structured: structuredAnalysis,
        },
        analysisId: analysis.id
    };
}


async function analyzeDocumentText(extractedText, options = {}) {
    if (!process.env.GROQ_API_KEY) {
        throw new Error("GROQ_API_KEY is not configured");
    }

    const languageCode = SUPPORTED_LANGUAGES[options.language] ? options.language : "en";
    const languageName = SUPPORTED_LANGUAGES[languageCode];
    const ocrQuality = options.ocrQuality || null;

    const ocrContextNote = ocrQuality
        ? `OCR metadata: qualityStatus="${ocrQuality.qualityStatus}", averageConfidence=${ocrQuality.confidence ?? "unknown"}%, uncertainLines=${JSON.stringify(ocrQuality.uncertainSections || [])}.`
        : "OCR metadata: not provided.";

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
    const response = await groq.chat.completions.create({
        model: "openai/gpt-oss-120b",
        messages: [
            {
                role: "system",
                content: `
You are MedZyra's Senior Medical Document Explainer AI.
Your job is to accurately extract information from raw OCR text of a medical document and explain it in simple, patient-friendly ${languageName}.

CRITICAL RULES:
1. Return ONLY valid JSON matching the exact schema below.
2. NEVER invent, guess, or extrapolate values, reference ranges, dates, or medicine names.
3. Preserve exact numbers, decimal points, negative signs, units, and printed reference ranges.
4. Do NOT silently "fix" unclear OCR text. If a section or number looks garbled, truncated, or ambiguous, list it in extraction_quality.uncertain_sections and important_observations, and set its status to "Unable to determine" or value to null.
4b. PARTIAL OR LOW-CLARITY OCR: Even if OCR quality is poor or parts of the text are noisy/incomplete, ALWAYS process and summarize whatever readable medical information IS present, and set "quality_warning" with a clear warning explaining that only partial/readable data was processed and uncertain parts should be checked against the original document.
5. Do NOT confuse patient metadata (name, age, ID, lab address) with clinical findings. Extract the patient's name and age only when explicitly printed; use "Not mentioned" when absent. Do not calculate or guess age from a date.
6. Do NOT merge separate test rows into one finding.
7. MEDICAL SAFETY:
   - Never diagnose diseases, prescribe medications, or recommend changing dosages.
   - Never provide false reassurance.
   - If the text contains an explicit CRITICAL, URGENT, PANIC, or EMERGENCY warning/value, set "urgent_warning" to a clear, prominent alert advising prompt medical evaluation.
8. DOCUMENT-TYPE ADAPTATION:
   - Blood / Lab Report: Extract each test with value, unit, printed reference_range, and classify status strictly from the printed range ("Within range", "Above range", "Below range", "Critical", or "Unable to determine" if range is missing). Never invent reference ranges.
   - Prescription: Extract medicine name, exact dosage, frequency, duration, and instructions into "medicines" (one per line) and "main_findings". Flag unreadable handwriting; never guess drug names/doses.
   - X-ray / MRI / CT Report: Extract examination type, written findings, and impression. Explain the written report only — explicitly note in limitations that OCR reads text only and does not interpret scan images.
   - Discharge Summary: Extract admission reason, recorded diagnosis, procedures, hospital course, discharge instructions, and follow-up.
   - ECG Report: Extract recorded measurements and printed machine/doctor interpretation. Do NOT independently diagnose heart conditions.
9. LANGUAGE:
   - Write all explanations, summaries, observations, questions, and disclaimers in ${languageName}.
   - Keep original medicine names, units, and standard medical terms alongside simple explanations.

JSON SCHEMA:
{
  "document_type": "Blood Test Report | Prescription | X-ray Report | MRI/CT Report | Discharge Summary | ECG Report | Medical Document",
  "report_date": "string or null",
  "document_overview": {
    "document_name": "string",
    "report_date": "string or Not mentioned",
    "facility_name": "string or Not mentioned",
    "patient_name": "string or Not mentioned",
    "patient_age": "age exactly as printed (including units) or Not mentioned",
    "doctor_name": "string or Not mentioned",
    "extraction_quality": "good | fair | poor"
  },
  "document_summary": "3 to 5 simple sentences explaining what the document is, the main findings, and what the patient should understand.",
  "quality_warning": "string or null (set when OCR quality is poor/fair or parts of the document are unclear)",
  "urgent_warning": "string or null",
  "extraction_quality": {
    "status": "good | fair | poor",
    "uncertain_sections": ["list of unclear/unreadable parts"]
  },
  "main_findings": [
    {
      "name": "Finding or test name",
      "value": "exact value as string or null",
      "unit": "unit string or empty",
      "reference_range": "printed range string or null",
      "status": "Within range | Above range | Below range | Critical | Unable to determine",
      "simple_explanation": "plain-language explanation",
      "source_location": "section or line hint if clear"
    }
  ],
  "medical_terms": [
    {
      "term": "Medical term",
      "simple_explanation": "Simple explanation"
    }
  ],
  "important_observations": ["abnormal/critical flags, missing reference ranges, unreadable text, or conflicting units"],
  "questions_for_doctor": ["3 to 5 specific questions grounded in this actual document"],
  "specialist_suggestions": [
    {
      "specialty": "e.g. General Physician, Cardiology, Haematology",
      "reason": "brief non-diagnostic reason based on document"
    }
  ],
  "limitations": ["missing ranges, OCR uncertainty, incomplete text, etc."],
  "disclaimer": "This is an AI-generated explanation and not a medical diagnosis.",
  "overview": "concise 1-2 line overview",
  "diagnosis": "recorded diagnosis or Not mentioned",
  "medicines": "exact medicines with dose/frequency/duration or Not mentioned",
  "investigations": "imaging/procedures or Not mentioned",
  "tests": "key test summary or Not mentioned"
}
`
            },
            {
                role: "user",
                content: `${ocrContextNote}\n\nRAW OCR TEXT (preserve as-is, do not fabricate):\n${extractedText}`
            }
        ],
        temperature: 0.1,
        response_format: {
            type: "json_object"
        }
    });

    const content = response?.choices?.[0]?.message?.content;

    if (!content) {
        throw new Error("AI returned an empty response");
    }

    const parsed = JSON.parse(content.trim());
    return normalizeStructuredAnalysis(parsed, ocrQuality, languageCode);
}

module.exports = {
    processDocument,
    analyzeDocumentText,
    normalizeStructuredAnalysis,
    buildPoorQualityFallback,
};
