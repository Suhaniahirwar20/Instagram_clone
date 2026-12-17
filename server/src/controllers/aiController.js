import groq from "../config/groq.js";

const DEFAULT_GROQ_MODELS = [
  "llama-3.1-8b-instant",
  "openai/gpt-oss-120b",
  "llama-3.3-70b-versatile",
].filter(Boolean);

const createCompletionWithFallback = async (messages) => {
  let lastError = null;

  for (const model of DEFAULT_GROQ_MODELS) {
    try {
      return await groq.chat.completions.create({
        model,
        messages,
      });
    } catch (error) {
      lastError = error;
      if (error?.status !== 404 && error?.error?.error?.code !== "model_not_found") {
        throw error;
      }
    }
  }

  // Last resort: query Groq's /models endpoint for the first active chat model on this API key
  const available = await groq.models.list();
  const fallbackModel = available?.data?.find(
    (m) => m.active !== false && !/whisper|guard|tts/i.test(m.id),
  )?.id;

  if (fallbackModel) {
    return await groq.chat.completions.create({
      model: fallbackModel,
      messages,
    });
  }

  throw lastError || new Error("No active Groq chat models available for this API key.");
};

export const generateCaption = async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({
        success: false,
        message: "Prompt is required",
      });
    }

    const completion = await createCompletionWithFallback([
      {
        role: "system",
        content:
          "You are an Instagram content creator. Generate one engaging Instagram caption with relevant emojis and 8-12 hashtags. Return only the caption.",
      },
      {
        role: "user",
        content: prompt.trim(),
      },
    ]);

    const caption = completion.choices[0]?.message?.content;

    if (!caption) {
      throw new Error("AI could not generate a caption");
    }

    return res.status(200).json({
      success: true,
      caption,
    });
  } catch (error) {
    console.error("Generate caption error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const rewriteMessage = async (req, res) => {
  try {
    const { message, tone } = req.body;

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "A valid message is required",
      });
    }

    const completion = await createCompletionWithFallback([
      {
        role: "system",
        content: `Rewrite the message in a ${tone || "friendly"} tone. Return only the rewritten message`,
      },
      {
        role: "user",
        content: message.trim(),
      },
    ]);

    const rewrittenMessage = completion.choices[0]?.message?.content;

    if (!rewrittenMessage) {
      throw new Error("AI could not rewrite the message");
    }

    return res.status(200).json({
      success: true,
      message: rewrittenMessage,
    });
  } catch (error) {
    console.error("Rewrite message error:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};