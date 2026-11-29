// SPDX-License-Identifier: AGPL-3.0-or-later
export const maxMaterials = 5;
export const maxMaterialBytes = 10 * 1024 * 1024;
export const materialExtensions = ['pdf', 'docx', 'odt', 'pptx', 'odp', 'xlsx', 'ods', 'csv', 'txt', 'md', 'png', 'jpg', 'jpeg'];
export const readableExtensions = ['pdf', 'docx', 'odt', 'xlsx', 'ods', 'csv', 'txt', 'md'];
export const extensionOf = name => name.split('.').pop().toLowerCase();
