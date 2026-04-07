# AI Review Analyzer - Reputation Intelligence

Scrape Google Maps reviews for any business, then analyze them with AI (or rule-based fallback) to extract sentiment, key themes, trends, and generate actionable recommendations.

**Turn raw reviews into business intelligence in minutes.**

## What you get

| Analysis | Description |
|----------|-------------|
| Sentiment breakdown | % positive, negative, neutral |
| Top positive themes | What customers love most (with quotes) |
| Top negative themes | What customers complain about most |
| Sentiment trend | Is reputation improving, stable, or declining? |
| Owner response rate | How often the business replies to reviews |
| Actionable recommendations | Specific steps to improve, prioritized by impact |
| Competitive insights | How business compares to typical competitors (AI mode) |
| Executive summary | 3-4 sentence overview for business owners (AI mode) |
| Individual review sentiment | Each review tagged with sentiment and themes |

## Who is this for?

- **Business owners** — Understand what customers really think, not just star ratings
- **Marketing agencies** — Monitor client reputation and prove your impact
- **Investors** — Due diligence on businesses via customer sentiment
- **Franchise operators** — Compare performance across locations
- **Competitive analysts** — Understand competitor strengths and weaknesses

## Two analysis modes

### AI-Powered (with OpenAI API key)
Provide your OpenAI API key for deep, nuanced analysis:
- Contextual sentiment understanding (sarcasm, mixed reviews)
- Specific theme extraction with example quotes
- Competitive positioning insights
- Executive summary for stakeholders
- Individual review classification

### Rule-Based (no API key needed)
Works without any API key using keyword-based analysis:
- Sentiment classification based on word patterns
- Theme detection via keyword matching
- Response rate tracking
- Trend analysis
- Automated recommendations

## Input

| Parameter | Description | Default |
|-----------|-------------|---------|
| `businessUrls` | Google Maps URLs or search queries | Required |
| `maxReviewsPerBusiness` | Max reviews to scrape per business | 50 |
| `openaiApiKey` | OpenAI API key (optional) | None (uses rule-based) |
| `aiModel` | OpenAI model to use | gpt-4o-mini |
| `includeReviewDetails` | Include each individual review in output | true |

## Example output

```json
{
    "businessName": "Blue Bottle Coffee",
    "overallRating": 4.3,
    "totalReviewsAnalyzed": 48,
    "sentimentBreakdown": {
        "positive": 72,
        "negative": 15,
        "neutral": 13
    },
    "topPositiveThemes": [
        {"theme": "Coffee Quality", "mentions": 28, "exampleQuote": "Best pour-over I've ever had"},
        {"theme": "Atmosphere", "mentions": 15, "exampleQuote": "Beautiful minimalist space"}
    ],
    "topNegativeThemes": [
        {"theme": "Wait Time", "mentions": 8, "exampleQuote": "Waited 20 minutes for a simple latte"},
        {"theme": "Price", "mentions": 6, "exampleQuote": "Great coffee but $7 for a latte is steep"}
    ],
    "sentimentTrend": "Stable",
    "responseRate": 23,
    "recommendations": [
        {
            "priority": "High",
            "area": "Review Response",
            "recommendation": "Only 23% of reviews get owner responses. Aim for 80%+."
        },
        {
            "priority": "Medium",
            "area": "Wait Time",
            "recommendation": "17% of reviews mention slow service. Consider optimizing workflow."
        }
    ],
    "competitiveInsights": "Blue Bottle excels in coffee quality and ambiance, ranking above most specialty coffee shops. However, wait times and pricing are mentioned more negatively than competitors like Stumptown or Verve.",
    "analysisMethod": "AI (gpt-4o-mini)"
}
```

## How it works

1. **Scrape** — Opens Google Maps in a browser, navigates to reviews, scrolls to load them, and extracts every review with rating, text, date, and owner response
2. **Analyze** — Processes all reviews through AI or rule-based engine to extract patterns
3. **Report** — Generates structured intelligence with actionable recommendations

## Tips

1. **Use Google Maps URLs** — Copy the URL directly from Google Maps for best results
2. **Start with 50 reviews** — Good balance of speed and accuracy
3. **Use gpt-4o-mini** — Cheapest OpenAI model, works great for review analysis (~$0.01 per business)
4. **Compare competitors** — Analyze multiple businesses in the same category

## Pricing

Pay-per-result. Costs depend on number of businesses and reviews scraped. OpenAI API costs are separate (typically <$0.01 per business with gpt-4o-mini).
