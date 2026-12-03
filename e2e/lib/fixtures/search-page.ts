import type { Locator, Page, Response } from "@playwright/test";

import type { I18n } from "@/e2e/lib/fixtures/i18n";
import { getPathname } from "@/e2e/lib/get-pathname";
import { defaultLocale, type IntlLocale } from "@/lib/i18n/locales";

export class SearchPage {
	readonly page: Page;
	readonly locale: IntlLocale;
	readonly i18n: I18n;
	readonly url: string;
	readonly mainContent: Locator;
	readonly title: Locator;
	/** Search field on the results page itself, not the one in the footer. */
	readonly searchInput: Locator;
	/** The example questions below the search field, each a link to its search. */
	readonly exampleLinks: Locator;
	/** One card per matching passage, headed by the title of its page. */
	readonly results: Locator;
	/** The page title of each result, linking to the passage's section of the page. */
	readonly resultLinks: Locator;
	/** Literal occurrences of the query, only marked in the results of the word search. */
	readonly highlights: Locator;

	constructor(page: Page, locale: IntlLocale = defaultLocale, i18n: I18n) {
		this.page = page;
		this.locale = locale;
		this.i18n = i18n;
		this.url = getPathname({ href: { pathname: "/search" }, locale });
		this.mainContent = page.getByRole("main");
		this.title = this.mainContent.getByRole("heading", { level: 1 });
		this.searchInput = this.mainContent.getByRole("searchbox");
		this.exampleLinks = this.mainContent
			.getByRole("list", { name: i18n.t("StaticContentAssistant.examples-label") })
			.getByRole("link");
		this.results = this.mainContent.getByRole("listitem").filter({
			has: page.getByRole("heading", { level: 2 }),
		});
		this.resultLinks = this.results.getByRole("heading", { level: 2 }).getByRole("link");
		this.highlights = this.mainContent.locator("mark");
	}

	goto(query?: string): Promise<Response | null> {
		const url = query == null ? this.url : `${this.url}?q=${encodeURIComponent(query)}`;

		return this.page.goto(url);
	}
}

/**
 * The static content search form rendered in the footer of every page.
 *
 * Located by id, because `#search-block-form .input-group` in `styles/arche.css` is what gives the
 * field and its button their framed appearance - losing the id silently changes how it looks.
 */
export function getFooterSearchForm(page: Page): Locator {
	return page.locator("#search-block-form");
}
