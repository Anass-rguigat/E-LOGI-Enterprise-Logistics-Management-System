# E-LOGI React SPA

Enterprise Logistics Management — identity, RBAC, audit, and self-service security UI.

## Stack

- React 19 + Vite + TypeScript  
- Tailwind CSS + shadcn/ui + Lucide  
- Axios cookie sessions + CSRF  
- TanStack Table / React Query (QueryClient mounted)

## Scripts

```bash
npm run dev
npm run build
npm run test:ci
npm run lint
```

Set `VITE_API_BASE_URL` (default `http://localhost:8080`).

After backend JWT TTL changes (30m / 30d), sign in again so cookie lifetimes refresh.
