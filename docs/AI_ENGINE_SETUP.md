# SEN AI OpenAI engine setup

The SEN AI app-builder endpoint is implemented at `/api/ai/generate`.

## Add the private API key

1. Create an API key in the OpenAI Platform API keys page. A Visa card in API billing is not itself an API key.
2. Open the SEN AI project in Vercel.
3. Go to **Settings → Environment Variables**.
4. Add:
   - **Name:** `OPENAI_API_KEY`
   - **Value:** your OpenAI secret API key
   - **Type:** Sensitive (or Encrypted if Sensitive is unavailable)
   - **Environment:** Preview only
   - **Git branch:** `feature/app-builder-workspace`
5. Save the variable and redeploy the latest preview deployment.

Do not put the key in GitHub files, frontend JavaScript, HTML, Supabase tables, screenshots, or this chat. Do not use a `NEXT_PUBLIC_` prefix. The browser never receives the key.

## What is connected

- The browser calls SEN AI's same-origin serverless endpoint.
- The endpoint verifies the user's Supabase login before calling OpenAI.
- The endpoint reads `OPENAI_API_KEY` only from the Vercel server environment.
- The first AI feature generates a structured business-app blueprint.

## Current product boundary

This milestone is a real authenticated AI blueprint generator, not yet a complete no-code app builder. The generated preview still uses sample data. Real per-app database provisioning, CRUD actions, generated-app login and role enforcement, automated tests, and publishing must be built and verified before SEN AI is marketed as a production app builder.

The API endpoint limits prompt length and model output size. Review OpenAI usage and set a spending limit in the OpenAI Platform before inviting outside users.
