import { PlaywrightCrawler, log } from 'crawlee';

async function tryText(page, selectors) {
    for (const sel of selectors) {
        try {
            const el = await page.$(sel);
            if (el) {
                const text = await el.textContent();
                if (text?.trim()) return text.trim();
            }
        } catch { /* selector not found */ }
    }
    return '';
}

export async function scrapeReviews({ businessUrls, maxReviewsPerBusiness, proxyConfiguration }) {
    const allResults = [];

    const crawler = new PlaywrightCrawler({
        maxRequestsPerCrawl: businessUrls.length,
        maxConcurrency: 1,
        headless: true,
        launchContext: {
            launchOptions: {
                args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
            },
        },
        proxyConfiguration,
        navigationTimeoutSecs: 30,
        requestHandlerTimeoutSecs: 180,

        async requestHandler({ page, request }) {
            log.info(`Scraping reviews: ${request.url.substring(0, 80)}...`);

            try {
                await page.click('form button:first-child', { timeout: 4000 });
                await page.waitForTimeout(1000);
            } catch { /* no consent dialog */ }

            try {
                await page.waitForSelector('h1', { timeout: 15000 });
            } catch {
                log.warning('Could not load business page');
                return;
            }

            const businessName = await tryText(page, ['div[role="main"] h1', 'h1']);

            let overallRating = null;
            try {
                const ratingText = await tryText(page, ['div.fontDisplayLarge', 'span.fontDisplayLarge']);
                if (ratingText) overallRating = parseFloat(ratingText);
            } catch { /* no rating */ }

            let totalReviewCount = 0;
            try {
                const spans = await page.$$('div[role="main"] span, div[role="main"] button span');
                for (const span of spans) {
                    const text = await span.textContent().catch(() => '');
                    const match = text.match(/\(?([\d,]+)\)?\s*review/i) || text.match(/^\(([\d,]+)\)$/);
                    if (match) {
                        totalReviewCount = parseInt(match[1].replace(/,/g, ''), 10);
                        break;
                    }
                }
            } catch { /* no review count */ }

            const reviews = [];

            try {
                const reviewsTab = await page.$('button[aria-label*="Reviews"], button[aria-label*="reviews"]');
                if (reviewsTab) {
                    await reviewsTab.click();
                    await page.waitForTimeout(2000);
                }
            } catch { /* reviews tab not found */ }

            try {
                await page.waitForSelector('[data-review-id], div[class*="review"]', { timeout: 10000 });
            } catch {
                log.info(`No individual reviews found for: ${businessName}`);
                allResults.push({
                    businessName: businessName || 'Unknown',
                    businessUrl: request.url,
                    overallRating,
                    totalReviewCount,
                    reviews: [],
                });
                return;
            }

            let lastCount = 0;
            let scrollAttempts = 0;
            const maxScrolls = Math.ceil(maxReviewsPerBusiness / 10) + 5;

            while (scrollAttempts < maxScrolls) {
                const reviewEls = await page.$$('[data-review-id], div[class*="fontBodyMedium"][tabindex="-1"]');
                if (reviewEls.length >= maxReviewsPerBusiness || reviewEls.length === lastCount) {
                    scrollAttempts++;
                    if (scrollAttempts > 3 && reviewEls.length === lastCount) break;
                } else {
                    scrollAttempts = 0;
                }
                lastCount = reviewEls.length;

                await page.evaluate(() => {
                    const scrollable = document.querySelector('div[role="main"]')
                        || document.querySelector('.m6QErb.DxyBCb');
                    if (scrollable) scrollable.scrollTop = scrollable.scrollHeight;
                });
                await page.waitForTimeout(1500);
            }

            const reviewElements = await page.$$('[data-review-id]');
            log.info(`Found ${reviewElements.length} review elements for ${businessName}`);

            for (const el of reviewElements.slice(0, maxReviewsPerBusiness)) {
                try {
                    const expandBtn = await el.$('button[aria-label="See more"], button[jsaction*="expand"]');
                    if (expandBtn) {
                        await expandBtn.click().catch(() => {});
                        await page.waitForTimeout(300);
                    }

                    const reviewData = await el.evaluate((node) => {
                        const authorEl = node.querySelector('[class*="fontTitleSmall"], .d4r55');
                        const textEl = node.querySelector('[class*="wiI7pd"], .MyEned');
                        const ratingEl = node.querySelector('[role="img"][aria-label*="star"]');
                        const timeEl = node.querySelector('[class*="rsqaWe"], .DU9Pgb');
                        const responseEl = node.querySelector('[class*="CDe7pd"]');

                        const ratingLabel = ratingEl?.getAttribute('aria-label') || '';
                        const ratingMatch = ratingLabel.match(/([\d.]+)/);

                        return {
                            author: authorEl?.textContent?.trim() || 'Anonymous',
                            text: textEl?.textContent?.trim() || '',
                            rating: ratingMatch ? parseFloat(ratingMatch[1]) : null,
                            relativeTime: timeEl?.textContent?.trim() || '',
                            hasOwnerResponse: !!responseEl,
                            ownerResponse: responseEl?.textContent?.trim() || null,
                        };
                    });

                    if (reviewData.text || reviewData.rating) {
                        reviews.push(reviewData);
                    }
                } catch {
                    /* skip malformed review */
                }
            }

            log.info(`Extracted ${reviews.length} reviews for ${businessName}`);

            allResults.push({
                businessName: businessName || 'Unknown',
                businessUrl: request.url,
                overallRating,
                totalReviewCount,
                reviews,
            });
        },

        failedRequestHandler({ request }) {
            log.warning(`Failed to scrape: ${request.url.substring(0, 80)}`);
        },
    });

    await crawler.run(businessUrls.map(url => ({ url })));
    return allResults;
}
