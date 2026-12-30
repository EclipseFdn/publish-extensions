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
const Ajv = require("ajv");

const schema = require("../extension-control/schema.json");
const extensions = require("../extension-control/extensions.json");

const ajv = new Ajv({ strict: false, allErrors: true });
const validate = ajv.compile(schema);

test("extension-control/extensions.json is valid against schema.json", () => {
    const valid = validate(extensions);
    assert.equal(valid, true, JSON.stringify(validate.errors, null, 2));
});

test("schema accepts valid extension IDs and empty collections", () => {
    assert.equal(validate({ malicious: [] }), true);
    assert.equal(
        validate({
            malicious: ["publisher-1.ext-name"],
            deprecated: {
                "pub.old-ext": {
                    disallowInstall: true,
                    extension: { id: "pub.new-ext", displayName: "New Ext" },
                },
            },
            migrateToPreRelease: {
                "pub.ext": { id: "pub.ext-pre", displayName: "Pre" },
            },
            search: [{ query: "foo", preferredResults: ["pub.ext"] }],
            extensionsEnabledWithPreRelease: ["pub.ext"],
        }),
        true,
    );
});

for (const invalidId of [
    "github-workflow-updater/github-workflow-updater",
    "cursorGitAi",
    "prada555.Theme-Acai-ported-1.0.0",
    "",
]) {
    test(`schema rejects invalid extension ID "${invalidId}" across all ID fields`, () => {
        assert.equal(validate({ malicious: [invalidId] }), false, `malicious accepted "${invalidId}"`);
        assert.equal(
            validate({ malicious: [], deprecated: { [invalidId]: true } }),
            false,
            `deprecated key accepted "${invalidId}"`,
        );
        assert.equal(
            validate({
                malicious: [],
                deprecated: {
                    "valid.ext": {
                        disallowInstall: true,
                        extension: { id: invalidId, displayName: "Replacement" },
                    },
                },
            }),
            false,
            `deprecated.extension.id accepted "${invalidId}"`,
        );
        assert.equal(
            validate({
                malicious: [],
                migrateToPreRelease: {
                    [invalidId]: { id: "valid.ext", displayName: "Valid" },
                },
            }),
            false,
            `migrateToPreRelease key accepted "${invalidId}"`,
        );
        assert.equal(
            validate({
                malicious: [],
                migrateToPreRelease: {
                    "valid.ext": { id: invalidId, displayName: "Invalid" },
                },
            }),
            false,
            `migrateToPreRelease.id accepted "${invalidId}"`,
        );
        assert.equal(
            validate({
                malicious: [],
                search: [{ query: "q", preferredResults: [invalidId] }],
            }),
            false,
            `search.preferredResults accepted "${invalidId}"`,
        );
        assert.equal(
            validate({
                malicious: [],
                extensionsEnabledWithPreRelease: [invalidId],
            }),
            false,
            `extensionsEnabledWithPreRelease accepted "${invalidId}"`,
        );
    });
}
