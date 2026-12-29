'use strict';

// Wiki.js 3 (Vega) has a flat GraphQL schema and a UUID per site. Keep
// credentials, session renewal, redirects and cancellation in WikiJs.
const crypto = require('node:crypto');
const { t } = require('../core/ui-text');

const OP = 'operation { succeeded slug message }';
const AUTH = `${OP} jwt nextAction continuationToken`;
const SAVED = `${OP} page { id updatedAt }`;
const unexpected = () => new Error(t('Wiki.js sent an unexpected answer.'));

function check(result) {
  const operation = result?.operation;
  if (!operation) throw unexpected();
  if (operation.succeeded !== true) {
    throw Object.assign(new Error(`Wiki.js: ${String(operation.message || operation.slug).slice(0, 300)}`),
      { detail: operation.message, slug: operation.slug });
  }
  return result;
}

async function probe(client, baseUrl) {
  const { hostname, host } = new URL(baseUrl);
  const { data } = await client.graphql(baseUrl, `query ($hostname: String!) {
    siteByHostname(hostname: $hostname, exact: false) { id isEnabled }
  }`, { hostname }, { v3: true });
  const siteId = data?.siteByHostname?.id;
  if (!siteId || data.siteByHostname.isEnabled === false) throw unexpected();
  const answer = await client.graphql(baseUrl, `query ($siteId: UUID!) {
    authSiteStrategies(siteId: $siteId, visibleOnly: true) {
      id activeStrategy { displayName isEnabled strategy { key useForm usernameType } }
    }
  }`, { siteId }, { v3: true });
  const list = answer.data?.authSiteStrategies;
  if (!Array.isArray(list)) throw unexpected();
  const strategies = list.filter(s => s?.id && s.activeStrategy?.isEnabled !== false && s.activeStrategy?.strategy?.useForm)
    .map(({ id, activeStrategy: a }) => ({ key: id, name: a.displayName || a.strategy.key,
      usernameType: a.strategy.usernameType === 'email' ? 'email' : 'username' }));
  return { baseUrl, host, siteId, strategies, apiKeyUrl: `${baseUrl}/_admin/api` };
}

async function login(client, account, challenge) {
  const { baseUrl, siteId, strategy: strategyId, username, password } = account;
  const query = challenge
    ? `mutation ($siteId: UUID!, $strategyId: UUID!, $continuationToken: String!, $securityCode: String!) {
      loginTFA(siteId: $siteId, strategyId: $strategyId, continuationToken: $continuationToken, securityCode: $securityCode) { ${AUTH} }
    }`
    : `mutation ($siteId: UUID!, $strategyId: UUID!, $username: String!, $password: String!) {
      login(siteId: $siteId, strategyId: $strategyId, username: $username, password: $password) { ${AUTH} }
    }`;
  const { data } = await client.graphql(baseUrl, query, { siteId, strategyId, ...(challenge || { username, password }) }, { v3: true });
  const result = check(challenge ? data?.loginTFA : data?.login);
  return { jwt: result.jwt, continuationToken: result.continuationToken, mustProvideTFA: result.nextAction === 'provideTfa',
    mustSetupTFA: result.nextAction === 'setupTfa', mustChangePwd: result.nextAction === 'changePassword' };
}

async function findPage(client, path, locale) {
  const { siteId } = client.requireSite();
  try {
    const data = await client.call(`query ($siteId: UUID!, $path: String!) {
      pageByPath(siteId: $siteId, path: $path) { id path locale editor title updatedAt tags author { name } }
    }`, { siteId, path: `${locale}/${path}` });
    const page = data?.pageByPath;
    if (!page?.id || page.path !== path || page.locale !== locale || !page.updatedAt) throw unexpected();
    return { ...page, authorName: page.author?.name };
  } catch (err) {
    if (err.detail === 'ERR_PAGE_NOT_FOUND') return null;
    throw err;
  }
}

function validate(path, options, existing) {
  if (!/^[a-z0-9_/-]+$/.test(path)) throw new Error(t('Wiki.js 3 requires an ASCII page path.'));
  if (Boolean(options.startDate) !== Boolean(options.endDate)) {
    throw new Error(t('Wiki.js 3 requires both dates for scheduled publishing.'));
  }
  // updatePage takes a patch without an editor. Never write Markdown into
  // a page in another format or convert a page before the upload succeeds.
  if (existing && existing.editor !== 'markdown') throw new Error(t('Choose a Markdown page or a new path for Wiki.js 3.'));
}

async function savePage(client, { existing, path, locale, title, description, content, options }) {
  const patch = { title, description, content, tags: [...new Set([...(existing?.tags || []), ...options.tags])],
    publishState: !options.published ? 'draft' : options.startDate ? 'scheduled' : 'published',
    publishStartDate: options.startDate || null, publishEndDate: options.endDate || null };
  let result;
  if (existing) {
    const data = await client.call(`mutation ($id: UUID!, $patch: PageUpdateInput!) {
      updatePage(id: $id, patch: $patch) { ${SAVED} }
    }`, { id: existing.id, patch });
    result = check(data?.updatePage);
  } else {
    const data = await client.call(`mutation ($siteId: UUID!, $locale: String!, $path: String!, $title: String!,
      $description: String!, $content: String!, $tags: [String!], $publishState: PagePublishState!,
      $publishStartDate: Date, $publishEndDate: Date) {
      createPage(siteId: $siteId, locale: $locale, path: $path, editor: "markdown", title: $title,
        description: $description, content: $content, tags: $tags, publishState: $publishState,
        publishStartDate: $publishStartDate, publishEndDate: $publishEndDate) { ${SAVED} }
    }`, { siteId: client.requireSite().siteId, locale, path, ...patch });
    result = check(data?.createPage);
  }
  if (!result.page?.id || (existing && result.page.id !== existing.id)) throw unexpected();
  return result.page;
}

// Vega inserts new assets instead of overwriting them. A dedicated flat
// folder per page avoids collisions with page paths. Versioned names keep
// earlier revisions intact and make interrupted uploads safe to retry.
const digest = value => crypto.createHash('sha256').update(value).digest('hex').slice(0, 24);

async function assetFolder(client, pagePath, locale) {
  const { siteId } = client.requireSite();
  const path = 'sf' + digest(`${siteId}/${locale}/${pagePath}`);
  const vars = { siteId, locale, path };
  const lookup = async () => {
    const data = await client.call(`query ($siteId: UUID!, $locale: String!, $path: String!) {
      folderByPath(siteId: $siteId, locale: $locale, path: $path) { id }
    }`, vars);
    if (!data?.folderByPath?.id) throw unexpected();
    return data.folderByPath.id;
  };
  let id;
  try {
    id = await lookup();
  } catch (err) {
    if (err.detail !== 'ERR_INVALID_FOLDER') throw err;
    const data = await client.call(`mutation ($siteId: UUID!, $locale: String!, $path: String!) {
      createFolder(siteId: $siteId, locale: $locale, pathName: $path, title: $path) { ${OP} }
    }`, vars);
    if (data?.createFolder?.operation?.message !== 'ERR_FOLDER_DUPLICATE') check(data?.createFolder);
    id = await lookup();
  }
  const names = new Set();
  for (let offset = 0; ; offset += 1000) {
    const data = await client.call(`query ($siteId: UUID!, $id: UUID!, $offset: Int!) {
      tree(siteId: $siteId, parentId: $id, types: [asset], orderBy: fileName, limit: 1000, offset: $offset) { fileName }
    }`, { siteId, id, offset });
    if (!Array.isArray(data?.tree)) throw unexpected();
    const before = names.size;
    for (const item of data.tree) names.add(item.fileName);
    if (data.tree.length < 1000) break;
    if (names.size === before) throw unexpected();
  }
  return { id, names, path: `/${locale}/${path}` };
}

async function upload(client, folder, { data }) {
  const filename = `${digest(data)}.png`;
  if (!folder.names.has(filename)) {
    const query = `mutation ($folderId: UUID!, $files: [Upload!]!) {
      uploadAssets(folderId: $folderId, files: $files) { ${OP} }
    }`;
    const result = await client.call(query, { folderId: folder.id, files: [null] },
      { file: { filename, data }, timeout: 300000 });
    check(result?.uploadAssets);
    folder.names.add(filename);
  }
  return `${folder.path}/${filename}`;
}

// GraphQL multipart request specification, one PNG per request.
function multipart(query, variables, { filename, data }) {
  const boundary = 'stepforge' + crypto.randomBytes(12).toString('hex');
  const field = (name, value) => `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${JSON.stringify(value)}\r\n`;
  const head = field('operations', { query, variables }) + field('map', { 0: ['variables.files.0'] })
    + `--${boundary}\r\nContent-Disposition: form-data; name="0"; filename="${filename}"\r\nContent-Type: image/png\r\n\r\n`;
  return { body: Buffer.concat([Buffer.from(head), data, Buffer.from(`\r\n--${boundary}--\r\n`)]),
    contentType: `multipart/form-data; boundary=${boundary}` };
}

module.exports = { probe, login, findPage, validate, savePage, assetFolder, upload, multipart };
