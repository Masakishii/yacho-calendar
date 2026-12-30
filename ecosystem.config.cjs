module.exports = {
  apps: [
    {
      name: 'yacho-calendar',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -H 127.0.0.1 -p 3014',
      cwd: '/home/ubuntu/yacho-calendar',
      env: {
        NODE_ENV: 'production',
        PORT: '3014',
      },
    },
  ],
};
