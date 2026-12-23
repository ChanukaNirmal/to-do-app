export const KEY_PREFIX = {
  request: "RQ",
  approval: "AP",
  entitlement: "ENT",
} as const;

export type KeyKind = keyof typeof KEY_PREFIX;

export const RAW_BYTES = {
  request: 20,
  approval: 25,
  entitlement: 26,
} as const;

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export function base32Encode(bytes: Uint8Array): string {
  let out = "";
  let bits = 0;
  let value = 0;
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    value &= (1 << bits) - 1;
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text: string): Uint8Array | null {
  const out: number[] = [];
  let bits = 0;
  let value = 0;
  for (const ch of text) {
    const idx = ALPHABET.indexOf(ch);
    if (idx < 0) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
      value &= (1 << bits) - 1;
    }
  }
  return Uint8Array.from(out);
}

export function groupKey(prefix: string, encoded: string): string {
  const groups = encoded.match(/.{1,4}/g) ?? [];
  return `${prefix}-${groups.join("-")}`;
}

/** Accepts lowercase, missing dashes, common Crockford look-alikes (I/L→1, O→0). */
export function decodeKey(raw: string, kind: KeyKind): Uint8Array | null {
  if (typeof raw !== "string") return null;
  const prefix = KEY_PREFIX[kind];
  const expectedChars = Math.ceil((RAW_BYTES[kind] * 8) / 5);
  let s = raw.trim().toUpperCase().replace(/[\s\u2010-\u2015\u2212]/g, "-");
  if (s.startsWith(`${prefix}-`)) {
    s = s.slice(prefix.length + 1);
  } else {
    s = s.replace(/-/g, "");
    if (s.length === prefix.length + expectedChars && s.startsWith(prefix)) {
      s = s.slice(prefix.length);
    }
  }
  s = s.replace(/-/g, "").replace(/[IL]/g, "1").replace(/O/g, "0").replace(/U/g, "V");
  if (s.length !== expectedChars) return null;
  const bytes = base32Decode(s);
  if (!bytes || bytes.length !== RAW_BYTES[kind]) return null;
  return bytes;
}

export function encodeKey(kind: KeyKind, bytes: Uint8Array): string {
  return groupKey(KEY_PREFIX[kind], base32Encode(bytes));
}

/** Formats user typing into readable groups (used by admin inputs). */
export function prettyKeyInput(raw: string, kind: KeyKind): string {
  const prefix = KEY_PREFIX[kind];
  let s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (s.startsWith(prefix)) s = s.slice(prefix.length);
  s = s.replace(/[IL]/g, "1").replace(/O/g, "0").slice(0, Math.ceil((RAW_BYTES[kind] * 8) / 5));
  if (!s) return "";
  return `${prefix}-${(s.match(/.{1,4}/g) ?? []).join("-")}`;
}
