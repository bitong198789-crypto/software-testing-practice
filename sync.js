(() => {
  "use strict";

  const backend = Object.freeze({
    endpoint: "https://sgp.cloud.appwrite.io/v1",
    projectId: "6b11a8c1000cf260e0e8",
    databaseId: "quiz",
    tableId: "progress",
    hostname: "bitong198789-crypto.github.io",
  });
  const sdkUrl = "https://cdn.jsdelivr.net/npm/appwrite@29.5.0/dist/iife/sdk.js";
  const sdkIntegrity = "sha384-q7RqeakriEd7DumJ9TrlwzGkr910aL53Vkk2akvAW6gmDiOivQjEmCYPsETmNdxX";
  const namespace = "software-testing-exam:v1";
  const guestKey = namespace + ":guest";
  const sessionKey = namespace + ":session";
  const removedRoundPrefix = "@removed-round/";
  const removedRoundValue = "removed-round";
  const configured = location.protocol === "https:" && location.hostname === backend.hostname;

  const emptyState = () => ({ version: 1, rounds: {}, marks: {} });
  const recordMap = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const validState = value => recordMap(value) && value.version === 1
    && recordMap(value.rounds) && recordMap(value.marks)
    && Object.values(value.rounds).every(recordMap) && Object.values(value.marks).every(recordMap);
  const equal = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
  const time = value => typeof value === "number" ? value : Date.parse(value) || 0;
  const count = state => Object.keys(state.rounds).length + Object.keys(state.marks).length;
  const hasCode = (error, code) => Number(error?.code) === code;
  const conflict = () => Object.assign(new Error("另一台设备刚更新了账号进度。"), { code: "CONFLICT" });
  const sessionChanged = () => Object.assign(new Error("登录状态已变化，请重新登录。"), { code: 401 });
  const makeStamp = () => Date.now() + "-" + Math.random().toString(36).slice(2);

  function mergeFields(local, remote, base, preferLocal) {
    const left = recordMap(local) ? local : {};
    const right = recordMap(remote) ? remote : {};
    const before = recordMap(base) ? base : {};
    const entries = [...new Set([...Object.keys(right), ...Object.keys(left)])].map(key => {
      if (equal(left[key], right[key])) return [key, right[key]];
      if (equal(left[key], before[key])) return [key, right[key]];
      if (equal(right[key], before[key])) return [key, left[key]];
      return [key, preferLocal ? left[key] : right[key]];
    });
    return Object.fromEntries(entries.filter(([, value]) => value !== undefined));
  }

  function mergeRecord(local, remote, base, round = false) {
    if (!local || equal(local, remote)) return remote;
    if (!remote) return local;
    if (round && Boolean(local.submittedAt) !== Boolean(remote.submittedAt)) {
      return local.submittedAt ? local : remote;
    }
    if (equal(local, base)) return remote;
    if (equal(remote, base)) return local;
    const preferLocal = time(local.updatedAt) > time(remote.updatedAt);
    const chosen = preferLocal ? local : remote;
    if (!round || local.submittedAt || remote.submittedAt || !base) return chosen;
    const merged = { ...chosen, answers: mergeFields(local.answers, remote.answers, base.answers, preferLocal) };
    if (recordMap(local.revealed) && recordMap(remote.revealed)) {
      merged.revealed = mergeFields(local.revealed, remote.revealed, base.revealed, preferLocal);
    }
    return merged;
  }

  function removals(marks) {
    return Object.keys(marks).filter(key => key.startsWith(removedRoundPrefix) && marks[key].value === removedRoundValue);
  }

  function retainRemovals(state, previous) {
    let { marks, rounds } = state;
    for (const key of removals(previous?.marks || {})) {
      if (Object.hasOwn(marks, key) && marks[key].value === removedRoundValue) continue;
      if (marks === state.marks) marks = { ...marks };
      marks[key] = previous.marks[key];
    }
    for (const key of removals(marks)) {
      const id = key.slice(removedRoundPrefix.length);
      if (!Object.hasOwn(rounds, id)) continue;
      if (rounds === state.rounds) rounds = { ...rounds };
      delete rounds[id];
    }
    return marks === state.marks && rounds === state.rounds ? state : { ...state, rounds, marks };
  }

  const publicStates = new WeakMap();
  function publicState(state) {
    if (publicStates.has(state)) return publicStates.get(state);
    const clean = retainRemovals(state);
    const removed = removals(clean.marks);
    if (!removed.length) return state;
    const marks = { ...clean.marks };
    for (const key of removed) delete marks[key];
    const visible = { ...clean, marks };
    publicStates.set(state, visible);
    return visible;
  }

  function mergeStates(local, remote, base = emptyState()) {
    const merge = (key, round) => Object.fromEntries(
      [...new Set([...Object.keys(remote[key]), ...Object.keys(local[key])])].map(id => [
        id, mergeRecord(local[key][id], remote[key][id], base[key][id], round),
      ]),
    );
    // Older v1 clients round-trip unknown marks and discard unfamiliar top-level fields.
    return retainRemovals({ version: 1, rounds: merge("rounds", true), marks: merge("marks", false) }, base);
  }

  let servicesPromise;
  function services() {
    if (!configured) return Promise.reject(new Error("邮箱登录在启用账号服务的网站地址可用。"));
    if (!servicesPromise) {
      servicesPromise = new Promise((resolve, reject) => {
        const useSdk = () => {
          const sdk = window.Appwrite;
          if (!sdk?.Client || !sdk?.TablesDB) {
            reject(new Error("账号组件加载失败。"));
            return;
          }
          const client = new sdk.Client().setEndpoint(backend.endpoint).setProject(backend.projectId);
          resolve({ sdk, auth: new sdk.Account(client), tables: new sdk.TablesDB(client) });
        };
        if (window.Appwrite?.Client) {
          useSdk();
          return;
        }
        const script = document.createElement("script");
        const fail = () => {
          clearTimeout(timeout);
          script.remove();
          reject(new Error("暂时无法加载账号组件。"));
        };
        const timeout = setTimeout(fail, 15000);
        script.src = sdkUrl;
        script.integrity = sdkIntegrity;
        script.crossOrigin = "anonymous";
        script.async = true;
        script.onload = () => {
          clearTimeout(timeout);
          useSdk();
        };
        script.onerror = fail;
        document.head.append(script);
      }).catch(error => {
        servicesPromise = null;
        throw error;
      });
    }
    return servicesPromise;
  }

  async function currentUser() {
    const { auth } = await services();
    try {
      const user = await auth.get();
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/.test(user.$id) || !user.email) throw sessionChanged();
      return { id: user.$id, email: user.email };
    } catch (error) {
      if (hasCode(error, 401)) return null;
      throw error;
    }
  }

  async function assertOwner(account) {
    if ((await currentUser())?.id !== account.user.id) throw sessionChanged();
    return services();
  }

  async function rowIdFor(userId) {
    const input = new TextEncoder().encode(namespace + ":" + userId);
    const digest = await crypto.subtle.digest("SHA-256", input);
    const suffix = Array.from(new Uint8Array(digest).slice(0, 16), byte => byte.toString(16).padStart(2, "0")).join("");
    return "st1." + suffix;
  }

  const rowParams = account => ({
    databaseId: backend.databaseId,
    tableId: backend.tableId,
    rowId: account.rowId,
  });

  function missingRow(error) {
    return hasCode(error, 404) && ["row_not_found", "document_not_found"].includes(error.type);
  }

  function decodeRow(row, account) {
    const owner = 'user:' + account.user.id;
    const expected = ['read("' + owner + '")', 'update("' + owner + '")'];
    if (row.$id !== account.rowId || !Array.isArray(row.$permissions) || row.$permissions.length !== 2
        || !expected.every(permission => row.$permissions.includes(permission))) {
      throw new Error("账号记录的权限配置有误。");
    }
    let state;
    try {
      const payload = JSON.parse(row.snapshot);
      if (payload.app === namespace) state = payload.state;
    } catch {
      throw new Error("账号记录无法读取。");
    }
    if (!validState(state) || !Number.isSafeInteger(row.revision) || row.revision < 1) {
      throw new Error("账号记录的格式有误。");
    }
    return { state, revision: row.revision };
  }

  async function readCloud(account) {
    const { tables } = await assertOwner(account);
    try {
      return decodeRow(await tables.getRow(rowParams(account)), account);
    } catch (error) {
      if (missingRow(error)) return { state: emptyState(), revision: 0 };
      throw error;
    }
  }

  async function writeCloud(account, state, revision) {
    if (revision >= 2147483647) throw new Error("账号记录已达到版本上限。");
    const { tables, sdk } = await assertOwner(account);
    const params = rowParams(account);
    const data = { snapshot: JSON.stringify({ app: namespace, state }), revision: revision + 1 };
    if (revision === 0) {
      const owner = sdk.Role.user(account.user.id);
      try {
        await tables.createRow({
          ...params, data, permissions: [sdk.Permission.read(owner), sdk.Permission.update(owner)],
        });
        return;
      } catch (error) {
        if (hasCode(error, 409)) throw conflict();
        throw error;
      }
    }
    const { $id: transactionId } = await tables.createTransaction({ ttl: 60 });
    try {
      await tables.updateRow({ ...params, data, transactionId });
      const live = decodeRow(await tables.getRow(params), account);
      if (live.revision !== revision) throw conflict();
      await tables.updateTransaction({ transactionId, commit: true });
    } catch (error) {
      try {
        await tables.updateTransaction({ transactionId, rollback: true });
      } catch {
        // Appwrite automatically expires an unfinished transaction.
      }
      if (hasCode(error, 409) || missingRow(error)) throw conflict();
      throw error;
    }
  }

  const storageFailures = new Set();
  function readCache(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || "null");
    } catch {
      storageFailures.add(key);
      return null;
    }
  }

  function writeCache(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      storageFailures.delete(key);
    } catch {
      storageFailures.add(key);
    }
  }

  function getGuest() {
    if (storageFailures.has(guestKey)) return null;
    const stored = readCache(guestKey);
    return validState(stored?.state) && typeof stored.stamp === "string" ? stored : null;
  }

  function savedAccount(key) {
    if (storageFailures.has(key)) return null;
    const stored = readCache(key);
    return validState(stored?.state) && validState(stored?.base) ? stored : null;
  }

  const freshCache = () => ({ state: emptyState(), base: emptyState(), handledGuestStamp: "" });
  const listeners = new Set();
  let guest = getGuest() || { state: emptyState(), stamp: "" };
  let account;
  let status = { mode: "guest", email: "", configured, sync: "idle", message: "", guestRecords: count(publicState(guest.state)), accountRecords: 0 };
  let challenge;
  let authQueue = Promise.resolve();
  let syncTimer;
  let initialized = false;

  const getState = () => publicState(status.mode === "account" ? account.cache.state : guest.state);
  function updateStatus(fields = {}) {
    status = {
      ...status, ...fields, guestRecords: count(publicState(guest.state)),
      accountRecords: account ? count(publicState(account.cache.state)) : 0,
      storageProblem: storageFailures.has(account && status.mode === "account" ? account.key : guestKey),
    };
    for (const listener of listeners) listener(getState(), status);
  }

  function errorState(error) {
    const offline = !navigator.onLine || error instanceof TypeError;
    return {
      sync: offline ? "offline" : "error",
      message: offline ? "暂时无法连接，练习进度仍保存在当前浏览器。" : explain(error),
    };
  }

  function explain(error) {
    if (error?.type === "project_paused") return "账号服务已暂停，暂时请使用游客模式。";
    if (hasCode(error, 429)) return "操作过于频繁，请稍后再试。";
    if (hasCode(error, 401)) return "登录状态已变化，请重新登录。";
    if (hasCode(error, 403)) return "账号没有访问练习进度的权限。";
    if (error instanceof Error && !error.type && !/^[ -~]+$/.test(error.message)) return error.message;
    return "账号服务暂时无法完成操作，请稍后再试。";
  }

  function storeAccount(current, cache) {
    const state = retainRemovals(cache.state, savedAccount(current.key)?.state);
    current.cache = state === cache.state ? cache : { ...cache, state };
    writeCache(current.key, current.cache);
  }

  function restoreGuest() {
    const stored = getGuest();
    if (!stored) return;
    const state = retainRemovals(stored.state, guest.state);
    guest = state === stored.state ? stored : { ...stored, state };
  }

  function showGuest() {
    account = undefined;
    clearTimeout(syncTimer);
    restoreGuest();
    updateStatus({ mode: "guest", email: "", sync: "idle", message: "" });
  }

  function guestChoiceNeeded(cache) {
    restoreGuest();
    return count(publicState(guest.state)) > 0 && guest.stamp !== cache.handledGuestStamp;
  }

  async function connect(user) {
    if (!user) {
      if (account || status.mode !== "guest") showGuest();
      return;
    }
    if (account?.user.id === user.id && (status.mode === "account" || status.mode === "import")) return;
    const key = namespace + ":account:" + user.id;
    const cached = savedAccount(key);
    const next = { user, key, rowId: await rowIdFor(user.id), cache: cached || freshCache() };
    account = next;
    updateStatus({ mode: "connecting", email: user.email, sync: "loading", message: "" });
    try {
      const cloud = await readCloud(next);
      if (account !== next) return;
      const latestCache = savedAccount(next.key) || next.cache;
      const merged = mergeStates(latestCache.state, cloud.state, latestCache.base);
      storeAccount(next, { ...latestCache, state: merged, base: cloud.state });
      if (guestChoiceNeeded(next.cache)) {
        updateStatus({ mode: "import", sync: "idle" });
      } else {
        updateStatus({ mode: "account", sync: "synced" });
        if (!equal(next.cache.state, cloud.state)) scheduleSync();
      }
    } catch (error) {
      if (account !== next) return;
      if (hasCode(error, 401)) showGuest();
      else updateStatus({ mode: cached && !guestChoiceNeeded(cached) ? "account" : "connecting", ...errorState(error) });
    }
  }

  function scheduleSync() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => void synchronize(), 550);
  }

  async function synchronize() {
    const current = account;
    if (!current || status.mode !== "account") return;
    if (current.task) {
      current.runAgain = true;
      return current.task;
    }
    current.task = Promise.resolve().then(async () => {
      updateStatus({ sync: "syncing", message: "" });
      for (let attempt = 0; attempt < 4; attempt += 1) {
        try {
          const cloud = await readCloud(current);
          if (account !== current || status.mode !== "account") return;
          const local = current.cache;
          const merged = mergeStates(local.state, cloud.state, local.base);
          if (!equal(merged, cloud.state)) await writeCloud(current, merged, cloud.revision);
          if (account !== current || status.mode !== "account") return;
          const latest = current.cache;
          const state = latest === local ? merged : mergeStates(latest.state, merged, local.state);
          const visible = equal(state, latest.state) ? latest.state : state;
          storeAccount(current, { ...latest, state: visible, base: merged });
          updateStatus({ sync: "synced" });
          if (!equal(current.cache.state, merged)) scheduleSync();
          return;
        } catch (error) {
          if (account !== current) return;
          if (error.code === "CONFLICT" && attempt < 3) continue;
          if (hasCode(error, 401)) showGuest();
          else updateStatus(errorState(error));
          return;
        }
      }
    }).finally(() => {
      current.task = undefined;
      if (current.runAgain && account === current) {
        current.runAgain = false;
        scheduleSync();
      }
    });
    return current.task;
  }

  function saveState(snapshot) {
    const state = { ...snapshot, version: 1 };
    if (!validState(state)) throw new Error("练习进度格式有误。");
    if (status.mode === "guest") {
      const stored = getGuest() || guest;
      const next = mergeStates(state, stored.state, guest.state);
      const changed = !equal(next, stored.state);
      if (changed || storageFailures.has(guestKey)) {
        guest = { state: next, stamp: changed ? makeStamp() : stored.stamp };
        writeCache(guestKey, guest);
      } else {
        guest = stored;
      }
    } else if (status.mode === "account") {
      const local = account.cache;
      const stored = savedAccount(account.key) || local;
      const next = mergeStates(state, stored.state, local.state);
      storeAccount(account, { ...stored, state: next });
      scheduleSync();
    } else {
      throw new Error("请先完成账号切换。");
    }
    updateStatus(status.mode === "account" && status.sync === "synced" ? { sync: "idle" } : {});
    return getState();
  }

  function deleteRound(id) {
    if (!["guest", "account"].includes(status.mode) || typeof id !== "string") return false;
    const state = getState();
    if (!Object.hasOwn(state.rounds, id)) return false;
    saveState({
      ...state,
      marks: {
        ...state.marks,
        [removedRoundPrefix + id]: { value: removedRoundValue, updatedAt: Date.now() },
      },
    });
    return true;
  }

  function serializeAuth(action) {
    const result = authQueue.then(action);
    authQueue = result.catch(() => {});
    return result;
  }

  function restore() {
    return serializeAuth(async () => {
      if (!configured) return;
      try {
        await connect(await currentUser());
      } catch (error) {
        updateStatus(errorState(error));
      }
    }).then(() => synchronize());
  }

  function normalizeEmail(value) {
    const email = String(value || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("请输入有效的邮箱地址。");
    return email;
  }

  const api = {
    getState,
    saveState,
    deleteRound,
    subscribe(listener) {
      listeners.add(listener);
      listener(getState(), status);
      return () => listeners.delete(listener);
    },
    initialize() {
      if (initialized) return authQueue;
      initialized = true;
      window.addEventListener("storage", event => {
        if (event.key === guestKey) {
          restoreGuest();
          updateStatus();
        }
        if (account && event.key === account.key && status.mode === "account") {
          const stored = savedAccount(account.key);
          if (stored && !equal(account.cache, stored)) {
            account.cache = { ...stored, state: mergeStates(account.cache.state, stored.state, account.cache.base) };
            updateStatus();
            if (!equal(account.cache.state, stored.state)) scheduleSync();
          }
        }
        if (configured && event.key === sessionKey) void restore();
      });
      if (!configured) return Promise.resolve();
      window.addEventListener("online", () => void restore());
      window.addEventListener("focus", () => void restore());
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") void restore();
      });
      return restore();
    },
    async sendCode(value) {
      const email = normalizeEmail(value);
      return serializeAuth(async () => {
        if (status.mode !== "guest") throw new Error("请先退出当前账号。");
        try {
          const { auth, sdk } = await services();
          const token = await auth.createEmailToken({ userId: sdk.ID.unique(), email });
          const tokenId = token.userId || token.$id;
          if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/.test(tokenId)) throw new Error("账号服务未返回有效验证码请求。");
          challenge = { email, tokenId };
        } catch (error) {
          throw new Error(explain(error));
        }
      });
    },
    async verifyCode(value, code) {
      const email = normalizeEmail(value);
      const token = String(code || "").trim();
      if (!/^\d{6}$/.test(token)) throw new Error("请输入邮箱收到的 6 位验证码。");
      return serializeAuth(async () => {
        if (status.mode !== "guest") throw new Error("请先退出当前账号。");
        if (challenge?.email !== email) throw new Error("请先为这个邮箱发送验证码。");
        try {
          const { auth } = await services();
          // Appwrite Web SDK 29.5 calls the email token parameter userId.
          const session = await auth.createSession({ userId: challenge.tokenId, secret: token });
          const user = await currentUser();
          if (user?.id !== session.userId || user.email.toLowerCase() !== email) throw sessionChanged();
          challenge = undefined;
          await connect(user);
          writeCache(sessionKey, makeStamp());
        } catch (error) {
          if (hasCode(error, 401) || hasCode(error, 400)) throw new Error("验证码无效或已过期，请核对或重新获取。");
          throw new Error(explain(error));
        }
      });
    },
    async importGuest(choice) {
      if (choice !== "merge" && choice !== "accountOnly") throw new Error("请选择如何处理游客进度。");
      if (status.mode !== "import" || !account) throw new Error("当前没有待处理的游客进度。");
      restoreGuest();
      const cached = savedAccount(account.key) || account.cache;
      const state = choice === "merge" ? mergeStates(publicState(guest.state), cached.state) : cached.state;
      storeAccount(account, { ...cached, state, handledGuestStamp: guest.stamp });
      updateStatus({ mode: "account", sync: "idle", message: "" });
      return synchronize();
    },
    signOut() {
      return serializeAuth(async () => {
        const current = account;
        if (!current) return;
        try {
          if (status.mode === "account") await synchronize();
          const { auth } = await assertOwner(current);
          await auth.deleteSession({ sessionId: "current" });
        } catch (error) {
          if (!hasCode(error, 401) && !(hasCode(error, 404) && error.type === "user_session_not_found")) {
            throw new Error(explain(error));
          }
        }
        challenge = undefined;
        showGuest();
        writeCache(sessionKey, makeStamp());
      });
    },
    retry: restore,
  };
  window.PracticeSync = api;
})();
