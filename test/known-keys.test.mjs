import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import {
  DEV_ACCOUNT_ADDRESSES,
  isKnownKey,
  KNOWN_KEY_ADDRESSES,
  REPEATED_KEY_ADDRESSES,
  SMALL_KEY_ADDRESSES,
} from "../scripts/lib/known-keys.mjs";
import { addressOf, devAccount, key, repeated } from "./keys.mjs";

test("known keys: the private keys 1, 2 and 3", () => {
  assert.deepEqual(SMALL_KEY_ADDRESSES, [1, 2, 3].map((n) => addressOf(key(n))));
});

test("known keys: each hex digit from 1 to e repeated 64 times; f repeated is no key", () => {
  assert.deepEqual(REPEATED_KEY_ADDRESSES, [..."123456789abcde"].map((d) => addressOf(repeated(d))));
  assert.equal(REPEATED_KEY_ADDRESSES[0], "0x19e7e376e7c213b7e7e7e46cc70a5dd086daff2a");
  assert.throws(() => secp256k1.getPublicKey(repeated("f")));
});

test("known keys: Hardhat's and Anvil's 20 default accounts", () => {
  assert.deepEqual(DEV_ACCOUNT_ADDRESSES, Array.from({ length: 20 }, (_, i) => addressOf(devAccount(i))));
});

test("known keys: one list, lowercase and without repeats, read in any letter case", () => {
  assert.equal(KNOWN_KEY_ADDRESSES.length, 37);
  assert.equal(new Set(KNOWN_KEY_ADDRESSES).size, 37);
  for (const a of KNOWN_KEY_ADDRESSES) assert.match(a, /^0x[0-9a-f]{40}$/);
  assert.deepEqual(KNOWN_KEY_ADDRESSES, [...SMALL_KEY_ADDRESSES, ...REPEATED_KEY_ADDRESSES, ...DEV_ACCOUNT_ADDRESSES]);
  assert.equal(isKnownKey("0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A"), true);
  assert.equal(isKnownKey("0xF39FD6E51AAD88F6F4CE6AB8827279CFFFB92266"), true);
  assert.equal(isKnownKey(addressOf(randomBytes(32))), false);
});

test("known keys: SPEC.md lists the same addresses in the same order", async () => {
  const spec = await readFile(new URL("../SPEC.md", import.meta.url), "utf8");
  const section = spec.slice(spec.indexOf("\n## Known keys\n"), spec.indexOf("\n## Recorded with each forecast\n"));
  assert.deepEqual([...section.matchAll(/\| `(0x[0-9a-f]{40})` \|$/gm)].map((m) => m[1]), KNOWN_KEY_ADDRESSES);
});
