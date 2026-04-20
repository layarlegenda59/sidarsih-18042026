module.exports = {
  apps: [
    {
      name: "sidarsih-web-dev",
      script: "node_modules/.bin/next",
      args: "dev -p 3000",
      cwd: "/home/ubuntu/.gemini/antigravity/scratch/Sidarsih/sidarsih-web",
      env: {
        NODE_ENV: "development",
        NODE_OPTIONS: "--max-old-space-size=2048"
      },
      max_memory_restart: "1500M",
      watch: false, // Next.js has its own watcher, don't let PM2 watch files
      autorestart: true,
      restart_delay: 3000,
      error_file: "logs/err.log",
      out_file: "logs/out.log",
      log_date_format: "YYYY-MM-DD HH:mm:ss"
    }
  ]
};
