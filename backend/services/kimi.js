// ============================
// KIMI K2 SERVICE
// ============================

const OpenAI = require("openai");

const client = new OpenAI({
  apiKey: process.env.NVIDIA_API_KEY,
  baseURL: "https://integrate.api.nvidia.com/v1"
});

// ============================
// RUN PROMPT
// ============================
async function runPrompt(messages) {
  try {
    const completion = await client.chat.completions.create({
      model: "moonshotai/kimi-k2-instruct",
      messages: messages,
      temperature: 0.6,
      top_p: 0.9,
      max_tokens: 1024,
      stream: false
    });

    const text = completion.choices[0]?.message?.content || "";

    // 🔥 PARSE JSON SAFELY
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      console.error("JSON Parse Error:", text);

      parsed = {
        intent: "chat",
        rules: [],
        reply: text || "Sorry, I couldn't understand."
      };
    }

    return parsed;

  } catch (err) {
    console.error("Kimi Error:", err.message);

    return {
      intent: "chat",
      rules: [],
      reply: "AI service unavailable"
    };
  }
}

module.exports = {
  runPrompt
};