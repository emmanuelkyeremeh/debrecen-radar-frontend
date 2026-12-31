# Debrecen Radar frontend

Private frontend repository for Debrecen Radar. The matching repository is
`emmanuelkyeremeh/debrecen-radar-backend`.

Run `npm ci`, then `npm run dev` from this repository root.
Vite runs on http://127.0.0.1:5173 and proxies /api to the backend at http://127.0.0.1:3001. Run npm run build for production.

The `frontend/` directory preserves the working app layout; `shared/` contains
pure geometry helpers mirrored in both repositories. 
Do not commit .env files, feed downloads, caches or node_modules. See PROJECT.md
for data provenance and the original combined-workspace development notes.

`optional-3d-checkpoint` marks the pre-3D-only rollback version in both repositories.

## Render backend connection

The frontend stays on Vercel. Once the backend is healthy on Render, set the
Vercel environment variable `VITE_API_BASE_URL=https://YOUR-SERVICE.onrender.com`
for the intended deployment environment, then redeploy the frontend. This is a
build-time value; changing it does not update an existing build.

Configure the backend's `FRONTEND_ORIGINS` with the exact frontend origin
(e.g. `https://debrecen-radar.vercel.app`), without a trailing slash. Never place
`NVIDIA_API_KEY` or other backend credentials in `VITE_*` variables.

Render Free is currently a trial: local saved conversations and quota state do
not survive restarts, and CPU/memory constraints still require host testing.
Backend setup details are in the backend repository's `deployment/RENDER.md`.
