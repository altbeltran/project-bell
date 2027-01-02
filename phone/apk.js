// Has Expo build the app for Android in its cloud, as one file (.apk) that can be installed without a store.
// Needs an Expo account: the first time it asks for it, and offers to make a project and a signing key there. Expo keeps both.
// Only this folder is sent. Without EAS_NO_VCS it would be the whole repository.
const { spawnSync } = require("node:child_process");
const how = { stdio: "inherit", shell: true, cwd: __dirname, env: { ...process.env, EAS_NO_VCS: "1", EAS_PROJECT_ROOT: __dirname } };
process.exit(spawnSync("npx --yes eas-cli@28.5.0 build --platform android --profile apk", how).status ?? 1);
