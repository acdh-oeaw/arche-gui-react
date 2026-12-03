import { getFooterSearchForm } from "@/e2e/lib/fixtures/search-page";
import { getPathname } from "@/e2e/lib/get-pathname";
import { expect, test } from "@/e2e/lib/test";
import { type IntlLocale, locales } from "@/lib/i18n/locales";

/**
 * These tests need the static content pages and their semantic search index on disk, i.e. a run of
 * `/api/static-content` before (see `lib/api/StaticContentSemanticSearch.ts`).
 */

/** Appears on 13 of 14 static content pages in both languages. */
const commonTerm = "arche";

/** Matches nothing, in any language. */
const unknownTerm = "zzqqxx";

/** Questions the semantic search answers with the passages about the (free) deposition costs. */
const costQuestions: Record<IntlLocale, { question: string; answer: string }> = {
	"en-GB": { question: "How much does it cost to deposit data?", answer: "free of charge" },
	"de-AT": { question: "Was kostet die Archivierung meiner Daten?", answer: "kostenlos" },
};

/** Questions unrelated to arche, which the semantic search must not answer with anything. */
const offTopicQuestions: Record<IntlLocale, string> = {
	"en-GB": "best pizza in Vienna",
	"de-AT": "Bestes Schnitzel in Wien",
};

/**
 * Only occurs in the bibliography of the preservation policy, which the semantic index leaves out -
 * so only the word search finds it, which then marks the literal match.
 */
const wordSearchTerm = "11.11.2020";

test.describe("search page", () => {
	test("should have document title", async ({ createSearchPage }) => {
		for (const locale of locales) {
			const { i18n, searchPage } = await createSearchPage(locale);
			await searchPage.goto();

			await expect(searchPage.page).toHaveTitle(
				[i18n.t("SearchPage.meta.title"), i18n.messages.metadata.title].join(" | "),
			);
		}
	});

	test("should have a title and an introduction", async ({ createSearchPage }) => {
		for (const locale of locales) {
			const { i18n, searchPage } = await createSearchPage(locale);
			await searchPage.goto();

			await expect(searchPage.title).toHaveText(i18n.t("SearchPage.title"));
			await expect(searchPage.mainContent).toContainText(i18n.t("StaticContentAssistant.intro"));
		}
	});

	test("should prompt for a search term when the query is empty", async ({ createSearchPage }) => {
		for (const locale of locales) {
			const { i18n, searchPage } = await createSearchPage(locale);
			await searchPage.goto();

			await expect(searchPage.mainContent).toContainText(i18n.t("SearchPage.empty-query"));
			await expect(searchPage.results).toHaveCount(0);
		}
	});

	test("should offer the example questions as searches", async ({ createSearchPage }) => {
		for (const locale of locales) {
			const { i18n, searchPage } = await createSearchPage(locale);
			await searchPage.goto();

			const examples = [
				i18n.t("StaticContentAssistant.example-1"),
				i18n.t("StaticContentAssistant.example-2"),
				i18n.t("StaticContentAssistant.example-3"),
			];
			await expect(searchPage.exampleLinks).toHaveText(examples);

			for (const [index, example] of examples.entries()) {
				await expect(searchPage.exampleLinks.nth(index)).toHaveAttribute(
					"href",
					`${searchPage.url}?${String(new URLSearchParams({ q: example }))}`,
				);
			}

			await searchPage.exampleLinks.first().click();
			await expect(searchPage.searchInput).toHaveValue(examples[0]!);
			await expect(searchPage.results.first()).toBeVisible();
		}
	});

	test("should find passages by meaning", async ({ createSearchPage }) => {
		for (const locale of locales) {
			const { i18n, searchPage } = await createSearchPage(locale);
			const { question, answer } = costQuestions[locale];
			await searchPage.goto(question);

			await expect(searchPage.results.first()).toContainText(answer);
			await expect(searchPage.mainContent).toContainText(
				i18n.t("SearchPage.results-count", {
					count: await searchPage.results.count(),
					query: question,
				}),
			);
			/** Marks are only used for the literal matches of the word search. */
			await expect(searchPage.highlights).toHaveCount(0);
		}
	});

	test("should link to the section of the matching page", async ({ createSearchPage }) => {
		for (const locale of locales) {
			const { searchPage } = await createSearchPage(locale);
			await searchPage.goto(costQuestions[locale].question);

			const pagesAboutCosts = ["/deposition-process", "/faq"].map((pathname) => {
				return getPathname({ href: { pathname }, locale });
			});
			const href = await searchPage.resultLinks.first().getAttribute("href");
			const [pathname, section] = (href ?? "").split("#");

			expect(pagesAboutCosts).toContain(pathname);
			expect(section).toBeTruthy();

			/* A request is enough to check the page exists, rendering it fully is slow in development. */
			const response = await searchPage.page.request.get(pathname!);
			expect(response.status()).toBe(200);
		}
	});

	test("should answer from the pages of the current locale", async ({ createSearchPage }) => {
		for (const locale of locales) {
			const { i18n, searchPage } = await createSearchPage(locale);
			await searchPage.goto(costQuestions[locale].question);

			const pageTitles = Object.values(i18n.messages.StaticPages.items).map((item) => {
				return item.title;
			});
			await expect(searchPage.resultLinks.first()).toBeVisible();

			for (const title of await searchPage.resultLinks.allTextContents()) {
				expect(pageTitles).toContain(title);
			}
		}
	});

	test("should prefill the search field with the current query", async ({ createSearchPage }) => {
		const { searchPage } = await createSearchPage("en-GB");
		await searchPage.goto(commonTerm);

		await expect(searchPage.searchInput).toHaveValue(commonTerm);
	});

	test("should report when nothing matches", async ({ createSearchPage }) => {
		for (const locale of locales) {
			const { i18n, searchPage } = await createSearchPage(locale);
			await searchPage.goto(unknownTerm);

			await expect(searchPage.mainContent).toContainText(
				i18n.t("SearchPage.no-results", { query: unknownTerm }),
			);
			await expect(searchPage.results).toHaveCount(0);
		}
	});

	test("should not answer questions unrelated to arche", async ({ createSearchPage }) => {
		for (const locale of locales) {
			const { i18n, searchPage } = await createSearchPage(locale);
			const question = offTopicQuestions[locale];
			await searchPage.goto(question);

			await expect(searchPage.mainContent).toContainText(
				i18n.t("SearchPage.no-results", { query: question }),
			);
			await expect(searchPage.results).toHaveCount(0);
		}
	});

	test("should fall back to the word search and mark the literal matches", async ({
		createSearchPage,
	}) => {
		for (const locale of locales) {
			const { i18n, searchPage } = await createSearchPage(locale);
			await searchPage.goto(wordSearchTerm);

			await expect(searchPage.mainContent).toContainText(i18n.t("SearchPage.text-search-notice"));
			await expect(searchPage.results.first()).toBeVisible();
			await expect(searchPage.highlights.first()).toHaveText(wordSearchTerm);
		}
	});
});

test.describe("footer search", () => {
	test("should submit to the localised search route", async ({
		createIndexPage,
		createSearchPage,
	}) => {
		for (const locale of locales) {
			const { indexPage } = await createIndexPage(locale);
			const { searchPage } = await createSearchPage(locale);
			await indexPage.goto();

			const form = getFooterSearchForm(indexPage.page);
			await form.getByRole("searchbox").fill(commonTerm);
			await form.getByRole("searchbox").press("Enter");

			await expect(indexPage.page).toHaveURL(`${searchPage.url}?q=${commonTerm}`);
			await expect(searchPage.resultLinks.first()).toBeVisible();
		}
	});

	test("should keep the id the arche stylesheet hooks into", async ({ createIndexPage }) => {
		const { indexPage } = await createIndexPage("en-GB");
		await indexPage.goto();

		/**
		 * `#search-block-form .input-group` draws the border and rounded corners around the field and
		 * its button, so dropping the id silently changes the footer's appearance.
		 */
		await expect(getFooterSearchForm(indexPage.page)).toHaveCount(1);
	});

	test("should not change where the hero search submits", async ({ createIndexPage }) => {
		for (const locale of locales) {
			const { indexPage } = await createIndexPage(locale);
			await indexPage.goto();

			const heroSearch = indexPage.page.locator("#hero-smart-search");
			await heroSearch.fill(commonTerm);
			await heroSearch.press("Enter");

			await expect(indexPage.page).toHaveURL(
				`${getPathname({ href: { pathname: "/discover" }, locale })}?q=${commonTerm}`,
			);
		}
	});
});
