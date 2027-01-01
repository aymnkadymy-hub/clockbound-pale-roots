# GitHub Pages deployment

The repository is a static source distribution. No install, npm build, generated single-file HTML, backend, secrets or deployment token is needed for the game to load.

1. Create the new GitHub repository and upload this release's contents to the root of the default branch.
2. Under Settings → Pages, select deployment from a branch, choose the default branch and the root directory (`/`).
3. Leave `.nojekyll` at the root. It instructs Pages to serve the source files without Jekyll processing.
4. Wait for the deployment to report success. Open the exact Pages URL reported by GitHub. The root document redirects with a relative URL to `web/`, which preserves the repository subpath.
5. Verify that Play works and the browser loads the source modules and visual assets. Update the README's Play Now line with the verified URL only after this check.

The official source distribution includes the applicable software and standalone-asset licenses. Keep the public source available alongside the game. The source-based mobile browser entry is the supported release; optional development build tools are not required.
