# Security

## What TIKI does with your data

TIKI is a Next.js app you run with your own provider keys. The keys live in `.env.local` on the server and are only read by the API routes. `/api/health` reports whether each key is set, never its value.

In live mode the browser sends:

- a sampled still frame (JPEG, 768 px wide) to `/api/analyze`, which forwards it to Google Gemini
- the paused frame and your question to `/api/ask`, which forwards them to Google Gemini
- the text of a voice line to `/api/voice`, which forwards it to the Sesame Space at `SESAME_SPACE_URL` if set, otherwise to Deepgram

The server stores no frames or questions. If Upstash is configured, generated audio is cached there for 30 days under a hash of the voice and text. Rate limits are per-IP counters held in server memory.

The browser keeps your last 20 moments, the last input mode and whether you've seen the camera tips in `localStorage`. The layout includes Vercel Web Analytics and Speed Insights. They collect data only when deployed on Vercel with those features on; in development they load a debug script from Vercel's CDN.

## Limits

The frame you send is a picture of whatever is on your screen or in front of your camera. Anything visible in it goes to Google. Share a tab, not your whole screen.

The rate limiter is in memory, per server instance, and keyed on `x-forwarded-for`. It slows down casual abuse of a public deployment; it doesn't stop a determined client from spending your provider quota. Put a deployment that holds paid keys behind your own access control.

## Reporting a vulnerability

If you find a way to read the server's keys, make the API routes send data somewhere they shouldn't, or get around the request checks, report it privately: open this repository's **Security** tab and choose **Report a vulnerability**. Please don't file a public issue first.

This is a single-maintainer project with no bug bounty. You'll get an honest answer about whether and when it will be fixed.
