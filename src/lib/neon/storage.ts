import { Files } from 'files-sdk';
import { neon } from 'files-sdk/neon';

const DEFAULT_BUCKET = 'uploads';

let cachedFiles: Files | undefined;

export function getUploadsBucket(): Files {
  if (!cachedFiles) {
    cachedFiles = new Files({
      adapter: neon({ bucket: DEFAULT_BUCKET }),
    });
  }
  return cachedFiles;
}
