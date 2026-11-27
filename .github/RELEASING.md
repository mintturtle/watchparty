# WatchParty releases

Configure the fork’s deployment environments and protect the main branch before the first release. Pull requests build a downloadable debug APK, build and test the landing page and browser client, and test the API against PostgreSQL. The build jobs use GitHub-hosted runners with read-only repository access.

- **Landing** builds the public introduction from `clients/landing/` and uploads `landing.tgz`. A landing change on main publishes that artifact through the `production-landing` environment. Run Landing manually on main for a host check, or select **Deploy the landing page after testing** to activate the tested revision.
- **Website** deploys the tested Vite output when changes under `clients/web/` reach main. Under Actions, run Website on main to rebuild and check the host, or select **Deploy the website after testing** to publish. Caddy keeps serving the existing downloads and older hashed assets while CI replaces the entry point last.
- **Deploy backend** runs the API checks again on the selected main revision. Select **Run workflow** to build and deploy just the API. Clear the deploy checkbox for a transfer and configuration check. The API applies migrations at startup. A failed readiness check restores the previous image configuration. Schema migrations must remain compatible with that image.
- **Android** builds the unsigned release APK when run manually. To publish, update the Android version name and increment its version code, merge to main, then push a tag named `android-v<versionName>` at that commit. A protected job signs and verifies the package. The GitHub Release contains `WatchParty-<version>.apk`, an identical `watchparty.apk` for the stable download URL, and both SHA-256 checksums. The product homepage reads the latest GitHub Release to show the version and link directly to the versioned APK.

GitHub's production-landing, production-web, and production-backend environments each hold a separate SSH key, pinned server host key, and hostname. Each key invokes a fixed server-side receiver. The host administrator installs the root-owned receiver from `backend/deploy/ci-receive.py`. Receiver updates and changes to the production API Dockerfile require separate installation on the host. The android-release environment holds the keystore, alias, and passwords. Keep an offline backup of the production signing key.

## Landing release receiver

Configure the landing environment with `DEPLOY_HOST`, `DEPLOY_KNOWN_HOSTS` and its dedicated `DEPLOY_SSH_KEY`. Install the matching public key on the existing CI account with the same restrictions as the website key and a forced invocation of `watchparty-ci-receive landing <production-root>`. Use the existing absolute receiver and sudo paths on that host. Authorize exactly this service/root combination in sudoers.

The receiver stores each landing artifact in `<production-root>/landing/releases/<commit-sha>`. It switches `landing/current` atomically under the deployment lock after validating the upload. Caddy mounts the stable parent directory and serves the selected release through `current`. Re-running a deployment for a previously published commit validates that the bytes still match.

To roll back to an available revision on the VPS, use the installed receiver with the same root configured in the forced command:

```sh
sudo env SSH_ORIGINAL_COMMAND="rollback $PREVIOUS_LANDING_SHA" \
  /usr/local/sbin/watchparty-ci-receive landing "$PRODUCTION_ROOT"
```

Use a full 40-character commit SHA from the landing releases directory. Confirm that `landing/current` names the expected revision and open the public page after rollback. App, API and APK releases keep their own deployment paths.
