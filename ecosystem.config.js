module.exports = {
  apps: [
    {
      name: "grafana",
      cwd: "/var/www/grafana",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3001",
      exec_mode: "cluster",
      instances: 4,
      env: {
        NODE_ENV: "production",
        PORT: 3001
      },
      max_memory_restart: "1G"
    }
  ]
};
