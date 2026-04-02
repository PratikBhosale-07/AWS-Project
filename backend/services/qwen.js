// ============================
// 👁️ QWEN IMAGE SERVICE
// ============================

const axios = require("axios");

const API_URL = "https://integrate.api.nvidia.com/v1/chat/completions";

async function detectProduct(imageBase64) {
  try {
    const response = await axios.post(
      API_URL,
      {
        model: "qwen/qwen3.5-397b-a17b",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Identify the product name clearly. Return only product name."
              },
              {
                type: "image_url",
                image_url: {
                  url: imageBase64
                }
              }
            ]
          }
        ],
        max_tokens: 200,
        temperature: 0.2
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.NVIDIA_API_KEY}`,
          "Content-Type": "application/json"
        }
      }
    );

    const result = response.data?.choices?.[0]?.message?.content;

    return result?.trim() || "Unknown product";

  } catch (err) {
    console.error("Qwen Error:", err.message);
    return "Unknown product";
  }
}

module.exports = {
  detectProduct
};