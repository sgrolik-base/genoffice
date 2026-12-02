const { join } = require('node:path')

if (!process.env.PRESENTER_VERSION || !process.env.PRESENTER_OUTPUT) {
  throw new Error('Use scripts/build-presenter.ps1 to supply version and output directory')
}

module.exports = {
  extends: null,
  appId: 'cz.sgrolik.genoffice.presenter',
  productName: 'GenOffice Presenter',
  executableName: 'GenOfficePresenter',
  electronVersion: require('electron/package.json').version,
  extraMetadata: {
    name: 'genoffice-presenter',
    productName: 'GenOffice Presenter',
    version: process.env.PRESENTER_VERSION,
  },
  directories: { output: process.env.PRESENTER_OUTPUT },
  files: ['out/**'],
  extraResources: [
    { from: '../../LICENSE', to: 'LICENSE.genoffice.txt' },
    { from: '../../NOTICE', to: 'NOTICE.genoffice.txt' },
    { from: '../../LICENSE-UNICODE.txt', to: 'LICENSE-UNICODE.txt' },
    { from: '../shell/build/THIRD-PARTY-NOTICES.txt', to: 'THIRD-PARTY-NOTICES.txt' },
    { from: join(__dirname, '../../mods/PRESENTER-TOOLS.md'), to: 'PRESENTER-TOOLS.md' },
  ],
  fileAssociations: [],
  protocols: [],
  publish: null,
  npmRebuild: false,
  win: { target: [{ target: 'zip', arch: ['x64'] }], signAndEditExecutable: false },
  artifactName: 'GenOffice-Presenter-${version}-${arch}.${ext}',
}
