// The two packages the build needs: from this folder after `npm install`, or from another project that has them, named by MODULES.
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(process.env.MODULES ? join(process.env.MODULES, 'package.json') : import.meta.url);
export const sharp = require('sharp');
export const fontkitten = require('fontkitten');
