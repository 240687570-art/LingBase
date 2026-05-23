# Alibaba Cloud OSS storage

Use this when moving production storage from the bundled MinIO container to Alibaba Cloud OSS.

## Recommended region

Use the same region as the ECS instance: `cn-beijing`.

## Bucket

Create one private bucket, for example:

```text
basevora-prod
```

Keep public read disabled. LingBase generates short-lived signed upload and download URLs.

## CORS

Allow the console domain to upload and download through signed URLs:

```text
Allowed origins: https://basevora.tokenaicloud.com
Allowed methods: GET, PUT, HEAD
Allowed headers: *
Expose headers: ETag, Content-Length, Content-Type
Max age: 300
```

## RAM permission

Create a RAM user or RAM role with the smallest practical OSS scope for the production bucket:

```json
{
  "Version": "1",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "oss:GetBucketInfo",
        "oss:PutObject",
        "oss:GetObject",
        "oss:DeleteObject"
      ],
      "Resource": [
        "acs:oss:*:*:basevora-prod",
        "acs:oss:*:*:basevora-prod/*"
      ]
    }
  ]
}
```

## Environment

Set these values in `infra/production/.env.production`:

```bash
STORAGE_PROVIDER=oss
S3_ENDPOINT=https://s3.oss-cn-beijing-internal.aliyuncs.com
S3_SIGNED_URL_ENDPOINT=https://s3.oss-cn-beijing.aliyuncs.com
S3_REGION=cn-beijing
S3_ACCESS_KEY=<ram-access-key-id>
S3_SECRET_KEY=<ram-access-key-secret>
S3_BUCKET=basevora-prod
S3_FORCE_PATH_STYLE=false
S3_ENSURE_BUCKET=false
S3_SIGNED_URL_FORCE_PATH_STYLE=false
S3_REQUEST_CHECKSUM_CALCULATION=WHEN_REQUIRED
S3_RESPONSE_CHECKSUM_VALIDATION=WHEN_REQUIRED
LINGBASE_BACKUP_UPLOAD_TO_STORAGE=true
LINGBASE_BACKUP_OBJECT_PREFIX=backups/postgres
```

If Alibaba Cloud requires a custom domain for public data API access, bind a domain such as
`files.basevora.com` or `files.tokenaicloud.com` to the OSS bucket before switching public traffic.

## Deploy

```bash
cd /opt/lingbase
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --build api
```

After deployment, run the production storage smoke test from the console or API flow:

1. Create a project.
2. Create a project API key.
3. Create a storage bucket.
4. Generate a signed upload URL.
5. Upload a small file with PUT.
6. Confirm the upload.
7. Generate a signed download URL.
