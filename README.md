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
