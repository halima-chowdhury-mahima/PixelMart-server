
import { Request, Response } from "express";
import { GoogleGenAI } from "@google/genai";
import Product from "../products/product.model.js";

interface AIRecommendation {
  productId: string;
  reason: string;
}

interface AIResponse {
  recommendations?: AIRecommendation[];
}

export const getAIRecommendations = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { preferences } = req.body as {
      preferences?: string;
    };

    // Validate buyer preferences
    if (
      typeof preferences !== "string" ||
      !preferences.trim() ||
      preferences.trim().length > 500
    ) {
      res.status(400).json({
        success: false,
        message:
          "Please provide your product preferences (maximum 500 characters).",
      });
      return;
    }

    // Gemini API configuration
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      res.status(503).json({
        success: false,
        message: "AI recommendation service is not configured.",
      });
      return;
    }

    // Fetch only approved products
    const products = await Product.find({
      status: "approved",
    })
      .select(
        "_id title slug shortDescription description category price thumbnail tags totalSales averageRating reviewCount isFeatured"
      )
      .sort({ totalSales: -1 })
      .limit(50)
      .lean();

    if (products.length === 0) {
      res.status(200).json({
        success: true,
        message: "No approved products are currently available.",
        data: [],
      });
      return;
    }

    // Prepare product catalog for Gemini
    const productCatalog = products.map((product) => ({
      id: product._id.toString(),
      title: product.title,
      description:
        product.shortDescription || product.description,
      category: product.category,
      price: product.price,
      rating: product.averageRating,
      reviewCount: product.reviewCount,
      tags: product.tags,
      totalSales: product.totalSales,
    }));

    const ai = new GoogleGenAI({
      apiKey,
    });

    const prompt = `
You are PixelMart's AI product recommendation assistant.

Your task is to recommend digital products based on buyer preferences.

STRICT RULES:
1. Recommend ONLY products from the supplied catalog.
2. Never invent product IDs or product information.
3. Recommend a maximum of 5 products.
4. Consider category, tags, description, price and rating.
5. Give a short and helpful reason for every recommendation.
6. Do not recommend unrelated products.
7. If nothing matches, return an empty recommendations array.
8. Return ONLY valid JSON.

Required JSON format:
{
  "recommendations": [
    {
      "productId": "existing catalog product ID",
      "reason": "Short recommendation reason"
    }
  ]
}

BUYER PREFERENCES:
${preferences.trim()}

AVAILABLE APPROVED PRODUCT CATALOG:
${JSON.stringify(productCatalog)}
`;

    // Generate recommendations using Gemini
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        temperature: 0.3,
        responseMimeType: "application/json",
        maxOutputTokens: 1500,
      },
    });

    const content = response.text;

    if (!content) {
      res.status(502).json({
        success: false,
        message: "AI could not generate recommendations.",
      });
      return;
    }

    // Safely parse AI response
    let aiResult: AIResponse;

    try {
      aiResult = JSON.parse(content) as AIResponse;
    } catch {
      console.error("Gemini returned invalid JSON:", content);

      res.status(502).json({
        success: false,
        message: "AI returned an invalid recommendation response.",
      });
      return;
    }

    if (!Array.isArray(aiResult.recommendations)) {
      res.status(200).json({
        success: true,
        message: "No matching recommendations found.",
        data: [],
      });
      return;
    }

    // Validate recommendation IDs against original catalog
    const validRecommendations = aiResult.recommendations
      .filter(
        (item) =>
          item &&
          typeof item.productId === "string" &&
          typeof item.reason === "string" &&
          productCatalog.some(
            (product) => product.id === item.productId
          )
      )
      .slice(0, 5);

    if (validRecommendations.length === 0) {
      res.status(200).json({
        success: true,
        message: "No matching recommendations found.",
        data: [],
      });
      return;
    }

    // Recheck approval status before returning products
    const approvedProducts = await Product.find({
      _id: {
        $in: validRecommendations.map(
          (item) => item.productId
        ),
      },
      status: "approved",
    })
      .select(
        "_id title slug category price thumbnail averageRating reviewCount"
      )
      .lean();

    const productMap = new Map(
      approvedProducts.map((product) => [
        product._id.toString(),
        product,
      ])
    );

    // Preserve Gemini's recommendation order
    const recommendations = validRecommendations
      .filter((item) => productMap.has(item.productId))
      .map((item) => ({
        product: productMap.get(item.productId),
        reason: item.reason.slice(0, 300),
      }));

    res.status(200).json({
      success: true,
      message: "AI recommendations generated successfully.",
      data: recommendations,
    });
  } catch (error) {
    console.error("Gemini Recommendation Error:", error);

    const apiError = error as {
      status?: number;
      message?: string;
    };

    if (apiError.status === 429) {
      res.status(503).json({
        success: false,
        message:
          "AI service is temporarily unavailable. Please try again later.",
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Failed to generate product recommendations.",
    });
  }
};
