/**
 * Addresses whose private key is public. Anyone can sign as them, so a forecast under one says
 * nothing about who made it: the board leaves their lines out before scoring (SPEC.md, "Known
 * keys"). Lowercase, as the records write addresses. test/known-keys.test.mjs derives every
 * address from its key, so the list can't drift from the keys it names.
 */

/** The private keys 1, 2 and 3. */
export const SMALL_KEY_ADDRESSES = Object.freeze([
  "0x7e5f4552091a69125d5dfcb7b8c2659029395bdf",
  "0x2b5ad5c4795c026514f8317c7a215e218dccd6cf",
  "0x6813eb9362372eef6200f3b1dbc3f819671cba69",
]);

/**
 * One hex digit repeated 64 times, 0x11…11 to 0xee…ee in that order. 0xff…ff is above the order of
 * the secp256k1 curve, so it is no key.
 */
export const REPEATED_KEY_ADDRESSES = Object.freeze([
  "0x19e7e376e7c213b7e7e7e46cc70a5dd086daff2a",
  "0x1563915e194d8cfba1943570603f7606a3115508",
  "0x5cbdd86a2fa8dc4bddd8a8f69dba48572eec07fb",
  "0x7564105e977516c53be337314c7e53838967bdac",
  "0xe1fae9b4fab2f5726677ecfa912d96b0b683e6a9",
  "0xdb2430b4e9ac14be6554d3942822be74811a1af9",
  "0xae72a48c1a36bd18af168541c53037965d26e4a8",
  "0x62f94e9ac9349bccc61bfe66ddade6292702ecb6",
  "0x0d8e461687b7d06f86ec348e0c270b0f279855f0",
  "0x8fd379246834eac74b8419ffda202cf8051f7a03",
  "0x88f9b82462f6c4bf4a0fb15e5c3971559a316e7f",
  "0xe8acf143afbf8b1371a20ea934d334180190eac1",
  "0xa84585fb6728f413d4d89ec972c45e94686bf38e",
  "0x46a23e25df9a0f6c18729dda9ad1af3b6a131160",
]);

/**
 * Hardhat's and Anvil's 20 default accounts, 0 to 19, from the mnemonic "test test test test test
 * test test test test test test junk" on the path m/44'/60'/0'/0/<index>.
 */
export const DEV_ACCOUNT_ADDRESSES = Object.freeze([
  "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
  "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
  "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc",
  "0x90f79bf6eb2c4f870365e785982e1f101e93b906",
  "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65",
  "0x9965507d1a55bcc2695c58ba16fb37d819b0a4dc",
  "0x976ea74026e726554db657fa54763abd0c3a0aa9",
  "0x14dc79964da2c08b23698b3d3cc7ca32193d9955",
  "0x23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f",
  "0xa0ee7a142d267c1f36714e4a8f75612f20a79720",
  "0xbcd4042de499d14e55001ccbb24a551f3b954096",
  "0x71be63f3384f5fb98995898a86b02fb2426c5788",
  "0xfabb0ac9d68b0b445fb7357272ff202c5651694a",
  "0x1cbd3b2770909d4e10f157cabc84c7264073c9ec",
  "0xdf3e18d64bc6a983f673ab319ccae4f1a57c7097",
  "0xcd3b766ccdd6ae721141f452c550ca635964ce71",
  "0x2546bcd3c84621e976d8185a91a922ae77ecec30",
  "0xbda5747bfd65f08deb54cb465eb87d40e51b197e",
  "0xdd2fd4581271e230360230f9337d5c0430bf44c0",
  "0x8626f6940e2eb28930efb4cef49b2d1f2c9c1199",
]);

/** Every address above, in the order the spec lists them. */
export const KNOWN_KEY_ADDRESSES = Object.freeze([
  ...SMALL_KEY_ADDRESSES,
  ...REPEATED_KEY_ADDRESSES,
  ...DEV_ACCOUNT_ADDRESSES,
]);

const KNOWN = new Set(KNOWN_KEY_ADDRESSES);

/** Whether anyone can sign as this address, in any letter case. */
export function isKnownKey(address) {
  return KNOWN.has(address.toLowerCase());
}
