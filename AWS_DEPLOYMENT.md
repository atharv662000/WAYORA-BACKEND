# WAYORA AWS Deployment Readiness

## Architecture

- Build the React frontend as static assets and serve from S3 + CloudFront.
- Run the Express backend on ECS/Fargate or Elastic Beanstalk.
- Use Amazon RDS for PostgreSQL.
- Put an Application Load Balancer in front of the backend.
- Use AWS Secrets Manager or ECS task secrets for database, JWT, and CORS values.

## Backend environment

Set these variables in the deployment environment:

- `NODE_ENV=production`
- `PORT` (the platform-assigned port or a fixed container port)
- `DATABASE_URL` with SSL enabled
- `PG_SSL=true`
- `CORS_ORIGIN=https://app.example.com`
- `JWT_SECRET` (at least 32 random characters)
- `JWT_REFRESH_SECRET` (different from `JWT_SECRET`, at least 32 random characters)

Do not commit `.env`. Rotate secrets and database credentials through AWS Secrets Manager.

## Database procedure

1. Create or restore an RDS PostgreSQL database.
2. Verify connectivity from the private application network.
3. Run `npm run migrate` before starting the new backend revision.
4. Never reset or truncate existing production tables.
5. Back up RDS before applying migrations.

The migration runner applies versioned SQL files once and records them in `schema_migrations`.

## Frontend configuration

Set `VITE_API_URL` to the public HTTPS backend URL at build time.

Example:

```text
VITE_API_URL=https://api.example.com
```

Configure CloudFront for SPA routing by forwarding unknown paths to `/index.html`.

## Security and operations

- Enable HTTPS and restrictive CORS.
- Restrict RDS access to application security groups.
- Add structured application logs and CloudWatch alarms.
- Monitor `/api/health` and `/api/health/db`.
- Keep JWT, CAPTCHA, bcrypt, role middleware, and booking transactions enabled.
- Configure file storage separately only if avatar uploads are added.
- Configure Google Maps credentials only if Maps is enabled.

## Not performed

No AWS resources were created and no deployment was performed.
