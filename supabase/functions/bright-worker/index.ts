import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

interface ReqPayload {
  message?: string;
}

console.info("bright-worker started");

export default {
  fetch: withSupabase(
    { auth: "user" },
    async (req, ctx) => {
      try {
        const userId = ctx.userClaims?.sub;
        const userEmail = ctx.userClaims?.email;

        console.info("Authenticated user:", {
          userId,
          userEmail,
        });

        const body: ReqPayload = await req.json();
        const message = body.message?.trim();

        if (!message) {
          return Response.json(
            {
              success: false,
              error: "Message is required",
            },
            { status: 400 }
          );
        }

        const groqApiKey = Deno.env.get("GROQ_API_KEY");

        if (!groqApiKey) {
          console.error("GROQ_API_KEY is missing");
          return Response.json(
            {
              success: false,
              error: "GROQ_API_KEY is not configured",
            },
            { status: 500 }
          );
        }

        console.info("Sending request to Groq...");

        const groqResponse = await fetch(
          "https://api.groq.com/openai/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${groqApiKey}`,
            },
            body: JSON.stringify({
              model: "openai/gpt-oss-120b",
              messages: [
                {
                  role: "system",
                  content:
                    "You are Edvisa AI, a helpful and professional AI assistant. Give clear, accurate and useful answers.",
                },
                {
                  role: "user",
                  content: message,
                },
              ],
              temperature: 0.7,
            }),
          }
        );

        const groqData = await groqResponse.json();

        if (!groqResponse.ok) {
          console.error("Groq API error:", groqData);
          return Response.json(
            {
              success: false,
              error: "Groq API request failed",
              details: groqData,
            },
            { status: groqResponse.status }
          );
        }

        const answer =
          groqData.choices?.[0]?.message?.content ??
          "Sorry, I could not generate a response.";

        console.info("Groq response received successfully");

        return Response.json({
          success: true,
          user: {
            id: userId,
            email: userEmail,
          },
          answer: answer,
        });
      } catch (error) {
        console.error("bright-worker error:", error);
        return Response.json(
          {
            success: false,
            error: "Internal server error",
          },
          { status: 500 }
        );
      }
    }
  ),
};
