const supabase = require("../config/supabase");
const { getDocumentSignedUrl } = require("../services/document-storage.service");

function getUserId(req) {
    return req.user.userId || req.user.id;
}

function timestamp(value) {
    return value || new Date(0).toISOString();
}

function preview(value, maxLength = 180) {
    const text = String(value || "").replace(/\s+/g, " ").trim();
    return text.length > maxLength ? `${text.slice(0, maxLength - 1)}...` : text;
}

async function getPatientTimeline(req, res) {
    try {
        const userId = getUserId(req);
        const [{ data: interviews, error: interviewError }, { data: documents, error: documentError }] = await Promise.all([
            supabase.from("health_interviews")
                .select("id, language, status, current_question, created_at, completed_at")
                .eq("user_id", userId)
                .order("created_at", { ascending: false }),
            supabase.from("documents")
                .select("id, file_name, file_type, file_size, file_path, status, uploaded_at")
                .eq("user_id", userId)
                .order("uploaded_at", { ascending: false })
        ]);

        if (interviewError) throw new Error(interviewError.message);
        if (documentError) throw new Error(documentError.message);

        const interviewIds = (interviews || []).map(item => item.id);
        const documentIds = (documents || []).map(item => item.id);
        const [{ data: answers, error: answerError }, { data: assessments, error: assessmentError }, { data: analyses, error: analysisError }] = await Promise.all([
            interviewIds.length
                ? supabase.from("health_interview_answers").select("*").in("interview_id", interviewIds).order("created_at", { ascending: true })
                : { data: [], error: null },
            interviewIds.length
                ? supabase.from("health_assessments").select("*").in("interview_id", interviewIds)
                : { data: [], error: null },
            documentIds.length
                ? supabase.from("document_analysis").select("*").in("document_id", documentIds)
                : { data: [], error: null }
        ]);

        if (answerError) throw new Error(answerError.message);
        if (assessmentError) throw new Error(assessmentError.message);
        if (analysisError) throw new Error(analysisError.message);

        const answerByInterview = new Map();
        (answers || []).forEach(answer => {
            const list = answerByInterview.get(answer.interview_id) || [];
            list.push(answer);
            answerByInterview.set(answer.interview_id, list);
        });
        const assessmentByInterview = new Map((assessments || []).map(item => [item.interview_id, item]));
        const analysisByDocument = new Map((analyses || []).map(item => [item.document_id, item]));

        const interviewEvents = (interviews || []).flatMap(interview => {
            const interviewAnswers = answerByInterview.get(interview.id) || [];
            const assessment = assessmentByInterview.get(interview.id) || null;
            return [
                {
                    id: `interview-${interview.id}`,
                    type: "interview",
                    title: "Health interview",
                    status: interview.status,
                    occurredAt: timestamp(interview.created_at),
                    interview,
                    answerCount: interviewAnswers.length,
                    preview: preview(interviewAnswers[0]?.answer),
                    answers: interviewAnswers,
                    assessment
                },
                ...(assessment ? [{
                    id: `assessment-${assessment.id}`,
                    type: "interview_summary",
                    title: "AI health summary",
                    occurredAt: timestamp(assessment.created_at || interview.completed_at),
                    interviewId: interview.id,
                    assessment,
                    preview: preview(assessment.summary)
                }] : [])
            ];
        });

        const documentEvents = (documents || []).map(document => ({
            id: `document-${document.id}`,
            type: "document",
            title: "Health document",
            status: document.status,
            occurredAt: timestamp(document.uploaded_at),
            document: {
                ...document,
                analysis: analysisByDocument.get(document.id) || null
            },
            preview: preview(analysisByDocument.get(document.id)?.summary || document.file_name)
        }));

        const timeline = [...interviewEvents, ...documentEvents]
            .sort((left, right) => new Date(right.occurredAt) - new Date(left.occurredAt));
        const latestInterview = interviews?.[0] || null;
        const latestAssessment = latestInterview ? assessmentByInterview.get(latestInterview.id) || null : null;

        return res.json({
            success: true,
            summary: {
                latestInterview,
                latestAssessment,
                interviewCount: (interviews || []).length,
                documentCount: (documents || []).length,
                extractedDocumentCount: (analyses || []).length,
                latestActivityAt: timeline[0]?.occurredAt || null,
                nextSuggestion: latestAssessment?.next_step ||
                    "Continue monitoring your symptoms and discuss them with a healthcare professional."
            },
            timeline
        });
    } catch (error) {
        console.error("Patient Timeline Error:", error);
        return res.status(500).json({ success: false, message: error.message || "Unable to load patient timeline" });
    }
}

async function resolveDoctorCode(req, res) {
    const code = String(req.params.code || "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(code)) {
        return res.status(400).json({ success: false, message: "Enter a valid doctor code." });
    }
    const { data: doctor, error } = await supabase
        .from("users")
        .select("id, auth_user_id, full_name, role")
        .eq("id", code)
        .eq("role", "doctor")
        .maybeSingle();

    if (error) return res.status(500).json({ success: false, message: "Unable to look up doctor code" });
    if (!doctor) return res.status(404).json({ success: false, message: "Doctor code not found" });

    let doctorProfile = null;
    if (doctor.auth_user_id) {
        const { data } = await supabase.auth.admin.getUserById(doctor.auth_user_id);
        const meta = data?.user?.user_metadata || {};
        doctorProfile = {
            specialty: meta.specialty || "General Physician",
            clinicName: meta.clinic_name || meta.clinicName || "",
            roomNumber: meta.room_number || meta.roomNumber || "",
        };
    }

    return res.json({ success: true, doctor: { id: doctor.id, fullName: doctor.full_name, doctorProfile } });
}

async function grantDoctorAccess(req, res) {
    try {
        if (req.user.role !== "patient") return res.status(403).json({ success: false, message: "Patient account required to share a visit." });
        const patientId = getUserId(req);
        const { doctorId, interviewId } = req.body || {};
        if (!doctorId || !interviewId) {
            return res.status(400).json({ success: false, message: "Choose a doctor and complete the health interview first." });
        }

        const [{ data: doctor, error: doctorError }, { data: interview, error: interviewError }] = await Promise.all([
            supabase.from("users").select("id").eq("id", doctorId).eq("role", "doctor").maybeSingle(),
            supabase.from("health_interviews").select("id, status").eq("id", interviewId).eq("user_id", patientId).maybeSingle(),
        ]);
        if (doctorError) throw doctorError;
        if (interviewError) throw interviewError;
        if (!doctor) return res.status(404).json({ success: false, message: "Doctor not found." });
        if (!interview || interview.status !== "completed") {
            return res.status(400).json({ success: false, message: "Complete the interview before sharing it." });
        }

        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
        const { data, error } = await supabase.from("patient_shares").upsert({
            patient_id: patientId,
            doctor_id: doctor.id,
            interview_id: interview.id,
            expires_at: expiresAt,
            revoked_at: null,
            queue_status: "waiting",
            consultation_started_at: null,
            consultation_ended_at: null,
        }, { onConflict: "interview_id" }).select("id, expires_at").single();
        if (error) throw error;

        const { data: queue, error: queueError } = await supabase.from("patient_shares")
            .select("id")
            .eq("doctor_id", doctor.id)
            .is("revoked_at", null)
            .gt("expires_at", new Date().toISOString())
            .in("queue_status", ["waiting", "in_consultation"])
            .order("granted_at", { ascending: true });
        if (queueError) throw queueError;
        const queueNumber = (queue || []).findIndex((item) => item.id === data.id) + 1;
        return res.status(201).json({ success: true, share: { ...data, queueNumber } });
    } catch (error) {
        console.error("Grant doctor access error:", error);
        return res.status(500).json({ success: false, message: "Unable to share this visit." });
    }
}

async function getDoctorShares(req, res) {
    try {
        const doctorId = getUserId(req);
        // The role claim can be stale in older login tokens. The public user
        // profile is the canonical role used to authorize this workspace.
        const { data: doctorAccount, error: doctorAccountError } = await supabase
            .from("users")
            .select("id, role")
            .eq("id", doctorId)
            .maybeSingle();
        if (doctorAccountError) throw doctorAccountError;
        if (!doctorAccount || doctorAccount.role !== "doctor") {
            return res.status(403).json({ success: false, message: "Doctor access required." });
        }
        const { data: shares, error } = await supabase.from("patient_shares")
            .select("id, patient_id, interview_id, granted_at, expires_at, queue_status, consultation_started_at")
            .eq("doctor_id", doctorId).is("revoked_at", null)
            .gt("expires_at", new Date().toISOString())
            .in("queue_status", ["waiting", "in_consultation"])
            .order("granted_at", { ascending: true });
        if (error) throw error;

        const visits = await Promise.all((shares || []).map(async (share, index) => {
            const [patientResult, answerResult, assessmentResult, documentResult] = await Promise.all([
                supabase.from("users").select("full_name").eq("id", share.patient_id).maybeSingle(),
                supabase.from("health_interview_answers").select("question_text, answer, created_at").eq("interview_id", share.interview_id).order("created_at", { ascending: true }),
                supabase.from("health_assessments").select("summary, possible_conditions, recommended_doctor, next_step, created_at").eq("interview_id", share.interview_id).maybeSingle(),
                supabase.from("documents").select("id, file_name, file_type, status, uploaded_at, file_path, storage_provider, cloudinary_asset_id, cloudinary_public_id, cloudinary_resource_type, cloudinary_format").eq("user_id", share.patient_id).order("uploaded_at", { ascending: false }),
            ]);
            if (patientResult.error || answerResult.error || assessmentResult.error || documentResult.error) {
                throw patientResult.error || answerResult.error || assessmentResult.error || documentResult.error;
            }
            const documents = documentResult.data || [];
            const { data: analyses, error: analysesError } = documents.length
                ? await supabase.from("document_analysis").select("document_id, extracted_text, summary, overview, diagnosis, medicines, investigations, tests").in("document_id", documents.map((item) => item.id))
                : { data: [], error: null };
            if (analysesError) throw analysesError;
            const analysisById = new Map((analyses || []).map((analysis) => [analysis.document_id, analysis]));
            const sharedDocuments = await Promise.all(documents.map(async (document) => {
                let signedUrl = null;
                try {
                    signedUrl = await getDocumentSignedUrl(document, 5 * 60);
                } catch (signedError) {
                    console.warn("Could not create temporary source document link:", signedError.message);
                }
                const {
                    storage_provider,
                    cloudinary_asset_id,
                    cloudinary_public_id,
                    cloudinary_resource_type,
                    cloudinary_format,
                    ...safeDocument
                } = document;
                return { ...safeDocument, signedUrl, analysis: analysisById.get(document.id) || null };
            }));
            return {
                id: share.id,
                queueNumber: index + 1,
                queueStatus: share.queue_status,
                consultationStartedAt: share.consultation_started_at,
                patientName: patientResult.data?.full_name || "Patient",
                interviewId: share.interview_id,
                grantedAt: share.granted_at,
                expiresAt: share.expires_at,
                answers: answerResult.data || [],
                assessment: assessmentResult.data || null,
                documents: sharedDocuments,
            };
        }));
        return res.json({ success: true, visits });
    } catch (error) {
        console.error("Get doctor shares error:", error);
        return res.status(500).json({ success: false, message: "Unable to load shared patient visits." });
    }
}

async function getPatientQueueStatus(req, res) {
    try {
        const patientId = getUserId(req);
        const { data: patient, error: patientError } = await supabase.from("users")
            .select("id, role").eq("id", patientId).maybeSingle();
        if (patientError) throw patientError;
        if (!patient || patient.role !== "patient") {
            return res.status(403).json({ success: false, message: "Patient account required." });
        }

        const { data: share, error } = await supabase.from("patient_shares")
            .select("id, doctor_id, interview_id, granted_at, expires_at, queue_status, consultation_started_at, consultation_ended_at")
            .eq("patient_id", patientId).is("revoked_at", null)
            .gt("expires_at", new Date().toISOString())
            .order("granted_at", { ascending: false }).limit(1).maybeSingle();
        if (error) throw error;
        if (!share) return res.json({ success: true, queue: null });

        const { data: queue, error: queueError } = await supabase.from("patient_shares")
            .select("id, queue_status")
            .eq("doctor_id", share.doctor_id).is("revoked_at", null)
            .gt("expires_at", new Date().toISOString())
            .in("queue_status", ["waiting", "in_consultation"])
            .order("granted_at", { ascending: true });
        if (queueError) throw queueError;
        const queueNumber = (queue || []).findIndex((item) => item.id === share.id) + 1;
        const { data: doctor, error: doctorError } = await supabase.from("users")
            .select("full_name").eq("id", share.doctor_id).maybeSingle();
        if (doctorError) throw doctorError;

        return res.json({
            success: true,
            queue: {
                id: share.id,
                doctorName: doctor?.full_name || "your doctor",
                queueNumber: queueNumber > 0 ? queueNumber : null,
                status: share.queue_status,
                isYourTurn: share.queue_status === "in_consultation",
                grantedAt: share.granted_at,
                consultationStartedAt: share.consultation_started_at,
                consultationEndedAt: share.consultation_ended_at,
                expiresAt: share.expires_at,
            },
        });
    } catch (error) {
        console.error("Patient Queue Status Error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your queue status." });
    }
}

async function runConsultationAction(req, res, action) {
    const doctorId = getUserId(req);
    const { data: doctor, error: doctorError } = await supabase.from("users")
        .select("id, role").eq("id", doctorId).maybeSingle();
    if (doctorError) throw doctorError;
    if (!doctor || doctor.role !== "doctor") {
        return res.status(403).json({ success: false, message: "Doctor account required." });
    }

    const rpcName = action === "start" ? "start_doctor_consultation" : "end_doctor_consultation";
    const { data, error } = await supabase.rpc(rpcName, {
        p_doctor_id: doctorId,
        p_share_id: req.params.shareId,
    });
    if (error) {
        console.error(`Doctor consultation ${action} error:`, error);
        return res.status(409).json({ success: false, message: error.message || `Unable to ${action} consultation.` });
    }
    return res.json({ success: true, share: data });
}

async function startDoctorConsultation(req, res) {
    try {
        return await runConsultationAction(req, res, "start");
    } catch (error) {
        console.error("Start doctor consultation error:", error);
        return res.status(500).json({ success: false, message: "Unable to start consultation." });
    }
}

async function endDoctorConsultation(req, res) {
    try {
        return await runConsultationAction(req, res, "end");
    } catch (error) {
        console.error("End doctor consultation error:", error);
        return res.status(500).json({ success: false, message: "Unable to end consultation." });
    }
}

module.exports = {
    getPatientTimeline,
    resolveDoctorCode,
    grantDoctorAccess,
    getDoctorShares,
    getPatientQueueStatus,
    startDoctorConsultation,
    endDoctorConsultation,
};
