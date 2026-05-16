import { TeraBoxApp } from "terabox-api";

class TeraBoxClient {
  constructor() {
    this._client = null;
    this._ready = false;
    this._initializing = null;
  }

  async ensureReady() {
    if (this._ready) return;
    if (this._initializing) return this._initializing;

    this._initializing = this._init();
    await this._initializing;
  }

  async _init() {
    const ndus = process.env.TERABOX_NDUS;
    if (!ndus) {
      throw new Error(
        "TERABOX_NDUS is not set. Add it to your .env file in /server."
      );
    }
    this._client = new TeraBoxApp(ndus);
    await this._client.updateAppData();
    this._ready = true;
    console.log("TeraBox client initialized");
  }

  get client() {
    if (!this._ready || !this._client) {
      throw new Error("TeraBox client not ready");
    }
    return this._client;
  }
}

export const teraboxClient = new TeraBoxClient();
