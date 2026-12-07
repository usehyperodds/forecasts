// Well-known test keys: 0x00…01 and up, one hex digit repeated, and Hardhat's and Anvil's accounts.
// Anyone can sign with them. They must never hold funds.
import { createHmac, pbkdf2Sync } from "node:crypto";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { toHex } from "../scripts/lib/eip712.mjs";

export function key(n) {
  const k = new Uint8Array(32);
  k[31] = n;
  return k;
}

/** One hex digit repeated 64 times: repeated("1") is 0x11…11. */
export function repeated(digit) {
  return Buffer.from(digit.repeat(64), "hex");
}

const DEV_MNEMONIC = "test test test test test test test test test test test junk";
const HARDENED = 2 ** 31;

/**
 * Account `index` of Hardhat's and Anvil's mnemonic: its BIP-39 seed without a passphrase, then
 * BIP-32 down m/44'/60'/0'/0/<index>.
 */
export function devAccount(index) {
  const seed = pbkdf2Sync(DEV_MNEMONIC, "mnemonic", 2048, 64, "sha512");
  let node = createHmac("sha512", "Bitcoin seed").update(seed).digest();
  for (const i of [44 + HARDENED, 60 + HARDENED, HARDENED, 0, index]) {
    const k = node.subarray(0, 32);
    const at = Buffer.alloc(4);
    at.writeUInt32BE(i);
    const data = i >= HARDENED ? Buffer.concat([Buffer.of(0), k, at]) : Buffer.concat([secp256k1.getPublicKey(k, true), at]);
    const h = createHmac("sha512", node.subarray(32)).update(data).digest();
    const child = (BigInt(`0x${h.subarray(0, 32).toString("hex")}`) + BigInt(`0x${k.toString("hex")}`)) % secp256k1.Point.Fn.ORDER;
    node = Buffer.concat([Buffer.from(child.toString(16).padStart(64, "0"), "hex"), h.subarray(32)]);
  }
  return node.subarray(0, 32);
}

export function addressOf(k) {
  return toHex(keccak_256(secp256k1.getPublicKey(k, false).subarray(1)).subarray(12));
}

/** An `eth_signTypedData_v4`-style r ‖ s ‖ v signature, v 27 or 28. */
export function sign(hash, k) {
  const sig = secp256k1.sign(hash, k, { prehash: false, format: "recovered" });
  return toHex(Buffer.concat([sig.subarray(1), Buffer.of(27 + sig[0])]));
}
