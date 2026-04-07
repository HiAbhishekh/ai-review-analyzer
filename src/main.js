import { Actor } from 'apify';
import { log } from 'crawlee';
import { scrapeReviews } from './review-scraper.js';
import { analyzeReviewsRuleBased } from './sentiment-analyzer.js';
import { analyzeReviewsWithAI, analyzeIndividualSentiment } from './ai-analyzer.js';

await Actor.main(async () => {
    log.info('AI Review Analyzer — Starting');

    const input = await Actor.getInput() ?? {};
    let {
        businessUrls = [],
        maxReviewsPerBusiness = 50,
        openaiApiKey = null,
        aiModel = 'gpt-4o-mini',
        includeReviewDetails = true,
        proxyConfiguration: proxyConfig,
    } = input;

    if (!businessUrls || businessUrls.length === 0) {
        log.warning('No businessUrls provided — running demo');
        businessUrls = ['https://www.google.com/maps/place/Blue+Bottle+Coffee/@37.7858,-122.4065,17z'];
    }

    const proxyConfiguration = proxyConfig
        ? await Actor.createProxyConfiguration(proxyConfig)
        : undefined;

    const useAI = !!openaiApiKey;
    log.info(`Businesses: ${businessUrls.length} | Max reviews: ${maxReviewsPerBusiness} | AI: ${useAI ? aiModel : 'rule-based (no API key)'}`);

    // --- Phase 1: Scrape Reviews ---
    log.info('=== Phase 1: Scraping Reviews ===');
    const scrapedData = await scrapeReviews({
        businessUrls,
        maxReviewsPerBusiness,
        proxyConfiguration,
    });

    if (scrapedData.length === 0) {
        log.warning('No reviews scraped. Check your URLs and proxy settings.');
        await Actor.setValue('SUMMARY', { message: 'No reviews found', totalBusinesses: 0 });
        return;
    }

    // --- Phase 2: Analyze Reviews ---
    log.info('=== Phase 2: Analyzing Reviews ===');

    const results = [];

    for (const business of scrapedData) {
        log.info(`Analyzing: ${business.businessName} (${business.reviews.length} reviews)`);

        let analysis;
        let analyzedReviews = business.reviews;

        if (useAI && business.reviews.length > 0) {
            const aiAnalysis = await analyzeReviewsWithAI(
                business.reviews,
                business.businessName,
                openaiApiKey,
                aiModel,
            );

            if (aiAnalysis) {
                analyzedReviews = await analyzeIndividualSentiment(
                    business.reviews,
                    openaiApiKey,
                    aiModel,
                );

                analysis = {
                    analyzedReviews,
                    sentimentBreakdown: aiAnalysis.sentimentBreakdown,
                    topPositiveThemes: aiAnalysis.topPositiveThemes,
                    topNegativeThemes: aiAnalysis.topNegativeThemes,
                    responseRate: aiAnalysis.responseRate,
                    sentimentTrend: aiAnalysis.sentimentTrend,
                    recommendations: aiAnalysis.recommendations,
                    competitiveInsights: aiAnalysis.competitiveInsights || null,
                    executiveSummary: aiAnalysis.executiveSummary || null,
                };
            }
        }

        if (!analysis) {
            analysis = analyzeReviewsRuleBased(business.reviews);
        }

        const result = {
            businessName: business.businessName,
            businessUrl: business.businessUrl,
            overallRating: business.overallRating,
            totalReviewCount: business.totalReviewCount,
            totalReviewsAnalyzed: business.reviews.length,
            sentimentBreakdown: analysis.sentimentBreakdown,
            topPositiveThemes: analysis.topPositiveThemes,
            topNegativeThemes: analysis.topNegativeThemes,
            responseRate: analysis.responseRate,
            sentimentTrend: analysis.sentimentTrend,
            recommendations: analysis.recommendations,
            competitiveInsights: analysis.competitiveInsights || null,
            executiveSummary: analysis.executiveSummary || null,
            analysisMethod: useAI ? `AI (${aiModel})` : 'Rule-based',
            scrapedAt: new Date().toISOString(),
        };

        if (includeReviewDetails) {
            result.reviews = analyzedReviews.map(r => ({
                author: r.author,
                rating: r.rating,
                text: r.text,
                sentiment: r.sentiment || null,
                themes: r.themes || [],
                relativeTime: r.relativeTime,
                hasOwnerResponse: r.hasOwnerResponse,
            }));
        }

        results.push(result);
        await Actor.pushData(result);

        log.info(`  Sentiment: ${result.sentimentBreakdown.positive}% positive, ${result.sentimentBreakdown.negative}% negative`);
        log.info(`  Trend: ${result.sentimentTrend} | Response rate: ${result.responseRate}%`);
        log.info(`  Recommendations: ${result.recommendations.length}`);
    }

    // --- Summary ---
    const totalReviews = results.reduce((s, r) => s + r.totalReviewsAnalyzed, 0);

    const summary = {
        totalBusinesses: results.length,
        totalReviewsAnalyzed: totalReviews,
        analysisMethod: useAI ? `AI (${aiModel})` : 'Rule-based',
        businesses: results.map(r => ({
            name: r.businessName,
            rating: r.overallRating,
            reviewsAnalyzed: r.totalReviewsAnalyzed,
            sentiment: r.sentimentBreakdown,
            trend: r.sentimentTrend,
            responseRate: r.responseRate,
            topIssue: r.topNegativeThemes[0]?.theme || 'None',
            topStrength: r.topPositiveThemes[0]?.theme || 'None',
        })),
    };

    await Actor.setValue('SUMMARY', summary);

    log.info('=== RUN COMPLETE ===');
    log.info(`Analyzed ${totalReviews} reviews across ${results.length} businesses`);
    for (const r of results) {
        log.info(`  ${r.businessName}: ${r.overallRating}★ | ${r.sentimentBreakdown.positive}% pos / ${r.sentimentBreakdown.negative}% neg | Trend: ${r.sentimentTrend}`);
    }
});
