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
const test = require("node:test");
const assert = require("node:assert/strict");

const { readIdentity } = require("../lib/vsixManifest");

const body = '<PackageManifest><Metadata><Identity Publisher="p" Id="e"/></Metadata></PackageManifest>';

test("a UTF-8 manifest is read, with or without a declaration or byte order mark", async () => {
    for (const xml of [
        `<?xml version="1.0" encoding="utf-8"?>${body}`,
        `<?xml version='1.0' encoding='UTF-8' standalone="yes" ?>${body}`,
        `<?xml version="1.0"?>${body}`,
        `﻿<?xml version="1.0" encoding="utf-8"?>${body}`,
        body,
    ]) {
        assert.deepEqual(await readIdentity(Buffer.from(xml, "utf-8")), { Publisher: "p", Id: "e" });
    }
});

test("a manifest declaring another encoding is refused, even if its bytes are valid UTF-8", async () => {
    const xml = `<?xml version="1.0" encoding="ISO-8859-1"?>${body}`;
    await assert.rejects(readIdentity(Buffer.from(xml, "latin1")), /must be encoded as UTF-8, but declares ISO-8859-1/);
});

test("a UTF-16 or UTF-32 manifest is refused", async () => {
    const declared = `<?xml version="1.0" encoding="UTF-16"?>${body}`;
    const utf16be = Buffer.from(declared, "utf16le").swap16();
    for (const raw of [
        Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(body, "utf16le")]),
        Buffer.from(declared, "utf16le"),
        utf16be,
        Buffer.concat([Buffer.from([0, 0, 0]), Buffer.from("<")]),
    ]) {
        await assert.rejects(readIdentity(raw), /not valid UTF-8/);
    }
});

test("a declaration the guard cannot parse is refused", async () => {
    for (const declaration of [
        '<?xml version="1.0" encoding=ISO-2022-JP?>',
        '<?xml version="1.0" foo="bar" encoding="utf-8"?>',
        '<?xml encoding="utf-8" version="1.0"?>',
    ]) {
        await assert.rejects(readIdentity(Buffer.from(declaration + body, "utf-8")), /unsupported XML declaration/);
    }
});

test("a declaration that is not at the start is refused", async () => {
    const declaration = '<?xml version="1.0" encoding="ISO-8859-1"?>';
    for (const xml of [
        `\n${declaration}${body}`,
        `<!-- comment -->${declaration}${body}`,
        `<?xml version="1.0" encoding="utf-8"?>${declaration}${body}`,
        `<?xml version="1.0" encoding="utf-8"?>${body.replace("<Metadata>", `<Metadata>${declaration}`)}`,
        `<?XML version="1.0" encoding="ISO-8859-1"?>${body}`,
    ]) {
        await assert.rejects(readIdentity(Buffer.from(xml, "utf-8")), /XML declaration that is not at its start/);
    }
});

test("a manifest with more than one Metadata or Identity element is refused", async () => {
    for (const xml of [
        '<PackageManifest><Metadata><Identity Publisher="a" Id="b"/><Identity Publisher="c" Id="d"/></Metadata></PackageManifest>',
        '<PackageManifest><Metadata><Identity Publisher="a" Id="b"/></Metadata><Metadata><Identity Publisher="c" Id="d"/></Metadata></PackageManifest>',
        "<PackageManifest><Metadata></Metadata></PackageManifest>",
    ]) {
        await assert.rejects(readIdentity(Buffer.from(xml, "utf-8")), /exactly one Metadata and one Identity/);
    }
});
