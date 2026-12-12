import type { ApiKeyRecord } from "../blocks/api-key-manager";
export const defaultScopes = ["runs:read", "runs:write", "approvals:decide", "webhooks:manage"];

export const defaultKeys: ApiKeyRecord[] = [
  {
    id: "key_prod",
    name: "Production CI Runner",
    prefix: "vmx_demo_8a9f",
    secret: "vmx_demo_8a9f3d21c0e44b79a120f5d8c219a30e",
    scopes: ["runs:read", "runs:write"],
    lastUsed: "2m ago",
    status: "active",
  },
  {
    id: "key_eval",
    name: "Nightly Eval Harness",
    prefix: "vmx_demo_4c12",
    secret: "vmx_demo_4c127b0e918a44fe8831ab92014c9d11",
    scopes: ["runs:read"],
    lastUsed: "6h ago",
    status: "active",
  },
  {
    id: "key_legacy",
    name: "Staging Webhook Relay",
    prefix: "vmx_test_1e09",
    secret: "vmx_test_1e096a442d1f49a0b33e77c9a80412fa",
    scopes: ["webhooks:manage"],
    lastUsed: "14d ago",
    status: "revoked",
  },
];

export function demoKey(label: string, scopes: string[]): ApiKeyRecord {
  // The local preview never issues a server credential.
  const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const tokenSuffix = token.slice(0, 8);
  return {
    id: `key_${tokenSuffix}`,
    name: label,
    prefix: `vmx_demo_${tokenSuffix.slice(0, 4)}`,
    secret: `vmx_demo_${token}`,
    scopes,
    lastUsed: "Never",
    status: "active",
  };
}
