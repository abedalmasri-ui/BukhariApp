const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withDisablePredictiveBack(config) {
  return withAndroidManifest(config, async (config) => {
    const application = config.modResults.manifest.application?.[0];
    if (application && application.$) {
      application.$['android:enableOnBackInvokedCallback'] = 'false';
    }
    return config;
  });
};
