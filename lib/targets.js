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
const path = require("path");

/** The key of a target that is built without a platform, as a universal version next to the platform-specific ones. */
const universalTarget = "universal";
exports.universalTarget = universalTarget;

/**
 * The platform a target is built for, none for the universal one.
 * @param {string} target
 * @returns {string | undefined}
 */
exports.platformOf = (target) => (target === universalTarget ? undefined : target);

/** The runner a target is built on unless the extension says otherwise. */
const defaultRunner = "ubuntu-latest";

/**
 * @typedef {{ name: string, target: string, runsOn: string }} BuildLeg
 */

/**
 * The legs of the build matrix of an extension: one per target built from sources, each on its own runner,
 * or a single leg that builds everything the way a single job always did.
 * @param {import('../types').Extension} extension
 * @param {import('../types').PublishContext} publishContext
 * @returns {BuildLeg[]}
 */
exports.buildLegs = (extension, publishContext) => {
    if (publishContext.files || !extension.target) {
        return [{ name: "universal", target: "", runsOn: defaultRunner }];
    }

    return Object.entries(extension.target).map(([target, data]) => ({
        name: target,
        target,
        runsOn: (data !== true && data.runsOn) || defaultRunner,
    }));
};

/**
 * Whether a target is to be built by this job: all of them unless a single one is selected.
 * @param {string} target
 * @param {string | undefined} [selected]
 * @returns {boolean}
 */
exports.isSelected = (target, selected = process.env.BUILD_TARGET) => !selected || selected === target;

/**
 * The targets that more than one file is built for. Files without a target in their manifest are universal, so
 * several of them would be several versions of the same thing and Open VSX would keep only the first.
 * @param {{ file: string, target?: string }[]} entries
 * @returns {Map<string, string[]>}
 */
exports.duplicateTargets = (entries) => {
    /** @type {Map<string, string[]>} */
    const files = new Map();
    for (const { file, target } of entries) {
        const key = target || "universal";
        files.set(key, [...(files.get(key) ?? []), file]);
    }

    return new Map([...files].filter(([, list]) => list.length > 1));
};

/**
 * Whether a release asset without a target in its manifest is taken as the universal file, given the one taken so far.
 * Some releases attach platform builds that do not declare their target, so the asset named the way `vsce package`
 * names a universal build is preferred over whichever came first.
 * @param {string | undefined} current
 * @param {string} file
 * @param {{ name: string, version: string }} manifest
 * @returns {boolean}
 */
exports.takesUniversal = (current, file, manifest) =>
    !current || path.basename(file) === `${manifest.name}-${manifest.version}.vsix`;
