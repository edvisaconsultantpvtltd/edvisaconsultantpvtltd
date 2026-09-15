// EDVisa — primary admin can set passwords (staff: no current password).
// Deploy: supabase functions deploy admin-password
// Secrets: none extra (uses SUPABASE_SERVICE_ROLE_KEY automatically)
// Requires a valid user JWT. Only contact@edvisa.in may call this.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const PRIMARY = "contact@edvisa.in";
const ALLOWED = new Set([
  "contact@edvisa.in",
  "edvisachd@gmail.com",
  "edvisaconsultantpvtltd@gmail.com",
  "consult@edvisa.in",
]);

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const authHeader = req.headers.get("Authorization") || "";
  const userClient = createClient(supabaseUrl, anon, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: userErr,
  } = await userClient.auth.getUser();
  if (userErr || !user?.email) return json({ error: "Not signed in" }, 401);

  if (user.email.toLowerCase() !== PRIMARY) {
    return json({ error: "Only the primary admin can change passwords." }, 403);
  }

  let body: {
    account?: string;
    currentPassword?: string;
    newPassword?: string;
  };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const account = String(body.account || "").toLowerCase().trim();
  const newPassword = String(body.newPassword || "");
  const currentPassword = String(body.currentPassword || "");

  if (!ALLOWED.has(account)) return json({ error: "Unknown account" }, 400);
  if (newPassword.length < 8) {
    return json({ error: "New password must be at least 8 characters." }, 400);
  }

  const admin = createClient(supabaseUrl, service);

  if (account === PRIMARY) {
    const check = createClient(supabaseUrl, anon);
    const { error } = await check.auth.signInWithPassword({
      email: PRIMARY,
      password: currentPassword,
    });
    if (error) {
      return json({ error: "Current password is incorrect." }, 400);
    }
  }

  const { data: list, error: listErr } = await admin.auth.admin.listUsers({
    perPage: 200,
  });
  if (listErr) return json({ error: "Could not list users" }, 500);
  const target = (list.users || []).find(
    (u) => (u.email || "").toLowerCase() === account,
  );
  if (!target) {
    return json(
      { error: "That login does not exist yet. Create the user in Authentication first." },
      404,
    );
  }

  const { error: updErr } = await admin.auth.admin.updateUserById(target.id, {
    password: newPassword,
  });
  if (updErr) return json({ error: updErr.message }, 400);

  await admin.from("admin_audit").insert({
    actor_id: user.id,
    actor_email: user.email,
    action: "password",
    entity: "account",
    entity_id: target.id,
    summary: `Password updated for ${account}`,
  });

  return json({ ok: true, account });
});
