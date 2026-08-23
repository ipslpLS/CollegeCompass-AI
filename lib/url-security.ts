import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

function isPrivateIpv4(value: string) {
  const [a, b] = value.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

function isPrivateIpv6(value: string) {
  const address = value.toLowerCase();
  return address === "::1" || address.startsWith("fc") || address.startsWith("fd") || address.startsWith("fe80:");
}

function isPrivateAddress(value: string) {
  const family = isIP(value);
  return family === 4 ? isPrivateIpv4(value) : family === 6 ? isPrivateIpv6(value) : false;
}

export async function assertSafeSourceUrl(rawUrl: string) {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("Enter a complete HTTPS source URL.");
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) throw new Error("Sources must be public HTTPS URLs without credentials or custom ports.");
  const hostname = url.hostname.toLowerCase();
  if (hostname === "localhost" || hostname.endsWith(".localhost") || isPrivateAddress(hostname)) throw new Error("Private or local source URLs are not allowed.");
  const addresses = await lookup(hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) throw new Error("This source URL does not resolve to a public address.");
  return url;
}

export async function fetchOfficialSource(rawUrl: string) {
  const url = await assertSafeSourceUrl(rawUrl);
  const response = await fetch(url, {
    redirect: "error",
    headers: { "User-Agent": "CollegeCompassAIResearch/1.0 (+source review)" },
    signal: AbortSignal.timeout(12_000),
  });
  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok) throw new Error(`The source returned ${response.status}.`);
  if (!contentType.includes("text/html") && !contentType.includes("text/plain")) throw new Error("For this MVP, add an HTML or text source page rather than a file download.");
  const body = await response.text();
  if (body.length > 1_000_000) throw new Error("The source is too large to process safely.");
  const text = body.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (text.length < 120) throw new Error("The source did not contain enough readable text.");
  return { url: url.toString(), title: text.slice(0, 160), rawText: text.slice(0, 80_000) };
}
