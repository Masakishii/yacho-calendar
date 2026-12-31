module.exports = {
  apps: [
    {
      name: 'yacho-calendar',
      script: 'scripts/serve-static.mjs',
      interpreter: 'node',
      cwd: '/home/ubuntu/yacho-calendar',
      env: {
        NODE_ENV: 'production',
        PORT: '3014',
      },
    },
  ],
};
