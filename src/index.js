#!/usr/bin/env node

import "dotenv/config";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const API_KEY = process.env.IPROUT_API_KEY;
const API_BASE_URL = (process.env.IPROUT_API_BASE_URL || "https://api.iprout.com").replace(/\/$/, "");

if (!API_KEY) {
  console.error("Missing required environment variable: IPROUT_API_KEY");
  process.exit(1);
}

const server = new McpServer({
  name: "iprout-mcp-server",
  version: "1.0.0"
});

function formatResult(data) {
  return JSON.stringify(data, null, 2);
}

async function callIprout(path) {
  const url = `${API_BASE_URL}${path}`;

  const response = await fetch(url, {
    method: "GET",
    headers: {
      "Accept": "application/json",
      "X-API-Key": API_KEY
    }
  });

  const contentType = response.headers.get("content-type") || "";
  let body;

  if (contentType.includes("application/json")) {
    body = await response.json();
  } else {
    body = await response.text();
  }

  if (!response.ok) {
    const message = typeof body === "string"
      ? body
      : body?.error || body?.message || JSON.stringify(body);

    throw new Error(`IPRout API error ${response.status}: ${message}`);
  }

  return body;
}

server.tool(
  "lookup_ip",
  "Lookup GeoIP and ASN information for a specific IPv4 or IPv6 address.",
  {
    ip: z.string().min(1).describe("IPv4 or IPv6 address to look up, for example 8.8.8.8")
  },
  async ({ ip }) => {
    try {
      const data = await callIprout(`/ip/${encodeURIComponent(ip)}`);

      return {
        content: [
          {
            type: "text",
            text: formatResult(data)
          }
        ]
      };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: error instanceof Error ? error.message : String(error)
          }
        ]
      };
    }
  }
);

server.tool(
  "lookup_caller_ip",
  "Lookup GeoIP and ASN information for the caller IP as detected by IPRout.",
  {},
  async () => {
    try {
      const data = await callIprout("/ip");

      return {
        content: [
          {
            type: "text",
            text: formatResult(data)
          }
        ]
      };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: error instanceof Error ? error.message : String(error)
          }
        ]
      };
    }
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
