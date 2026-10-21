function decodeBase64(value: string): Uint8Array {
  const clean = value.trim();
  if (!clean) throw new Error("Encryption key is not configured");
  let decoded = "";
  try { decoded = atob(clean); } catch { throw new Error("Encryption key is invalid"); }
  return Uint8Array.from(decoded, (char) => char.charCodeAt(0));
}

function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function importAesKey(keyB64: string): Promise<CryptoKey> {
  const raw = decodeBase64(keyB64);
  if (raw.byteLength !== 32) throw new Error("Encryption key must be exactly 32 bytes");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

function aadBytes(aad: string): Uint8Array {
  return new TextEncoder().encode(aad);
}

export async function encryptText(plaintext: string, keyB64: string, aad = ""): Promise<{ ciphertext: string; iv: string }> {
  if (!plaintext) throw new Error("Nothing to encrypt");
  const key = await importAesKey(keyB64);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aadBytes(aad) }, key, new TextEncoder().encode(plaintext)));
  return { ciphertext: encodeBase64(ciphertext), iv: encodeBase64(iv) };
}

export async function decryptText(ciphertextB64: string, ivB64: string, keyB64: string, aad = ""): Promise<string> {
  const key = await importAesKey(keyB64);
  const ciphertext = decodeBase64(ciphertextB64);
  const iv = decodeBase64(ivB64);
  if (iv.byteLength !== 12) throw new Error("Encrypted value has an invalid IV");
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: aadBytes(aad) }, key, ciphertext);
  return new TextDecoder().decode(plaintext);
}
