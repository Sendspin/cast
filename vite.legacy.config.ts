import { defineConfig, type Plugin } from "vite";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const opusStub = resolve(__dirname, "src/js/legacy/opus.ts");
const cryptoStub = resolve(__dirname, "src/js/legacy/crypto.ts");
// receiver.html loads this exact path
const LEGACY_SCRIPT = "assets/receiver-legacy.js";

// Fail the build on BigInt, which Chrome 62 lacks. Rolldown only warns on a BigInt
// literal (see onwarn) and lets a BigInt() call through.
const noBigInt: Plugin = {
  name: "no-bigint",
  generateBundle(_options, bundle) {
    for (const chunk of Object.values(bundle)) {
      if (chunk.type === "chunk" && /\bBigInt\b/.test(chunk.code)) {
        this.error(`${chunk.fileName} uses BigInt, which Chrome 62 lacks`);
      }
    }
  },
};

// Classic-script build of the receiver for Cast firmware whose Chromium is too old to
// parse the modern module bundle. receiver.html only loads it on such browsers.
export default defineConfig({
  root: "src",
  base: "./",
  plugins: [noBigInt],
  resolve: {
    extensions: [".js", ".json", ".ts"],
    alias: [
      // Opus needs WebCodecs (Chrome 94), so sendspin-js never offers it on these
      // devices. Keep its fallback decoder out of the single legacy script.
      { find: "opus-encdec/dist/libopus-decoder.js", replacement: opusStub },
      { find: "opus-encdec/src/oggOpusDecoder.js", replacement: opusStub },
      { find: "@noble/curves/ed25519.js", replacement: cryptoStub },
      { find: "@noble/ciphers/chacha.js", replacement: cryptoStub },
      { find: "@noble/ciphers/aes.js", replacement: cryptoStub },
      { find: "@noble/hashes/sha2.js", replacement: cryptoStub },
      { find: "@noble/hashes/hmac.js", replacement: cryptoStub },
      // sendspin-js's PIN pairing modules
      {
        find: /^\.\/pake\/(cpace|pin)\.js$/,
        replacement: resolve(__dirname, "src/js/legacy/pin-pairing.ts"),
      },
    ],
  },
  build: {
    target: "chrome62",
    outDir: resolve(__dirname, "dist"),
    emptyOutDir: false,
    rollupOptions: {
      input: resolve(__dirname, "src/js/legacy/index.ts"),
      onwarn(warning, warn) {
        if (
          warning.code === "TOLERATED_TRANSFORM" &&
          /Big integer/.test(warning.message)
        ) {
          throw new Error(
            `BigInt literal in the legacy build: ${warning.id ?? ""}`,
          );
        }
        warn(warning);
      },
      transform: {
        define: {
          // A classic script has no import.meta. Resolve relative URLs (the error
          // announcement) against this script, as Rollup's IIFE output does.
          "import.meta.url": `(document.currentScript && document.currentScript.src || new URL("${LEGACY_SCRIPT}", document.baseURI).href)`,
        },
      },
      output: {
        format: "iife",
        codeSplitting: false,
        entryFileNames: LEGACY_SCRIPT,
      },
    },
  },
});
