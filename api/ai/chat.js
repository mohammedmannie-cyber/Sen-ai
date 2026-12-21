// Conversational application architect for SEN AI.
// Uses only the server-side OpenAI secret and verifies the signed-in SEN AI user.
const SUPABASE_URL = process.env.SUPABASE_URL || "https://jkivphpjjekrmmdhjmdt.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_X4Bk-HW4hqji7YnValUKgQ_YRuhbB2s";
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini";
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || process.env.openai_api_key || process.env.open_ai_api_key;

function send(res, status, payload) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.end(JSON.stringify(payload));
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Method not allowed." });
  }
  if (!OPENAI_API_KEY) return send(res, 503, { error: "SEN AI's private AI engine is not configured." });

  const authorization = req.headers.authorization || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return send(res, 401, { error: "Sign in to SEN AI before building an application." });

  try {
    const auth = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + token }
    });
    if (!auth.ok) return send(res, 401, { error: "Your session expired. Please sign in again." });
    const user = await auth.json();
    if (!user || !user.id) return send(res, 401, { error: "Could not verify your SEN AI account." });

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "My application";
    const language = typeof body.language === "string" ? body.language.slice(0, 40) : "English";
    const current = body.blueprint && typeof body.blueprint === "object" ? body.blueprint : null;
    const history = Array.isArray(body.history) ? body.history.slice(-12) : [];

    if (message.length < 2) return send(res, 400, { error: "Tell SEN AI what you want to change or build." });
    if (message.length > 4000) return send(res, 400, { error: "Please keep each message under 4,000 characters." });

    const schema = {
      type: "object",
      additionalProperties: false,
      required: ["app_type", "label", "summary", "pages", "entities", "roles", "workflows", "assistant_message"],
      properties: {
        app_type: { type: "string", enum: ["school", "inventory", "clinic", "finance", "crm", "custom"] },
        label: { type: "string" },
        summary: { type: "string" },
        pages: { type: "array", items: { type: "string" } },
        entities: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["name", "fields"],
            properties: {
              name: { type: "string" },
              fields: { type: "array", items: { type: "string" } }
            }
          }
        },
        roles: { type: "array", items: { type: "string" } },
        workflows: { type: "array", items: { type: "string" } },
        assistant_message: { type: "string" }
      }
    };

    const instructions = [
      "You are SEN AI, an honest conversational app-building assistant for small businesses.",
      "The user is building a real business application. Help through conversation, not generic encouragement.",
      "Return a complete updated application blueprint every time, preserving all valid existing requirements unless the user asks to change them.",
      "Create a useful first version with 3-7 pages, 2-7 data entities, 2-4 roles, and 2-6 workflows.",
      "For each entity, provide concise field labels that can become real form inputs. Avoid sensitive medical or financial data unless explicitly required.",
      "Keep the scope buildable. Do not claim the app is deployed, published, production-ready, or has features not represented in the blueprint.",
      "The assistant_message should briefly explain what changed and mention one important missing requirement only when necessary.",
      "Use the requested language: " + language + "."
    ].join(" ");

    const userContent = [
      "Application name: " + name,
      "Latest user message: " + message,
      "Current blueprint (may be null): " + JSON.stringify(current),
      "Recent conversation: " + JSON.stringify(history)
    ].join("\n\n");

    const ai = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: "Bearer " + OPENAI_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        temperature: 0.2,
        max_tokens: 2400,
        response_format: {
          type: "json_schema",
          json_schema: { name: "sen_ai_conversational_app_blueprint", strict: true, schema }
        },
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: userContent }
        ]
      })
    });
    const result = await ai.json();
    if (!ai.ok) {
      const message = result && result.error && result.error.message ? result.error.message : "OpenAI could not complete this request.";
      return send(res, ai.status === 429 ? 429 : 502, { error: message });
    }
    const raw = result.choices && result.choices[0] && result.choices[0].message && result.choices[0].message.content;
    if (!raw) return send(res, 502, { error: "SEN AI received an empty response. Please try again." });
    let blueprint;
    try { blueprint = JSON.parse(raw); }
    catch { return send(res, 502, { error: "SEN AI could not read the AI response. Please try again." }); }

    return send(res, 200, { blueprint, model: result.model || OPENAI_MODEL, usage: result.usage || null });
  } catch (error) {
    return send(res, 500, { error: "SEN AI could not reach its AI service. Please try again." });
  }
}
