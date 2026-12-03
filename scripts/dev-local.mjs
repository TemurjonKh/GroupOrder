// npm run dev:local: the whole platform on this machine, with no accounts to set up.
import { spawn } from "node:child_process";
import { startLocalBackend } from "./local-backend.mjs";

const appPort = process.env.PORT ?? "3000";
const nextCommand = process.env.LOCAL_NEXT_COMMAND ?? "dev"; // "start" serves a production build
const backend = await startLocalBackend(Number(process.env.LOCAL_BACKEND_PORT ?? 54321));

// npm run share sets LOCAL_HOST=0.0.0.0 so phones on the same Wi-Fi can reach it.
// Next's own entry run by this Node, rather than node_modules/.bin/next, which Windows cannot spawn.
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", nextCommand, "-p", appPort, "-H", process.env.LOCAL_HOST ?? "localhost"], {
  stdio: "inherit",
  env: {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: backend.url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local",
    NEXT_PUBLIC_LOCAL_BACKEND: "1",
  },
});
if (!process.env.LOCAL_DEMO_PASSWORD) {
  console.log(`\nGroupOrder: http://localhost:${appPort}\nDemo logins: temur@demo.test (leader), minji@demo.test, jisoo@demo.test, dana@demo.test. Password: demo1234\n`);
}

const stop = async () => {
  app.kill();
  backend.server.close();
  await backend.db.close();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
app.on("exit", (code) => process.exit(code ?? 0));
