# BriefReady

BriefReady turns a pasted client request into an editable, evidence-linked project brief. It has no accounts or database. A local draft is saved in the browser's `localStorage`.

## Requirements

- Node.js and npm
- A Gemini API key for analysis
- Vercel CLI for running the serverless API locally

## Run locally

1. Install dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env` and set `AI_API_KEY` to a Gemini API key. Keep the key in this server-side environment file; do not add it to a `VITE_*` variable.

3. Start the Vercel development server:

   ```sh
   npx vercel dev --local
   ```

4. Open the local URL printed by Vercel. This serves the Vite app and `api/analyze.ts` together.

The app sends request text to Gemini only when Analyse is selected. The API function does not log request text. Set `AI_MODEL` in `.env` to override the default model (`gemini-3.5-flash-lite`). Restart the development server after changing environment variables.

## Use the brief

- Select an example or paste a client request, then choose **Analyse request**.
- Review confirmed, unclear, and missing items. Edits retain the original source quote; changes to the request show a stale-results notice.
- The editable project brief includes the analyzed original request, confirmed requirements, unclear points, missing decisions, and a deliverables checklist. Checklist entries come only from confirmed page and feature items.
- BriefReady does not invent completion checks. If proposed checks are added later, they should be labeled **Suggested, not agreed**.
- Re-analyzing asks before replacing user edits. **Copy brief** copies the editable brief. **Clear all** removes the request and brief after confirmation when a draft exists.
- Draft state is saved locally in the current browser. Browser storage restrictions or quota limits can prevent persistence; the app remains usable for the current page session.

## Checks

```sh
npm test
npm run build
```
