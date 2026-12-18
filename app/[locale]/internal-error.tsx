"use client";

import { log } from "@acdh-oeaw/lib";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect } from "react";

import { Image } from "@/components/image";
import { Link } from "@/components/link";
import { MainContent } from "@/components/ui/main-content";
import { withBasePath } from "@/config/base-path";

interface InternalErrorProps {
	error: Error & { digest?: string };
	reset: () => void;
}

const outlineButtonClassName =
	"inline-flex min-h-12 w-52 items-center justify-center border border-stroke-strong px-4 py-2.5 text-small font-strong uppercase tracking-widest text-text-strong outline-transparent transition hover:bg-fill-weaker focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

/** `React.lazy` requires default export. */
// eslint-disable-next-line import-x/no-default-export
export default function InternalError(props: Readonly<InternalErrorProps>): ReactNode {
	const { error } = props;

	const t = useTranslations("Error");

	useEffect(() => {
		log.error(error);
	}, [error]);

	return (
		<MainContent className="layout-grid bg-fill-weaker">
			<section className="mx-auto flex max-w-3xl flex-col items-center gap-y-8 py-16 text-center xs:py-24">
				<Image
					alt=""
					height={234}
					priority={true}
					src={withBasePath("/images/404_image.png")}
					width={300}
				/>

				<div className="flex flex-col gap-y-4">
					<h1 className="font-heading text-display font-strong text-balance text-text-strong">
						{t("title")}
					</h1>
					<p className="max-w-xl text-balance text-text-weak">{t("description")}</p>
					<p className="text-balance text-text-weak">{t("apology")}</p>
				</div>

				{/*
				 * In production next.js hides the message of a server error and only sends its digest,
				 * which can be looked up in the server log
				 */}
				{/*
				 * The border is on a wrapper, because the global `details` rules of arche.css remove the
				 * border of the last one and paint an open summary dark blue
				 */}
				{(error.message || error.digest) && (
					<div className="w-full overflow-hidden rounded-lg border border-stroke-weak text-left">
						<details className="group">
							<summary className="cursor-pointer px-6 py-4 font-strong text-text-strong group-open:text-white">
								{t("details")}
							</summary>
							<pre className="border-t border-stroke-weak px-6 py-4 text-small wrap-break-word whitespace-pre-wrap text-text-weak">
								{error.message}
								{error.digest ? `\nDigest: ${error.digest}` : ""}
							</pre>
						</details>
					</div>
				)}

				<div className="flex w-full flex-col items-center justify-between gap-6 border-t border-stroke-weak pt-8 sm:flex-row">
					<Image
						alt="Austrian Centre for Digital Humanities and Cultural Heritage"
						height={120}
						src={withBasePath("/images/acdh_logo_with_text.svg")}
						width={300}
					/>

					<div className="flex flex-col items-center gap-3">
						<Link
							className={outlineButtonClassName}
							href="https://www.oeaw.ac.at/acdh/"
							rel="noopener noreferrer"
							target="_blank"
						>
							{t("visit-website")}
						</Link>
						<Link className={outlineButtonClassName} href="mailto:arche@oeaw.ac.at">
							{t("contact-us")}
						</Link>
					</div>
				</div>
			</section>
		</MainContent>
	);
}
