/******************************************************************************
 * Copyright (c) 2026 Contributors to the Eclipse Foundation.
 *
 * See the NOTICE file(s) distributed with this work for additional
 * information regarding copyright ownership.
 *
 * This program and the accompanying materials are made available under the
 * terms of the Eclipse Public License 2.0 which is available at
 * https://www.eclipse.org/legal/epl-2.0.
 *
 * SPDX-License-Identifier: EPL-2.0
 *****************************************************************************/
// @ts-check
const xml2js = require("xml2js");

const XML_DECLARATION =
    /^<\?xml\s+version\s*=\s*(["'])1\.\d+\1(?:\s+encoding\s*=\s*(["'])([A-Za-z][\w.-]*)\2)?(?:\s+standalone\s*=\s*(["'])(?:yes|no)\4)?\s*\?>/;

/**
 * Decodes extension.vsixmanifest, which has to be UTF-8 as vsce writes it.
 *
 * @param {Buffer} rawFile
 * @returns {string}
 */
function decodeManifest(rawFile) {
    let xml;
    try {
        xml = new TextDecoder("utf-8", { fatal: true }).decode(rawFile);
    } catch {
        throw new Error("extension.vsixmanifest is not valid UTF-8");
    }
    // A NUL is never valid XML, but marks UTF-16 or UTF-32 without a byte order mark.
    if (xml.includes("\0")) {
        throw new Error("extension.vsixmanifest is not valid UTF-8");
    }
    let declarationLength = 0;
    if (/^<\?xml\s/.test(xml)) {
        const declaration = XML_DECLARATION.exec(xml);
        if (declaration == null) {
            throw new Error("extension.vsixmanifest has an unsupported XML declaration");
        }
        const encoding = declaration[3];
        if (encoding != null && encoding.toLowerCase() !== "utf-8") {
            throw new Error(`extension.vsixmanifest must be encoded as UTF-8, but declares ${encoding}`);
        }
        declarationLength = declaration[0].length;
    }
    // xml2js accepts a declaration anywhere else as a processing instruction; XML only allows one, at the start.
    if (/<\?xml(?=[\s?])/i.test(xml.slice(declarationLength))) {
        throw new Error("extension.vsixmanifest has an XML declaration that is not at its start");
    }
    return xml;
}

/**
 * Returns the attributes of the single Identity element of extension.vsixmanifest.
 *
 * @param {Buffer} rawFile
 * @returns {Promise<Record<string, string>>}
 */
async function readIdentity(rawFile) {
    const manifest = await new xml2js.Parser().parseStringPromise(decodeManifest(rawFile));
    const metadata = manifest?.PackageManifest?.Metadata;
    const identity = metadata?.length === 1 ? metadata[0]?.Identity : undefined;
    if (identity?.length !== 1 || identity[0]?.$ == null) {
        throw new Error("extension.vsixmanifest must contain exactly one Metadata and one Identity element");
    }
    return identity[0].$;
}

module.exports = { readIdentity };
