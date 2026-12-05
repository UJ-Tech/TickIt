const zlib = require('node:zlib');

const MIN_COMPRESS_BYTES = 1024;
const COMPRESSIBLE_RE = /json|text|javascript|xml|svg/i;

/**
 * Lightweight server-side response compression using Node's built-in zlib.
 * Supports gzip and deflate when the client advertises Accept-Encoding and
 * the response body is at least 1 KB of compressible content.
 */
function createCompressionMiddleware() {
  return function compressionMiddleware(req, res, next) {
    if (req.method === 'HEAD') {
      return next();
    }

    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    const useGzip = /\bgzip\b/i.test(acceptEncoding);
    const useDeflate = !useGzip && /\bdeflate\b/i.test(acceptEncoding);

    if (!useGzip && !useDeflate) {
      return next();
    }

    const origEnd = res.end.bind(res);
    const origWrite = res.write.bind(res);
    const chunks = [];
    let ended = false;

    res.write = function bufferedWrite(chunk, encoding, cb) {
      if (ended) return false;
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, typeof encoding === 'string' ? encoding : 'utf8'));
      }
      if (typeof encoding === 'function') encoding();
      else if (typeof cb === 'function') cb();
      return true;
    };

    res.end = function compressedEnd(chunk, encoding, cb) {
      if (ended) return res;
      ended = true;

      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, typeof encoding === 'string' ? encoding : 'utf8'));
      }

      const raw = Buffer.concat(chunks);
      const contentType = String(res.getHeader('content-type') || '');
      const alreadyEncoded = Boolean(res.getHeader('content-encoding'));

      if (alreadyEncoded || raw.length < MIN_COMPRESS_BYTES || !COMPRESSIBLE_RE.test(contentType)) {
        res.write = origWrite;
        res.end = origEnd;
        return origEnd(raw, typeof encoding === 'function' ? encoding : cb);
      }

      const compress = useGzip ? zlib.gzip : zlib.deflate;
      compress(raw, (err, compressed) => {
        res.write = origWrite;
        res.end = origEnd;
        if (err) {
          return origEnd(raw, typeof encoding === 'function' ? encoding : cb);
        }
        res.setHeader('Content-Encoding', useGzip ? 'gzip' : 'deflate');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', compressed.length);
        return origEnd(compressed, typeof encoding === 'function' ? encoding : cb);
      });

      return res;
    };

    return next();
  };
}

module.exports = { createCompressionMiddleware };
