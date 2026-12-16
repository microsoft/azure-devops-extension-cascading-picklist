const path = require('node:path');
const configs = require('../../webpack.dev.config');

module.exports = configs.map((config, index) => ({
  ...config,
  devServer:
    index === 0
      ? {
          host: '127.0.0.1',
          port: 44301,
          static: false,
          hot: false,
          liveReload: false,
        }
      : undefined,
  resolve: {
    ...config.resolve,
    alias: {
      'azure-devops-extension-sdk$': path.resolve(__dirname, 'sdk.js'),
    },
  },
}));
