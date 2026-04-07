import OpenAI from 'openai';
import { log } from 'crawlee';

export async function analyzeReviewsWithAI(reviews, businessName, apiKey, model = 'gpt-4o-mini') {
    const openai = new OpenAI({ apiKey });

    const reviewTexts = reviews
        .filter(r => r.text && r.text.length > 10)
        .slice(0, 80)
        .map((r, i) => `[Review ${i + 1}] Rating: ${r.rating ?? 'N/A'}/5 | "${r.text}" | Owner replied: ${r.hasOwnerResponse ? 'Yes' : 'No'}`)
        .join('\n');

    if (!reviewTexts) {
        log.warning(`No review texts to analyze for ${businessName}`);
        return null;
    }

    const prompt = `You are a business reputation analyst. Analyze these ${reviews.length} Google Maps reviews for "${businessName}".

REVIEWS:
${reviewTexts}

Respond in this exact JSON format (no markdown, no code fences, just raw JSON):
{
  "sentimentBreakdown": {
    "positive": <percentage 0-100>,
    "negative": <percentage 0-100>,
    "neutral": <percentage 0-100>
  },
  "topPositiveThemes": [
    {"theme": "<theme name>", "mentions": <count>, "exampleQuote": "<short quote from a review>"}
  ],
  "topNegativeThemes": [
    {"theme": "<theme name>", "mentions": <count>, "exampleQuote": "<short quote from a review>"}
  ],
  "sentimentTrend": "<Improving|Stable|Declining> based on newer vs older reviews",
  "responseRate": <percentage of reviews with owner responses>,
  "recommendations": [
    {"priority": "High|Medium|Low", "area": "<area>", "recommendation": "<specific actionable advice>"}
  ],
  "competitiveInsights": "<2-3 sentence summary of what this business does well vs poorly compared to typical competitors in this category>",
  "executiveSummary": "<3-4 sentence summary a business owner would want to read>"
}

Rules:
- Return up to 5 positive themes and 5 negative themes, sorted by frequency
- Recommendations should be specific and actionable (not generic)
- Percentages must add up to 100
- Focus on patterns, not individual reviews`;

    try {
        log.info(`Calling OpenAI ${model} for ${businessName} (${reviews.length} reviews)...`);

        const response = await openai.chat.completions.create({
            model,
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.3,
            max_tokens: 2000,
        });

        const content = response.choices[0]?.message?.content?.trim();
        if (!content) return null;

        const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        const analysis = JSON.parse(cleaned);

        log.info(`AI analysis complete for ${businessName}`);
        return analysis;
    } catch (err) {
        log.warning(`AI analysis failed for ${businessName}: ${err.message}`);
        return null;
    }
}

export async function analyzeIndividualSentiment(reviews, apiKey, model = 'gpt-4o-mini') {
    if (!apiKey || reviews.length === 0) return reviews;

    const openai = new OpenAI({ apiKey });
    const batchSize = 20;
    const analyzed = [];

    for (let i = 0; i < reviews.length; i += batchSize) {
        const batch = reviews.slice(i, i + batchSize);
        const batchTexts = batch
            .map((r, idx) => `[${idx}] Rating:${r.rating ?? '?'} "${r.text?.substring(0, 200) || 'No text'}"`)
            .join('\n');

        try {
            const response = await openai.chat.completions.create({
                model,
                messages: [{
                    role: 'user',
                    content: `Classify each review's sentiment (positive/negative/neutral) and extract 1-2 key themes. Return JSON array:
[{"index":0,"sentiment":"positive","themes":["Service","Food Quality"]}]

Reviews:
${batchTexts}`,
                }],
                temperature: 0.1,
                max_tokens: 1000,
            });

            const content = response.choices[0]?.message?.content?.trim();
            const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            const sentiments = JSON.parse(cleaned);

            for (const s of sentiments) {
                const review = batch[s.index];
                if (review) {
                    analyzed.push({ ...review, sentiment: s.sentiment, themes: s.themes || [] });
                }
            }
        } catch {
            for (const review of batch) {
                analyzed.push({
                    ...review,
                    sentiment: review.rating >= 4 ? 'positive' : review.rating <= 2 ? 'negative' : 'neutral',
                    themes: ['General'],
                });
            }
        }
    }

    return analyzed;
}
