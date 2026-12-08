# BidFlow Platform Admin

The Platform Admin is a standalone frontend project at the repository root,
separate from the public site in `frontend/`. It uses the shared backend API;
the backend continues to enforce administrator permissions and own platform
data.

## Local development

Start the backend on port 5000. In this directory:

```powershell
npm install
npm run dev
```

Open `http://localhost:5174`. Sign-in is restricted to accounts authorized by
the backend `PLATFORM_ADMIN` role. Admin accounts cannot be created through
public registration.

## Build and deployment

```powershell
npm run build
```

Deploy `platform-admin/dist` as its own site (for example,
`admin.yourdomain.com`). Set these frontend build variables:

- `VITE_API_BASE_URL`: backend API URL ending in `/api`
- `VITE_PUBLIC_SITE_URL`: public website URL

Set `PLATFORM_ADMIN_URL` in the backend environment to the admin site's origin.
The backend CORS allowlist also uses `FRONTEND_URL`; add any additional exact
origins to `CORS_ORIGINS` as a comma-separated list. Do not use wildcard origins.

To show a link to this site from the public workspace page, set
`VITE_PLATFORM_ADMIN_URL` when building the public frontend.
