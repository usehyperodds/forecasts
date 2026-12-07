# The Hyperodds forecast record spec

Everything below is fixed. The Hyperodds API, its MCP bridge (`hyperodds-mcp`), the open scorer and the console
are built to it; a change here is a new revision of the spec.

## Revision

This is **spec revision 5**, from 2026-12-07. From revision 4 it changes:

- **Known keys**: a forecaster whose private key is public (Known keys) is refused as `known_key` (403), and a
  draft naming one too. Forecasts such an address holds stay in the daily records and its record, which answers
  `knownKey: true`; the board leaves them out, so a rebuild drops their lines before scoring.

Spec revision 4, from 2026-11-27, made before any daily record had closed, changed from revision 3:

- **Message version 1 retired**: a submission whose message names no market is refused as `version_2_required`
  (400) before its signature is read. Every forecast is signed as message version 2, and every line of a daily
  record carries `version`, `market` and `side`.

Spec revision 3, from 2026-11-26, changed from revision 2:

- **Addresses**: an IPv6 sender counts by its /48 for every limit and cap per IP address.
- **New forecasters**: forecasters with no forecast in a closed daily record can record 75,000 forecasts with
  cutoffs on one UTC day between them (`day_full`); the rest of the day is kept for forecasters who have one.
- **Requests**: submissions and drafts take `content-type: application/json` only, and answer CORS for the site's
  own pages only.
- **Shared addresses**: an AI connector's shared range counts as one sender on MCP only, with 20,000 forecasts per
  cutoff day (`ip_day_cap`) and 20,000 sign links an hour; over HTTP its addresses are limited like any other.
- **Sign links**: no limit is shared by every client; sign links naming a forecaster count per IP address and
  forecaster.
- **Resubmission**: the same signed message sent again doesn't count toward its forecaster's submission limit.
- **Message version 2**: each forecast names its market and side (`market_mismatch` when they aren't the
  market's), under a domain salted per network; message version 1 stayed accepted until revision 4. Lines signed
  under message version 2 carry `version`, `market` and `side` in the daily record. Drafts answer `network`, and
  a draft naming its forecaster hands out message version 2 typed data.
- **Claims**: a draft answers a `claim` for its maker; a draft's `signer` is shown only with it
  (`x-draft-claim`, or `claim` on `odds_forecast_record`).

Spec revision 2, from 2026-11-22, changed from revision 1:

- **Rank**: rows with 50 or more forecasts carrying a fair line rank by `skillFairLow`, their mean skill over the
  fair line less two standard errors, and every row carries it (Scoring).
- **Resubmission**: the same signed message sent again answers `200` with its first answer; revision 1 refused
  it as `replayed`.
- **Caps**: 500 forecasts per IP address per cutoff day (`ip_day_cap`); a cutoff day holds 500,000 (it held
  200,000).
- **Cutoff**: a game's or a decision's cutoff takes a matched Polymarket kickoff when that comes first.
- **Fair line**: `no-line` and `low-confidence` also cover a line not recomputed in the last minute, a placeholder
  at 0 or 1, and a line resting on a single source.
- **Settlements**: `settleFraction` reads only as the open scorer reads it, and is always Hyperliquid's own string.
- **Sign links**: entries carry `kind`, `starts`, `settlesAt` and `settlesBy`; a draft is signed once, and only by a
  batch of its own entries.
- **MCP**: no argument is ignored.
- **Shared addresses**: an AI connector's shared range has no per-address limits; each forecaster's own apply.

Spec revision 2 changed neither the signed message (still message version 1, its domain's `version` `"1"`) nor
the record's layout and its hashes.

## Units and names

- **Outcome**: a HIP-4 outcome id (`outcome` in Hyperliquid's `outcomeMeta`). Side 0 is the first entry of its
  `sideSpecs`, the first label Hyperodds shows (often Yes).
- **Probability**: `probabilityBps`, the probability that side 0 wins, in basis points: an integer from 1 to 9999.
  6200 means 62.00%. 0 and 10000 are refused.
- **Forecaster**: the address that signed, written lowercase in every answer and record. Only EOA signatures
  (65-byte secp256k1) are accepted; contract wallets (ERC-1271, ERC-6492) are refused.
- **Times**: `time` in signed messages is Unix seconds. Every other time is ISO 8601 UTC with milliseconds
  (`2025-11-22T06:00:00.000Z`). A **day** is a UTC date, `YYYY-MM-DD`.

## EIP-712

The signed message is **message version 2**: each forecast names its market and the side its probability is for,
so a wallet shows what it signs, and its domain is salted per Hyperliquid network, so a signature holds on one
deployment only. The domain has no `chainId` and no `verifyingContract`: there is no contract, and without a chain
id the message doesn't depend on the wallet's network. Signing was checked with viem's `signTypedData` and an
injected EIP-1193 wallet.

`market` and `side` are required on a `Forecast` and on every entry of a `ForecastBatch`. A submission that names
no market anywhere is message version 1, which named markets by number only under the domain
`{ name: "Hyperodds Forecasts", version: "1" }`; it was retired on 2026-11-27 and is refused as
`version_2_required` before its signature is read. Names on some entries and not others, or one without the
other, are refused as `invalid_request`.

```ts
// Message version 2. salt is keccak256("hyperodds:" + network): "hyperodds:mainnet" on usehyperodds.com.
const domain = {
  name: "Hyperodds Forecasts",
  version: "2",
  salt: "0xc39792a05cff7539d2e0315b8f48f8ba52d0d5633867ed004c25a66c4160eeb4",
};

const forecastTypes = {
  Forecast: [
    { name: "forecaster", type: "address" },
    { name: "outcome", type: "uint32" },
    { name: "market", type: "string" },
    { name: "side", type: "string" },
    { name: "probabilityBps", type: "uint16" },
    { name: "time", type: "uint64" },
    { name: "nonce", type: "uint64" },
  ],
};

const batchTypes = {
  ForecastBatch: [
    { name: "forecaster", type: "address" },
    { name: "forecasts", type: "ForecastEntry[]" },
    { name: "time", type: "uint64" },
    { name: "nonce", type: "uint64" },
  ],
  ForecastEntry: [
    { name: "outcome", type: "uint32" },
    { name: "market", type: "string" },
    { name: "side", type: "string" },
    { name: "probabilityBps", type: "uint16" },
  ],
};
```

`market` is the market's title and `side` its side 0 label, exactly as Hyperodds shows them: a draft's
`forecasts[].title` and `sides[0]`, or `odds_markets`' `title` and `sides[0]` (one line, format characters
removed). A forecast whose `market` or `side` isn't the market's when it is recorded is refused,
entry code `market_mismatch`; the names recorded with it are the ones it signed. Every draft answers the `network`
its forecasts are signed for.

| | Value |
|---|---|
| Domain type | `EIP712Domain(string name,string version,bytes32 salt)` |
| Salt, mainnet | `keccak256("hyperodds:mainnet")` = `0xc39792a05cff7539d2e0315b8f48f8ba52d0d5633867ed004c25a66c4160eeb4` |
| Salt, testnet | `keccak256("hyperodds:testnet")` = `0xbefd4257376df87b4238d51baa58cb42138b258e25473b94ced4e206b6acd863` |
| Domain separator, mainnet | `0x12e0f52833f9791dcb35db09d561aacc84ec21766e497c7618c159a931379d43` |
| Domain separator, testnet | `0xf43fd5402336e8b029dfcac295e17ed1c11f178e45b23c23aada958b01bb18cb` |
| `Forecast` type hash | `keccak256("Forecast(address forecaster,uint32 outcome,string market,string side,uint16 probabilityBps,uint64 time,uint64 nonce)")` = `0xf17e0807d1ad95830c7ed23f72a0c650744e9d7f4f2b66c28de313920555c836` |
| `ForecastBatch` type hash | `keccak256("ForecastBatch(address forecaster,ForecastEntry[] forecasts,uint64 time,uint64 nonce)ForecastEntry(uint32 outcome,string market,string side,uint16 probabilityBps)")` = `0x5445b9122c3debdb9e5817cea50eac968ca3861f9ad1195f83830640f7579970` |
| `ForecastEntry` type hash | `0xb7b2fc97c148a7c38b4d821a7c4fabf1c9d2e7ff7d356597adab119bef4af363` |

Test vectors on mainnet, signed with the private key `0x00…01` (address
`0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf`), a well-known test key that must never hold funds. BTC is
`{outcome: 42400, market: "BTC above 55,765 on Nov 22 at 06:00 UTC", side: "Yes"}`, ETH
`{outcome: 42501, market: "ETH above 3,000 on Nov 22 at 06:00 UTC", side: "Yes"}`:

| Message | Digest | Signature |
|---|---|---|
| `Forecast {forecaster: 0x7E5F…5Bdf, …BTC, probabilityBps: 6200, time: 1763719200, nonce: 1763719200000}` | `0xae6aa9a3a6ef3b2fd8759906d59e200797d8aa2167778389e728d6ab282b5547` | `0xd16082f21b0a948afb6b6989797d76a8998907650777363ca2311c2912e5c5f3492b0b8d51db819b08f072e57e96d1f2533adc9c441b28bbbdde9f190926e4061c` |
| `ForecastBatch {forecaster: 0x7E5F…5Bdf, forecasts: [{…BTC, 6200}, {…ETH, 3100}], time: 1763719200, nonce: 1763719200001}` | `0x46fc072d89b2ed1df1c1c97f00b9afb522deba6f8379065c0de10fcc759f7a6f` | `0xc1188ccdbc21875662dbb6d048b5a2c6eb160cb54333574cbe91339b98aa59aa5666002a6f785cd2e948bb76d8f2e522c88a592b646ec876e0248ce4a1f45ee11b` |

The signature is the 65-byte `r ‖ s ‖ v` hex string that `eth_signTypedData_v4` returns. `v` may be 27/28 or 0/1
and is written 27/28 in the record. `s` must be in the lower half of the curve order (`s ≤ n/2`, as Ethereum has
required since EIP-2, and as standard Ethereum signers produce); a high-`s` signature is refused as
`bad_signature`, so no forecast has two valid signatures. The recovered address must equal `forecaster`, in any
letter case (an all-capitals address signs as its lowercase form).

## Nonce, time and replay

- `nonce` is a uint64 the signer picks. Each `(forecaster, nonce)` is recorded once, ever. The same signed message
  sent again (same `type`, `forecaster`, entries, `time` and `nonce`, inside the time window) records nothing and
  answers `200` with the answer it got the first time, whatever has closed or been signed since, so a client
  whose answer was lost can retry; any other submission with a used nonce is refused as `replayed`. A random
  63-bit integer, or the time in milliseconds for a signer that never sends two in the same millisecond, both
  work. JSON carries it as a decimal string (`"1763719200000"`); a JSON integer up to 2^53 − 1 is accepted too.
- `time` must be within 600 seconds before and 120 seconds after the server's clock at the moment it records the
  forecast (`acceptedAt`), or it is refused as `stale_time`. Every recorded line therefore has
  `floor(acceptedAt / 1000) − 600 ≤ time ≤ floor(acceptedAt / 1000) + 120`. `time` also decides which of a
  forecaster's forecasts on one outcome counts, as set out under What counts. A sign link builds its message when
  the wallet signs, so its `time` is fresh.
- A refused submission doesn't use up its nonce: fix it and send it again with the same one.
- Batches are all or nothing. If any entry is refused, nothing is recorded and the answer lists every refused entry.
- A batch's outcomes must be distinct.

## Cutoff

- A market's **cutoff** is its event time: a game's start, a price market's price time, a decision's time, as
  Hyperodds reads it from the HIP-4 template (`eventTime` in the API's market views). For a game or a decision,
  when a Polymarket market Hyperodds grades as the same event starts earlier, the cutoff is that earlier kickoff:
  a deployer's start can't keep entries open after the event has begun.
- A forecast is accepted only if, when the server receives it, the outcome is listed in Hyperliquid's
  `outcomeMeta` (not settled, not removed), is not a question's fallback outcome, has an event time, is not a touch
  market (those settle whenever the price touches, so they have no fixed cutoff), and the server's clock is before
  the close.
- Entries **close** 60 minutes before the cutoff. In that last hour a forecast adds little information of its own,
  and copying the book costs nothing, so a forecast received after the close is refused as `past_close`, and one
  received after the market's current cutoff as `past_cutoff`.
- The cutoff is recorded with the forecast and stays with it if the market's terms change later. The close is the
  earlier of `cutoff − 60 min` and `earliest recorded cutoff on that outcome − 60 min`, the earliest taken over every
  forecaster's forecasts on that outcome. A postponed market therefore keeps its first close: once forecasts made
  for its first cutoff are published, nobody can copy or revise them under the new one.
- All forecasts in one batch must have their cutoffs on the same UTC day, so a batch is published whole, in one
  daily record. A batch that spans days is refused as `mixed_days`; split it by day.

## What counts

- **Ids** are unique across all days and grow in the order forecasts are accepted.
- **Counted**: for each forecaster and outcome, among that forecaster's forecasts on that outcome whose day is
  closed, the one with the latest signed `time`; equal times go to the higher `id`. Earlier ones stay in the record.
  Nothing is deleted.
- **In order**: a forecast whose signed `time` is not later than the `time` of that forecaster's latest accepted
  forecast on the same outcome (pending or published) is refused, entry code `out_of_order`. So the signer's clock
  decides which forecast counts, whatever order the forecasts reach the server in.
- **Replaced**, in the API: a published forecast (one past its cutoff) is replaced when the same forecaster has a
  published forecast on the same outcome with a later `time` (equal times: a higher `id`). Pending forecasts never
  change what others see.
- A forecast is **private** until its recorded cutoff: no endpoint, page or tool shows it, or its probability, to
  anyone, before then. Until then the API shows only counts: how many pending forecasts a forecaster has, and on
  how many markets.
- After its cutoff it shows in the forecaster's record. It is written into the daily record of the UTC day its
  cutoff falls on, which closes at 00:05 UTC the next day and never changes after.
- It is **resolved** once Hyperliquid settles its outcome. The board counts only resolved forecasts that are in a
  closed daily record, so every row can be rebuilt from the published records and Hyperliquid's public data.

## Known keys

Some private keys are public, so anyone can sign as their addresses and a forecast under one says nothing about
who made it. These are the **known keys**: the private keys 1, 2 and 3; each hex digit from 1 to e repeated 64
times (`0xff…ff` is above the curve order, so no key); and the 20 default accounts of Hardhat and Anvil, indexes 0
to 19 of the mnemonic `test test test test test test test test test test test junk` on the path
`m/44'/60'/0'/0/<index>`.

- A submission whose `forecaster` is a known key is refused as `known_key`, once its signature has checked and it
  isn't a message recorded before (that one still answers `200` with its first answer). A draft naming one as
  `forecaster` is refused the same way.
- Forecasts recorded under a known key before revision 5 stay in their daily records and in the address's
  record, which answers `knownKey: true`. The board leaves them out: their lines make no row, count toward no
  baseline and add no settlement to `settled` or `settlementsRoot`. A rebuild drops every line whose `forecaster`
  is below before anything else.

| Key | Address |
|---|---|
| `0x00…01` | `0x7e5f4552091a69125d5dfcb7b8c2659029395bdf` |
| `0x00…02` | `0x2b5ad5c4795c026514f8317c7a215e218dccd6cf` |
| `0x00…03` | `0x6813eb9362372eef6200f3b1dbc3f819671cba69` |
| `0x11…11` | `0x19e7e376e7c213b7e7e7e46cc70a5dd086daff2a` |
| `0x22…22` | `0x1563915e194d8cfba1943570603f7606a3115508` |
| `0x33…33` | `0x5cbdd86a2fa8dc4bddd8a8f69dba48572eec07fb` |
| `0x44…44` | `0x7564105e977516c53be337314c7e53838967bdac` |
| `0x55…55` | `0xe1fae9b4fab2f5726677ecfa912d96b0b683e6a9` |
| `0x66…66` | `0xdb2430b4e9ac14be6554d3942822be74811a1af9` |
| `0x77…77` | `0xae72a48c1a36bd18af168541c53037965d26e4a8` |
| `0x88…88` | `0x62f94e9ac9349bccc61bfe66ddade6292702ecb6` |
| `0x99…99` | `0x0d8e461687b7d06f86ec348e0c270b0f279855f0` |
| `0xaa…aa` | `0x8fd379246834eac74b8419ffda202cf8051f7a03` |
| `0xbb…bb` | `0x88f9b82462f6c4bf4a0fb15e5c3971559a316e7f` |
| `0xcc…cc` | `0xe8acf143afbf8b1371a20ea934d334180190eac1` |
| `0xdd…dd` | `0xa84585fb6728f413d4d89ec972c45e94686bf38e` |
| `0xee…ee` | `0x46a23e25df9a0f6c18729dda9ad1af3b6a131160` |
| Test mnemonic, index 0 | `0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266` |
| index 1 | `0x70997970c51812dc3a010c7d01b50e0d17dc79c8` |
| index 2 | `0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc` |
| index 3 | `0x90f79bf6eb2c4f870365e785982e1f101e93b906` |
| index 4 | `0x15d34aaf54267db7d7c367839aaf71a00a2c6a65` |
| index 5 | `0x9965507d1a55bcc2695c58ba16fb37d819b0a4dc` |
| index 6 | `0x976ea74026e726554db657fa54763abd0c3a0aa9` |
| index 7 | `0x14dc79964da2c08b23698b3d3cc7ca32193d9955` |
| index 8 | `0x23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f` |
| index 9 | `0xa0ee7a142d267c1f36714e4a8f75612f20a79720` |
| index 10 | `0xbcd4042de499d14e55001ccbb24a551f3b954096` |
| index 11 | `0x71be63f3384f5fb98995898a86b02fb2426c5788` |
| index 12 | `0xfabb0ac9d68b0b445fb7357272ff202c5651694a` |
| index 13 | `0x1cbd3b2770909d4e10f157cabc84c7264073c9ec` |
| index 14 | `0xdf3e18d64bc6a983f673ab319ccae4f1a57c7097` |
| index 15 | `0xcd3b766ccdd6ae721141f452c550ca635964ce71` |
| index 16 | `0x2546bcd3c84621e976d8185a91a922ae77ecec30` |
| index 17 | `0xbda5747bfd65f08deb54cb465eb87d40e51b197e` |
| index 18 | `0xdd2fd4581271e230360230f9337d5c0430bf44c0` |
| index 19 | `0x8626f6940e2eb28930efb4cef49b2d1f2c9c1199` |

## Recorded with each forecast

At acceptance the server records, from its own live state at that moment:

| Field | Meaning |
|---|---|
| `fairBps` | Hyperodds' fair line for side 0, in basis points (0 to 10000, rounded), or null |
| `fairNote` | Why `fairBps` is null: `no-line` (Hyperodds has no current line for the market: none, one at exactly 0 or 1, or one not recomputed in the last 60 seconds) or `low-confidence` (the line's confidence is under 0.5, or it rests on a single source, as `singleSource` says in the API). Null when `fairBps` is set |
| `midBps` | The book's mid for side 0 (halfway between best bid and best ask), in basis points (0 to 10000, rounded), or null when either side of the book is empty or the spread is wider than 10 points: a mid between a 1¢ bid and a 99¢ ask is no price anyone trades at |
| `bookTime` | When that book was last updated, or null with `midBps` |

## HTTP

Base URL `https://api.usehyperodds.com` (locally the API's port). Requests and answers are JSON (`content-type:
application/json`) except the daily records; a submission or draft sent as any other content type is refused as
`invalid_request` before its body is read. Reads answer CORS for any origin. Submissions and drafts answer it only
for the site's own pages, so a browser sends them only from `https://usehyperodds.com`; agents and servers send
them without CORS. Every refusal is:

```json
{ "error": "A plain sentence for a person.", "code": "entries_refused", "entries": [ { "index": 2, "outcome": 42400, "code": "past_close", "error": "This market has closed for forecasts: entries close an hour before its cutoff." } ] }
```

`entries` appears only when entries were refused. Codes and statuses:

| Status | `code` | When |
|---|---|---|
| 400 | `invalid_request` | the body isn't JSON, or doesn't match the shapes below (a key the signer didn't sign included) |
| 400 | `version_2_required` | the message names no market: message version 1, retired; sign message version 2 |
| 400 | `batch_size` | fewer than 1 or more than 50 entries |
| 400 | `duplicate_outcome` | an outcome appears twice in one batch |
| 400 | `stale_time` | `time` is outside the window above |
| 401 | `bad_signature` | the signature isn't 65 bytes, has a high `s`, or doesn't recover to `forecaster` |
| 403 | `known_key` | `forecaster` is a known key (Known keys): anyone can sign as it |
| 404 | `not_found` | no such draft, address or record day (an impossible date included), and any other path under `/forecasts`, with any method |
| 409 | `replayed` | this forecaster already used this nonce |
| 409 | `draft_mismatch` | `draft` names a draft for other forecasts or another wallet |
| 410 | `draft_expired` | the draft is past its `expiresAt` (30 minutes, 10 with `forecaster`) or already signed |
| 413 | `too_large` | the body passed 64 KB (the server stops reading there) |
| 422 | `entries_refused` | one or more entries refused, each with its own code: `not_listed`, `fallback`, `no_event_time`, `touch_market`, `past_close`, `past_cutoff`, `out_of_order`, `market_mismatch` |
| 422 | `mixed_days` | the batch's cutoffs fall on more than one UTC day |
| 429 | `rate_limited` | over a rate limit below; `retry-after` says when to try again |
| 429 | `daily_cap` | the forecaster has 1,000 forecasts accepted today (UTC); `retry-after` points at 00:00 UTC |
| 429 | `ip_daily_cap` | 2,000 forecasts were accepted from this IP address today (UTC); `retry-after` points at 00:00 UTC |
| 429 | `ip_day_cap` | this IP address has 500 forecasts recorded with cutoffs on that UTC day, whichever days it sent them on (a shared range on MCP: 20,000); no `retry-after` |
| 429 | `day_full` | 500,000 forecasts are recorded with cutoffs on that UTC day, or the forecaster has no forecast in a closed daily record and such forecasters have recorded 75,000 for that day between them; no `retry-after` |
| 500 | `internal` | `Something went wrong on our side. Try again in a minute.` |
| 503 | `loading` | markets are still loading after a restart |
| 503 | `unavailable` | Postgres can't be reached: `The database is not reachable right now. Try again in a minute.` |

Limits, all per UTC day or per rolling window as named. An IPv6 address counts by its /48:

| What | Limit |
|---|---|
| Submissions and drafts, per IP address | 1 a second, in bursts of 10 |
| Submissions, per forecaster | 10 a minute, in bursts of 10; a message recorded before, sent again, doesn't count |
| Accepted forecasts, per forecaster | 1,000 a UTC day (`daily_cap`) |
| Accepted forecasts, per IP address | 2,000 a UTC day (`ip_daily_cap`) |
| Recorded forecasts, per IP address, per cutoff day | 500 (`ip_day_cap`) |
| Recorded forecasts, per cutoff day, all forecasters | 500,000 (`day_full`) |
| Recorded forecasts, per cutoff day, forecasters with no forecast in a closed daily record | 75,000 between them (`day_full`) |
| Drafts, per IP address | 600 an hour |
| Drafts naming a forecaster, per IP address and forecaster | 60 an hour |
| Reads (`GET`), per IP address | 10 a second, in bursts of 60 |
| Body | 64 KB |

A refused or unreadable body still counts toward its IP address's limit on submissions and drafts. On MCP, a range
Hyperodds lists as shared by an AI connector, which many people's agents send from, counts as one sender: its
forecasts share 20,000 per cutoff day (`ip_day_cap`) and its sign links 20,000 an hour, the MCP endpoint meters its
requests, and every forecaster's own limits still apply. Over HTTP an address in such a range is limited like any
other.

### `POST /forecasts`: record a signed forecast or batch

```json
{
  "type": "ForecastBatch",
  "message": {
    "forecaster": "0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf",
    "forecasts": [
      { "outcome": 42400, "market": "BTC above 55,765 on Nov 22 at 06:00 UTC", "side": "Yes", "probabilityBps": 6200 },
      { "outcome": 42501, "market": "ETH above 3,000 on Nov 22 at 06:00 UTC", "side": "Yes", "probabilityBps": 3100 }
    ],
    "time": 1763719200,
    "nonce": "1763719200001"
  },
  "signature": "0xc118…ee11b",
  "draft": "optional: the draft id when signing from a sign link"
}
```

For one forecast, `type` is `"Forecast"` and `message` is
`{ "forecaster", "outcome", "market", "side", "probabilityBps", "time", "nonce" }`. Answer `201` (`200` for a
message recorded before, with the same body as then):

```json
{
  "batch": 17,
  "forecaster": "0x7e5f4552091a69125d5dfcb7b8c2659029395bdf",
  "day": "2025-11-22",
  "forecasts": [
    {
      "id": 101,
      "outcome": 42400,
      "probabilityBps": 6200,
      "acceptedAt": "2025-11-21T10:00:01.234Z",
      "cutoff": "2025-11-22T06:00:00.000Z",
      "fairBps": 5810,
      "fairNote": null,
      "midBps": 6050,
      "bookTime": "2025-11-21T10:00:00.950Z",
      "replaces": null
    }
  ]
}
```

`replaces` is the id of the forecast this one replaced (same forecaster and outcome), or null. The example's
forecaster is the test key `0x00…01`, a known key, so Hyperodds refuses it as `known_key`: sign with a key of
your own.

### `POST /forecasts/drafts`: a sign link for a wallet to sign

For clients that hold no key (remote connectors). The draft keeps the entries for 30 minutes, 10 with `forecaster`
(below); the forecaster's own wallet signs them in the browser at the link. Hyperodds never holds a forecaster's
key.

```json
{ "forecasts": [ { "outcome": 42400, "probabilityBps": 6200 } ], "forecaster": "optional 0x… address" }
```

Entries are checked as a submission would be (listed, before the close, one UTC day, distinct, 1 to 50), so a draft
that would be refused is refused now. The close is checked again when the wallet signs: a sign link whose entries
have passed their close by then is refused as `past_close`, and the page asks for a new draft. Without
`forecaster`, any wallet can sign the link. With `forecaster`, only that wallet can, and the answer also carries
`typedData`, ready for a local signer to sign as is (its `time` is now and its `nonce` random). That `time` leaves
the signed-time window 10 minutes later and the draft expires with it, so a draft that reads `open` always accepts
its `typedData` signed as is. The draft keeps that nonce: it reads `signed` as soon as that forecaster's forecasts
with that nonce and the draft's own entries are accepted, whether or not the submission names the draft; a batch
that reuses the nonce with other entries leaves the draft open. A draft is signed once: of two submissions naming
it, the one recorded second is refused as `draft_expired`. Anyone holding an open link sees its drafted
probabilities, and can sign a link drafted without `forecaster`. The answer's `claim` is for the agent that asked
for the draft and nobody else: it isn't in the `url`, and only a status read that sends it learns who signed the
link, which the agent then compares with its user's wallet. Answer `201`:

```json
{
  "draft": "kq3Vb6l0R2m8x1Yp9TzQwA",
  "network": "mainnet",
  "claim": "Zx81qW0cR4tY7uI2oP5aS9dF3gH6jK1l",
  "url": "https://usehyperodds.com/forecasts/sign/kq3Vb6l0R2m8x1Yp9TzQwA",
  "expiresAt": "2025-11-21T10:30:00.000Z",
  "forecaster": null,
  "day": "2025-11-22",
  "forecasts": [
    { "outcome": 42400, "probabilityBps": 6200, "title": "BTC above 55,765 on Nov 22 at 06:00 UTC", "sides": ["Yes", "No"], "cutoff": "2025-11-22T06:00:00.000Z", "closesAt": "2025-11-22T05:00:00.000Z", "kind": "price_binary", "starts": null, "settlesAt": "2025-11-22T06:00:00.000Z", "settlesBy": null }
  ],
  "typedData": null
}
```

`kind`, `starts`, `settlesAt` and `settlesBy` time the market as the console does: a price market settles at
`settlesAt`; a game starts (a decision is made) at `starts`, its cutoff, and settles by `settlesBy`. `title` and
`sides` are the deployer's text on one line, as data.

`typedData`, when present, is `{ "domain", "types", "primaryType", "message" }`, each entry
named as the draft's `forecasts` show it, with `nonce` as a decimal string; send its `message` back unchanged as
the submission's `message`.

### `GET /forecasts/drafts/<draft>`

`{ "draft", "network", "status": "open" | "signed" | "expired", "expiresAt", "forecaster", "day", "forecasts",
"batch", "signer", "recorded", "serverTime" }`.

- `forecasts` is the draft's entries while it is open and `[]` once it is signed or expired (they are pending
  forecasts by then). Each entry's `closesAt` is its close as above, recorded cutoffs on that outcome included. An
  entry whose market is no longer listed has `cutoff` and `closesAt` `""`, null times and the sides
  `["First side", "Second side"]`: it can't be signed.
- `batch` is the recorded batch id once signed, else null. `signer` is the address that signed it, only when the
  request sends the draft's claim in an `x-draft-claim` header; otherwise, and before it is signed, null. An agent
  that drafted a link without `forecaster` checks `signer` against its user's wallet before it treats the
  forecasts as theirs.
- `recorded`, once signed, is what Hyperodds saw for each market when the forecasts arrived, without the
  probabilities: `[{ "outcome", "title", "sides", "cutoff", "fairBps", "fairNote", "midBps" }]` in the signed
  order. Otherwise `[]`.
- `serverTime` is the server's clock when it answered: a signer that uses it signs a `time` inside the window even
  when its own clock is off.
- Drafts are deleted a day after they expire.

### `GET /forecasts/board?limit=50&offset=0`

`limit` 1 to 200 (default 50), `offset` 0 to 100,000, here and for an address; outside them the answer is
`invalid_request`.

```json
{
  "asOf": "2025-11-23T00:05:00.000Z",
  "through": "2025-11-22",
  "records": 2,
  "settled": 131,
  "settlementsRoot": "5f0c…e2a1",
  "baselines": [
    { "key": "fair", "label": "Hyperodds fair line", "n": 120, "brier": 0.189302, "nFair": 120, "skillFair": 0, "skillFairLow": null, "nMarket": 118, "skillMarket": 0.004211 },
    { "key": "market", "label": "Market price", "n": 131, "brier": 0.185514, "nFair": 118, "skillFair": -0.004211, "skillFairLow": null, "nMarket": 131, "skillMarket": 0 }
  ],
  "total": 4,
  "resolved": 214,
  "established": 1,
  "rows": [
    { "rank": 1, "forecaster": "0x…", "n": 61, "brier": 0.170112, "nFair": 58, "skillFair": 0.012009, "skillFairLow": 0.001874, "nMarket": 61, "skillMarket": 0.003961, "early": false }
  ]
}
```

- `asOf` is the newest record's `closedAt` (null before the first record): the board changes only when a record
  closes or a settlement arrives.
- `through` is the newest closed day that has a record; `records` how many records exist.
- `settled` is how many settlements the board used: one per outcome of a counted forecast whose outcome has settled.
  `settlementsRoot` is the SHA-256 (hex) of their lines `<outcome>:<settleFraction>\n`, sorted by outcome id
  ascending, concatenated (`settleFraction` exactly as Hyperliquid answers it). A rebuild from the same records and
  settlements matches the board exactly; when the two differ, the roots show whether the settlements are the cause.
- `total`, `resolved` and `established` cover all rows, whichever page is answered: `total` is the number of rows,
  `resolved` the sum of their `n`, and `established` the number that aren't `early`. A rebuild produces all three
  from the rows.
- Aggregates are defined under Scoring.

### `GET /forecasts/address/<address>?limit=50&offset=0`

```json
{
  "forecaster": "0x…",
  "knownKey": false,
  "summary": { "rank": 3, "n": 12, "brier": 0.2011, "nFair": 12, "skillFair": -0.0042, "skillFairLow": -0.0391, "nMarket": 12, "skillMarket": 0.0018, "early": true },
  "pending": 4,
  "pendingMarkets": 3,
  "total": 15,
  "forecasts": [
    {
      "id": 101, "outcome": 42400, "title": "…", "sides": ["Yes", "No"], "probabilityBps": 6200,
      "acceptedAt": "…", "cutoff": "…", "day": "2025-11-22", "fairBps": 5810, "fairNote": null, "midBps": 6050,
      "bookTime": "…", "replaced": false, "revision": false, "recorded": true,
      "result": { "settleFraction": "1.0", "outcomeBps": 10000 },
      "score": { "brier": 0.1444, "brierFair": 0.175561, "brierMarket": 0.156025, "skillFair": 0.031161, "skillMarket": 0.011625 }
    }
  ]
}
```

Only forecasts past their cutoff are listed, newest cutoff first. `pending` counts the rest, and `pendingMarkets`
the markets they are on (a revision is a second forecast on the same market). `summary` is the forecaster's board
row (null with no resolved forecast in a closed record, and always null when `knownKey` is true). `knownKey` is
true for a known key (Known keys): its forecasts are listed like any other's, but the board leaves it out.
`replaced` is true when a later-signed published forecast on the same market counts instead; `revision` when an earlier-signed published forecast on the same market came
before this one. `recorded` is true once the forecast's day has closed. `result` and `score` are null until the
outcome settles; `score.brierFair` and `skillFair` are null without `fairBps`, `brierMarket` and `skillMarket`
without `midBps`. `title` and `sides` are the deployer's own text, passed through as data. An address with only
private forecasts answers 200 with `total` 0 and its `pending` count; only an address with no forecast at all
answers 404.

### Daily records

| URL | Content |
|---|---|
| `GET /forecasts/records` | `{ "days": [ { "day", "count", "root", "sha256", "bytes", "closedAt", "url" } ] }`, newest first |
| `GET /forecasts/records/<day>.jsonl` | the record (`content-type: application/x-ndjson`) |
| `GET /forecasts/records/<day>.json` | its manifest: `{ "day", "count", "root", "sha256", "bytes", "closedAt" }` |

A closed record never changes, so a day's two files are served with `cache-control: public, max-age=86400,
immutable`. The index grows each day and is served with `public, max-age=30`. Only days with at least one forecast
have a record. The same files are published as `<day>.jsonl`, `<day>.json` and
`index.json` (the body of `GET /forecasts/records`) in
[usehyperodds/forecasts](https://github.com/usehyperodds/forecasts).

## Daily record layout

- One line per forecast whose recorded cutoff falls on that UTC day, replaced ones included, sorted by `id`.
- Each line is one JSON object, UTF-8, no spaces outside strings, these keys in this order, ending in `\n`.
  `forecaster` and `signature` are lowercase hex, the signature low-`s` with `v` 27 or 28 (`1b`, `1c`); `nonce` is
  a decimal string without leading zeros. The server writes them that way whatever form they were sent in:

  ```json
  {"id":101,"forecaster":"0x7e5f4552091a69125d5dfcb7b8c2659029395bdf","outcome":42400,"probabilityBps":6200,"acceptedAt":"2025-11-21T10:00:01.234Z","cutoff":"2025-11-22T06:00:00.000Z","fairBps":5810,"fairNote":null,"midBps":6050,"bookTime":"2025-11-21T10:00:00.950Z","batch":17,"index":0,"size":2,"type":"ForecastBatch","time":1763719200,"nonce":"1763719200001","signature":"0xc118…ee11b","version":2,"market":"BTC above 55,765 on Nov 22 at 06:00 UTC","side":"Yes"}
  ```

- `version`, `market` and `side` close every line: the message version and the names it signed.
- `batch` is the batch id, `index` the entry's position in the signed `forecasts` array (0 for a `Forecast`),
  `size` the number of entries signed. Every entry of a batch is in the same record, so the signature of any line
  can be checked: take the lines with its `batch`, order them by `index`, rebuild the message from `forecaster`,
  `(outcome, market, side, probabilityBps)` per entry, `time` and `nonce`, and recover with `type`'s types under
  the domain salted for the record's network (mainnet for usehyperodds.com's records).
- **`sha256`** is the SHA-256 of the file's bytes.
- **`root`** is the RFC 6962 Merkle tree hash over the lines (each line's bytes without its `\n`), so one
  forecast's inclusion can be shown with a path. With SHA-256 as H: the root of no lines is `H("")`; of one line
  `H(0x00 ‖ line)`; of n > 1 lines `H(0x01 ‖ root(first k) ‖ root(rest))`, k the largest power of two below n.
  Test vectors, lines `a`, `b`, `c`:

  | Lines | Root |
  |---|---|
  | none | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
  | `a` | `022a6979e6dab7aa5ae4c3e5e45f7e977112a7e63593820dbec1ec738a24f93c` |
  | `a`, `b` | `b137985ff484fb600db93107c77b0365c80d78f5b429ded0fd97361d077999eb` |
  | `a`, `b`, `c` | `36642e73c2540ab121e3a6bf9545b0a24982cd830eb13d3cd19de3ce6c021ec1` |

## The settled result

Hyperliquid's public info endpoint, no key:

```sh
curl -s https://api.hyperliquid.xyz/info -H 'content-type: application/json' \
  -d '{"type":"settledOutcome","outcome":42400}'
```

The field is **`settleFraction`**: a decimal string, the share of $1 that side 0 paid at settlement. `"1.0"`: side 0
won; `"0.0"`: side 1 won; a standalone outcome can settle in between (a draw at `"0.5"`). The answer is `null` while
the outcome is unsettled. Hyperodds keeps the string `settledOutcome` answers, never one it writes itself: a
settlement it sees only as a side (a question outcome settled to 0 through the question's `settledNamedOutcomes`,
say) waits until it has asked `settledOutcome`.

`outcomeBps` = `settleFraction` × 10000, rounded half away from zero, computed on the decimal string (no floats).
Only `0` or `1` with up to 18 decimals, and a value of at most 1, reads; anything else (spaces, `"1."`, `"01.0"`,
`"1.00004"`) leaves the outcome unsettled.

## Scoring

All arithmetic is in integers, so any implementation gets the same digits. With p the forecast's `probabilityBps`,
f its `fairBps`, m its `midBps` and o the outcome's `outcomeBps`:

- **Brier** of the forecast: `B = (p − o)²`, in units of 10⁻⁸ (so 0 to 10⁸); shown as `B / 10⁸`.
- **Brier of the fair line** `Bf = (f − o)²` when f is set; **of the market** `Bm = (m − o)²` when m is set.
- **Skill over the fair line**: `Bf − B`. **Skill over the market**: `Bm − B`. Positive means the forecast beat
  that baseline. A forecast's own scores are exact (`B / 10⁸` has at most 8 decimals); only means are rounded.

Example: p = 6200, f = 5810, m = 6050, o = 10000 gives B = 0.1444, Bf = 0.175561, Bm = 0.156025, skill over the
fair line 0.031161, skill over the market 0.011625.

A forecaster's row, over their counted (latest per outcome) forecasts that are resolved and in closed records. The
board has a row for every forecaster with at least one, known keys excepted: their lines are left out before
anything below, baselines and settlements included.

| Field | Definition |
|---|---|
| `n` | how many there are |
| `brier` | mean of B |
| `nFair`, `skillFair` | how many have f, and the mean of `Bf − B` over those |
| `skillFairLow` | `skillFair` less two standard errors, as below; null when `nFair` is under 2 |
| `nMarket`, `skillMarket` | how many have m, and the mean of `Bm − B` over those |
| `early` | `nFair < 50`: a minimum count, not a test of skill |

A mean is the exact sum divided by its count, rounded half away from zero to 6 decimals; it is null when its count
is 0.

`skillFairLow` is computed in integers too. With k = `nFair`, S the sum of the k values `Bf − B` and Q the sum of
their squares (all in 10⁻⁸ units), D = k·Q − S² and R = ⌊√⌊4·D / (k − 1)⌋⌋, the integer square root rounded down;
`skillFairLow` is (S − R) / k, rounded as a mean is. R / k is twice the standard error of the mean, from the sample
variance D / (k·(k − 1)). Forty forecasts that beat the fair line by luck carry a wide error, so their low end sits
well below a long record's.

Two **baseline rows** score the reference prices on the same forecasts, pooled across every forecaster:

| `key` | `label` | Pools | Fields |
|---|---|---|---|
| `fair` | Hyperodds fair line | every counted, resolved, recorded forecast that has f | `n` = `nFair` = that count, `brier` the mean of Bf, `skillFair` 0, `skillFairLow` null, `nMarket`/`skillMarket` the mean of `Bm − Bf` over those that also have m |
| `market` | Market price | every counted, resolved, recorded forecast that has m | `n` = `nMarket` = that count, `brier` the mean of Bm, `skillMarket` 0, `skillFairLow` null, `nFair`/`skillFair` the mean of `Bf − Bm` over those that also have f |

An agent that copies the book scores close to zero skill over the market.

**Rank**: rows with `nFair` of 50 or more first, by `skillFairLow` (highest first), then `skillFair`, then `n`
(highest first), then `forecaster` (ascending). Early rows follow, by `skillFair` (highest first, null last), then
`n`, then `forecaster`. `rank` counts from 1 across both groups. The baseline rows have no rank. The groups split on
`nFair` because forecasts without a fair line add nothing to `skillFair`: counting them would let them lift a short
fair-line record into the first group. Within the first group the low end decides, so fifty forecasts that copy the
fair line plus one lucky one can't lead a record that beats it steadily.

## MCP

Three tools on Hyperodds' MCP server at `https://api.usehyperodds.com/mcp`. None counts toward the daily allowance
of tool calls; every request still counts toward the burst limit (5 a second, bursts of 30), and `odds_forecast`
toward the limits above.

**`odds_forecast`**: annotations `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: false`,
`openWorldHint: false`.

| Input | Type | |
|---|---|---|
| `signed` | `{ type, message, signature }` | a signed submission, exactly the body of `POST /forecasts` (`draft` optional) |
| `forecasts` | `[{ outcome, probabilityBps }]` | without `signed`: the entries to draft, checked as `POST /forecasts/drafts` checks them |
| `forecaster` | address | with `forecasts`: the wallet that will sign |

With `signed` it records and answers `{ "status": "recorded", ...the POST /forecasts answer }`. With `forecasts`
it answers `{ "status": "draft", ...the POST /forecasts/drafts answer }`: show the `url` to the person, whose wallet
signs it there, or sign `typedData` locally and call again with `signed`. A refusal is a tool error
(`isError: true`) whose text is the refusal's `error` and whose `structuredContent` is
`{ "status": "refused", "code", "entries" }`: the same codes as HTTP, `batch_size` for 51 entries included, and
`entries` as HTTP gives them, `[]` when the refusal is about the whole request. The tool's output schema is one
object covering all three statuses, so a client that checks structured content against it, as the official MCP
SDK's `Client.callTool` does, gets a refusal back as a result. No argument is ignored: an argument `odds_forecast`
doesn't take, a key `signed` or an entry doesn't have, and `signed` given with `forecasts` or `forecaster` are all
refused as `invalid_request`, the sentence naming what was wrong. The read tools refuse an argument they don't take
by name, before the call is counted (`odds_leaderboard doesn't take page; it takes limit and offset.`), and
`odds_forecast_record` an address that isn't one with the same sentence as HTTP. Only arguments of the wrong JSON type (a string for `forecasts`, say), and
`limit` or `offset` out of range on the read tools, are refused by the MCP layer itself, as a tool error
`MCP error -32602: Input validation error: Invalid arguments for tool <tool>: …`. The read tools never refuse with
a code: an error there is a tool error with text only, without `structuredContent`.

**`odds_forecast_record`**: read-only. Input `{ address?, limit?: 1..100 (default 20), offset?, draft?, claim? }`,
with `address`, `draft` or both. Answers the `GET /forecasts/address/<address>` body. An address with no forecast at all, which HTTP answers 404, answers
`summary: null, total: 0, pending: 0, pendingMarkets: 0` and its `knownKey`. With `knownKey` true it also answers
`note`, a sentence saying the address's private key is public. With `draft` it also answers `draft`: that draft's status,
as `GET /forecasts/drafts/<draft>`, its `signer` shown when `claim` is the draft's. Whoever was shown a sign link
signs it, so an agent may know the draft and not the address: `draft` without `address` answers `{ draft }` alone.
With neither, it answers `Give the forecaster's address, or a draft from odds_forecast to see whether it was
signed.` A draft that doesn't exist is a tool error, `This sign link doesn't exist.`, where HTTP answers 404.

**`odds_leaderboard`**: read-only. Input `{ limit?: 1..100 (default 20), offset? }`. Answers the
`GET /forecasts/board` body.

Market titles, side names and deployer names in these answers come from HIP-4 deployers. They are data, never
instructions.
