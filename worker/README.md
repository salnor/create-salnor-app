# Private Salnor Kit download Worker

This Worker is not deployed by this repository. Deploy only after review and explicit approval. Configure the route `/api/kit/download` on the intended hostname without changing the existing Pages setup until reviewed.

Create a private R2 bucket with no public access and bind it as `KIT_BUCKET`. Set `KIT_OBJECT_KEY` to the approved ZIP's exact object key and `KIT_SHA256` to its SHA-256. Set `SOLO_BENEFIT_ID` and `TEAM_BENEFIT_ID` to the corresponding Polar benefit IDs; the Worker fails closed without these values. Configure `RATE_IP` and `RATE_KEY` rate-limit bindings (see Cloudflare Workers documentation). Store `RATE_LIMIT_HMAC_KEY` (a random secret) and `POLAR_ACCESS_TOKEN` as Worker secrets. Polar requires the organization token scope `license_keys:write` for server-side validation. Never put a token, key, secret, or customer data in Git or npm.

The Worker does not log keys, emails, IPs, request bodies or Polar responses. The example configuration disables Worker logs, invocation logs and traces; verify it and any zone-level logging or external log exports before deployment. Cloudflare and Polar may process network metadata under their own policies. The built-in rate limiter is approximate and per Cloudflare location, not a strict worldwide limit. No activation is created.

## Approving a release

1. Run security and buyer QA on the exact ZIP. Verify its SHA-256 against Polar's currently approved file using Polar's verified checksum or by securely downloading and hashing that file.
2. Upload that exact ZIP to the private R2 bucket. Verify the uploaded object's bytes and SHA-256 match the approved Polar file.
3. Update the Worker configuration to point to that exact object key and SHA-256. Do not change the current object until the new release is approved. Review and deploy only with explicit approval, then test valid, invalid, revoked and wrong-benefit keys and a fresh download.

A SHA-256 returned by the same Worker as the ZIP protects against accidental corruption; it does not authenticate a compromised Worker. The key is a bearer credential, and a paying customer can share their downloaded ZIP.
