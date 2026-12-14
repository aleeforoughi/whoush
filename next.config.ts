import type { NextConfig } from "next";
// Development only: extra hosts allowed to load dev resources, for testing on a phone over the local network
// (for example WHOUSH_DEV_ORIGINS=192.168.1.211). Next.js blocks other origins in development by default.
const devOrigins=(process.env.WHOUSH_DEV_ORIGINS??"").split(",").map(s=>s.trim()).filter(Boolean);
// Development only: a second dev server (a plain-HTTP inspection copy beside the phone's HTTPS one) needs its own build folder, e.g. WHOUSH_DIST_DIR=.next-inspect.
const distDir=process.env.WHOUSH_DIST_DIR?.match(/^\.next-[a-z0-9-]+$/)?process.env.WHOUSH_DIST_DIR:undefined;
/**
 * Qooe One is served under a path on qooe.ai: "/one" (QOOE_ONE_BASE_PATH at build time), empty for `next dev`. Next prefixes its own links and routing;
 * the shared chat prefixes its API calls and streams with NEXT_PUBLIC_BASE_PATH (lib/qd/base.ts).
 */
const basePath=(process.env.QOOE_ONE_BASE_PATH??"").replace(/\/+$/,"");
// Deploy only (deploy/one/deploy.sh): a self-contained Next server for Qooe One's machine. The server reads and writes its data at run time
// (.media, .qooe-one, set by WHOUSH_MEDIA_DIR and QOOE_ONE_DATA there), so the local stores and build folders are never traced into the bundle.
const standalone=process.env.QOOE_ONE_STANDALONE==="1"?{output:"standalone" as const,
 outputFileTracingExcludes:{"*":[".media/**",".qooe-one/**",".next-*/**",".models-3d-work/**","public/**","evals/**","docs/**","tests/**"]}}:{};
const nextConfig:NextConfig={reactStrictMode:true,...standalone,...(basePath?{basePath}:{}),env:{NEXT_PUBLIC_BASE_PATH:basePath},
 // Qooe One is one chat: the studio, a project and the conversation are the same place (owner, 2026-12-14). Whoush's separate studio page opens the chat.
 async redirects(){return [{source:"/studio",destination:"/",permanent:false}];},...(devOrigins.length?{allowedDevOrigins:devOrigins}:{}),...(distDir?{distDir}:{})};
export default nextConfig;
