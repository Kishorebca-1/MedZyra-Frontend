const { createClient } = require("@supabase/supabase-js");

const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;

function isPrivilegedSupabaseKey(key) {
    // New Supabase secret keys are opaque and use this prefix. Legacy service
    // role keys are JWTs whose role claim must be service_role.
    if (key.startsWith("sb_secret_")) return true;

    const parts = key.split(".");
    if (parts.length !== 3) return false;

    try {
        const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
        return claims.role === "service_role";
    } catch {
        return false;
    }
}

if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    throw new Error(
        "Missing SUPABASE_URL or SUPABASE_SECRET_KEY. Copy .env.example to .env and add your Supabase credentials."
    );
}

if (!isPrivilegedSupabaseKey(SUPABASE_SECRET_KEY)) {
    throw new Error(
        "SUPABASE_SECRET_KEY must be the Supabase Secret key (sb_secret_...) or legacy service_role key. Do not use the publishable/anon key; backend writes will fail RLS."
    );
}

const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_SECRET_KEY,
    {
        // Keep this elevated server client isolated from any user session.
        auth: {
            autoRefreshToken: false,
            persistSession: false,
            detectSessionInUrl: false,
        },
    }
);

module.exports = supabase;
