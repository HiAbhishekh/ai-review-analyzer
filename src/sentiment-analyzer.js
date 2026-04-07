import { log } from 'crawlee';

const POSITIVE_WORDS = new Set([
    'great', 'excellent', 'amazing', 'awesome', 'wonderful', 'fantastic', 'perfect',
    'love', 'loved', 'best', 'beautiful', 'friendly', 'delicious', 'outstanding',
    'incredible', 'highly', 'recommend', 'pleasant', 'exceptional', 'superb',
    'clean', 'fresh', 'fast', 'helpful', 'professional', 'enjoy', 'favorite',
    'comfortable', 'cozy', 'welcoming', 'attentive', 'knowledgeable', 'efficient',
    'quality', 'value', 'tasty', 'nice', 'good', 'happy', 'satisfied', 'impressed',
]);

const NEGATIVE_WORDS = new Set([
    'terrible', 'horrible', 'awful', 'worst', 'bad', 'poor', 'rude', 'slow',
    'dirty', 'cold', 'overpriced', 'expensive', 'disappointing', 'disappointed',
    'mediocre', 'avoid', 'never', 'waste', 'unhelpful', 'unprofessional',
    'stale', 'bland', 'soggy', 'undercooked', 'overcooked', 'burnt', 'raw',
    'noisy', 'crowded', 'uncomfortable', 'unfriendly', 'ignored', 'forgotten',
    'incorrect', 'wrong', 'missing', 'broken', 'gross', 'disgusting', 'inedible',
]);

const THEME_PATTERNS = {
    'Food Quality': ['food', 'dish', 'meal', 'taste', 'flavor', 'menu', 'cook', 'fresh', 'delicious', 'portion'],
    'Service': ['service', 'staff', 'server', 'waiter', 'waitress', 'bartender', 'friendly', 'rude', 'attentive', 'helpful'],
    'Atmosphere': ['atmosphere', 'ambiance', 'vibe', 'decor', 'interior', 'cozy', 'noisy', 'quiet', 'comfortable', 'setting'],
    'Value / Price': ['price', 'value', 'expensive', 'cheap', 'affordable', 'overpriced', 'worth', 'cost', 'money', 'deal'],
    'Cleanliness': ['clean', 'dirty', 'hygiene', 'sanitary', 'tidy', 'messy', 'spotless', 'filthy'],
    'Wait Time': ['wait', 'slow', 'fast', 'quick', 'long', 'minutes', 'hour', 'prompt', 'reservation'],
    'Location': ['location', 'parking', 'convenient', 'accessible', 'neighborhood', 'walk', 'downtown'],
    'Product Quality': ['quality', 'product', 'material', 'build', 'durable', 'craftsmanship', 'design'],
    'Customer Experience': ['experience', 'visit', 'return', 'recommend', 'again', 'enjoy', 'pleased'],
    'Professionalism': ['professional', 'expert', 'knowledgeable', 'skilled', 'competent', 'thorough'],
};

function analyzeSentimentRuleBased(text) {
    const words = text.toLowerCase().split(/\W+/);
    let posCount = 0;
    let negCount = 0;

    for (const word of words) {
        if (POSITIVE_WORDS.has(word)) posCount++;
        if (NEGATIVE_WORDS.has(word)) negCount++;
    }

    if (posCount > negCount * 1.5) return 'positive';
    if (negCount > posCount * 1.5) return 'negative';
    if (posCount === 0 && negCount === 0) return 'neutral';
    return posCount >= negCount ? 'positive' : 'negative';
}

function extractThemesRuleBased(text) {
    const lowerText = text.toLowerCase();
    const themes = [];

    for (const [theme, keywords] of Object.entries(THEME_PATTERNS)) {
        let score = 0;
        for (const kw of keywords) {
            if (lowerText.includes(kw)) score++;
        }
        if (score >= 2) themes.push(theme);
    }

    return themes.length > 0 ? themes : ['General'];
}

export function analyzeReviewsRuleBased(reviews) {
    const analyzed = reviews.map(review => {
        const sentiment = review.rating
            ? (review.rating >= 4 ? 'positive' : review.rating <= 2 ? 'negative' : 'neutral')
            : analyzeSentimentRuleBased(review.text);
        const themes = extractThemesRuleBased(review.text);
        return { ...review, sentiment, themes };
    });

    const sentimentCounts = { positive: 0, negative: 0, neutral: 0 };
    for (const r of analyzed) sentimentCounts[r.sentiment]++;

    const total = analyzed.length || 1;
    const sentimentBreakdown = {
        positive: Math.round((sentimentCounts.positive / total) * 100),
        negative: Math.round((sentimentCounts.negative / total) * 100),
        neutral: Math.round((sentimentCounts.neutral / total) * 100),
    };

    const themeCounts = {};
    const themePositive = {};
    const themeNegative = {};
    for (const r of analyzed) {
        for (const theme of r.themes) {
            themeCounts[theme] = (themeCounts[theme] || 0) + 1;
            if (r.sentiment === 'positive') themePositive[theme] = (themePositive[theme] || 0) + 1;
            if (r.sentiment === 'negative') themeNegative[theme] = (themeNegative[theme] || 0) + 1;
        }
    }

    const topPositiveThemes = Object.entries(themePositive)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([theme, count]) => ({ theme, mentions: count, percentage: Math.round((count / total) * 100) }));

    const topNegativeThemes = Object.entries(themeNegative)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([theme, count]) => ({ theme, mentions: count, percentage: Math.round((count / total) * 100) }));

    const withResponse = analyzed.filter(r => r.hasOwnerResponse).length;
    const responseRate = Math.round((withResponse / total) * 100);

    const recommendations = generateRecommendations(sentimentBreakdown, topNegativeThemes, responseRate, total);

    const sortedByTime = [...analyzed].reverse();
    const firstHalf = sortedByTime.slice(0, Math.floor(sortedByTime.length / 2));
    const secondHalf = sortedByTime.slice(Math.floor(sortedByTime.length / 2));

    const firstHalfPositive = firstHalf.filter(r => r.sentiment === 'positive').length / (firstHalf.length || 1);
    const secondHalfPositive = secondHalf.filter(r => r.sentiment === 'positive').length / (secondHalf.length || 1);

    let sentimentTrend = 'Stable';
    if (firstHalfPositive - secondHalfPositive > 0.15) sentimentTrend = 'Improving';
    else if (secondHalfPositive - firstHalfPositive > 0.15) sentimentTrend = 'Declining';

    return {
        analyzedReviews: analyzed,
        sentimentBreakdown,
        topPositiveThemes,
        topNegativeThemes,
        responseRate,
        sentimentTrend,
        recommendations,
    };
}

function generateRecommendations(sentiment, negThemes, responseRate, totalReviews) {
    const recs = [];

    if (sentiment.negative > 25) {
        const topIssue = negThemes[0];
        recs.push({
            priority: 'High',
            area: topIssue?.theme || 'Customer Satisfaction',
            recommendation: topIssue
                ? `${sentiment.negative}% of reviews are negative. Top complaint: "${topIssue.theme}" (${topIssue.mentions} mentions). Address this first.`
                : `${sentiment.negative}% of reviews are negative. Review common complaints and create an action plan.`,
        });
    }

    if (responseRate < 30) {
        recs.push({
            priority: 'High',
            area: 'Review Response',
            recommendation: `Only ${responseRate}% of reviews get owner responses. Aim for 80%+. Responding shows you care and helps SEO.`,
        });
    }

    for (const theme of negThemes.slice(0, 3)) {
        if (theme.percentage >= 15) {
            recs.push({
                priority: theme.percentage >= 25 ? 'High' : 'Medium',
                area: theme.theme,
                recommendation: `${theme.percentage}% of reviews mention "${theme.theme}" negatively (${theme.mentions} reviews). Investigate and address root cause.`,
            });
        }
    }

    if (sentiment.positive > 70 && totalReviews < 50) {
        recs.push({
            priority: 'Medium',
            area: 'Review Volume',
            recommendation: `Strong ${sentiment.positive}% positive sentiment but only ${totalReviews} reviews. Actively ask happy customers to leave reviews.`,
        });
    }

    if (recs.length === 0) {
        recs.push({
            priority: 'Low',
            area: 'Maintenance',
            recommendation: 'Reviews look healthy. Continue monitoring and responding to maintain reputation.',
        });
    }

    return recs;
}
