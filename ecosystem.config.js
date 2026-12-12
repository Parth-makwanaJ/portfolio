// pm2 process file for the site on the server: `pm2 reload ecosystem.config.js` (deploy.sh).
// The app serves on PORT (3001 behind the reverse proxy); `next start` reads the built .next.
module.exports = {
  apps: [
    {
      name: "portfolio",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3001",
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "600M",
      env: { NODE_ENV: "production", PORT: "3001" },
    },
  ],
};
