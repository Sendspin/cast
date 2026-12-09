// The @noble primitives sendspin-js uses for the Noise session, rebuilt on @stablelib,
// which needs no BigInt.
import { AES } from "@stablelib/aes";
import { ChaCha20Poly1305 } from "@stablelib/chacha20poly1305";
import { GCM } from "@stablelib/gcm";
import { hmac as stableHmac } from "@stablelib/hmac";
import { hash, SHA256 } from "@stablelib/sha256";
import { scalarMultBase, sharedKey } from "@stablelib/x25519";

interface Aead {
  seal(nonce: Uint8Array, plaintext: Uint8Array, ad: Uint8Array): Uint8Array;
  open(
    nonce: Uint8Array,
    sealed: Uint8Array,
    ad: Uint8Array,
  ): Uint8Array | null;
}

const withNonce = (aead: Aead, nonce: Uint8Array, ad: Uint8Array) => ({
  encrypt: (plaintext: Uint8Array) => aead.seal(nonce, plaintext, ad),
  decrypt: (sealed: Uint8Array) => {
    const plaintext = aead.open(nonce, sealed, ad);
    if (plaintext === null) throw new Error("invalid tag");
    return plaintext;
  },
});

export const x25519 = {
  getPublicKey: scalarMultBase,
  getSharedSecret: (secretKey: Uint8Array, publicKey: Uint8Array) =>
    sharedKey(secretKey, publicKey, true),
  utils: {
    randomSecretKey: () => crypto.getRandomValues(new Uint8Array(32)),
  },
};

export const chacha20poly1305 = (
  key: Uint8Array,
  nonce: Uint8Array,
  ad: Uint8Array,
) => withNonce(new ChaCha20Poly1305(key), nonce, ad);

export const gcm = (key: Uint8Array, nonce: Uint8Array, ad: Uint8Array) =>
  withNonce(new GCM(new AES(key)), nonce, ad);

export { hash as sha256 };

// sendspin-js only uses HMAC with SHA-256 outside PIN pairing.
export const hmac = (_hash: unknown, key: Uint8Array, data: Uint8Array) =>
  stableHmac(SHA256, key, data);
