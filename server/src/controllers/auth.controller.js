const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const supabase = require("../config/supabase");
const sendPasswordResetEmail = require("../services/password-reset.service");

let googleClient = null;
function getGoogleClient() {
    if (googleClient) return googleClient;
    try {
        const { OAuth2Client } = require("google-auth-library");
        googleClient = new OAuth2Client();
        return googleClient;
    } catch {
        return null;
    }
}

const normalizedRole = (role) => {
    const clean = String(role || "patient").trim().toLowerCase();
    if (clean === "admin") return "admin";
    if (clean === "doctor") return "doctor";
    if (clean === "patient") return "patient";
    return "patient";
};

const extractDoctorProfile = (meta = {}) => {
    if (!meta) return null;
    const specialty = meta.specialty || null;
    const licenseNumber = meta.license_number || meta.licenseNumber || null;
    const clinicName = meta.clinic_name || meta.clinicName || null;
    const roomNumber = meta.room_number || meta.roomNumber || null;
    if (!specialty && !licenseNumber && !clinicName && !roomNumber) return null;
    return { specialty, licenseNumber, clinicName, roomNumber };
};

const signToken = (user, roleOverride) =>
    jwt.sign(
        {
            userId: user.id,
            authUserId: user.auth_user_id || null,
            email: user.email || null,
            role: normalizedRole(roleOverride || user.role),
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || "1d",
        }
    );

async function getHealthProfile(userId) {
    const { data, error } = await supabase
        .from("health_profiles")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();

    if (error) {
        throw error;
    }

    return data || null;
}

async function createRoleProfile(userId, role, profile = {}) {
    profile = profile || {};
    const table = role === "doctor" ? "doctor_profiles" : "patient_profiles";
    const row = role === "doctor"
        ? {
            user_id: userId,
            specialty: profile.specialty || null,
            license_number: profile.licenseNumber || profile.license_number || null,
            clinic_name: profile.clinicName || profile.clinic_name || null,
            room_number: profile.roomNumber || profile.room_number || null,
        }
        : {
            user_id: userId,
            date_of_birth: profile.dateOfBirth || profile.date_of_birth || null,
            gender: profile.gender || null,
            blood_group: profile.bloodGroup || profile.blood_group || null,
            city: profile.city || null,
            emergency_contact: profile.emergencyContact || profile.emergency_contact || null,
        };
    const { error } = await supabase.from(table).insert(row);
    if (error) throw error;
}

async function getPatientProfile(userId) {
    const { data, error } = await supabase
        .from("patient_profiles")
        .select("user_id, date_of_birth, gender, blood_group, city, emergency_contact")
        .eq("user_id", userId)
        .maybeSingle();
    if (error) throw error;
    return data || null;
}

async function getDoctorProfile(userId, fallbackMetadata = {}) {
    const { data, error } = await supabase
        .from("doctor_profiles")
        .select("specialty, license_number, clinic_name, room_number")
        .eq("user_id", userId)
        .maybeSingle();
    if (error && error.code !== "PGRST205" && error.code !== "PGRST204") throw error;
    return data ? extractDoctorProfile(data) : extractDoctorProfile(fallbackMetadata);
}

// ===============================
// REGISTER
// ===============================

const register = async (req, res) => {
    let authUserId = null;

    try {
        const {
            fullName: rawFullName,
            name: rawName,
            phone: rawPhone,
            email: rawEmail,
            password,
            role: rawRole,
            specialty: rawSpecialty,
            licenseNumber: rawLicenseNumber,
            clinicName: rawClinicName,
            roomNumber: rawRoomNumber,
            dateOfBirth,
            gender,
            bloodGroup,
            city,
            emergencyContact,
            termsAccepted,
            height,
            weight,
            allergies,
            smoking,
            drinking,
            exercise,
            chronicConditions
        } = req.body;

        const role = normalizedRole(rawRole);
        const specialty = typeof rawSpecialty === "string" ? rawSpecialty.trim() : "";
        const licenseNumber = typeof rawLicenseNumber === "string" ? rawLicenseNumber.trim() : "";
        const clinicName = typeof rawClinicName === "string" ? rawClinicName.trim() : "";
        const roomNumber = typeof rawRoomNumber === "string" ? rawRoomNumber.trim() : "";

        const fullName =
            typeof rawFullName === "string" && rawFullName.trim()
                ? rawFullName.trim()
                : typeof rawName === "string"
                    ? rawName.trim()
                    : "";

        const email = rawEmail
            ? rawEmail.trim().toLowerCase()
            : null;
        const phone = rawPhone
            ? rawPhone.trim().replace(/[\s()-]/g, "")
            : null;

        // ==============================
        // VALIDATION
        // ==============================

        if (!fullName) {
            return res.status(400).json({
                success: false,
                message: "Full name is required"
            });
        }

        if (fullName.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Name must be 100 characters or fewer"
            });
        }

        if (!email && !phone) {
            return res.status(400).json({
                success: false,
                message: "Email or phone is required"
            });
        }

        if (password !== undefined && password !== null && password !== "") {
            if (typeof password !== "string" || password.length < 8) {
                return res.status(400).json({
                    success: false,
                    message: "Password must be at least 8 characters"
                });
            }
        }

        // Supabase Auth expects phone numbers in E.164 form, including the +.
        if (phone && !/^\+[1-9]\d{7,14}$/.test(phone)) {
            return res.status(400).json({
                success: false,
                message: "Phone number must include + and the country code (for example, +14155552671)"
            });
        }

        if (role === "doctor" && (!specialty || !licenseNumber || !clinicName)) {
            return res.status(400).json({
                success: false,
                message: "Specialty, medical license number, and clinic/hospital name are required for doctor accounts"
            });
        }

        if (termsAccepted === false) {
            return res.status(400).json({
                success: false,
                message: "You must accept the Terms & Conditions"
            });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                success: false,
                message: "Account service is not configured (JWT_SECRET is missing)"
            });
        }

        // ==============================
        // CHECK EXISTING EMAIL
        // ==============================

        if (email) {
            const { data: existingEmail, error: emailError } = await supabase
                .from("users")
                .select("id")
                .eq("email", email)
                .limit(1);

            if (emailError) throw emailError;

            if (existingEmail && existingEmail.length > 0) {
                return res.status(409).json({
                    success: false,
                    message: "Email already registered"
                });
            }
        }

        // ==============================
        // CHECK EXISTING PHONE
        // ==============================

        if (phone) {
            const { data: existingPhone, error: phoneError } = await supabase
                .from("users")
                .select("id")
                .eq("phone", phone)
                .limit(1);

            if (phoneError) throw phoneError;

            if (existingPhone && existingPhone.length > 0) {
                return res.status(409).json({
                    success: false,
                    message: "Phone number already registered"
                });
            }
        }

        // ==============================
        // CREATE SUPABASE AUTH USER
        // ==============================

        const authUserData = {
            user_metadata: {
                full_name: fullName,
                phone: phone || null,
                role,
                ...(role === "doctor"
                    ? {
                        specialty,
                        license_number: licenseNumber,
                        clinic_name: clinicName,
                        room_number: roomNumber || "Room 4",
                    }
                    : {}),
            }
        };

        if (email) {
            authUserData.email = email;
            authUserData.email_confirm = true;
        }

        if (phone) {
            authUserData.phone = phone;
        }

        if (typeof password === "string" && password.length >= 8) {
            authUserData.password = password;
        }

        const { data: authData, error: authError } = await supabase.auth.admin.createUser(authUserData);

        if (authError) {
            console.error("Supabase Auth Error:", authError);

            if (["user_already_exists", "email_exists", "phone_exists"].includes(authError.code)) {
                return res.status(409).json({
                    success: false,
                    message: "An account already exists for this email or phone. Sign in or contact support to recover access."
                });
            }

            return res.status(400).json({
                success: false,
                message: "Failed to create authentication account",
                error: authError.message
            });
        }

        authUserId = authData.user.id;
        console.log("Supabase Auth User Created:", authUserId);

        // ==============================
        // CREATE MEDZYRA USER
        // ==============================

        const { data: user, error: userError } = await supabase
            .from("users")
            .insert({
                auth_user_id: authUserId,
                full_name: fullName,
                role,
                phone: phone || null,
                email: email || null,
                terms_accepted: termsAccepted !== undefined ? Boolean(termsAccepted) : true
            })
            .select()
            .single();

        if (userError) {
            console.error("MedZyra User Error:", userError);
            await supabase.auth.admin.deleteUser(authUserId);

            return res.status(500).json({
                success: false,
                message: "Failed to create MedZyra user",
                error: userError.message
            });
        }

        try {
            await createRoleProfile(user.id, role, {
                specialty,
                licenseNumber,
                clinicName,
                roomNumber: roomNumber || "Room 4",
                dateOfBirth,
                gender,
                bloodGroup,
                city,
                emergencyContact,
            });
        } catch (profileError) {
            console.error("Role Profile Error:", profileError);
            await supabase.from("users").delete().eq("id", user.id);
            await supabase.auth.admin.deleteUser(authUserId);
            return res.status(500).json({
                success: false,
                message: `Failed to create ${role} profile`,
                error: profileError.message,
            });
        }

        // ==============================
        // CREATE HEALTH PROFILE
        // ==============================

        const { error: profileError } = await supabase
            .from("health_profiles")
            .insert({
                user_id: user.id,
                height_cm: height || null,
                weight_kg: weight || null,
                allergies: allergies || null,
                smoking: smoking || null,
                drinking: drinking || null,
                exercise: exercise || null,
                chronic_conditions: chronicConditions || null
            });

        if (profileError) {
            console.error("Health Profile Error:", profileError);
            await supabase.from("users").delete().eq("id", user.id);
            await supabase.auth.admin.deleteUser(authUserId);

            return res.status(500).json({
                success: false,
                message: "Failed to create health profile",
                error: profileError.message
            });
        }

        const healthProfile = await getHealthProfile(user.id);
        const patientProfile = role === "patient" ? await getPatientProfile(user.id) : null;
        const doctorProfile = role === "doctor" ? await getDoctorProfile(user.id, authData.user.user_metadata) : null;
        const accessToken = signToken(user, role);

        return res.status(201).json({
            success: true,
            message: "Account created successfully 🎉",
            data: {
                userId: user.id,
                authUserId,
                name: user.full_name,
                fullName: user.full_name,
                dateOfBirth: patientProfile?.date_of_birth || user.date_of_birth || null,
                email: user.email,
                phone: user.phone,
                role,
                doctorProfile,
                healthProfile,
                token: accessToken,
                accessToken,
                refreshToken: null
            }
        });
    } catch (error) {
        console.error("Registration Error:", error);

        if (authUserId) {
            try {
                await supabase.auth.admin.deleteUser(authUserId);
            } catch (deleteError) {
                console.error("Auth Rollback Error:", deleteError.message);
            }
        }

        return res.status(500).json({
            success: false,
            message: error?.message === "TypeError: fetch failed"
                ? "The account service cannot reach Supabase. Check the configured Supabase project URL and network settings."
                : "Failed to create account. Check the server logs for details.",
            error: error.message
        });
    }
};

// ===============================
// LOGIN (EMAIL + PASSWORD)
// ===============================

const login = async (req, res) => {
    try {
        const { email, password, role: requestedRole } = req.body;

        const normalizedEmail =
            typeof email === "string"
                ? email.trim().toLowerCase()
                : "";

        if (!normalizedEmail || typeof password !== "string" || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required",
            });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                success: false,
                message: "Account service is not configured (JWT_SECRET is missing)",
            });
        }

        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
            email: normalizedEmail,
            password,
        });

        if (authError || !authData?.user) {
            console.warn("Password sign-in rejected by Supabase Auth:", {
                code: authError?.code || null,
                status: authError?.status || null,
                message: authError?.message || "No user returned",
            });
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }

        const { data: user, error: userError } = await supabase
            .from("users")
            .select("*")
            .eq("auth_user_id", authData.user.id)
            .maybeSingle();

        if (userError) throw userError;

        if (!user) {
            console.error("Password sign-in succeeded, but no public.users profile is linked to the Auth user.");
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }

        const role = normalizedRole(user.role || authData.user.user_metadata?.role);
        if (requestedRole && normalizedRole(requestedRole) !== role) {
            return res.status(403).json({
                success: false,
                message: `This account is registered as a ${role}. Choose the ${role} sign-in option.`,
            });
        }
        const doctorProfile = role === "doctor" ? await getDoctorProfile(user.id, authData.user.user_metadata) : null;
        const patientProfile = role === "patient" ? await getPatientProfile(user.id) : null;
        const token = signToken(user, role);
        const healthProfile = await getHealthProfile(user.id);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: {
                user: {
                    id: user.id,
                    authUserId: user.auth_user_id,
                    name: user.full_name,
                    fullName: user.full_name,
                    dateOfBirth: patientProfile?.date_of_birth || user.date_of_birth || null,
                    email: user.email,
                    phone: user.phone,
                    role,
                    doctorProfile,
                },
                healthProfile,
                token,
                accessToken: token,
            },
        });
    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

// ===============================
// FORGOT PASSWORD
// ===============================

const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;

        const normalizedEmail =
            typeof email === "string"
                ? email.trim().toLowerCase()
                : "";

        if (!normalizedEmail) {
            return res.status(400).json({
                success: false,
                message: "Email is required",
            });
        }

        const { data: user, error: userError } = await supabase
            .from("users")
            .select("id, full_name, email, auth_user_id")
            .eq("email", normalizedEmail)
            .maybeSingle();

        if (userError) throw userError;

        const successMessage =
            "If an account exists with this email, password reset instructions will be sent";

        if (!user || !user.auth_user_id) {
            return res.status(200).json({
                success: true,
                message: successMessage,
            });
        }

        const resetToken = crypto.randomBytes(32).toString("hex");
        const hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex");
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        const resetKey = `reset:${normalizedEmail}`;

        await supabase.from("email_otps").delete().eq("email", resetKey);
        const { error: insertError } = await supabase.from("email_otps").insert({
            email: resetKey,
            otp_hash: hashedToken,
            expires_at: expiresAt,
            attempts: 0,
        });

        if (insertError) throw insertError;

        const frontendUrl = (
            process.env.FRONTEND_URL ||
            "http://localhost:5173"
        ).trim().replace(/\/+$/, "");

        const resetUrl =
            `${frontendUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;

        try {
            await sendPasswordResetEmail({
                to: user.email,
                name: user.full_name,
                resetUrl,
            });
        } catch (emailError) {
            console.error("❌ Password reset email error:", emailError);
            await supabase.from("email_otps").delete().eq("email", resetKey);

            return res.status(500).json({
                success: false,
                message: "Password reset email could not be sent",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Password reset email sent successfully",
        });
    } catch (error) {
        console.error("❌ Forgot password error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

// ===============================
// RESET PASSWORD
// ===============================

const resetPassword = async (req, res) => {
    try {
        const { token, password } = req.body;

        if (
            typeof token !== "string" ||
            !token ||
            typeof password !== "string" ||
            password.length < 8
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "A valid reset token and a password of at least 8 characters are required",
            });
        }

        const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

        const { data: resetRow, error: resetLookupError } = await supabase
            .from("email_otps")
            .select("id, email, expires_at")
            .eq("otp_hash", hashedToken)
            .like("email", "reset:%")
            .gt("expires_at", new Date().toISOString())
            .maybeSingle();

        if (resetLookupError) throw resetLookupError;

        if (!resetRow) {
            return res.status(400).json({
                success: false,
                message: "This password reset link is invalid or has expired",
            });
        }

        const targetEmail = resetRow.email.replace(/^reset:/, "");

        const { data: user, error: userError } = await supabase
            .from("users")
            .select("id, auth_user_id")
            .eq("email", targetEmail)
            .maybeSingle();

        if (userError) throw userError;

        if (!user || !user.auth_user_id) {
            return res.status(400).json({
                success: false,
                message: "This password reset link is invalid or has expired",
            });
        }

        const { error: updateError } = await supabase.auth.admin.updateUserById(
            user.auth_user_id,
            { password }
        );

        if (updateError) throw updateError;

        await supabase.from("email_otps").delete().eq("id", resetRow.id);

        return res.status(200).json({
            success: true,
            message: "Password reset successful. You can now sign in.",
        });
    } catch (error) {
        console.error("Reset password error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

// ===============================
// GOOGLE LOGIN / REGISTRATION
// ===============================

const googleLogin = async (req, res) => {
    try {
        const {
            credential,
            role: requestedRole,
            doctorProfile: requestedDoctorProfile,
            fullName: requestedFullName,
            mode = "login",
        } = req.body;
        const client = getGoogleClient();

        if (!process.env.GOOGLE_CLIENT_ID || !client) {
            return res.status(503).json({
                success: false,
                message: "Google sign-in is not configured",
            });
        }

        if (typeof credential !== "string" || !credential) {
            return res.status(400).json({
                success: false,
                message: "Google credential is required",
            });
        }

        const ticket = await client.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID,
        });

        const payload = ticket.getPayload();

        if (!payload?.email || !payload.email_verified || !payload.sub) {
            return res.status(401).json({
                success: false,
                message: "Google account email is not verified",
            });
        }

        const email = payload.email.trim().toLowerCase();
        const name = (typeof requestedFullName === "string" && requestedFullName.trim()
            ? requestedFullName
            : payload.name || email.split("@")[0]).trim().slice(0, 100);

        let { data: user, error: userError } = await supabase
            .from("users")
            .select("*")
            .eq("email", email)
            .maybeSingle();

        if (userError) throw userError;

        const desiredRole = normalizedRole(requestedRole);
        let authMeta = {};

        if (user && mode === "create") {
            return res.status(409).json({
                success: false,
                message: "An account already exists for this Google email. Choose Log in instead.",
            });
        }

        if (!user) {
            if (mode !== "create") {
                return res.status(404).json({
                    success: false,
                    message: "No account exists for this Google email. Choose Create account first.",
                });
            }
            if (desiredRole === "doctor" && (!requestedDoctorProfile?.specialty || !requestedDoctorProfile?.licenseNumber || !requestedDoctorProfile?.clinicName)) {
                return res.status(400).json({
                    success: false,
                    message: "Doctor Google sign-up requires a specialty, license number, and clinic name.",
                });
            }
            const { data: authData, error: authError } = await supabase.auth.admin.createUser({
                email,
                email_confirm: true,
                user_metadata: {
                    full_name: name,
                    google_id: payload.sub,
                    role: desiredRole,
                    ...(desiredRole === "doctor" && requestedDoctorProfile
                        ? {
                            specialty: requestedDoctorProfile.specialty || "General Physician",
                            license_number: requestedDoctorProfile.licenseNumber || null,
                            clinic_name: requestedDoctorProfile.clinicName || "MedCare Hospital",
                            room_number: requestedDoctorProfile.roomNumber || "Room 4",
                        }
                        : {}),
                },
            });

            if (authError) throw authError;
            authMeta = authData.user.user_metadata || {};

            const { data: createdUser, error: createError } = await supabase
                .from("users")
                .insert({
                    auth_user_id: authData.user.id,
                    full_name: name,
                    email,
                    role: desiredRole,
                    terms_accepted: true,
                })
                .select()
                .single();

            if (createError) {
                await supabase.auth.admin.deleteUser(authData.user.id);
                throw createError;
            }

            try {
                await createRoleProfile(createdUser.id, desiredRole, requestedDoctorProfile);
            } catch (profileError) {
                await supabase.from("users").delete().eq("id", createdUser.id);
                await supabase.auth.admin.deleteUser(authData.user.id);
                throw profileError;
            }

            await supabase.from("health_profiles").insert({ user_id: createdUser.id });
            user = createdUser;
        } else if (user.auth_user_id) {
            const { data: authLookup } = await supabase.auth.admin.getUserById(user.auth_user_id);
            authMeta = authLookup?.user?.user_metadata || {};
        }

        const role = normalizedRole(user.role || authMeta.role || desiredRole);
        if (role !== desiredRole) {
            return res.status(403).json({
                success: false,
                message: `This Google account is registered as a ${role}. Choose the ${role} option.`,
            });
        }
        const doctorProfile = role === "doctor" ? await getDoctorProfile(user.id, authMeta) : null;
        const patientProfile = role === "patient" ? await getPatientProfile(user.id) : null;
        const token = signToken(user, role);

        return res.status(200).json({
            success: true,
            message: "Google sign-in successful",
            data: {
                user: {
                    id: user.id,
                    authUserId: user.auth_user_id,
                    name: user.full_name,
                    fullName: user.full_name,
                    dateOfBirth: patientProfile?.date_of_birth || user.date_of_birth || null,
                    email: user.email,
                    role,
                    doctorProfile,
                },
                token,
                accessToken: token,
            },
        });
    } catch (error) {
        console.error("Google sign-in error:", error.message);

        return res.status(401).json({
            success: false,
            message: "Google sign-in could not be verified",
        });
    }
};

// ===============================
// CURRENT VERIFIED USER
// ===============================

const getCurrentUser = async (req, res) => {
    try {
        const userId = req.user.userId || req.user.id;
        const { data: user, error } = await supabase
            .from("users")
            .select("id, auth_user_id, full_name, email, phone, date_of_birth")
            .eq("id", userId)
            .maybeSingle();

        if (error) throw error;

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Account is unavailable",
            });
        }

        const patientProfile = normalizedRole(req.user.role) === "patient"
            ? await getPatientProfile(user.id)
            : null;

        return res.status(200).json({
            success: true,
            data: {
                user: {
                    id: user.id,
                    authUserId: user.auth_user_id,
                    name: user.full_name,
                    fullName: user.full_name,
                    dateOfBirth: patientProfile?.date_of_birth || user.date_of_birth || null,
                    email: user.email,
                    phone: user.phone,
                    role: normalizedRole(req.user.role),
                },
            },
        });
    } catch (error) {
        console.error("Get current user error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

const getGoogleAuthConfig = (req, res) => {
    const clientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
    return res.status(200).json({
        success: true,
        googleEnabled: Boolean(clientId),
        googleClientId: clientId || null,
    });
};

module.exports = {
    register,
    login,
    forgotPassword,
    resetPassword,
    googleLogin,
    getGoogleAuthConfig,
    getCurrentUser,
};
