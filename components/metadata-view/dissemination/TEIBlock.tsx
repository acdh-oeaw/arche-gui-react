"use client";

import { ChevronDownIcon, ChevronRightIcon } from "@heroicons/react/24/solid";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useState } from "react";

interface TEIBlockProps {
	url: string;
}

/** Documents with more elements start with only their outer levels open, to keep the page fast. */
const MAX_EXPANDED_ELEMENTS = 2000;
const COLLAPSED_OPEN_DEPTH = 2;

type XmlState =
	| { status: "loading" }
	| { status: "error"; message: string }
	/* Not well-formed, shown as plain text */
	| { status: "text"; text: string }
	| { status: "xml"; nodes: Array<ChildNode>; openDepth: number };

function isVisibleNode(node: ChildNode): boolean {
	return node.nodeType !== Node.TEXT_NODE || (node.nodeValue ?? "").trim() !== "";
}

function parseXml(text: string): XmlState {
	const xml = new DOMParser().parseFromString(text, "application/xml");
	if (xml.querySelector("parsererror")) return { status: "text", text };

	const elementCount = xml.getElementsByTagName("*").length;
	return {
		status: "xml",
		nodes: Array.from(xml.childNodes),
		openDepth: elementCount > MAX_EXPANDED_ELEMENTS ? COLLAPSED_OPEN_DEPTH : Infinity,
	};
}

/*
 * The XML is rendered here instead of in an iframe: the built-in XML viewers differ between browsers,
 * follow the dark mode of the system on our white page, and are missing in a sandboxed chrome iframe.
 */
export function TEIBlock({ url }: Readonly<TEIBlockProps>): ReactNode {
	const t = useTranslations("AppContent.metaview");
	const [state, setState] = useState<XmlState>({ status: "loading" });

	useEffect(() => {
		const controller = new AbortController();

		void (async () => {
			try {
				const res = await fetch(url, { signal: controller.signal });
				if (!res.ok) throw new Error(`HTTP ${String(res.status)}`);
				setState(parseXml(await res.text()));
			} catch (e: unknown) {
				if (controller.signal.aborted) return;
				setState({
					status: "error",
					message: e instanceof Error ? e.message : "Failed to load XML",
				});
			}
		})();

		return () => {
			controller.abort();
		};
	}, [url]);

	return (
		<div className="w-full" id="tei-container">
			<h3 className="metadata-view-block-title">{t("tei_document")}</h3>
			<div
				className="xml-viewer max-h-180 overflow-auto rounded-md border border-gray-200 bg-white p-4 font-mono text-sm/6 text-gray-900"
				id="tei-content"
			>
				{state.status === "loading" && (
					<p className="py-8 text-center text-gray-500!">{"Loading XML…"}</p>
				)}
				{state.status === "error" && (
					<p className="py-8 text-center text-red-600!">{state.message}</p>
				)}
				{state.status === "text" && (
					<pre className="wrap-break-word whitespace-pre-wrap">{state.text}</pre>
				)}
				{state.status === "xml" && (
					<XmlNodes depth={0} nodes={state.nodes} openDepth={state.openDepth} />
				)}
			</div>
		</div>
	);
}

interface XmlNodesProps {
	nodes: Array<ChildNode>;
	depth: number;
	openDepth: number;
}

function XmlNodes({ nodes, depth, openDepth }: Readonly<XmlNodesProps>): ReactNode {
	return nodes.filter(isVisibleNode).map((node, index) => {
		/* The parsed document never changes, so the position identifies the node */
		const key = String(index);

		switch (node.nodeType) {
			case Node.ELEMENT_NODE: {
				return (
					<XmlElement key={key} depth={depth} element={node as Element} openDepth={openDepth} />
				);
			}
			case Node.COMMENT_NODE: {
				return (
					<div key={key} className="pl-5 wrap-break-word whitespace-pre-wrap text-green-700">
						{`<!--${node.nodeValue ?? ""}-->`}
					</div>
				);
			}
			case Node.PROCESSING_INSTRUCTION_NODE: {
				return (
					<div key={key} className="pl-5 wrap-break-word text-gray-500">
						{`<?${node.nodeName} ${node.nodeValue ?? ""}?>`}
					</div>
				);
			}
			case Node.TEXT_NODE:
			case Node.CDATA_SECTION_NODE: {
				return (
					<div key={key} className="pl-5 wrap-break-word">
						{node.nodeValue?.trim()}
					</div>
				);
			}
			default: {
				return null;
			}
		}
	});
}

interface XmlElementProps {
	element: Element;
	depth: number;
	openDepth: number;
}

function XmlElement({ element, depth, openDepth }: Readonly<XmlElementProps>): ReactNode {
	const [isOpen, setIsOpen] = useState(depth < openDepth);
	const children = Array.from(element.childNodes).filter(isVisibleNode);
	const isNested = children.some((node) => {
		return node.nodeType !== Node.TEXT_NODE;
	});

	if (!isNested) {
		return (
			<div className="pl-5 wrap-break-word">
				<OpeningTag element={element} isEmpty={children.length === 0} />
				{children.length > 0 && (
					<>
						{element.textContent.trim()}
						<ClosingTag name={element.nodeName} />
					</>
				)}
			</div>
		);
	}

	const Icon = isOpen ? ChevronDownIcon : ChevronRightIcon;

	return (
		<div>
			<div className="relative pl-5 wrap-break-word">
				<button
					aria-expanded={isOpen}
					aria-label={element.nodeName}
					className="absolute top-1 left-0 rounded p-0.5 text-gray-600 hover:bg-gray-200"
					onClick={() => {
						setIsOpen(!isOpen);
					}}
					type="button"
				>
					<Icon aria-hidden={true} className="size-3" />
				</button>
				<OpeningTag element={element} />
				{!isOpen && (
					<>
						<span className="xml-punctuation">{"…"}</span>
						<ClosingTag name={element.nodeName} />
					</>
				)}
			</div>
			{isOpen && (
				<>
					<div className="ml-1.75 border-l border-gray-200 pl-2">
						<XmlNodes depth={depth + 1} nodes={children} openDepth={openDepth} />
					</div>
					<div className="pl-5">
						<ClosingTag name={element.nodeName} />
					</div>
				</>
			)}
		</div>
	);
}

interface OpeningTagProps {
	element: Element;
	isEmpty?: boolean;
}

function OpeningTag({ element, isEmpty = false }: Readonly<OpeningTagProps>): ReactNode {
	return (
		<>
			<span className="xml-punctuation">{"<"}</span>
			<span className="xml-tag">{element.nodeName}</span>
			{Array.from(element.attributes).map((attribute) => {
				return (
					<span key={attribute.name}>
						{" "}
						<span className="xml-attribute">{attribute.name}</span>
						<span className="xml-punctuation">{"="}</span>
						<span className="xml-value">{`"${attribute.value}"`}</span>
					</span>
				);
			})}
			<span className="xml-punctuation">{isEmpty ? "/>" : ">"}</span>
		</>
	);
}

function ClosingTag({ name }: Readonly<{ name: string }>): ReactNode {
	return (
		<>
			<span className="xml-punctuation">{"</"}</span>
			<span className="xml-tag">{name}</span>
			<span className="xml-punctuation">{">"}</span>
		</>
	);
}

export default TEIBlock;
