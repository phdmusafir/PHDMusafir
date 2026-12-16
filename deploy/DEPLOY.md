# Deploying PHDMusafir to the VPS

PHDMusafir runs on the same Hostinger VPS as Skrivbok, in its own Docker stack
in `/opt/phdmusafir`. Skrivbok's Caddy, which already owns ports 80 and 443,
serves both domains.

```
internet ─► Skrivbok's Caddy (80/443, HTTPS for both domains)
              ├─ skrivbok domain  ─► Skrivbok's api / web
              └─ phdmusafir.com   ─┬─ /api/*  ─► musafir-api  (Express)
                                   └─ else    ─► musafir-web  (nginx: React app + /media images)
                                                     │
                     musafir-mongo ◄─ musafir-api ───┘   (on the stack's internal network)
```

| What | Where on the VPS |
|---|---|
| Code (git checkout) | `/opt/phdmusafir` |
| Settings and secrets | `/opt/phdmusafir/.env` (never committed) |
| Database files | `/opt/phdmusafir/data/mongo` |
| Uploaded images | `/opt/phdmusafir/data/uploads` |
| Local backups | `/opt/phdmusafir/backups` |

---

## 1. One-time: connect Skrivbok's Caddy to a shared network

Both stacks join an external Docker network called `edge`, so that Caddy can
reach `musafir-api` and `musafir-web`.

```bash
docker network create edge
```

In **Skrivbok's** `docker-compose.prod.yml`, put the `caddy` service on that
network as well as its own:

```yaml
  caddy:
    # ... everything as before ...
    networks: [default, edge]

networks:
  default: {}
  edge:
    external: true
```

The Musafir services are all named `musafir-*` so they can never be confused
with Skrivbok's `api` and `web` on the shared network.

## 2. Get the code onto the VPS

The VPS pulls from GitHub with a **read-only deploy key** for this repository
only (not the key Skrivbok uses):

```bash
ssh-keygen -t ed25519 -f ~/.ssh/phdmusafir_deploy -N "" -C "vps-phdmusafir"
cat ~/.ssh/phdmusafir_deploy.pub
```

GitHub → PHDMusafir repo → Settings → Deploy keys → Add, paste it, leave
"Allow write access" unticked. Then:

```bash
cat >> ~/.ssh/config <<'EOF'
Host github-phdmusafir
  HostName github.com
  IdentityFile ~/.ssh/phdmusafir_deploy
  IdentitiesOnly yes
EOF

sudo mkdir -p /opt/phdmusafir && sudo chown "$USER" /opt/phdmusafir
git clone git@github-phdmusafir:<owner>/PHDMusafir.git /opt/phdmusafir
```

## 3. Settings

```bash
cd /opt/phdmusafir
cp .env.example .env
openssl rand -hex 24   # → MONGO_PASSWORD
openssl rand -hex 32   # → JWT_SECRET
nano .env              # fill in MONGO_PASSWORD, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
chmod 600 .env
```

`ADMIN_EMAIL` / `ADMIN_PASSWORD` create the first admin on the first start.
After that, changing them does nothing.

## 4. Start it

```bash
cd /opt/phdmusafir
# The API runs as uid 1000 ("node"): create the uploads folder for it first.
# If Docker creates it, it belongs to root and every image upload fails (EACCES).
install -d -o 1000 -g 1000 data/uploads
docker compose up -d --build
docker compose ps                    # all three running, api "healthy"
docker compose logs musafir-api      # "MongoDB Connected", "Admin: created admin ..."
```

## 5. Point a domain at it

### While phdmusafir.com is expired: a test address

Add an A record in **Skrivbok's** DNS, e.g. `musafir-test.<skrivbok-domain>` →
the VPS IP, and use that name in the Caddy block below. Caddy gets a real
certificate for it.

### For real, once phdmusafir.com is renewed

In the Hostinger account that owns the domain → Domains → phdmusafir.com →
DNS records:

| Type | Name | Value |
|---|---|---|
| A | `@` | VPS IP |
| A | `www` | VPS IP |

Delete any other A/AAAA records for `@` and `www` (an old AAAA record is the
usual reason certificates fail). Leave MX records alone.

### The Caddy block

Add to **Skrivbok's** `docker/Caddyfile`, after the existing site blocks, only
once the DNS record points at the VPS (otherwise Caddy keeps failing to get a
certificate for it):

```caddy
# ── PHDMusafir ─────────────────────────────────────────────
www.phdmusafir.com {
	redir https://phdmusafir.com{uri} permanent
}

phdmusafir.com {
	encode zstd gzip

	# The API directly: one proxy hop, which is what the API trusts (trust proxy = 1)
	handle /api/* {
		reverse_proxy musafir-api:5000
	}

	# The React app and uploaded images (/media/*), both from nginx
	handle {
		reverse_proxy musafir-web:80
	}

	request_body {
		max_size 12MB
	}

	header {
		Strict-Transport-Security "max-age=31536000"
		X-Content-Type-Options "nosniff"
		X-Frame-Options "SAMEORIGIN"
		Referrer-Policy "strict-origin-when-cross-origin"
		-Server
	}
}
```

Then reload Skrivbok's stack:

```bash
cd /opt/skrivbok
docker compose -f docker-compose.prod.yml up -d          # picks up the network change
docker compose -f docker-compose.prod.yml exec caddy caddy reload --config /etc/caddy/Caddyfile
docker compose -f docker-compose.prod.yml logs --tail 30 caddy   # certificate obtained
```

## 6. Automatic deploys (GitHub Actions)

`.github/workflows/ci-deploy.yml` checks every push, and on `main` deploys by
SSH-ing into the VPS and running `git reset` + `docker compose up -d --build`.

1. A **separate** SSH key for GitHub Actions to log into the VPS (on your laptop):
   ```bash
   ssh-keygen -t ed25519 -f phdmusafir_actions -N "" -C "github-actions-phdmusafir"
   ```
   Append `phdmusafir_actions.pub` to `~/.ssh/authorized_keys` of the deploy user on the VPS.
2. GitHub → PHDMusafir repo → Settings → Secrets and variables → Actions:
   - Secrets: `VPS_HOST` (IP), `VPS_USER`, `VPS_SSH_KEY` (contents of `phdmusafir_actions`)
   - Variables: `DEPLOY_ENABLED` = `true`
3. Delete the private key file from your laptop once it is saved in GitHub.

Until `DEPLOY_ENABLED` is `true`, pushes run the checks only.

## 7. Backups

`deploy/backup.sh` dumps the database every night and, with `RCLONE_REMOTE`
set, copies the dumps and the images to Google Drive (the Musafir account's
15 GB free).

```bash
sudo apt install rclone
rclone config            # new remote "gdrive", type "drive"; on a server with no
                         # browser, answer "n" to auto config and follow the
                         # `rclone authorize "drive"` instructions on your laptop
crontab -e
```

```
30 2 * * * RCLONE_REMOTE=gdrive:phdmusafir-backups /opt/phdmusafir/deploy/backup.sh >> /opt/phdmusafir/backups/backup.log 2>&1
```

Run it once by hand and check that `phdmusafir-backups/mongo` and `/uploads`
appear in the Drive.

### Restoring

```bash
cd /opt/phdmusafir
# Database (replaces the current data with the dump's)
docker compose exec -T musafir-mongo sh -c \
  'mongorestore --drop -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --archive --gzip' \
  < backups/mongo-<date>.archive.gz
# Images
rclone copy gdrive:phdmusafir-backups/uploads data/uploads
```

## 8. Keeping an eye on the disk

The 50 GB disk is shared with Skrivbok. Now and then:

```bash
df -h /                 # keep it under ~80%
docker system df        # images and build cache
du -sh /opt/phdmusafir/data/*
```

The deploy job already prunes old images and build cache after every deploy.

## Moving images to object storage later

Images are addressed by key and served at `/media/<key>` on the site's own
domain, so moving them to Backblaze B2 or Cloudflare R2 needs no database
changes: add an S3 driver to `server/services/storage.js`, copy
`data/uploads` to the bucket with `rclone`, and make `/media/*` in the
Caddy block point at the bucket.
