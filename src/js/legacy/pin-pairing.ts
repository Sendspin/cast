// Stands in for the PIN pairing modules of sendspin-js, which need BigInt. The receiver
// pairs by token only, so nothing here runs unless a PIN pairing option is set.
const unavailable = (): never => {
  throw new Error("PIN pairing is not available in the legacy build");
};

export const SHARE_SIZE = 32;
export const TAG_SIZE = 64;
export const NONCE_SIZE = 32;
export class CPaceError extends Error {}
export const CPace = { start: unavailable };
export const commitNonce = unavailable;
export const derivePairingCode = unavailable;
export const deriveQrPairingCode = unavailable;
export const generateNonce = unavailable;
export const isValidStaticPairingCode = unavailable;
