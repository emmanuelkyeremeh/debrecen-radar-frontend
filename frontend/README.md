# Debrecen Radar frontend

Self-contained React + Vite + MapLibre application. No files outside this folder are required to build or test it. Node 22+.

```sh
npm ci
cp .env.example .env
npm run dev
npm test
npm run build
```

Development defaults to Vite's `/api` proxy at localhost:3001. Production: set `VITE_API_BASE_URL=https://your-backend.example` before building. Use the backend origin without `/api` or a trailing slash. Deploy `dist/` as a static site; configure SPA fallback to index.html. Add the exact frontend origin to the backend's `FRONTEND_ORIGINS`.

Never add Cloudflare tokens here. `VITE_` variables are public browser configuration.

The 2D and 3D views use the same local fleet models. Geometry helpers are local to `src/geometry`; they have no sibling-folder dependency. The optional workspace root runs combined frontend/backend integration tests, but it is not needed for frontend deployment.

The app does not request browser location or query geolocation permissions. Riders provide their starting point in chat, in the controls, or by selecting the map. Legacy device-derived origins are discarded when reopening saved conversations; explicit stops and manually selected map pins remain. Without a supplied origin, the planner asks for a starting point.

The initial view prioritizes the trip composer with manual settings collapsed. Successful interpretation opens populated editable controls on the left; desktop options appear to the right of the map. Phone layouts use Edit trip / Map / Options tabs after planning.

Prompt submission keeps manual settings collapsed and shows the understanding/routing status on the composer button/footer. Controls and results are published after planning and any service-day checks finish. Missing-input questions stay above a compact reply composer; the manual controls remain optional. Earlier messages collapse independently of the current question. Replies retain the validated trip context and can correct or complete a trip without repeating the original prompt.

Conversation history is browser-memory UI state and is cleared by Reset everything. Only compact current trip context, rather than the full display transcript, is sent for each interpretation. Device coordinates are not sent to the model.
