// HexaVerse Game SDK (server-side, Node 18+). Zero dependencies.
// Usage:
//   import { HexaVerse } from "./hexaverse-game-sdk.mjs";
//   const hv = new HexaVerse({ baseUrl: "https://hexaverse.example.com", gameSlug: "hexa-battlegrounds", secret: process.env.HEXAVERSE_SECRET });
//   const { playerRef, player } = await hv.exchangeLaunchToken(req.query.hv_token);   // once, when the player arrives
//   await hv.submitResult({ playerRef, externalId: "match-42-player-7", score: 1280, durationMs: 600000 });
import { createHmac, randomBytes } from "node:crypto";

export class HexaVerse {
  constructor({ baseUrl, gameSlug, secret }) {
    if (!baseUrl || !gameSlug || !secret) throw new Error("baseUrl, gameSlug and secret are required");
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.gameSlug = gameSlug;
    this.secret = secret;
  }

  async #call(path, body) {
    const raw = JSON.stringify(body);
    const ts = Date.now().toString();
    const nonce = randomBytes(12).toString("hex");
    const signature = createHmac("sha256", this.secret).update(`${ts}.${nonce}.${raw}`).digest("hex");
    const res = await fetch(`${this.baseUrl}/api/sdk/v1/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-hexaverse-game": this.gameSlug, "x-hexaverse-timestamp": ts, "x-hexaverse-nonce": nonce, "x-hexaverse-signature": signature },
      body: raw,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`HexaVerse ${path} failed (${res.status}): ${data.error ?? "unknown error"}`);
    return data;
  }

  /** Exchange the single-use `hv_token` query parameter for a player identity and a 12-hour playerRef. */
  exchangeLaunchToken(launchToken) {
    return this.#call("session", { launchToken });
  }

  /** Report one result. `externalId` must be unique per player per match — retries with the same id are ignored. */
  submitResult({ playerRef, externalId, score, durationMs, teamName, meta }) {
    return this.#call("results", { playerRef, externalId, score, durationMs, teamName, meta });
  }

  /** Report up to 500 results in one call. */
  submitResults(results) {
    return this.#call("results", { results });
  }
}
