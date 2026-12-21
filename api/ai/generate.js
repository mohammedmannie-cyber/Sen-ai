// Vercel serverless endpoint for SEN AI's private OpenAI connection.
// OPENAI_API_KEY must exist only in Vercel Environment Variables.
const SUPABASE_URL = process.env.SUPABASE_URL || "https://jkivphpjjekrmmdhjmdt.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_X4Bk-HW4hqji7YnValUKgQ_YRuhbB2s";
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini";
// Accept the existing Vercel variable spellings while preserving the preferred name.
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || process.env.openai_api_key || process.env.open_ai_api_key;

function send(res, status, payload) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.end(JSON.stringify(payload));
}

export default async function handler(req, res) {
  if (req.method === "GET") {
    return send(res, 200, {
      configured: Boolean(OPENAI_API_KEY),
      model: OPENAI_MODEL
    });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return send(res, 405, { error: "Method not allowed." });
  }

  const apiKey = OPENAI_API_KEY;
  if (!apiKey) {
    return send(res, 503, {
      error: "The SEN AI engine is not configured yet. Add OPENAI_API_KEY to the Vercel project Environment Variables."
    });
  }

  const authorization = req.headers.authorization || "";
  const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!accessToken) return send(res, 401, { error: "Please sign in to SEN AI first." });

  try {
    const authResponse = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: "Bearer " + accessToken
      }
    });
    if (!authResponse.ok) return send(res, 401, { error: "Your SEN AI session is invalid or expired. Please sign in again." });
    const user = await authResponse.json();
    if (!user || !user.id) return send(res, 401, { error: "Could not verify your SEN AI account." });

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
    const language = typeof body.language === "string" ? body.language.slice(0, 40) : "English";

    if (prompt.length < 15) return send(res, 400, { error: "Please describe your application in at least 15 characters." });
    if (prompt.length > 5000) return send(res, 400, { error: "Please keep the application description under 5,000 characters." });

    const schema = {
      type: "object",
      additionalProperties: false,
      required: ["app_type", "label", "summary", "pages", "entities", "roles", "workflows"],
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
        workflows: { type: "array", items: { type: "string" } }
      }
    };

    const aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        temperature: 0.2,
        max_tokens: 1800,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "sen_ai_application_blueprint",
            strict: true,
            schema
          }
        },
        messages: [
          {
            role: "system",
            content: "You are SEN AI, a practical software architect for businesses. Convert the business owner's request into a clear, buildable application blueprint. Return only the required structured JSON. Keep the first version small and realistic. Define 3 to 7 useful pages, 3 to 7 data entities, 2 to 4 roles, and 3 to 6 workflows. Each entity should have 3 to 6 concise fields. Never claim the application is already deployed, connected to a live database, or production-ready. Use the requested language."
          },
          {
            role: "user",
            content: "Application name: " + (name || "Not specified") + "\nLanguage: " + language + "\nBusiness requirements: " + prompt
          }
        ]
      })
    });

    const aiData = await aiResponse.json();
    if (!aiResponse.ok) {
      const message = aiData && aiData.error && aiData.error.message
        ? aiData.error.message
        : "OpenAI could not complete this request.";
      return send(res, aiResponse.status === 429 ? 429 : 502, { error: message });
    }

    const content = aiData.choices && aiData.choices[0] && aiData.choices[0].message && aiData.choices[0].message.content;
    if (!content) return send(res, 502, { error: "The AI returned an empty application blueprint." });

    let blueprint;
    try {
      blueprint = JSON.parse(content);
    } catch {
      return send(res, 502, { error: "The AI response could not be read. Please try again." });
    }

    return send(res, 200, {
      blueprint,
      usage: aiData.usage || null,
      model: aiData.model || OPENAI_MODEL
    });
  } catch (error) {
    return send(res, 500, { error: "SEN AI could not reach its AI service. Please try again." });
  }
}
