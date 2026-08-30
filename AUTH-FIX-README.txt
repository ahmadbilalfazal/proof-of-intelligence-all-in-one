Proof of Intelligence authentication fix

This patch:
- routes browser API requests through the Next.js origin (/api)
- removes localhost/127.0.0.1 CORS and cookie mismatch from login/signup
- adds a 15-second request timeout instead of infinite loading
- fixes Redis rate-limit command forwarding
- adds an actual admin-login smoke test to start-local.ps1

Extract this ZIP directly into the project root and overwrite files.
Then run:
  docker compose down --remove-orphans
  .\scripts\start-local.ps1
