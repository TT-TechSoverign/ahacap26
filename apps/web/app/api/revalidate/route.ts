import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import crypto from "crypto";

function safeCompare(a: string, b: string): boolean {
    const bufA = Buffer.from(a, "utf8");
    const bufB = Buffer.from(b, "utf8");
    if (bufA.length === 0 || bufA.length !== bufB.length) {
        return false;
    }
    return crypto.timingSafeEqual(bufA, bufB);
}

function sanitizeRevalidatePath(rawPath: unknown): string {
    return typeof rawPath === "string" &&
        /^\/(?!.*\.\.)[A-Za-z0-9/_[\].-]*$/.test(rawPath) &&
        rawPath.length <= 200
        ? rawPath
        : "/shop";
}

function revalidateSingleEntry(rawPath: unknown, rawType: unknown): string {
    const path = sanitizeRevalidatePath(rawPath);
    const revType = rawType === "layout" ? "layout" : "page";
    revalidatePath(path, revType);
    if (path === "/merchant-feed.xml") {
        revalidatePath("/api/google-feed", "page");
    } else if (path === "/openai-product-feed.json") {
        revalidatePath("/api/openai-feed", "page");
    } else if (path === "/sitemap.xml") {
        revalidatePath("/api/sitemap-xml", "page");
    } else if (path === "/.well-known/ucp" || path === "/.well-known/ucp.json") {
        revalidatePath("/api/ucp", "page");
    } else if (path === "/.well-known/agent-card.json" || path === "/.well-known/agent.json") {
        revalidatePath("/api/agent-card", "page");
    } else if (path === "/.well-known/mcp/server-card.json" || path === "/.well-known/mcp.json") {
        revalidatePath("/api/mcp-server-card", "page");
    } else if (path === "/products.json") {
        revalidatePath("/api/products-json", "page");
    } else if (path === "/product-reviews-feed.xml") {
        revalidatePath("/api/google-reviews-feed", "page");
    }
    return path;
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json().catch(() => ({}));
        const secret = body?.secret;

        const VALID_SECRET = (process.env.REVALIDATE_SECRET || "").trim();
        const incomingSecret = typeof secret === "string" ? secret.trim() : "";
        if (!VALID_SECRET || !incomingSecret || !safeCompare(incomingSecret, VALID_SECRET)) {
            return NextResponse.json({ error: "Invalid token" }, { status: 401 });
        }

        revalidateTag("catalog-products");

        if (Array.isArray(body?.paths) && body.paths.length > 0) {
            const revalidatedPaths: string[] = [];
            for (const entry of body.paths.slice(0, 50)) {
                revalidatedPaths.push(revalidateSingleEntry(entry?.path, entry?.type));
            }
            return NextResponse.json({
                revalidated: true,
                count: revalidatedPaths.length,
                paths: revalidatedPaths,
                now: Date.now(),
            });
        }

        const path = revalidateSingleEntry(body?.path, body?.type);
        return NextResponse.json({ revalidated: true, path, now: Date.now() });
    } catch (err: any) {
        console.error("Revalidation error:", err?.message || err);
        return NextResponse.json({ error: "Failed to revalidate" }, { status: 500 });
    }
}
