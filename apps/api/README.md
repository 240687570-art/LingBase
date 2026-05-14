# LingBase API

Development:

```bash
npm run dev:api
```

Endpoints:

- `GET /health`
- `GET /v0/projects`
- `POST /v0/projects`
- `GET /v0/projects/:projectId/api-keys`
- `POST /v0/projects/:projectId/api-keys`
- `DELETE /v0/projects/:projectId/api-keys/:keyId`
- `GET /v0/projects/:projectId/runtime/verify`
- `GET /v0/projects/:projectId/auth/users`
- `POST /v0/projects/:projectId/auth/signup`
- `POST /v0/projects/:projectId/auth/signin`
- `POST /v0/projects/:projectId/auth/refresh`
- `POST /v0/projects/:projectId/auth/signout`
- `POST /v0/ai/schema-prompt`
