import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseRemotePayload, type LunchView } from "./rotation";
import { buildSamplePayload } from "./sample";

const RESPONSE_LIMIT = 1_000_000;

export async function readAppsScriptSource(): Promise<string> {
  try {
    return await readFile(path.join(process.cwd(), "apps-script", "Code.gs"), "utf8");
  } catch {
    return "";
  }
}

export function scriptUrlForDisplay(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.hostname !== "script.google.com") return null;
    url.username = "";
    url.password = "";
    url.searchParams.delete("token");
    url.searchParams.delete("d");
    return url.toString();
  } catch {
    return null;
  }
}

export async function loadLunch(): Promise<LunchView> {
  const url = process.env.LUNCH_SCRIPT_URL?.trim() ?? "";
  const token = process.env.LUNCH_SCRIPT_TOKEN?.trim() ?? "";

  if (!url && !token) {
    const sample = buildSamplePayload();
    if (!sample.ok) {
      return {
        source: "error",
        error: sample.error,
        scriptConfigured: false,
        scriptUrl: null,
      };
    }
    return { source: "sample", payload: sample };
  }

  if (!url || !token) {
    return {
      source: "error",
      error: "Set both LUNCH_SCRIPT_URL and LUNCH_SCRIPT_TOKEN before the sheet can be read.",
      scriptConfigured: false,
      scriptUrl: scriptUrlForDisplay(url),
    };
  }

  let endpoint: URL;
  try {
    endpoint = new URL(url);
  } catch {
    return {
      source: "error",
      error: "LUNCH_SCRIPT_URL is not a valid URL.",
      scriptConfigured: true,
      scriptUrl: null,
    };
  }

  if (
    endpoint.protocol !== "https:" ||
    endpoint.hostname !== "script.google.com" ||
    endpoint.username ||
    endpoint.password
  ) {
    return {
      source: "error",
      error: "LUNCH_SCRIPT_URL has to be an https://script.google.com link.",
      scriptConfigured: true,
      scriptUrl: null,
    };
  }

  const displayUrl = scriptUrlForDisplay(endpoint.toString());
  endpoint.searchParams.set("token", token);
  endpoint.searchParams.set("d", String(Date.now()));

  try {
    const response = await fetch(endpoint, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(20_000),
      redirect: "follow",
    });
    if (!response.ok) {
      return {
        source: "error",
        error: `The sheet link answered ${response.status}. Deploy the script as a web app that anyone can open, then reload.`,
        scriptConfigured: true,
        scriptUrl: displayUrl,
      };
    }
    const text = await response.text();
    if (text.length > RESPONSE_LIMIT) {
      return {
        source: "error",
        error: "The sheet response was too large to read.",
        scriptConfigured: true,
        scriptUrl: displayUrl,
      };
    }
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return {
        source: "error",
        error:
          "The script did not return JSON. Deploy it as a web app with access set to Anyone, and check the token.",
        scriptConfigured: true,
        scriptUrl: displayUrl,
      };
    }
    const parsed = parseRemotePayload(body);
    if (!parsed.ok) {
      return {
        source: "error",
        error: parsed.error,
        scriptConfigured: true,
        scriptUrl: displayUrl,
      };
    }
    return { source: "sheet", payload: parsed.payload, scriptUrl: displayUrl ?? endpoint.origin };
  } catch {
    return {
      source: "error",
      error:
        "The sheet link did not answer. Check the web app URL and that the deployment is set to Anyone.",
      scriptConfigured: true,
      scriptUrl: displayUrl,
    };
  }
}
