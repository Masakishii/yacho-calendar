module.exports = {
  apps: [
    {
      name: 'yacho-calendar',
      script: 'node',
      args: 'scripts/serve-static.mjs',
      cwd: '/home/ubuntu/yacho-calendar',
      env: {
        NODE_ENV: 'production',
        PORT: '3014',
      },
    },
  ],
};
