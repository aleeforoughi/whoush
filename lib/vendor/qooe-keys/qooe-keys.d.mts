export declare const VERSION: string;
export type QooeKey = "ARGOLINK_API_KEY" | "ANTHROPIC_API_KEY" | "ARK_API_KEY" | "ELEVENLABS_API_KEY";
export declare const ALLOWED: readonly QooeKey[];
export declare const REQUIRED: readonly QooeKey[];
export declare const ALIASES: Readonly<Record<string, readonly string[]>>;
export declare const SERVICE: string;
export declare const FORBIDDEN: readonly string[];
export declare class KeyMissing extends Error {}
export declare class ForbiddenKeys extends Error {
  names: string[];
  constructor(names: string[]);
}
export declare function isForbidden(name: string): boolean;
export declare function forbiddenIn(env?: Record<string, string | undefined>): string[];
export declare function guard(env?: Record<string, string | undefined>): void;
export declare function keySource(name: QooeKey): "env" | "keychain" | "ssm" | null;
export declare function getKey(name: QooeKey): string;
export declare function hasKey(name: QooeKey): boolean;
export declare function requireKeys(names?: readonly QooeKey[]): Partial<Record<QooeKey, string>>;
