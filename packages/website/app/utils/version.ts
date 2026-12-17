import { version as rawPackageVersion } from '~~/package.json';

export const RAW_APP_VERSION = rawPackageVersion;
export const APP_VERSION = `v${rawPackageVersion}`;
export const APP_RELEASE_URL = `https://github.com/asasinmode/lolcalc/releases/tag/${APP_VERSION}`;
