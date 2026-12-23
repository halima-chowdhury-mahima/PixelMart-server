
import { Request, Response } from "express";
import OpenAI from "openai";
import Product from "../products/product.model.js";

export const getAIRecommendations = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { preferences } = req.body as { preferences?: string };

    if (
      typeof preferences !== "string" ||
      !preferences.trim() ||
      preferences.trim().length > 500
    ) {
      res.status(400).json({
        success: false,
        message: "Please provide your product preferences (maximum 500 characters).",
      });
      return;
    }

    const apiKey = process.env.AI_API_KEY;

    if (!apiKey) {
      res.status(503).json({
        success: false,
        message: "AI recommendation service is not configured.",
      });
      return;
    }

    // Fetch only approved products.
    const products = await Product.find({ status: "Approved" })
      .select(
        "_id name slug description category price images totalSales averageRating totalReviews tags"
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

    const openai = new OpenAI({
      apiKey,
    });

    // Send only public product information to AI.
    const productCatalog = products.map((product) => ({
      id: product._id.toString(),
      name: product.name,
      description: product.description,
      category: product.category,
      price: product.price,
      rating: product.averageRating,
      totalReviews: product.totalReviews,
      tags: product.tags,
      totalSales: product.totalSales,
    }));

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: {
        type: "json_object",
      },
      messages: [
        {
          role: "system",
          content: `
You are PixelMart's AI product recommendation assistant.

Your task is to recommend digital products based on buyer preferences.

Rules:
1. Recommend ONLY products from the supplied catalog.
2. Never invent product IDs or product information.
3. Recommend a maximum of 5 relevant products.
4. Consider category, tags, description, price and rating.
5. Give a short, helpful reason for each recommendation.
6. If no product matches, return an empty recommendations array.
7. Return valid JSON in this exact format:
{
  "recommendations": [
    {
      "productId": "existing catalog product ID",
      "reason": "Short recommendation reason"
    }
  ]
}
          `,
        },
        {
          role: "user",
          content: `
Buyer preferences:
${preferences.trim()}

Available product catalog:
${JSON.stringify(productCatalog)}
          `,
        },
      ],
      temperature: 0.3,
    });

    const content = response.choices[0]?.message?.content;

    if (!content) {
      res.status(502).json({
        success: false,
        message: "AI could not generate recommendations.",
      });
      return;
    }

    const aiResult = JSON.parse(content) as {
      recommendations?: {
        productId: string;
        reason: string;
      }[];
    };

    // Validate every AI-selected ID against the actual database results.
    const productMap = new Map(
      products.map((product) => [product._id.toString(), product])
    );

    const recommendations = (
      Array.isArray(aiResult.recommendations)
        ? aiResult.recommendations
        : []
    )
      .filter(
        (item) =>
          typeof item.productId === "string" &&
          typeof item.reason === "string" &&
          productMap.has(item.productId)
      )
      .slice(0, 5)
      .map((item) => ({
        product: productMap.get(item.productId),
        reason: item.reason,
      }));

    res.status(200).json({
      success: true,
      message: "AI recommendations generated successfully.",
      data: recommendations,
    });
  } catch (error) {
    console.error("AI Recommendation Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to generate product recommendations.",
    });
  }
};
