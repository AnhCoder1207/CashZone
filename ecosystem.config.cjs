const path = require('path');

module.exports = {
  apps: [
    {
      name: 'cashback-backend',
      cwd: path.join(__dirname, 'backend'),
      script: 'src/index.js',
      env: {
        NODE_ENV: 'production',
        PORT: 4000,
      },
      watch: false,
      autorestart: true,
      max_memory_restart: '500M',
    },
    {
      name: 'cashback-frontend',
      cwd: path.join(__dirname, 'frontend'),
      script: 'node_modules/vite/bin/vite.js',
      args: 'preview --host 0.0.0.0 --port 5173',
      env: {
        NODE_ENV: 'production',
      },
      watch: false,
      autorestart: true,
      max_memory_restart: '400M',
    },
  ],
};
