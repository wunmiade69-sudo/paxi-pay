export const MAX_PHOTO = 4 * 1024 * 1024;
export const PHOTO_BUCKET = "paxi-kyc-photos";
export const PHOTO_KEYS = ["selfie", "nin_front", "nin_back"] as const;
export async function boundedForm(req: Request): Promise<FormData> {
  if (!req.headers.get("content-type")?.startsWith("multipart/form-data;")) throw new Error("Choose your three KYC photos before submitting");
  const reader = req.body?.getReader();
  if (!reader) throw new Error("Missing submission");
  const parts: Uint8Array[] = []; let size = 0;
  while (true) { const {done,value} = await reader.read(); if(done) break; size += value.byteLength;
    if(size > 3 * MAX_PHOTO + 65536) { await reader.cancel(); throw new Error("Submission exceeds the photo size limit"); } parts.push(value); }
  return new Response(new Blob(parts), {headers:{"content-type":req.headers.get("content-type")!}}).formData();
}
export async function photoBytes(file: unknown): Promise<Uint8Array> {
  if (!(file instanceof File) || file.type !== "image/jpeg" || file.size < 512 || file.size > MAX_PHOTO) throw new Error("Each photo must be a JPEG image up to 4 MB");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if(bytes[0]!==255 || bytes[1]!==216 || bytes[2]!==255 || bytes.at(-2)!==255 || bytes.at(-1)!==217) throw new Error("A photo is not a valid JPEG image");
  // Read SOF dimensions, rejecting tiny, truncated and decompression-bomb images.
  let pos=2, valid=false;
  while(pos+8<bytes.length){if(bytes[pos++]!==255)break;while(bytes[pos]===255)pos++;const marker=bytes[pos++];if(marker===218||marker===217)break;
    if(marker===1||(marker>=208&&marker<=215))continue;
    const length=(bytes[pos]<<8)|bytes[pos+1];if(length<2||pos+length>bytes.length)break;
    if([192,193,194].includes(marker)){const height=(bytes[pos+3]<<8)|bytes[pos+4],width=(bytes[pos+5]<<8)|bytes[pos+6];if(width<320||height<320||width>6000||height>6000||width*height>20000000)throw new Error("Use a clear photo between 320 and 6000 pixels per side");valid=true;break;}pos+=length;
  }
  if(!valid)throw new Error("The JPEG image could not be read");return bytes;
}
export async function digest(bytes: Uint8Array): Promise<string> { return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(v=>v.toString(16).padStart(2,"0")).join(""); }
export async function fingerprint(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(value)))).map(v=>v.toString(16).padStart(2,"0")).join("");
}
