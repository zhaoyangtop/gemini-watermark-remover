
(() => {
  // src/shared/actionContextCompat.js
  function resolveCompatibleActionContext(actionContext = null) {
    return actionContext && typeof actionContext === "object" ? actionContext : null;
  }
  function resolveCompatibleActionContextFromPayload(payload = null) {
    if (!payload || typeof payload !== "object") {
      return null;
    }
    return resolveCompatibleActionContext(payload.actionContext);
  }
  function createActionContextProvider({
    getActionContext = null
  } = {}) {
    return (...args) => resolveActionContextFromProviders({
      getActionContext,
      args
    });
  }
  function resolveActionContextFromProviders({
    getActionContext = null,
    args = []
  } = {}) {
    return typeof getActionContext === "function" ? getActionContext(...args) : null;
  }
  function appendCompatibleActionContext(payload = {}, actionContext = null) {
    if (!actionContext || typeof actionContext !== "object") {
      return { ...payload };
    }
    return {
      ...payload,
      actionContext
    };
  }
  function getActionContextFromIntentGate(intentGate = null, candidate = null) {
    if (!intentGate || typeof intentGate !== "object") {
      return null;
    }
    if (typeof intentGate.getRecentActionContext === "function") {
      return intentGate.getRecentActionContext(candidate);
    }
    return null;
  }

  // src/core/canvasBlob.js
  async function canvasToBlob(canvas, type = "image/png", {
    unavailableMessage = "Canvas blob export API is unavailable",
    nullBlobMessage = "Failed to encode image blob"
  } = {}) {
    if (typeof canvas?.convertToBlob === "function") {
      return await canvas.convertToBlob({ type });
    }
    if (typeof canvas?.toBlob === "function") {
      return await new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error(nullBlobMessage));
          }
        }, type);
      });
    }
    throw new Error(unavailableMessage);
  }

  // src/core/watermarkDecisionPolicy.js
  var STANDARD_DIRECT_MATCH_MIN_SPATIAL_SCORE = 0.3;
  var STANDARD_DIRECT_MATCH_MIN_GRADIENT_SCORE = 0.12;
  var STANDARD_STRONG_GRADIENT_DIRECT_MATCH_MIN_SPATIAL_SCORE = 0.295;
  var STANDARD_STRONG_GRADIENT_DIRECT_MATCH_MIN_GRADIENT_SCORE = 0.45;
  var ADAPTIVE_DIRECT_MATCH_MIN_CONFIDENCE = 0.5;
  var ADAPTIVE_DIRECT_MATCH_MIN_SPATIAL_SCORE = 0.45;
  var ADAPTIVE_DIRECT_MATCH_MIN_GRADIENT_SCORE = 0.12;
  var ADAPTIVE_DIRECT_MATCH_MIN_SIZE = 40;
  var ADAPTIVE_DIRECT_MATCH_MAX_SIZE = 192;
  var ATTRIBUTION_MIN_SIZE = 24;
  var ATTRIBUTION_MAX_SIZE = 192;
  var ATTRIBUTION_MAX_RESIDUAL_SCORE = 0.2;
  var ATTRIBUTION_MIN_SUPPRESSION_GAIN = 0.25;
  var ATTRIBUTION_MIN_SPATIAL_SCORE = 0.22;
  var ATTRIBUTION_MIN_VALIDATED_SPATIAL_SCORE = 0.2;
  var ATTRIBUTION_MIN_VALIDATED_SUPPRESSION_GAIN = 0.3;
  var ATTRIBUTION_MIN_ADAPTIVE_CONFIDENCE = 0.35;
  var ATTRIBUTION_MIN_ADAPTIVE_SUPPRESSION_GAIN = 0.16;
  function toFiniteNumber(value) {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  }
  function isPositionSized(position) {
    const width = toFiniteNumber(position?.width);
    const height = toFiniteNumber(position?.height);
    return width !== null && height !== null;
  }
  function classifyStandardWatermarkSignal({ spatialScore, gradientScore }) {
    const spatial = toFiniteNumber(spatialScore);
    const gradient = toFiniteNumber(gradientScore);
    if (spatial === null || gradient === null) {
      return { tier: "insufficient" };
    }
    if (spatial >= STANDARD_DIRECT_MATCH_MIN_SPATIAL_SCORE && gradient >= STANDARD_DIRECT_MATCH_MIN_GRADIENT_SCORE || spatial >= STANDARD_STRONG_GRADIENT_DIRECT_MATCH_MIN_SPATIAL_SCORE && gradient >= STANDARD_STRONG_GRADIENT_DIRECT_MATCH_MIN_GRADIENT_SCORE) {
      return { tier: "direct-match" };
    }
    if (spatial > 0 || gradient > 0) {
      return { tier: "needs-validation" };
    }
    return { tier: "insufficient" };
  }
  function classifyAdaptiveWatermarkSignal(adaptiveResult) {
    if (!adaptiveResult || adaptiveResult.found !== true) {
      return { tier: "insufficient" };
    }
    const confidence = toFiniteNumber(adaptiveResult.confidence);
    const spatial = toFiniteNumber(adaptiveResult.spatialScore);
    const gradient = toFiniteNumber(adaptiveResult.gradientScore);
    const size = toFiniteNumber(adaptiveResult?.region?.size);
    if (confidence === null || spatial === null || gradient === null || size === null) {
      return { tier: "insufficient" };
    }
    if (confidence >= ADAPTIVE_DIRECT_MATCH_MIN_CONFIDENCE && spatial >= ADAPTIVE_DIRECT_MATCH_MIN_SPATIAL_SCORE && gradient >= ADAPTIVE_DIRECT_MATCH_MIN_GRADIENT_SCORE && size >= ADAPTIVE_DIRECT_MATCH_MIN_SIZE && size <= ADAPTIVE_DIRECT_MATCH_MAX_SIZE) {
      return { tier: "direct-match" };
    }
    if (size >= ADAPTIVE_DIRECT_MATCH_MIN_SIZE && size <= ADAPTIVE_DIRECT_MATCH_MAX_SIZE && gradient >= ADAPTIVE_DIRECT_MATCH_MIN_GRADIENT_SCORE && (confidence > 0 || spatial > 0)) {
      return { tier: "needs-validation" };
    }
    return { tier: "insufficient" };
  }
  function classifyGeminiAttributionFromWatermarkMeta(watermarkMeta) {
    if (!watermarkMeta || typeof watermarkMeta !== "object") {
      return { tier: "insufficient" };
    }
    if (watermarkMeta.applied === false) {
      return { tier: "insufficient" };
    }
    const size = toFiniteNumber(watermarkMeta.size);
    if (size === null || size < ATTRIBUTION_MIN_SIZE || size > ATTRIBUTION_MAX_SIZE) {
      return { tier: "insufficient" };
    }
    if (!isPositionSized(watermarkMeta.position)) {
      return { tier: "insufficient" };
    }
    const detection = watermarkMeta.detection || {};
    const adaptiveConfidence = toFiniteNumber(detection.adaptiveConfidence);
    const originalSpatialScore = toFiniteNumber(detection.originalSpatialScore);
    const processedSpatialScore = toFiniteNumber(detection.processedSpatialScore);
    const suppressionGain = toFiniteNumber(detection.suppressionGain);
    const source = typeof watermarkMeta.source === "string" ? watermarkMeta.source : "";
    if (adaptiveConfidence !== null && suppressionGain !== null && adaptiveConfidence >= ATTRIBUTION_MIN_ADAPTIVE_CONFIDENCE && suppressionGain >= ATTRIBUTION_MIN_ADAPTIVE_SUPPRESSION_GAIN) {
      return { tier: "adaptive-match" };
    }
    if (source.includes("validated") && originalSpatialScore !== null && processedSpatialScore !== null && suppressionGain !== null && originalSpatialScore >= ATTRIBUTION_MIN_VALIDATED_SPATIAL_SCORE && processedSpatialScore <= ATTRIBUTION_MAX_RESIDUAL_SCORE && suppressionGain >= ATTRIBUTION_MIN_VALIDATED_SUPPRESSION_GAIN) {
      return { tier: "validated-match" };
    }
    if (originalSpatialScore !== null && processedSpatialScore !== null && suppressionGain !== null && originalSpatialScore >= ATTRIBUTION_MIN_SPATIAL_SCORE && processedSpatialScore <= ATTRIBUTION_MAX_RESIDUAL_SCORE && suppressionGain >= ATTRIBUTION_MIN_SUPPRESSION_GAIN) {
      return { tier: "safe-removal" };
    }
    return { tier: "insufficient" };
  }

  // src/userscript/urlUtils.js
  function isGoogleusercontentHost(hostname) {
    return hostname === "googleusercontent.com" || hostname.endsWith(".googleusercontent.com");
  }
  function hasNativeDownloadTokenAtTail(pathname) {
    return /=(?:d|d-I)$/i.test(String(pathname || ""));
  }
  function classifyGeminiAssetPath(pathname) {
    if (typeof pathname !== "string" || pathname.length === 0) return null;
    const firstSegment = pathname.split("/").filter(Boolean)[0] || "";
    if (!firstSegment) return null;
    if (firstSegment.startsWith("rd-")) {
      const variant = firstSegment.slice(3);
      return {
        family: "rd",
        variant: variant.endsWith("-dl") ? variant.slice(0, -3) : variant,
        isPreview: false,
        isDownload: variant.endsWith("-dl")
      };
    }
    if (firstSegment === "gg") {
      return {
        family: "gg",
        variant: "",
        isPreview: true,
        isDownload: false
      };
    }
    if (!firstSegment.startsWith("gg-")) {
      return null;
    }
    const ggVariant = firstSegment.slice(3);
    const isDownload = ggVariant === "dl" || ggVariant.endsWith("-dl");
    const normalizedVariant = isDownload ? ggVariant === "dl" ? "" : ggVariant.slice(0, -3) : ggVariant;
    return {
      family: "gg",
      variant: normalizedVariant,
      isPreview: !isDownload,
      isDownload
    };
  }
  function hasGeminiAssetPath(pathname) {
    return classifyGeminiAssetPath(pathname) !== null;
  }
  function classifyGeminiAssetUrl(url) {
    if (typeof url !== "string" || url.length === 0) return null;
    try {
      const parsed = new URL(url);
      if (!isGoogleusercontentHost(parsed.hostname)) {
        return null;
      }
      return classifyGeminiAssetPath(parsed.pathname);
    } catch {
      return null;
    }
  }
  function isGeminiGeneratedAssetUrl(url) {
    return classifyGeminiAssetUrl(url) !== null;
  }
  function isGeminiPreviewAssetUrl(url) {
    return classifyGeminiAssetUrl(url)?.isPreview === true;
  }
  function isGeminiDisplayPreviewAssetUrl(url) {
    if (typeof url !== "string" || url.length === 0) return false;
    try {
      const parsed = new URL(url);
      if (!isGoogleusercontentHost(parsed.hostname)) {
        return false;
      }
      const classification = classifyGeminiAssetPath(parsed.pathname);
      if (!classification || classification.family !== "gg") {
        return false;
      }
      if (classification.isPreview === true) {
        return hasNativeDownloadTokenAtTail(parsed.pathname) === false;
      }
      if (hasNativeDownloadTokenAtTail(parsed.pathname)) {
        return false;
      }
      return classification.isDownload === true && /-rj$/i.test(parsed.pathname) && hasNativeDownloadTokenAtTail(parsed.pathname) === false;
    } catch {
      return false;
    }
  }
  function isGeminiOriginalAssetUrl(url) {
    if (typeof url !== "string" || url.length === 0) return false;
    try {
      const parsed = new URL(url);
      if (!isGoogleusercontentHost(parsed.hostname)) {
        return false;
      }
      const classification = classifyGeminiAssetPath(parsed.pathname);
      if (!classification) {
        return false;
      }
      return classification.isPreview === false || hasNativeDownloadTokenAtTail(parsed.pathname);
    } catch {
      return false;
    }
  }
  function normalizeGoogleusercontentImageUrl(url) {
    if (!isGeminiGeneratedAssetUrl(url)) return url;
    try {
      const parsed = new URL(url);
      if (!hasGeminiAssetPath(parsed.pathname)) {
        return url;
      }
      const path = parsed.pathname;
      const dimensionPairAtTail = /=w\d+-h\d+([^/]*)$/i;
      if (dimensionPairAtTail.test(path)) {
        parsed.pathname = path.replace(dimensionPairAtTail, "=s0$1");
        return parsed.toString();
      }
      if (hasNativeDownloadTokenAtTail(path)) {
        parsed.pathname = path.replace(/=(?:d|d-I)$/i, (match) => `=s0-${match.slice(1)}`);
        return parsed.toString();
      }
      const sizeTransformAtTail = /=(?:s|w|h)\d+([^/]*)$/i;
      if (sizeTransformAtTail.test(path)) {
        parsed.pathname = path.replace(sizeTransformAtTail, "=s0$1");
        return parsed.toString();
      }
      parsed.pathname = `${path}=s0`;
      return parsed.toString();
    } catch {
      return url;
    }
  }

  // src/shared/errorUtils.js
  function stringifyErrorPayload(value) {
    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  }
  function normalizeErrorMessage(error, fallback = "Unknown error") {
    if (error instanceof Error) {
      return error.message || fallback;
    }
    if (typeof error === "string") {
      return error.trim() || fallback;
    }
    if (error && typeof error === "object") {
      if (typeof error.message === "string" && error.message.trim()) {
        return error.message.trim();
      }
      if (typeof error.error === "string" && error.error.trim()) {
        return error.error.trim();
      }
      const status = Number.isFinite(error.status) ? String(error.status) : "";
      const statusText = typeof error.statusText === "string" ? error.statusText.trim() : "";
      const combinedStatus = `${status} ${statusText}`.trim();
      if (combinedStatus) {
        return combinedStatus;
      }
      const serialized = stringifyErrorPayload(error);
      if (serialized && serialized !== "{}") {
        return serialized;
      }
    }
    return fallback;
  }

  // src/shared/imageSessionStore.js
  function normalizeAssetId(value, prefix) {
    if (typeof value !== "string") {
      return "";
    }
    const trimmed = value.trim();
    if (!trimmed.startsWith(prefix) || trimmed.length <= prefix.length) {
      return "";
    }
    return trimmed;
  }
  function normalizeImageSessionAssetIds(assetIds = null) {
    const normalized = {
      responseId: normalizeAssetId(assetIds?.responseId, "r_"),
      draftId: normalizeAssetId(assetIds?.draftId, "rc_"),
      conversationId: normalizeAssetId(assetIds?.conversationId, "c_")
    };
    if (!normalized.responseId && !normalized.draftId && !normalized.conversationId) {
      return null;
    }
    return normalized;
  }
  function buildImageSessionKey(assetIds = null) {
    const normalizedAssetIds = normalizeImageSessionAssetIds(assetIds);
    if (!normalizedAssetIds) {
      return "";
    }
    if (normalizedAssetIds.draftId) {
      return `draft:${normalizedAssetIds.draftId}`;
    }
    if (normalizedAssetIds.responseId && normalizedAssetIds.conversationId) {
      return `response:${normalizedAssetIds.responseId}|conversation:${normalizedAssetIds.conversationId}`;
    }
    return "";
  }
  function createEmptySurfaceCollection() {
    return {
      preview: /* @__PURE__ */ new Set(),
      fullscreen: /* @__PURE__ */ new Set(),
      unknown: /* @__PURE__ */ new Set()
    };
  }
  function createEmptyProcessedResourceRecord() {
    return {
      objectUrl: "",
      blob: null,
      blobType: "",
      processedMeta: null,
      processedFrom: ""
    };
  }
  function createEmptyProcessedResourceSlots() {
    return {
      preview: createEmptyProcessedResourceRecord(),
      full: createEmptyProcessedResourceRecord()
    };
  }
  function createSessionRecord(sessionKey, assetIds, now = Date.now()) {
    return {
      sessionKey,
      assetIds: normalizeImageSessionAssetIds(assetIds),
      sources: {
        originalUrl: "",
        previewUrl: "",
        currentBlobUrl: ""
      },
      derived: {
        processedBlobUrl: "",
        processedBlobType: "",
        processedMeta: null,
        processedFrom: "",
        processedSlots: createEmptyProcessedResourceSlots()
      },
      state: {
        preview: "idle",
        fullscreen: "idle",
        unknown: "idle",
        lastError: ""
      },
      surfaces: createEmptySurfaceCollection(),
      timestamps: {
        createdAt: Number(now) || Date.now(),
        updatedAt: Number(now) || Date.now(),
        lastProcessedAt: 0
      }
    };
  }
  function touchSession(session, now = Date.now()) {
    session.timestamps.updatedAt = Number(now) || Date.now();
    return session;
  }
  function normalizeSurfaceType(surface = "") {
    const normalizedSurface = typeof surface === "string" ? surface.trim().toLowerCase() : "";
    if (normalizedSurface === "preview" || normalizedSurface === "fullscreen") {
      return normalizedSurface;
    }
    return "unknown";
  }
  function normalizeProcessedResourceSlot(slot = "") {
    const normalizedSlot = typeof slot === "string" ? slot.trim().toLowerCase() : "";
    if (normalizedSlot === "full") {
      return "full";
    }
    return "preview";
  }
  function readElementProcessedObjectUrl(element) {
    const objectUrl = typeof element?.dataset?.gwrWatermarkObjectUrl === "string" ? element.dataset.gwrWatermarkObjectUrl.trim() : "";
    return objectUrl || "";
  }
  function isUsableSurfaceElement(element) {
    if (!element || typeof element !== "object") {
      return false;
    }
    if ("isConnected" in element) {
      return Boolean(element.isConnected);
    }
    return true;
  }
  function findPreferredSurfaceElement(elements, preferredProcessedUrl = "") {
    let processedMatch = null;
    let processedFallback = null;
    let plainFallback = null;
    for (const element of elements) {
      if (!isUsableSurfaceElement(element)) {
        continue;
      }
      const processedObjectUrl = readElementProcessedObjectUrl(element);
      if (processedObjectUrl && preferredProcessedUrl && processedObjectUrl === preferredProcessedUrl) {
        return element;
      }
      if (processedObjectUrl) {
        processedFallback ||= element;
        continue;
      }
      plainFallback ||= element;
    }
    processedMatch ||= processedFallback;
    return processedMatch || plainFallback || null;
  }
  function readProcessedSlotResource(session, slot) {
    const normalizedSlot = normalizeProcessedResourceSlot(slot);
    const resource = session?.derived?.processedSlots?.[normalizedSlot] || null;
    if (!resource?.objectUrl) {
      return null;
    }
    return {
      kind: "processed",
      url: resource.objectUrl,
      ...resource.blob ? { blob: resource.blob } : {},
      mimeType: resource.blobType || "image/png",
      processedMeta: resource.processedMeta,
      source: resource.processedFrom || "processed",
      slot: normalizedSlot
    };
  }
  function syncLegacyProcessedFields(session) {
    const previewResource = readProcessedSlotResource(session, "preview");
    const fullResource = readProcessedSlotResource(session, "full");
    const preferredResource = previewResource || fullResource;
    session.derived.processedBlobUrl = preferredResource?.url || "";
    session.derived.processedBlobType = preferredResource?.mimeType || "";
    session.derived.processedMeta = preferredResource?.processedMeta ?? null;
    session.derived.processedFrom = preferredResource?.source || "";
  }
  function buildOriginalResource(session) {
    if (!session?.sources?.originalUrl) {
      return null;
    }
    return {
      kind: "original",
      url: session.sources.originalUrl,
      mimeType: "",
      processedMeta: null,
      source: "original"
    };
  }
  function isFullQualityAction(action = "") {
    return action === "clipboard" || action === "download";
  }
  function createImageSessionStore({
    now = () => Date.now()
  } = {}) {
    const sessions = /* @__PURE__ */ new Map();
    const elementBindings = /* @__PURE__ */ new WeakMap();
    function getSession(sessionKey = "") {
      if (!sessionKey) {
        return null;
      }
      return sessions.get(sessionKey) || null;
    }
    function getOrCreateByAssetIds(assetIds = null) {
      const normalizedAssetIds = normalizeImageSessionAssetIds(assetIds);
      const sessionKey = buildImageSessionKey(normalizedAssetIds);
      if (!sessionKey) {
        return "";
      }
      let session = sessions.get(sessionKey);
      if (!session) {
        session = createSessionRecord(sessionKey, normalizedAssetIds, now());
        sessions.set(sessionKey, session);
        return sessionKey;
      }
      if (!session.assetIds) {
        session.assetIds = normalizedAssetIds;
      } else {
        session.assetIds = {
          responseId: session.assetIds.responseId || normalizedAssetIds.responseId,
          draftId: session.assetIds.draftId || normalizedAssetIds.draftId,
          conversationId: session.assetIds.conversationId || normalizedAssetIds.conversationId
        };
      }
      touchSession(session, now());
      return sessionKey;
    }
    function getByAssetIds(assetIds = null) {
      const sessionKey = buildImageSessionKey(assetIds);
      return sessionKey ? sessions.get(sessionKey) || null : null;
    }
    function attachElement(sessionKey, surface, element) {
      const session = getSession(sessionKey);
      if (!session || !element || typeof element !== "object") {
        return false;
      }
      detachElement(element);
      const normalizedSurface = normalizeSurfaceType(surface);
      session.surfaces[normalizedSurface].add(element);
      elementBindings.set(element, {
        sessionKey,
        surface: normalizedSurface
      });
      touchSession(session, now());
      return true;
    }
    function detachElement(element) {
      const binding = elementBindings.get(element);
      if (!binding) {
        return false;
      }
      const session = getSession(binding.sessionKey);
      if (session) {
        session.surfaces[binding.surface]?.delete(element);
        touchSession(session, now());
      }
      elementBindings.delete(element);
      return true;
    }
    function updateOriginalSource(sessionKey, sourceUrl = "") {
      const session = getSession(sessionKey);
      const normalizedUrl = typeof sourceUrl === "string" ? sourceUrl.trim() : "";
      if (!session || !normalizedUrl) {
        return false;
      }
      session.sources.originalUrl = normalizedUrl;
      touchSession(session, now());
      return true;
    }
    function updateSourceSnapshot(sessionKey, {
      sourceUrl = "",
      isPreviewSource = false
    } = {}) {
      const session = getSession(sessionKey);
      const normalizedUrl = typeof sourceUrl === "string" ? sourceUrl.trim() : "";
      if (!session || !normalizedUrl) {
        return false;
      }
      if (normalizedUrl.startsWith("blob:") || normalizedUrl.startsWith("data:")) {
        session.sources.currentBlobUrl = normalizedUrl;
      } else if (isPreviewSource) {
        session.sources.previewUrl = normalizedUrl;
      } else {
        session.sources.originalUrl ||= normalizedUrl;
      }
      touchSession(session, now());
      return true;
    }
    function updateProcessedResult(sessionKey, {
      slot = "preview",
      objectUrl = "",
      blob = null,
      blobType = "",
      processedMeta = null,
      processedFrom = ""
    } = {}) {
      const session = getSession(sessionKey);
      const normalizedObjectUrl = typeof objectUrl === "string" ? objectUrl.trim() : "";
      if (!session || !normalizedObjectUrl) {
        return false;
      }
      const normalizedSlot = normalizeProcessedResourceSlot(slot);
      if (!session.derived.processedSlots) {
        session.derived.processedSlots = createEmptyProcessedResourceSlots();
      }
      session.derived.processedSlots[normalizedSlot] = {
        objectUrl: normalizedObjectUrl,
        blob: blob instanceof Blob ? blob : null,
        blobType: typeof blobType === "string" ? blobType.trim() : "",
        processedMeta: processedMeta ?? null,
        processedFrom: typeof processedFrom === "string" ? processedFrom.trim() : ""
      };
      syncLegacyProcessedFields(session);
      const timestamp = Number(now()) || Date.now();
      touchSession(session, timestamp);
      session.timestamps.lastProcessedAt = timestamp;
      return true;
    }
    function markProcessing(sessionKey, surface, status, error = "") {
      const session = getSession(sessionKey);
      if (!session) {
        return false;
      }
      const normalizedSurface = normalizeSurfaceType(surface);
      session.state[normalizedSurface] = typeof status === "string" ? status : "idle";
      session.state.lastError = typeof error === "string" ? error : "";
      touchSession(session, now());
      return true;
    }
    function getBestResource(sessionKey, action = "display") {
      const session = getSession(sessionKey);
      if (!session) {
        return null;
      }
      const fullProcessedResource = readProcessedSlotResource(session, "full");
      const previewProcessedResource = readProcessedSlotResource(session, "preview");
      if (isFullQualityAction(action)) {
        if (fullProcessedResource) {
          return fullProcessedResource;
        }
        const originalResource2 = buildOriginalResource(session);
        if (originalResource2) {
          return originalResource2;
        }
      } else {
        if (previewProcessedResource) {
          return previewProcessedResource;
        }
        if (fullProcessedResource) {
          return fullProcessedResource;
        }
      }
      const originalResource = buildOriginalResource(session);
      if (originalResource) {
        return originalResource;
      }
      if (session.sources.previewUrl) {
        return {
          kind: "preview",
          url: session.sources.previewUrl,
          mimeType: "",
          processedMeta: null,
          source: "preview"
        };
      }
      if (session.sources.currentBlobUrl) {
        return {
          kind: "blob",
          url: session.sources.currentBlobUrl,
          mimeType: "",
          processedMeta: null,
          source: "blob"
        };
      }
      return null;
    }
    function getPreferredElement(sessionKey, action = "display") {
      const session = getSession(sessionKey);
      if (!session) {
        return null;
      }
      const preferredResource = getBestResource(sessionKey, action);
      const preferredProcessedUrl = preferredResource?.kind === "processed" ? preferredResource.url || "" : "";
      const orderedSurfaces = ["preview", "fullscreen", "unknown"];
      for (const surface of orderedSurfaces) {
        const preferredElement = findPreferredSurfaceElement(
          session.surfaces?.[surface] || [],
          preferredProcessedUrl
        );
        if (preferredElement) {
          return preferredElement;
        }
      }
      return null;
    }
    function getSnapshot(sessionKey) {
      const session = getSession(sessionKey);
      if (!session) {
        return null;
      }
      return {
        sessionKey: session.sessionKey,
        assetIds: session.assetIds ? { ...session.assetIds } : null,
        sources: { ...session.sources },
        derived: {
          ...session.derived,
          processedSlots: {
            preview: {
              ...session.derived.processedSlots.preview,
              blob: session.derived.processedSlots.preview.blob || null
            },
            full: {
              ...session.derived.processedSlots.full,
              blob: session.derived.processedSlots.full.blob || null
            }
          }
        },
        state: { ...session.state },
        surfaces: {
          previewCount: session.surfaces.preview.size,
          fullscreenCount: session.surfaces.fullscreen.size,
          unknownCount: session.surfaces.unknown.size
        },
        timestamps: { ...session.timestamps }
      };
    }
    return {
      buildSessionKey: buildImageSessionKey,
      getOrCreateByAssetIds,
      getByAssetIds,
      getSnapshot,
      getBestResource,
      getPreferredElement,
      attachElement,
      detachElement,
      updateOriginalSource,
      updateSourceSnapshot,
      updateProcessedResult,
      markProcessing
    };
  }
  var defaultImageSessionStore = createImageSessionStore();
  function getDefaultImageSessionStore() {
    return defaultImageSessionStore;
  }

  // src/shared/originalBlob.js
  function shouldFetchBlobDirectly(sourceUrl) {
    return typeof sourceUrl === "string" && (sourceUrl.startsWith("blob:") || sourceUrl.startsWith("data:"));
  }
  function isRuntimeBlobUrl(sourceUrl) {
    return typeof sourceUrl === "string" && sourceUrl.startsWith("blob:");
  }
  function shouldPreferRenderedCapture(sourceUrl) {
    return isGeminiPreviewAssetUrl(sourceUrl);
  }
  async function captureRenderedBlob({
    image,
    captureRenderedImageBlob
  }) {
    if (typeof captureRenderedImageBlob !== "function") {
      throw new Error("Rendered capture unavailable");
    }
    return captureRenderedImageBlob(image);
  }
  async function acquireOriginalBlob({
    sourceUrl,
    image,
    fetchBlobFromBackground: fetchBlobFromBackground2,
    fetchBlobDirect: fetchBlobDirect2,
    captureRenderedImageBlob,
    validateBlob,
    preferRenderedCaptureForPreview = true,
    preferRenderedCaptureForBlobUrl = false,
    allowRenderedCaptureFallbackOnValidationFailure = true
  }) {
    const normalizedSourceUrl = typeof sourceUrl === "string" ? sourceUrl.trim() : "";
    if (preferRenderedCaptureForPreview && shouldPreferRenderedCapture(normalizedSourceUrl)) {
      return captureRenderedBlob({
        image,
        captureRenderedImageBlob
      });
    }
    if (preferRenderedCaptureForBlobUrl && isRuntimeBlobUrl(normalizedSourceUrl)) {
      return captureRenderedBlob({
        image,
        captureRenderedImageBlob
      });
    }
    if (isGeminiGeneratedAssetUrl(normalizedSourceUrl)) {
      const blob = await fetchBlobFromBackground2(normalizedSourceUrl);
      if (typeof validateBlob === "function") {
        try {
          await validateBlob(blob);
        } catch (error) {
          if (!allowRenderedCaptureFallbackOnValidationFailure) {
            throw error;
          }
          return captureRenderedBlob({
            image,
            captureRenderedImageBlob
          });
        }
      }
      return blob;
    }
    if (shouldFetchBlobDirectly(normalizedSourceUrl)) {
      return fetchBlobDirect2(normalizedSourceUrl);
    }
    return captureRenderedBlob({
      image,
      captureRenderedImageBlob
    });
  }

  // src/shared/domAdapter.js
  var GEMINI_IMAGE_CONTAINER_SELECTOR = "generated-image,.generated-image-container";
  var GEMINI_FULLSCREEN_CONTAINER_SELECTOR = 'expansion-dialog,[role="dialog"],.image-expansion-dialog-panel,.cdk-overlay-pane';
  var GEMINI_UPLOADER_PREVIEW_SELECTOR = '[data-test-id="image-preview"],uploader-file-preview,uploader-file-preview-container,.attachment-preview-wrapper,.file-preview-container';
  var MIN_GEMINI_IMAGE_EDGE = 128;
  var MAX_CONTAINER_SEARCH_DEPTH = 4;
  var MIN_ACTION_BUTTONS = 3;
  var GEMINI_DRAFT_ID_ATTRIBUTE = "data-test-draft-id";
  function normalizeGeminiAssetId(value, prefix) {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    if (!trimmed.startsWith(prefix) || trimmed.length <= prefix.length) {
      return null;
    }
    return trimmed;
  }
  function parseGeminiAssetIdsFromJslog(jslog = "") {
    if (typeof jslog !== "string" || jslog.length === 0) {
      return null;
    }
    const responseId = normalizeGeminiAssetId(jslog.match(/"((?:r|resp)_[^"]+)"/)?.[1] || null, "r_");
    const conversationId = normalizeGeminiAssetId(jslog.match(/"((?:c|conv)_[^"]+)"/)?.[1] || null, "c_");
    const draftId = normalizeGeminiAssetId(jslog.match(/"((?:rc|draft)_[^"]+)"/)?.[1] || null, "rc_");
    if (!responseId && !conversationId && !draftId) {
      return null;
    }
    return {
      responseId,
      draftId,
      conversationId
    };
  }
  function getAttributeValue(element, attributeName) {
    if (!element || typeof element.getAttribute !== "function") {
      return "";
    }
    return String(element.getAttribute(attributeName) || "").trim();
  }
  function getClosestElement(element, selector) {
    if (!element || typeof element.closest !== "function") {
      return null;
    }
    return element.closest(selector);
  }
  function collectGeminiMetadataElements(img) {
    const elements = [];
    const seen = /* @__PURE__ */ new Set();
    const pushElement = (element) => {
      if (!element || typeof element !== "object" || seen.has(element)) return;
      seen.add(element);
      elements.push(element);
    };
    pushElement(img);
    pushElement(getClosestElement(img, "single-image"));
    pushElement(getClosestElement(img, `[${GEMINI_DRAFT_ID_ATTRIBUTE}]`));
    pushElement(getClosestElement(img, GEMINI_IMAGE_CONTAINER_SELECTOR));
    let current = img?.parentElement || null;
    let depth = 0;
    while (current && depth < MAX_CONTAINER_SEARCH_DEPTH) {
      pushElement(current);
      current = current.parentElement || null;
      depth += 1;
    }
    return elements;
  }
  function getMediaEdgeSize(element) {
    const naturalWidth = Number(element?.naturalWidth) || 0;
    const naturalHeight = Number(element?.naturalHeight) || 0;
    const width = Number(element?.width) || 0;
    const height = Number(element?.height) || 0;
    const clientWidth = Number(element?.clientWidth) || 0;
    const clientHeight = Number(element?.clientHeight) || 0;
    return {
      width: Math.max(naturalWidth, width, clientWidth),
      height: Math.max(naturalHeight, height, clientHeight)
    };
  }
  function hasAnyGeminiAssetIds(assetIds) {
    return Boolean(assetIds?.responseId || assetIds?.draftId || assetIds?.conversationId);
  }
  function isBlobOrDataImageSource(sourceUrl) {
    return sourceUrl.startsWith("blob:") || sourceUrl.startsWith("data:");
  }
  function isInsideGeminiFullscreenContainer(img) {
    return Boolean(getClosestElement(img, GEMINI_FULLSCREEN_CONTAINER_SELECTOR));
  }
  function isGeminiUploaderPreviewImage(img) {
    return Boolean(getClosestElement(img, GEMINI_UPLOADER_PREVIEW_SELECTOR));
  }
  function resolveCandidateImageUrl(img) {
    if (!img || typeof img !== "object") return "";
    if (img?.dataset?.gwrPreviewImage === "true") return "";
    const explicitSource = typeof img?.dataset?.gwrSourceUrl === "string" ? img.dataset.gwrSourceUrl.trim() : "";
    if (explicitSource) return explicitSource;
    const stableSource = typeof img?.dataset?.gwrStableSource === "string" ? img.dataset.gwrStableSource.trim() : "";
    if (stableSource) {
      const currentSrc2 = typeof img?.currentSrc === "string" ? img.currentSrc.trim() : "";
      const src2 = typeof img?.src === "string" ? img.src.trim() : "";
      if (currentSrc2.startsWith("blob:") || currentSrc2.startsWith("data:") || src2.startsWith("blob:") || src2.startsWith("data:")) {
        return stableSource;
      }
    }
    const currentSrc = typeof img?.currentSrc === "string" ? img.currentSrc.trim() : "";
    if (currentSrc) return currentSrc;
    const src = typeof img?.src === "string" ? img.src.trim() : "";
    return src;
  }
  function isProcessableGeminiImageElement(img) {
    if (!img || typeof img.closest !== "function") return false;
    if (img?.dataset?.gwrPreviewImage === "true") return false;
    if (isGeminiUploaderPreviewImage(img)) return false;
    const knownContainer = img.closest(GEMINI_IMAGE_CONTAINER_SELECTOR);
    const sourceUrl = resolveCandidateImageUrl(img);
    if (isGeminiGeneratedAssetUrl(sourceUrl)) {
      if (knownContainer) return true;
      return hasMeaningfulGeminiImageSize(img);
    }
    if (knownContainer && isBlobOrDataImageSource(sourceUrl)) {
      if (isInsideGeminiFullscreenContainer(img)) {
        return true;
      }
      if (hasAnyGeminiAssetIds(extractGeminiImageAssetIds(img))) {
        return true;
      }
    }
    return shouldUseRenderedImageFallback(img);
  }
  function getGeminiImageContainerSelector() {
    return GEMINI_IMAGE_CONTAINER_SELECTOR;
  }
  function getGeminiImageQuerySelector() {
    return GEMINI_IMAGE_CONTAINER_SELECTOR.split(",").map((selector) => `${selector.trim()} img`).join(",");
  }
  function hasMeaningfulGeminiImageSize(img) {
    const { width, height } = getMediaEdgeSize(img);
    return width >= MIN_GEMINI_IMAGE_EDGE || height >= MIN_GEMINI_IMAGE_EDGE;
  }
  function getPreferredGeminiImageContainer(img) {
    if (!img || typeof img !== "object") return null;
    const knownContainer = typeof img.closest === "function" ? img.closest(GEMINI_IMAGE_CONTAINER_SELECTOR) : null;
    if (knownContainer) return knownContainer;
    let current = img.parentElement || null;
    let depth = 0;
    while (current && depth < MAX_CONTAINER_SEARCH_DEPTH) {
      if (current.tagName && current.tagName !== "IMG") {
        return current;
      }
      current = current.parentElement || null;
      depth += 1;
    }
    return img.parentElement || null;
  }
  function extractGeminiImageAssetIds(img) {
    const assetIds = {
      responseId: null,
      draftId: null,
      conversationId: null
    };
    if (!img || typeof img !== "object") {
      return assetIds;
    }
    const responseIdFromDataset = normalizeGeminiAssetId(
      typeof img?.dataset?.gwrResponseId === "string" ? img.dataset.gwrResponseId : null,
      "r_"
    );
    if (responseIdFromDataset) {
      assetIds.responseId = responseIdFromDataset;
    }
    const draftIdFromDataset = normalizeGeminiAssetId(
      typeof img?.dataset?.gwrDraftId === "string" ? img.dataset.gwrDraftId : null,
      "rc_"
    );
    if (draftIdFromDataset) {
      assetIds.draftId = draftIdFromDataset;
    }
    const conversationIdFromDataset = normalizeGeminiAssetId(
      typeof img?.dataset?.gwrConversationId === "string" ? img.dataset.gwrConversationId : null,
      "c_"
    );
    if (conversationIdFromDataset) {
      assetIds.conversationId = conversationIdFromDataset;
    }
    for (const element of collectGeminiMetadataElements(img)) {
      if (!assetIds.draftId) {
        assetIds.draftId = normalizeGeminiAssetId(
          getAttributeValue(element, GEMINI_DRAFT_ID_ATTRIBUTE),
          "rc_"
        );
      }
      const parsed = parseGeminiAssetIdsFromJslog(getAttributeValue(element, "jslog"));
      if (!parsed) continue;
      assetIds.responseId ||= parsed.responseId;
      assetIds.draftId ||= parsed.draftId;
      assetIds.conversationId ||= parsed.conversationId;
      if (assetIds.responseId && assetIds.draftId && assetIds.conversationId) {
        break;
      }
    }
    return assetIds;
  }
  function hasNearbyActionCluster(img) {
    let current = img?.parentElement || null;
    let depth = 0;
    while (current && depth < MAX_CONTAINER_SEARCH_DEPTH) {
      const buttons = typeof current.querySelectorAll === "function" ? current.querySelectorAll('button,[role="button"]') : [];
      if ((buttons?.length || 0) >= MIN_ACTION_BUTTONS) {
        return true;
      }
      current = current.parentElement || null;
      depth += 1;
    }
    return false;
  }
  function shouldUseRenderedImageFallback(img) {
    return hasMeaningfulGeminiImageSize(img) && hasNearbyActionCluster(img);
  }

  // src/core/embeddedAlphaMaps.js
  var EMBEDDED_ALPHA_MAP_LENGTHS = {
    48: 48 * 48,
    96: 96 * 96,
    "96-20260520": 96 * 96
  };
  var EMBEDDED_ALPHA_MAP_BASE64 = {
    48: "gYAAPIGAgDuBgIA7AAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAIGAgDuBgIA7gYCAOwAAAAAAAAAAgYCAOwAAAADj4uI+4eDgPoGAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA7gYAAPIGAgDuBgIA7gYAAPMHAQDyBgIA7gYCAO4GAgDuBgIA7gYAAPIGAgDvBwEA8gYAAPIGAgDuBgIA7AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAAAAAAAAAAAAAAAAAIGAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAO4WEBD6BgAA/gYAAP4GAAD4AAAAAgYAAPAAAAACBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8wcBAPIGAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAO4GAADyBgAA8gYCAOwAAAAAAAAAAgYAAPIGAgDsAAAAAAAAAAIGAgDsAAAAAgYCAO5GQkD6BgAA/gYAAP5GQkD4AAAAAgYCAOwAAAACBgIA7gYCAO4GAgDuBgAA8gYAAPAAAAACBgAA8wcBAPMHAQDyBgIA7gYCAO4GAADyBgAA8gYAAPMHAQDyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADwAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYCAO4GAgDsAAAAAgYCAO+Hg4D6BgAA/gYAAP/Hw8D4AAAAAgYCAO4GAgDuBgIA7gYAAPIGAgDuBgAA8wcBAPIGAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAADyBgAA8gYAAPIGAgDuBgIA7gYCAO4GAADyBgAA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDuBgIA7AAAAAAAAAACBgIA7AAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAgYAAPoGAAD+BgAA/gYAAP4GAAD+BgAA+AAAAAAAAAACBgIA7gYAAPAAAAACBgAA8gYAAPIGAgDuBgIA7gYCAOwAAAADBwEA8wcBAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7AAAAAIGAADwAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7gYCAOwAAAAAAAAAAgYCAOwAAAAAAAAAAAAAAAAAAAACBgIA7AAAAAAAAAACBgIA7oaCgPoGAAD+BgAA/gYAAP4GAAD/BwMA+AAAAAAAAAACBgIA7AAAAAIGAgDuBgAA8gYAAPAAAAACBgIA7gYCAO4GAgDuBgAA8wcBAPMHAQDzBwEA8gYCAO4GAgDsAAAAAAAAAAIGAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAwcBAPIGAgDuBgIA7gYCAOwAAAAAAAAAAgYCAO4GAgDuBgIA7gYAAPIGAADwAAAAAAAAAAIGAADyJiIg9gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYCAPQAAAACBgIA7AAAAAAAAAAAAAAAAgYCAO4GAADyBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7AAAAAAAAAAAAAAAAAAAAAIGAADwAAAAAgYCAO4GAADyBgIA7gYCAOwAAAAAAAAAAgYCAO8HAQDyBgIA7gYCAO4GAgDsAAAAAgYCAO4GAgDuhoKA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/o6KiPoGAgDuBgAA8AAAAAIGAgDuBgIA7gYCAO8HAQDyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPAAAAAAAAAAAgYCAO4GAADyBgIA7gYAAPIGAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgAA8gYCAO4GAADyBgAA8gYCAO4mIiD2BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD6BgAA8gYCAO4GAADwAAAAAgYCAO4GAADyBgIA7wcBAPIGAADyBgAA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgIA7gYCAO4GAADyBgAA8gYCAOwAAAAAAAAAAgYCAO4GAgDuBgIA7AAAAAIGAADyBgIA7AAAAAIGAgDuBgIA7AAAAAIGAgDsAAAAAgYCAOwAAAACBgIA7gYCAO+Hg4D6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP8HAwD6BgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDvBwEA8wcBAPMHAQDyBgAA8wcBAPIGAADyBgIA7gYCAO4GAADyBgAA8gYAAPIGAgDsAAAAAAAAAAIGAgDuBgAA8AAAAAIGAgDuBgIA7AAAAAAAAAAAAAAAAgYAAPIGAgDuBgIA7gYAAPAAAAACBgIA7gYCAPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4GA+AAAAAAAAAACBgAA8gYAAPMHAQDyBgIA7gYAAPIGAADyBgIA7gYAAPIGAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7AAAAAAAAAACBgIA7AAAAAAAAAACBgIA7gYCAO8HAQDwAAAAAgYCAO4GAADwAAAAAgYAAPAAAAACBgAA8gYCAOwAAAACBgIA9gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/x8PA+wcDAPYGAgDuBgAA8wcBAPIGAADyBgAA8gYAAPIGAADwAAAAAgYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYAAPIGAgDuBgIA7gYCAOwAAAACBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7AAAAAMHAQDyBgAA8gYCAO4GAgD3h4OA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/4eDgPoGAAD2BgIA7gYCAOwAAAACBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAgDuBgAA8gYCAOwAAAACBgIA7AAAAAAAAAACBgIA7AAAAAIGAgDsAAAAAgYCAOwAAAACBgIA7gYCAO4GAgDuBgIA7gYCAO9PS0j6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP8HAwD6BgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAgDuBgAA8gYCAO4GAgDuBgIA7AAAAAAAAAACBgIA7AAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAgYAAPIGAgDuBgIA7o6KiPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+hoKA+gYCAOwAAAACBgIA7gYCAO4GAgDvBwEA8gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYAAPIGAgDuBgIA7AAAAAAAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAIGAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDuhoKA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/oaCgPgAAAACBgIA7gYCAO4GAgDvBwEA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7AAAAAIGAADwAAAAAgYCAO4GAgDsAAAAAAAAAAIGAgDsAAAAAAAAAAAAAAACBgIA7gYAAPcHAwD6BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP9HQ0D6BgIA9gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7wcBAPIGAgDzBwEA8gYAAPAAAAACBgIA7gYCAOwAAAACBgIA7gYCAOwAAAACBgIA7gYCAO4GAgDuBgIA7AAAAAAAAAADBwMA94eDgPoGAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4OA+iYiIPYGAgDyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAgDuBgAA8gYAAPIGAgDuBgIA7gYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAIGAgDsAAAAAAAAAAOHgYD7x8PA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4WEhD6BgIA7gYCAO4GAADzBwEA8gYAAPMHAQDzBwEA8gYCAO4GAgDsAAAAAgYAAPIGAgDsAAAAAgYCAOwAAAAAAAAAAgYAAPIGAgDuBgAA+wcDAPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4OA+gYCAPYGAADzBwEA8gYAAPIGAADyBgAA8gYAAPIGAgDuBgIA7AAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYCAPaOioj6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP6GgoD6BgIA9gYAAPIGAgDuBgAA8gYAAPIGAgDuBgIA7AAAAAIGAgDsAAAAAgYCAO4WEBD7BwMA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/oaCgPoGAAD6BgIA7gYAAPIGAgDuBgIA7AAAAAIGAAD6RkJA+8fDwPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4OA+kZCQPoGAAD6BgIA84eDgPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/j4uI+4eDgPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4OA+gYCAO4GAAD6RkJA+4eDgPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/x8PA+kZCQPoGAAD6BgIA7gYCAO8HAQDwAAAAAgYCAO4GAAD6hoKA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/wcDAPoGAAD6BgAA8gYAAPIGAgDuBgIA7AAAAAIGAgDuBgIA7AAAAAAAAAACBgAA8gYCAPaOioj6BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP6Oioj6JiIg9gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAADyBgIA7gYCAOwAAAAAAAAAAgYCAO4GAADyBgIA94eDgPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/BwMA+gYAAPoGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgD6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/8/LyPuXkZD6BgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDsAAAAAgYCAOwAAAACBgIA7AAAAAAAAAAAAAAAAgYAAPAAAAACBgIA94+LiPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4OA+wcDAPYGAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDsAAAAAgYCAOwAAAACBgIA7AAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYCAPdHQ0D6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP8HAwD6BgAA9gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADyBgIA7gYCAO4GAgDsAAAAAAAAAAAAAAAAAAAAAgYCAO4GAgDuhoKA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/oaCgPsHAQDzBwEA8gYAAPIGAgDuBgAA8gYAAPIGAgDuBgIA7wcBAPMHAQDyBgAA8gYAAPIGAgDsAAAAAgYCAO4GAgDsAAAAAgYCAO4GAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAAAAAACBgIA7gYCAO4GAADyBgIA7oaCgPoGAAD+BgAA/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+hoKA+gYCAO4GAgDyBgIA8gYAAPIGAADyBgAA8gYAAPIGAgDuBgIA7wcBAPMHAQDyBgIA7gYAAPIGAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgAA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYCAO8PCwj6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP9HQ0D6BgAA8gYAAPMHAQDzBwEA8gYCAOwAAAACBgIA7gYAAPIGAADyBgAA8wcBAPMHAQDyBgIA7gYCAO8HAQDzBwEA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAPMHAQDyBgAA8wcBAPIGAADzBwEA8gYCAO4GAgDuBgIA7gYCAO6GgID3j4uI+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/4eDgPoGAgD2BgAA8wcBAPMHAQDzBwEA8gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYCAPMHAQDwAAAAAgYCAO8HAQDzBwEA8gYAAPIGAADyBgAA8gYCAO4GAADyBgAA8AAAAAAAAAACBgAA8wcBAPIGAADzBwEA8gYAAPIGAADwAAAAAgYCAO4GAADzJyMg98fDwPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYCAPQAAAACBgAA8gYAAPAAAAAAAAAAAgYCAO4GAgDuBgAA8wcBAPIGAADyBgIA7AAAAAAAAAACBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYAAPMHAQDyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAADyBgAA8gYAAPIGAADyBgIA7gYCAO4GAADyBgAA84eBgPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgIA+gYCAO4GAgDvBwEA8gYAAPIGAgDsAAAAAgYCAO4GAgDvBwEA8wcBAPIGAgDuBgAA8gYCAOwAAAAAAAAAAAAAAAIGAgDuBgIA7gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7AAAAAIGAgDuBgAA8gYAAPIGAADyBgAA8AAAAAMHAwD6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP+Hg4D6BgIA7gYCAO4GAgDuBgAA8gYAAPAAAAACBgAA8gYCAO4GAgDuBgAA8gYCAO4GAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPMHAQDyBgAA8gYCAO4GAAD6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAgD2BgIA7gYCAOwAAAACBgAA8gYAAPIGAgDuBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPAAAAAAAAAAAgYCAOwAAAACBgAA8gYAAPIGAADyBgIA7gYCAOwAAAAChoKA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/oaCgPoGAgDuBgIA7gYCAO4GAgDuBgAA8wcBAPAAAAACBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPAAAAACBgIA7gYCAO4GAADyBgAA8gYAAPIGAgDuBgIA7AAAAAIGAgDuBgIA9gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYCAPYGAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDsAAAAAw8LCPoKBAT+CgQE/gYAAP4GAAD+hoKA+gYCAO4GAADyBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDsAAAAAgYAAPIGAADyBgIA7AAAAAIGAgDuBgIA7gYAAPMHAQDyBgIA7gYAAPoKBAT+BgAA/gYAAP4GAAD+BgAA+gYCAO4GAADyBgAA8AAAAAIGAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAgDuBgIA7gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYAAPAAAAAAAAAAAgYAAPIGAADyBgIA7gYCAO/Py8j6BgAA/gYAAP+Hg4D6BgIA7gYCAO4GAADzBwEA8gYCAO4GAgDuBgAA8gYAAPAAAAAAAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAgDsAAAAAgYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgIA7gYCAO5OSkj6BgAA/gYAAP5OSkj6BgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYCAO4GAADyBgIA7AAAAAIGAgDvBwEA8wcBAPIGAgDsAAAAAgYCAO4GAgDuBgAA8gYAAPIGAAD6BgAA/gYAAP4WEBD6BgIA7gYCAO4GAADyBgAA8gYAAPIGAADwAAAAAgYCAOwAAAACBgIA7gYAAPIGAADyBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgIA7AAAAAIGAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA7gYCAOwAAAADBwEA8gYAAPIGAgDvh4OA+4eDgPoGAgDuBgIA7gYCAO4GAADyBgAA8gYAAPIGAADyBgIA7AAAAAIGAgDsAAAAAgYAAPIGAADyBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7",
    96: "gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDwAAAAAwcBAPMHAQDyBgIA8wcBAPIGAADyhoKA8gYAAPIGAADyBgAA8AAAAAIGAADyBgIA7gYCAO4GAgDuBgIA7wcBAPIGAADzBwEA8gYCAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPIGAADwAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPOXkZD7z8vI+4+LiPu3sbD6BgIA7wcBAPAAAAACBgAA8gYCAO4GAADyBgIA8gYCAPIGAADyBgIA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYAAPIGAgDyBgIA8gYCAPIGAADzBwEA8gYCAO8HAQDyBgAA8gYAAPIGAgDuBgAA8wcBAPMHAQDyBgAA8wcBAPMHAQDyBgIA8wcBAPMHAQDyBgIA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8oaCgPIGAgDyBgIA8wcBAPIGAgDyBgAA8wcBAPIGAgDvBwEA8wcBAPIGAgDyBgAA8gYAAPMHAQDzBwEA8gYCAO4GAADyBgIA8wcBAPIGAADyBgAA8gYCAO4GAgDsAAAAAgYCAOwAAAAAAAAAAgYAAPIGAADzBwEA8wcBAPIGAgDvBwEA8wcBAPIGAADzBwEA8oaCgPMHAQDzBwEA8gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAAAAAACBgAA8gYCAPYGAAD+BgAA/goEBP4KBAT+RkBA9gYAAPAAAAACBgIA7gYAAPIGAADyBgAA8wcBAPMHAQDyBgAA8gYAAPIGAADzBwEA8gYCAPMHAQDzBwEA8gYCAO4GAgDuBgAA8gYAAPIGAADyBgIA7gYAAPAAAAACBgAA8AAAAAIGAgDuBgIA7gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYAAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcDAPKGgoDyBgIA8oaCgPIGAgDyhoKA8gYCAOwAAAACBgAA8gYCAO4GAADyBgIA8wcBAPIGAADwAAAAAgYCAO4GAgDvBwEA8gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYCAOwAAAACBgIA7gYCAOwAAAACBgIA7gYCAO4GAgDsAAAAAgYCAO4GAADyBgAA8gYAAPMHAQDzBwEA8gYCAPMHAQDzBwEA8AAAAAIGAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO4GAADyBgAA8paQkPoGAAD+BgAA/goEBP4GAAD/FxEQ+AAAAAAAAAACBgIA7gYAAPIGAgDsAAAAAAAAAAIGAgDuBgIA7gYAAPKGgoDyBgIA8wcBAPIGAgDyBgIA8gYAAPAAAAACBgIA7gYAAPIGAADzBwEA8gYCAPIGAgDyBgAA8wcBAPKGgoDzBwEA8gYAAPIGAADyBgIA8gYCAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYCAPMHAQDyBgAA8gYCAPMHAQDyBgIA8gYCAPMHAQDzBwEA8AAAAAIGAgDuBgIA7gYAAPIGAADyhoKA8gYAAPMHAQDwAAAAAgYCAO4GAADyBgAA8AAAAAAAAAAAAAAAAgYAAPIGAADyBgIA7AAAAAIGAgDsAAAAAgYCAO4GAgDsAAAAAgYCAO4GAADyBgIA7gYCAOwAAAACBgIA7gYCAPMHAQDyBgAA8gYCAPIGAgDuBgAA8AAAAAIGAgDsAAAAAAAAAAAAAAACBgIA7gYAAPIGAADzBwEA8paSkPoGAAD+BgAA/goEBP4KBAT+hoKA+gYCAO4GAgDuBgIA7gYCAO4GAgDsAAAAAAAAAAIGAgDuBgAA8gYCAPIGAgDzBwEA8gYAAPMHAQDyBgIA8gYCAPIGAADyBgAA8wcBAPIGAADzBwEA8gYCAPIGAgDyBgIA8gYCAPMHAQDyBgIA8gYAAPMHAQDyBgIA8oaCgPIGAgDyBgAA8gYCAO8HAQDzBwEA8oaCgPIGAgDzBwEA8gYCAPMHAQDyhoKA8gYCAPMHAQDzBwEA8AAAAAAAAAACBgIA7wcBAPKGgoDyBgIA8gYCAPMHAQDyBgIA7gYAAPIGAgDuBgIA7AAAAAAAAAADBwEA8gYCAO8HAQDzBwEA8AAAAAIGAADyBgIA7gYCAOwAAAACBgAA8AAAAAIGAgDsAAAAAAAAAAAAAAACBgAA8gYCAPMHAQDyBgAA8gYAAPMHAQDyBgAA8gYAAPIGAgDuBgIA8wcBAPAAAAACBgIA7AAAAAIGAgDvBwEA85eTkPoGAAD+BgAA/gYAAP4GAAD/z8vI+gYAAPMHAQDyBgIA7gYAAPMHAQDyBgIA7gYAAPMHAQDzBwEA8gYCAPIGAgDyBgIA8wcBAPIGAgDyBgIA8wcBAPIGAADyBgIA7gYCAO8HAQDyBgIA8oaCgPIGAgDyBgIA8gYCAPIGAgDyBgIA8gYCAPMHAQDzBwEA8wcBAPIGAgDsAAAAAwcBAPIGAADzBwEA8gYCAPMHAQDzBwEA8gYAAPKGgoDyBgIA8oaCgPIGAgDzBwEA8gYCAOwAAAADBwEA8wcBAPMHAQDyBgIA8gYCAPIGAgDzBwEA8gYAAPIGAgDyBgIA8AAAAAIGAgDuBgIA7gYCAO4GAADzBwEA8gYAAPIGAgDsAAAAAgYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7AAAAAIGAgDuBgAA8gYCAPIGAgDyBgIA8gYCAPIGAgDuBgIA8oaCgPIGAADyBgIA8AAAAAIGAADyBgIA8gYAAPIGAADyFhAQ+goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/iYgIPoGAADyBgAA8gYAAPMHAQDzBwEA8gYAAPIGAgDuBgAA8wcBAPIGAgDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAADyBgAA8gYCAO8HAQDzBwEA8wcBAPIGAgDyBgIA8gYCAPKGgoDzBwEA8gYAAPMHAQDyBgIA8gYCAPIGAADyBgIA7wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDzBwEA8gYCAPMHAQDzBwEA8gYCAO4GAADyBgIA7gYCAO4GAgDyBgIA8wcBAPMHAQDyBgIA8wcBAPAAAAACBgIA7AAAAAIGAADyBgAA8gYCAO4GAgDvBwEA8gYCAO4GAgDuBgAA8wcBAPMHAQDzBwEA8wcBAPIGAADwAAAAAgYCAO4GAADzBwEA8gYAAPIGAADyBgAA8wcBAPIGAADyBgIA7gYCAPIGAADyBgIA7gYAAPIGAgDuBgAA8gYAAPIGAADylpKQ+goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/k5KSPoGAADyBgAA8gYAAPIGAADyBgIA8wcBAPIGAADyBgIA7gYAAPIGAADzBwEA8wcBAPKGgoDzBwEA8gYCAPIGAADyBgAA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgAA8gYAAPMHAQDzBwEA8wcBAPIGAADzBwEA8gYAAPMHAQDzBwMA8oaCgPIGAgDyBgIA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8gYCAO8HAQDyBgAA8gYAAPMHAQDzBwEA8gYAAPIGAgDyBgIA8gYAAPIGAADyBgIA7gYAAPMHAQDyBgIA8gYCAO4GAgDsAAAAAgYAAPMHAQDzBwEA8wcBAPIGAgDuBgAA8wcBAPAAAAACBgAA8gYAAPIGAADyBgAA8gYCAO4GAgDvBwEA8gYCAO4GAgDuBgIA7AAAAAIGAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDvj4uI+goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/8/LyPoGAADyBgAA8gYAAPIGAADyBgIA8wcBAPMHAQDyBgIA8wcBAPIGAADzBwEA8gYAAPMHAQDzBwEA8gYCAO4GAADyBgAA8gYAAPIGAADyBgIA7wcBAPIGAgDzBwEA8wcBAPIGAgDyBgAA8gYCAO8HAQDzBwEA8gYAAPMHAQDyBgIA8wcBAPIGAgDzBwEA8oaCgPKGgoDyBgIA8gYCAPIGAgDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAgDuBgAA8gYCAPMHAQDyBgIA7wcBAPIGAADzBwEA8gYAAPIGAADyBgIA8gYCAO4GAgDuBgAA8wcBAPIGAgDyBgIA7gYAAPIGAADyBgAA8gYAAPAAAAACBgAA8gYAAPIGAADzBwEA8gYAAPMHAQDyBgIA8wcBAPIGAADyBgIA7gYCAO4GAgDuBgAA8gYCAO4GAgDzBwEA8wcBAPKmoKD6BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4WEBD7BwEA8gYAAPIGAgDvBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADzBwEA8gYAAPIGAgDuBgIA7gYCAO4GAgDvBwEA8wcBAPIGAADyBgIA8gYAAPIGAgDsAAAAAgYCAO4GAgDuBgIA8wcBAPMHAQDyBgIA8wcBAPIGAADyBgIA8oaCgPIGAgDyBgAA8gYAAPIGAgDyBgIA8oaCgPIGAgDyBgIA8gYCAO8HAQDyBgIA7gYCAOwAAAACBgIA7wcBAPIGAADyBgIA7wcBAPIGAgDuBgAA8gYAAPMHAQDyBgAA8gYAAPIGAgDuBgAA8wcBAPIGAgDyBgAA8wcBAPAAAAACBgIA7AAAAAIGAADyBgAA8gYAAPIGAADyBgAA8gYAAPIGAADzBwEA8wcBAPIGAgDuBgIA7AAAAAIGAgDuBgIA7gYCAO4GAADzBwEA8wcBAPLOysj6CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP8PCwj6BgAA8AAAAAIGAgDvBwEA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgAA8gYAAPMHAQDyBgAA8gYCAO4GAgDsAAAAAgYAAPIGAADzBwEA8gYAAPMHAQDyBgAA8gYCAPAAAAACBgIA7gYAAPIGAADzBwEA8gYCAPIGAgDyBgIA8gYCAPIGAgDyhoKA8gYCAPIGAADyBgIA8wcBAPMHAQDzBwEA8wcDAPIGAgDyBgIA8wcBAPIGAADyBgIA8wcBAPIGAgDuBgIA7gYCAO4GAgDvBwEA8wcBAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYAAPMHAQDzBwEA8gYAAPIGAgDyBgIA7gYCAO4GAgDuBgIA7gYCAO8HAQDyBgAA8gYCAPIGAADyBgAA8gYCAO4GAgDzBwEA8wcBAPIGAgDuBgIA7AAAAAIGAgDsAAAAAgYCAO4GAADyBgIA8iYiIPYGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+JiIg9gYCAO4GAADyBgAA8gYAAPMHAQDyBgIA7gYAAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYCAO8HAQDyBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgAA8gYAAPIGAADyBgIA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYCAPIGAgDzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADzBwEA8wcBAPIGAADzBwEA8wcBAPIGAgDuBgIA7gYCAO4GAgDuBgAA8wcBAPIGAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPMHAQDzBwEA8gYAAPIGAADyBgIA7wcBAPIGAgDsAAAAAgYAAPIGAgDzBwEA8wcBAPIGAADyBgAA8wcBAPMHAQDyBgAA8wcBAPIGAgDuBgAA8gYCAO4GAgDuBgIA7gYCAO4GAADzBwEA8oaCgPoGAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD+FhIQ+gYAAPIGAADyBgIA7AAAAAIGAADyBgIA8wcBAPIGAgDyBgAA8gYAAPIGAADyBgAA8gYCAO4GAADyBgIA7gYCAO8HAQDyBgAA8gYAAPMHAQDwAAAAAgYAAPIGAgDuBgIA8gYCAPIGAgDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDyBgIA7wcBAPIGAgDvBwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDyhoKA8gYCAO4GAgDuBgIA7gYAAPAAAAACBgIA7gYAAPIGAADyBgAA8AAAAAAAAAACBgIA7gYAAPMHAQDwAAAAAgYAAPIGAgDuBgAA8gYCAOwAAAADBwEA8wcBAPMHAQDwAAAAAAAAAAIGAgDvBwEA8gYAAPMHAQDzBwEA8wcBAPIGAADwAAAAAgYCAO4GAADyBgIA7gYAAPAAAAAAAAAAAgYAAPAAAAACJiIg9goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD/z8vI+gYAAPYGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYCAOwAAAADBwEA8gYAAPIGAgDuBgAA8gYCAO4GAgDzBwEA8wcBAPIGAADyBgIA7gYAAPIGAgDuBgIA8wcBAPIGAADyBgAA8gYAAPMHAQDzBwEA8gYAAPIGAgDyBgIA8gYCAPMHAQDyBgIA8gYCAPMHAwDzBwEA8wcBAPMHAQDzBwEA8gYCAO4GAADwAAAAAgYAAPIGAgDsAAAAAgYAAPMHAQDyBgAA8gYCAOwAAAACBgAA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYCAO4GAADyBgAA8wcBAPAAAAAAAAAAAgYCAO4GAADzBwEA8gYAAPMHAQDyBgAA8wcBAPMHAQDyBgAA8gYCAO4GAgDuBgIA7AAAAAIGAADyBgIA7gYAAPMHAQDyDgoI+gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/g4KCPoGAADyBgAA8gYAAPIGAgDuBgIA8gYCAPIGAgDyBgAA8gYCAO4GAgDuBgAA8wcBAPIGAgDuBgIA7gYAAPIGAgDzBwEA8gYCAPMHAQDyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAADzBwEA8wcBAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAADyBgIA8gYCAPKGgoDyBgIA8wcBAPMHAQDzBwEA8gYAAPIGAgDuBgIA7gYCAO8HAQDyBgIA8gYCAO4GAgDuBgIA7gYAAPIGAgDuBgAA8wcBAPIGAgDyBgAA8gYCAO4GAADyBgAA8gYAAPIGAgDvBwEA8gYCAPAAAAAAAAAAAgYCAO4GAADzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDwAAAAAgYCAOwAAAACBgIA7AAAAAAAAAACBgIA8gYCAPJGQkD3j4uI+goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+BgAA/8/LyPpGQED2BgAA8oaCgPIGAgDyBgIA8wcBAPIGAADyBgIA8gYCAPIGAADzBwEA8gYAAPIGAgDyBgIA7wcBAPIGAgDyBgIA8gYCAPIGAADyBgAA8gYAAPIGAADzBwEA8wcBAPMHAQDyBgIA8gYCAPMHAQDzBwEA8gYCAPIGAgDyhoKA8gYCAPKGgoDzBwMA8gYCAPIGAADyBgIA8gYCAPMHAQDzBwEA8gYAAPMHAQDyBgAA8gYAAPMHAQDyhoKA8wcBAPIGAgDuBgAA8gYCAO4GAgDsAAAAAgYAAPIGAgDuBgAA8gYCAO8HAQDzBwEA8gYAAPIGAADzBwEA8gYAAPIGAADyBgIA7gYAAPIGAADzBwEA8gYCAO4GAADyBgIA8gYCAPMHAQDyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAADzBwEA8gYCAPKWkpD6CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP4OCAj+BgAA/goEBP4KBAT+CgQE/goEBP4WEhD7BwEA8gYCAO8HAQDyBgIA8gYAAPMHAQDzBwMA8wcBAPIGAADyBgIA7gYCAO4GAADzBwEA8gYCAPMHAQDyBgIA8gYCAPIGAADyBgAA8gYCAO8HAQDzBwEA8wcBAPIGAgDzBwEA8gYCAPMHAQDyBgIA8oaCgPMHAwDzBwEA8gYCAPIGAADyhoKA8wcBAPIGAgDzBwEA8oaCgPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8oaCgPMHAQDyBgAA8gYAAPAAAAACBgIA7gYAAPIGAgDuBgIA8gYCAPMHAQDzBwEA8gYAAPMHAQDyBgIA7gYAAPIGAgDvBwEA8wcBAPIGAADzBwEA8gYAAPIGAgDvBwEA8gYCAPKGgoDyBgAA8wcBAPIGAADzBwEA8gYCAO4GAADzBwEA8kZCQPYKBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP/Py8j6JiIg9wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgAA8gYCAO4GAgDyBgAA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgIA7gYAAPIGAADzBwEA8gYCAPIGAADyBgIA7wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDyBgIA7gYAAPMHAQDzBwEA8wcBAPKGgoDyBgIA8wcBAPIGAgDyBgAA8gYAAPIGAgDuBgIA7gYAAPIGAgDuBgIA8gYCAPIGAgDyBgIA8AAAAAIGAADzBwEA8wcBAPIGAADzBwEA8gYCAO4GAADyBgIA7gYCAO4GAADzBwEA8gYCAOwAAAACBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgAA8paSkPoKBAT+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+zsrI+gYCAPIGAADyBgAA8gYAAPMHAQDzBwEA8gYAAPIGAADyBgAA8gYCAO8HAQDyBgIA8gYCAOwAAAADBwEA8gYCAO4GAgDuBgAA8wcBAPMHAQDyBgIA8gYCAPMHAQDyBgAA8wcBAPIGAADzBwEA8gYCAPMHAQDyBgIA8oaCgPMHAQDzBwEA8wcBAPIGAADzBwEA8gYCAPMHAQDyBgIA8gYAAPMHAQDyBgIA8wcBAPIGAADyBgAA8wcBAPMHAQDyBgIA8gYAAPIGAgDuBgIA7AAAAAIGAADzBwEA8oaCgPIGAgDzBwEA8gYCAO8HAQDyBgIA7gYCAO4GAADzBwEA8gYCAPIGAADyBgIA8gYCAPMHAQDyBgAA8gYCAPIGAgDzBwEA8gYCAPKGgoDyBgIA8gYCAPMHAQDylpCQ+gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4SDAz+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/iYgIPoGAgDuBgIA7gYAAPIGAgDyBgAA8gYCAO4GAADyBgAA8AAAAAIGAADyBgAA8gYAAPIGAADyBgAA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPIGAADyBgAA8gYAAPIGAgDzBwEA8gYAAPMHAQDyBgAA8wcBAPIGAgDyBgAA8gYAAPIGAgDyBgIA8gYAAPIGAgDzBwEA8gYAAPMHAQDyhoKA8oaCgPIGAgDyBgAA8gYCAOwAAAADBwEA8gYCAPIGAgDzBwEA8gYCAO4GAADyBgAA8gYCAO4GAADzBwEA8gYAAPIGAADyBgIA7gYCAPIGAADyBgAA8AAAAAIGAADzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzj4uI+goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/g4ICP4GAAD+CgQE/gYAAP4GAAD+CgQE/4+LiPpGQED3BwEA8wcBAPMHAQDyBgAA8gYAAPIGAgDuBgIA7gYCAO4GAADzBwEA8wcBAPIGAADyBgAA8wcBAPIGAADzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAADyBgAA8wcBAPIGAADzBwEA8oaCgPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDzBwEA8gYAAPIGAgDvBwEA8gYCAO4GAADyBgAA8gYAAPMHAQDyBgIA7gYAAPIGAADyBgAA8wcBAPMHAQDyBgAA8gYAAPMHAQDwAAAAAgYAAPMHAQDyBgIA8wcBAPMHAQDyBgIA8wcBAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDvBwEA8gYCAPIWEhD6BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP5OSkj6BgAA8wcBAPMHAQDyBgAA8gYCAPIGAgDuBgIA7gYCAO4GAgDvBwEA8wcBAPIGAADzBwEA8gYAAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAO4GAgDyBgIA8gYCAPIGAADyBgIA8oaCgPIGAgDyBgAA8wcBAPIGAgDuBgAA8gYAAPIGAADyBgAA8oaCgPIGAADyBgAA8gYCAPIGAgDyBgAA8wcBAPIGAADzBwEA8gYCAO4GAADyBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYAAPMHAQDyBgIA7gYAAPIGAgDuBgIA7gYAAPMHAQDzBwEA8gYAAPIGAgDzBwEA8gYAAPIGAADyBgAA8gYCAO4GAgDuBgAA8AAAAAMHAQDyBgIA82djYPYKBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+DggI/goEBP4GAAD+FhAQ+wcBAPMHAQDyBgIA8gYCAPIGAADyBgIA7wcBAPMHAQDzBwEA8gYCAPMHAQDyBgIA8gYCAPMHAQDyBgAA8gYCAPMHAQDzBwEA8wcBAPMHAQDyhoKA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgAA8gYAAPIGAgDyBgIA8gYCAPIGAgDyBgAA8wcBAPMHAQDyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDsAAAAAAAAAAAAAAAChoKA8gYCAPIGAADyBgAA8gYAAPIGAgDvBwEA8wcBAPMHAQDyBgAA8gYCAPMHAQDyBgIA7gYCAO4GAADzBwEA8oaCgPMHAQDwAAAAAgYCAO4GAADyJiIg95eTkPoKBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD/j4uI+sbAwPYGAgDyhoKA8oaCgPMHAQDyBgAA8AAAAAIGAADzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8oaCgPIGAADzBwEA8gYAAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADyBgIA7wcBAPMHAQDwAAAAAAAAAAAAAAACBgIA7AAAAAAAAAAAAAAAAgYCAOwAAAAAAAAAAAAAAAIGAgDvBwEA8gYCAPIGAADyBgIA7gYAAPIGAADyBgAA8wcBAPIGAADzBwEA8gYCAPMHAQDzBwEA8gYAAPIGAADzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAADyjoqI+gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/s7KyPsHAQDzBwEA8gYCAPMHAQDzBwEA8gYAAPIGAADzBwEA8gYCAPIGAADyBgIA8wcBAPKGgoDyBgIA8wcBAPIGAgDyhoKA8oaCgPMHAQDyBgAA8gYCAPMHAQDzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAgDyBgIA8wcBAPIGAADyBgIA7gYAAPMHAQDyBgAA8wcBAPMHAQDwAAAAAAAAAAAAAAACBgIA7wcBAPMHAQDyBgIA7gYAAPIGAgDuBgIA7AAAAAAAAAACBgIA7gYAAPAAAAACBgAA8wcBAPIGAADyBgAA8gYCAO4GAADzBwEA8wcBAPMHAQDyBgIA7gYAAPIGAADyBgAA8wcBAPIGAgDuBgIA8wcBAPIWEhD6CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+DggI/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP+XkZD6BgAA8gYCAO4GAgDyBgIA8gYCAO8HAQDyBgIA8gYAAPMHAQDyBgIA7gYCAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyhoKA8gYAAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADwAAAAAgYAAPIGAgDuBgIA7AAAAAAAAAACBgIA7gYAAPIGAADzBwEA8gYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAgYCAO4GAgDsAAAAAwcBAPMHAQDyBgAA8gYAAPIGAADzBwEA8gYCAPIGAgDyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8jYwMPoKBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4OCAj+CgQE/gYAAP4GAAD+BgAA+gYCAO4GAgDyBgIA8gYAAPIGAADyBgIA8gYCAO4GAADyhoKA8wcBAPIGAgDyBgIA8gYCAO4GAgDyBgIA8gYCAPIGAgDyBgAA8oaCgPIGAgDzBwEA8gYCAPKGgoDzBwEA8gYCAPIGAgDyBgIA8wcBAPMHAQDyBgIA7wcBAPIGAgDuBgAA8gYCAO4GAADyBgIA7gYCAO4GAADyBgAA8gYAAPMHAQDyBgIA8wcBAPIGAgDsAAAAAgYCAO4GAgDuBgAA8gYCAO4GAADzBwEA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8wcBAPIGAADzBwEA8gYAAPIGAgDsAAAAAwcBAPIGAADyJiIg98/LyPoKBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD/x8PA+kZCQPYGAADyBgIA8gYAAPIGAADyBgAA8gYAAPIGAgDuBgAA8gYCAPIGAgDyBgAA8gYAAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAADzBwEA8gYCAO8HAQDzBwEA8gYAAPIGAgDzBwEA8wcBAPKGgoDzBwEA8gYAAPIGAADwAAAAAgYCAO4GAADyBgAA8wcBAPMHAQDyBgAA8gYAAPIGAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAADzBwEA8gYAAPIGAADyBgIA7gYAAPIGAgDvBwEA8wcBAPMHAQDwAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgD3h4OA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/4+LiPomIiD3BwEA8gYCAO4GAgDuBgIA8wcBAPIGAADyBgAA8gYCAO8HAQDyBgIA7gYAAPMHAQDyBgIA8oaCgPMHAQDzBwEA8gYCAPIGAADyBgIA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgAA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADyBgIA7gYCAO4GAADyBgIA8gYAAPMHAQDyBgAA8gYCAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAgDzBwEA8wcBAPIGAADwAAAAAgYCAO8HAQDyBgIA7wcBAPIGAgDsAAAAAgYCAO4GAADzBwEA8kZCQPePi4j6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP+Pi4j6BgIA9gYCAO4GAgDuhoKA8wcBAPIGAADyBgAA8gYAAPMHAQDyBgAA8gYAAPMHAQDyhoKA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAADyBgAA8wcBAPIGAgDyhoKA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAADyBgAA8gYAAPMHAQDyhoKA8wcBAPMHAQDzBwEA8wcBAPIGAgDuBgIA7gYCAO4GAADyBgAA8gYAAPIGAADyBgAA8wcBAPMHAQDwAAAAAgYAAPIGAADyBgAA8gYCAO4GAADyBgIA7gYAAPIGAADyxsDA94+LiPoKBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+DggI/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT/T0tI+gYAAPcHAQDyBgAA8gYCAPIGAgDsAAAAAgYCAO8HAQDyBgAA8gYAAPIGAADyBgIA8wcBAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDuBgIA7gYAAPMHAQDyBgAA8gYCAPMHAQDyBgAA8gYCAO8HAQDwAAAAAgYCAO4GAADyBgAA8gYAAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYCAOwAAAACBgAA8gYCAO4GAgDuBgAA8gYAAPJmYmD3V1NQ+gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/g4ICP4GAAD+BgAA/gYAAP4GAAD+CgQE/g4ICP4KBAT+CgQE/4+LiPqGgoD2BgIA8wcDAPIGAADyBgAA8gYCAO4GAADzBwEA8gYCAPMHAQDyBgIA7gYCAPIGAgDyBgAA8gYAAPIGAADzBwEA8wcBAPIGAgDzBwEA8gYCAPIGAgDyhoKA8oaCgPMHAQDzBwEA8gYCAPIGAgDuBgAA8wcBAPMHAQDyBgAA8gYCAO8HAQDzBwEA8gYAAPIGAgDuBgIA7wcBAPIGAADyBgAA8gYAAPMHAQDyBgAA8gYCAO8HAQDzBwEA8gYCAO8HAQDyBgIA7wcBAPIGAADzBwEA8gYAAPIGAADyBgIA7kZCQPeXk5D6CgQE/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4GAAD+CgQE/gYAAP4KBAT+CgQE/goEBP4OCAj+DggI/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4OCAj+BgAA/gYAAP+Pi4j6JiIg9gYAAPAAAAAAAAAAAwcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgAA8wcBAPIGAgDyBgIA8gYCAPMHAQDyBgIA8gYCAPIGAgDzBwEA8wcBAPIGAADzBwEA8gYCAPMHAQDwAAAAAgYAAPMHAQDzBwEA8gYCAO4GAgDuBgIA7wcBAPIGAADyBgIA7gYAAPIGAgDzBwEA8gYAAPIGAgDuBgIA7gYCAO4GAADzBwEA8gYCAPIGAADyBgAA8gYAAPIGAADyRkJA95eTkPoKBAT+CgQE/g4ICP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD/j4uI+gYCAPYGAgDuBgIA7gYCAO4GAADzBwEA8oaCgPMHAQDzBwEA8wcBAPKGgoDyBgAA8gYAAPMHAQDyBgAA8wcBAPIGAgDyBgAA8wcBAPIGAgDyBgIA8wcBAPIGAgDyBgIA8gYCAPIGAADyBgAA8gYCAPIGAgDyBgIA7AAAAAMHAQDzBwEA8gYCAO4GAgDuBgIA7gYCAPMHAQDyBgAA8wcBAPMHAQDyBgIA8wcBAPIGAgDuBgIA7AAAAAIGAADyBgAA8oaCgPMHAQDyBgIA7gYCAO4mICD7z8vI+gYAAP4KBAT+CgQE/g4ICP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/8fDwPoWEBD6BgIA7gYCAO4GAgDuBgAA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA7gYAAPIGAADzBwEA8gYCAPIGAgDyBgAA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYAAPIGAADzBwEA8wcDAPKGgoDwAAAAAgYAAPMHAQDzBwEA8gYCAO4GAgDuBgAA8gYAAPIGAADyBgAA8wcBAPMHAQDzBwEA8wcBAPIGAgDuBgIA7gYCAO4GAADyBgIA8wcBAPMHAQDyBgIA75eRkPoKBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgIA+gYAAPIGAADzBwEA8wcBAPIGAgDuBgIA8wcBAPIGAADyBgAA8gYCAPIGAgDyBgIA8gYCAPIGAgDyBgIA8gYCAPIGAgDyBgIA8wcBAPMHAQDyBgAA8wcBAPMHAwDyhoKA8gYCAPMHAQDwAAAAAgYCAO4GAgDyBgIA8gYAAPIGAADyBgIA7gYCAPIGAADyBgIA7wcBAPMHAQDyBgAA8wcBAPIGAADyBgIA7gYCAO4GAADyBgAA8wcBAPIGAAD2xsLA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/goEBP4KBAT+DggI/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/o6KiPpGQkD3BwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDyBgIA8gYCAPIGAgDyBgIA8gYCAPIGAgDzBwEA8wcBAPIGAgDyhoKA8wcBAPMHAQDzBwEA8gYCAPIGAgDyhoKA8gYAAPMHAQDyBgIA7gYCAO4GAgDuBgAA8gYAAPMHAQDyBgIA7gYCAO8HAQDyBgAA8gYAAPMHAQDzBwEA8wcBAPMHAQDyBgAA8AAAAAIGAADzBwEA8iYgIPuHg4D6BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP+Pi4j7R0NA9wcBAPIGAgDuBgIA8gYAAPIGAADyBgIA8wcBAPMHAQDzBwEA8gYAAPIGAADzBwEA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYCAO4GAADyBgIA7gYCAOwAAAACBgAA8wcBAPMHAQDyBgIA7gYAAPIGAgDyhoKA8gYCAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYAAPIGAAD2TkpI+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+DggI/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/hYSEPsHAQDyBgAA8gYCAO4GAADyBgIA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgIA8wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgIA7gYCAPKGgoDzBwEA8gYCAOwAAAADBwEA8gYAAPMHAQDyBgAA8wcBAPMHAQDyBgIA8wcBAPIGAgDzBwEA8gYCAPIGAgDzBwEA8iYgIPuPi4j6BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP+Xk5D6pqCg+gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDzBwEA8wcBAPIGAgDyBgAA8gYAAPIGAADyBgAA8wcBAPIGAgDyBgAA8gYAAPIGAgDuBgAA8gYCAO8HAQDzBwEA8wcBAPMHAQDyhoKA8gYAAPIGAADyBgIA8wcBAPImIiD2zsrI+gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/g4ICP4KBAT+DggI/g4ICP4KBAT+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/paSkPomIiD3BwEA8wcBAPIGAgDzBwEA8gYCAPIGAgDzBwEA8wcBAPIGAgDzBwEA8wcBAPMHAQDyBgAA8wcBAPIGAADzBwEA8wcDAPIGAgDzBwEA8gYCAPIGAgDuBgAA8gYAAPMHAQDyBgAA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA9g4KCPvPy8j6CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4OCAj+CgQE/goEBP4KBAT+lpKQ+kZCQPYGAADyhoKA8gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPIGAgDzBwEA8gYCAPIGAADyBgAA8gYCAPMHAQDyBgAA8wcBAPIGAADyBgAA8kZAQPYWEhD7z8vI+gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+DggI/goEBP4KBAT+CgQE/4+LiPoWEhD6ZmJg9gYCAPKGgoDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDyhoKA8wcBAPMHAQDyBgIA7AAAAAIGAADzBwEA8gYAAPIGAADyBgIA7gYAAPIGAgD2FhIQ+8/LyPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/o6KiPomIiD2BgAA8gYCAPIGAADyBgIA8gYAAPIGAADyBgAA8gYAAPIGAADzBwEA8gYAAPIGAADyBgIA7wcBAPMHAQDyBgIA8gYAAPIGAADyFhAQ+w8LCPoGAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4SDAz+BgAA/g4ICP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+xsLA+paQkPsHAQDzBwEA8gYCAO4GAgDyBgAA8wcBAPMHAQDzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAgDuBgAA+kZCQPvPy8j6BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/g4ICP+Pi4j6joqI+kZAQPoGAgDyBgIA8wcBAPMHAQDyBgIA8wcBAPKGgID3FxEQ+o6KiPvPy8j6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4OCAj+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/g4ICP4OCAj+CgQE/gYAAP4GAAD+CgQE/g4ICP4OCAj+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+DggI/goEBP+Xk5D6lpKQ+rawsPpGQkD2BgAA86ehoPoKBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/g4ICP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD/p6Gg+4+LiPoKBAT+CgQE/goEBP4OCAj+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP4GAAD+CgQE/g4ICP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+DggI/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+DggI/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT/z8vI+8/LyPoKBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT/l5OQ+6ehoPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/g4ICP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/g4ICP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT/t7Gw+wcBAPKmoqD2hoCA+paSkPuPi4j6BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/goEBP/X09D6joqI+xcREPpGQED2BgAA8wcBAPIGAgDzBwEA8wcBAPIGAADyFhAQ+oaCgPuPi4j6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP/Py8j6VlJQ+iYgIPoGAgDzBwEA8gYAAPIGAgDuBgAA8wcBAPIGAgDyBgAA8gYCAO4GAADyBgIA7gYAAPIGAADylpCQ+tbS0PoGAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+DggI/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT/DwsI+iYgIPoGAgDyhoKA8wcBAPMHAQDyBgIA7gYAAPIGAADyBgIA7gYCAPIGAgDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAADyBgIA8wcBAPIGAgD2joqI+gYAAP4GAAD+BgAA/g4ICP4OCAj+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4OCAj+CgQE/goEBP4KBAT+CgQE/g4ICP4OCAj+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD/z8vI+hYSEPpmYmD3BwEA8wcBAPMHAwDzBwMA8wcBAPMHAQDyBgAA8gYCAPIGAADyBgAA8gYCAPMHAQDzBwEA8wcBAPKGgoDyBgIA8gYCAPMHAQDyBgIA8gYCAPIGAADyBgAA8kZCQPYWEhD7j4uI+goEBP4KBAT+CgQE/gYAAP4KBAT+DggI/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT+CgQE/g4ICP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/8/LyPoOCgj6RkBA9gYAAPIGAADyBgAA8gYCAPIGAgDyhoKA8wcBAPIGAADyBgIA8wcBAPIGAgDuBgAA8gYCAPIGAADzBwEA8gYCAPKGgoDyBgIA8gYAAPMHAQDyhoKA8oaCgPIGAADzBwEA8gYAAPIGAgDyBgIA9o6KiPoKBAT+BgAA/gYAAP4KBAT+DggI/g4ICP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP/X09D6FhIQ+oaAgPYGAgDyBgAA8gYAAPIGAADyBgAA8gYAAPIGAgDyhoKA8gYCAPMHAQDyBgIA8wcBAPIGAADyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgAA8gYCAPIGAgDzBwEA8oaCgPIGAgDyBgAA8gYAAPIGAADwAAAAAgYAAPImIiD2npqY+gYAAP4KBAT+DggI/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/gYAAP4OCAj+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/s7KyPpGQkD2BgIA8wcBAPMHAQDyBgAA8gYCAPIGAgDyBgIA8wcBAPIGAgDyBgIA8gYCAPMHAQDzBwEA8gYAAPMHAQDyBgIA8wcBAPMHAQDyBgAA8wcBAPIGAADyBgAA8wcBAPIGAgDzBwEA8gYCAPIGAgDuBgIA7gYCAO4GAADwAAAAAgYCAO8HAQDzBwEA8oaAgPuHg4D6BgAA/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+DggI/goEBP4KBAT+DggI/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP+Xk5D6JiAg+gYCAPMHAQDzBwEA8wcBAPIGAgDzBwEA8wcBAPIGAADzBwEA8wcBAPIGAgDyBgIA8wcBAPMHAQDyBgIA7gYAAPMHAQDzBwEA8wcBAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDzBwEA8gYCAPKGgoDyBgIA8wcBAPIGAADyBgIA7gYAAPIGAADyBgAA8AAAAAIGAADyDgoI+gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+DggI/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/lZSUPrGwMD3BwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPKGgoDzBwEA8gYCAO8HAQDyBgIA7gYAAPIGAgDuBgAA8gYCAPIGAgDzBwEA8gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDwAAAAAgYAAPAAAAACBgAA8gYCAO4GAgDsAAAAAwcDAPePi4j6CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/g4ICP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP+Pi4j6JiAg+wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPKGgoDyBgIA8wcBAPMHAQDyBgIA7gYCAO4GAgDuBgIA7wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAADyBgAA8wcBAPIGAADwAAAAAgYCAO8HAQDyBgAA8AAAAAAAAAADBwEA8gYCAO4mIiD2joqI+goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+DggI/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/s7KyPqGgID3BwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPKGgoDyBgIA8wcBAPMHAQDyBgAA8wcBAPIGAADyBgAA8wcBAPIGAgDyBgIA8gYCAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDyBgIA7gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA8gYAAPIGAgDuBgIA8hYSEPoKBAT+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4OCAj+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT/l5GQ+wcBAPMHAQDzBwEA8wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyhoKA8wcBAPIGAADyBgIA7gYAAPIGAgDuBgAA8wcBAPMHAQDzBwEA8gYAAPMHAQDzBwEA8oaCgPIGAgDzBwEA8gYCAPIGAgDzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAgDzBwEA8gYAAPMHAQDyBgIA7wcBAPIGAgDuBgAA8gYAAPImICD7z8vI+goEBP4GAAD+CgQE/goEBP4OCAj+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/8fDwPomICD7BwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPKGgoDyBgIA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPMHAQDzBwEA8gYCAPIGAgDzBwEA8oaCgPIGAgDyBgIA8gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgIA7wcBAPIGAADzBwEA8gYCAPMHAQDyZmJg94+LiPoGAAD+CgQE/goEBP4GAAD+CgQE/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD/j4uI+iYiIPcHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8oaCgPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8oaCgPMHAQDzBwEA8wcBAPIGAgDzBwEA8gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYCAO8HAQDzBwEA8wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDyBgIA8kZCQPePi4j6CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP+Pi4j6RkJA9gYAAPIGAADzBwEA8gYAAPIGAADzBwEA8wcBAPMHAQDyBgIA8oaCgPMHAQDyBgIA8oaCgPIGAgDyBgIA8oaCgPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPIGAADyBgIA8gYAAPIGAADyBgIA7gYCAPIGAgDyBgAA8wcBAPMHAQDyBgIA8wcBAPIGAgDyhoKA8oaCgPMHAQDyBgIA8wcBAPIGAADzBwEA8gYAAPIGAgDuBgIA8gYCAPIGAgDyBgIA8wcBAPIGAgDyBgIA8gYAAPMHAQDzBwEA8wcBAPJGQkD3j4uI+goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/g4ICP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP4OCAj+CgQE/g4ICP4OCAj+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/09LSPpGQkD3BwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPMHAQDyBgIA8gYCAPIGAgDyBgIA8gYCAPMHAQDzBwEA8gYAAPIGAgDyBgIA8gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDyBgIA8oaCgPMHAQDyBgIA8wcBAPIGAgDuBgAA8gYAAPMHAQDyBgIA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgIA8gYCAPIGAADyhoCA909LSPoKBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4OCAj+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT/j4uI+sbAwPYGAgDyBgIA7wcBAPMHAQDyBgAA8gYAAPMHAQDwAAAAAgYAAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPIGAADzBwEA8wcBAPIGAgDyhoKA8gYAAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYCAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgIA8gYAAPIGAgDyBgAA8gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDuBgAA8wcBAPMHAQDzBwEA8mZiYPeXk5D6CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/gYAAP4KBAT+DggI/g4ICP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP+Pi4j6RkJA9gYCAPIGAADzBwEA8gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAADzBwEA8gYCAPMHAQDyBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDyBgIA8wcBAPIGAADzBwEA8gYAAPIGAADyBgAA8wcBAPIGAgDzBwEA8wcBAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAADyBgAA8gYCAO8HAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPMHAQDzBwEA8wcBAPIGAgDyBgIA7wcBAPMHAQDzBwEA8wcBAPJGQkD3j4uI+g4ICP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/goEBP4KBAT+DggI/goEBP4KBAT+CgQE/gYAAP4GAAD+DggI/4+LiPpGQkD2BgAA8gYAAPIGAgDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADyhoKA8gYCAPMHAQDyBgIA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPMHAQDyBgIA8wcBAPIGAADyBgAA8wcBAPIGAgDyBgIA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYCAPIGAADyBgIA7gYCAO4GAgDuBgAA8gYAAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8oaCgPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDyJiIg98/LyPoKBAT+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP4KBAT/19PQ+kZCQPYGAgDzBwEA8wcBAPMHAQDyBgAA8wcBAPIGAADyBgIA8wcBAPIGAgDzBwEA8gYCAPMHAQDyBgIA8gYAAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPKGgoDyhoKA8oaCgPMHAQDyBgIA8wcBAPIGAgDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDzBwEA8gYCAPIGAADyBgIA8wcBAPIGAADyBgAA8gYAAPMHAQDyBgAA8gYAAPIGAADyBgIA7gYCAO4GAADzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDyhoKA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPMHAQDyBgIA7hYQEPoKBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+CgQE/gYAAP4KBAT+NjAw+oaCgPKGgoDzBwEA8wcBAPMHAQDzBwEA8gYCAO4GAgDyBgAA8wcBAPKGgoDyBgAA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYAAPMHAQDyBgIA7gYAAPIGAgDuBgAA8gYAAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDyhoKA8oaCgPMHAQDyBgIA8gYCAPIGAgDyBgAA8wcBAPIGAADyBgAA8gYAAPOXkZD6BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4OCgj6BgIA8oaCgPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYAAPKGgoDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAwDyBgAA8wcBAPIGAADzBwEA8gYAAPIGAADyBgAA8gYAAPMHAQDyBgAA8wcBAPMHAQDyhoKA8oaCgPKGgoDyBgIA8gYCAPIGAADzBwEA8wcBAPMHAQDyBgAA8AAAAAIGAADyBgAA8gYCAO8HAQDyzsrI+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/g4ICP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/oaCgPoGAgDuBgAA8gYCAO4GAgDzBwEA8wcBAPMHAQDyBgAA8gYCAO4GAADyBgAA8gYCAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYCAPMHAQDzBwEA8gYCAPMHAQDyBgAA8gYCAPIGAADyBgAA8gYCAPIGAgDyBgIA8wcBAPIGAADzBwEA8wcBAPIGAgDuhoKA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYAAPMHAQDwAAAAAwcBAPMHAQDyBgAA8gYCAPIGAgDyhoKA8oaCgPKGgoDyBgIA8wcBAPIGAgDyBgIA8wcBAPMHAQDyBgIA8gYAAPMHAQDyBgIA7gYAAPMHAQDyBgAA94eDgPoGAAD+BgAA/gYAAP4GAAD+CgQE/g4ICP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD/j4uI+kZCQPYGAADyBgIA7wcBAPMHAQDyBgIA8oaCgPMHAQDyBgIA7wcBAPIGAgDzBwEA8gYAAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPMHAQDyBgIA8wcBAPIGAgDyBgAA8wcBAPMHAQDyBgIA8wcBAPIGAgDvBwEA8gYAAPIGAADzBwEA8gYCAO4GAADyBgIA7gYCAPMHAQDyBgIA8gYAAPMHAQDzBwEA8wcBAPMHAQDyBgIA7wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgIA8gYCAPIGAADzBwEA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgAA8gYAAPoGAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT/R0NA9gYCAPIGAgDzBwEA8gYCAPIGAgDzBwEA8wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAgDyhoKA8gYCAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgAA8gYCAPMHAQDyBgAA8gYAAPMHAQDyBgAA8wcBAPIGAgDyBgAA8gYCAO4GAgDuBgAA8gYCAO4GAADzBwEA8wcBAPIGAgDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAADyBgAA8gYAAPIGAgDzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPJOSkj6BgAA/gYAAP4KBAT+DggI/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4WEhD6BgAA8gYCAPIGAgDzBwEA8gYAAPMHAQDyBgIA8wcBAPIGAgDyBgIA8gYCAPIGAgDyBgIA8gYAAPIGAgDyBgIA7gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYAAPIGAADzBwEA8wcBAPIGAADzBwEA8gYAAPIGAgDuBgAA8gYAAPMHAQDyBgIA7wcBAPIGAADzBwEA8wcBAPMHAQDyBgAA8wcBAPIGAADyBgIA8gYAAPMHAQDyBgAA8gYAAPIGAgDyBgAA8wcBAPMHAQDyBgIA8gYCAPMHAQDyBgAA8oaCgPIGAADyBgIA7wcBAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAO5GQED3j4uI+gYAAP4OCAj+CgQE/goEBP4OCAj+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/5eTkPoGAgDzBwEA8oaCgPIGAgDzBwEA8wcBAPMHAQDyhoKA8gYCAPIGAADzBwEA8oaCgPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYAAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAADzBwEA8wcBAPIGAgDyhoKA8wcBAPMHAQDyBgIA8gYAAPIGAgDyBgAA8oaCgPIGAADzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDyBgIA8wcBAPIGAgDzBwEA8gYAAPIGAgDzBwEA8wcBAPMHAQDyBgIA8gYCAPIGAgDzBwEA8gYCAPIGAgDyBgAA8gYAAPIGAADyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDzBwEA8gYAAPIGAADyJiAg+goEBP4KBAT+DggI/goEBP4OCAj+CgQE/g4ICP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/qagoPoGAADyBgAA8gYAAPIGAADyBgIA8gYCAPIGAADyBgIA8gYCAO8HAQDyBgAA8wcBAPIGAADyBgAA8gYCAPIGAADyBgIA7gYAAPIGAADyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPMHAQDyBgAA8wcBAPIGAADyBgAA8gYAAPMHAQDyBgIA8wcBAPIGAgDyBgIA7wcBAPKGgoDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPIGAgDvBwEA8gYAAPIGAgDvBwEA8gYCAPKGgoDyBgIA8gYCAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDyBgIA8gYAAPIGAADzBwEA8wcBAPAAAAACBgAA8gYCAO4GAADyBgIA7s7KyPoGAAD+BgAA/gYAAP4GAAD+CgQE/g4ICP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+lpKQ+gYCAPMHAQDzBwEA8wcBAPKGgoDyBgIA8gYCAPMHAQDzBwEA8gYCAPMHAQDzBwEA8gYCAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYCAPIGAADyBgAA8gYAAPIGAgDvBwEA8gYCAPMHAQDzBwEA8gYCAPIGAgDzBwEA8gYAAPIGAADyBgAA8wcBAPKGgoDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDyBgIA8gYCAPIGAADyBgAA8gYCAO4GAADyBgIA8wcBAPIGAgDyhoKA8gYCAPIGAADzBwEA8gYCAPMHAQDyBgIA8wcBAPIGAADzBwEA8oaCgPIGAgDyBgIA8gYAAPIGAADzBwEA8wcBAPIGAgDzBwEA8gYAAPIGAADyBgAA8iYiIPfHw8D6BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/g4ICP4OCAj+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+JiIg9wcBAPMHAQDzBwEA8gYCAO4GAgDyBgAA8wcBAPMHAQDyhoKA8wcBAPMHAQDyBgAA8gYCAPMHAQDyhoKA8wcBAPIGAADzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDyBgIA8gYCAPIGAgDyBgAA8gYCAO4GAgDvBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAgDyBgIA8gYCAPIGAADzBwEA8gYCAPIGAgDzBwEA8oaCgPMHAQDzBwEA8gYCAPIGAgDzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAgDyBgAA8wcBAPIGAADyBgAA8gYCAO8HAQDzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIOCgj6BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+DggI/goEBP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP6WkpD6BgIA8gYCAPIGAgDzBwEA8wcBAPKGgoDzBwEA8wcBAPIGAADzBwEA8gYAAPMHAQDyBgAA8wcBAPIGAgDuBgAA8gYAAPIGAADzBwEA8wcBAPIGAADzBwEA8oaCgPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgIA8gYCAPIGAADyBgIA8wcBAPIGAgDyBgAA8gYCAPIGAADyBgAA8AAAAAIGAADyBgAA8wcBAPIGAADyBgIA8gYAAPIGAADzBwEA8wcBAPIGAADyBgIA8wcBAPMHAQDzBwEA8wcBAPKGgoDyBgIA8wcBAPIGAgDyBgIA8gYCAPJGQED3z8vI+gYAAP4GAAD+DggI/goEBP4GAAD+CgQE/g4ICP4KBAT+CgQE/goEBP4KBAT+CgQE/4+LiPpmYmD3BwEA8wcBAPKGgoDyBgIA8gYCAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPIGAgDyBgAA8gYAAPKGgoDzBwEA8gYCAPKGgoDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8gYCAPIGAADzBwEA8wcBAPIGAgDzBwEA8gYAAPMHAQDzBwEA8gYAAPMHAQDyBgIA7gYAAPIGAADyBgAA8AAAAAMHAQDzBwEA8wcBAPAAAAACBgAA8gYAAPIGAADyBgAA8gYAAPIGAgDuBgAA8gYAAPMHAQDzBwEA8gYCAPIGAgDyBgIA8gYCAPIGAgDzBwEA8wcBAPIGAADyDgoI+goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/g4KCPsHAQDyhoKA8oaCgPIGAgDzBwEA8gYCAPMHAQDyBgAA8gYAAPMHAQDzBwEA8gYAAPKGgoDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPMHAQDyBgIA8wcBAPIGAgDuBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8oaCgPIGAADyBgAA8gYAAPIGAgDuBgIA7gYCAO8HAQDyBgIA7gYCAO4GAADyBgAA8wcBAPMHAQDyBgIA7wcBAPMHAQDyBgIA8gYAAPIGAgDuBgAA8gYAAPMHAQDzBwEA8gYCAPIGAgDyBgIA8oaCgPIGAgDzBwEA8gYCAPIGAADyhoCA98/LyPoKBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/mZiYPYGAADyBgIA8oaCgPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAADzBwEA8gYCAPIGAgDzBwEA8oaCgPIGAgDvBwEA8gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYCAPIGAgDzBwEA8gYCAPIGAADzBwEA8wcBAPMHAQDyBgIA8gYAAPMHAQDzBwEA8gYCAPIGAADyBgAA8wcBAPMHAQDzBwEA8gYAAPIGAgDzBwEA8wcBAPMHAQDyBgIA8gYAAPIGAADyBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgIA8gYAAPIGAgDuBgIA7wcBAPMHAQDyBgAA8gYAAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYAAPIGAADzBwEA8wcBAPIGAgDyBgIA8gYCAPIGAgDzBwEA8wcBAPIGAADyBgAA8hYSEPoKBAT+BgAA/goEBP4GAAD+CgQE/goEBP4GAAD+CgQE/gYAAP4KBAT+lpKQ+gYCAPIGAgDzBwEA8gYCAPMHAQDzBwEA8gYCAPIGAgDyBgIA8wcBAPIGAADzBwEA8gYAAPIGAgDuBgIA7wcBAPIGAgDuBgAA8gYCAPIGAADyBgAA8gYCAPMHAQDyBgIA8wcBAPIGAgDyBgIA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyhoKA8wcBAPMHAQDzBwEA8wcBAPIGAgDuBgAA8gYCAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPIGAgDzBwMA8wcBAPMHAQDzBwEA8AAAAAIGAADzBwEA8AAAAAIGAADyBgIA8gYAAPIGAgDvBwEA8oaCgPIGAgDyBgAA8wcBAPIGAADwAAAAAgYAAPMHAQDyBgAA8gYCAO4GAADzBwEA8wcBAPIGAgDyBgIA8gYCAPIGAgDzBwEA8gYAAPIGAADyBgAA8kZCQPYKBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+RkJA9wcBAPIGAgDyBgIA8gYCAPKGgoDzBwEA8wcBAPKGgoDzBwEA8wcBAPMHAQDyBgIA7gYCAO4GAADyBgIA8gYAAPIGAADyBgIA7gYCAO4GAgDyBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDyBgIA8gYCAPMHAQDyBgIA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPMHAQDyBgAA8wcBAPMHAQDyBgAA8gYCAO8HAQDzBwEA8wcBAPMHAQDzBwEA8gYCAO4GAgDvBwEA8gYAAPIGAADyBgAA8gYCAO4GAADzBwEA8wcBAPIGAADyBgAA8wcBAPMHAQDyBgIA7gYCAO8HAQDyBgAA8AAAAAIGAADyBgAA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPMPCwj6BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP7Oysj6BgIA8wcBAPIGAgDyBgIA8gYCAPIGAgDyBgIA8oaCgPKGgoDyBgIA8gYCAPIGAgDvBwEA8gYAAPMHAQDyBgAA8gYAAPIGAgDvBwEA8gYAAPMHAQDzBwEA8gYAAPMHAQDzBwEA8gYCAPIGAgDyBgAA8wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDuBgAA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYAAPIGAADyBgAA8wcBAPIGAgDuBgAA8gYAAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAgDuBgAA8gYCAO4GAADzBwEA8gYAAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYAAPIGAAD6BgAA/gYAAP4KBAT+CgQE/goEBP4OCAj+BgAA/goEBP6WkJD7BwEA8wcBAPIGAADyBgAA8gYCAPKGgoDyBgIA7wcBAPMHAQDzBwEA8wcBAPKGgoDyBgIA8gYCAO4GAADwAAAAAgYCAO4GAADzBwEA8gYAAPIGAgDwAAAAAgYAAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgIA8oaCgPMHAQDyBgAA8gYAAPMHAQDzBwEA8gYAAPIGAgDuBgAA8wcBAPIGAgDuBgAA8gYAAPIGAADyBgAA8gYAAPIGAADzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYAAPIGAADyBgIA8wcBAPIGAgDyBgIA8gYCAPIGAgDzBwEA8wcBAPIGAADyhoKA8wcBAPMHAQDzz8vI+goEBP4KBAT+CgQE/goEBP4OCAj+CgQE/4+LiPoGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPKGgoDyBgIA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgAA8gYCAO4GAADzBwEA8wcBAPIGAADyBgAA8wcBAPIGAADzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAADyBgAA8gYAAPIGAgDvBwEA8gYAAPIGAADyBgAA8wcBAPKGgoDyBgAA8gYCAPIGAgDyhoKA8oaCgPIGAgDzBwEA8gYCAPMHAQDzBwEA8gYAAPIGAADyBgAA8wcBAPAAAAADBwEA8wcBAPIGAgDuBgIA7gYAAPIGAgDyBgAA8wcBAPIGAADyBgIA7gYAAPMHAQDyBgIA7gYCAO4GAgDvBwEA8wcBAPMHAQDyBgIA8gYCAPIGAgDzBwEA8oaCgPMHAQDzBwEA8wcBAPIGAADyVlJQ+goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/paSkPoGAgDyBgIA8wcBAPMHAQDyhoKA8gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAgDyBgIA8gYAAPIGAADyBgAA8gYCAPIGAADzBwEA8gYAAPIGAgDvBwEA8oaCgPIGAgDyBgIA8gYAAPIGAADzBwEA8gYCAPIGAgDzBwEA8gYCAPIGAgDyBgAA8oaCgPIGAADzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYCAPIGAgDzBwEA8gYCAPMHAQDzBwEA8gYCAPIGAgDyBgIA8gYCAPMHAQDzBwEA8gYAAPMHAQDyBgIA7gYAAPIGAgDuBgAA8gYAAPIGAADzBwEA8gYAAPIGAADyBgIA8wcBAPIGAADwAAAAAgYAAPIGAADyBgAA8gYAAPIGAADyBgIA7wcBAPIGAgDyBgIA8gYAAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDyJiAg+goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/iYgIPoGAADyBgIA8gYAAPMHAQDyBgIA8wcBAPIGAgDyBgIA8gYCAPIGAgDzBwEA8gYAAPIGAADzBwEA8gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYAAPMHAQDyBgAA8wcBAPIGAADyBgAA8gYCAO4GAADyhoKA8gYCAO4GAgDsAAAAAgYCAO4GAgDuBgIA7gYAAPAAAAACBgAA8gYCAO4GAgDvBwEA8gYCAPIGAADyBgAA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgIA8gYCAPIGAgDyBgIA8gYCAPMHAQDyhoKA8wcBAPIGAgDyBgAA8wcBAPMHAQDyBgAA8AAAAAIGAgDuBgIA8wcBAPAAAAACBgAA8wcBAPIGAgDuBgAA8gYAAPIGAADzBwEA8gYAAPIGAADyBgAA8gYCAO4GAADyBgIA8gYCAO8HAQDyBgAA8wcBAPMHAQDyBgAA8wcBAPMHAQDyBgAA88/LyPoGAAD+CgQE/goEBP4KBAT/j4uI+gYAAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPKGgoDyBgIA8gYCAPIGAgDyBgIA7gYCAO8HAQDyBgAA8gYAAPIGAADyBgIA7gYAAPIGAgDsAAAAAAAAAAMHAQDyBgAA8gYAAPIGAgDuBgAA8gYAAPIGAADyBgAA8wcBAPIGAgDuBgIA7gYAAPMHAQDwAAAAAgYAAPIGAgDuBgIA7gYAAPMHAQDzBwEA8gYAAPMHAQDyBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPKGgoDyBgAA8wcBAPIGAADyBgAA8gYAAPMHAQDyBgAA8gYAAPIGAADyBgIA7wcBAPIGAgDzBwEA8gYAAPAAAAACBgAA8gYAAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDyBgAA8paSkPoKBAT+CgQE/goEBP4KBAT+hoKA+gYAAPMHAQDyhoKA8gYCAPIGAADyBgIA8gYCAPMHAQDyBgIA8oaCgPIGAADyBgAA8gYAAPMHAQDzBwEA8oaCgPIGAgDyBgIA7gYCAPIGAADyBgAA8wcBAPIGAgDyhoKA8wcBAPIGAADyhoKA8gYAAPIGAADyBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYAAPIGAADzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAADzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADzBwEA8gYAAPIGAADzBwEA8gYAAPMHAQDyBgIA8gYAAPIGAgDyBgIA8wcBAPMHAQDwAAAAAgYCAO8HAQDyBgAA8gYCAOwAAAACBgAA8gYAAPIGAADyBgAA8gYAAPIGAgDvBwEA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgIA7wcBAPMHAQDzBwEA8gYAAPMHAQDyBgIA8wcBAPMHAQDzBwEA8xcREPoKBAT+CgQE/goEBP4KBAT+pqCg+wcBAPIGAgDyBgIA8wcBAPIGAADzBwEA8gYCAPIGAgDyBgIA8wcBAPMHAQDyBgIA8gYCAPIGAADyBgAA8gYCAPMHAQDyBgIA7wcBAPIGAADyBgAA8wcBAPIGAADzBwEA8wcBAPIGAgDuBgAA8gYCAO4GAADyBgAA8gYAAPIGAgDuBgAA8gYAAPIGAgDuBgAA8gYAAPIGAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgAA8gYAAPMHAQDzBwEA8gYAAPIGAADyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDzBwEA8wcBAPIGAADzBwEA8gYCAO4GAADzBwEA8gYAAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPMHAQDzBwEA8wcBAPIGAADyBgAA8kZAQPYGAAD+CgQE/goEBP4KBAT+JiIg9gYCAPIGAgDyBgIA8wcBAPIGAgDyBgAA8gYCAPMHAQDyBgAA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAADyBgIA7gYAAPMHAQDyBgIA7gYCAO4GAgDsAAAAAgYCAO4GAADyBgAA8wcBAPIGAADyBgAA8gYCAO4GAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgIA7gYAAPIGAgDyBgIA7gYAAPAAAAACBgAA8wcBAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAgDzBwEA8wcBAPKGgoDyBgAA8wcBAPIGAADzBwEA8AAAAAIGAADyBgIA7gYAAPMHAQDyBgAA8gYAAPIGAADyBgAA8wcBAPIGAADzBwEA8gYCAPIGAADyBgIA7wcBAPIGAgDyBgIA8gYAAPMHAQDyBgIA8gYCAPMHAQDyBgIA8wcBAPMHAQDyBgAA8wcBAPOXkZD7h4OA+8/LyPunoaD7BwEA8gYCAPIGAgDzBwEA8gYAAPIGAgDvBwEA8wcBAPIGAADyBgIA8wcBAPIGAADyBgIA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYAAPIGAgDvBwEA8wcBAPIGAgDuBgAA8gYAAPIGAgDuBgAA8wcBAPIGAgDyBgIA7gYCAO4GAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDuBgIA7gYCAPMHAQDyBgIA7gYAAPIGAADyBgAA8",
    "96-20260520": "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m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPp2cnD6fnp4+o6KiPqmoqD6pqKg+q6qqPqOioj6Pjo4+7exsPtHQUD6dnBw+6ejoPcHAwD3x8HA9gYAAPcHAQDyBgIA70dBQPamoqD3p6Og9paQkPs3MTD7Z2Fg+6ehoPoOCgj6NjIw+m5qaPqOioj6npqY+p6amPqWkpD6hoKA+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPp2cnD6fnp4+paSkPqWkpD6pqKg+q6qqPqempj6bmpo+jYyMPoWEhD7p6Gg+1dRUPs3MTD6lpCQ+2djYPZGQkD3BwEA9vbw8PtHQUD7x8HA+iYiIPpeWlj6XlpY+lZSUPpeWlj6ZmJg+m5qaPpuamj6dnJw+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+nZycPp2cnD6bmpo+mZiYPpeWlj6XlpY+mZiYPpmYmD6FhIQ+4eBgPsHAQD6pqCg+/fx8Po2MjD6dnJw+sbCwPrm4uD63trY+sbCwPquqqj6npqY+o6KiPp+enj6fnp4+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp+enj6joqI+p6amPquqqj6xsLA+ubi4Prm4uD6xsLA+nZycPomIiD719HQ++fh4PouKij6bmpo+sbCwPrm4uD63trY+sbCwPquqqj6pqKg+o6KiPp+enj6dnJw+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPp2cnD6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6dnJw+nZycPp+enj6joqI+p6amPq2srD6zsrI+t7a2Prm4uD6xsLA+nZycPo2MjD79/Hw+qagoPsXERD7d3Fw+h4aGPpmYmD6ZmJg+lZSUPpeWlj6ZmJg+nZycPpuamj6dnJw+nZycPp2cnD6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPp2cnD6dnJw+nZycPpuamj6bmpo+mZiYPpmYmD6XlpY+l5aWPpeWlj6HhoY+7exsPtXUVD69vDw+wcBAPZGQkD3Z2Ng9paQkPs3MTD7Z2Fg+6ehoPoWEhD6NjIw+m5qaPqWkpD6pqKg+qaioPqWkpD6joqI+n56ePp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6dnJw+oaCgPqOioj6pqKg+p6amPqOioj6bmpo+jYyMPoOCgj7p6Gg+1dRUPsnISD6lpCQ+6ejoPaGgoD3h4GA9gYCAO8HAQDzh4OA88fBwPcnIyD3p6Og9nZwcPtHQUD7t7Gw+j46OPqGgoD6pqKg+qaioPqmoqD6joqI+n56ePp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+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"
  };
  var decodedAlphaMaps = /* @__PURE__ */ new Map();
  function decodeBase64(base64) {
    if (typeof Buffer !== "undefined") {
      return Uint8Array.from(Buffer.from(base64, "base64"));
    }
    if (typeof atob !== "undefined") {
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return bytes;
    }
    throw new Error("No base64 decoder available in current runtime");
  }
  function getEmbeddedAlphaMap(size) {
    const knownSize = String(size);
    if (!(knownSize in EMBEDDED_ALPHA_MAP_BASE64)) {
      return null;
    }
    if (!decodedAlphaMaps.has(knownSize)) {
      const bytes = decodeBase64(EMBEDDED_ALPHA_MAP_BASE64[knownSize]);
      const expectedLength = EMBEDDED_ALPHA_MAP_LENGTHS[knownSize];
      const view = new Float32Array(bytes.buffer, bytes.byteOffset, expectedLength);
      decodedAlphaMaps.set(knownSize, new Float32Array(view));
    }
    return new Float32Array(decodedAlphaMaps.get(knownSize));
  }

  // src/core/blendModes.js
  var ALPHA_NOISE_FLOOR = 3 / 255;
  var ALPHA_THRESHOLD = 2e-3;
  var MAX_ALPHA = 0.99;
  var LOGO_VALUE = 255;
  function removeWatermark(imageData, alphaMap, position, options = {}) {
    const { x, y, width, height } = position;
    const alphaGain = Number.isFinite(options.alphaGain) && options.alphaGain > 0 ? options.alphaGain : 1;
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const imgIdx = ((y + row) * imageData.width + (x + col)) * 4;
        const alphaIdx = row * width + col;
        const rawAlpha = alphaMap[alphaIdx];
        const signalAlpha = Math.max(0, rawAlpha - ALPHA_NOISE_FLOOR) * alphaGain;
        if (signalAlpha < ALPHA_THRESHOLD) {
          continue;
        }
        const alpha = Math.min(rawAlpha * alphaGain, MAX_ALPHA);
        const oneMinusAlpha = 1 - alpha;
        for (let c = 0; c < 3; c++) {
          const watermarked = imageData.data[imgIdx + c];
          const original = (watermarked - alpha * LOGO_VALUE) / oneMinusAlpha;
          imageData.data[imgIdx + c] = Math.max(0, Math.min(255, Math.round(original)));
        }
      }
    }
  }

  // src/core/geminiSizeCatalog.js
  var WATERMARK_CONFIG_BY_TIER = Object.freeze({
    "0.5k": Object.freeze({ logoSize: 48, marginRight: 32, marginBottom: 32 }),
    "1k": Object.freeze({ logoSize: 96, marginRight: 64, marginBottom: 64 }),
    "2k": Object.freeze({ logoSize: 96, marginRight: 64, marginBottom: 64 }),
    "4k": Object.freeze({ logoSize: 96, marginRight: 64, marginBottom: 64 }),
    "2k-new-margin": Object.freeze({
      logoSize: 96,
      marginRight: 192,
      marginBottom: 192,
      alphaVariant: "20260520"
    })
  });
  var GEMINI_3X_CURRENT_1K_WATERMARK_CONFIG = Object.freeze({
    logoSize: 48,
    marginRight: 32,
    marginBottom: 32
  });
  var GEMINI_3X_LEGACY_1K_WATERMARK_CONFIG = Object.freeze({
    logoSize: 96,
    marginRight: 64,
    marginBottom: 64
  });
  var GEMINI_3X_CURRENT_1K_LARGE_MARGIN_WATERMARK_CONFIG = Object.freeze({
    logoSize: 48,
    marginRight: 96,
    marginBottom: 96
  });
  var KNOWN_FIXED_GEMINI_WATERMARK_CONFIGS_BY_SIZE = Object.freeze({
    "1408x768": Object.freeze([
      Object.freeze({ logoSize: 46, marginRight: 32, marginBottom: 32, fixedVariant: true })
    ])
  });
  function createEntries(modelFamily, resolutionTier, rows) {
    return rows.map(([aspectRatio, width, height]) => ({
      modelFamily,
      resolutionTier,
      aspectRatio,
      width,
      height
    }));
  }
  var OFFICIAL_GEMINI_IMAGE_SIZES = Object.freeze([
    ...createEntries("gemini-3.x-image", "0.5k", [
      ["1:1", 512, 512],
      ["1:4", 256, 1024],
      ["1:8", 192, 1536],
      ["2:3", 424, 632],
      ["3:2", 632, 424],
      ["3:4", 448, 600],
      ["4:1", 1024, 256],
      ["4:3", 600, 448],
      ["4:5", 464, 576],
      ["5:4", 576, 464],
      ["8:1", 1536, 192],
      ["9:16", 384, 688],
      ["16:9", 688, 384],
      ["21:9", 792, 168]
    ]),
    ...createEntries("gemini-3.x-image", "1k", [
      ["1:1", 1024, 1024],
      ["1:4", 512, 2048],
      ["1:8", 384, 3072],
      ["2:3", 848, 1264],
      ["3:2", 1264, 848],
      ["3:4", 896, 1200],
      ["4:1", 2048, 512],
      ["4:3", 1200, 896],
      ["4:5", 928, 1152],
      ["5:4", 1152, 928],
      ["8:1", 3072, 384],
      ["9:16", 768, 1376],
      ["16:9", 1376, 768],
      ["16:9", 1408, 768],
      ["21:9", 1584, 672]
    ]),
    ...createEntries("gemini-3.x-image", "2k", [
      ["1:1", 2048, 2048],
      ["1:4", 1024, 4096],
      ["1:8", 768, 6144],
      ["2:3", 1696, 2528],
      ["3:2", 2528, 1696],
      ["3:4", 1792, 2400],
      ["4:1", 4096, 1024],
      ["4:3", 2400, 1792],
      ["4:5", 1856, 2304],
      ["5:4", 2304, 1856],
      ["8:1", 6144, 768],
      ["9:16", 1536, 2752],
      ["16:9", 2752, 1536],
      ["21:9", 3168, 1344]
    ]),
    ...createEntries("gemini-3.x-image", "2k-new-margin", [
      ["16:9", 2816, 1536]
    ]),
    ...createEntries("gemini-3.x-image", "4k", [
      ["1:1", 4096, 4096],
      ["1:4", 2048, 8192],
      ["1:8", 1536, 12288],
      ["2:3", 3392, 5056],
      ["3:2", 5056, 3392],
      ["3:4", 3584, 4800],
      ["4:1", 8192, 2048],
      ["4:3", 4800, 3584],
      ["4:5", 3712, 4608],
      ["5:4", 4608, 3712],
      ["8:1", 12288, 1536],
      ["9:16", 3072, 5504],
      ["16:9", 5504, 3072],
      ["21:9", 6336, 2688]
    ]),
    ...createEntries("gemini-2.5-flash-image", "1k", [
      ["1:1", 1024, 1024],
      ["2:3", 832, 1248],
      ["3:2", 1248, 832],
      ["3:4", 864, 1184],
      ["4:3", 1184, 864],
      ["4:5", 896, 1152],
      ["5:4", 1152, 896],
      ["9:16", 768, 1344],
      ["16:9", 1344, 768],
      ["21:9", 1536, 672]
    ])
  ]);
  var OFFICIAL_GEMINI_IMAGE_SIZE_INDEX = /* @__PURE__ */ new Map();
  for (const entry of OFFICIAL_GEMINI_IMAGE_SIZES) {
    const key = `${entry.width}x${entry.height}`;
    if (!OFFICIAL_GEMINI_IMAGE_SIZE_INDEX.has(key)) {
      OFFICIAL_GEMINI_IMAGE_SIZE_INDEX.set(key, entry);
    }
  }
  function normalizeDimension(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return null;
    const rounded = Math.round(numeric);
    return rounded > 0 ? rounded : null;
  }
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }
  function getEntryConfig(entry) {
    if (entry?.modelFamily === "gemini-3.x-image" && entry.resolutionTier === "1k") {
      return GEMINI_3X_CURRENT_1K_WATERMARK_CONFIG;
    }
    return WATERMARK_CONFIG_BY_TIER[entry.resolutionTier] ?? null;
  }
  function getEntryLegacyConfigs(entry) {
    if (entry?.modelFamily === "gemini-3.x-image" && entry.resolutionTier === "1k") {
      return [GEMINI_3X_LEGACY_1K_WATERMARK_CONFIG];
    }
    return [];
  }
  function buildConfigKey(config) {
    return `${config.logoSize}:${config.marginRight}:${config.marginBottom}:${config.alphaVariant ?? "default"}`;
  }
  function createCatalogEntry(config, metadata = {}) {
    return {
      config,
      metadata: {
        family: metadata.family ?? "catalog",
        sourcePriority: metadata.sourcePriority ?? 9,
        evidenceGate: metadata.evidenceGate ?? "required",
        modelFamily: metadata.modelFamily ?? null,
        resolutionTier: metadata.resolutionTier ?? null,
        aspectRatio: metadata.aspectRatio ?? null,
        source: metadata.source ?? null
      }
    };
  }
  function createNewMarginVariantConfig(baseConfig, width, height) {
    if (!baseConfig || baseConfig.logoSize !== 96) return null;
    if (baseConfig.marginRight === 192 && baseConfig.marginBottom === 192) return null;
    const config = {
      logoSize: 96,
      marginRight: 192,
      marginBottom: 192,
      alphaVariant: "20260520"
    };
    const x = width - config.marginRight - config.logoSize;
    const y = height - config.marginBottom - config.logoSize;
    return x >= 0 && y >= 0 ? config : null;
  }
  function createUnknownSizeNewMarginVariantConfig(baseConfig, width, height) {
    if (!baseConfig || baseConfig.logoSize !== 96) return null;
    if (Math.min(width, height) < 1024) return null;
    return createNewMarginVariantConfig(baseConfig, width, height);
  }
  function createCurrentLargeMarginVariantConfig(baseConfig, width, height, { allowAnyBase = false } = {}) {
    if (!allowAnyBase && (!baseConfig || baseConfig.logoSize !== 48)) return null;
    if (baseConfig?.marginRight === 96 && baseConfig?.marginBottom === 96) return null;
    const config = { ...GEMINI_3X_CURRENT_1K_LARGE_MARGIN_WATERMARK_CONFIG };
    const x = width - config.marginRight - config.logoSize;
    const y = height - config.marginBottom - config.logoSize;
    return x >= 0 && y >= 0 ? config : null;
  }
  function matchOfficialGeminiImageSize(width, height) {
    const normalizedWidth = normalizeDimension(width);
    const normalizedHeight = normalizeDimension(height);
    if (!normalizedWidth || !normalizedHeight) return null;
    return OFFICIAL_GEMINI_IMAGE_SIZE_INDEX.get(`${normalizedWidth}x${normalizedHeight}`) ?? null;
  }
  function resolveOfficialGeminiWatermarkConfig(width, height) {
    const match = matchOfficialGeminiImageSize(width, height);
    if (!match) return null;
    return getEntryConfig(match);
  }
  function isOfficialOrKnownGeminiDimensions(width, height) {
    return matchOfficialGeminiImageSize(width, height) !== null;
  }
  function resolveKnownFixedGeminiWatermarkConfigs(width, height) {
    const normalizedWidth = normalizeDimension(width);
    const normalizedHeight = normalizeDimension(height);
    if (!normalizedWidth || !normalizedHeight) return [];
    const configs = KNOWN_FIXED_GEMINI_WATERMARK_CONFIGS_BY_SIZE[`${normalizedWidth}x${normalizedHeight}`];
    return Array.isArray(configs) ? configs.map((config) => ({ ...config })) : [];
  }
  function resolveKnownFixedGeminiWatermarkConfigEntries(width, height) {
    return resolveKnownFixedGeminiWatermarkConfigs(width, height).map((config) => createCatalogEntry(config, {
      family: "fixed-size-variant",
      sourcePriority: 5,
      evidenceGate: "required",
      source: "known-fixed-size"
    }));
  }
  function resolveOfficialGeminiSearchConfigs(width, height, options = {}) {
    return resolveOfficialGeminiSearchConfigEntries(width, height, options).map((entry) => entry.config);
  }
  function resolveOfficialGeminiSearchConfigEntries(width, height, {
    maxRelativeAspectRatioDelta = 0.02,
    maxScaleMismatchRatio = 0.12,
    minLogoSize = 24,
    maxLogoSize = 192,
    limit = 3
  } = {}) {
    const normalizedWidth = normalizeDimension(width);
    const normalizedHeight = normalizeDimension(height);
    if (!normalizedWidth || !normalizedHeight) return [];
    const exactOfficialConfig = resolveOfficialGeminiWatermarkConfig(
      normalizedWidth,
      normalizedHeight
    );
    if (exactOfficialConfig) {
      const match = matchOfficialGeminiImageSize(normalizedWidth, normalizedHeight);
      const entries = [
        createCatalogEntry({ ...exactOfficialConfig }, {
          family: "exact-official-current",
          sourcePriority: 0,
          evidenceGate: "standard",
          modelFamily: match?.modelFamily ?? null,
          resolutionTier: match?.resolutionTier ?? null,
          aspectRatio: match?.aspectRatio ?? null,
          source: "official-size"
        })
      ];
      if (match?.modelFamily === "gemini-3.x-image" && match.resolutionTier === "1k") {
        const currentLargeMarginVariant = createCurrentLargeMarginVariantConfig(
          exactOfficialConfig,
          normalizedWidth,
          normalizedHeight
        );
        if (currentLargeMarginVariant) {
          entries.push(createCatalogEntry(currentLargeMarginVariant, {
            family: "known-current-variant",
            sourcePriority: 1,
            evidenceGate: "required",
            modelFamily: match.modelFamily,
            resolutionTier: match.resolutionTier,
            aspectRatio: match.aspectRatio,
            source: "202606-large-margin"
          }));
        }
      }
      for (const legacyConfig of getEntryLegacyConfigs(match)) {
        entries.push(createCatalogEntry({ ...legacyConfig }, {
          family: "exact-official-legacy",
          sourcePriority: 2,
          evidenceGate: "required",
          modelFamily: match?.modelFamily ?? null,
          resolutionTier: match?.resolutionTier ?? null,
          aspectRatio: match?.aspectRatio ?? null,
          source: "legacy-96px"
        }));
      }
      if (!(match?.modelFamily === "gemini-3.x-image" && match.resolutionTier === "1k")) {
        const newMarginVariant = createNewMarginVariantConfig(
          exactOfficialConfig,
          normalizedWidth,
          normalizedHeight
        );
        if (newMarginVariant) {
          entries.push(createCatalogEntry(newMarginVariant, {
            family: "confirmed-exception",
            sourcePriority: 3,
            evidenceGate: "required",
            modelFamily: match?.modelFamily ?? null,
            resolutionTier: match?.resolutionTier ?? null,
            aspectRatio: match?.aspectRatio ?? null,
            source: "20260520-2816x1536"
          }));
        }
      }
      return entries;
    }
    const targetAspectRatio = normalizedWidth / normalizedHeight;
    const candidates = OFFICIAL_GEMINI_IMAGE_SIZES.map((entry) => {
      const baseConfig = getEntryConfig(entry);
      if (!baseConfig) return null;
      const scaleX = normalizedWidth / entry.width;
      const scaleY = normalizedHeight / entry.height;
      const scale = (scaleX + scaleY) / 2;
      const entryAspectRatio = entry.width / entry.height;
      const relativeAspectRatioDelta = Math.abs(targetAspectRatio - entryAspectRatio) / entryAspectRatio;
      const scaleMismatchRatio = Math.abs(scaleX - scaleY) / Math.max(scaleX, scaleY);
      if (relativeAspectRatioDelta > maxRelativeAspectRatioDelta) return null;
      if (scaleMismatchRatio > maxScaleMismatchRatio) return null;
      const config = {
        logoSize: clamp(Math.round(baseConfig.logoSize * scale), minLogoSize, maxLogoSize),
        marginRight: Math.max(8, Math.round(baseConfig.marginRight * scaleX)),
        marginBottom: Math.max(8, Math.round(baseConfig.marginBottom * scaleY))
      };
      const x = normalizedWidth - config.marginRight - config.logoSize;
      const y = normalizedHeight - config.marginBottom - config.logoSize;
      if (x < 0 || y < 0) return null;
      return {
        config,
        metadata: {
          family: "near-official-projected",
          sourcePriority: 4,
          evidenceGate: "required",
          modelFamily: entry.modelFamily,
          resolutionTier: entry.resolutionTier,
          aspectRatio: entry.aspectRatio,
          source: `${entry.width}x${entry.height}`
        },
        score: relativeAspectRatioDelta * 100 + scaleMismatchRatio * 20 + Math.abs(Math.log2(Math.max(scale, 1e-6)))
      };
    }).filter(Boolean).sort((a, b) => a.score - b.score);
    const deduped = [];
    const seen = /* @__PURE__ */ new Set();
    for (const candidate of candidates) {
      const key = `${candidate.config.logoSize}:${candidate.config.marginRight}:${candidate.config.marginBottom}`;
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(createCatalogEntry(candidate.config, candidate.metadata));
      if (deduped.length >= limit) break;
    }
    return deduped;
  }
  function resolveGeminiWatermarkSearchConfigs(width, height, defaultConfig) {
    return resolveGeminiWatermarkSearchCatalogEntries(width, height, defaultConfig).map((entry) => entry.config);
  }
  function resolveGeminiWatermarkSearchCatalogEntries(width, height, defaultConfig) {
    const entries = [];
    if (defaultConfig) {
      entries.push(createCatalogEntry(defaultConfig, {
        family: "default-standard",
        sourcePriority: 0,
        evidenceGate: "standard",
        source: "default-config"
      }));
    }
    entries.push(...resolveKnownFixedGeminiWatermarkConfigEntries(width, height));
    entries.push(...resolveOfficialGeminiSearchConfigEntries(width, height));
    const currentLargeMarginVariant = createCurrentLargeMarginVariantConfig(defaultConfig, width, height);
    if (currentLargeMarginVariant) {
      entries.push(createCatalogEntry(currentLargeMarginVariant, {
        family: "known-current-variant",
        sourcePriority: 1,
        evidenceGate: "required",
        source: "default-large-margin"
      }));
    }
    if (!isOfficialOrKnownGeminiDimensions(width, height)) {
      const unknownSizeNewMarginVariant = createUnknownSizeNewMarginVariantConfig(defaultConfig, width, height);
      if (unknownSizeNewMarginVariant) {
        entries.push(createCatalogEntry(unknownSizeNewMarginVariant, {
          family: "known-new-margin-variant",
          sourcePriority: 2,
          evidenceGate: "required",
          source: "unknown-size-new-margin"
        }));
      }
      const unknownSizeCurrentLargeMarginVariant = createCurrentLargeMarginVariantConfig(defaultConfig, width, height, {
        allowAnyBase: true
      });
      if (unknownSizeCurrentLargeMarginVariant) {
        entries.push(createCatalogEntry(unknownSizeCurrentLargeMarginVariant, {
          family: "known-current-variant",
          sourcePriority: 1,
          evidenceGate: "required",
          source: "unknown-size-large-margin"
        }));
      }
    }
    const deduped = [];
    const seen = /* @__PURE__ */ new Set();
    for (const entry of entries) {
      const config = entry?.config;
      if (!config) continue;
      const key = buildConfigKey(config);
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(entry);
    }
    return deduped;
  }

  // src/core/adaptiveDetector.js
  var DEFAULT_THRESHOLD = 0.35;
  var EPSILON = 1e-8;
  var clamp2 = (v, min, max) => Math.max(min, Math.min(max, v));
  function meanAndVariance(values) {
    let sum = 0;
    for (let i = 0; i < values.length; i++) sum += values[i];
    const mean = sum / values.length;
    let sq = 0;
    for (let i = 0; i < values.length; i++) {
      const d = values[i] - mean;
      sq += d * d;
    }
    return { mean, variance: sq / values.length };
  }
  function normalizedCrossCorrelation(a, b) {
    if (a.length !== b.length || a.length === 0) return 0;
    const statsA = meanAndVariance(a);
    const statsB = meanAndVariance(b);
    const den = Math.sqrt(statsA.variance * statsB.variance) * a.length;
    if (den < EPSILON) return 0;
    let num = 0;
    for (let i = 0; i < a.length; i++) {
      num += (a[i] - statsA.mean) * (b[i] - statsB.mean);
    }
    return num / den;
  }
  function getRegion(data, width, x, y, size) {
    const out = new Float32Array(size * size);
    for (let row = 0; row < size; row++) {
      const srcBase = (y + row) * width + x;
      const dstBase = row * size;
      for (let col = 0; col < size; col++) {
        out[dstBase + col] = data[srcBase + col];
      }
    }
    return out;
  }
  function toRegionGrayscale(imageData, region) {
    const { width, height, data } = imageData;
    const size = region.size ?? Math.min(region.width, region.height);
    if (!size || size <= 0) return new Float32Array(0);
    if (region.x < 0 || region.y < 0 || region.x + size > width || region.y + size > height) {
      return new Float32Array(0);
    }
    const out = new Float32Array(size * size);
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const idx = ((region.y + row) * width + (region.x + col)) * 4;
        out[row * size + col] = (0.2126 * data[idx] + 0.7152 * data[idx + 1] + 0.0722 * data[idx + 2]) / 255;
      }
    }
    return out;
  }
  function toGrayscale(imageData) {
    const { width, height, data } = imageData;
    const out = new Float32Array(width * height);
    for (let i = 0; i < out.length; i++) {
      const j = i * 4;
      out[i] = (0.2126 * data[j] + 0.7152 * data[j + 1] + 0.0722 * data[j + 2]) / 255;
    }
    return out;
  }
  function sobelMagnitude(gray, width, height) {
    const grad = new Float32Array(width * height);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        const gx = -gray[i - width - 1] - 2 * gray[i - 1] - gray[i + width - 1] + gray[i - width + 1] + 2 * gray[i + 1] + gray[i + width + 1];
        const gy = -gray[i - width - 1] - 2 * gray[i - width] - gray[i - width + 1] + gray[i + width - 1] + 2 * gray[i + width] + gray[i + width + 1];
        grad[i] = Math.sqrt(gx * gx + gy * gy);
      }
    }
    return grad;
  }
  function stdDevRegion(data, width, x, y, size) {
    let sum = 0;
    let sq = 0;
    let n = 0;
    for (let row = 0; row < size; row++) {
      const base = (y + row) * width + x;
      for (let col = 0; col < size; col++) {
        const v = data[base + col];
        sum += v;
        sq += v * v;
        n++;
      }
    }
    if (n === 0) return 0;
    const mean = sum / n;
    const variance = Math.max(0, sq / n - mean * mean);
    return Math.sqrt(variance);
  }
  function buildTemplateGradient(alphaMap, size) {
    return sobelMagnitude(alphaMap, size, size);
  }
  function scoreCandidate({ gray, grad, width, height }, alphaMap, templateGrad, candidate) {
    const { x, y, size } = candidate;
    if (x < 0 || y < 0 || x + size > width || y + size > height) {
      return null;
    }
    const grayRegion = getRegion(gray, width, x, y, size);
    const gradRegion = getRegion(grad, width, x, y, size);
    const spatial = normalizedCrossCorrelation(grayRegion, alphaMap);
    const gradient = normalizedCrossCorrelation(gradRegion, templateGrad);
    let varianceScore = 0;
    if (y > 8) {
      const refY = Math.max(0, y - size);
      const refH = Math.min(size, y - refY);
      if (refH > 8) {
        const wmStd = stdDevRegion(gray, width, x, y, size);
        const refStd = stdDevRegion(gray, width, x, refY, refH);
        if (refStd > EPSILON) {
          varianceScore = clamp2(1 - wmStd / refStd, 0, 1);
        }
      }
    }
    const confidence = Math.max(0, spatial) * 0.5 + Math.max(0, gradient) * 0.3 + varianceScore * 0.2;
    return {
      confidence: clamp2(confidence, 0, 1),
      spatialScore: spatial,
      gradientScore: gradient,
      varianceScore
    };
  }
  function createScaleList(minSize, maxSize) {
    const set = /* @__PURE__ */ new Set();
    for (let s = minSize; s <= maxSize; s += 8) set.add(s);
    if (48 >= minSize && 48 <= maxSize) set.add(48);
    if (96 >= minSize && 96 <= maxSize) set.add(96);
    return [...set].sort((a, b) => a - b);
  }
  function buildSeedConfigs(width, height, defaultConfig) {
    return resolveGeminiWatermarkSearchConfigs(width, height, defaultConfig);
  }
  function getTemplate(cache, alpha96, size) {
    if (cache.has(size)) return cache.get(size);
    const alpha = size === 96 ? alpha96 : interpolateAlphaMap(alpha96, 96, size);
    const grad = buildTemplateGradient(alpha, size);
    const tpl = { alpha, grad };
    cache.set(size, tpl);
    return tpl;
  }
  function warpAlphaMap(alphaMap, size, { dx = 0, dy = 0, scale = 1 } = {}) {
    if (size <= 0) return new Float32Array(0);
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(scale) || scale <= 0) {
      return new Float32Array(0);
    }
    if (dx === 0 && dy === 0 && scale === 1) return new Float32Array(alphaMap);
    const sample = (x, y) => {
      const x0 = Math.floor(x);
      const y0 = Math.floor(y);
      const fx = x - x0;
      const fy = y - y0;
      const ix0 = clamp2(x0, 0, size - 1);
      const iy0 = clamp2(y0, 0, size - 1);
      const ix1 = clamp2(x0 + 1, 0, size - 1);
      const iy1 = clamp2(y0 + 1, 0, size - 1);
      const p00 = alphaMap[iy0 * size + ix0];
      const p10 = alphaMap[iy0 * size + ix1];
      const p01 = alphaMap[iy1 * size + ix0];
      const p11 = alphaMap[iy1 * size + ix1];
      const top = p00 + (p10 - p00) * fx;
      const bottom = p01 + (p11 - p01) * fx;
      return top + (bottom - top) * fy;
    };
    const out = new Float32Array(size * size);
    const c = (size - 1) / 2;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const sx = (x - c) / scale + c + dx;
        const sy = (y - c) / scale + c + dy;
        out[y * size + x] = sample(sx, sy);
      }
    }
    return out;
  }
  function interpolateAlphaMap(sourceAlpha, sourceSize, targetSize) {
    if (targetSize <= 0) return new Float32Array(0);
    if (sourceSize === targetSize) return new Float32Array(sourceAlpha);
    const out = new Float32Array(targetSize * targetSize);
    const scale = (sourceSize - 1) / Math.max(1, targetSize - 1);
    for (let y = 0; y < targetSize; y++) {
      const sy = y * scale;
      const y0 = Math.floor(sy);
      const y1 = Math.min(sourceSize - 1, y0 + 1);
      const fy = sy - y0;
      for (let x = 0; x < targetSize; x++) {
        const sx = x * scale;
        const x0 = Math.floor(sx);
        const x1 = Math.min(sourceSize - 1, x0 + 1);
        const fx = sx - x0;
        const p00 = sourceAlpha[y0 * sourceSize + x0];
        const p10 = sourceAlpha[y0 * sourceSize + x1];
        const p01 = sourceAlpha[y1 * sourceSize + x0];
        const p11 = sourceAlpha[y1 * sourceSize + x1];
        const top = p00 + (p10 - p00) * fx;
        const bottom = p01 + (p11 - p01) * fx;
        out[y * targetSize + x] = top + (bottom - top) * fy;
      }
    }
    return out;
  }
  function computeRegionSpatialCorrelation({ imageData, alphaMap, region }) {
    const patch = toRegionGrayscale(imageData, region);
    if (patch.length === 0 || patch.length !== alphaMap.length) return 0;
    return normalizedCrossCorrelation(patch, alphaMap);
  }
  function computeRegionGradientCorrelation({ imageData, alphaMap, region }) {
    const patch = toRegionGrayscale(imageData, region);
    if (patch.length === 0 || patch.length !== alphaMap.length) return 0;
    const size = region.size ?? Math.min(region.width, region.height);
    if (!size || size <= 2) return 0;
    const patchGrad = sobelMagnitude(patch, size, size);
    const alphaGrad = sobelMagnitude(alphaMap, size, size);
    return normalizedCrossCorrelation(patchGrad, alphaGrad);
  }
  function shouldAttemptAdaptiveFallback({
    processedImageData,
    alphaMap,
    position,
    residualThreshold = 0.22,
    originalImageData = null,
    originalSpatialMismatchThreshold = 0
  }) {
    const residualScore = computeRegionSpatialCorrelation({
      imageData: processedImageData,
      alphaMap,
      region: {
        x: position.x,
        y: position.y,
        size: position.width ?? position.size
      }
    });
    if (residualScore >= residualThreshold) {
      return true;
    }
    if (originalImageData) {
      const originalScore = computeRegionSpatialCorrelation({
        imageData: originalImageData,
        alphaMap,
        region: {
          x: position.x,
          y: position.y,
          size: position.width ?? position.size
        }
      });
      if (originalScore <= originalSpatialMismatchThreshold) {
        return true;
      }
    }
    return false;
  }
  function detectAdaptiveWatermarkRegion({
    imageData,
    alpha96,
    defaultConfig,
    threshold = DEFAULT_THRESHOLD
  }) {
    const { width, height } = imageData;
    const gray = toGrayscale(imageData);
    const grad = sobelMagnitude(gray, width, height);
    const context = { gray, grad, width, height };
    const templateCache = /* @__PURE__ */ new Map();
    const seedConfigs = buildSeedConfigs(width, height, defaultConfig);
    const seedCandidates = seedConfigs.map((config) => {
      const size = config.logoSize;
      const candidate = {
        size,
        x: width - config.marginRight - size,
        y: height - config.marginBottom - size
      };
      if (candidate.x < 0 || candidate.y < 0 || candidate.x + size > width || candidate.y + size > height) {
        return null;
      }
      const template = getTemplate(templateCache, alpha96, size);
      const score = scoreCandidate(context, template.alpha, template.grad, candidate);
      if (!score) return null;
      return {
        ...candidate,
        ...score
      };
    }).filter(Boolean);
    const bestSeed = seedCandidates.reduce((best2, candidate) => {
      if (!best2 || candidate.confidence > best2.confidence) return candidate;
      return best2;
    }, null);
    if (bestSeed && bestSeed.confidence >= threshold + 0.08) {
      return {
        found: true,
        confidence: bestSeed.confidence,
        spatialScore: bestSeed.spatialScore,
        gradientScore: bestSeed.gradientScore,
        varianceScore: bestSeed.varianceScore,
        region: {
          x: bestSeed.x,
          y: bestSeed.y,
          size: bestSeed.size
        }
      };
    }
    const baseSize = defaultConfig.logoSize;
    const minSize = clamp2(Math.round(baseSize * 0.65), 24, 144);
    const maxSize = clamp2(
      Math.min(Math.round(baseSize * 2.8), Math.floor(Math.min(width, height) * 0.4)),
      minSize,
      192
    );
    const scaleList = createScaleList(minSize, maxSize);
    const marginRange = Math.max(32, Math.round(baseSize * 0.75));
    const minMarginRight = clamp2(defaultConfig.marginRight - marginRange, 8, width - minSize - 1);
    const maxMarginRight = clamp2(defaultConfig.marginRight + marginRange, minMarginRight, width - minSize - 1);
    const minMarginBottom = clamp2(defaultConfig.marginBottom - marginRange, 8, height - minSize - 1);
    const maxMarginBottom = clamp2(defaultConfig.marginBottom + marginRange, minMarginBottom, height - minSize - 1);
    const topK = [];
    const pushTopK = (candidate) => {
      topK.push(candidate);
      topK.sort((a, b) => b.adjustedScore - a.adjustedScore);
      if (topK.length > 5) topK.length = 5;
    };
    for (const seedCandidate of seedCandidates) {
      pushTopK({
        size: seedCandidate.size,
        x: seedCandidate.x,
        y: seedCandidate.y,
        adjustedScore: seedCandidate.confidence * Math.min(1, Math.sqrt(seedCandidate.size / 96))
      });
    }
    for (const size of scaleList) {
      const tpl = getTemplate(templateCache, alpha96, size);
      for (let mr = minMarginRight; mr <= maxMarginRight; mr += 8) {
        const x = width - mr - size;
        if (x < 0) continue;
        for (let mb = minMarginBottom; mb <= maxMarginBottom; mb += 8) {
          const y = height - mb - size;
          if (y < 0) continue;
          const score = scoreCandidate(context, tpl.alpha, tpl.grad, { x, y, size });
          if (!score) continue;
          const adjustedScore = score.confidence * Math.min(1, Math.sqrt(size / 96));
          if (adjustedScore < 0.08) continue;
          pushTopK({
            size,
            x,
            y,
            adjustedScore
          });
        }
      }
    }
    let best = bestSeed ?? {
      x: width - defaultConfig.marginRight - defaultConfig.logoSize,
      y: height - defaultConfig.marginBottom - defaultConfig.logoSize,
      size: defaultConfig.logoSize,
      confidence: 0,
      spatialScore: 0,
      gradientScore: 0,
      varianceScore: 0
    };
    for (const coarse of topK) {
      const scaleLo = clamp2(coarse.size - 10, minSize, maxSize);
      const scaleHi = clamp2(coarse.size + 10, minSize, maxSize);
      for (let size = scaleLo; size <= scaleHi; size += 2) {
        const tpl = getTemplate(templateCache, alpha96, size);
        for (let x = coarse.x - 8; x <= coarse.x + 8; x += 2) {
          if (x < 0 || x + size > width) continue;
          for (let y = coarse.y - 8; y <= coarse.y + 8; y += 2) {
            if (y < 0 || y + size > height) continue;
            const score = scoreCandidate(context, tpl.alpha, tpl.grad, { x, y, size });
            if (!score) continue;
            if (score.confidence > best.confidence) {
              best = {
                x,
                y,
                size,
                ...score
              };
            }
          }
        }
      }
    }
    return {
      found: best.confidence >= threshold,
      confidence: best.confidence,
      spatialScore: best.spatialScore,
      gradientScore: best.gradientScore,
      varianceScore: best.varianceScore,
      region: {
        x: best.x,
        y: best.y,
        size: best.size
      }
    };
  }

  // src/core/restorationMetrics.js
  var NEAR_BLACK_THRESHOLD = 5;
  var TEXTURE_REFERENCE_MARGIN = 1;
  var TEXTURE_STD_FLOOR_RATIO = 0.8;
  var TEXTURE_DARKNESS_VISIBILITY_HARD_REJECT_THRESHOLD = 1.5;
  var TEXTURE_DARKNESS_HARD_REJECT_PENALTY_THRESHOLD = 0.5;
  var TEXTURE_FLATNESS_HARD_REJECT_PENALTY_THRESHOLD = 0.2;
  var DEFAULT_HALO_MIN_ALPHA = 0.12;
  var DEFAULT_HALO_MAX_ALPHA = 0.35;
  var DEFAULT_HALO_OUTSIDE_ALPHA_MAX = 0.01;
  var DEFAULT_HALO_OUTER_MARGIN = 3;
  var DIFF_NEGATIVE_THRESHOLD = 1 / 255;
  var DIFF_CLIP_ORIGINAL_THRESHOLD = 5;
  var DIFF_CLIP_CANDIDATE_THRESHOLD = 0;
  var RECOMPOSE_MAX_ALPHA = 0.99;
  var DIFF_DARK_HALO_VISUAL_WEIGHT = 4e-3;
  var DIFF_NEW_CLIP_VISUAL_WEIGHT = 0.5;
  function meanAndVariance2(values) {
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
      sum += values[i];
    }
    const mean = values.length > 0 ? sum / values.length : 0;
    let sq = 0;
    for (let i = 0; i < values.length; i++) {
      const delta = values[i] - mean;
      sq += delta * delta;
    }
    return {
      mean,
      variance: values.length > 0 ? sq / values.length : 0
    };
  }
  function normalizedCorrelation(a, b) {
    if (a.length !== b.length || a.length === 0) return 0;
    const statsA = meanAndVariance2(a);
    const statsB = meanAndVariance2(b);
    const den = Math.sqrt(statsA.variance * statsB.variance) * a.length;
    if (den < 1e-8) return 0;
    let num = 0;
    for (let i = 0; i < a.length; i++) {
      num += (a[i] - statsA.mean) * (b[i] - statsB.mean);
    }
    return num / den;
  }
  function sobelMagnitude2(values, width, height) {
    const out = new Float32Array(width * height);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        const gx = -values[i - width - 1] - 2 * values[i - 1] - values[i + width - 1] + values[i - width + 1] + 2 * values[i + 1] + values[i + width + 1];
        const gy = -values[i - width - 1] - 2 * values[i - width] - values[i - width + 1] + values[i + width - 1] + 2 * values[i + width] + values[i + width + 1];
        out[i] = Math.sqrt(gx * gx + gy * gy);
      }
    }
    return out;
  }
  function cloneImageData(imageData) {
    if (typeof ImageData !== "undefined" && imageData instanceof ImageData) {
      return new ImageData(
        new Uint8ClampedArray(imageData.data),
        imageData.width,
        imageData.height
      );
    }
    return {
      width: imageData.width,
      height: imageData.height,
      data: new Uint8ClampedArray(imageData.data)
    };
  }
  function calculateNearBlackRatio(imageData, position) {
    let nearBlack = 0;
    let total = 0;
    for (let row = 0; row < position.height; row++) {
      for (let col = 0; col < position.width; col++) {
        const idx = ((position.y + row) * imageData.width + (position.x + col)) * 4;
        const r = imageData.data[idx];
        const g = imageData.data[idx + 1];
        const b = imageData.data[idx + 2];
        if (r <= NEAR_BLACK_THRESHOLD && g <= NEAR_BLACK_THRESHOLD && b <= NEAR_BLACK_THRESHOLD) {
          nearBlack++;
        }
        total++;
      }
    }
    return total > 0 ? nearBlack / total : 0;
  }
  function calculateRegionTextureStats(imageData, region) {
    let sum = 0;
    let sq = 0;
    let total = 0;
    for (let row = 0; row < region.height; row++) {
      for (let col = 0; col < region.width; col++) {
        const idx = ((region.y + row) * imageData.width + (region.x + col)) * 4;
        const lum = 0.2126 * imageData.data[idx] + 0.7152 * imageData.data[idx + 1] + 0.0722 * imageData.data[idx + 2];
        sum += lum;
        sq += lum * lum;
        total++;
      }
    }
    const meanLum = total > 0 ? sum / total : 0;
    const variance = total > 0 ? Math.max(0, sq / total - meanLum * meanLum) : 0;
    return {
      meanLum,
      stdLum: Math.sqrt(variance)
    };
  }
  function getRegionTextureStats(imageData, region) {
    return calculateRegionTextureStats(imageData, region);
  }
  function assessAlphaBandHalo({
    imageData,
    position,
    alphaMap,
    minAlpha = DEFAULT_HALO_MIN_ALPHA,
    maxAlpha = DEFAULT_HALO_MAX_ALPHA,
    outsideAlphaMax = DEFAULT_HALO_OUTSIDE_ALPHA_MAX,
    outerMargin = DEFAULT_HALO_OUTER_MARGIN
  }) {
    let bandSum = 0;
    let bandSq = 0;
    let bandCount = 0;
    let outerSum = 0;
    let outerSq = 0;
    let outerCount = 0;
    for (let row = -outerMargin; row < position.height + outerMargin; row++) {
      for (let col = -outerMargin; col < position.width + outerMargin; col++) {
        const pixelX = position.x + col;
        const pixelY = position.y + row;
        if (pixelX < 0 || pixelY < 0 || pixelX >= imageData.width || pixelY >= imageData.height) {
          continue;
        }
        const pixelIndex = (pixelY * imageData.width + pixelX) * 4;
        const luminance = 0.2126 * imageData.data[pixelIndex] + 0.7152 * imageData.data[pixelIndex + 1] + 0.0722 * imageData.data[pixelIndex + 2];
        const insideRegion = row >= 0 && col >= 0 && row < position.height && col < position.width;
        const alpha = insideRegion ? alphaMap[row * position.width + col] : 0;
        if (insideRegion && alpha >= minAlpha && alpha <= maxAlpha) {
          bandSum += luminance;
          bandSq += luminance * luminance;
          bandCount++;
          continue;
        }
        if (!insideRegion || alpha <= outsideAlphaMax) {
          outerSum += luminance;
          outerSq += luminance * luminance;
          outerCount++;
        }
      }
    }
    const bandMeanLum = bandCount > 0 ? bandSum / bandCount : 0;
    const outerMeanLum = outerCount > 0 ? outerSum / outerCount : 0;
    const bandStdLum = bandCount > 0 ? Math.sqrt(Math.max(0, bandSq / bandCount - bandMeanLum * bandMeanLum)) : 0;
    const outerStdLum = outerCount > 0 ? Math.sqrt(Math.max(0, outerSq / outerCount - outerMeanLum * outerMeanLum)) : 0;
    const deltaLum = bandMeanLum - outerMeanLum;
    const visibility = deltaLum / Math.max(1, outerStdLum);
    return {
      bandCount,
      outerCount,
      bandMeanLum,
      outerMeanLum,
      bandStdLum,
      outerStdLum,
      deltaLum,
      positiveDeltaLum: Math.max(0, deltaLum),
      visibility
    };
  }
  function assessRemovalDiffArtifacts({
    originalImageData,
    candidateImageData,
    alphaMap,
    position,
    alphaGain = 1
  }) {
    if (!originalImageData || !candidateImageData || !alphaMap || !position) {
      return null;
    }
    const total = position.width * position.height;
    if (total <= 0) return null;
    const positiveDiff = new Float32Array(total);
    const signedDiff = new Float32Array(total);
    const candidateLum = new Float32Array(total);
    const gainedAlpha = new Float32Array(total);
    let negativeDiffCount = 0;
    let newlyClippedCount = 0;
    let recomposeError = 0;
    let weightedRecomposeError = 0;
    let recomposeCount = 0;
    for (let row = 0; row < position.height; row++) {
      for (let col = 0; col < position.width; col++) {
        const localIndex = row * position.width + col;
        const pixelIndex = ((position.y + row) * originalImageData.width + position.x + col) * 4;
        const beforeR = originalImageData.data[pixelIndex];
        const beforeG = originalImageData.data[pixelIndex + 1];
        const beforeB = originalImageData.data[pixelIndex + 2];
        const afterR = candidateImageData.data[pixelIndex];
        const afterG = candidateImageData.data[pixelIndex + 1];
        const afterB = candidateImageData.data[pixelIndex + 2];
        const beforeLum = 0.2126 * beforeR + 0.7152 * beforeG + 0.0722 * beforeB;
        const afterLum = 0.2126 * afterR + 0.7152 * afterG + 0.0722 * afterB;
        const diff = (beforeLum - afterLum) / 255;
        const alpha = Math.min(RECOMPOSE_MAX_ALPHA, Math.max(0, alphaMap[localIndex] * alphaGain));
        positiveDiff[localIndex] = Math.max(0, diff);
        signedDiff[localIndex] = diff;
        candidateLum[localIndex] = afterLum / 255;
        gainedAlpha[localIndex] = alpha;
        if (diff < -DIFF_NEGATIVE_THRESHOLD) {
          negativeDiffCount++;
        }
        if (afterR <= DIFF_CLIP_CANDIDATE_THRESHOLD && beforeR > DIFF_CLIP_ORIGINAL_THRESHOLD || afterG <= DIFF_CLIP_CANDIDATE_THRESHOLD && beforeG > DIFF_CLIP_ORIGINAL_THRESHOLD || afterB <= DIFF_CLIP_CANDIDATE_THRESHOLD && beforeB > DIFF_CLIP_ORIGINAL_THRESHOLD) {
          newlyClippedCount++;
        }
        for (const [before, after] of [[beforeR, afterR], [beforeG, afterG], [beforeB, afterB]]) {
          const recomposed = after * (1 - alpha) + 255 * alpha;
          const error = Math.abs(recomposed - before) / 255;
          recomposeError += error;
          weightedRecomposeError += error * Math.max(0.02, alpha);
          recomposeCount++;
        }
      }
    }
    const alphaGradient = sobelMagnitude2(gainedAlpha, position.width, position.height);
    const diffGradient = sobelMagnitude2(positiveDiff, position.width, position.height);
    const candidateGradient = sobelMagnitude2(candidateLum, position.width, position.height);
    const scores = scoreRegion(candidateImageData, alphaMap, position);
    const halo = assessAlphaBandHalo({
      imageData: candidateImageData,
      position,
      alphaMap
    });
    const newlyClippedRatio = newlyClippedCount / total;
    const visualArtifactCost = Math.abs(scores.spatialScore) * 0.25 + Math.max(0, scores.gradientScore) + Math.max(0, -halo.deltaLum) * DIFF_DARK_HALO_VISUAL_WEIGHT + newlyClippedRatio * DIFF_NEW_CLIP_VISUAL_WEIGHT;
    return {
      spatialScore: scores.spatialScore,
      gradientScore: scores.gradientScore,
      recomposeError: recomposeError / Math.max(1, recomposeCount),
      weightedRecomposeError: weightedRecomposeError / Math.max(1, recomposeCount),
      diffTemplateCorrelation: normalizedCorrelation(positiveDiff, gainedAlpha),
      signedDiffTemplateCorrelation: normalizedCorrelation(signedDiff, gainedAlpha),
      diffGradientCorrelation: normalizedCorrelation(diffGradient, alphaGradient),
      candidateGradientCorrelation: normalizedCorrelation(candidateGradient, alphaGradient),
      negativeDiffRatio: negativeDiffCount / total,
      newlyClippedRatio,
      halo,
      visualArtifactCost
    };
  }
  function getReferenceRegion(position, imageData) {
    const referenceY = position.y - position.height;
    if (referenceY < 0) return null;
    return {
      x: position.x,
      y: referenceY,
      width: position.width,
      height: position.height
    };
  }
  function assessReferenceTextureAlignmentFromStats({
    originalImageData,
    referenceImageData,
    candidateTextureStats,
    position
  }) {
    const resolvedReferenceImageData = referenceImageData ?? originalImageData;
    const referenceRegion = resolvedReferenceImageData ? getReferenceRegion(position, resolvedReferenceImageData) : null;
    const referenceTextureStats = referenceRegion ? calculateRegionTextureStats(resolvedReferenceImageData, referenceRegion) : null;
    const darknessPenalty = referenceTextureStats && candidateTextureStats ? Math.max(0, referenceTextureStats.meanLum - candidateTextureStats.meanLum - TEXTURE_REFERENCE_MARGIN) / Math.max(1, referenceTextureStats.meanLum) : 0;
    const flatnessPenalty = referenceTextureStats && candidateTextureStats ? Math.max(0, referenceTextureStats.stdLum * TEXTURE_STD_FLOOR_RATIO - candidateTextureStats.stdLum) / Math.max(1, referenceTextureStats.stdLum) : 0;
    const darknessVisibility = referenceTextureStats && candidateTextureStats ? Math.max(0, referenceTextureStats.meanLum - candidateTextureStats.meanLum - TEXTURE_REFERENCE_MARGIN) / Math.max(1, referenceTextureStats.stdLum) : 0;
    const tooDark = darknessPenalty > 0;
    const tooFlat = flatnessPenalty > 0;
    const visibleDarkHole = tooDark && darknessVisibility >= TEXTURE_DARKNESS_VISIBILITY_HARD_REJECT_THRESHOLD;
    const strongDarkFlatCollapse = tooDark && tooFlat && darknessPenalty >= TEXTURE_DARKNESS_HARD_REJECT_PENALTY_THRESHOLD && flatnessPenalty >= TEXTURE_FLATNESS_HARD_REJECT_PENALTY_THRESHOLD;
    return {
      referenceTextureStats,
      candidateTextureStats,
      darknessPenalty,
      flatnessPenalty,
      darknessVisibility,
      texturePenalty: darknessPenalty * 2 + flatnessPenalty * 2,
      tooDark,
      tooFlat,
      visibleDarkHole,
      hardReject: strongDarkFlatCollapse || visibleDarkHole
    };
  }
  function scoreRegion(imageData, alphaMap, position) {
    return {
      spatialScore: computeRegionSpatialCorrelation({
        imageData,
        alphaMap,
        region: {
          x: position.x,
          y: position.y,
          size: position.width
        }
      }),
      gradientScore: computeRegionGradientCorrelation({
        imageData,
        alphaMap,
        region: {
          x: position.x,
          y: position.y,
          size: position.width
        }
      })
    };
  }

  // src/core/watermarkPresence.js
  function hasReliableStandardWatermarkSignal({ spatialScore, gradientScore }) {
    return classifyStandardWatermarkSignal({ spatialScore, gradientScore }).tier === "direct-match";
  }
  function hasReliableAdaptiveWatermarkSignal(adaptiveResult) {
    return classifyAdaptiveWatermarkSignal(adaptiveResult).tier === "direct-match";
  }

  // src/core/watermarkScoring.js
  var DEFAULT_CLEARED_SPATIAL_RESIDUAL = 0.04;
  var DEFAULT_CLEARED_GRADIENT_RESIDUAL = 0.12;
  var DEFAULT_EARLY_ACCEPT_MAX_SOURCE_PRIORITY = 3;
  var DEFAULT_EARLY_ACCEPT_MIN_SUPPRESSION_GAIN = 0.25;
  function toFiniteNumber2(value) {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  }
  function scoreOriginalEvidence({ spatial, gradient } = {}) {
    const resolvedSpatial = toFiniteNumber2(spatial) ?? 0;
    const resolvedGradient = toFiniteNumber2(gradient) ?? 0;
    let tier = "none";
    if (resolvedSpatial >= 0.3 && resolvedGradient >= 0.12 || resolvedGradient >= 0.45) {
      tier = "strong";
    } else if (resolvedSpatial >= 0.15 || resolvedGradient >= 0.08) {
      tier = "medium";
    } else if (resolvedSpatial >= 0.05 || resolvedGradient >= 0.03) {
      tier = "weak";
    }
    return {
      tier,
      spatial: spatial ?? null,
      gradient: gradient ?? null,
      score: resolvedSpatial + Math.max(0, resolvedGradient) * 0.8
    };
  }
  function originalEvidenceRank(tier) {
    if (tier === "strong") return 3;
    if (tier === "medium") return 2;
    if (tier === "weak") return 1;
    return 0;
  }
  function scoreResidual({
    processedSpatial,
    processedGradient,
    suppressionGain = null,
    artifactCost = 0,
    clearedSpatialResidual = DEFAULT_CLEARED_SPATIAL_RESIDUAL,
    clearedGradientResidual = DEFAULT_CLEARED_GRADIENT_RESIDUAL
  } = {}) {
    const spatial = toFiniteNumber2(processedSpatial);
    const gradient = toFiniteNumber2(processedGradient);
    const spatialResidual = Math.abs(spatial ?? 0);
    const gradientResidual = Math.max(0, gradient ?? 0);
    const cost = toFiniteNumber2(artifactCost) ?? 0;
    return {
      cleared: spatialResidual <= clearedSpatialResidual && gradientResidual <= clearedGradientResidual,
      spatial,
      gradient,
      spatialResidual,
      gradientResidual,
      suppressionGain: toFiniteNumber2(suppressionGain),
      artifactCost: cost,
      score: spatialResidual + gradientResidual * 0.6 + cost * 0.25
    };
  }
  function scoreDamage({
    hardReject = false,
    nearBlackIncrease = 0,
    texturePenalty = 0,
    newlyClippedRatio = 0,
    halo = null
  } = {}) {
    const resolvedNearBlackIncrease = toFiniteNumber2(nearBlackIncrease) ?? 0;
    const resolvedTexturePenalty = toFiniteNumber2(texturePenalty) ?? 0;
    const resolvedNewlyClippedRatio = toFiniteNumber2(newlyClippedRatio) ?? 0;
    const reasons = [];
    if (hardReject === true) reasons.push("hard-reject");
    if (resolvedNearBlackIncrease > 0.05) reasons.push("near-black");
    if (resolvedTexturePenalty > 0.25) reasons.push("texture");
    if (resolvedNewlyClippedRatio > 0.03) reasons.push("clipping");
    return {
      safe: reasons.length === 0,
      penalty: Math.max(0, resolvedNearBlackIncrease) * 3 + resolvedTexturePenalty + resolvedNewlyClippedRatio * 8,
      reason: reasons.length > 0 ? reasons.join(",") : null,
      nearBlackIncrease: nearBlackIncrease ?? null,
      texturePenalty: texturePenalty ?? null,
      newlyClippedRatio: newlyClippedRatio ?? null,
      halo
    };
  }
  function buildRankingKey({
    sourcePriority = 9,
    originalEvidenceTier = "none",
    damageSafe = false,
    residualScore = 0,
    alphaPriorityIndex = 99,
    damagePenalty = 0
  } = {}) {
    return [
      sourcePriority,
      -originalEvidenceRank(originalEvidenceTier),
      damageSafe ? 0 : 1,
      Number((toFiniteNumber2(residualScore) ?? 0).toFixed(6)),
      alphaPriorityIndex,
      Number((toFiniteNumber2(damagePenalty) ?? 0).toFixed(6))
    ];
  }
  function compareRankingKey(left, right) {
    const length = Math.max(left?.length ?? 0, right?.length ?? 0);
    for (let index = 0; index < length; index++) {
      const leftValue = left?.[index] ?? 0;
      const rightValue = right?.[index] ?? 0;
      if (leftValue !== rightValue) return leftValue - rightValue;
    }
    return 0;
  }
  function shouldEarlyAccept({
    sourcePriority = 9,
    originalEvidence = null,
    residual = null,
    damage = null,
    maxSourcePriority = DEFAULT_EARLY_ACCEPT_MAX_SOURCE_PRIORITY,
    minSuppressionGain = DEFAULT_EARLY_ACCEPT_MIN_SUPPRESSION_GAIN
  } = {}) {
    const resolvedSourcePriority = toFiniteNumber2(sourcePriority) ?? 9;
    const suppressionGain = toFiniteNumber2(residual?.suppressionGain) ?? 0;
    return resolvedSourcePriority <= maxSourcePriority && originalEvidence?.tier === "strong" && residual?.cleared === true && suppressionGain >= minSuppressionGain && damage?.safe === true;
  }

  // src/core/candidateSelector.js
  var MAX_NEAR_BLACK_RATIO_INCREASE = 0.05;
  var VALIDATION_MIN_IMPROVEMENT = 0.08;
  var VALIDATION_TARGET_RESIDUAL = 0.22;
  var VALIDATION_MAX_GRADIENT_INCREASE = 0.04;
  var VALIDATION_MIN_CONFIDENCE_FOR_ADAPTIVE_TRIAL = 0.25;
  var STANDARD_FAST_PATH_RESIDUAL_THRESHOLD = 0.22;
  var STANDARD_FAST_PATH_GRADIENT_THRESHOLD = 0.08;
  var FIXED_CORE_MAX_ACCEPTED_SPATIAL_RESIDUAL = 0.45;
  var STANDARD_EXPAND_CATALOG_MIN_ORIGINAL_GRADIENT = 0.12;
  var WEAK_ALPHA_PRIORITY_CLEAN_GRADIENT_THRESHOLD = 0.12;
  var STRONG_ORIGINAL_SIGNAL_SPATIAL_ADVANTAGE = 0.2;
  var STRONG_ORIGINAL_SIGNAL_GRADIENT_ADVANTAGE = 0.25;
  var STANDARD_NEARBY_SEARCH_RESIDUAL_THRESHOLD = 0.18;
  var STANDARD_NEARBY_SEARCH_GRADIENT_THRESHOLD = 0.05;
  var STANDARD_LOCAL_SHIFT_STRONG_BASE_GRADIENT_SCORE = 0.35;
  var STANDARD_LOCAL_SHIFT_STRONG_BASE_SPATIAL_SCORE = 0.8;
  var STANDARD_LOCAL_SHIFT_CANONICAL_MIN_GRADIENT_SCORE = 0.2;
  var STANDARD_LOCAL_SHIFT_CANONICAL_MIN_SPATIAL_SCORE = 0.22;
  var STANDARD_LOCAL_SHIFT_WEAK_CANDIDATE_GRADIENT_SCORE = 0.12;
  var STANDARD_LOCAL_SHIFT_WEAK_CANDIDATE_SPATIAL_SCORE = 0.65;
  var STANDARD_LOCAL_SHIFT_MIN_VALIDATION_ADVANTAGE = 0.3;
  var STANDARD_LOCAL_SHIFT_SKIP_PROCESSED_GRADIENT_THRESHOLD = 0.02;
  var STANDARD_LOCAL_SHIFT_PRESERVE_CLEAN_BASE_GRADIENT_THRESHOLD = 0.02;
  var STANDARD_LOCAL_SHIFT_MAX_CANDIDATE_GRADIENT_FOR_CLEAN_BASE = 0.03;
  var STANDARD_PRESERVE_GRADIENT_DELTA = 0.25;
  var STANDARD_PRESERVE_MAX_RESIDUAL = 0.4;
  var STANDARD_PRESERVE_MIN_IMPROVEMENT = 0.3;
  var STANDARD_TEXT_OVERLAP_MIN_SPATIAL_SCORE = 0.22;
  var STANDARD_TEXT_OVERLAP_MIN_GRADIENT_SCORE = 0.18;
  var STANDARD_TEXT_OVERLAP_MIN_IMPROVEMENT = 0.25;
  var STANDARD_TEXT_OVERLAP_MAX_RESIDUAL = 0.1;
  var STANDARD_TEXT_OVERLAP_MIN_GRADIENT_DROP = 0.1;
  var STANDARD_VALIDATION_MIN_ORIGINAL_SPATIAL_SCORE = 0.05;
  var STANDARD_VALIDATION_MIN_ORIGINAL_GRADIENT_SCORE = 0.12;
  var STANDARD_CONSERVATIVE_CATALOG_PREFERRED_ALPHA_GAIN = 0.55;
  var STANDARD_CONSERVATIVE_CATALOG_MAX_ALPHA_GAIN = 0.6;
  var STANDARD_CONSERVATIVE_CATALOG_MIN_ORIGINAL_SPATIAL_SCORE = 0.12;
  var STANDARD_CONSERVATIVE_CATALOG_MIN_ORIGINAL_GRADIENT_SCORE = 0.08;
  var STANDARD_CONSERVATIVE_CATALOG_MAX_RESIDUAL = 0.12;
  var STANDARD_CONSERVATIVE_CATALOG_MAX_GRADIENT = 0.12;
  var STANDARD_CONSERVATIVE_CATALOG_MIN_IMPROVEMENT = 0.12;
  var STANDARD_CONSERVATIVE_CATALOG_MAX_NEAR_BLACK_INCREASE = 5e-3;
  var STANDARD_VISIBLE_CATALOG_MAX_ALPHA_GAIN = 0.6;
  var STANDARD_VISIBLE_CATALOG_MIN_ORIGINAL_SPATIAL_SCORE = 0.45;
  var STANDARD_VISIBLE_CATALOG_MIN_ORIGINAL_GRADIENT_SCORE = 0.55;
  var STANDARD_VISIBLE_CATALOG_MAX_SPATIAL_RESIDUAL = 0.35;
  var STANDARD_VISIBLE_CATALOG_MAX_GRADIENT_RESIDUAL = 0.18;
  var STANDARD_VISIBLE_CATALOG_MIN_IMPROVEMENT = 0.7;
  var STANDARD_VISIBLE_CATALOG_MAX_NEAR_BLACK_INCREASE = 0.05;
  var STANDARD_HARD_REJECT_OVERRIDE_MIN_SPATIAL_SCORE = 0.9;
  var STANDARD_HARD_REJECT_OVERRIDE_MIN_GRADIENT_SCORE = 0.7;
  var STANDARD_HARD_REJECT_OVERRIDE_MAX_RESIDUAL = 0.08;
  var STANDARD_HARD_REJECT_OVERRIDE_MAX_GRADIENT = 0.1;
  var STANDARD_HARD_REJECT_OVERRIDE_MIN_IMPROVEMENT = 0.7;
  var STANDARD_HARD_REJECT_OVERRIDE_MAX_NEAR_BLACK_INCREASE = 0.01;
  var STANDARD_STRONG_SIGNAL_NEAR_BLACK_OVERRIDE_MIN_SPATIAL_SCORE = 0.9;
  var STANDARD_STRONG_SIGNAL_NEAR_BLACK_OVERRIDE_MIN_GRADIENT_SCORE = 0.7;
  var STANDARD_STRONG_SIGNAL_NEAR_BLACK_OVERRIDE_MAX_RESIDUAL = 0.7;
  var STANDARD_STRONG_SIGNAL_NEAR_BLACK_OVERRIDE_MAX_GRADIENT = 0.32;
  var STANDARD_STRONG_SIGNAL_NEAR_BLACK_OVERRIDE_MIN_IMPROVEMENT = 0.7;
  var STANDARD_STRONG_SIGNAL_NEAR_BLACK_OVERRIDE_MIN_GRADIENT_DROP = 0.6;
  var STANDARD_STRONG_SIGNAL_NEAR_BLACK_OVERRIDE_MAX_NEAR_BLACK_INCREASE = 0.4;
  var TEMPLATE_ALIGN_SHIFTS = [-0.5, -0.25, 0, 0.25, 0.5];
  var TEMPLATE_ALIGN_SCALES = [0.99, 1, 1.01];
  var STANDARD_NEARBY_SHIFTS = [-12, -8, -4, 0, 4, 8, 12];
  var STANDARD_FINE_LOCAL_SHIFTS = [-2, -1, 0, 1, 2];
  var STANDARD_SIZE_JITTERS = [-12, -10, -8, -6, -4, -2, 2, 4, 6, 8, 10, 12];
  var FIXED_CORE_LOCAL_SIZE_DELTAS = [-3, -2, -1, 0, 1, 2, 3, 4];
  var FIXED_CORE_LOCAL_MARGIN_DELTAS = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  var FIXED_CORE_LOCAL_MIN_ORIGINAL_SPATIAL_SCORE = 0.7;
  var FIXED_CORE_LOCAL_MIN_ORIGINAL_GRADIENT_SCORE = 0.3;
  var FIXED_CORE_LOCAL_VISIBLE_CATALOG_MIN_ORIGINAL_SPATIAL_SCORE = 0.45;
  var FIXED_CORE_LOCAL_VISIBLE_CATALOG_MIN_ORIGINAL_GRADIENT_SCORE = 0.55;
  var PREVIEW_ANCHOR_MIN_SIZE = 24;
  var PREVIEW_ANCHOR_MAX_SIZE_RATIO = 1.05;
  var PREVIEW_ANCHOR_MIN_SIZE_RATIO = 0.55;
  var PREVIEW_ANCHOR_MARGIN_WINDOW = 16;
  var PREVIEW_ANCHOR_MARGIN_EXTENSION = 8;
  var PREVIEW_ANCHOR_SIZE_STEP = 2;
  var PREVIEW_ANCHOR_MARGIN_STEP = 2;
  var PREVIEW_ANCHOR_TOP_K = 8;
  var PREVIEW_ANCHOR_MIN_SCORE = 0.2;
  var PREVIEW_ANCHOR_LOCAL_DELTAS = [-1, 0, 1];
  var PREVIEW_TEMPLATE_ALIGN_SHIFTS = [-1, -0.5, 0, 0.5, 1];
  var PREVIEW_TEMPLATE_ALIGN_SCALES = [0.985, 1, 1.015];
  var PREVIEW_ANCHOR_GAIN_SKIP_RESIDUAL_THRESHOLD = 0.22;
  var PREVIEW_ANCHOR_GAIN_SKIP_GRADIENT_THRESHOLD = 0.24;
  var CORE_ALPHA_PRIORITY_GAINS = Object.freeze([0.6, 1, 1.15, 1.3, 0.45, 0.7, 0.85, 0.55]);
  var CURRENT_LARGE_MARGIN_ULTRA_WEAK_ALPHA_GAINS = Object.freeze([0.25, 0.3, 0.35, 0.4]);
  var STANDARD_ANCHOR_WEAK_ALPHA_RESCUE_GAINS = Object.freeze([0.55, 0.7, 0.85]);
  var STANDARD_ANCHOR_WEAK_RESCUE_MAX_SPATIAL = 0.35;
  var STANDARD_ANCHOR_WEAK_RESCUE_MAX_GRADIENT = 0.18;
  var STANDARD_ANCHOR_WEAK_RESCUE_MIN_IMPROVEMENT = 0.08;
  var STANDARD_ANCHOR_WEAK_RESCUE_MAX_NEAR_BLACK_INCREASE = 0.02;
  var CURRENT_LARGE_MARGIN_WEAK_RESCUE_MAX_SPATIAL = 0.22;
  var CURRENT_LARGE_MARGIN_WEAK_RESCUE_MAX_GRADIENT = 0.36;
  var CURRENT_LARGE_MARGIN_WEAK_RESCUE_MIN_ORIGINAL_SPATIAL = 0.17;
  var CURRENT_LARGE_MARGIN_WEAK_RESCUE_MIN_ORIGINAL_GRADIENT = 0.12;
  var CURRENT_LARGE_MARGIN_WEAK_RESCUE_MIN_IMPROVEMENT = 0.08;
  var CURRENT_LARGE_MARGIN_WEAK_RESCUE_MAX_NEAR_BLACK_INCREASE = 0.01;
  var CURRENT_LARGE_MARGIN_WEAK_RESCUE_MAX_TEXTURE = 0.55;
  var CURRENT_LARGE_MARGIN_MEDIUM_RESCUE_MIN_ORIGINAL_SPATIAL = 0.4;
  var CURRENT_LARGE_MARGIN_MEDIUM_RESCUE_MIN_ORIGINAL_GRADIENT = 0.25;
  var CURRENT_LARGE_MARGIN_MEDIUM_RESCUE_MAX_SPATIAL = 0.36;
  var CURRENT_LARGE_MARGIN_MEDIUM_RESCUE_MAX_GRADIENT = 0.24;
  var CURRENT_LARGE_MARGIN_MEDIUM_RESCUE_MAX_TEXTURE = 0.1;
  var CURRENT_LARGE_MARGIN_VISIBLE_RESCUE_MIN_ORIGINAL_SPATIAL = 0.8;
  var CURRENT_LARGE_MARGIN_VISIBLE_RESCUE_MIN_ORIGINAL_GRADIENT = 0.8;
  var CURRENT_LARGE_MARGIN_VISIBLE_RESCUE_MAX_SPATIAL = 0.35;
  var CURRENT_LARGE_MARGIN_VISIBLE_RESCUE_MAX_GRADIENT = 0.18;
  var CURRENT_LARGE_MARGIN_VISIBLE_RESCUE_MIN_IMPROVEMENT = 0.7;
  var CURRENT_LARGE_MARGIN_VISIBLE_RESCUE_MAX_NEAR_BLACK_INCREASE = 0.05;
  var CURRENT_LARGE_MARGIN_GRADIENT_CLEAR_MIN_ORIGINAL_GRADIENT = 0.5;
  var CURRENT_LARGE_MARGIN_GRADIENT_CLEAR_MAX_ORIGINAL_SPATIAL = 0.35;
  var CURRENT_LARGE_MARGIN_GRADIENT_CLEAR_MAX_ALPHA_GAIN = 0.6;
  var CURRENT_LARGE_MARGIN_GRADIENT_CLEAR_MAX_TEXTURE = 0.08;
  var CURRENT_LARGE_MARGIN_GRADIENT_CLEAR_MAX_SPATIAL = 0.32;
  var CURRENT_LARGE_MARGIN_GRADIENT_CLEAR_MIN_GRADIENT_DROP = 0.12;
  var ORIGIN_REGION = Object.freeze({ x: 0, y: 0 });
  function mergeCandidateProvenance(...provenanceParts) {
    const merged = {};
    for (const provenance of provenanceParts) {
      if (!provenance || typeof provenance !== "object") continue;
      Object.assign(merged, provenance);
    }
    return Object.keys(merged).length > 0 ? merged : null;
  }
  function inferCandidateSourcePriority({ source = "", provenance = null } = {}) {
    const catalogPriority = Number(provenance?.catalogSourcePriority);
    if (Number.isFinite(catalogPriority)) return catalogPriority;
    if (provenance?.localShift === true) return 6;
    if (provenance?.sizeJitter === true) return 7;
    if (provenance?.previewAnchor === true || String(source).includes("preview-anchor")) return 8;
    if (provenance?.adaptive === true || source === "adaptive") return 9;
    if (String(source).startsWith("standard+catalog")) return 3;
    if (String(source).startsWith("standard")) return 0;
    return 9;
  }
  function inferAlphaPriorityIndex(alphaGain) {
    const index = CORE_ALPHA_PRIORITY_GAINS.findIndex((candidateGain) => Math.abs(candidateGain - alphaGain) < 1e-4);
    return index >= 0 ? index : 99;
  }
  function isProjectedPreviewCatalogConfig(originalImageData, candidateConfig, baseConfig) {
    if (!originalImageData || !candidateConfig) return false;
    if (candidateConfig.fixedVariant === true) return false;
    if (matchOfficialGeminiImageSize(originalImageData.width, originalImageData.height)) return false;
    return candidateConfig.logoSize < 48 || candidateConfig.logoSize <= 48 && candidateConfig.marginRight < 32 && candidateConfig.marginBottom < 32;
  }
  function buildStandardCandidateSeeds({
    originalImageData,
    config,
    position,
    alpha48,
    alpha96,
    alpha96Variants = null,
    getAlphaMap,
    resolveAlphaMap = null,
    includeCatalogVariants = true
  }) {
    const catalogEntries = includeCatalogVariants ? resolveGeminiWatermarkSearchCatalogEntries(
      originalImageData.width,
      originalImageData.height,
      config
    ) : [{ config, metadata: null }];
    const seeds = [];
    for (const catalogEntry of catalogEntries) {
      const candidateConfig = catalogEntry.config;
      const candidatePosition = candidateConfig === config ? position : {
        x: originalImageData.width - candidateConfig.marginRight - candidateConfig.logoSize,
        y: originalImageData.height - candidateConfig.marginBottom - candidateConfig.logoSize,
        width: candidateConfig.logoSize,
        height: candidateConfig.logoSize
      };
      if (candidatePosition.x < 0 || candidatePosition.y < 0 || candidatePosition.x + candidatePosition.width > originalImageData.width || candidatePosition.y + candidatePosition.height > originalImageData.height) {
        continue;
      }
      const alphaMap = resolveAlphaMapForConfig(candidateConfig, {
        alpha48,
        alpha96,
        alpha96Variants,
        getAlphaMap,
        resolveAlphaMap
      });
      if (!alphaMap) continue;
      const projectedPreviewCatalog = isProjectedPreviewCatalogConfig(
        originalImageData,
        candidateConfig,
        config
      );
      seeds.push({
        config: candidateConfig,
        position: candidatePosition,
        alphaMap,
        source: projectedPreviewCatalog ? "standard+preview-anchor" : candidateConfig === config ? "standard" : "standard+catalog",
        provenance: mergeCandidateProvenance(
          candidateConfig === config ? null : { catalogVariant: true },
          candidateConfig.fixedVariant === true ? { fixedVariant: true } : null,
          projectedPreviewCatalog ? { previewAnchor: true } : null,
          candidateConfig.alphaVariant ? { alphaVariant: candidateConfig.alphaVariant } : null,
          catalogEntry.metadata ? {
            catalogFamily: catalogEntry.metadata.family,
            catalogSourcePriority: catalogEntry.metadata.sourcePriority,
            catalogEvidenceGate: catalogEntry.metadata.evidenceGate
          } : null
        )
      });
    }
    return seeds;
  }
  function inferDecisionTier(candidate, { directMatch = false } = {}) {
    if (!candidate) return "insufficient";
    if (directMatch) return "direct-match";
    if (candidate.source?.includes("validated")) return "validated-match";
    if (candidate.accepted) return "validated-match";
    return "safe-removal";
  }
  function shouldEscalateSearch(candidate) {
    if (!candidate) return true;
    return Math.abs(candidate.processedSpatialScore) > STANDARD_FAST_PATH_RESIDUAL_THRESHOLD || Math.max(0, candidate.processedGradientScore) > STANDARD_FAST_PATH_GRADIENT_THRESHOLD;
  }
  function shouldExpandCatalogForWeakOriginalStandardEvidence(candidate) {
    if (!candidate) return true;
    if (!isStandardCandidateSource(candidate)) return false;
    if (candidate?.provenance?.catalogVariant === true) return false;
    const originalGradient = Number(candidate.originalGradientScore);
    if (!Number.isFinite(originalGradient)) return false;
    return originalGradient < STANDARD_EXPAND_CATALOG_MIN_ORIGINAL_GRADIENT;
  }
  function shouldSearchNearbyStandardCandidate(candidate, originalImageData) {
    if (!candidate) return true;
    return Number(candidate.position?.width) >= 72 && Number(originalImageData?.height) > Number(originalImageData?.width) * 1.25 && (Math.abs(candidate.processedSpatialScore) > STANDARD_NEARBY_SEARCH_RESIDUAL_THRESHOLD || Math.max(0, candidate.processedGradientScore) > STANDARD_NEARBY_SEARCH_GRADIENT_THRESHOLD);
  }
  function resolveAlphaMapForSize(size, { alpha48, alpha96, getAlphaMap } = {}) {
    if (size === 48) return alpha48;
    if (size === 96) return alpha96;
    const provided = typeof getAlphaMap === "function" ? getAlphaMap(size) : null;
    if (provided) return provided;
    return alpha96 ? interpolateAlphaMap(alpha96, 96, size) : null;
  }
  function resolveAlphaMapForConfig(config, {
    alpha48,
    alpha96,
    alpha96Variants = null,
    getAlphaMap,
    resolveAlphaMap = null
  } = {}) {
    if (!config) return null;
    if (config.alphaVariant && config.logoSize === 96 && alpha96Variants) {
      return alpha96Variants[config.alphaVariant] ?? null;
    }
    return typeof resolveAlphaMap === "function" ? resolveAlphaMap(config.logoSize) : resolveAlphaMapForSize(config.logoSize, {
      alpha48,
      alpha96,
      getAlphaMap
    });
  }
  function createAlphaMapResolver({ alpha48, alpha96, getAlphaMap }) {
    const cache = /* @__PURE__ */ new Map();
    return (size) => {
      if (cache.has(size)) {
        return cache.get(size);
      }
      const resolved = resolveAlphaMapForSize(size, {
        alpha48,
        alpha96,
        getAlphaMap
      });
      cache.set(size, resolved);
      return resolved;
    };
  }
  function isPreviewAnchorGainSearchRequired(candidate) {
    if (!candidate) return true;
    return Math.abs(candidate.processedSpatialScore) > PREVIEW_ANCHOR_GAIN_SKIP_RESIDUAL_THRESHOLD || Math.max(0, candidate.processedGradientScore) > PREVIEW_ANCHOR_GAIN_SKIP_GRADIENT_THRESHOLD;
  }
  function isStrictFixedCoreCandidate(candidate) {
    if (!candidate?.accepted) return false;
    const processedSpatial = Number(candidate.processedSpatialScore);
    if (!Number.isFinite(processedSpatial)) return false;
    return Math.abs(processedSpatial) <= FIXED_CORE_MAX_ACCEPTED_SPATIAL_RESIDUAL;
  }
  function isCleanWeakAlphaPriorityCandidate(candidate) {
    if (!candidate?.accepted) return false;
    return Math.abs(candidate.processedSpatialScore) <= STANDARD_FAST_PATH_RESIDUAL_THRESHOLD && Math.max(0, candidate.processedGradientScore) <= WEAK_ALPHA_PRIORITY_CLEAN_GRADIENT_THRESHOLD;
  }
  function normalizeAlphaPriorityGains(alphaPriorityGains) {
    const gains = Array.isArray(alphaPriorityGains) && alphaPriorityGains.length > 0 ? alphaPriorityGains : [1];
    const normalized = [];
    const seen = /* @__PURE__ */ new Set();
    for (const gain of gains) {
      if (!Number.isFinite(gain) || gain <= 0) continue;
      const key = gain.toFixed(4);
      if (seen.has(key)) continue;
      seen.add(key);
      normalized.push(gain);
    }
    if (!seen.has("1.0000")) {
      normalized.push(1);
    }
    return normalized;
  }
  function isWeakAlphaPrioritySeed(seed) {
    return seed?.config?.logoSize === 48 && seed.config.marginRight === 96 && seed.config.marginBottom === 96;
  }
  function resolveStandardSeedAlphaPriorityGains(seed, alphaPriorityGains) {
    const extras = isWeakAlphaPrioritySeed(seed) ? [
      ...CURRENT_LARGE_MARGIN_ULTRA_WEAK_ALPHA_GAINS,
      STANDARD_CONSERVATIVE_CATALOG_PREFERRED_ALPHA_GAIN
    ] : STANDARD_ANCHOR_WEAK_ALPHA_RESCUE_GAINS;
    return normalizeAlphaPriorityGains([
      ...alphaPriorityGains,
      ...extras
    ]);
  }
  function isWeakAlphaRescueCandidate(seed, trial) {
    if (!trial?.accepted || trial.alphaGain >= 1) {
      return false;
    }
    if (isWeakAlphaPrioritySeed(seed)) {
      const isVisibleStrongRescue = trial.originalSpatialScore >= CURRENT_LARGE_MARGIN_VISIBLE_RESCUE_MIN_ORIGINAL_SPATIAL && trial.originalGradientScore >= CURRENT_LARGE_MARGIN_VISIBLE_RESCUE_MIN_ORIGINAL_GRADIENT && Math.abs(trial.processedSpatialScore) <= CURRENT_LARGE_MARGIN_VISIBLE_RESCUE_MAX_SPATIAL && Math.max(0, trial.processedGradientScore) <= CURRENT_LARGE_MARGIN_VISIBLE_RESCUE_MAX_GRADIENT && trial.improvement >= CURRENT_LARGE_MARGIN_VISIBLE_RESCUE_MIN_IMPROVEMENT && trial.nearBlackIncrease <= CURRENT_LARGE_MARGIN_VISIBLE_RESCUE_MAX_NEAR_BLACK_INCREASE;
      if (isVisibleStrongRescue) {
        return true;
      }
      const isMediumSafeRescue = (trial.originalSpatialScore >= CURRENT_LARGE_MARGIN_MEDIUM_RESCUE_MIN_ORIGINAL_SPATIAL || trial.originalGradientScore >= CURRENT_LARGE_MARGIN_MEDIUM_RESCUE_MIN_ORIGINAL_GRADIENT) && Math.abs(trial.processedSpatialScore) <= CURRENT_LARGE_MARGIN_MEDIUM_RESCUE_MAX_SPATIAL && Math.max(0, trial.processedGradientScore) <= CURRENT_LARGE_MARGIN_MEDIUM_RESCUE_MAX_GRADIENT && trial.improvement >= CURRENT_LARGE_MARGIN_WEAK_RESCUE_MIN_IMPROVEMENT && trial.nearBlackIncrease <= CURRENT_LARGE_MARGIN_WEAK_RESCUE_MAX_NEAR_BLACK_INCREASE && trial.texturePenalty <= CURRENT_LARGE_MARGIN_MEDIUM_RESCUE_MAX_TEXTURE && trial.hardReject !== true;
      if (isMediumSafeRescue) {
        return true;
      }
      const hasRescueEvidence = trial.originalSpatialScore >= CURRENT_LARGE_MARGIN_WEAK_RESCUE_MIN_ORIGINAL_SPATIAL || trial.originalGradientScore >= CURRENT_LARGE_MARGIN_WEAK_RESCUE_MIN_ORIGINAL_GRADIENT || trial.originalSpatialScore >= STANDARD_CONSERVATIVE_CATALOG_MIN_ORIGINAL_SPATIAL_SCORE && trial.originalGradientScore >= STANDARD_CONSERVATIVE_CATALOG_MIN_ORIGINAL_GRADIENT_SCORE;
      return hasRescueEvidence && Math.abs(trial.processedSpatialScore) <= CURRENT_LARGE_MARGIN_WEAK_RESCUE_MAX_SPATIAL && Math.max(0, trial.processedGradientScore) <= CURRENT_LARGE_MARGIN_WEAK_RESCUE_MAX_GRADIENT && trial.improvement >= CURRENT_LARGE_MARGIN_WEAK_RESCUE_MIN_IMPROVEMENT && trial.nearBlackIncrease <= CURRENT_LARGE_MARGIN_WEAK_RESCUE_MAX_NEAR_BLACK_INCREASE && trial.texturePenalty <= CURRENT_LARGE_MARGIN_WEAK_RESCUE_MAX_TEXTURE;
    }
    if (trial.hardReject === true) {
      return false;
    }
    return trial.originalEvidence?.tier === "strong" && Math.abs(trial.processedSpatialScore) <= STANDARD_ANCHOR_WEAK_RESCUE_MAX_SPATIAL && Math.max(0, trial.processedGradientScore) <= STANDARD_ANCHOR_WEAK_RESCUE_MAX_GRADIENT && trial.improvement >= STANDARD_ANCHOR_WEAK_RESCUE_MIN_IMPROVEMENT && trial.nearBlackIncrease <= STANDARD_ANCHOR_WEAK_RESCUE_MAX_NEAR_BLACK_INCREASE && trial.texturePenalty <= 0.25;
  }
  function shouldPreferLargeMarginGradientClearance(currentBest, candidate) {
    if (!isCurrentLargeMarginCatalogCandidate(currentBest) || !isCurrentLargeMarginCatalogCandidate(candidate)) {
      return false;
    }
    if (currentBest.alphaGain >= 1 || candidate.alphaGain >= 1) {
      return false;
    }
    if (candidate.alphaGain > CURRENT_LARGE_MARGIN_GRADIENT_CLEAR_MAX_ALPHA_GAIN) {
      return false;
    }
    if (candidate.originalGradientScore < CURRENT_LARGE_MARGIN_GRADIENT_CLEAR_MIN_ORIGINAL_GRADIENT || candidate.originalSpatialScore > CURRENT_LARGE_MARGIN_GRADIENT_CLEAR_MAX_ORIGINAL_SPATIAL) {
      return false;
    }
    if (candidate.texturePenalty > CURRENT_LARGE_MARGIN_GRADIENT_CLEAR_MAX_TEXTURE || currentBest.texturePenalty > CURRENT_LARGE_MARGIN_GRADIENT_CLEAR_MAX_TEXTURE) {
      return false;
    }
    if (Math.abs(candidate.processedSpatialScore) > CURRENT_LARGE_MARGIN_GRADIENT_CLEAR_MAX_SPATIAL) {
      return false;
    }
    if (candidate.nearBlackIncrease > CURRENT_LARGE_MARGIN_WEAK_RESCUE_MAX_NEAR_BLACK_INCREASE) {
      return false;
    }
    return Math.max(0, currentBest.processedGradientScore) - Math.max(0, candidate.processedGradientScore) >= CURRENT_LARGE_MARGIN_GRADIENT_CLEAR_MIN_GRADIENT_DROP;
  }
  function pickBetterWeakAlphaRescueCandidate(seed, currentBest, candidate) {
    if (!candidate?.accepted) return currentBest;
    if (!currentBest) return candidate;
    if (isWeakAlphaPrioritySeed(seed) && shouldPreferLargeMarginGradientClearance(currentBest, candidate)) {
      return candidate;
    }
    return pickBetterCandidate(currentBest, candidate, 2e-3);
  }
  function evaluateStandardTrialForSeed({
    originalImageData,
    seed,
    alphaPriorityGains
  }) {
    const priorityGains = resolveStandardSeedAlphaPriorityGains(seed, alphaPriorityGains);
    let fallbackTrial = null;
    let bestAcceptedTrial = null;
    let bestWeakAlphaPriorityTrial = null;
    let bestWeakAlphaRescueTrial = null;
    for (const alphaGain of priorityGains) {
      const trial = evaluateRestorationCandidate({
        originalImageData,
        alphaMap: seed.alphaMap,
        position: seed.position,
        source: alphaGain === 1 ? seed.source : `${seed.source}+gain`,
        config: seed.config,
        baselineNearBlackRatio: calculateNearBlackRatio(originalImageData, seed.position),
        alphaGain,
        provenance: seed.provenance,
        includeImageData: false
      });
      if (!trial) continue;
      if (alphaGain === 1 || !fallbackTrial) {
        fallbackTrial = trial;
      }
      if (alphaGain < 1) {
        if (isWeakAlphaPrioritySeed(seed) && isCleanWeakAlphaPriorityCandidate(trial) && isWeakAlphaRescueCandidate(seed, trial)) {
          bestWeakAlphaPriorityTrial = pickBetterCandidate(bestWeakAlphaPriorityTrial, trial, 2e-3);
        }
        if (isWeakAlphaRescueCandidate(seed, trial)) {
          bestWeakAlphaRescueTrial = pickBetterWeakAlphaRescueCandidate(seed, bestWeakAlphaRescueTrial, trial);
        }
        continue;
      }
      if (trial.accepted) {
        bestAcceptedTrial = pickBetterCandidate(bestAcceptedTrial, trial, 2e-3);
      }
    }
    return isWeakAlphaPrioritySeed(seed) ? bestWeakAlphaPriorityTrial ?? bestWeakAlphaRescueTrial ?? bestAcceptedTrial ?? fallbackTrial : bestWeakAlphaPriorityTrial ?? bestAcceptedTrial ?? bestWeakAlphaRescueTrial ?? fallbackTrial;
  }
  function evaluateRestorationCandidate({
    originalImageData,
    alphaMap,
    position,
    source,
    config,
    baselineNearBlackRatio,
    adaptiveConfidence = null,
    alphaGain = 1,
    provenance = null,
    includeImageData = true,
    sourcePriority = null,
    alphaPriorityIndex = null
  }) {
    if (!alphaMap || !position) return null;
    const originalScores = scoreRegion(originalImageData, alphaMap, position);
    const regionImageData = createCandidateRegionImageData({
      originalImageData,
      alphaMap,
      position,
      alphaGain
    });
    const regionPosition = {
      x: ORIGIN_REGION.x,
      y: ORIGIN_REGION.y,
      width: position.width,
      height: position.height
    };
    const processedScores = scoreRegion(regionImageData, alphaMap, regionPosition);
    const nearBlackRatio = calculateNearBlackRatio(regionImageData, regionPosition);
    const nearBlackIncrease = nearBlackRatio - baselineNearBlackRatio;
    const improvement = originalScores.spatialScore - processedScores.spatialScore;
    const gradientIncrease = processedScores.gradientScore - originalScores.gradientScore;
    const textureAssessment = assessReferenceTextureAlignmentFromStats({
      originalImageData,
      referenceImageData: originalImageData,
      candidateTextureStats: getRegionTextureStats(regionImageData, regionPosition),
      position
    });
    const texturePenalty = textureAssessment.texturePenalty;
    const gradientDrop = originalScores.gradientScore - processedScores.gradientScore;
    const strongStandardSignalNearBlackOverride = isStandardCandidateSource({ source }) && alphaGain === 1 && originalScores.spatialScore >= STANDARD_STRONG_SIGNAL_NEAR_BLACK_OVERRIDE_MIN_SPATIAL_SCORE && originalScores.gradientScore >= STANDARD_STRONG_SIGNAL_NEAR_BLACK_OVERRIDE_MIN_GRADIENT_SCORE && Math.abs(processedScores.spatialScore) <= STANDARD_STRONG_SIGNAL_NEAR_BLACK_OVERRIDE_MAX_RESIDUAL && processedScores.gradientScore <= STANDARD_STRONG_SIGNAL_NEAR_BLACK_OVERRIDE_MAX_GRADIENT && improvement >= STANDARD_STRONG_SIGNAL_NEAR_BLACK_OVERRIDE_MIN_IMPROVEMENT && gradientDrop >= STANDARD_STRONG_SIGNAL_NEAR_BLACK_OVERRIDE_MIN_GRADIENT_DROP && nearBlackIncrease <= STANDARD_STRONG_SIGNAL_NEAR_BLACK_OVERRIDE_MAX_NEAR_BLACK_INCREASE;
    const nearBlackIncreaseAllowed = nearBlackIncrease <= MAX_NEAR_BLACK_RATIO_INCREASE || strongStandardSignalNearBlackOverride || source === "standard" && originalScores.spatialScore >= STANDARD_TEXT_OVERLAP_MIN_SPATIAL_SCORE && originalScores.gradientScore >= STANDARD_TEXT_OVERLAP_MIN_GRADIENT_SCORE && improvement >= STANDARD_TEXT_OVERLAP_MIN_IMPROVEMENT && Math.abs(processedScores.spatialScore) <= STANDARD_TEXT_OVERLAP_MAX_RESIDUAL && gradientDrop >= STANDARD_TEXT_OVERLAP_MIN_GRADIENT_DROP;
    const hardRejectAllowed = textureAssessment.hardReject !== true || isStandardCandidateSource({ source }) && originalScores.spatialScore >= STANDARD_HARD_REJECT_OVERRIDE_MIN_SPATIAL_SCORE && originalScores.gradientScore >= STANDARD_HARD_REJECT_OVERRIDE_MIN_GRADIENT_SCORE && Math.abs(processedScores.spatialScore) <= STANDARD_HARD_REJECT_OVERRIDE_MAX_RESIDUAL && processedScores.gradientScore <= STANDARD_HARD_REJECT_OVERRIDE_MAX_GRADIENT && improvement >= STANDARD_HARD_REJECT_OVERRIDE_MIN_IMPROVEMENT && nearBlackIncrease <= STANDARD_HARD_REJECT_OVERRIDE_MAX_NEAR_BLACK_INCREASE;
    const conservativeCatalogHardRejectAllowed = textureAssessment.hardReject === true && isCurrentLargeMarginCatalogCandidate({ config, provenance }) && alphaGain <= STANDARD_CONSERVATIVE_CATALOG_MAX_ALPHA_GAIN && originalScores.spatialScore >= STANDARD_CONSERVATIVE_CATALOG_MIN_ORIGINAL_SPATIAL_SCORE && originalScores.gradientScore >= STANDARD_CONSERVATIVE_CATALOG_MIN_ORIGINAL_GRADIENT_SCORE && Math.abs(processedScores.spatialScore) <= STANDARD_CONSERVATIVE_CATALOG_MAX_RESIDUAL && processedScores.gradientScore <= STANDARD_CONSERVATIVE_CATALOG_MAX_GRADIENT && improvement >= STANDARD_CONSERVATIVE_CATALOG_MIN_IMPROVEMENT && nearBlackIncrease <= STANDARD_CONSERVATIVE_CATALOG_MAX_NEAR_BLACK_INCREASE;
    const visibleCatalogHardRejectAllowed = textureAssessment.hardReject === true && isCurrentLargeMarginCatalogCandidate({ config, provenance }) && alphaGain <= STANDARD_VISIBLE_CATALOG_MAX_ALPHA_GAIN && originalScores.spatialScore >= STANDARD_VISIBLE_CATALOG_MIN_ORIGINAL_SPATIAL_SCORE && originalScores.gradientScore >= STANDARD_VISIBLE_CATALOG_MIN_ORIGINAL_GRADIENT_SCORE && Math.abs(processedScores.spatialScore) <= STANDARD_VISIBLE_CATALOG_MAX_SPATIAL_RESIDUAL && processedScores.gradientScore <= STANDARD_VISIBLE_CATALOG_MAX_GRADIENT_RESIDUAL && improvement >= STANDARD_VISIBLE_CATALOG_MIN_IMPROVEMENT && nearBlackIncrease <= STANDARD_VISIBLE_CATALOG_MAX_NEAR_BLACK_INCREASE;
    const originalEvidenceAllowed = !isStandardCandidateSource({ source }) || originalScores.spatialScore >= STANDARD_VALIDATION_MIN_ORIGINAL_SPATIAL_SCORE || originalScores.gradientScore >= STANDARD_VALIDATION_MIN_ORIGINAL_GRADIENT_SCORE;
    const accepted = originalEvidenceAllowed && (hardRejectAllowed || conservativeCatalogHardRejectAllowed || visibleCatalogHardRejectAllowed) && nearBlackIncreaseAllowed && improvement >= VALIDATION_MIN_IMPROVEMENT && (Math.abs(processedScores.spatialScore) <= VALIDATION_TARGET_RESIDUAL || gradientIncrease <= VALIDATION_MAX_GRADIENT_INCREASE);
    const mergedProvenance = mergeCandidateProvenance(provenance);
    const resolvedSourcePriority = Number.isFinite(sourcePriority) ? sourcePriority : inferCandidateSourcePriority({ source, provenance: mergedProvenance });
    const resolvedAlphaPriorityIndex = Number.isFinite(alphaPriorityIndex) ? alphaPriorityIndex : inferAlphaPriorityIndex(alphaGain);
    const originalEvidence = scoreOriginalEvidence({
      spatial: originalScores.spatialScore,
      gradient: originalScores.gradientScore
    });
    const residual = scoreResidual({
      processedSpatial: processedScores.spatialScore,
      processedGradient: processedScores.gradientScore,
      suppressionGain: improvement
    });
    const damage = scoreDamage({
      hardReject: textureAssessment.hardReject,
      nearBlackIncrease,
      texturePenalty
    });
    const rankingKey = buildRankingKey({
      sourcePriority: resolvedSourcePriority,
      originalEvidenceTier: originalEvidence.tier,
      damageSafe: damage.safe,
      residualScore: residual.score,
      alphaPriorityIndex: resolvedAlphaPriorityIndex,
      damagePenalty: damage.penalty
    });
    const earlyAccept = shouldEarlyAccept({
      sourcePriority: resolvedSourcePriority,
      originalEvidence,
      residual,
      damage
    });
    return {
      accepted,
      source,
      config,
      position,
      alphaMap,
      adaptiveConfidence,
      alphaGain,
      sourcePriority: resolvedSourcePriority,
      alphaPriorityIndex: resolvedAlphaPriorityIndex,
      rankingKey,
      earlyAccept,
      provenance: mergedProvenance,
      imageData: includeImageData ? materializeCandidateImageData(originalImageData, alphaMap, position, alphaGain) : null,
      originalSpatialScore: originalScores.spatialScore,
      originalGradientScore: originalScores.gradientScore,
      processedSpatialScore: processedScores.spatialScore,
      processedGradientScore: processedScores.gradientScore,
      improvement,
      nearBlackRatio,
      nearBlackIncrease,
      gradientIncrease,
      tooDark: textureAssessment.tooDark,
      tooFlat: textureAssessment.tooFlat,
      hardReject: textureAssessment.hardReject,
      texturePenalty,
      originalEvidence,
      residual,
      damage,
      validationCost: Math.abs(processedScores.spatialScore) + Math.max(0, processedScores.gradientScore) * 0.6 + Math.max(0, nearBlackIncrease) * 3 + texturePenalty
    };
  }
  function pickBestValidatedCandidate(candidates) {
    const accepted = candidates.filter((candidate) => candidate?.accepted);
    if (accepted.length === 0) return null;
    accepted.sort((a, b) => {
      if (a.validationCost !== b.validationCost) {
        return a.validationCost - b.validationCost;
      }
      return b.improvement - a.improvement;
    });
    return accepted[0];
  }
  function createCandidateRegionImageData({
    originalImageData,
    alphaMap,
    position,
    alphaGain
  }) {
    const regionImageData = {
      width: position.width,
      height: position.height,
      data: new Uint8ClampedArray(position.width * position.height * 4)
    };
    for (let row = 0; row < position.height; row++) {
      const srcStart = ((position.y + row) * originalImageData.width + position.x) * 4;
      const srcEnd = srcStart + position.width * 4;
      const destStart = row * position.width * 4;
      regionImageData.data.set(originalImageData.data.subarray(srcStart, srcEnd), destStart);
    }
    removeWatermark(regionImageData, alphaMap, {
      x: 0,
      y: 0,
      width: position.width,
      height: position.height
    }, { alphaGain });
    return regionImageData;
  }
  function materializeCandidateImageData(originalImageData, alphaMap, position, alphaGain) {
    const candidateImageData = cloneImageData(originalImageData);
    removeWatermark(candidateImageData, alphaMap, position, { alphaGain });
    return candidateImageData;
  }
  function ensureCandidateImageData(candidate, originalImageData) {
    if (!candidate) return candidate;
    if (candidate.imageData) return candidate;
    return {
      ...candidate,
      imageData: materializeCandidateImageData(
        originalImageData,
        candidate.alphaMap,
        candidate.position,
        candidate.alphaGain ?? 1
      )
    };
  }
  function sameCandidateAnchor(left, right) {
    if (!left || !right) return false;
    const leftConfig = left.config;
    const rightConfig = right.config;
    const leftPosition = left.position;
    const rightPosition = right.position;
    if (!leftConfig || !rightConfig || !leftPosition || !rightPosition) return false;
    return leftConfig.logoSize === rightConfig.logoSize && leftConfig.marginRight === rightConfig.marginRight && leftConfig.marginBottom === rightConfig.marginBottom && leftPosition.x === rightPosition.x && leftPosition.y === rightPosition.y && leftPosition.width === rightPosition.width && leftPosition.height === rightPosition.height;
  }
  function compareSameAnchorCandidateRanking(currentBest, candidate) {
    if (!sameCandidateAnchor(currentBest, candidate)) return null;
    if (currentBest?.provenance?.previewAnchor === true || candidate?.provenance?.previewAnchor === true) {
      return null;
    }
    if (!Array.isArray(currentBest?.rankingKey) || !Array.isArray(candidate?.rankingKey)) {
      return null;
    }
    return compareRankingKey(candidate.rankingKey, currentBest.rankingKey);
  }
  function pickBetterCandidate(currentBest, candidate, minCostDelta = 5e-3) {
    if (!candidate?.accepted) return currentBest;
    if (!currentBest) return candidate;
    if (shouldPreserveCatalogOriginalSignal(currentBest, candidate)) {
      return currentBest;
    }
    if (shouldPreferCatalogOriginalSignal(candidate, currentBest)) {
      return candidate;
    }
    if (shouldPreserveStrongStandardAnchor(currentBest, candidate)) {
      return currentBest;
    }
    if (shouldPreferPreviewAnchorCandidate(currentBest, candidate)) {
      return candidate;
    }
    if (shouldPreferPreviewAnchorCandidate(candidate, currentBest)) {
      return currentBest;
    }
    const rankingComparison = compareSameAnchorCandidateRanking(currentBest, candidate);
    if (rankingComparison !== null) {
      if (rankingComparison < 0) return candidate;
      if (rankingComparison > 0) return currentBest;
    }
    if (candidate.validationCost < currentBest.validationCost - minCostDelta) {
      return candidate;
    }
    if (Math.abs(candidate.validationCost - currentBest.validationCost) <= minCostDelta && candidate.improvement > currentBest.improvement + 0.01) {
      return candidate;
    }
    return currentBest;
  }
  function isStandardCandidateSource(candidate) {
    return typeof candidate?.source === "string" && candidate.source.startsWith("standard");
  }
  function isDriftedStandardCandidate(candidate) {
    return isStandardCandidateSource(candidate) && (candidate?.provenance?.localShift === true || candidate?.provenance?.sizeJitter === true || candidate?.provenance?.previewAnchor === true || String(candidate?.source || "").includes("+warp"));
  }
  function isCanonicalStandardCandidate(candidate) {
    return isStandardCandidateSource(candidate) && candidate?.provenance?.localShift !== true && candidate?.provenance?.sizeJitter !== true && candidate?.provenance?.previewAnchor !== true;
  }
  function hasStrongCanonicalAnchorSignal(candidate) {
    const baseSpatial = Number(candidate?.originalSpatialScore);
    const baseGradient = Number(candidate?.originalGradientScore);
    if (!Number.isFinite(baseSpatial) || !Number.isFinite(baseGradient)) {
      return false;
    }
    return baseGradient >= STANDARD_LOCAL_SHIFT_CANONICAL_MIN_GRADIENT_SCORE && baseSpatial >= STANDARD_LOCAL_SHIFT_CANONICAL_MIN_SPATIAL_SCORE || baseGradient >= STANDARD_LOCAL_SHIFT_STRONG_BASE_GRADIENT_SCORE || baseSpatial >= STANDARD_LOCAL_SHIFT_STRONG_BASE_SPATIAL_SCORE;
  }
  function hasReliableCandidateOriginalSignal(candidate) {
    return hasReliableStandardWatermarkSignal({
      spatialScore: candidate?.originalSpatialScore,
      gradientScore: candidate?.originalGradientScore
    });
  }
  function hasMuchStrongerOriginalSignal(candidate, otherCandidate) {
    const spatial = Number(candidate?.originalSpatialScore);
    const gradient = Number(candidate?.originalGradientScore);
    const otherSpatial = Number(otherCandidate?.originalSpatialScore);
    const otherGradient = Number(otherCandidate?.originalGradientScore);
    if (!Number.isFinite(spatial) || !Number.isFinite(gradient) || !Number.isFinite(otherSpatial) || !Number.isFinite(otherGradient)) {
      return false;
    }
    return spatial >= otherSpatial + STRONG_ORIGINAL_SIGNAL_SPATIAL_ADVANTAGE && gradient >= otherGradient + STRONG_ORIGINAL_SIGNAL_GRADIENT_ADVANTAGE;
  }
  function isCatalogVariantCandidate(candidate) {
    return candidate?.provenance?.catalogVariant === true;
  }
  function isCurrentLargeMarginCatalogCandidate(candidate) {
    return isCatalogVariantCandidate(candidate) && candidate?.config?.logoSize === 48 && candidate.config.marginRight === 96 && candidate.config.marginBottom === 96;
  }
  function isPreviewAnchorCandidate(candidate) {
    return candidate?.provenance?.previewAnchor === true;
  }
  function shouldPreferCatalogOriginalSignal(candidate, currentBest) {
    if (!isCurrentLargeMarginCatalogCandidate(candidate)) return false;
    if (currentBest?.provenance?.localShift === true || currentBest?.provenance?.sizeJitter === true) {
      return false;
    }
    const candidateReliable = hasReliableCandidateOriginalSignal(candidate);
    const currentReliable = hasReliableCandidateOriginalSignal(currentBest);
    if (candidateReliable && !currentReliable) return true;
    return candidateReliable && currentReliable && isPreviewAnchorCandidate(currentBest) && hasMuchStrongerOriginalSignal(candidate, currentBest);
  }
  function shouldPreserveCatalogOriginalSignal(currentBest, candidate) {
    if (!isCurrentLargeMarginCatalogCandidate(currentBest)) return false;
    if (!isPreviewAnchorCandidate(candidate)) return false;
    const currentReliable = hasReliableCandidateOriginalSignal(currentBest);
    const candidateReliable = hasReliableCandidateOriginalSignal(candidate);
    if (currentReliable && !candidateReliable) return true;
    return currentReliable && candidateReliable && hasMuchStrongerOriginalSignal(currentBest, candidate);
  }
  function hasWeakDriftEvidence(candidate) {
    const candidateSpatial = Number(candidate?.originalSpatialScore);
    const candidateGradient = Number(candidate?.originalGradientScore);
    if (!Number.isFinite(candidateSpatial) || !Number.isFinite(candidateGradient)) {
      return false;
    }
    return candidateGradient < STANDARD_LOCAL_SHIFT_WEAK_CANDIDATE_GRADIENT_SCORE || candidateSpatial < STANDARD_LOCAL_SHIFT_WEAK_CANDIDATE_SPATIAL_SCORE;
  }
  function leavesWorseResidualGradientThanCanonical(canonicalCandidate, driftCandidate) {
    const canonicalProcessedGradientRaw = Number(canonicalCandidate?.processedGradientScore);
    const driftProcessedGradientRaw = Number(driftCandidate?.processedGradientScore);
    if (!Number.isFinite(canonicalProcessedGradientRaw) || !Number.isFinite(driftProcessedGradientRaw)) {
      return false;
    }
    return Math.max(0, canonicalProcessedGradientRaw) <= STANDARD_LOCAL_SHIFT_PRESERVE_CLEAN_BASE_GRADIENT_THRESHOLD && Math.max(0, driftProcessedGradientRaw) >= STANDARD_LOCAL_SHIFT_MAX_CANDIDATE_GRADIENT_FOR_CLEAN_BASE;
  }
  function leavesMuchWorseResidualGradientThanCanonical(canonicalCandidate, driftCandidate) {
    const canonicalProcessedSpatial = Number(canonicalCandidate?.processedSpatialScore);
    const canonicalProcessedGradient = Number(canonicalCandidate?.processedGradientScore);
    const canonicalImprovement = Number(canonicalCandidate?.improvement);
    const driftProcessedGradient = Number(driftCandidate?.processedGradientScore);
    if (!Number.isFinite(canonicalProcessedSpatial) || !Number.isFinite(canonicalProcessedGradient) || !Number.isFinite(canonicalImprovement) || !Number.isFinite(driftProcessedGradient)) {
      return false;
    }
    return Math.abs(canonicalProcessedSpatial) <= STANDARD_PRESERVE_MAX_RESIDUAL && canonicalImprovement >= STANDARD_PRESERVE_MIN_IMPROVEMENT && driftProcessedGradient >= canonicalProcessedGradient + STANDARD_PRESERVE_GRADIENT_DELTA;
  }
  function shouldPreserveCanonicalAnchor(canonicalCandidate, driftCandidate) {
    if (!isCanonicalStandardCandidate(canonicalCandidate)) return false;
    if (!isDriftedStandardCandidate(driftCandidate)) return false;
    const validationAdvantage = Number(canonicalCandidate.validationCost) - Number(driftCandidate.validationCost);
    if (!Number.isFinite(validationAdvantage)) {
      return false;
    }
    return hasStrongCanonicalAnchorSignal(canonicalCandidate) && hasWeakDriftEvidence(driftCandidate) && validationAdvantage < STANDARD_LOCAL_SHIFT_MIN_VALIDATION_ADVANTAGE || leavesWorseResidualGradientThanCanonical(canonicalCandidate, driftCandidate) || leavesMuchWorseResidualGradientThanCanonical(canonicalCandidate, driftCandidate);
  }
  function shouldPreserveStrongStandardAnchor(currentBest, candidate) {
    if (currentBest?.provenance?.localShift === true) return false;
    if (!isStandardCandidateSource(candidate)) return false;
    return shouldPreserveCanonicalAnchor(currentBest, candidate);
  }
  function shouldRevertLocalShiftToStandardTrial(selectedCandidate, standardTrial) {
    if (selectedCandidate?.provenance?.localShift !== true) return false;
    if (!isStandardCandidateSource(selectedCandidate) || !isStandardCandidateSource(standardTrial)) return false;
    if (!standardTrial?.accepted) return false;
    return shouldPreserveCanonicalAnchor(standardTrial, selectedCandidate);
  }
  function shouldSkipStandardLocalSearch(seedCandidate) {
    if (!seedCandidate) return false;
    return Math.max(0, Number(seedCandidate.processedGradientScore)) <= STANDARD_LOCAL_SHIFT_SKIP_PROCESSED_GRADIENT_THRESHOLD;
  }
  function isPreviewAnchorSearchEligible(originalImageData, config) {
    if (!config || config.logoSize !== 48) return false;
    const width = Number(originalImageData?.width);
    const height = Number(originalImageData?.height);
    if (!Number.isFinite(width) || !Number.isFinite(height)) return false;
    if (width < 384 || width > 1536) return false;
    if (height < 384 || height > 1536) return false;
    if (Math.max(width, height) < 512) return false;
    return matchOfficialGeminiImageSize(width, height) === null;
  }
  function shouldPreferPreviewAnchorCandidate(currentBest, candidate) {
    if (candidate?.provenance?.previewAnchor !== true) return false;
    if (!currentBest || currentBest?.provenance?.previewAnchor === true) return false;
    const currentSpatial = Number(currentBest.originalSpatialScore);
    const currentGradient = Number(currentBest.originalGradientScore);
    const candidateSpatial = Number(candidate.originalSpatialScore);
    const candidateGradient = Number(candidate.originalGradientScore);
    if (!Number.isFinite(currentSpatial) || !Number.isFinite(currentGradient) || !Number.isFinite(candidateSpatial) || !Number.isFinite(candidateGradient)) {
      return false;
    }
    const currentReliable = hasReliableStandardWatermarkSignal({
      spatialScore: currentSpatial,
      gradientScore: currentGradient
    });
    const candidateReliable = hasReliableStandardWatermarkSignal({
      spatialScore: candidateSpatial,
      gradientScore: candidateGradient
    });
    if (candidateReliable && !currentReliable) {
      return true;
    }
    return candidateGradient >= currentGradient + 0.2 && candidateSpatial >= currentSpatial + 0.05;
  }
  function findBestTemplateWarp({
    originalImageData,
    alphaMap,
    position,
    baselineSpatialScore,
    baselineGradientScore,
    shiftCandidates = TEMPLATE_ALIGN_SHIFTS,
    scaleCandidates = TEMPLATE_ALIGN_SCALES
  }) {
    const size = position.width;
    if (!size || size <= 8) return null;
    let best = {
      spatialScore: baselineSpatialScore,
      gradientScore: baselineGradientScore,
      shift: { dx: 0, dy: 0, scale: 1 },
      alphaMap
    };
    for (const scale of scaleCandidates) {
      for (const dy of shiftCandidates) {
        for (const dx of shiftCandidates) {
          if (dx === 0 && dy === 0 && scale === 1) continue;
          const warped = warpAlphaMap(alphaMap, size, { dx, dy, scale });
          const spatialScore = computeRegionSpatialCorrelation({
            imageData: originalImageData,
            alphaMap: warped,
            region: { x: position.x, y: position.y, size }
          });
          const gradientScore = computeRegionGradientCorrelation({
            imageData: originalImageData,
            alphaMap: warped,
            region: { x: position.x, y: position.y, size }
          });
          const confidence = Math.max(0, spatialScore) * 0.7 + Math.max(0, gradientScore) * 0.3;
          const bestConfidence = Math.max(0, best.spatialScore) * 0.7 + Math.max(0, best.gradientScore) * 0.3;
          if (confidence > bestConfidence + 0.01) {
            best = {
              spatialScore,
              gradientScore,
              shift: { dx, dy, scale },
              alphaMap: warped
            };
          }
        }
      }
    }
    const improvedSpatial = best.spatialScore >= baselineSpatialScore + 0.01;
    const improvedGradient = best.gradientScore >= baselineGradientScore + 0.01;
    return improvedSpatial || improvedGradient ? best : null;
  }
  function searchNearbyStandardCandidate({
    originalImageData,
    candidateSeeds,
    adaptiveConfidence = null
  }) {
    if (!Array.isArray(candidateSeeds) || candidateSeeds.length === 0) return null;
    let bestCandidate = null;
    for (const seed of candidateSeeds) {
      if (shouldSkipStandardLocalSearch(seed)) continue;
      for (const dy of STANDARD_NEARBY_SHIFTS) {
        for (const dx of STANDARD_NEARBY_SHIFTS) {
          if (dx === 0 && dy === 0) continue;
          const candidatePosition = {
            x: seed.position.x + dx,
            y: seed.position.y + dy,
            width: seed.position.width,
            height: seed.position.height
          };
          if (candidatePosition.x < 0 || candidatePosition.y < 0) continue;
          if (candidatePosition.x + candidatePosition.width > originalImageData.width) continue;
          if (candidatePosition.y + candidatePosition.height > originalImageData.height) continue;
          const candidate = evaluateRestorationCandidate({
            originalImageData,
            alphaMap: seed.alphaMap,
            position: candidatePosition,
            source: `${seed.source}+local`,
            config: seed.config,
            baselineNearBlackRatio: calculateNearBlackRatio(originalImageData, candidatePosition),
            adaptiveConfidence,
            provenance: mergeCandidateProvenance(seed.provenance, { localShift: true }),
            includeImageData: false
          });
          if (!candidate?.accepted) continue;
          bestCandidate = pickBetterCandidate(bestCandidate, candidate, 2e-3);
        }
      }
    }
    return bestCandidate;
  }
  function searchStandardSizeJitterCandidate({
    originalImageData,
    candidateSeeds,
    alpha48,
    alpha96,
    getAlphaMap,
    resolveAlphaMap = null,
    adaptiveConfidence = null
  }) {
    if (!Array.isArray(candidateSeeds) || candidateSeeds.length === 0) return null;
    let bestCandidate = null;
    for (const seed of candidateSeeds) {
      for (const delta of STANDARD_SIZE_JITTERS) {
        const size = seed.position.width + delta;
        if (size <= 24) continue;
        if (size === seed.position.width) continue;
        const candidatePosition = {
          x: originalImageData.width - seed.config.marginRight - size,
          y: originalImageData.height - seed.config.marginBottom - size,
          width: size,
          height: size
        };
        if (candidatePosition.x < 0 || candidatePosition.y < 0) continue;
        if (candidatePosition.x + candidatePosition.width > originalImageData.width) continue;
        if (candidatePosition.y + candidatePosition.height > originalImageData.height) continue;
        const candidateAlphaMap = typeof resolveAlphaMap === "function" ? resolveAlphaMap(size) : resolveAlphaMapForSize(size, {
          alpha48,
          alpha96,
          getAlphaMap
        });
        if (!candidateAlphaMap) continue;
        const candidate = evaluateRestorationCandidate({
          originalImageData,
          alphaMap: candidateAlphaMap,
          position: candidatePosition,
          source: `${seed.source}+size`,
          config: {
            logoSize: size,
            marginRight: seed.config.marginRight,
            marginBottom: seed.config.marginBottom
          },
          baselineNearBlackRatio: calculateNearBlackRatio(originalImageData, candidatePosition),
          adaptiveConfidence,
          provenance: mergeCandidateProvenance(seed.provenance, { sizeJitter: true }),
          includeImageData: false
        });
        if (!candidate?.accepted) continue;
        bestCandidate = pickBetterCandidate(bestCandidate, candidate, 2e-3);
      }
    }
    return bestCandidate;
  }
  function searchFineStandardLocalCandidate({
    originalImageData,
    seedCandidate,
    adaptiveConfidence = null,
    shiftCandidates = STANDARD_FINE_LOCAL_SHIFTS
  }) {
    if (!seedCandidate?.alphaMap || !seedCandidate?.position) return null;
    if (shouldSkipStandardLocalSearch(seedCandidate)) return null;
    let bestCandidate = null;
    for (const dy of shiftCandidates) {
      for (const dx of shiftCandidates) {
        if (dx === 0 && dy === 0) continue;
        const candidatePosition = {
          x: seedCandidate.position.x + dx,
          y: seedCandidate.position.y + dy,
          width: seedCandidate.position.width,
          height: seedCandidate.position.height
        };
        if (candidatePosition.x < 0 || candidatePosition.y < 0) continue;
        if (candidatePosition.x + candidatePosition.width > originalImageData.width) continue;
        if (candidatePosition.y + candidatePosition.height > originalImageData.height) continue;
        const candidate = evaluateRestorationCandidate({
          originalImageData,
          alphaMap: seedCandidate.alphaMap,
          position: candidatePosition,
          source: `${seedCandidate.source}+local`,
          config: seedCandidate.config,
          baselineNearBlackRatio: calculateNearBlackRatio(originalImageData, candidatePosition),
          adaptiveConfidence,
          provenance: mergeCandidateProvenance(seedCandidate.provenance, { localShift: true }),
          includeImageData: false
        });
        if (!candidate?.accepted) continue;
        bestCandidate = pickBetterCandidate(bestCandidate, candidate, 2e-3);
      }
    }
    return bestCandidate;
  }
  function searchCandidateAlphaGain({
    originalImageData,
    seedCandidate,
    adaptiveConfidence = null,
    alphaGainCandidates = []
  }) {
    if (!seedCandidate?.alphaMap || !seedCandidate?.position) return null;
    let bestCandidate = null;
    for (const candidateGain of alphaGainCandidates) {
      if (!Number.isFinite(candidateGain) || candidateGain <= 0 || candidateGain === 1) continue;
      const candidate = evaluateRestorationCandidate({
        originalImageData,
        alphaMap: seedCandidate.alphaMap,
        position: seedCandidate.position,
        source: `${seedCandidate.source}+gain`,
        config: seedCandidate.config,
        baselineNearBlackRatio: calculateNearBlackRatio(originalImageData, seedCandidate.position),
        adaptiveConfidence,
        alphaGain: candidateGain,
        provenance: seedCandidate.provenance,
        includeImageData: false
      });
      if (!candidate?.accepted) continue;
      if (candidateGain < 1 && (candidate.improvement < STANDARD_PRESERVE_MIN_IMPROVEMENT || Math.abs(candidate.processedSpatialScore) > VALIDATION_TARGET_RESIDUAL)) {
        continue;
      }
      bestCandidate = pickBetterCandidate(bestCandidate, candidate, 2e-3);
    }
    return bestCandidate;
  }
  function searchBestEffortCurrentLargeMarginWeakAlpha({
    originalImageData,
    standardTrials,
    alphaGainCandidates
  }) {
    let bestCandidate = null;
    for (const seedCandidate of standardTrials) {
      if (!isCurrentLargeMarginCatalogCandidate(seedCandidate)) continue;
      if (!hasReliableCandidateOriginalSignal(seedCandidate)) continue;
      for (const candidateGain of alphaGainCandidates) {
        if (!Number.isFinite(candidateGain) || candidateGain <= 0 || candidateGain >= 1) continue;
        const candidate = evaluateRestorationCandidate({
          originalImageData,
          alphaMap: seedCandidate.alphaMap,
          position: seedCandidate.position,
          source: `${seedCandidate.source}+validated+gain`,
          config: seedCandidate.config,
          baselineNearBlackRatio: calculateNearBlackRatio(originalImageData, seedCandidate.position),
          alphaGain: candidateGain,
          provenance: seedCandidate.provenance,
          includeImageData: false
        });
        if (!candidate?.accepted) continue;
        bestCandidate = pickBetterCandidate(bestCandidate, candidate, 2e-3);
      }
    }
    return bestCandidate;
  }
  function hasFixedCoreLocalOriginalEvidence({
    seed,
    sizeDelta,
    marginRightDelta,
    marginBottomDelta,
    originalScores
  }) {
    if (originalScores.spatialScore >= FIXED_CORE_LOCAL_MIN_ORIGINAL_SPATIAL_SCORE && originalScores.gradientScore >= FIXED_CORE_LOCAL_MIN_ORIGINAL_GRADIENT_SCORE) {
      return true;
    }
    return seed?.provenance?.sampleDerivedRescueSeed === true && sizeDelta === 0 && marginRightDelta === 0 && marginBottomDelta === 0 && originalScores.spatialScore >= FIXED_CORE_LOCAL_VISIBLE_CATALOG_MIN_ORIGINAL_SPATIAL_SCORE && originalScores.gradientScore >= FIXED_CORE_LOCAL_VISIBLE_CATALOG_MIN_ORIGINAL_GRADIENT_SCORE;
  }
  function searchFixedCoreLocalGeometryCandidate({
    originalImageData,
    candidateSeeds,
    resolveAlphaMap,
    alphaGainCandidates
  }) {
    let bestCandidate = null;
    const localSeeds = [...Array.isArray(candidateSeeds) ? candidateSeeds : []];
    if (!localSeeds.some((seed) => seed?.provenance?.sampleDerivedRescueSeed === true)) {
      const position = {
        x: originalImageData.width - 96 - 48,
        y: originalImageData.height - 96 - 48,
        width: 48,
        height: 48
      };
      if (position.x >= 0 && position.y >= 0 && position.x + position.width <= originalImageData.width && position.y + position.height <= originalImageData.height) {
        localSeeds.push({
          config: { logoSize: 48, marginRight: 96, marginBottom: 96 },
          position,
          alphaMap: resolveAlphaMap(48),
          source: "standard+catalog",
          provenance: { catalogVariant: true, sampleDerivedRescueSeed: true }
        });
      }
    }
    for (const seed of localSeeds) {
      if (seed?.config?.logoSize !== 48) continue;
      const restrictToExactCatalogAnchor = seed?.provenance?.sampleDerivedRescueSeed !== true && isCurrentLargeMarginCatalogCandidate(seed);
      for (const sizeDelta of FIXED_CORE_LOCAL_SIZE_DELTAS) {
        if (restrictToExactCatalogAnchor && sizeDelta !== 0) continue;
        const size = seed.config.logoSize + sizeDelta;
        if (size < 40 || size > 56) continue;
        const alphaMap = resolveAlphaMap(size);
        if (!alphaMap) continue;
        for (const marginRightDelta of FIXED_CORE_LOCAL_MARGIN_DELTAS) {
          if (restrictToExactCatalogAnchor && marginRightDelta !== 0) continue;
          const marginRight = seed.config.marginRight + marginRightDelta;
          if (marginRight < 0) continue;
          for (const marginBottomDelta of FIXED_CORE_LOCAL_MARGIN_DELTAS) {
            if (restrictToExactCatalogAnchor && marginBottomDelta !== 0) continue;
            const marginBottom = seed.config.marginBottom + marginBottomDelta;
            if (marginBottom < 0) continue;
            const position = {
              x: originalImageData.width - marginRight - size,
              y: originalImageData.height - marginBottom - size,
              width: size,
              height: size
            };
            if (position.x < 0 || position.y < 0) continue;
            if (position.x + position.width > originalImageData.width) continue;
            if (position.y + position.height > originalImageData.height) continue;
            const originalScores = scoreRegion(originalImageData, alphaMap, position);
            if (!hasFixedCoreLocalOriginalEvidence({
              seed,
              sizeDelta,
              marginRightDelta,
              marginBottomDelta,
              originalScores
            })) {
              continue;
            }
            for (const alphaGain of alphaGainCandidates) {
              if (!Number.isFinite(alphaGain) || alphaGain <= 0) continue;
              const candidate = evaluateRestorationCandidate({
                originalImageData,
                alphaMap,
                position,
                source: alphaGain === 1 ? `${seed.source}+fixed-local` : `${seed.source}+fixed-local+gain`,
                config: {
                  logoSize: size,
                  marginRight,
                  marginBottom
                },
                baselineNearBlackRatio: calculateNearBlackRatio(originalImageData, position),
                alphaGain,
                provenance: mergeCandidateProvenance(seed.provenance, {
                  fixedCoreLocalGeometry: true,
                  localShift: marginRightDelta !== 0 || marginBottomDelta !== 0,
                  sizeJitter: sizeDelta !== 0
                }),
                includeImageData: false
              });
              if (!candidate?.accepted) continue;
              if (!isStrictFixedCoreCandidate(candidate)) continue;
              bestCandidate = pickBetterCandidate(bestCandidate, candidate, 2e-3);
            }
          }
        }
      }
    }
    return bestCandidate;
  }
  function searchStrongStandardTrialAlphaGain({
    originalImageData,
    standardTrials,
    standardTrial,
    baseCandidate,
    baseDecisionTier,
    alphaGainCandidates
  }) {
    let nextBaseCandidate = baseCandidate;
    let nextBaseDecisionTier = baseDecisionTier;
    for (const candidate of standardTrials) {
      if (!candidate || candidate.accepted) continue;
      if (candidate === standardTrial && nextBaseCandidate) continue;
      const reliableMatch = hasReliableStandardWatermarkSignal({
        spatialScore: candidate.originalSpatialScore,
        gradientScore: candidate.originalGradientScore
      });
      if (!reliableMatch) continue;
      const gainedCandidate = searchCandidateAlphaGain({
        originalImageData,
        seedCandidate: {
          ...candidate,
          source: `${candidate.source}+validated`
        },
        adaptiveConfidence: null,
        alphaGainCandidates
      });
      if (!gainedCandidate) continue;
      ({
        baseCandidate: nextBaseCandidate,
        baseDecisionTier: nextBaseDecisionTier
      } = promoteBaseCandidate(nextBaseCandidate, nextBaseDecisionTier, gainedCandidate, {
        reliableMatch,
        minCostDelta: 2e-3
      }));
    }
    return {
      baseCandidate: nextBaseCandidate,
      baseDecisionTier: nextBaseDecisionTier
    };
  }
  function isNewMarginAlphaVariantTrial(candidate) {
    return isCatalogVariantCandidate(candidate) && candidate?.config?.logoSize === 96 && candidate.config.marginRight === 192 && candidate.config.marginBottom === 192 && candidate.config.alphaVariant === "20260520";
  }
  function createDefaultAlphaRescueProvenance(provenance) {
    const {
      alphaVariant,
      ...baseProvenance
    } = provenance ?? {};
    return mergeCandidateProvenance(baseProvenance, {
      defaultAlphaVariantRescue: true
    });
  }
  function searchDefaultAlphaNewMarginRescue({
    originalImageData,
    standardTrials,
    alpha96,
    alphaGainCandidates
  }) {
    if (!alpha96) return null;
    let bestCandidate = null;
    const rescueGains = normalizeAlphaPriorityGains([
      ...alphaGainCandidates,
      ...STANDARD_ANCHOR_WEAK_ALPHA_RESCUE_GAINS
    ]);
    for (const seedCandidate of standardTrials) {
      if (!isNewMarginAlphaVariantTrial(seedCandidate)) continue;
      const config = {
        logoSize: 96,
        marginRight: 192,
        marginBottom: 192
      };
      const provenance = createDefaultAlphaRescueProvenance(seedCandidate.provenance);
      const baselineNearBlackRatio = calculateNearBlackRatio(originalImageData, seedCandidate.position);
      for (const alphaGain of rescueGains) {
        if (!Number.isFinite(alphaGain) || alphaGain <= 0) continue;
        const candidate = evaluateRestorationCandidate({
          originalImageData,
          alphaMap: alpha96,
          position: seedCandidate.position,
          source: alphaGain === 1 ? `${seedCandidate.source}+default-alpha` : `${seedCandidate.source}+default-alpha+gain`,
          config,
          baselineNearBlackRatio,
          alphaGain,
          provenance,
          includeImageData: false
        });
        if (!candidate?.accepted) continue;
        bestCandidate = pickBetterCandidate(bestCandidate, candidate, 2e-3);
      }
    }
    return bestCandidate;
  }
  function insertTopPreviewCandidate(topCandidates, candidate) {
    topCandidates.push(candidate);
    topCandidates.sort((a, b) => b.coarseScore - a.coarseScore);
    if (topCandidates.length > PREVIEW_ANCHOR_TOP_K) {
      topCandidates.length = PREVIEW_ANCHOR_TOP_K;
    }
  }
  function searchBottomRightPreviewCandidate({
    originalImageData,
    config,
    alpha48,
    alpha96,
    getAlphaMap,
    resolveAlphaMap = null,
    adaptiveConfidence = null
  }) {
    if (!isPreviewAnchorSearchEligible(originalImageData, config)) return null;
    const minSize = Math.max(
      PREVIEW_ANCHOR_MIN_SIZE,
      Math.round(config.logoSize * PREVIEW_ANCHOR_MIN_SIZE_RATIO)
    );
    const maxSize = Math.max(
      minSize,
      Math.round(config.logoSize * PREVIEW_ANCHOR_MAX_SIZE_RATIO)
    );
    const minMarginRight = Math.max(8, config.marginRight - PREVIEW_ANCHOR_MARGIN_WINDOW);
    const maxMarginRight = config.marginRight + PREVIEW_ANCHOR_MARGIN_EXTENSION;
    const minMarginBottom = Math.max(8, config.marginBottom - PREVIEW_ANCHOR_MARGIN_WINDOW);
    const maxMarginBottom = config.marginBottom + PREVIEW_ANCHOR_MARGIN_EXTENSION;
    const topCandidates = [];
    for (let size = minSize; size <= maxSize; size += PREVIEW_ANCHOR_SIZE_STEP) {
      const alphaMap = typeof resolveAlphaMap === "function" ? resolveAlphaMap(size) : resolveAlphaMapForSize(size, {
        alpha48,
        alpha96,
        getAlphaMap
      });
      if (!alphaMap) continue;
      for (let marginRight = minMarginRight; marginRight <= maxMarginRight; marginRight += PREVIEW_ANCHOR_MARGIN_STEP) {
        const x = originalImageData.width - marginRight - size;
        if (x < 0 || x + size > originalImageData.width) continue;
        for (let marginBottom = minMarginBottom; marginBottom <= maxMarginBottom; marginBottom += PREVIEW_ANCHOR_MARGIN_STEP) {
          const y = originalImageData.height - marginBottom - size;
          if (y < 0 || y + size > originalImageData.height) continue;
          const coarseSpatialScore = computeRegionSpatialCorrelation({
            imageData: originalImageData,
            alphaMap,
            region: { x, y, size }
          });
          const coarseGradientScore = computeRegionGradientCorrelation({
            imageData: originalImageData,
            alphaMap,
            region: { x, y, size }
          });
          const coarseScore = Math.max(0, coarseGradientScore) * 0.6 + Math.max(0, coarseSpatialScore) * 0.4;
          if (coarseScore < PREVIEW_ANCHOR_MIN_SCORE) continue;
          insertTopPreviewCandidate(topCandidates, {
            coarseScore,
            alphaMap,
            position: { x, y, width: size, height: size },
            config: {
              logoSize: size,
              marginRight,
              marginBottom
            }
          });
        }
      }
    }
    let bestCandidate = null;
    for (const coarseCandidate of topCandidates) {
      for (const sizeDelta of PREVIEW_ANCHOR_LOCAL_DELTAS) {
        const size = coarseCandidate.position.width + sizeDelta;
        if (size < PREVIEW_ANCHOR_MIN_SIZE) continue;
        const alphaMap = typeof resolveAlphaMap === "function" ? resolveAlphaMap(size) : resolveAlphaMapForSize(size, {
          alpha48,
          alpha96,
          getAlphaMap
        });
        if (!alphaMap) continue;
        for (const dx of PREVIEW_ANCHOR_LOCAL_DELTAS) {
          for (const dy of PREVIEW_ANCHOR_LOCAL_DELTAS) {
            const position = {
              x: coarseCandidate.position.x + dx,
              y: coarseCandidate.position.y + dy,
              width: size,
              height: size
            };
            if (position.x < 0 || position.y < 0) continue;
            if (position.x + position.width > originalImageData.width) continue;
            if (position.y + position.height > originalImageData.height) continue;
            const config2 = {
              logoSize: size,
              marginRight: originalImageData.width - position.x - size,
              marginBottom: originalImageData.height - position.y - size
            };
            const candidate = evaluateRestorationCandidate({
              originalImageData,
              alphaMap,
              position,
              source: "standard+preview-anchor",
              config: config2,
              baselineNearBlackRatio: calculateNearBlackRatio(originalImageData, position),
              adaptiveConfidence,
              provenance: {
                previewAnchor: true,
                previewAnchorLocalRefine: sizeDelta !== 0 || dx !== 0 || dy !== 0
              },
              includeImageData: false
            });
            if (!candidate?.accepted) continue;
            bestCandidate = pickBetterCandidate(bestCandidate, candidate, 2e-3);
          }
        }
      }
    }
    return bestCandidate;
  }
  function evaluateStandardTrialsForSeeds({
    originalImageData,
    candidateSeeds,
    alphaPriorityGains = [1]
  }) {
    const standardTrials = candidateSeeds.map((seed) => evaluateStandardTrialForSeed({
      originalImageData,
      seed,
      alphaPriorityGains
    })).filter(Boolean);
    const standardTrial = standardTrials.find((candidate) => candidate.source === "standard") ?? standardTrials[0] ?? null;
    const standardSpatialScore = standardTrial?.originalSpatialScore ?? null;
    const standardGradientScore = standardTrial?.originalGradientScore ?? null;
    const hasReliableStandardMatch = hasReliableStandardWatermarkSignal({
      spatialScore: standardSpatialScore,
      gradientScore: standardGradientScore
    });
    return {
      standardTrials,
      standardTrial,
      standardSpatialScore,
      standardGradientScore,
      hasReliableStandardMatch
    };
  }
  function resolveStandardAnchorSelection({
    originalImageData,
    config,
    position,
    alpha48,
    alpha96,
    alpha96Variants,
    getAlphaMap,
    resolveAlphaMap,
    alphaPriorityGains,
    forceCatalogVariants = false
  }) {
    let standardCandidateSeeds = buildStandardCandidateSeeds({
      originalImageData,
      config,
      position,
      alpha48,
      alpha96,
      alpha96Variants,
      getAlphaMap,
      resolveAlphaMap,
      includeCatalogVariants: false
    });
    let standardSelection = evaluateStandardTrialsForSeeds({
      originalImageData,
      candidateSeeds: standardCandidateSeeds,
      alphaPriorityGains
    });
    const shouldExpandStandardCatalog = forceCatalogVariants || !standardSelection.hasReliableStandardMatch && (!standardSelection.standardTrial || shouldEscalateSearch(standardSelection.standardTrial) || matchOfficialGeminiImageSize(originalImageData.width, originalImageData.height) === null && shouldExpandCatalogForWeakOriginalStandardEvidence(standardSelection.standardTrial));
    if (shouldExpandStandardCatalog) {
      standardCandidateSeeds = buildStandardCandidateSeeds({
        originalImageData,
        config,
        position,
        alpha48,
        alpha96,
        alpha96Variants,
        getAlphaMap,
        resolveAlphaMap,
        includeCatalogVariants: true
      });
      standardSelection = evaluateStandardTrialsForSeeds({
        originalImageData,
        candidateSeeds: standardCandidateSeeds,
        alphaPriorityGains
      });
    }
    return {
      standardCandidateSeeds,
      ...standardSelection
    };
  }
  function resolveCandidatePromotion(candidate, {
    reliableMatch = false
  } = {}) {
    if (!candidate?.accepted) {
      return null;
    }
    if (reliableMatch) {
      return {
        candidate,
        decisionTier: "direct-match"
      };
    }
    return {
      candidate: {
        ...candidate,
        source: `${candidate.source}+validated`
      },
      decisionTier: "validated-match"
    };
  }
  function promoteBaseCandidate(baseCandidate, baseDecisionTier, candidate, {
    reliableMatch = false,
    minCostDelta = 2e-3
  } = {}) {
    const promotion = resolveCandidatePromotion(candidate, {
      reliableMatch
    });
    if (!promotion) {
      return {
        baseCandidate,
        baseDecisionTier
      };
    }
    if (shouldPreserveCanonicalAnchor(baseCandidate, promotion.candidate)) {
      return {
        baseCandidate,
        baseDecisionTier
      };
    }
    if (reliableMatch && shouldPreferCatalogOriginalSignal(promotion.candidate, baseCandidate)) {
      return {
        baseCandidate: promotion.candidate,
        baseDecisionTier: promotion.decisionTier
      };
    }
    const previousCandidate = baseCandidate;
    const nextCandidate = pickBetterCandidate(baseCandidate, promotion.candidate, minCostDelta);
    return {
      baseCandidate: nextCandidate,
      baseDecisionTier: nextCandidate !== previousCandidate ? promotion.decisionTier : baseDecisionTier
    };
  }
  function evaluateAdaptiveTrial({
    originalImageData,
    config,
    alpha96,
    resolveAlphaMap,
    allowAdaptiveSearch
  }) {
    if (!allowAdaptiveSearch || !alpha96) {
      return {
        adaptive: null,
        adaptiveConfidence: null,
        adaptiveTrial: null
      };
    }
    const adaptive = detectAdaptiveWatermarkRegion({
      imageData: originalImageData,
      alpha96,
      defaultConfig: config
    });
    const adaptiveConfidence = adaptive?.confidence ?? null;
    if (!adaptive?.region || !(hasReliableAdaptiveWatermarkSignal(adaptive) || adaptive.confidence >= VALIDATION_MIN_CONFIDENCE_FOR_ADAPTIVE_TRIAL)) {
      return {
        adaptive,
        adaptiveConfidence,
        adaptiveTrial: null
      };
    }
    const size = adaptive.region.size;
    const adaptivePosition = {
      x: adaptive.region.x,
      y: adaptive.region.y,
      width: size,
      height: size
    };
    const adaptiveAlphaMap = resolveAlphaMap(size);
    if (!adaptiveAlphaMap) {
      throw new Error(`Missing alpha map for adaptive size ${size}`);
    }
    const adaptiveConfig = {
      logoSize: size,
      marginRight: originalImageData.width - adaptivePosition.x - size,
      marginBottom: originalImageData.height - adaptivePosition.y - size
    };
    return {
      adaptive,
      adaptiveConfidence,
      adaptiveTrial: evaluateRestorationCandidate({
        originalImageData,
        alphaMap: adaptiveAlphaMap,
        position: adaptivePosition,
        source: "adaptive",
        config: adaptiveConfig,
        baselineNearBlackRatio: calculateNearBlackRatio(originalImageData, adaptivePosition),
        adaptiveConfidence: adaptive.confidence,
        provenance: { adaptive: true },
        includeImageData: false
      })
    };
  }
  function refineSelectedAnchorCandidate({
    originalImageData,
    baseCandidate,
    baseDecisionTier,
    adaptiveConfidence,
    alphaGainCandidates,
    allowTemplateWarp = true
  }) {
    let selectedTrial = ensureCandidateImageData(baseCandidate, originalImageData);
    let alphaMap = baseCandidate.alphaMap;
    let position = baseCandidate.position;
    let config = baseCandidate.config;
    let source = baseCandidate.source;
    let decisionTier = baseDecisionTier || inferDecisionTier(baseCandidate);
    let templateWarp = null;
    let selectedAlphaGain = baseCandidate.alphaGain ?? 1;
    const warpCandidate = allowTemplateWarp ? findBestTemplateWarp({
      originalImageData,
      alphaMap,
      position,
      baselineSpatialScore: selectedTrial.originalSpatialScore,
      baselineGradientScore: selectedTrial.originalGradientScore,
      shiftCandidates: selectedTrial.provenance?.previewAnchor === true ? PREVIEW_TEMPLATE_ALIGN_SHIFTS : TEMPLATE_ALIGN_SHIFTS,
      scaleCandidates: selectedTrial.provenance?.previewAnchor === true ? PREVIEW_TEMPLATE_ALIGN_SCALES : TEMPLATE_ALIGN_SCALES
    }) : null;
    if (warpCandidate) {
      const warpedTrial = evaluateRestorationCandidate({
        originalImageData,
        alphaMap: warpCandidate.alphaMap,
        position,
        source: `${source}+warp`,
        config,
        baselineNearBlackRatio: calculateNearBlackRatio(originalImageData, position),
        adaptiveConfidence,
        provenance: selectedTrial.provenance,
        includeImageData: false
      });
      const betterWarpTrial = pickBetterCandidate(selectedTrial, warpedTrial);
      if (betterWarpTrial !== selectedTrial) {
        alphaMap = warpedTrial.alphaMap;
        source = betterWarpTrial.source;
        selectedTrial = ensureCandidateImageData(betterWarpTrial, originalImageData);
        templateWarp = warpCandidate.shift;
        decisionTier = inferDecisionTier(betterWarpTrial, {
          directMatch: decisionTier === "direct-match"
        });
      }
    }
    const shouldRunGainSearch = selectedTrial.provenance?.previewAnchor === true ? isPreviewAnchorGainSearchRequired(selectedTrial) : isCurrentLargeMarginCatalogCandidate(selectedTrial) && selectedTrial.alphaGain < 1 ? false : shouldEscalateSearch(selectedTrial);
    let bestGainTrial = selectedTrial;
    if (shouldRunGainSearch) {
      for (const candidateGain of alphaGainCandidates) {
        if (!Number.isFinite(candidateGain) || candidateGain <= 1) continue;
        if (selectedTrial.provenance?.previewAnchor === true && position.width < 40 && candidateGain > 1.1) {
          continue;
        }
        const gainTrial = evaluateRestorationCandidate({
          originalImageData,
          alphaMap,
          position,
          source: `${source}+gain`,
          config,
          baselineNearBlackRatio: calculateNearBlackRatio(originalImageData, position),
          adaptiveConfidence,
          alphaGain: candidateGain,
          provenance: selectedTrial.provenance,
          includeImageData: false
        });
        bestGainTrial = pickBetterCandidate(bestGainTrial, gainTrial);
      }
    }
    if (bestGainTrial !== selectedTrial) {
      selectedTrial = ensureCandidateImageData(bestGainTrial, originalImageData);
      source = bestGainTrial.source;
      selectedAlphaGain = bestGainTrial.alphaGain;
      decisionTier = inferDecisionTier(bestGainTrial, {
        directMatch: decisionTier === "direct-match"
      });
    }
    return {
      selectedTrial: ensureCandidateImageData(selectedTrial, originalImageData),
      source,
      alphaMap,
      position,
      config,
      templateWarp,
      alphaGain: selectedAlphaGain,
      decisionTier
    };
  }
  function selectInitialCandidate({
    originalImageData,
    config,
    position,
    alpha48,
    alpha96,
    getAlphaMap,
    allowAdaptiveSearch,
    allowAutomaticSearch = true,
    alphaGainCandidates,
    alphaPriorityGains = [1],
    alpha96Variants = null
  }) {
    const resolveAlphaMap = createAlphaMapResolver({ alpha48, alpha96, getAlphaMap });
    const fallbackAlphaMap = config.logoSize === 96 ? alpha96 : alpha48;
    const {
      standardCandidateSeeds,
      standardTrials,
      standardTrial,
      standardSpatialScore,
      standardGradientScore,
      hasReliableStandardMatch
    } = resolveStandardAnchorSelection({
      originalImageData,
      config,
      position,
      alpha48,
      alpha96,
      alpha96Variants,
      getAlphaMap,
      resolveAlphaMap,
      alphaPriorityGains,
      forceCatalogVariants: !allowAutomaticSearch
    });
    let baseCandidate = null;
    let baseDecisionTier = "insufficient";
    if (hasReliableStandardMatch && standardTrial?.accepted) {
      baseCandidate = standardTrial;
      baseDecisionTier = "direct-match";
    } else if (standardTrial?.accepted) {
      baseCandidate = {
        ...standardTrial,
        source: `${standardTrial.source}+validated`
      };
      baseDecisionTier = "validated-match";
    }
    let adaptive = null;
    let adaptiveConfidence = null;
    let adaptiveTrial = null;
    for (const candidate of standardTrials) {
      if (!candidate || candidate === standardTrial) continue;
      ({
        baseCandidate,
        baseDecisionTier
      } = promoteBaseCandidate(baseCandidate, baseDecisionTier, candidate, {
        reliableMatch: hasReliableStandardWatermarkSignal({
          spatialScore: candidate.originalSpatialScore,
          gradientScore: candidate.originalGradientScore
        })
      }));
    }
    ({
      baseCandidate,
      baseDecisionTier
    } = searchStrongStandardTrialAlphaGain({
      originalImageData,
      standardTrials,
      standardTrial,
      baseCandidate,
      baseDecisionTier,
      alphaGainCandidates
    }));
    if (!baseCandidate) {
      const defaultAlphaNewMarginRescue = searchDefaultAlphaNewMarginRescue({
        originalImageData,
        standardTrials,
        alpha96,
        alphaGainCandidates
      });
      if (defaultAlphaNewMarginRescue) {
        baseCandidate = defaultAlphaNewMarginRescue;
        baseDecisionTier = "validated-match";
      }
    }
    if (allowAutomaticSearch) {
      const previewAnchorCandidate = searchBottomRightPreviewCandidate({
        originalImageData,
        config,
        alpha48,
        alpha96,
        getAlphaMap,
        resolveAlphaMap,
        adaptiveConfidence
      });
      if (previewAnchorCandidate) {
        ({
          baseCandidate,
          baseDecisionTier
        } = promoteBaseCandidate(baseCandidate, baseDecisionTier, previewAnchorCandidate));
      }
    }
    if (allowAutomaticSearch && baseDecisionTier !== "direct-match" && !baseCandidate?.provenance?.previewAnchor && shouldEscalateSearch(baseCandidate)) {
      const sizeJitterCandidate = searchStandardSizeJitterCandidate({
        originalImageData,
        candidateSeeds: standardCandidateSeeds,
        alpha48,
        alpha96,
        getAlphaMap,
        resolveAlphaMap
      });
      if (sizeJitterCandidate) {
        ({
          baseCandidate,
          baseDecisionTier
        } = promoteBaseCandidate(baseCandidate, baseDecisionTier, sizeJitterCandidate));
      }
    }
    if (allowAutomaticSearch && baseDecisionTier !== "direct-match" && baseCandidate?.provenance?.sizeJitter === true && !baseCandidate?.provenance?.previewAnchor && isStandardCandidateSource(baseCandidate) && shouldEscalateSearch(baseCandidate)) {
      const fineLocalCandidate = searchFineStandardLocalCandidate({
        originalImageData,
        seedCandidate: baseCandidate,
        adaptiveConfidence
      });
      if (fineLocalCandidate) {
        ({
          baseCandidate,
          baseDecisionTier
        } = promoteBaseCandidate(baseCandidate, baseDecisionTier, fineLocalCandidate));
      }
    }
    const shouldEvaluateAdaptive = () => {
      if (!allowAdaptiveSearch || !alpha96) return false;
      if (!baseCandidate) return true;
      if (!shouldEscalateSearch(baseCandidate)) return false;
      baseCandidate = ensureCandidateImageData(baseCandidate, originalImageData);
      return shouldAttemptAdaptiveFallback({
        processedImageData: baseCandidate.imageData,
        alphaMap: baseCandidate.alphaMap,
        position: baseCandidate.position,
        originalImageData,
        originalSpatialMismatchThreshold: 0
      });
    };
    if (allowAutomaticSearch && shouldEvaluateAdaptive()) {
      ({
        adaptive,
        adaptiveConfidence,
        adaptiveTrial
      } = evaluateAdaptiveTrial({
        originalImageData,
        config,
        alpha96,
        resolveAlphaMap,
        allowAdaptiveSearch
      }));
    }
    if (adaptiveTrial) {
      ({
        baseCandidate,
        baseDecisionTier
      } = promoteBaseCandidate(baseCandidate, baseDecisionTier, adaptiveTrial, {
        reliableMatch: hasReliableAdaptiveWatermarkSignal(adaptive)
      }));
    }
    if (allowAutomaticSearch && !baseCandidate?.provenance?.previewAnchor && !hasReliableAdaptiveWatermarkSignal(adaptive) && shouldSearchNearbyStandardCandidate(baseCandidate, originalImageData)) {
      const nearbyStandardCandidate = searchNearbyStandardCandidate({
        originalImageData,
        candidateSeeds: standardCandidateSeeds,
        adaptiveConfidence
      });
      if (nearbyStandardCandidate) {
        ({
          baseCandidate,
          baseDecisionTier
        } = promoteBaseCandidate(baseCandidate, baseDecisionTier, nearbyStandardCandidate));
      }
    }
    if (allowAutomaticSearch && !baseCandidate) {
      const bestEffortCandidate = searchBestEffortCurrentLargeMarginWeakAlpha({
        originalImageData,
        standardTrials,
        alphaGainCandidates
      });
      if (bestEffortCandidate) {
        baseCandidate = bestEffortCandidate;
        baseDecisionTier = "direct-match";
      }
    }
    if (!allowAutomaticSearch && !baseCandidate) {
      const bestEffortCandidate = searchBestEffortCurrentLargeMarginWeakAlpha({
        originalImageData,
        standardTrials,
        alphaGainCandidates
      });
      if (bestEffortCandidate) {
        baseCandidate = bestEffortCandidate;
        baseDecisionTier = "direct-match";
      } else {
        const fixedCoreLocalGeometryCandidate = searchFixedCoreLocalGeometryCandidate({
          originalImageData,
          candidateSeeds: standardCandidateSeeds,
          resolveAlphaMap,
          alphaGainCandidates
        });
        if (fixedCoreLocalGeometryCandidate) {
          baseCandidate = fixedCoreLocalGeometryCandidate;
          baseDecisionTier = "direct-match";
        }
      }
    }
    if (!baseCandidate) {
      if (hasReliableStandardMatch && standardTrial?.accepted) {
        baseCandidate = standardTrial;
        baseDecisionTier = "direct-match";
      } else if (hasReliableAdaptiveWatermarkSignal(adaptive) && adaptiveTrial) {
        baseCandidate = adaptiveTrial;
        baseDecisionTier = "direct-match";
      }
    }
    if (!baseCandidate) {
      const validatedCandidate = pickBestValidatedCandidate([standardTrial, adaptiveTrial]);
      if (!validatedCandidate) {
        const fixedCoreLocalGeometryCandidate = !allowAutomaticSearch ? searchFixedCoreLocalGeometryCandidate({
          originalImageData,
          candidateSeeds: standardCandidateSeeds,
          resolveAlphaMap,
          alphaGainCandidates
        }) : null;
        if (fixedCoreLocalGeometryCandidate) {
          baseCandidate = fixedCoreLocalGeometryCandidate;
          baseDecisionTier = "direct-match";
        } else {
          return {
            selectedTrial: null,
            source: "skipped",
            alphaMap: fallbackAlphaMap,
            position,
            config,
            adaptiveConfidence,
            standardSpatialScore,
            standardGradientScore,
            templateWarp: null,
            alphaGain: 1,
            decisionTier: "insufficient"
          };
        }
      } else {
        baseCandidate = {
          ...validatedCandidate,
          source: `${validatedCandidate.source}+validated`
        };
        baseDecisionTier = "validated-match";
      }
    }
    if (shouldRevertLocalShiftToStandardTrial(baseCandidate, standardTrial)) {
      baseCandidate = standardTrial;
      baseDecisionTier = hasReliableStandardMatch ? "direct-match" : "validated-match";
    }
    if (!allowAutomaticSearch && !isStrictFixedCoreCandidate(baseCandidate)) {
      const bestEffortCandidate = searchBestEffortCurrentLargeMarginWeakAlpha({
        originalImageData,
        standardTrials,
        alphaGainCandidates
      });
      if (bestEffortCandidate) {
        baseCandidate = bestEffortCandidate;
        baseDecisionTier = "direct-match";
      } else {
        const fixedCoreLocalGeometryCandidate = searchFixedCoreLocalGeometryCandidate({
          originalImageData,
          candidateSeeds: standardCandidateSeeds,
          resolveAlphaMap,
          alphaGainCandidates
        });
        baseCandidate = fixedCoreLocalGeometryCandidate;
        baseDecisionTier = fixedCoreLocalGeometryCandidate ? "direct-match" : "insufficient";
      }
    }
    if (!baseCandidate) {
      const validatedCandidate = allowAutomaticSearch ? pickBestValidatedCandidate([standardTrial, adaptiveTrial]) : null;
      if (!validatedCandidate) {
        const fixedCoreLocalGeometryCandidate = !allowAutomaticSearch ? searchFixedCoreLocalGeometryCandidate({
          originalImageData,
          candidateSeeds: standardCandidateSeeds,
          resolveAlphaMap,
          alphaGainCandidates
        }) : null;
        if (fixedCoreLocalGeometryCandidate) {
          baseCandidate = fixedCoreLocalGeometryCandidate;
          baseDecisionTier = "direct-match";
        } else {
          return {
            selectedTrial: null,
            source: "skipped",
            alphaMap: fallbackAlphaMap,
            position,
            config,
            adaptiveConfidence,
            standardSpatialScore,
            standardGradientScore,
            templateWarp: null,
            alphaGain: 1,
            decisionTier: "insufficient"
          };
        }
      } else {
        baseCandidate = {
          ...validatedCandidate,
          source: `${validatedCandidate.source}+validated`
        };
        baseDecisionTier = "validated-match";
      }
    }
    const {
      selectedTrial,
      source,
      alphaMap,
      position: refinedPosition,
      config: refinedConfig,
      templateWarp,
      alphaGain,
      decisionTier
    } = refineSelectedAnchorCandidate({
      originalImageData,
      baseCandidate,
      baseDecisionTier,
      adaptiveConfidence,
      alphaGainCandidates,
      allowTemplateWarp: allowAutomaticSearch
    });
    return {
      selectedTrial: ensureCandidateImageData(selectedTrial, originalImageData),
      source,
      alphaMap,
      position: refinedPosition,
      config: refinedConfig,
      adaptiveConfidence,
      standardSpatialScore,
      standardGradientScore,
      templateWarp,
      alphaGain,
      decisionTier
    };
  }

  // src/core/selectionDebug.js
  function normalizeConfig(config) {
    if (!config || typeof config !== "object") return null;
    const { logoSize, marginRight, marginBottom } = config;
    if (![logoSize, marginRight, marginBottom].every(Number.isFinite)) {
      return null;
    }
    return { logoSize, marginRight, marginBottom };
  }
  function normalizePosition(position) {
    if (!position || typeof position !== "object") return null;
    const { x, y, width, height } = position;
    if (![x, y, width, height].every(Number.isFinite)) {
      return null;
    }
    return { x, y, width, height };
  }
  function normalizeNumber(value) {
    return Number.isFinite(value) ? value : null;
  }
  function normalizeResidual(residual) {
    if (!residual || typeof residual !== "object") return null;
    return {
      cleared: residual.cleared === true,
      spatialResidual: normalizeNumber(residual.spatialResidual),
      gradientResidual: normalizeNumber(residual.gradientResidual),
      suppressionGain: normalizeNumber(residual.suppressionGain),
      artifactCost: normalizeNumber(residual.artifactCost),
      score: normalizeNumber(residual.score)
    };
  }
  function normalizeDamage(damage) {
    if (!damage || typeof damage !== "object") return null;
    return {
      safe: damage.safe === true,
      penalty: normalizeNumber(damage.penalty),
      reason: typeof damage.reason === "string" ? damage.reason : null,
      nearBlackIncrease: normalizeNumber(damage.nearBlackIncrease),
      texturePenalty: normalizeNumber(damage.texturePenalty),
      newlyClippedRatio: normalizeNumber(damage.newlyClippedRatio),
      halo: damage.halo ?? null
    };
  }
  function normalizeOriginalEvidence(originalEvidence) {
    if (!originalEvidence || typeof originalEvidence !== "object") return null;
    return {
      tier: typeof originalEvidence.tier === "string" ? originalEvidence.tier : "none",
      spatial: normalizeNumber(originalEvidence.spatial),
      gradient: normalizeNumber(originalEvidence.gradient),
      score: normalizeNumber(originalEvidence.score)
    };
  }
  function createSelectionDebugSummary({
    selectedTrial,
    selectionSource = null,
    initialConfig = null,
    initialPosition = null
  } = {}) {
    if (!selectedTrial) return null;
    const candidateSource = typeof selectionSource === "string" && selectionSource ? selectionSource : typeof selectedTrial.source === "string" ? selectedTrial.source : null;
    return {
      candidateSource,
      initialConfig: normalizeConfig(initialConfig),
      initialPosition: normalizePosition(initialPosition),
      finalConfig: normalizeConfig(selectedTrial.config),
      finalPosition: normalizePosition(selectedTrial.position),
      sourcePriority: normalizeNumber(selectedTrial.sourcePriority),
      alphaPriorityIndex: normalizeNumber(selectedTrial.alphaPriorityIndex),
      rankingKey: Array.isArray(selectedTrial.rankingKey) ? [...selectedTrial.rankingKey] : null,
      earlyAccept: selectedTrial.earlyAccept === true,
      originalEvidence: normalizeOriginalEvidence(selectedTrial.originalEvidence),
      residual: normalizeResidual(selectedTrial.residual),
      damage: normalizeDamage(selectedTrial.damage),
      texturePenalty: Number.isFinite(selectedTrial.texturePenalty) ? selectedTrial.texturePenalty : null,
      tooDark: selectedTrial.tooDark === true,
      tooFlat: selectedTrial.tooFlat === true,
      hardReject: selectedTrial.hardReject === true,
      usedCatalogVariant: selectedTrial.provenance?.catalogVariant === true,
      usedSizeJitter: selectedTrial.provenance?.sizeJitter === true,
      usedLocalShift: selectedTrial.provenance?.localShift === true,
      usedAdaptive: selectedTrial.provenance?.adaptive === true,
      usedPreviewAnchor: selectedTrial.provenance?.previewAnchor === true
    };
  }

  // src/core/watermarkConfig.js
  function detectWatermarkConfig(imageWidth, imageHeight) {
    const officialConfig = resolveOfficialGeminiWatermarkConfig(imageWidth, imageHeight);
    if (officialConfig) {
      return { ...officialConfig };
    }
    if (imageWidth > 1024 && imageHeight > 1024) {
      return {
        logoSize: 96,
        marginRight: 64,
        marginBottom: 64
      };
    }
    return {
      logoSize: 48,
      marginRight: 32,
      marginBottom: 32
    };
  }
  function calculateWatermarkPosition(imageWidth, imageHeight, config) {
    const { logoSize, marginRight, marginBottom } = config;
    return {
      x: imageWidth - marginRight - logoSize,
      y: imageHeight - marginBottom - logoSize,
      width: logoSize,
      height: logoSize
    };
  }
  function getStandardConfig(size) {
    return size === 96 ? { logoSize: 96, marginRight: 64, marginBottom: 64 } : { logoSize: 48, marginRight: 32, marginBottom: 32 };
  }
  function getAlphaMapForConfig(config, alpha48, alpha96) {
    if (!config) return null;
    if (config.logoSize === 48) return alpha48;
    if (config.logoSize === 96) return alpha96;
    return alpha96 ? interpolateAlphaMap(alpha96, 96, config.logoSize) : null;
  }
  function isRegionInsideImage(imageData, region) {
    return region.x >= 0 && region.y >= 0 && region.x + region.width <= imageData.width && region.y + region.height <= imageData.height;
  }
  function resolveInitialStandardConfig({
    imageData,
    defaultConfig,
    alpha48,
    alpha96,
    minSwitchScore = 0.25,
    minScoreDelta = 0.08
  }) {
    if (!imageData || !defaultConfig || !alpha48 || !alpha96) return defaultConfig;
    const fallbackConfig = getStandardConfig(48);
    const primaryConfig = defaultConfig.logoSize === 96 ? getStandardConfig(96) : fallbackConfig;
    const alternateConfig = defaultConfig.logoSize === 96 ? fallbackConfig : getStandardConfig(96);
    const candidateConfigs = [primaryConfig, alternateConfig];
    for (const officialConfig of resolveOfficialGeminiSearchConfigs(imageData.width, imageData.height, {
      limit: 1
    })) {
      if (!candidateConfigs.some((candidate) => candidate.logoSize === officialConfig.logoSize && candidate.marginRight === officialConfig.marginRight && candidate.marginBottom === officialConfig.marginBottom)) {
        candidateConfigs.push(officialConfig);
      }
    }
    let bestConfig = null;
    let bestScore = Number.NEGATIVE_INFINITY;
    for (const candidateConfig of candidateConfigs) {
      const candidateRegion = calculateWatermarkPosition(
        imageData.width,
        imageData.height,
        candidateConfig
      );
      if (!isRegionInsideImage(imageData, candidateRegion)) continue;
      const alphaMap = getAlphaMapForConfig(candidateConfig, alpha48, alpha96);
      if (!alphaMap) continue;
      const candidateScore = computeRegionSpatialCorrelation({
        imageData,
        alphaMap,
        region: {
          x: candidateRegion.x,
          y: candidateRegion.y,
          size: candidateRegion.width
        }
      });
      if (!bestConfig) {
        bestConfig = candidateConfig;
        bestScore = candidateScore;
        continue;
      }
      if (candidateScore >= minSwitchScore && candidateScore > bestScore + minScoreDelta) {
        bestConfig = candidateConfig;
        bestScore = candidateScore;
      }
    }
    return bestConfig ?? defaultConfig;
  }

  // src/core/watermarkProcessor.js
  var RESIDUAL_RECALIBRATION_THRESHOLD = 0.5;
  var MIN_SUPPRESSION_FOR_SKIP_RECALIBRATION = 0.18;
  var MIN_RECALIBRATION_SCORE_DELTA = 0.18;
  var MAX_NEAR_BLACK_RATIO_INCREASE2 = 0.05;
  var OUTLINE_REFINEMENT_THRESHOLD = 0.42;
  var OUTLINE_REFINEMENT_MIN_GAIN = 1.2;
  var SUBPIXEL_REFINE_SHIFTS = [-0.25, 0, 0.25];
  var SUBPIXEL_REFINE_SCALES = [0.99, 1, 1.01];
  var ALPHA_PARAMETER_GROUPS = Object.freeze([
    { name: "gemini-weak-alpha-202606", alphaGain: 0.6, standardPriority: true },
    { name: "gemini-standard-alpha", alphaGain: 1, standardPriority: true },
    { name: "gemini-strong-alpha-202606", alphaGain: 1.15 },
    { name: "gemini-strong-alpha-high-202606", alphaGain: 1.3 },
    { name: "weak-alpha-extra-conservative", alphaGain: 0.45 },
    { name: "weak-alpha-light", alphaGain: 0.7 },
    { name: "weak-alpha-mid", alphaGain: 0.85 },
    { name: "weak-alpha-conservative", alphaGain: 0.55 }
  ]);
  var ALPHA_GAIN_CANDIDATES = ALPHA_PARAMETER_GROUPS.map((group) => group.alphaGain);
  var ENABLE_VISUAL_POST_PROCESSING = false;
  var CATALOG_DARK_ALPHA_GAIN_CANDIDATES = Object.freeze([0.9, 0.85, 0.8, 0.95, 0.7, 0.6]);
  var STANDARD_ALPHA_PRIORITY_GAINS = ALPHA_PARAMETER_GROUPS.filter((group) => group.standardPriority === true).map((group) => group.alphaGain);
  var PREVIEW_EDGE_CLEANUP_MAX_SIZE = 40;
  var PREVIEW_EDGE_CLEANUP_SPATIAL_THRESHOLD = 0.08;
  var PREVIEW_EDGE_CLEANUP_GRADIENT_THRESHOLD = 0.1;
  var PREVIEW_EDGE_CLEANUP_MIN_GRADIENT_IMPROVEMENT = 0.03;
  var PREVIEW_EDGE_CLEANUP_MAX_SPATIAL_DRIFT = 0.04;
  var PREVIEW_EDGE_CLEANUP_MAX_APPLIED_PASSES = 3;
  var PREVIEW_EDGE_CLEANUP_FINE_GRADIENT_THRESHOLD = 0.16;
  var PREVIEW_EDGE_CLEANUP_FINE_MIN_GRADIENT_IMPROVEMENT = 5e-3;
  var PREVIEW_EDGE_CLEANUP_HALO_RELAXED_MIN_GRADIENT_IMPROVEMENT = 0.01;
  var PREVIEW_EDGE_CLEANUP_HALO_WEIGHT = 0.02;
  var PREVIEW_EDGE_CLEANUP_MIN_HALO_REDUCTION = 1.5;
  var PREVIEW_EDGE_CLEANUP_STRONG_HALO_THRESHOLD = 4;
  var PREVIEW_EDGE_CLEANUP_HALO_SPATIAL_THRESHOLD = 0.18;
  var PREVIEW_EDGE_CLEANUP_PRESETS = Object.freeze([
    { minAlpha: 0.02, maxAlpha: 0.45, radius: 2, strength: 0.7, outsideAlphaMax: 0.05 },
    { minAlpha: 0.05, maxAlpha: 0.55, radius: 3, strength: 0.7, outsideAlphaMax: 0.08 },
    { minAlpha: 0.1, maxAlpha: 0.7, radius: 3, strength: 0.8, outsideAlphaMax: 0.12 },
    { minAlpha: 0.01, maxAlpha: 0.35, radius: 4, strength: 1.4, outsideAlphaMax: 0.05 }
  ]);
  var PREVIEW_EDGE_CLEANUP_STRONG_GRADIENT_THRESHOLD = 0.45;
  var PREVIEW_EDGE_CLEANUP_AGGRESSIVE_PRESETS = Object.freeze([
    {
      minAlpha: 0.01,
      maxAlpha: 0.55,
      radius: 2,
      strength: 1.3,
      outsideAlphaMax: 0.05,
      minGradientImprovement: 0.12,
      maxSpatialDrift: 0.18,
      maxAcceptedSpatial: 0.18
    }
  ]);
  var PREVIEW_BACKGROUND_CLEANUP_MAX_SIZE = 52;
  var PREVIEW_BACKGROUND_CLEANUP_MIN_RESIDUAL = 0.3;
  var PREVIEW_BACKGROUND_CLEANUP_MAX_BORDER_STD = 24;
  var PREVIEW_BACKGROUND_CLEANUP_PAD = 8;
  var PREVIEW_BACKGROUND_CLEANUP_PRIOR_RADIUS = 10;
  var OVER_SUBTRACTION_SPATIAL_THRESHOLD = -0.25;
  var OVER_SUBTRACTION_GRADIENT_THRESHOLD = 0.35;
  var OVER_SUBTRACTION_MIN_ABS_SPATIAL_IMPROVEMENT = 0.08;
  var OVER_SUBTRACTION_MIN_GRADIENT_IMPROVEMENT = 0.08;
  var OVER_SUBTRACTION_FINE_ALPHA_STEP = 0.02;
  var OVER_SUBTRACTION_FINE_ALPHA_WINDOW = 0.04;
  var WEAK_ALPHA_FINE_TUNE_MIN_ORIGINAL_SPATIAL = 0.45;
  var WEAK_ALPHA_FINE_TUNE_MIN_POSITIVE_RESIDUAL = 0.05;
  var WEAK_ALPHA_FINE_TUNE_MIN_ABS_SPATIAL_IMPROVEMENT = 0.04;
  var WEAK_ALPHA_FINE_TUNE_MAX_GRADIENT_INCREASE = 0.08;
  var CATALOG_ALPHA_DARK_FINE_TUNE_MIN_ORIGINAL_SPATIAL = 0.6;
  var CATALOG_ALPHA_DARK_FINE_TUNE_MIN_ORIGINAL_GRADIENT = 0.45;
  var CATALOG_ALPHA_DARK_FINE_TUNE_MAX_NEGATIVE_RESIDUAL = -0.12;
  var CATALOG_ALPHA_DARK_FINE_TUNE_MAX_GRADIENT_INCREASE = 0.12;
  var SMALL_PREVIEW_REFINEMENT_MAX_REFINED_SIZE = 56;
  var SMALL_PREVIEW_REFINEMENT_MIN_ABS_SPATIAL_IMPROVEMENT = 0.03;
  var SMALL_PREVIEW_REFINEMENT_MIN_GRADIENT_IMPROVEMENT = 0.03;
  var SMALL_PREVIEW_REFINEMENT_MAX_SOURCE_SIZE = 32;
  var SMALL_PREVIEW_REFINEMENT_MAX_ORIGINAL_GRADIENT = 0.15;
  var SMALL_PREVIEW_REFINEMENT_MIN_CURRENT_SPATIAL = 0.04;
  var SMALL_PREVIEW_REFINEMENT_MAX_CURRENT_GRADIENT = 0.08;
  var FIRST_PASS_SIGN_FLIP_GRADIENT_THRESHOLD = 0.08;
  var FIRST_PASS_SIGN_FLIP_MIN_GRADIENT_DROP = 0.2;
  function nowMs() {
    if (typeof globalThis.performance?.now === "function") {
      return globalThis.performance.now();
    }
    return Date.now();
  }
  function cloneImageData2(imageData) {
    if (typeof ImageData !== "undefined" && imageData instanceof ImageData) {
      return new ImageData(
        new Uint8ClampedArray(imageData.data),
        imageData.width,
        imageData.height
      );
    }
    return {
      width: imageData.width,
      height: imageData.height,
      data: new Uint8ClampedArray(imageData.data)
    };
  }
  function normalizeMetaPosition(position) {
    if (!position) return null;
    const { x, y, width, height } = position;
    if (![x, y, width, height].every((value) => Number.isFinite(value))) {
      return null;
    }
    return { x, y, width, height };
  }
  function normalizeMetaConfig(config) {
    if (!config) return null;
    const { logoSize, marginRight, marginBottom } = config;
    if (![logoSize, marginRight, marginBottom].every((value) => Number.isFinite(value))) {
      return null;
    }
    return { logoSize, marginRight, marginBottom };
  }
  function createWatermarkMeta({
    position = null,
    config = null,
    adaptiveConfidence = null,
    originalSpatialScore = null,
    originalGradientScore = null,
    processedSpatialScore = null,
    processedGradientScore = null,
    suppressionGain = null,
    templateWarp = null,
    alphaGain = 1,
    passCount = 0,
    attemptedPassCount = 0,
    passStopReason = null,
    passes = null,
    source = "standard",
    decisionTier = null,
    applied = true,
    skipReason = null,
    subpixelShift = null,
    selectionDebug = null,
    alphaAdjustmentStages = null
  } = {}) {
    const normalizedPosition = normalizeMetaPosition(position);
    return {
      applied,
      skipReason: applied ? null : skipReason,
      size: normalizedPosition ? normalizedPosition.width : null,
      position: normalizedPosition,
      config: normalizeMetaConfig(config),
      detection: {
        adaptiveConfidence,
        originalSpatialScore,
        originalGradientScore,
        processedSpatialScore,
        processedGradientScore,
        suppressionGain
      },
      templateWarp: templateWarp ?? null,
      alphaGain,
      passCount,
      attemptedPassCount,
      passStopReason,
      passes: Array.isArray(passes) ? passes : null,
      // decisionTier is the normalized contract used by UI and attribution.
      // source remains as a verbose execution trace for debugging/tests.
      source,
      decisionTier,
      subpixelShift: subpixelShift ?? null,
      selectionDebug,
      alphaAdjustmentStages: Array.isArray(alphaAdjustmentStages) ? alphaAdjustmentStages : null
    };
  }
  function shouldRecalibrateAlphaStrength({ originalScore, processedScore, suppressionGain }) {
    return originalScore >= 0.6 && processedScore >= RESIDUAL_RECALIBRATION_THRESHOLD && suppressionGain <= MIN_SUPPRESSION_FOR_SKIP_RECALIBRATION;
  }
  function shouldStopAfterFirstPass({
    originalSpatialScore,
    originalGradientScore,
    firstPassSpatialScore,
    firstPassGradientScore
  }) {
    if (Math.abs(firstPassSpatialScore) <= 0.25) {
      return true;
    }
    return originalSpatialScore >= 0 && firstPassSpatialScore < 0 && firstPassGradientScore <= FIRST_PASS_SIGN_FLIP_GRADIENT_THRESHOLD && originalGradientScore - firstPassGradientScore >= FIRST_PASS_SIGN_FLIP_MIN_GRADIENT_DROP;
  }
  function refineSubpixelOutline({
    sourceImageData,
    alphaMap,
    position,
    alphaGain,
    originalNearBlackRatio,
    baselineSpatialScore,
    baselineGradientScore,
    baselineShift,
    minGain = OUTLINE_REFINEMENT_MIN_GAIN,
    shiftCandidates = SUBPIXEL_REFINE_SHIFTS,
    scaleCandidates = SUBPIXEL_REFINE_SCALES,
    minGradientImprovement = 0.04,
    maxSpatialDrift = 0.08
  }) {
    const size = position.width;
    if (!size || size <= 8) return null;
    if (alphaGain < minGain) return null;
    const maxAllowedNearBlackRatio = Math.min(1, originalNearBlackRatio + MAX_NEAR_BLACK_RATIO_INCREASE2);
    const gainCandidates = [alphaGain];
    const lower = Math.max(1, Number((alphaGain - 0.01).toFixed(2)));
    const upper = Number((alphaGain + 0.01).toFixed(2));
    if (lower !== alphaGain) gainCandidates.push(lower);
    if (upper !== alphaGain) gainCandidates.push(upper);
    const baseDx = baselineShift?.dx ?? 0;
    const baseDy = baselineShift?.dy ?? 0;
    const baseScale = baselineShift?.scale ?? 1;
    let best = null;
    for (const scaleDelta of scaleCandidates) {
      const scale = Number((baseScale * scaleDelta).toFixed(4));
      for (const dyDelta of shiftCandidates) {
        const dy = baseDy + dyDelta;
        for (const dxDelta of shiftCandidates) {
          const dx = baseDx + dxDelta;
          const warped = warpAlphaMap(alphaMap, size, { dx, dy, scale });
          for (const gain of gainCandidates) {
            const candidate = cloneImageData2(sourceImageData);
            removeWatermark(candidate, warped, position, { alphaGain: gain });
            const nearBlackRatio = calculateNearBlackRatio(candidate, position);
            if (nearBlackRatio > maxAllowedNearBlackRatio) continue;
            const spatialScore = computeRegionSpatialCorrelation({
              imageData: candidate,
              alphaMap: warped,
              region: { x: position.x, y: position.y, size }
            });
            const gradientScore = computeRegionGradientCorrelation({
              imageData: candidate,
              alphaMap: warped,
              region: { x: position.x, y: position.y, size }
            });
            const cost = Math.abs(spatialScore) * 0.6 + Math.max(0, gradientScore);
            if (!best || cost < best.cost) {
              best = {
                imageData: candidate,
                alphaMap: warped,
                alphaGain: gain,
                shift: { dx, dy, scale },
                spatialScore,
                gradientScore,
                nearBlackRatio,
                cost
              };
            }
          }
        }
      }
    }
    if (!best) return null;
    const improvedGradient = best.gradientScore <= baselineGradientScore - minGradientImprovement;
    const keptSpatial = Math.abs(best.spatialScore) <= Math.abs(baselineSpatialScore) + maxSpatialDrift;
    if (!improvedGradient || !keptSpatial) return null;
    return best;
  }
  function recalibrateAlphaStrength({
    sourceImageData,
    alphaMap,
    position,
    originalSpatialScore,
    processedSpatialScore,
    originalNearBlackRatio
  }) {
    let bestScore = processedSpatialScore;
    let bestGain = 1;
    let bestImageData = null;
    const maxAllowedNearBlackRatio = Math.min(1, originalNearBlackRatio + MAX_NEAR_BLACK_RATIO_INCREASE2);
    for (const alphaGain of ALPHA_GAIN_CANDIDATES) {
      const candidate = cloneImageData2(sourceImageData);
      removeWatermark(candidate, alphaMap, position, { alphaGain });
      const candidateNearBlackRatio = calculateNearBlackRatio(candidate, position);
      if (candidateNearBlackRatio > maxAllowedNearBlackRatio) {
        continue;
      }
      const score = computeRegionSpatialCorrelation({
        imageData: candidate,
        alphaMap,
        region: {
          x: position.x,
          y: position.y,
          size: position.width
        }
      });
      if (score < bestScore) {
        bestScore = score;
        bestGain = alphaGain;
        bestImageData = candidate;
      }
    }
    const scoreDelta = processedSpatialScore - bestScore;
    if (!bestImageData || scoreDelta < MIN_RECALIBRATION_SCORE_DELTA) {
      return null;
    }
    return {
      imageData: bestImageData,
      alphaGain: bestGain,
      processedSpatialScore: bestScore,
      suppressionGain: originalSpatialScore - bestScore
    };
  }
  function recalibrateOverSubtractedAlpha({
    originalImageData,
    alphaMap,
    position,
    currentSpatialScore,
    currentGradientScore,
    currentAlphaGain,
    originalSpatialScore,
    originalNearBlackRatio
  }) {
    if (currentSpatialScore > OVER_SUBTRACTION_SPATIAL_THRESHOLD || currentGradientScore < OVER_SUBTRACTION_GRADIENT_THRESHOLD) {
      return null;
    }
    const maxAllowedNearBlackRatio = Math.min(1, originalNearBlackRatio + MAX_NEAR_BLACK_RATIO_INCREASE2);
    let best = null;
    const evaluateAlphaGain = (alphaGain) => {
      const candidate = cloneImageData2(originalImageData);
      removeWatermark(candidate, alphaMap, position, { alphaGain });
      const nearBlackRatio = calculateNearBlackRatio(candidate, position);
      if (nearBlackRatio > maxAllowedNearBlackRatio) return null;
      const spatialScore = computeRegionSpatialCorrelation({
        imageData: candidate,
        alphaMap,
        region: { x: position.x, y: position.y, size: position.width }
      });
      const gradientScore = computeRegionGradientCorrelation({
        imageData: candidate,
        alphaMap,
        region: { x: position.x, y: position.y, size: position.width }
      });
      const artifacts = assessRemovalDiffArtifacts({
        originalImageData,
        candidateImageData: candidate,
        alphaMap,
        position,
        alphaGain
      });
      const absSpatialImprovement = Math.abs(currentSpatialScore) - Math.abs(spatialScore);
      const gradientImprovement = currentGradientScore - gradientScore;
      if (absSpatialImprovement < OVER_SUBTRACTION_MIN_ABS_SPATIAL_IMPROVEMENT || gradientImprovement < OVER_SUBTRACTION_MIN_GRADIENT_IMPROVEMENT) {
        return null;
      }
      const cost = artifacts?.visualArtifactCost ?? Math.abs(spatialScore) + Math.max(0, gradientScore) * 0.8 + nearBlackRatio * 2;
      return {
        imageData: candidate,
        alphaGain,
        spatialScore,
        gradientScore,
        nearBlackRatio,
        suppressionGain: originalSpatialScore - spatialScore,
        cost
      };
    };
    for (const alphaGain of ALPHA_GAIN_CANDIDATES) {
      if (alphaGain >= currentAlphaGain) continue;
      const candidate = evaluateAlphaGain(alphaGain);
      if (!candidate) continue;
      if (!best || candidate.cost < best.cost) {
        best = candidate;
      }
    }
    if (!best) return null;
    const fineGains = /* @__PURE__ */ new Set();
    const fineStepCount = Math.round(OVER_SUBTRACTION_FINE_ALPHA_WINDOW / OVER_SUBTRACTION_FINE_ALPHA_STEP);
    for (let step = -fineStepCount; step <= fineStepCount; step++) {
      const alphaGain = Number((best.alphaGain + step * OVER_SUBTRACTION_FINE_ALPHA_STEP).toFixed(2));
      if (alphaGain <= 0 || alphaGain >= currentAlphaGain) continue;
      fineGains.add(alphaGain);
    }
    for (const alphaGain of fineGains) {
      if (alphaGain === best.alphaGain) continue;
      const candidate = evaluateAlphaGain(alphaGain);
      if (!candidate) continue;
      if (candidate.cost < best.cost) {
        best = candidate;
      }
    }
    return best;
  }
  function fineTuneWeakPositiveResidualAlpha({
    originalImageData,
    alphaMap,
    position,
    currentSpatialScore,
    currentGradientScore,
    currentAlphaGain,
    originalSpatialScore,
    originalNearBlackRatio
  }) {
    if (currentAlphaGain >= 1 || originalSpatialScore < WEAK_ALPHA_FINE_TUNE_MIN_ORIGINAL_SPATIAL || currentSpatialScore < WEAK_ALPHA_FINE_TUNE_MIN_POSITIVE_RESIDUAL) {
      return null;
    }
    const maxAllowedNearBlackRatio = Math.min(1, originalNearBlackRatio + MAX_NEAR_BLACK_RATIO_INCREASE2);
    let best = null;
    const fineStepCount = Math.round(OVER_SUBTRACTION_FINE_ALPHA_WINDOW / OVER_SUBTRACTION_FINE_ALPHA_STEP);
    for (let step = 1; step <= fineStepCount; step++) {
      const alphaGain = Number((currentAlphaGain + step * OVER_SUBTRACTION_FINE_ALPHA_STEP).toFixed(2));
      if (alphaGain >= 1) continue;
      const candidate = cloneImageData2(originalImageData);
      removeWatermark(candidate, alphaMap, position, { alphaGain });
      const nearBlackRatio = calculateNearBlackRatio(candidate, position);
      if (nearBlackRatio > maxAllowedNearBlackRatio) continue;
      const spatialScore = computeRegionSpatialCorrelation({
        imageData: candidate,
        alphaMap,
        region: { x: position.x, y: position.y, size: position.width }
      });
      const gradientScore = computeRegionGradientCorrelation({
        imageData: candidate,
        alphaMap,
        region: { x: position.x, y: position.y, size: position.width }
      });
      const artifacts = assessRemovalDiffArtifacts({
        originalImageData,
        candidateImageData: candidate,
        alphaMap,
        position,
        alphaGain
      });
      const absSpatialImprovement = Math.abs(currentSpatialScore) - Math.abs(spatialScore);
      const gradientIncrease = gradientScore - currentGradientScore;
      if (absSpatialImprovement < WEAK_ALPHA_FINE_TUNE_MIN_ABS_SPATIAL_IMPROVEMENT || gradientIncrease > WEAK_ALPHA_FINE_TUNE_MAX_GRADIENT_INCREASE) {
        continue;
      }
      const cost = artifacts ? artifacts.visualArtifactCost + Math.max(0, gradientIncrease) * 0.25 : Math.abs(spatialScore) + Math.max(0, gradientIncrease) * 0.25 + nearBlackRatio * 2;
      if (!best || cost < best.cost) {
        best = {
          imageData: candidate,
          alphaGain,
          spatialScore,
          gradientScore,
          nearBlackRatio,
          suppressionGain: originalSpatialScore - spatialScore,
          cost
        };
      }
    }
    return best;
  }
  function fineTuneDarkCatalogAlpha({
    originalImageData,
    alphaMap,
    position,
    source,
    currentSpatialScore,
    currentGradientScore,
    currentAlphaGain,
    originalSpatialScore,
    originalGradientScore,
    originalNearBlackRatio
  }) {
    if (typeof source !== "string" || !source.includes("catalog") || currentAlphaGain < 1 || originalSpatialScore < CATALOG_ALPHA_DARK_FINE_TUNE_MIN_ORIGINAL_SPATIAL || originalGradientScore < CATALOG_ALPHA_DARK_FINE_TUNE_MIN_ORIGINAL_GRADIENT || currentSpatialScore > CATALOG_ALPHA_DARK_FINE_TUNE_MAX_NEGATIVE_RESIDUAL) {
      return null;
    }
    const maxAllowedNearBlackRatio = Math.min(1, originalNearBlackRatio + MAX_NEAR_BLACK_RATIO_INCREASE2);
    let best = null;
    for (const alphaGain of CATALOG_DARK_ALPHA_GAIN_CANDIDATES) {
      if (alphaGain >= currentAlphaGain) continue;
      const candidate = cloneImageData2(originalImageData);
      removeWatermark(candidate, alphaMap, position, { alphaGain });
      const nearBlackRatio = calculateNearBlackRatio(candidate, position);
      if (nearBlackRatio > maxAllowedNearBlackRatio) continue;
      const spatialScore = computeRegionSpatialCorrelation({
        imageData: candidate,
        alphaMap,
        region: { x: position.x, y: position.y, size: position.width }
      });
      const gradientScore = computeRegionGradientCorrelation({
        imageData: candidate,
        alphaMap,
        region: { x: position.x, y: position.y, size: position.width }
      });
      const artifacts = assessRemovalDiffArtifacts({
        originalImageData,
        candidateImageData: candidate,
        alphaMap,
        position,
        alphaGain
      });
      const absSpatialImprovement = Math.abs(currentSpatialScore) - Math.abs(spatialScore);
      const gradientIncrease = gradientScore - currentGradientScore;
      if (absSpatialImprovement <= 0 || gradientIncrease > CATALOG_ALPHA_DARK_FINE_TUNE_MAX_GRADIENT_INCREASE) {
        continue;
      }
      const cost = artifacts?.visualArtifactCost ?? Math.abs(spatialScore) * 0.25 + Math.max(0, gradientScore) + nearBlackRatio * 2;
      if (!best || cost < best.cost) {
        best = {
          imageData: candidate,
          alphaGain,
          spatialScore,
          gradientScore,
          nearBlackRatio,
          suppressionGain: originalSpatialScore - spatialScore,
          cost
        };
      }
    }
    return best;
  }
  function shouldRefinePreviewResidualEdge({
    source,
    position,
    baselineSpatialScore,
    baselineGradientScore,
    baselinePositiveHalo
  }) {
    return typeof source === "string" && source.includes("preview-anchor") && position?.width >= 24 && position?.width <= PREVIEW_EDGE_CLEANUP_MAX_SIZE && (Math.abs(baselineSpatialScore) <= PREVIEW_EDGE_CLEANUP_SPATIAL_THRESHOLD || baselinePositiveHalo >= PREVIEW_EDGE_CLEANUP_STRONG_HALO_THRESHOLD && Math.abs(baselineSpatialScore) <= PREVIEW_EDGE_CLEANUP_HALO_SPATIAL_THRESHOLD) && baselineGradientScore >= PREVIEW_EDGE_CLEANUP_GRADIENT_THRESHOLD;
  }
  function shouldUsePreviewAnchorFastCleanup(selectedTrial, position) {
    return selectedTrial?.provenance?.previewAnchor === true && position?.width >= 24 && position?.width <= PREVIEW_EDGE_CLEANUP_MAX_SIZE;
  }
  function blendPreviewResidualEdge({
    sourceImageData,
    alphaMap,
    position,
    minAlpha,
    maxAlpha,
    radius,
    strength,
    outsideAlphaMax
  }) {
    const candidate = cloneImageData2(sourceImageData);
    const { width: imageWidth, height: imageHeight, data } = sourceImageData;
    const regionSize = position.width;
    const maxAlphaSafe = Math.max(maxAlpha, 1e-6);
    for (let row = 0; row < regionSize; row++) {
      for (let col = 0; col < regionSize; col++) {
        const alpha = alphaMap[row * regionSize + col];
        if (alpha < minAlpha || alpha > maxAlpha) continue;
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let sumWeight = 0;
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            if (dx === 0 && dy === 0) continue;
            const localY = row + dy;
            const localX = col + dx;
            const pixelX = position.x + localX;
            const pixelY = position.y + localY;
            if (pixelX < 0 || pixelY < 0 || pixelX >= imageWidth || pixelY >= imageHeight) {
              continue;
            }
            let neighborAlpha = 0;
            if (localY >= 0 && localX >= 0 && localY < regionSize && localX < regionSize) {
              neighborAlpha = alphaMap[localY * regionSize + localX];
            }
            if (neighborAlpha > outsideAlphaMax) continue;
            const distance = Math.sqrt(dx * dx + dy * dy) || 1;
            const weight = 1 / distance;
            const pixelIndex2 = (pixelY * imageWidth + pixelX) * 4;
            sumR += data[pixelIndex2] * weight;
            sumG += data[pixelIndex2 + 1] * weight;
            sumB += data[pixelIndex2 + 2] * weight;
            sumWeight += weight;
          }
        }
        if (sumWeight <= 0) continue;
        const blend = Math.max(0, Math.min(1, strength * alpha / maxAlphaSafe));
        const pixelIndex = ((position.y + row) * imageWidth + (position.x + col)) * 4;
        candidate.data[pixelIndex] = Math.round(data[pixelIndex] * (1 - blend) + sumR / sumWeight * blend);
        candidate.data[pixelIndex + 1] = Math.round(data[pixelIndex + 1] * (1 - blend) + sumG / sumWeight * blend);
        candidate.data[pixelIndex + 2] = Math.round(data[pixelIndex + 2] * (1 - blend) + sumB / sumWeight * blend);
      }
    }
    return candidate;
  }
  function expandPosition(position, imageData, pad) {
    const left = Math.max(0, position.x - pad);
    const top = Math.max(0, position.y - pad);
    const right = Math.min(imageData.width, position.x + position.width + pad);
    const bottom = Math.min(imageData.height, position.y + position.height + pad);
    return {
      x: left,
      y: top,
      width: right - left,
      height: bottom - top
    };
  }
  function measureOuterBorderLuminanceStd(imageData, position, margin = 10) {
    let sum = 0;
    let sq = 0;
    let count = 0;
    const left = Math.max(0, position.x - margin);
    const top = Math.max(0, position.y - margin);
    const right = Math.min(imageData.width, position.x + position.width + margin);
    const bottom = Math.min(imageData.height, position.y + position.height + margin);
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        const inside = x >= position.x && x < position.x + position.width && y >= position.y && y < position.y + position.height;
        if (inside) continue;
        const idx = (y * imageData.width + x) * 4;
        const lum = 0.2126 * imageData.data[idx] + 0.7152 * imageData.data[idx + 1] + 0.0722 * imageData.data[idx + 2];
        sum += lum;
        sq += lum * lum;
        count++;
      }
    }
    if (count <= 0) return Number.POSITIVE_INFINITY;
    const mean = sum / count;
    return Math.sqrt(Math.max(0, sq / count - mean * mean));
  }
  function clampChannel(value) {
    return Math.max(0, Math.min(255, Math.round(value)));
  }
  function averageStripColor(imageData, {
    xFrom,
    xTo,
    yFrom,
    yTo
  }) {
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let count = 0;
    const left = Math.max(0, xFrom);
    const right = Math.min(imageData.width - 1, xTo);
    const top = Math.max(0, yFrom);
    const bottom = Math.min(imageData.height - 1, yTo);
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const idx = (y * imageData.width + x) * 4;
        sumR += imageData.data[idx];
        sumG += imageData.data[idx + 1];
        sumB += imageData.data[idx + 2];
        count++;
      }
    }
    if (count <= 0) return [0, 0, 0];
    return [
      sumR / count,
      sumG / count,
      sumB / count
    ];
  }
  function lerpColor(left, right, t) {
    return [
      left[0] * (1 - t) + right[0] * t,
      left[1] * (1 - t) + right[1] * t,
      left[2] * (1 - t) + right[2] * t
    ];
  }
  function applyPreviewSmoothBackgroundCleanup({
    imageData,
    position
  }) {
    const expandedPosition = expandPosition(
      position,
      imageData,
      PREVIEW_BACKGROUND_CLEANUP_PAD
    );
    const candidate = cloneImageData2(imageData);
    const stripRadius = PREVIEW_BACKGROUND_CLEANUP_PRIOR_RADIUS;
    const leftBoundary = [];
    const rightBoundary = [];
    const topBoundary = [];
    const bottomBoundary = [];
    for (let row = 0; row < expandedPosition.height; row++) {
      const y = expandedPosition.y + row;
      leftBoundary.push(averageStripColor(imageData, {
        xFrom: expandedPosition.x - stripRadius,
        xTo: expandedPosition.x - 1,
        yFrom: y - 1,
        yTo: y + 1
      }));
      rightBoundary.push(averageStripColor(imageData, {
        xFrom: expandedPosition.x + expandedPosition.width,
        xTo: expandedPosition.x + expandedPosition.width + stripRadius - 1,
        yFrom: y - 1,
        yTo: y + 1
      }));
    }
    for (let col = 0; col < expandedPosition.width; col++) {
      const x = expandedPosition.x + col;
      topBoundary.push(averageStripColor(imageData, {
        xFrom: x - 1,
        xTo: x + 1,
        yFrom: expandedPosition.y - stripRadius,
        yTo: expandedPosition.y - 1
      }));
      bottomBoundary.push(averageStripColor(imageData, {
        xFrom: x - 1,
        xTo: x + 1,
        yFrom: expandedPosition.y + expandedPosition.height,
        yTo: expandedPosition.y + expandedPosition.height + stripRadius - 1
      }));
    }
    for (let row = 0; row < expandedPosition.height; row++) {
      const ty = expandedPosition.height <= 1 ? 0.5 : row / (expandedPosition.height - 1);
      for (let col = 0; col < expandedPosition.width; col++) {
        const tx = expandedPosition.width <= 1 ? 0.5 : col / (expandedPosition.width - 1);
        const horizontal = lerpColor(leftBoundary[row], rightBoundary[row], tx);
        const vertical = lerpColor(topBoundary[col], bottomBoundary[col], ty);
        const idx = ((expandedPosition.y + row) * candidate.width + expandedPosition.x + col) * 4;
        candidate.data[idx] = clampChannel((horizontal[0] + vertical[0]) * 0.5);
        candidate.data[idx + 1] = clampChannel((horizontal[1] + vertical[1]) * 0.5);
        candidate.data[idx + 2] = clampChannel((horizontal[2] + vertical[2]) * 0.5);
      }
    }
    return {
      imageData: candidate,
      expandedPosition
    };
  }
  function shouldApplyPreviewSmoothBackgroundCleanup({
    enabled = true,
    source,
    position,
    baselineSpatialScore,
    borderStd
  }) {
    return enabled === true && typeof source === "string" && source.includes("preview-anchor") && position?.width >= 24 && position?.width <= PREVIEW_BACKGROUND_CLEANUP_MAX_SIZE && baselineSpatialScore >= PREVIEW_BACKGROUND_CLEANUP_MIN_RESIDUAL && borderStd <= PREVIEW_BACKGROUND_CLEANUP_MAX_BORDER_STD;
  }
  function refineSmallPreviewAnchorCandidate({
    originalImageData,
    source,
    position,
    originalGradientScore,
    currentSpatialScore,
    currentGradientScore,
    getAlphaMap
  }) {
    if (typeof source !== "string" || !source.includes("preview-anchor") || !source.includes("edge-cleanup") || position?.width > SMALL_PREVIEW_REFINEMENT_MAX_SOURCE_SIZE || originalGradientScore > SMALL_PREVIEW_REFINEMENT_MAX_ORIGINAL_GRADIENT || currentSpatialScore < SMALL_PREVIEW_REFINEMENT_MIN_CURRENT_SPATIAL || currentGradientScore > SMALL_PREVIEW_REFINEMENT_MAX_CURRENT_GRADIENT || typeof getAlphaMap !== "function") {
      return null;
    }
    let best = null;
    const sizeCandidates = [
      position.width + 4,
      position.width + 6,
      position.width + 8
    ].filter((size) => size <= SMALL_PREVIEW_REFINEMENT_MAX_REFINED_SIZE);
    const shiftCandidates = [-8, -6, -4, -2, 0];
    const gainCandidates = ALPHA_GAIN_CANDIDATES.filter((gain) => gain < 1);
    for (const size of sizeCandidates) {
      const alphaMap = getAlphaMap(size);
      if (!alphaMap) continue;
      for (const dy of shiftCandidates) {
        for (const dx of shiftCandidates) {
          const candidatePosition = {
            x: position.x + dx,
            y: position.y + dy,
            width: size,
            height: size
          };
          if (candidatePosition.x < 0 || candidatePosition.y < 0 || candidatePosition.x + size > originalImageData.width || candidatePosition.y + size > originalImageData.height) {
            continue;
          }
          for (const alphaGain of gainCandidates) {
            const originalSpatialScore = computeRegionSpatialCorrelation({
              imageData: originalImageData,
              alphaMap,
              region: { x: candidatePosition.x, y: candidatePosition.y, size }
            });
            const originalGradientScore2 = computeRegionGradientCorrelation({
              imageData: originalImageData,
              alphaMap,
              region: { x: candidatePosition.x, y: candidatePosition.y, size }
            });
            const candidate = cloneImageData2(originalImageData);
            removeWatermark(candidate, alphaMap, candidatePosition, { alphaGain });
            const spatialScore = computeRegionSpatialCorrelation({
              imageData: candidate,
              alphaMap,
              region: { x: candidatePosition.x, y: candidatePosition.y, size }
            });
            const gradientScore = computeRegionGradientCorrelation({
              imageData: candidate,
              alphaMap,
              region: { x: candidatePosition.x, y: candidatePosition.y, size }
            });
            const absSpatialImprovement = Math.abs(currentSpatialScore) - Math.abs(spatialScore);
            const gradientImprovement = currentGradientScore - gradientScore;
            if (absSpatialImprovement < SMALL_PREVIEW_REFINEMENT_MIN_ABS_SPATIAL_IMPROVEMENT || gradientImprovement < SMALL_PREVIEW_REFINEMENT_MIN_GRADIENT_IMPROVEMENT) {
              continue;
            }
            const nearBlackRatio = calculateNearBlackRatio(candidate, candidatePosition);
            const cost = Math.abs(spatialScore) + Math.max(0, gradientScore) * 0.8 + nearBlackRatio * 2;
            if (!best || cost < best.cost) {
              best = {
                imageData: candidate,
                alphaMap,
                alphaGain,
                position: candidatePosition,
                originalSpatialScore,
                originalGradientScore: originalGradientScore2,
                spatialScore,
                gradientScore,
                nearBlackRatio,
                cost
              };
            }
          }
        }
      }
    }
    return best;
  }
  function refinePreviewResidualEdge({
    sourceImageData,
    alphaMap,
    position,
    source,
    baselineSpatialScore,
    baselineGradientScore,
    minGradientImprovement = PREVIEW_EDGE_CLEANUP_MIN_GRADIENT_IMPROVEMENT,
    maxSpatialDrift = PREVIEW_EDGE_CLEANUP_MAX_SPATIAL_DRIFT,
    allowAggressivePresets = false
  }) {
    const baselineHalo = assessAlphaBandHalo({
      imageData: sourceImageData,
      position,
      alphaMap
    });
    const baselinePositiveHalo = baselineHalo.positiveDeltaLum;
    if (!shouldRefinePreviewResidualEdge({
      source,
      position,
      baselineSpatialScore,
      baselineGradientScore,
      baselinePositiveHalo
    })) {
      return null;
    }
    const baselineNearBlackRatio = calculateNearBlackRatio(sourceImageData, position);
    const maxAllowedNearBlackRatio = Math.min(1, baselineNearBlackRatio + MAX_NEAR_BLACK_RATIO_INCREASE2);
    const resolvedMinGradientImprovement = baselineGradientScore <= PREVIEW_EDGE_CLEANUP_FINE_GRADIENT_THRESHOLD ? PREVIEW_EDGE_CLEANUP_FINE_MIN_GRADIENT_IMPROVEMENT : baselinePositiveHalo >= PREVIEW_EDGE_CLEANUP_STRONG_HALO_THRESHOLD ? PREVIEW_EDGE_CLEANUP_HALO_RELAXED_MIN_GRADIENT_IMPROVEMENT : minGradientImprovement;
    const presets = allowAggressivePresets && baselineGradientScore >= PREVIEW_EDGE_CLEANUP_STRONG_GRADIENT_THRESHOLD && Math.abs(baselineSpatialScore) <= 0.05 ? [...PREVIEW_EDGE_CLEANUP_PRESETS, ...PREVIEW_EDGE_CLEANUP_AGGRESSIVE_PRESETS] : PREVIEW_EDGE_CLEANUP_PRESETS;
    let best = null;
    for (const preset of presets) {
      const candidate = blendPreviewResidualEdge({
        sourceImageData,
        alphaMap,
        position,
        ...preset
      });
      const nearBlackRatio = calculateNearBlackRatio(candidate, position);
      if (nearBlackRatio > maxAllowedNearBlackRatio) continue;
      const spatialScore = computeRegionSpatialCorrelation({
        imageData: candidate,
        alphaMap,
        region: { x: position.x, y: position.y, size: position.width }
      });
      const gradientScore = computeRegionGradientCorrelation({
        imageData: candidate,
        alphaMap,
        region: { x: position.x, y: position.y, size: position.width }
      });
      const halo = assessAlphaBandHalo({
        imageData: candidate,
        position,
        alphaMap
      });
      const presetMinGradientImprovement = preset.minGradientImprovement ?? resolvedMinGradientImprovement;
      const presetMaxSpatialDrift = preset.maxSpatialDrift ?? maxSpatialDrift;
      const presetMaxAcceptedSpatial = preset.maxAcceptedSpatial ?? 0.22;
      const improvedGradient = gradientScore <= baselineGradientScore - presetMinGradientImprovement;
      const keptSpatial = Math.abs(spatialScore) <= Math.abs(baselineSpatialScore) + presetMaxSpatialDrift;
      const keptResidualWithinTarget = Math.abs(spatialScore) <= presetMaxAcceptedSpatial;
      const candidatePositiveHalo = halo.positiveDeltaLum;
      const improvedHalo = baselinePositiveHalo < PREVIEW_EDGE_CLEANUP_STRONG_HALO_THRESHOLD || candidatePositiveHalo <= baselinePositiveHalo - PREVIEW_EDGE_CLEANUP_MIN_HALO_REDUCTION;
      if (!improvedGradient || !keptSpatial || !keptResidualWithinTarget || !improvedHalo) continue;
      const cost = Math.abs(spatialScore) * 0.6 + Math.max(0, gradientScore) + candidatePositiveHalo * PREVIEW_EDGE_CLEANUP_HALO_WEIGHT;
      if (!best || cost < best.cost) {
        best = {
          imageData: candidate,
          spatialScore,
          gradientScore,
          halo,
          cost
        };
      }
    }
    return best;
  }
  function processWatermarkImageData(imageData, options = {}) {
    const totalStartedAt = nowMs();
    const debugTimingsEnabled = options.debugTimings === true;
    const debugTimings = debugTimingsEnabled ? {} : null;
    const adaptiveMode = options.adaptiveMode || "auto";
    const allowAdaptiveSearch = adaptiveMode !== "never" && adaptiveMode !== "off";
    const originalImageData = cloneImageData2(imageData);
    const { alpha48, alpha96 } = options;
    const alphaGainCandidates = ALPHA_GAIN_CANDIDATES;
    const alphaPriorityGains = STANDARD_ALPHA_PRIORITY_GAINS;
    if (!alpha48 || !alpha96) {
      throw new Error("processWatermarkImageData requires alpha48 and alpha96");
    }
    const defaultConfig = detectWatermarkConfig(originalImageData.width, originalImageData.height);
    const resolvedConfig = resolveInitialStandardConfig({
      imageData: originalImageData,
      defaultConfig,
      alpha48,
      alpha96
    });
    let config = resolvedConfig;
    let position = calculateWatermarkPosition(originalImageData.width, originalImageData.height, config);
    let alphaMap = config.logoSize === 96 ? alpha96 : alpha48;
    let source = "standard";
    let adaptiveConfidence = null;
    let alphaGain = 1;
    let subpixelShift = null;
    let templateWarp = null;
    let decisionTier = null;
    let passCount = 0;
    let attemptedPassCount = 0;
    let passStopReason = null;
    let passes = null;
    const alphaAdjustmentStages = [];
    const recordAlphaAdjustmentStage = ({
      stage,
      fromAlphaGain,
      toAlphaGain,
      beforeSpatialScore,
      beforeGradientScore,
      afterSpatialScore,
      afterGradientScore,
      suppressionGain: stageSuppressionGain = null,
      cost = null
    }) => {
      if (!stage || !Number.isFinite(fromAlphaGain) || !Number.isFinite(toAlphaGain)) return;
      if (Math.abs(fromAlphaGain - toAlphaGain) < 1e-4) return;
      alphaAdjustmentStages.push({
        stage,
        fromAlphaGain,
        toAlphaGain,
        beforeSpatialScore: Number.isFinite(beforeSpatialScore) ? beforeSpatialScore : null,
        beforeGradientScore: Number.isFinite(beforeGradientScore) ? beforeGradientScore : null,
        afterSpatialScore: Number.isFinite(afterSpatialScore) ? afterSpatialScore : null,
        afterGradientScore: Number.isFinite(afterGradientScore) ? afterGradientScore : null,
        suppressionGain: Number.isFinite(stageSuppressionGain) ? stageSuppressionGain : null,
        cost: Number.isFinite(cost) ? cost : null
      });
    };
    const initialSelectionStartedAt = nowMs();
    const initialSelection = selectInitialCandidate({
      originalImageData,
      config,
      position,
      alpha48,
      alpha96,
      alpha96Variants: options.alpha96Variants ?? null,
      getAlphaMap: options.getAlphaMap,
      allowAdaptiveSearch,
      allowAutomaticSearch: false,
      alphaGainCandidates,
      alphaPriorityGains
    });
    if (debugTimingsEnabled) {
      debugTimings.initialSelectionMs = nowMs() - initialSelectionStartedAt;
    }
    if (!initialSelection.selectedTrial) {
      if (debugTimingsEnabled) {
        debugTimings.totalMs = nowMs() - totalStartedAt;
      }
      return {
        imageData: originalImageData,
        meta: createWatermarkMeta({
          adaptiveConfidence: initialSelection.adaptiveConfidence,
          originalSpatialScore: initialSelection.standardSpatialScore,
          originalGradientScore: initialSelection.standardGradientScore,
          processedSpatialScore: initialSelection.standardSpatialScore,
          processedGradientScore: initialSelection.standardGradientScore,
          suppressionGain: 0,
          alphaGain: 1,
          source: "skipped",
          decisionTier: initialSelection.decisionTier ?? "insufficient",
          applied: false,
          skipReason: "no-watermark-detected",
          selectionDebug: null
        }),
        debugTimings
      };
    }
    position = initialSelection.position;
    alphaMap = initialSelection.alphaMap;
    config = initialSelection.config;
    source = initialSelection.source;
    adaptiveConfidence = initialSelection.adaptiveConfidence;
    templateWarp = initialSelection.templateWarp;
    alphaGain = initialSelection.alphaGain;
    decisionTier = initialSelection.decisionTier;
    const selectedTrial = initialSelection.selectedTrial;
    const usePreviewAnchorFastCleanup = shouldUsePreviewAnchorFastCleanup(selectedTrial, position);
    let finalImageData = selectedTrial.imageData;
    let originalSpatialScore = selectedTrial.originalSpatialScore;
    let originalGradientScore = selectedTrial.originalGradientScore;
    const firstPassMetricsStartedAt = nowMs();
    const firstPassSpatialScore = computeRegionSpatialCorrelation({
      imageData: finalImageData,
      alphaMap,
      region: { x: position.x, y: position.y, size: position.width }
    });
    const firstPassGradientScore = computeRegionGradientCorrelation({
      imageData: finalImageData,
      alphaMap,
      region: { x: position.x, y: position.y, size: position.width }
    });
    const firstPassNearBlackRatio = calculateNearBlackRatio(finalImageData, position);
    const firstPassRecord = {
      index: 1,
      beforeSpatialScore: originalSpatialScore,
      beforeGradientScore: originalGradientScore,
      afterSpatialScore: firstPassSpatialScore,
      afterGradientScore: firstPassGradientScore,
      improvement: Math.abs(originalSpatialScore) - Math.abs(firstPassSpatialScore),
      gradientDelta: firstPassGradientScore - originalGradientScore,
      nearBlackRatio: firstPassNearBlackRatio
    };
    if (debugTimingsEnabled) {
      debugTimings.firstPassMetricsMs = nowMs() - firstPassMetricsStartedAt;
    }
    const firstPassClearedResidual = shouldStopAfterFirstPass({
      originalSpatialScore,
      originalGradientScore,
      firstPassSpatialScore,
      firstPassGradientScore
    });
    if (debugTimingsEnabled) {
      debugTimings.extraPassMs = 0;
    }
    passCount = 1;
    attemptedPassCount = 1;
    passStopReason = firstPassClearedResidual ? "residual-low" : "single-pass";
    passes = [firstPassRecord];
    const finalMetricsStartedAt = nowMs();
    const processedSpatialScore = computeRegionSpatialCorrelation({
      imageData: finalImageData,
      alphaMap,
      region: {
        x: position.x,
        y: position.y,
        size: position.width
      }
    });
    const processedGradientScore = computeRegionGradientCorrelation({
      imageData: finalImageData,
      alphaMap,
      region: {
        x: position.x,
        y: position.y,
        size: position.width
      }
    });
    if (debugTimingsEnabled) {
      debugTimings.finalMetricsMs = nowMs() - finalMetricsStartedAt;
    }
    let finalProcessedSpatialScore = processedSpatialScore;
    let finalProcessedGradientScore = processedGradientScore;
    let suppressionGain = originalSpatialScore - finalProcessedSpatialScore;
    const recalibrationStartedAt = nowMs();
    if (shouldRecalibrateAlphaStrength({
      originalScore: originalSpatialScore,
      processedScore: finalProcessedSpatialScore,
      suppressionGain
    })) {
      const originalNearBlackRatio = calculateNearBlackRatio(finalImageData, position);
      const recalibrated = recalibrateAlphaStrength({
        sourceImageData: finalImageData,
        alphaMap,
        position,
        originalSpatialScore,
        processedSpatialScore: finalProcessedSpatialScore,
        originalNearBlackRatio
      });
      if (recalibrated) {
        const beforeAlphaGain = alphaGain;
        const beforeSpatialScore = finalProcessedSpatialScore;
        const beforeGradientScore = finalProcessedGradientScore;
        const recalibratedGradientScore = computeRegionGradientCorrelation({
          imageData: recalibrated.imageData,
          alphaMap,
          region: {
            x: position.x,
            y: position.y,
            size: position.width
          }
        });
        recordAlphaAdjustmentStage({
          stage: "recalibration",
          fromAlphaGain: beforeAlphaGain,
          toAlphaGain: recalibrated.alphaGain,
          beforeSpatialScore,
          beforeGradientScore,
          afterSpatialScore: recalibrated.processedSpatialScore,
          afterGradientScore: recalibratedGradientScore,
          suppressionGain: recalibrated.suppressionGain
        });
        finalImageData = recalibrated.imageData;
        alphaGain = recalibrated.alphaGain;
        finalProcessedSpatialScore = recalibrated.processedSpatialScore;
        finalProcessedGradientScore = recalibratedGradientScore;
        suppressionGain = recalibrated.suppressionGain;
        source = source === "adaptive" ? "adaptive+gain" : `${source}+gain`;
      }
    }
    if (debugTimingsEnabled) {
      debugTimings.recalibrationMs = nowMs() - recalibrationStartedAt;
    }
    const overSubtractionStartedAt = nowMs();
    const overSubtractionRecalibrated = recalibrateOverSubtractedAlpha({
      originalImageData,
      alphaMap,
      position,
      currentSpatialScore: finalProcessedSpatialScore,
      currentGradientScore: finalProcessedGradientScore,
      currentAlphaGain: alphaGain,
      originalSpatialScore,
      originalNearBlackRatio: calculateNearBlackRatio(originalImageData, position)
    });
    if (overSubtractionRecalibrated) {
      recordAlphaAdjustmentStage({
        stage: "over-subtraction-recalibration",
        fromAlphaGain: alphaGain,
        toAlphaGain: overSubtractionRecalibrated.alphaGain,
        beforeSpatialScore: finalProcessedSpatialScore,
        beforeGradientScore: finalProcessedGradientScore,
        afterSpatialScore: overSubtractionRecalibrated.spatialScore,
        afterGradientScore: overSubtractionRecalibrated.gradientScore,
        suppressionGain: overSubtractionRecalibrated.suppressionGain,
        cost: overSubtractionRecalibrated.cost
      });
      finalImageData = overSubtractionRecalibrated.imageData;
      alphaGain = overSubtractionRecalibrated.alphaGain;
      finalProcessedSpatialScore = overSubtractionRecalibrated.spatialScore;
      finalProcessedGradientScore = overSubtractionRecalibrated.gradientScore;
      suppressionGain = overSubtractionRecalibrated.suppressionGain;
      source = source.includes("+gain") ? source : `${source}+gain`;
    }
    if (debugTimingsEnabled) {
      debugTimings.overSubtractionRecalibrationMs = nowMs() - overSubtractionStartedAt;
    }
    const darkCatalogFineTuneStartedAt = nowMs();
    const darkCatalogFineTune = fineTuneDarkCatalogAlpha({
      originalImageData,
      alphaMap,
      position,
      source,
      currentSpatialScore: finalProcessedSpatialScore,
      currentGradientScore: finalProcessedGradientScore,
      currentAlphaGain: alphaGain,
      originalSpatialScore,
      originalGradientScore,
      originalNearBlackRatio: calculateNearBlackRatio(originalImageData, position)
    });
    if (darkCatalogFineTune) {
      recordAlphaAdjustmentStage({
        stage: "dark-catalog-fine-alpha",
        fromAlphaGain: alphaGain,
        toAlphaGain: darkCatalogFineTune.alphaGain,
        beforeSpatialScore: finalProcessedSpatialScore,
        beforeGradientScore: finalProcessedGradientScore,
        afterSpatialScore: darkCatalogFineTune.spatialScore,
        afterGradientScore: darkCatalogFineTune.gradientScore,
        suppressionGain: darkCatalogFineTune.suppressionGain,
        cost: darkCatalogFineTune.cost
      });
      finalImageData = darkCatalogFineTune.imageData;
      alphaGain = darkCatalogFineTune.alphaGain;
      finalProcessedSpatialScore = darkCatalogFineTune.spatialScore;
      finalProcessedGradientScore = darkCatalogFineTune.gradientScore;
      suppressionGain = darkCatalogFineTune.suppressionGain;
      source = source.includes("+fine-alpha") ? source : `${source}+fine-alpha`;
    }
    if (debugTimingsEnabled) {
      debugTimings.darkCatalogFineTuneMs = nowMs() - darkCatalogFineTuneStartedAt;
    }
    const weakAlphaFineTuneStartedAt = nowMs();
    const weakAlphaFineTune = fineTuneWeakPositiveResidualAlpha({
      originalImageData,
      alphaMap,
      position,
      currentSpatialScore: finalProcessedSpatialScore,
      currentGradientScore: finalProcessedGradientScore,
      currentAlphaGain: alphaGain,
      originalSpatialScore,
      originalNearBlackRatio: calculateNearBlackRatio(originalImageData, position)
    });
    if (weakAlphaFineTune) {
      recordAlphaAdjustmentStage({
        stage: "weak-positive-residual-fine-alpha",
        fromAlphaGain: alphaGain,
        toAlphaGain: weakAlphaFineTune.alphaGain,
        beforeSpatialScore: finalProcessedSpatialScore,
        beforeGradientScore: finalProcessedGradientScore,
        afterSpatialScore: weakAlphaFineTune.spatialScore,
        afterGradientScore: weakAlphaFineTune.gradientScore,
        suppressionGain: weakAlphaFineTune.suppressionGain,
        cost: weakAlphaFineTune.cost
      });
      finalImageData = weakAlphaFineTune.imageData;
      alphaGain = weakAlphaFineTune.alphaGain;
      finalProcessedSpatialScore = weakAlphaFineTune.spatialScore;
      finalProcessedGradientScore = weakAlphaFineTune.gradientScore;
      suppressionGain = weakAlphaFineTune.suppressionGain;
      source = source.includes("+fine-alpha") ? source : `${source}+fine-alpha`;
    }
    if (debugTimingsEnabled) {
      debugTimings.weakAlphaFineTuneMs = nowMs() - weakAlphaFineTuneStartedAt;
    }
    const previewBackgroundCleanupStartedAt = nowMs();
    const previewBackgroundBorderStd = ENABLE_VISUAL_POST_PROCESSING ? measureOuterBorderLuminanceStd(finalImageData, position) : 0;
    if (shouldApplyPreviewSmoothBackgroundCleanup({
      enabled: ENABLE_VISUAL_POST_PROCESSING,
      source,
      position,
      baselineSpatialScore: finalProcessedSpatialScore,
      borderStd: previewBackgroundBorderStd
    })) {
      const cleaned = applyPreviewSmoothBackgroundCleanup({
        imageData: finalImageData,
        position
      });
      const cleanedSpatialScore = computeRegionSpatialCorrelation({
        imageData: cleaned.imageData,
        alphaMap,
        region: {
          x: position.x,
          y: position.y,
          size: position.width
        }
      });
      const cleanedGradientScore = computeRegionGradientCorrelation({
        imageData: cleaned.imageData,
        alphaMap,
        region: {
          x: position.x,
          y: position.y,
          size: position.width
        }
      });
      const cleanedNearBlackRatio = calculateNearBlackRatio(cleaned.imageData, position);
      const currentNearBlackRatio = calculateNearBlackRatio(finalImageData, position);
      if (Math.abs(cleanedSpatialScore) <= Math.abs(finalProcessedSpatialScore) && cleanedNearBlackRatio <= currentNearBlackRatio + MAX_NEAR_BLACK_RATIO_INCREASE2) {
        finalImageData = cleaned.imageData;
        finalProcessedSpatialScore = cleanedSpatialScore;
        finalProcessedGradientScore = cleanedGradientScore;
        suppressionGain = originalSpatialScore - finalProcessedSpatialScore;
        source = `${source}+background-cleanup`;
      }
    }
    if (debugTimingsEnabled) {
      debugTimings.previewBackgroundCleanupMs = nowMs() - previewBackgroundCleanupStartedAt;
    }
    let previewEdgeCleanupElapsedMs = 0;
    const applyPreviewEdgeCleanup = () => {
      const previewEdgeStartedAt = nowMs();
      const previewEdgeRefined = refinePreviewResidualEdge({
        sourceImageData: finalImageData,
        alphaMap,
        position,
        source,
        baselineSpatialScore: finalProcessedSpatialScore,
        baselineGradientScore: finalProcessedGradientScore,
        allowAggressivePresets: usePreviewAnchorFastCleanup
      });
      previewEdgeCleanupElapsedMs += nowMs() - previewEdgeStartedAt;
      if (!previewEdgeRefined) {
        return false;
      }
      finalImageData = previewEdgeRefined.imageData;
      finalProcessedSpatialScore = previewEdgeRefined.spatialScore;
      finalProcessedGradientScore = previewEdgeRefined.gradientScore;
      suppressionGain = originalSpatialScore - finalProcessedSpatialScore;
      source = `${source}+edge-cleanup`;
      return true;
    };
    const subpixelStartedAt = nowMs();
    if (ENABLE_VISUAL_POST_PROCESSING && !usePreviewAnchorFastCleanup && finalProcessedSpatialScore <= 0.3 && finalProcessedGradientScore >= OUTLINE_REFINEMENT_THRESHOLD) {
      const originalNearBlackRatio = calculateNearBlackRatio(finalImageData, position);
      const baselineShift = templateWarp ?? { dx: 0, dy: 0, scale: 1 };
      const refined = refineSubpixelOutline({
        sourceImageData: finalImageData,
        alphaMap,
        position,
        alphaGain,
        originalNearBlackRatio,
        baselineSpatialScore: finalProcessedSpatialScore,
        baselineGradientScore: finalProcessedGradientScore,
        baselineShift,
        minGain: OUTLINE_REFINEMENT_MIN_GAIN,
        shiftCandidates: SUBPIXEL_REFINE_SHIFTS,
        scaleCandidates: SUBPIXEL_REFINE_SCALES,
        minGradientImprovement: 0.04,
        maxSpatialDrift: 0.08
      });
      if (refined) {
        recordAlphaAdjustmentStage({
          stage: "subpixel-outline-refinement",
          fromAlphaGain: alphaGain,
          toAlphaGain: refined.alphaGain,
          beforeSpatialScore: finalProcessedSpatialScore,
          beforeGradientScore: finalProcessedGradientScore,
          afterSpatialScore: refined.spatialScore,
          afterGradientScore: refined.gradientScore,
          cost: refined.cost
        });
        finalImageData = refined.imageData;
        alphaMap = refined.alphaMap;
        alphaGain = refined.alphaGain;
        finalProcessedSpatialScore = refined.spatialScore;
        finalProcessedGradientScore = refined.gradientScore;
        suppressionGain = originalSpatialScore - finalProcessedSpatialScore;
        source = `${source}+subpixel`;
        subpixelShift = refined.shift;
      }
    }
    if (debugTimingsEnabled) {
      debugTimings.subpixelRefinementMs = nowMs() - subpixelStartedAt;
    }
    let previewEdgeCleanupPassCount = 0;
    while (ENABLE_VISUAL_POST_PROCESSING && previewEdgeCleanupPassCount < PREVIEW_EDGE_CLEANUP_MAX_APPLIED_PASSES) {
      if (!applyPreviewEdgeCleanup()) {
        break;
      }
      previewEdgeCleanupPassCount++;
    }
    const smallPreviewRefinementStartedAt = nowMs();
    const smallPreviewRefined = ENABLE_VISUAL_POST_PROCESSING ? refineSmallPreviewAnchorCandidate({
      originalImageData,
      source,
      position,
      originalGradientScore,
      currentSpatialScore: finalProcessedSpatialScore,
      currentGradientScore: finalProcessedGradientScore,
      getAlphaMap: options.getAlphaMap
    }) : null;
    if (smallPreviewRefined) {
      recordAlphaAdjustmentStage({
        stage: "small-preview-refinement",
        fromAlphaGain: alphaGain,
        toAlphaGain: smallPreviewRefined.alphaGain,
        beforeSpatialScore: finalProcessedSpatialScore,
        beforeGradientScore: finalProcessedGradientScore,
        afterSpatialScore: smallPreviewRefined.spatialScore,
        afterGradientScore: smallPreviewRefined.gradientScore,
        suppressionGain: smallPreviewRefined.suppressionGain,
        cost: smallPreviewRefined.cost
      });
      finalImageData = smallPreviewRefined.imageData;
      alphaMap = smallPreviewRefined.alphaMap;
      position = smallPreviewRefined.position;
      config = {
        logoSize: position.width,
        marginRight: originalImageData.width - position.x - position.width,
        marginBottom: originalImageData.height - position.y - position.height
      };
      alphaGain = smallPreviewRefined.alphaGain;
      originalSpatialScore = smallPreviewRefined.originalSpatialScore;
      originalGradientScore = smallPreviewRefined.originalGradientScore;
      finalProcessedSpatialScore = smallPreviewRefined.spatialScore;
      finalProcessedGradientScore = smallPreviewRefined.gradientScore;
      suppressionGain = originalSpatialScore - finalProcessedSpatialScore;
      source = `${source}+small-preview-refine`;
    }
    if (debugTimingsEnabled) {
      debugTimings.previewEdgeCleanupMs = previewEdgeCleanupElapsedMs;
      debugTimings.smallPreviewRefinementMs = nowMs() - smallPreviewRefinementStartedAt;
      debugTimings.totalMs = nowMs() - totalStartedAt;
    }
    return {
      imageData: finalImageData,
      meta: createWatermarkMeta({
        position,
        config,
        adaptiveConfidence,
        originalSpatialScore,
        originalGradientScore,
        processedSpatialScore: finalProcessedSpatialScore,
        processedGradientScore: finalProcessedGradientScore,
        suppressionGain,
        templateWarp,
        alphaGain,
        passCount,
        attemptedPassCount,
        passStopReason,
        passes,
        source,
        decisionTier,
        applied: true,
        subpixelShift,
        alphaAdjustmentStages,
        selectionDebug: createSelectionDebugSummary({
          selectedTrial,
          selectionSource: initialSelection.source,
          initialConfig: resolvedConfig,
          initialPosition: calculateWatermarkPosition(
            originalImageData.width,
            originalImageData.height,
            resolvedConfig
          )
        })
      }),
      debugTimings
    };
  }

  // src/core/watermarkEngine.js
  function createRuntimeCanvas(width, height) {
    if (typeof OffscreenCanvas !== "undefined") {
      return new OffscreenCanvas(width, height);
    }
    if (typeof document !== "undefined") {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      return canvas;
    }
    throw new Error("Canvas runtime not available");
  }
  function getCanvasContext2D(canvas) {
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("Failed to get 2D canvas context");
    }
    return ctx;
  }
  var WatermarkEngine = class _WatermarkEngine {
    constructor() {
      this.alphaMaps = {};
    }
    static async create() {
      return new _WatermarkEngine();
    }
    /**
     * Get alpha map from background captured image based on watermark size
     * @param {number} size - Watermark size (48 or 96)
     * @returns {Promise<Float32Array>} Alpha map
     */
    async getAlphaMap(size) {
      if (size === "96-20260520") {
        if (this.alphaMaps[size]) return this.alphaMaps[size];
        const alphaMap2 = getEmbeddedAlphaMap(size);
        if (!alphaMap2) {
          throw new Error(`Missing embedded alpha map for size ${size}`);
        }
        this.alphaMaps[size] = alphaMap2;
        return alphaMap2;
      }
      if (size !== 48 && size !== 96) {
        if (this.alphaMaps[size]) return this.alphaMaps[size];
        const alpha96 = await this.getAlphaMap(96);
        const interpolated = interpolateAlphaMap(alpha96, 96, size);
        this.alphaMaps[size] = interpolated;
        return interpolated;
      }
      if (this.alphaMaps[size]) {
        return this.alphaMaps[size];
      }
      const alphaMap = getEmbeddedAlphaMap(size);
      if (!alphaMap) {
        throw new Error(`Missing embedded alpha map for size ${size}`);
      }
      this.alphaMaps[size] = alphaMap;
      return alphaMap;
    }
    /**
     * Remove watermark from image based on watermark size
     * @param {HTMLImageElement|HTMLCanvasElement} image - Input image
     * @returns {Promise<HTMLCanvasElement>} Processed canvas
     */
    async removeWatermarkFromImage(image, options = {}) {
      const now = () => {
        if (typeof globalThis.performance?.now === "function") {
          return globalThis.performance.now();
        }
        return Date.now();
      };
      const canvas = createRuntimeCanvas(image.width, image.height);
      const ctx = getCanvasContext2D(canvas);
      const drawStartedAt = now();
      ctx.drawImage(image, 0, 0);
      const drawMs = now() - drawStartedAt;
      const readStartedAt = now();
      const originalImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const getImageDataMs = now() - readStartedAt;
      const alpha48 = await this.getAlphaMap(48);
      const alpha96 = await this.getAlphaMap(96);
      const alpha96NewMargin = await this.getAlphaMap("96-20260520");
      const processingStartedAt = now();
      const result = processWatermarkImageData(originalImageData, {
        alpha48,
        alpha96,
        alpha96Variants: {
          "20260520": alpha96NewMargin
        },
        adaptiveMode: options.adaptiveMode,
        debugTimings: options.debugTimings === true,
        getAlphaMap: (size) => this.alphaMaps[size] || interpolateAlphaMap(alpha96, 96, size)
      });
      const processWatermarkImageDataMs = now() - processingStartedAt;
      const writeStartedAt = now();
      ctx.putImageData(result.imageData, 0, 0);
      const putImageDataMs = now() - writeStartedAt;
      canvas.__watermarkMeta = result.meta;
      canvas.__watermarkTiming = {
        drawMs,
        getImageDataMs,
        processWatermarkImageDataMs,
        putImageDataMs,
        processor: result.debugTimings ?? null
      };
      return canvas;
    }
    /**
     * Get watermark information (for display)
     * @param {number} imageWidth - Image width
     * @param {number} imageHeight - Image height
     * @returns {Object} Watermark information {size, position, config}
     */
    getWatermarkInfo(imageWidth, imageHeight) {
      const config = detectWatermarkConfig(imageWidth, imageHeight);
      const position = calculateWatermarkPosition(imageWidth, imageHeight, config);
      return {
        size: config.logoSize,
        position,
        config
      };
    }
  };

  // src/shared/imageProcessing.js
  function loadImageFromObjectUrl(objectUrl) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Failed to decode Gemini image blob"));
      image.src = objectUrl;
    });
  }
  async function loadImageElementFromBlob(blob) {
    const objectUrl = URL.createObjectURL(blob);
    try {
      return await loadImageFromObjectUrl(objectUrl);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }
  async function loadRenderableFromBlobFallback(blob, originalError) {
    if (typeof createImageBitmap !== "function") {
      throw originalError;
    }
    try {
      return await createImageBitmap(blob);
    } catch {
      throw originalError;
    }
  }
  async function loadImageFromBlob(blob) {
    try {
      return await loadImageElementFromBlob(blob);
    } catch (error) {
      return await loadRenderableFromBlobFallback(blob, error);
    }
  }
  function withProcessorPath(meta, processorPath) {
    const normalizedMeta = meta && typeof meta === "object" ? { ...meta } : null;
    if (processorPath != null) {
      return {
        ...normalizedMeta || {},
        processorPath
      };
    }
    return normalizedMeta;
  }
  function normalizeProcessorResult(result, processorPath = "main-thread") {
    return {
      processedBlob: result?.processedBlob || null,
      processedMeta: withProcessorPath(result?.processedMeta || null, processorPath)
    };
  }
  function normalizeProcessingOptions(options = {}) {
    const { maxPasses: _ignoredMaxPasses, ...normalizedOptions } = options && typeof options === "object" ? options : {};
    return {
      adaptiveMode: "always",
      ...normalizedOptions
    };
  }
  function createCachedEngineGetter({
    createEngine = () => WatermarkEngine.create()
  } = {}) {
    let enginePromise = null;
    return async function getEngine() {
      if (!enginePromise) {
        enginePromise = Promise.resolve(createEngine()).catch((error) => {
          enginePromise = null;
          throw error;
        });
      }
      return enginePromise;
    };
  }
  function createCachedCanvasProcessor({
    createEngine = () => WatermarkEngine.create(),
    getEngine = null
  } = {}) {
    const resolveEngine = typeof getEngine === "function" ? getEngine : createCachedEngineGetter({ createEngine });
    return async function processRenderableToCanvas(image, options = {}) {
      const engine = await resolveEngine();
      const normalizedOptions = normalizeProcessingOptions(options);
      return engine.removeWatermarkFromImage(image, normalizedOptions);
    };
  }
  function createCachedImageProcessor({
    createEngine = () => WatermarkEngine.create(),
    encodeCanvas = canvasToBlob,
    processorPath = "main-thread"
  } = {}) {
    const processRenderableToCanvas = createCachedCanvasProcessor({ createEngine });
    return async function processRenderable(image, options = {}) {
      const canvas = await processRenderableToCanvas(image, options);
      return {
        processedBlob: await encodeCanvas(canvas),
        processedMeta: withProcessorPath(canvas.__watermarkMeta || null, processorPath)
      };
    };
  }
  function createMainThreadBlobProcessor({
    loadRenderable = loadImageFromBlob,
    processRenderable = createCachedImageProcessor()
  } = {}) {
    return async function processBlobOnMainThread(blob, options = {}) {
      const image = await loadRenderable(blob);
      return processRenderable(image, options);
    };
  }
  function createSharedBlobProcessor({
    processMainThread = createMainThreadBlobProcessor(),
    getWorkerProcessor = null,
    onWorkerError = null
  } = {}) {
    return async function processWithBestPath(blob, options = { adaptiveMode: "always" }) {
      const normalizedOptions = normalizeProcessingOptions(options);
      const processWorker = typeof getWorkerProcessor === "function" ? getWorkerProcessor() : null;
      if (typeof processWorker === "function") {
        try {
          return await processWorker(blob, normalizedOptions);
        } catch (error) {
          onWorkerError?.(error);
        }
      }
      return normalizeProcessorResult(
        await processMainThread(blob, normalizedOptions),
        "main-thread"
      );
    };
  }
  var processWatermarkBlobOnMainThread = createMainThreadBlobProcessor();
  var processWatermarkBlobWithBestPath = createSharedBlobProcessor();
  async function processWatermarkBlob(blob, options = { adaptiveMode: "always" }) {
    return processWatermarkBlobWithBestPath(blob, options);
  }
  async function removeWatermarkFromBlob(blob, options = { adaptiveMode: "always" }) {
    const result = await processWatermarkBlob(blob, options);
    return result.processedBlob;
  }

  // src/shared/pageImageReplacement.js
  var PAGE_IMAGE_STATE_KEY = "gwrPageImageState";
  var PAGE_IMAGE_SOURCE_KEY = "gwrPageImageSource";
  var PAGE_IMAGE_OBJECT_URL_KEY = "gwrWatermarkObjectUrl";
  var PROCESSING_OVERLAY_DATA_KEY = "gwrProcessingOverlay";
  var PROCESSING_VISUAL_DATA_KEY = "gwrProcessingVisual";
  var PREVIEW_OVERLAY_DATA_KEY = "gwrPreviewImage";
  var PAGE_IMAGE_RESPONSE_ID_KEY = "gwrResponseId";
  var PAGE_IMAGE_DRAFT_ID_KEY = "gwrDraftId";
  var PAGE_IMAGE_CONVERSATION_ID_KEY = "gwrConversationId";
  var OBSERVED_ATTRIBUTES = ["src", "srcset", "data-gwr-source-url"];
  var PAGE_FETCH_REQUEST = "gwr:page-fetch-request";
  var PAGE_FETCH_RESPONSE = "gwr:page-fetch-response";
  var PROCESSING_OVERLAY_FADE_MS = 180;
  var PREVIEW_IMAGE_RENDER_RETRY_MS = 1500;
  var RECENT_SOURCE_HINT_TTL_MS = 5e3;
  var MIN_VISIBLE_CAPTURE_EDGE = 32;
  var MIN_VISIBLE_CAPTURE_AREA = MIN_VISIBLE_CAPTURE_EDGE * MIN_VISIBLE_CAPTURE_EDGE;
  var GEMINI_FULLSCREEN_CONTAINER_SELECTOR2 = 'expansion-dialog,[role="dialog"],.image-expansion-dialog-panel,.cdk-overlay-pane';
  var processingOverlayState = /* @__PURE__ */ new WeakMap();
  var previewOverlayState = /* @__PURE__ */ new WeakMap();
  var originalAssetUrlRegistry = /* @__PURE__ */ new Map();
  var previewProcessedResultRegistry = /* @__PURE__ */ new Map();
  var MAX_REMEMBERED_PREVIEW_RESULT_REGISTRY_SIZE = 32;
  function appendLog(onLog, type, payload = {}) {
    if (typeof onLog === "function") {
      onLog(type, payload);
    }
  }
  function isBlobPageImageSource(sourceUrl = "") {
    return typeof sourceUrl === "string" && sourceUrl.startsWith("blob:");
  }
  function isDataPageImageSource(sourceUrl = "") {
    return typeof sourceUrl === "string" && sourceUrl.startsWith("data:");
  }
  function hasExplicitBoundSourceUrl(imageElement, sourceUrl = "") {
    const explicitSourceUrl = typeof imageElement?.dataset?.gwrSourceUrl === "string" ? imageElement.dataset.gwrSourceUrl.trim() : "";
    const normalizedSourceUrl = typeof sourceUrl === "string" ? sourceUrl.trim() : "";
    return Boolean(explicitSourceUrl && normalizedSourceUrl && explicitSourceUrl === normalizedSourceUrl);
  }
  function shouldTreatPageImageSourceAsPreview(imageElement, sourceUrl = "") {
    if (isBlobPageImageSource(sourceUrl)) {
      return true;
    }
    if (!isGeminiDisplayPreviewAssetUrl(sourceUrl)) {
      return false;
    }
    return !hasExplicitBoundSourceUrl(imageElement, sourceUrl);
  }
  function getComparableImageSize(imageElement) {
    const width = Number(imageElement?.naturalWidth) || Number(imageElement?.clientWidth) || Number(imageElement?.width) || 0;
    const height = Number(imageElement?.naturalHeight) || Number(imageElement?.clientHeight) || Number(imageElement?.height) || 0;
    if (width <= 0 || height <= 0) {
      return null;
    }
    return { width, height };
  }
  function readAssetIdsFromImageDataset(imageElement) {
    if (!imageElement?.dataset) {
      return null;
    }
    const responseId = typeof imageElement.dataset[PAGE_IMAGE_RESPONSE_ID_KEY] === "string" ? imageElement.dataset[PAGE_IMAGE_RESPONSE_ID_KEY].trim() : "";
    const draftId = typeof imageElement.dataset[PAGE_IMAGE_DRAFT_ID_KEY] === "string" ? imageElement.dataset[PAGE_IMAGE_DRAFT_ID_KEY].trim() : "";
    const conversationId = typeof imageElement.dataset[PAGE_IMAGE_CONVERSATION_ID_KEY] === "string" ? imageElement.dataset[PAGE_IMAGE_CONVERSATION_ID_KEY].trim() : "";
    if (!responseId && !draftId && !conversationId) {
      return null;
    }
    return {
      responseId: responseId || null,
      draftId: draftId || null,
      conversationId: conversationId || null
    };
  }
  function resolveImageSessionSurfaceType(imageElement) {
    if (typeof imageElement?.closest === "function") {
      if (imageElement.closest(GEMINI_FULLSCREEN_CONTAINER_SELECTOR2)) {
        return "fullscreen";
      }
    }
    return "preview";
  }
  function getAspectRatioDelta(left, right) {
    if (!left || !right) return 0;
    return Math.abs(left.width / left.height - right.width / right.height);
  }
  function getRenderableComparableSize(renderable) {
    const width = Number(renderable?.naturalWidth) || Number(renderable?.width) || 0;
    const height = Number(renderable?.naturalHeight) || Number(renderable?.height) || 0;
    if (width <= 0 || height <= 0) {
      return null;
    }
    return { width, height };
  }
  function shouldRejectPreviewOriginalBlobByAspectRatio(renderable, imageElement, {
    maxAspectRatioDelta = 0.02
  } = {}) {
    const renderableSize = getRenderableComparableSize(renderable);
    const previewSize = getComparableImageSize(imageElement);
    if (!renderableSize || !previewSize) {
      return false;
    }
    return getAspectRatioDelta(renderableSize, previewSize) > maxAspectRatioDelta;
  }
  function hasAnyAssetIds(assetIds = null) {
    return Boolean(assetIds?.responseId || assetIds?.draftId || assetIds?.conversationId);
  }
  function buildRecentImageSourceHint(imageElement, {
    now = Date.now(),
    resolveSourceUrl = resolveCandidateImageUrl,
    resolveAssetIds = extractGeminiImageAssetIds
  } = {}) {
    const assetIds = typeof resolveAssetIds === "function" ? resolveAssetIds(imageElement) : null;
    const sourceUrl = typeof resolveSourceUrl === "function" ? String(resolveSourceUrl(imageElement) || "").trim() : "";
    const hasUsableSourceUrl = Boolean(sourceUrl) && !isBlobPageImageSource(sourceUrl) && !isDataPageImageSource(sourceUrl);
    if (!hasUsableSourceUrl && !hasAnyAssetIds(assetIds)) {
      return null;
    }
    return {
      sourceUrl: hasUsableSourceUrl ? sourceUrl : "",
      createdAt: Number(now) || 0,
      size: getComparableImageSize(imageElement),
      assetIds
    };
  }
  function isRecentImageSourceHintFresh(hint, now = Date.now()) {
    if (!hint || typeof hint !== "object") return false;
    const createdAt = Number(hint.createdAt) || 0;
    const currentNow = Number(now) || 0;
    return createdAt > 0 && currentNow >= createdAt && currentNow - createdAt <= RECENT_SOURCE_HINT_TTL_MS;
  }
  function applyRecentImageSourceHintToImage(imageElement, hint, {
    now = Date.now()
  } = {}) {
    if (!isRecentImageSourceHintFresh(hint, now) || !imageElement || typeof imageElement !== "object") {
      return false;
    }
    const dataset = imageElement.dataset || (imageElement.dataset = {});
    const currentSourceUrl = resolveCandidateImageUrl(imageElement);
    if (!isBlobPageImageSource(currentSourceUrl) && !isDataPageImageSource(currentSourceUrl)) {
      return false;
    }
    const imageAssetIds = extractGeminiImageAssetIds(imageElement);
    if (hasAnyAssetIds(imageAssetIds)) {
      if (!hasAnyAssetIds(hint.assetIds) || !assetIdsMatch(imageAssetIds, hint.assetIds)) {
        return false;
      }
    }
    const hintSize = hint.size;
    const imageSize = getComparableImageSize(imageElement);
    if (hintSize && imageSize && getAspectRatioDelta(hintSize, imageSize) > 0.02) {
      return false;
    }
    let applied = false;
    const rememberedSourceUrl = !hint.sourceUrl && hasAnyAssetIds(hint.assetIds) ? resolveRememberedOriginalAssetUrl(hint.assetIds) : "";
    const resolvedHintSourceUrl = hint.sourceUrl || rememberedSourceUrl;
    if (resolvedHintSourceUrl && !(typeof dataset.gwrSourceUrl === "string" && dataset.gwrSourceUrl.trim())) {
      dataset.gwrSourceUrl = resolvedHintSourceUrl;
      applied = true;
    }
    if (!dataset[PAGE_IMAGE_RESPONSE_ID_KEY] && hint.assetIds?.responseId) {
      dataset[PAGE_IMAGE_RESPONSE_ID_KEY] = hint.assetIds.responseId;
      applied = true;
    }
    if (!dataset[PAGE_IMAGE_DRAFT_ID_KEY] && hint.assetIds?.draftId) {
      dataset[PAGE_IMAGE_DRAFT_ID_KEY] = hint.assetIds.draftId;
      applied = true;
    }
    if (!dataset[PAGE_IMAGE_CONVERSATION_ID_KEY] && hint.assetIds?.conversationId) {
      dataset[PAGE_IMAGE_CONVERSATION_ID_KEY] = hint.assetIds.conversationId;
      applied = true;
    }
    return applied;
  }
  function resolveHintSourceImageFromEventTarget(target) {
    if (!target || typeof target !== "object") {
      return null;
    }
    const normalizedTagName = typeof target.tagName === "string" ? target.tagName.toUpperCase() : "";
    if (normalizedTagName === "IMG" && isProcessableGeminiImageElement(target)) {
      return target;
    }
    const queryRoot = typeof target.closest === "function" ? target.closest(getGeminiImageContainerSelector()) || target.closest("single-image") || target.closest(GEMINI_FULLSCREEN_CONTAINER_SELECTOR2) || target.closest("[data-test-draft-id]") : null;
    if (!queryRoot || typeof queryRoot.querySelector !== "function") {
      return null;
    }
    return queryRoot.querySelector("img");
  }
  function emitPageImageProcessEvent({
    logger,
    onLog,
    level = "info",
    consoleMessage,
    eventType,
    payload
  }) {
    logger?.[level]?.(consoleMessage, payload);
    appendLog(onLog, eventType, payload);
  }
  function nowMs2() {
    if (typeof globalThis.performance?.now === "function") {
      return globalThis.performance.now();
    }
    return Date.now();
  }
  function getErrorCandidateDiagnostics(error) {
    return Array.isArray(error?.candidateDiagnostics) ? error.candidateDiagnostics : null;
  }
  function getErrorCandidateDiagnosticsSummary(error) {
    return typeof error?.candidateDiagnosticsSummary === "string" ? error.candidateDiagnosticsSummary : "";
  }
  function getDraftAssetRegistryKey(assetIds = null) {
    const draftId = typeof assetIds?.draftId === "string" ? assetIds.draftId.trim() : "";
    return draftId ? `draft:${draftId}` : "";
  }
  function getResponseAssetRegistryKey(assetIds = null) {
    const responseId = typeof assetIds?.responseId === "string" ? assetIds.responseId.trim() : "";
    const conversationId = typeof assetIds?.conversationId === "string" ? assetIds.conversationId.trim() : "";
    return responseId && conversationId ? `response:${responseId}|conversation:${conversationId}` : "";
  }
  function rememberOriginalAssetUrlBinding(assetIds = null, sourceUrl = "", {
    imageSessionStore = getDefaultImageSessionStore()
  } = {}) {
    const normalizedSourceUrl = typeof sourceUrl === "string" ? sourceUrl.trim() : "";
    if (!assetIds || !normalizedSourceUrl) {
      return;
    }
    const draftKey = getDraftAssetRegistryKey(assetIds);
    const responseKey = getResponseAssetRegistryKey(assetIds);
    if (draftKey) {
      originalAssetUrlRegistry.set(draftKey, normalizedSourceUrl);
    }
    if (responseKey) {
      originalAssetUrlRegistry.set(responseKey, normalizedSourceUrl);
    }
    const sessionKey = imageSessionStore?.getOrCreateByAssetIds?.(assetIds) || "";
    if (sessionKey) {
      imageSessionStore.updateOriginalSource?.(sessionKey, normalizedSourceUrl);
    }
  }
  function resolveRememberedOriginalAssetUrl(assetIds = null) {
    if (!assetIds) {
      return "";
    }
    const draftKey = getDraftAssetRegistryKey(assetIds);
    if (draftKey && originalAssetUrlRegistry.has(draftKey)) {
      return originalAssetUrlRegistry.get(draftKey) || "";
    }
    const responseKey = getResponseAssetRegistryKey(assetIds);
    if (responseKey && originalAssetUrlRegistry.has(responseKey)) {
      return originalAssetUrlRegistry.get(responseKey) || "";
    }
    return "";
  }
  function resolveRememberedPreviewSourceUrl(assetIds = null, {
    imageSessionStore = getDefaultImageSessionStore()
  } = {}) {
    const sessionKey = imageSessionStore?.getOrCreateByAssetIds?.(assetIds) || "";
    if (!sessionKey) {
      return "";
    }
    const previewUrl = imageSessionStore?.getSnapshot?.(sessionKey)?.sources?.previewUrl || "";
    return typeof previewUrl === "string" ? previewUrl.trim() : "";
  }
  function trimRememberedPreviewResultRegistry() {
    while (previewProcessedResultRegistry.size > MAX_REMEMBERED_PREVIEW_RESULT_REGISTRY_SIZE) {
      const oldestKey = previewProcessedResultRegistry.keys().next().value;
      if (typeof oldestKey !== "string" || !oldestKey) {
        break;
      }
      previewProcessedResultRegistry.delete(oldestKey);
    }
  }
  function rememberProcessedPreviewResult(sourceUrl = "", payload = {}, {
    imageSessionStore = getDefaultImageSessionStore()
  } = {}) {
    const normalizedSourceUrl = typeof sourceUrl === "string" ? normalizeGoogleusercontentImageUrl(sourceUrl.trim()) : "";
    const sessionKey = typeof payload?.sessionKey === "string" && payload.sessionKey.trim() ? payload.sessionKey.trim() : imageSessionStore?.getOrCreateByAssetIds?.(payload?.assetIds) || "";
    if (!normalizedSourceUrl || !sessionKey) {
      return "";
    }
    previewProcessedResultRegistry.delete(normalizedSourceUrl);
    previewProcessedResultRegistry.set(normalizedSourceUrl, {
      sourceUrl: normalizedSourceUrl,
      sessionKey,
      processedMeta: payload?.processedMeta ?? null,
      processedFrom: typeof payload?.processedFrom === "string" && payload.processedFrom.trim() ? payload.processedFrom.trim() : "request-preview"
    });
    trimRememberedPreviewResultRegistry();
    return normalizedSourceUrl;
  }
  function resolveRememberedProcessedPreviewResult(sourceUrl = "", {
    imageSessionStore = getDefaultImageSessionStore()
  } = {}) {
    const normalizedSourceUrl = typeof sourceUrl === "string" ? normalizeGoogleusercontentImageUrl(sourceUrl.trim()) : "";
    if (!normalizedSourceUrl) {
      return null;
    }
    const rememberedEntry = previewProcessedResultRegistry.get(normalizedSourceUrl) || null;
    if (!rememberedEntry?.sessionKey) {
      return null;
    }
    const rememberedResource = imageSessionStore?.getBestResource?.(rememberedEntry.sessionKey, "display") || null;
    if (rememberedResource?.kind !== "processed" || rememberedResource.slot !== "preview" || !(rememberedResource.blob instanceof Blob)) {
      return null;
    }
    return {
      sourceUrl: normalizedSourceUrl,
      sessionKey: rememberedEntry.sessionKey,
      processedBlob: rememberedResource.blob,
      processedMeta: rememberedResource.processedMeta ?? rememberedEntry.processedMeta ?? null,
      processedFrom: rememberedResource.source || rememberedEntry.processedFrom || "request-preview"
    };
  }
  function createPreviewCandidateProcessor(processWatermarkBlobImpl, processingOptions = null) {
    return async (candidate) => {
      const originalBlob = await candidate.getOriginalBlob();
      try {
        const captureTiming = originalBlob?.__gwrCaptureTiming || null;
        const processedResult = await processWatermarkBlobImpl(
          originalBlob,
          processingOptions ? { ...processingOptions } : void 0
        );
        return {
          ...processedResult,
          captureTiming,
          sourceBlobType: originalBlob.type || "",
          sourceBlobSize: originalBlob.size || 0
        };
      } catch (error) {
        if (error && typeof error === "object") {
          error.sourceBlobType = originalBlob.type || "";
          error.sourceBlobSize = originalBlob.size || 0;
        }
        throw error;
      }
    };
  }
  async function fetchBlobDirect(url) {
    const response = await fetch(url, {
      credentials: "omit",
      redirect: "follow"
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch image: ${response.status}`);
    }
    return response.blob();
  }
  async function fetchBlobFromBackground(url, fallbackFetchBlob = null) {
    if (typeof fallbackFetchBlob === "function") {
      return fallbackFetchBlob(url);
    }
    return fetchBlobDirect(url);
  }
  var pageFetchRequestCounter = 0;
  async function fetchBlobViaPageBridge(url, timeoutMs = 15e3) {
    if (typeof window === "undefined" || typeof window.postMessage !== "function" || typeof window.addEventListener !== "function") {
      throw new Error("Page fetch bridge unavailable");
    }
    const requestId = `gwr-page-fetch-${Date.now()}-${pageFetchRequestCounter += 1}`;
    return new Promise((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        if (settled) return;
        settled = true;
        window.removeEventListener("message", handleMessage);
        globalThis.clearTimeout(timeoutId);
      };
      const handleMessage = (event) => {
        if (event.source !== window) return;
        if (event.data?.type !== PAGE_FETCH_RESPONSE) return;
        if (event.data?.requestId !== requestId) return;
        cleanup();
        if (event.data?.ok === false) {
          reject(new Error(normalizeErrorMessage(event.data?.error, "Page fetch failed")));
          return;
        }
        const blobMimeType = resolveFetchedImageMimeType(event.data?.mimeType, event.data?.buffer);
        resolve(new Blob([event.data.buffer], { type: blobMimeType }));
      };
      const timeoutId = globalThis.setTimeout(() => {
        cleanup();
        reject(new Error("Page fetch bridge timed out"));
      }, timeoutMs);
      window.addEventListener("message", handleMessage);
      window.postMessage({
        type: PAGE_FETCH_REQUEST,
        requestId,
        url
      }, "*");
    });
  }
  async function imageElementToBlob(imageElement) {
    const startedAt = nowMs2();
    const waitStartedAt = nowMs2();
    const { width, height } = await waitForRenderableImageSize(imageElement);
    const waitRenderableMs = nowMs2() - waitStartedAt;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("2D canvas context unavailable");
    }
    const drawStartedAt = nowMs2();
    context.drawImage(imageElement, 0, 0, width, height);
    const drawMs = nowMs2() - drawStartedAt;
    const encodeStartedAt = nowMs2();
    const blob = await canvasToBlob(canvas);
    const encodeMs = nowMs2() - encodeStartedAt;
    blob.__gwrCaptureTiming = {
      waitRenderableMs,
      drawMs,
      encodeMs,
      totalMs: nowMs2() - startedAt,
      width,
      height
    };
    return blob;
  }
  function normalizeCaptureRect(rect) {
    if (!rect || typeof rect !== "object") return null;
    const left = Number(rect.left);
    const top = Number(rect.top);
    const width = Number(rect.width);
    const height = Number(rect.height);
    if (![left, top, width, height].every(Number.isFinite)) {
      return null;
    }
    return {
      left,
      top,
      width: Math.max(0, width),
      height: Math.max(0, height)
    };
  }
  function waitForNextFrame() {
    return new Promise((resolve) => {
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(() => resolve());
        return;
      }
      globalThis.setTimeout(resolve, 16);
    });
  }
  function getRenderableImageSize(imageElement) {
    const width = Number(imageElement?.naturalWidth) || Number(imageElement?.width) || Number(imageElement?.clientWidth) || 0;
    const height = Number(imageElement?.naturalHeight) || Number(imageElement?.height) || Number(imageElement?.clientHeight) || 0;
    return { width, height };
  }
  function isPreviewImageRenderable(imageElement) {
    return Boolean(imageElement?.complete) && (Number(imageElement?.naturalWidth) || 0) > 0 && (Number(imageElement?.naturalHeight) || 0) > 0;
  }
  async function waitForRenderableImageSize(imageElement, timeoutMs = 1500) {
    let size = getRenderableImageSize(imageElement);
    if (size.width > 0 && size.height > 0) {
      return size;
    }
    if (typeof imageElement?.decode === "function") {
      try {
        await imageElement.decode();
      } catch {
      }
      size = getRenderableImageSize(imageElement);
      if (size.width > 0 && size.height > 0) {
        return size;
      }
    }
    const deadline = Date.now() + Math.max(0, timeoutMs);
    while (Date.now() < deadline) {
      await waitForNextFrame();
      size = getRenderableImageSize(imageElement);
      if (size.width > 0 && size.height > 0) {
        return size;
      }
    }
    throw new Error("Image has no renderable size");
  }
  function hasConfirmedGeminiPreviewMeta(processedMeta) {
    return classifyGeminiAttributionFromWatermarkMeta(processedMeta).tier !== "insufficient";
  }
  function isSafePreviewFallbackStrategy(strategy) {
    return strategy === "rendered-capture";
  }
  function isBlobLike(value) {
    return Boolean(value) && typeof value === "object" && typeof value.size === "number" && typeof value.type === "string" && typeof value.arrayBuffer === "function";
  }
  function summarizeCandidateDiagnostics(diagnostics) {
    if (!Array.isArray(diagnostics) || diagnostics.length === 0) {
      return "";
    }
    return diagnostics.map((item) => {
      const parts = [item.strategy || "unknown", item.status || "unknown"];
      if (item.decisionTier) parts.push(`tier=${item.decisionTier}`);
      if (item.processorPath) parts.push(`processor=${item.processorPath}`);
      if (typeof item.sourceBlobSize === "number") parts.push(`sourceSize=${item.sourceBlobSize}`);
      if (item.sourceBlobType) parts.push(`sourceType=${item.sourceBlobType}`);
      if (typeof item.processedBlobSize === "number") parts.push(`processedSize=${item.processedBlobSize}`);
      if (item.processedBlobType) parts.push(`processedType=${item.processedBlobType}`);
      if (item.error) parts.push(`error=${item.error}`);
      return parts.join(",");
    }).join(" | ");
  }
  function shouldSkipPreviewProcessingFailure(diagnostics = []) {
    if (!Array.isArray(diagnostics) || diagnostics.length === 0) {
      return false;
    }
    const pageFetchFailure = diagnostics.find((item) => item?.strategy === "page-fetch");
    const renderedCaptureFailure = diagnostics.find((item) => item?.strategy === "rendered-capture");
    const pageFetchError = String(pageFetchFailure?.error || "");
    const renderedCaptureError = String(renderedCaptureFailure?.error || "");
    return pageFetchFailure?.status === "error" && /failed to fetch image: 403/i.test(pageFetchError) && renderedCaptureFailure?.status === "error" && /tainted canvases may not be exported/i.test(renderedCaptureError);
  }
  async function resolvePreviewReplacementResult({
    candidates = [],
    processCandidate
  }) {
    let lastError = null;
    let sawInsufficientCandidate = false;
    let fallbackResult = null;
    const diagnostics = [];
    for (const candidate of candidates) {
      try {
        const result = await processCandidate(candidate);
        const confirmed = hasConfirmedGeminiPreviewMeta(result?.processedMeta);
        const decisionTier = classifyGeminiAttributionFromWatermarkMeta(result?.processedMeta).tier || "insufficient";
        diagnostics.push({
          strategy: candidate.strategy || "",
          status: confirmed ? "confirmed" : "insufficient",
          decisionTier,
          captureTiming: result?.captureTiming || null,
          processorPath: typeof result?.processedMeta?.processorPath === "string" ? result.processedMeta.processorPath : "",
          sourceBlobType: result?.sourceBlobType || "",
          sourceBlobSize: typeof result?.sourceBlobSize === "number" ? result.sourceBlobSize : void 0,
          processedBlobType: result?.processedBlob?.type || "",
          processedBlobSize: typeof result?.processedBlob?.size === "number" ? result.processedBlob.size : void 0
        });
        if (confirmed) {
          return {
            ...result,
            strategy: candidate.strategy || "",
            diagnostics,
            diagnosticsSummary: summarizeCandidateDiagnostics(diagnostics)
          };
        }
        sawInsufficientCandidate = true;
        if (isSafePreviewFallbackStrategy(candidate.strategy) && isBlobLike(result?.processedBlob)) {
          const nextFallbackResult = {
            ...result,
            strategy: candidate.strategy || "",
            diagnostics: [...diagnostics],
            diagnosticsSummary: summarizeCandidateDiagnostics(diagnostics)
          };
          if (!fallbackResult) {
            fallbackResult = nextFallbackResult;
          }
        }
      } catch (error2) {
        lastError = error2;
        diagnostics.push({
          strategy: candidate.strategy || "",
          status: "error",
          sourceBlobType: typeof error2?.sourceBlobType === "string" ? error2.sourceBlobType : "",
          sourceBlobSize: typeof error2?.sourceBlobSize === "number" ? error2.sourceBlobSize : void 0,
          error: normalizeErrorMessage(error2)
        });
      }
    }
    if (fallbackResult) {
      return fallbackResult;
    }
    if (lastError) {
      const wrappedError = new Error(normalizeErrorMessage(lastError, "Preview candidate failed"));
      wrappedError.candidateDiagnostics = diagnostics;
      wrappedError.candidateDiagnosticsSummary = summarizeCandidateDiagnostics(diagnostics);
      throw wrappedError;
    }
    if (sawInsufficientCandidate) {
      const error2 = new Error("No confirmed Gemini preview candidate succeeded");
      error2.candidateDiagnostics = diagnostics;
      error2.candidateDiagnosticsSummary = summarizeCandidateDiagnostics(diagnostics);
      throw error2;
    }
    const error = new Error("No preview candidate succeeded");
    error.candidateDiagnostics = diagnostics;
    error.candidateDiagnosticsSummary = summarizeCandidateDiagnostics(diagnostics);
    throw error;
  }
  function buildPreviewReplacementCandidates({
    imageElement,
    sourceUrl = "",
    fetchPreviewBlob = fetchBlobViaPageBridge,
    captureRenderedImageBlob = imageElementToBlob
  }) {
    const candidates = [];
    const normalizedPreviewUrl = sourceUrl ? normalizeGoogleusercontentImageUrl(sourceUrl) : "";
    if (typeof fetchPreviewBlob === "function" && normalizedPreviewUrl) {
      candidates.push({
        strategy: "page-fetch",
        getOriginalBlob: () => fetchPreviewBlob(normalizedPreviewUrl)
      });
    }
    if (typeof captureRenderedImageBlob === "function") {
      candidates.push({
        strategy: "rendered-capture",
        getOriginalBlob: () => captureRenderedImageBlob(imageElement)
      });
    }
    return candidates;
  }
  async function processPreviewPageImageSource({
    sourceUrl,
    imageElement,
    fetchPreviewBlob = fetchBlobViaPageBridge,
    processWatermarkBlobImpl = processWatermarkBlob,
    captureRenderedImageBlob = imageElementToBlob
  }) {
    try {
      const previewResult = await resolvePreviewReplacementResult({
        candidates: buildPreviewReplacementCandidates({
          imageElement,
          sourceUrl,
          fetchPreviewBlob,
          captureRenderedImageBlob
        }),
        processCandidate: createPreviewCandidateProcessor(processWatermarkBlobImpl)
      });
      return {
        skipped: false,
        processedBlob: previewResult.processedBlob,
        selectedStrategy: previewResult.strategy || "",
        candidateDiagnostics: previewResult.diagnostics || null,
        candidateDiagnosticsSummary: previewResult.diagnosticsSummary || "",
        captureTiming: previewResult.captureTiming || null
      };
    } catch (error) {
      const diagnostics = getErrorCandidateDiagnostics(error) || [];
      if (shouldSkipPreviewProcessingFailure(diagnostics)) {
        return {
          skipped: true,
          reason: "preview-fetch-unavailable",
          candidateDiagnostics: diagnostics,
          candidateDiagnosticsSummary: getErrorCandidateDiagnosticsSummary(error)
        };
      }
      throw error;
    }
  }
  async function processOriginalPageImageSource({
    sourceUrl,
    imageElement,
    fetchPreviewBlob = fetchBlobViaPageBridge,
    removeWatermarkFromBlobImpl = removeWatermarkFromBlob,
    captureRenderedImageBlob = imageElementToBlob,
    fetchBlobDirectImpl = fetchBlobDirect,
    validateBlob = loadImageFromBlob,
    fetchBlobFromBackgroundImpl = fetchBlobFromBackground,
    preferRenderedCaptureForPreview = true,
    allowRenderedCaptureFallbackOnValidationFailure = true,
    rejectPreviewAspectMismatch = false
  }) {
    let validatedRenderable = null;
    const validateOriginalBlob = typeof validateBlob === "function" ? async (blob) => {
      const renderable = await validateBlob(blob);
      validatedRenderable = renderable;
      return renderable;
    } : null;
    const originalBlob = await acquireOriginalBlob({
      sourceUrl,
      image: imageElement,
      fetchBlobFromBackground: async (url) => fetchBlobFromBackgroundImpl(
        normalizeGoogleusercontentImageUrl(url),
        fetchPreviewBlob
      ),
      fetchBlobDirect: fetchBlobDirectImpl,
      captureRenderedImageBlob,
      validateBlob: validateOriginalBlob,
      preferRenderedCaptureForPreview,
      preferRenderedCaptureForBlobUrl: true,
      allowRenderedCaptureFallbackOnValidationFailure
    });
    if (rejectPreviewAspectMismatch && shouldRejectPreviewOriginalBlobByAspectRatio(validatedRenderable, imageElement)) {
      throw new Error("Preview source aspect ratio mismatches visible preview");
    }
    return {
      skipped: false,
      processedBlob: await removeWatermarkFromBlobImpl(originalBlob),
      selectedStrategy: "",
      candidateDiagnostics: null,
      candidateDiagnosticsSummary: ""
    };
  }
  async function processPageImageSource({
    sourceUrl,
    imageElement,
    fetchPreviewBlob = fetchBlobViaPageBridge,
    processWatermarkBlobImpl = processWatermarkBlob,
    removeWatermarkFromBlobImpl = removeWatermarkFromBlob,
    captureRenderedImageBlob = imageElementToBlob,
    fetchBlobDirectImpl = fetchBlobDirect,
    validateBlob = loadImageFromBlob,
    fetchBlobFromBackgroundImpl = fetchBlobFromBackground
  }) {
    const treatAsPreviewSource = shouldTreatPageImageSourceAsPreview(imageElement, sourceUrl);
    if (treatAsPreviewSource) {
      if (!isBlobPageImageSource(sourceUrl) && isGeminiDisplayPreviewAssetUrl(sourceUrl)) {
        try {
          return await processOriginalPageImageSource({
            sourceUrl,
            imageElement,
            fetchPreviewBlob,
            removeWatermarkFromBlobImpl,
            captureRenderedImageBlob,
            fetchBlobDirectImpl,
            validateBlob,
            fetchBlobFromBackgroundImpl,
            preferRenderedCaptureForPreview: false,
            rejectPreviewAspectMismatch: true
          });
        } catch {
        }
      }
      return processPreviewPageImageSource({
        sourceUrl,
        imageElement,
        fetchPreviewBlob: isBlobPageImageSource(sourceUrl) ? null : fetchPreviewBlob,
        processWatermarkBlobImpl,
        captureRenderedImageBlob
      });
    }
    return processOriginalPageImageSource({
      sourceUrl,
      imageElement,
      fetchPreviewBlob,
      removeWatermarkFromBlobImpl,
      captureRenderedImageBlob,
      fetchBlobDirectImpl,
      validateBlob,
      fetchBlobFromBackgroundImpl,
      preferRenderedCaptureForPreview: isGeminiDisplayPreviewAssetUrl(sourceUrl) && !hasExplicitBoundSourceUrl(imageElement, sourceUrl)
    });
  }
  function addProcessableCandidateImage(candidates, imageElement) {
    if (isProcessableGeminiImageElement(imageElement)) {
      candidates.add(imageElement);
    }
  }
  function collectCandidateImages(root) {
    const candidates = /* @__PURE__ */ new Set();
    if (root instanceof HTMLImageElement) {
      addProcessableCandidateImage(candidates, root);
    }
    if (typeof root?.querySelectorAll === "function") {
      for (const image of root.querySelectorAll(getGeminiImageQuerySelector())) {
        addProcessableCandidateImage(candidates, image);
      }
      for (const image of root.querySelectorAll("img")) {
        addProcessableCandidateImage(candidates, image);
      }
    }
    return [...candidates];
  }
  function hasRelevantDescendant(root) {
    if (!root || typeof root.querySelector !== "function") {
      return false;
    }
    const containerSelector = getGeminiImageContainerSelector();
    if (root.querySelector(containerSelector)) {
      return true;
    }
    return Boolean(root.querySelector("img") && root.querySelector('button,[role="button"]'));
  }
  function shouldScheduleMutationRoot(root) {
    if (!root || typeof root !== "object") {
      return false;
    }
    const tagName = typeof root.tagName === "string" ? root.tagName.toUpperCase() : "";
    if (!tagName) {
      return false;
    }
    if (tagName === "IMG" || tagName === "GENERATED-IMAGE") {
      return true;
    }
    const containerSelector = getGeminiImageContainerSelector();
    if (typeof root.matches === "function" && root.matches(containerSelector)) {
      return true;
    }
    return hasRelevantDescendant(root);
  }
  function shouldScheduleAttributeMutation(target, attributeName = "") {
    if (!target || typeof target !== "object") {
      return false;
    }
    const normalizedAttributeName = typeof attributeName === "string" ? attributeName.trim().toLowerCase() : "";
    if (!normalizedAttributeName) {
      return true;
    }
    if (normalizedAttributeName === "data-gwr-stable-source") {
      return false;
    }
    if (normalizedAttributeName !== "src" && normalizedAttributeName !== "srcset") {
      return true;
    }
    return !isSelfWrittenProcessedImageSource(target);
  }
  function isSelfWrittenProcessedImageSource(target) {
    const trackedObjectUrl = typeof target?.dataset?.[PAGE_IMAGE_OBJECT_URL_KEY] === "string" ? target.dataset[PAGE_IMAGE_OBJECT_URL_KEY].trim() : "";
    if (!trackedObjectUrl) {
      return false;
    }
    const currentSrc = typeof target?.currentSrc === "string" ? target.currentSrc.trim() : "";
    const src = typeof target?.src === "string" ? target.src.trim() : "";
    return currentSrc === trackedObjectUrl || src === trackedObjectUrl;
  }
  function handlePageImageMutations(mutations, {
    scheduleProcess,
    HTMLImageElementClass = globalThis.HTMLImageElement
  } = {}) {
    if (typeof scheduleProcess !== "function" || !Array.isArray(mutations) || mutations.length === 0) {
      return;
    }
    const hasImageElementClass = typeof HTMLImageElementClass === "function";
    for (const mutation of mutations) {
      if (mutation?.type === "attributes") {
        if (!hasImageElementClass || !(mutation.target instanceof HTMLImageElementClass)) {
          continue;
        }
        if (!shouldScheduleAttributeMutation(mutation.target, mutation.attributeName)) {
          continue;
        }
        scheduleProcess(mutation.target);
        continue;
      }
      if (mutation?.type !== "childList" || !mutation.addedNodes) {
        continue;
      }
      for (const node of mutation.addedNodes) {
        if (shouldScheduleMutationRoot(node)) {
          scheduleProcess(node);
        }
      }
    }
  }
  function scheduleOnNextFrame(callback) {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => callback());
      return;
    }
    globalThis.setTimeout(callback, 16);
  }
  function scheduleOnIdle(callback) {
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(() => callback(), { timeout: 120 });
      return;
    }
    globalThis.setTimeout(callback, 32);
  }
  function doesRootContain(containerRoot, candidateRoot) {
    if (!containerRoot || !candidateRoot || containerRoot === candidateRoot) {
      return false;
    }
    if (typeof containerRoot.contains === "function") {
      try {
        return containerRoot.contains(candidateRoot);
      } catch {
        return false;
      }
    }
    return false;
  }
  function createRootBatchProcessor({
    processRoot,
    scheduleFlush = scheduleOnNextFrame
  } = {}) {
    const pendingRoots = /* @__PURE__ */ new Set();
    let scheduled = false;
    function flush() {
      scheduled = false;
      const roots = [...pendingRoots];
      pendingRoots.clear();
      for (const root of roots) {
        processRoot(root);
      }
    }
    function schedule(root = document) {
      for (const pendingRoot of pendingRoots) {
        if (pendingRoot === root || doesRootContain(pendingRoot, root)) {
          return;
        }
      }
      for (const pendingRoot of [...pendingRoots]) {
        if (doesRootContain(root, pendingRoot)) {
          pendingRoots.delete(pendingRoot);
        }
      }
      pendingRoots.add(root);
      if (scheduled) return;
      scheduled = true;
      scheduleFlush(flush);
    }
    return {
      schedule,
      flush
    };
  }
  function createProcessingOverlayElement(createElement) {
    const overlay = createElement("div");
    overlay.dataset[PROCESSING_OVERLAY_DATA_KEY] = "true";
    overlay.textContent = "Processing...";
    if (overlay.style && typeof overlay.style === "object") {
      Object.assign(overlay.style, {
        position: "absolute",
        inset: "0",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        pointerEvents: "none",
        borderRadius: "inherit",
        background: "rgba(17, 17, 17, 0.16)",
        backdropFilter: "blur(2px)",
        color: "rgba(255, 255, 255, 0.92)",
        fontSize: "13px",
        fontWeight: "500",
        letterSpacing: "0.02em",
        opacity: "1",
        transition: `opacity ${PROCESSING_OVERLAY_FADE_MS}ms ease`
      });
    }
    return overlay;
  }
  function buildProcessingFilter(previousFilter = "") {
    const tokens = [previousFilter.trim(), "blur(4px)", "brightness(0.78)"].filter(Boolean);
    return tokens.join(" ");
  }
  function showProcessingOverlay(imageElement, {
    container = getPreferredGeminiImageContainer(imageElement) || imageElement?.parentElement || null,
    createElement = (tagName) => document.createElement(tagName),
    clearTimeoutImpl = globalThis.clearTimeout?.bind(globalThis) || null
  } = {}) {
    if (!imageElement || !container || typeof container.appendChild !== "function") {
      return null;
    }
    const existingState = processingOverlayState.get(imageElement);
    if (existingState) {
      if (existingState.hideTimerId !== null && typeof clearTimeoutImpl === "function") {
        clearTimeoutImpl(existingState.hideTimerId);
        existingState.hideTimerId = null;
        existingState.hideSequence += 1;
      }
      if (existingState.overlay?.style && typeof existingState.overlay.style === "object") {
        existingState.overlay.style.opacity = "1";
      }
      return existingState.overlay;
    }
    const overlay = createProcessingOverlayElement(createElement);
    const previousFilter = typeof imageElement?.style?.filter === "string" ? imageElement.style.filter : "";
    const previousContainerPosition = typeof container?.style?.position === "string" ? container.style.position : "";
    const didOverrideContainerPosition = Boolean(
      container.style && (!container.style.position || container.style.position === "static")
    );
    if (didOverrideContainerPosition) {
      container.style.position = "relative";
    }
    container.appendChild(overlay);
    if (imageElement.style && typeof imageElement.style === "object") {
      imageElement.style.filter = buildProcessingFilter(previousFilter);
    }
    if (imageElement.dataset) {
      imageElement.dataset[PROCESSING_VISUAL_DATA_KEY] = "true";
    }
    processingOverlayState.set(imageElement, {
      overlay,
      container,
      previousFilter,
      previousContainerPosition,
      didOverrideContainerPosition,
      hideTimerId: null,
      hideSequence: 0
    });
    return overlay;
  }
  function hideProcessingOverlay(imageElement, {
    removeImmediately = false,
    setTimeoutImpl = globalThis.setTimeout?.bind(globalThis) || null,
    clearTimeoutImpl = globalThis.clearTimeout?.bind(globalThis) || null
  } = {}) {
    const state = processingOverlayState.get(imageElement);
    if (!state) return;
    const nextHideSequence = state.hideSequence + 1;
    state.hideSequence = nextHideSequence;
    const cleanup = () => {
      if (processingOverlayState.get(imageElement) !== state) {
        return;
      }
      if (state.hideSequence !== nextHideSequence) {
        return;
      }
      if (state.overlay?.parentNode && typeof state.overlay.parentNode.removeChild === "function") {
        state.overlay.parentNode.removeChild(state.overlay);
      }
      if (imageElement?.style && typeof imageElement.style === "object") {
        imageElement.style.filter = state.previousFilter;
      }
      if (imageElement?.dataset) {
        delete imageElement.dataset[PROCESSING_VISUAL_DATA_KEY];
      }
      if (state.didOverrideContainerPosition && state.container?.style && typeof state.container.style === "object" && state.container.style.position === "relative") {
        state.container.style.position = state.previousContainerPosition;
      }
      state.hideTimerId = null;
      processingOverlayState.delete(imageElement);
    };
    if (removeImmediately || typeof setTimeoutImpl !== "function") {
      if (state.hideTimerId !== null && typeof clearTimeoutImpl === "function") {
        clearTimeoutImpl(state.hideTimerId);
        state.hideTimerId = null;
      }
      cleanup();
      return;
    }
    if (state.hideTimerId !== null && typeof clearTimeoutImpl === "function") {
      clearTimeoutImpl(state.hideTimerId);
    }
    if (state.overlay?.style && typeof state.overlay.style === "object") {
      state.overlay.style.opacity = "0";
    }
    state.hideTimerId = setTimeoutImpl(cleanup, PROCESSING_OVERLAY_FADE_MS);
  }
  function revokeTrackedObjectUrl(imageElement) {
    const previewState = previewOverlayState.get(imageElement);
    if (previewState?.overlay?.parentNode && typeof previewState.overlay.parentNode.removeChild === "function") {
      previewState.overlay.parentNode.removeChild(previewState.overlay);
    }
    if (previewState?.overlay?.style && typeof previewState.overlay.style === "object") {
      previewState.overlay.style.opacity = "0";
    }
    previewOverlayState.delete(imageElement);
    const objectUrl = imageElement?.dataset?.[PAGE_IMAGE_OBJECT_URL_KEY];
    if (!objectUrl) return;
    URL.revokeObjectURL(objectUrl);
    delete imageElement.dataset[PAGE_IMAGE_OBJECT_URL_KEY];
  }
  function resolveImageOverlayBox(imageElement, container) {
    const imageRect = normalizeCaptureRect(imageElement?.getBoundingClientRect?.());
    const containerRect = normalizeCaptureRect(container?.getBoundingClientRect?.());
    if (!imageRect || !containerRect) {
      return null;
    }
    const left = imageRect.left - containerRect.left;
    const top = imageRect.top - containerRect.top;
    if (![left, top].every(Number.isFinite)) {
      return null;
    }
    if (imageRect.width <= 0 || imageRect.height <= 0) {
      return null;
    }
    return {
      left,
      top,
      width: imageRect.width,
      height: imageRect.height
    };
  }
  function findContainerChildForDescendant(container, descendant) {
    let current = descendant;
    const getParent = (node) => node?.parentElement || node?.parentNode || null;
    while (getParent(current) && getParent(current) !== container) {
      current = getParent(current);
    }
    if (getParent(current) === container) {
      return current;
    }
    return null;
  }
  function resolvePreviewOverlayMount(imageElement) {
    const container = getPreferredGeminiImageContainer(imageElement) || imageElement?.parentElement || null;
    if (!container) {
      return {
        container: null,
        referenceNode: null
      };
    }
    const controls = typeof container.querySelector === "function" ? container.querySelector(".generated-image-controls") : null;
    const controlsParent = controls?.parentElement || controls?.parentNode || null;
    if (controlsParent && typeof controlsParent.appendChild === "function") {
      return {
        container: controlsParent,
        referenceNode: controls
      };
    }
    return {
      container,
      referenceNode: findContainerChildForDescendant(container, controls)
    };
  }
  function applySkippedImageState(imageElement) {
    imageElement.dataset[PAGE_IMAGE_STATE_KEY] = "skipped";
    hideProcessingOverlay(imageElement, { removeImmediately: true });
  }
  function applyReadyImageState(imageElement, processedBlob, {
    imageSessionStore = getDefaultImageSessionStore(),
    processedMeta = null,
    processedFrom = "",
    processedSlot = "preview"
  } = {}) {
    const objectUrl = URL.createObjectURL(processedBlob);
    revokeTrackedObjectUrl(imageElement);
    imageElement.dataset[PAGE_IMAGE_OBJECT_URL_KEY] = objectUrl;
    imageElement.dataset[PAGE_IMAGE_STATE_KEY] = "ready";
    const assetIds = readAssetIdsFromImageDataset(imageElement) || extractGeminiImageAssetIds(imageElement);
    const sessionKey = imageSessionStore?.getOrCreateByAssetIds?.(assetIds) || "";
    if (sessionKey) {
      imageSessionStore.attachElement?.(
        sessionKey,
        resolveImageSessionSurfaceType(imageElement),
        imageElement
      );
      imageSessionStore.updateProcessedResult?.(sessionKey, {
        slot: processedSlot,
        objectUrl,
        blob: processedBlob || null,
        blobType: processedBlob?.type || "",
        processedMeta,
        processedFrom
      });
      imageSessionStore.markProcessing?.(
        sessionKey,
        resolveImageSessionSurfaceType(imageElement),
        "ready"
      );
    }
    const { container, referenceNode } = resolvePreviewOverlayMount(imageElement);
    if (container && typeof container.appendChild === "function") {
      const overlay = document.createElement("div");
      overlay.dataset[PREVIEW_OVERLAY_DATA_KEY] = "true";
      const overlayBox = resolveImageOverlayBox(imageElement, container);
      if (overlay.style && typeof overlay.style === "object") {
        Object.assign(overlay.style, {
          position: "absolute",
          inset: overlayBox ? "auto" : "0",
          left: overlayBox ? `${overlayBox.left}px` : "0",
          top: overlayBox ? `${overlayBox.top}px` : "0",
          width: overlayBox ? `${overlayBox.width}px` : "100%",
          height: overlayBox ? `${overlayBox.height}px` : "100%",
          pointerEvents: "none",
          backgroundImage: `url("${objectUrl}")`,
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          backgroundSize: "contain"
        });
      }
      if (container.style && typeof container.style === "object" && (!container.style.position || container.style.position === "static")) {
        container.style.position = "relative";
      }
      if (referenceNode && typeof container.insertBefore === "function") {
        container.insertBefore(overlay, referenceNode);
      } else {
        container.appendChild(overlay);
      }
      previewOverlayState.set(imageElement, {
        overlay
      });
    }
    hideProcessingOverlay(imageElement);
  }
  function applyFailedImageState(imageElement) {
    imageElement.dataset[PAGE_IMAGE_STATE_KEY] = "failed";
    hideProcessingOverlay(imageElement, { removeImmediately: true });
  }
  function preparePageImageProcessing(imageElement, {
    processing = null,
    HTMLImageElementClass = globalThis.HTMLImageElement,
    isProcessableImage = isProcessableGeminiImageElement,
    resolveSourceUrl = resolveCandidateImageUrl,
    resolveAssetIds = extractGeminiImageAssetIds,
    imageSessionStore = getDefaultImageSessionStore(),
    hideProcessingOverlayImpl = hideProcessingOverlay,
    revokeTrackedObjectUrlImpl = revokeTrackedObjectUrl,
    showProcessingOverlayImpl = showProcessingOverlay
  } = {}) {
    const isHtmlImageElement = typeof HTMLImageElementClass === "function" && imageElement instanceof HTMLImageElementClass;
    const isImageLikeElement = typeof imageElement?.tagName === "string" && imageElement.tagName.toUpperCase() === "IMG";
    if (!isHtmlImageElement && !isImageLikeElement) {
      return null;
    }
    if (typeof isProcessableImage === "function" && !isProcessableImage(imageElement)) {
      return null;
    }
    let sourceUrl = typeof resolveSourceUrl === "function" ? String(resolveSourceUrl(imageElement) || "").trim() : "";
    const dataset = imageElement.dataset || (imageElement.dataset = {});
    const assetIds = typeof resolveAssetIds === "function" ? resolveAssetIds(imageElement) : null;
    const rememberedSourceUrl = resolveRememberedOriginalAssetUrl(assetIds);
    const rememberedPreviewSourceUrl = isBlobPageImageSource(sourceUrl) || isDataPageImageSource(sourceUrl) ? resolveRememberedPreviewSourceUrl(assetIds, { imageSessionStore }) : "";
    const rememberedBoundSourceUrl = rememberedSourceUrl || rememberedPreviewSourceUrl;
    if (rememberedBoundSourceUrl && (!dataset.gwrSourceUrl || isBlobPageImageSource(sourceUrl) || isDataPageImageSource(sourceUrl))) {
      dataset.gwrSourceUrl = rememberedBoundSourceUrl;
      sourceUrl = rememberedBoundSourceUrl;
    }
    if (!sourceUrl) {
      return null;
    }
    const lastSourceUrl = dataset[PAGE_IMAGE_SOURCE_KEY] || "";
    const lastState = dataset[PAGE_IMAGE_STATE_KEY] || "";
    if (lastSourceUrl === sourceUrl && lastState === "ready") {
      return null;
    }
    if (typeof processing?.has === "function" && processing.has(imageElement)) {
      return null;
    }
    if (lastSourceUrl && lastSourceUrl !== sourceUrl) {
      hideProcessingOverlayImpl(imageElement, { removeImmediately: true });
      revokeTrackedObjectUrlImpl(imageElement);
    }
    if (typeof processing?.add === "function") {
      processing.add(imageElement);
    }
    const surfaceType = resolveImageSessionSurfaceType(imageElement);
    const sessionKey = imageSessionStore?.getOrCreateByAssetIds?.(assetIds) || "";
    const isPreviewSource = shouldTreatPageImageSourceAsPreview(imageElement, sourceUrl);
    if (sessionKey) {
      imageSessionStore.attachElement?.(sessionKey, surfaceType, imageElement);
      if (isPreviewSource) {
        const existingPreviewResource = imageSessionStore.getBestResource?.(sessionKey, "display") || null;
        if (existingPreviewResource?.kind === "processed" && existingPreviewResource.slot === "preview" && existingPreviewResource.source === "request-preview") {
          return null;
        }
      }
      imageSessionStore.updateSourceSnapshot?.(sessionKey, {
        sourceUrl,
        isPreviewSource
      });
      imageSessionStore.markProcessing?.(sessionKey, surfaceType, "processing");
    }
    dataset.gwrStableSource = sourceUrl;
    dataset[PAGE_IMAGE_SOURCE_KEY] = sourceUrl;
    dataset[PAGE_IMAGE_STATE_KEY] = "processing";
    if (assetIds?.responseId) {
      dataset[PAGE_IMAGE_RESPONSE_ID_KEY] = assetIds.responseId;
    } else {
      delete dataset[PAGE_IMAGE_RESPONSE_ID_KEY];
    }
    if (assetIds?.draftId) {
      dataset[PAGE_IMAGE_DRAFT_ID_KEY] = assetIds.draftId;
    } else {
      delete dataset[PAGE_IMAGE_DRAFT_ID_KEY];
    }
    if (assetIds?.conversationId) {
      dataset[PAGE_IMAGE_CONVERSATION_ID_KEY] = assetIds.conversationId;
    } else {
      delete dataset[PAGE_IMAGE_CONVERSATION_ID_KEY];
    }
    showProcessingOverlayImpl(imageElement);
    return {
      sessionKey,
      surfaceType,
      sourceUrl,
      normalizedUrl: normalizeGoogleusercontentImageUrl(sourceUrl),
      isPreviewSource,
      assetIds: {
        responseId: assetIds?.responseId || null,
        draftId: assetIds?.draftId || null,
        conversationId: assetIds?.conversationId || null
      }
    };
  }
  function emitPageImageProcessingStart({
    logger = console,
    onLog = null,
    sourceUrl,
    normalizedUrl,
    isPreviewSource = false
  } = {}) {
    emitPageImageProcessEvent({
      logger,
      onLog,
      consoleMessage: "[Gemini Watermark Remover] page image process start",
      eventType: "page-image-process-start",
      payload: {
        sourceUrl,
        normalizedUrl
      }
    });
    if (!isPreviewSource) {
      return;
    }
    emitPageImageProcessEvent({
      logger,
      onLog,
      consoleMessage: "[Gemini Watermark Remover] page image process strategy",
      eventType: "page-image-process-strategy",
      payload: {
        sourceUrl,
        strategy: "preview-candidate-fallback"
      }
    });
  }
  function applyPageImageProcessingResult({
    imageElement,
    sourceUrl,
    normalizedUrl,
    isPreviewSource = false,
    sourceResult,
    imageSessionStore = getDefaultImageSessionStore(),
    logger = console,
    onLog = null
  } = {}) {
    if (sourceResult?.skipped) {
      applySkippedImageState(imageElement);
      const assetIds = readAssetIdsFromImageDataset(imageElement) || extractGeminiImageAssetIds(imageElement);
      const sessionKey = imageSessionStore?.getOrCreateByAssetIds?.(assetIds) || "";
      if (sessionKey) {
        imageSessionStore.markProcessing?.(
          sessionKey,
          resolveImageSessionSurfaceType(imageElement),
          "idle"
        );
      }
      emitPageImageProcessEvent({
        logger,
        onLog,
        consoleMessage: "[Gemini Watermark Remover] page image process skipped",
        eventType: "page-image-process-skipped",
        payload: {
          sourceUrl,
          normalizedUrl,
          reason: sourceResult.reason || "preview-fetch-unavailable",
          candidateDiagnostics: sourceResult.candidateDiagnostics,
          candidateDiagnosticsSummary: sourceResult.candidateDiagnosticsSummary || ""
        }
      });
      return;
    }
    const processedBlob = sourceResult?.processedBlob;
    const selectedStrategy = sourceResult?.selectedStrategy || "";
    const candidateDiagnostics = sourceResult?.candidateDiagnostics || null;
    const candidateDiagnosticsSummary = sourceResult?.candidateDiagnosticsSummary || "";
    const captureTiming = sourceResult?.captureTiming || null;
    applyReadyImageState(imageElement, processedBlob, {
      imageSessionStore,
      processedMeta: sourceResult?.processedMeta || null,
      processedFrom: selectedStrategy || (isPreviewSource ? "preview-candidate" : "default"),
      processedSlot: isPreviewSource ? "preview" : "full"
    });
    emitPageImageProcessEvent({
      logger,
      onLog,
      consoleMessage: "[Gemini Watermark Remover] page image process success",
      eventType: "page-image-process-success",
      payload: {
        sourceUrl,
        normalizedUrl,
        strategy: selectedStrategy || (isPreviewSource ? "preview-candidate" : "default"),
        candidateDiagnostics,
        candidateDiagnosticsSummary,
        captureTiming,
        selectionDebug: sourceResult?.processedMeta?.selectionDebug ?? null,
        blobType: processedBlob?.type || "",
        blobSize: processedBlob?.size || 0
      }
    });
  }
  function handlePageImageProcessingFailure({
    imageElement,
    sourceUrl,
    normalizedUrl,
    error,
    imageSessionStore = getDefaultImageSessionStore(),
    logger = console,
    onLog = null
  } = {}) {
    const assetIds = readAssetIdsFromImageDataset(imageElement) || extractGeminiImageAssetIds(imageElement);
    const sessionKey = imageSessionStore?.getOrCreateByAssetIds?.(assetIds) || "";
    if (sessionKey) {
      imageSessionStore.markProcessing?.(
        sessionKey,
        resolveImageSessionSurfaceType(imageElement),
        "failed",
        normalizeErrorMessage(error)
      );
    }
    emitPageImageProcessEvent({
      logger,
      onLog,
      level: "warn",
      consoleMessage: "[Gemini Watermark Remover] page image process failed",
      eventType: "page-image-process-failed",
      payload: {
        sourceUrl,
        normalizedUrl,
        error: normalizeErrorMessage(error),
        candidateDiagnostics: getErrorCandidateDiagnostics(error),
        candidateDiagnosticsSummary: getErrorCandidateDiagnosticsSummary(error)
      }
    });
    applyFailedImageState(imageElement);
  }
  function assetIdsMatch(candidate = null, target = null) {
    if (!candidate || !target) return false;
    if (candidate.draftId && target.draftId) {
      return candidate.draftId === target.draftId;
    }
    return Boolean(
      candidate.responseId && target.responseId && candidate.responseId === target.responseId && candidate.conversationId && target.conversationId && candidate.conversationId === target.conversationId
    );
  }
  function collectBindableImages(root) {
    return collectCandidateImages(root);
  }
  function bindOriginalAssetUrlToImages({
    root = document,
    assetIds = null,
    sourceUrl = "",
    imageSessionStore = getDefaultImageSessionStore()
  } = {}) {
    const normalizedSourceUrl = typeof sourceUrl === "string" ? sourceUrl.trim() : "";
    if (!assetIds || !normalizedSourceUrl) {
      return 0;
    }
    rememberOriginalAssetUrlBinding(assetIds, normalizedSourceUrl, {
      imageSessionStore
    });
    if (!root) {
      return 0;
    }
    let updatedCount = 0;
    for (const imageElement of collectBindableImages(root)) {
      const imageAssetIds = {
        responseId: imageElement?.dataset?.[PAGE_IMAGE_RESPONSE_ID_KEY] || null,
        draftId: imageElement?.dataset?.[PAGE_IMAGE_DRAFT_ID_KEY] || null,
        conversationId: imageElement?.dataset?.[PAGE_IMAGE_CONVERSATION_ID_KEY] || null
      };
      const resolvedImageAssetIds = imageAssetIds.responseId || imageAssetIds.draftId || imageAssetIds.conversationId ? imageAssetIds : extractGeminiImageAssetIds(imageElement);
      if (!assetIdsMatch(resolvedImageAssetIds, assetIds)) {
        continue;
      }
      const dataset = imageElement.dataset || (imageElement.dataset = {});
      if (dataset.gwrSourceUrl === normalizedSourceUrl) {
        const rememberedPreviewResult2 = resolveRememberedProcessedPreviewResult(normalizedSourceUrl, {
          imageSessionStore
        });
        if (rememberedPreviewResult2) {
          applyReadyImageState(imageElement, rememberedPreviewResult2.processedBlob, {
            imageSessionStore,
            processedMeta: rememberedPreviewResult2.processedMeta,
            processedFrom: rememberedPreviewResult2.processedFrom,
            processedSlot: "preview"
          });
        }
        continue;
      }
      dataset.gwrSourceUrl = normalizedSourceUrl;
      const rememberedPreviewResult = resolveRememberedProcessedPreviewResult(normalizedSourceUrl, {
        imageSessionStore
      });
      if (rememberedPreviewResult) {
        applyReadyImageState(imageElement, rememberedPreviewResult.processedBlob, {
          imageSessionStore,
          processedMeta: rememberedPreviewResult.processedMeta,
          processedFrom: rememberedPreviewResult.processedFrom,
          processedSlot: "preview"
        });
      }
      updatedCount += 1;
    }
    return updatedCount;
  }
  function bindProcessedPreviewResultToImages({
    root = document,
    sourceUrl = "",
    processedBlob = null,
    processedMeta = null,
    processedFrom = "request-preview",
    sessionKey = "",
    assetIds = null,
    imageSessionStore = getDefaultImageSessionStore()
  } = {}) {
    const normalizedSourceUrl = typeof sourceUrl === "string" ? normalizeGoogleusercontentImageUrl(sourceUrl.trim()) : "";
    if (!root || !normalizedSourceUrl || !(processedBlob instanceof Blob)) {
      return 0;
    }
    let updatedCount = 0;
    let rememberedSessionKey = typeof sessionKey === "string" ? sessionKey.trim() : "";
    for (const imageElement of collectBindableImages(root)) {
      const candidateSourceUrl = normalizeGoogleusercontentImageUrl(resolveCandidateImageUrl(imageElement) || "");
      if (candidateSourceUrl !== normalizedSourceUrl) {
        continue;
      }
      const dataset = imageElement.dataset || (imageElement.dataset = {});
      dataset.gwrSourceUrl ||= normalizedSourceUrl;
      applyReadyImageState(imageElement, processedBlob, {
        imageSessionStore,
        processedMeta,
        processedFrom,
        processedSlot: "preview"
      });
      if (!rememberedSessionKey) {
        const rememberedAssetIds = readAssetIdsFromImageDataset(imageElement) || extractGeminiImageAssetIds(imageElement);
        rememberedSessionKey = imageSessionStore.getOrCreateByAssetIds?.(rememberedAssetIds) || "";
      }
      updatedCount += 1;
    }
    rememberProcessedPreviewResult(normalizedSourceUrl, {
      sessionKey: rememberedSessionKey,
      assetIds,
      processedMeta,
      processedFrom
    }, {
      imageSessionStore
    });
    return updatedCount;
  }
  function buildPageImageSourceRequest({
    sourceUrl,
    assetIds = null,
    imageElement,
    fetchPreviewBlob,
    processWatermarkBlobImpl,
    removeWatermarkFromBlobImpl
  } = {}) {
    return {
      sourceUrl,
      assetIds,
      imageElement,
      fetchPreviewBlob,
      processWatermarkBlobImpl,
      removeWatermarkFromBlobImpl,
      captureRenderedImageBlob: imageElementToBlob,
      fetchBlobDirectImpl: fetchBlobDirect,
      validateBlob: loadImageFromBlob,
      fetchBlobFromBackgroundImpl: fetchBlobFromBackground
    };
  }
  function createPageImageReplacementController({
    logger = console,
    onLog = null,
    targetDocument = globalThis.document,
    imageSessionStore = getDefaultImageSessionStore(),
    fetchPreviewBlob = fetchBlobViaPageBridge,
    processPageImageSourceImpl = processPageImageSource,
    processWatermarkBlobImpl = processWatermarkBlob,
    removeWatermarkFromBlobImpl = removeWatermarkFromBlob,
    scheduleProcessingDrain = scheduleOnIdle,
    setTimeoutImpl = globalThis.setTimeout?.bind(globalThis) || null,
    clearTimeoutImpl = globalThis.clearTimeout?.bind(globalThis) || null
  } = {}) {
    const processing = /* @__PURE__ */ new WeakSet();
    const queued = /* @__PURE__ */ new WeakSet();
    const waitingForRenderable = /* @__PURE__ */ new WeakMap();
    const pendingImages = [];
    let observer = null;
    let drainScheduled = false;
    let drainActive = false;
    let recentImageSourceHint = null;
    function tryApplyRememberedPreviewResult(imageElement) {
      if (!imageElement || typeof imageElement !== "object") {
        return false;
      }
      const currentSourceUrl = String(resolveCandidateImageUrl(imageElement) || "").trim();
      const datasetSourceUrl = typeof imageElement?.dataset?.gwrSourceUrl === "string" ? imageElement.dataset.gwrSourceUrl.trim() : "";
      const stableSourceUrl = typeof imageElement?.dataset?.gwrStableSource === "string" ? imageElement.dataset.gwrStableSource.trim() : "";
      const candidateUrls = [datasetSourceUrl, stableSourceUrl, currentSourceUrl].filter(Boolean);
      for (const candidateUrl of candidateUrls) {
        const rememberedPreviewResult = resolveRememberedProcessedPreviewResult(candidateUrl, {
          imageSessionStore
        });
        if (!rememberedPreviewResult) {
          continue;
        }
        const dataset = imageElement.dataset || (imageElement.dataset = {});
        dataset.gwrSourceUrl ||= rememberedPreviewResult.sourceUrl;
        applyReadyImageState(imageElement, rememberedPreviewResult.processedBlob, {
          imageSessionStore,
          processedMeta: rememberedPreviewResult.processedMeta,
          processedFrom: rememberedPreviewResult.processedFrom,
          processedSlot: "preview"
        });
        return true;
      }
      return false;
    }
    function tryApplySessionProcessedResult(imageElement) {
      if (!imageElement || typeof imageElement !== "object") {
        return false;
      }
      const assetIds = extractGeminiImageAssetIds(imageElement);
      const sessionKey = imageSessionStore?.getOrCreateByAssetIds?.(assetIds) || "";
      if (!sessionKey) {
        return false;
      }
      const resource = imageSessionStore?.getBestResource?.(sessionKey, "display") || null;
      if (resource?.kind !== "processed" || !(resource.blob instanceof Blob)) {
        return false;
      }
      applyReadyImageState(imageElement, resource.blob, {
        imageSessionStore,
        processedMeta: resource.processedMeta ?? null,
        processedFrom: resource.source || "processed",
        processedSlot: resource.slot === "full" ? "full" : "preview"
      });
      return true;
    }
    function cleanupRenderableWait(imageElement) {
      const state = waitingForRenderable.get(imageElement);
      if (!state) return;
      if (typeof imageElement?.removeEventListener === "function") {
        imageElement.removeEventListener("load", state.handleReady);
        imageElement.removeEventListener("error", state.handleStop);
      }
      if (state.timeoutId !== null && typeof clearTimeoutImpl === "function") {
        clearTimeoutImpl(state.timeoutId);
      }
      waitingForRenderable.delete(imageElement);
    }
    function deferUntilRenderable(imageElement) {
      if (!imageElement || waitingForRenderable.has(imageElement)) return;
      const retry = () => {
        cleanupRenderableWait(imageElement);
        enqueueImage(imageElement);
      };
      const stopWaiting = () => {
        cleanupRenderableWait(imageElement);
      };
      const timeoutId = typeof setTimeoutImpl === "function" ? setTimeoutImpl(retry, PREVIEW_IMAGE_RENDER_RETRY_MS) : null;
      waitingForRenderable.set(imageElement, {
        handleReady: retry,
        handleStop: stopWaiting,
        timeoutId
      });
      if (typeof imageElement?.addEventListener === "function") {
        imageElement.addEventListener("load", retry, { once: true });
        imageElement.addEventListener("error", stopWaiting, { once: true });
      }
    }
    async function processImage(imageElement) {
      applyRecentImageSourceHintToImage(imageElement, recentImageSourceHint);
      if (tryApplyRememberedPreviewResult(imageElement)) {
        return;
      }
      if (tryApplySessionProcessedResult(imageElement)) {
        return;
      }
      const currentSourceUrl = String(resolveCandidateImageUrl(imageElement) || "").trim();
      if (currentSourceUrl && isBlobPageImageSource(currentSourceUrl) && !isPreviewImageRenderable(imageElement)) {
        deferUntilRenderable(imageElement);
        return;
      }
      cleanupRenderableWait(imageElement);
      const context = preparePageImageProcessing(imageElement, {
        processing,
        imageSessionStore
      });
      if (!context) return;
      const { sourceUrl, normalizedUrl, isPreviewSource, assetIds } = context;
      emitPageImageProcessingStart({
        logger,
        onLog,
        sourceUrl,
        normalizedUrl,
        isPreviewSource
      });
      try {
        const sourceResult = await processPageImageSourceImpl(buildPageImageSourceRequest({
          sourceUrl,
          assetIds,
          imageElement,
          fetchPreviewBlob,
          processWatermarkBlobImpl,
          removeWatermarkFromBlobImpl
        }));
        applyPageImageProcessingResult({
          imageElement,
          imageSessionStore,
          logger,
          onLog,
          sourceUrl,
          normalizedUrl,
          isPreviewSource,
          sourceResult
        });
      } catch (error) {
        handlePageImageProcessingFailure({
          imageElement,
          imageSessionStore,
          logger,
          onLog,
          sourceUrl,
          normalizedUrl,
          error
        });
      } finally {
        processing.delete(imageElement);
      }
    }
    async function drainQueue() {
      if (drainActive) return;
      drainActive = true;
      try {
        const imageElement = pendingImages.shift();
        if (!imageElement) return;
        queued.delete(imageElement);
        await processImage(imageElement);
      } finally {
        drainActive = false;
        if (pendingImages.length > 0) {
          scheduleDrain();
        }
      }
    }
    function scheduleDrain() {
      if (drainScheduled || drainActive) return;
      drainScheduled = true;
      scheduleProcessingDrain(() => {
        drainScheduled = false;
        void drainQueue();
      });
    }
    function enqueueImage(imageElement) {
      if (!imageElement) return;
      if (queued.has(imageElement) || processing.has(imageElement)) return;
      queued.add(imageElement);
      if (resolveImageSessionSurfaceType(imageElement) === "fullscreen") {
        pendingImages.unshift(imageElement);
      } else {
        pendingImages.push(imageElement);
      }
      scheduleDrain();
    }
    function processRoot(root = document) {
      for (const imageElement of collectCandidateImages(root)) {
        enqueueImage(imageElement);
      }
    }
    const batchProcessor = createRootBatchProcessor({ processRoot });
    const scheduleProcess = batchProcessor.schedule;
    function handlePointerIntent(event) {
      const hintedImage = resolveHintSourceImageFromEventTarget(event?.target);
      const nextHint = buildRecentImageSourceHint(hintedImage);
      if (!nextHint) {
        return;
      }
      recentImageSourceHint = nextHint;
    }
    function observe() {
      const root = targetDocument?.body || targetDocument?.documentElement;
      if (!root || observer) return;
      observer = new MutationObserver((mutations) => {
        handlePageImageMutations(mutations, {
          scheduleProcess,
          HTMLImageElementClass: HTMLImageElement
        });
      });
      observer.observe(root, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: OBSERVED_ATTRIBUTES
      });
    }
    function install() {
      processRoot(targetDocument);
      targetDocument?.addEventListener?.("pointerdown", handlePointerIntent, true);
      targetDocument?.addEventListener?.("click", handlePointerIntent, true);
      if (targetDocument?.readyState === "loading") {
        targetDocument.addEventListener("DOMContentLoaded", () => {
          observe();
          scheduleProcess(targetDocument);
        }, { once: true });
        return;
      }
      observe();
    }
    function dispose() {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      targetDocument?.removeEventListener?.("pointerdown", handlePointerIntent, true);
      targetDocument?.removeEventListener?.("click", handlePointerIntent, true);
    }
    return {
      install,
      dispose,
      processRoot
    };
  }
  function installPageImageReplacement(options = {}) {
    const controller = createPageImageReplacementController(options);
    controller.install();
    return controller;
  }

  // src/shared/imageSessionContext.js
  function mergeImageSessionAssetIds(...candidates) {
    const merged = {
      responseId: "",
      draftId: "",
      conversationId: ""
    };
    for (const candidate of candidates) {
      const normalizedCandidate = normalizeImageSessionAssetIds(candidate);
      if (!normalizedCandidate) {
        continue;
      }
      merged.responseId ||= normalizedCandidate.responseId || "";
      merged.draftId ||= normalizedCandidate.draftId || "";
      merged.conversationId ||= normalizedCandidate.conversationId || "";
    }
    return normalizeImageSessionAssetIds(merged);
  }
  function resolveImageElementFromTarget(target) {
    const normalizedTagName = typeof target?.tagName === "string" ? target.tagName.toUpperCase() : "";
    return normalizedTagName === "IMG" ? target : null;
  }
  function resolveImageSessionContext({
    action = "display",
    actionContext = null,
    target = null,
    imageElement = null,
    resolveImageElement = null,
    resolveAssetIds = extractGeminiImageAssetIds,
    imageSessionStore = getDefaultImageSessionStore()
  } = {}) {
    const resolvedActionContext = resolveCompatibleActionContext(actionContext);
    let resolvedImageElement = imageElement || resolvedActionContext?.imageElement || resolveImageElementFromTarget(target) || null;
    if (!resolvedImageElement && typeof resolveImageElement === "function") {
      resolvedImageElement = resolveImageElement(resolvedActionContext) || null;
    }
    const extractedImageAssetIds = typeof resolveAssetIds === "function" && resolvedImageElement ? resolveAssetIds(resolvedImageElement) : null;
    const extractedTargetAssetIds = typeof resolveAssetIds === "function" && target ? resolveAssetIds(target) : null;
    const assetIds = mergeImageSessionAssetIds(
      resolvedActionContext?.assetIds,
      extractedImageAssetIds,
      extractedTargetAssetIds
    );
    const explicitSessionKey = typeof resolvedActionContext?.sessionKey === "string" ? resolvedActionContext.sessionKey.trim() : "";
    const sessionKey = explicitSessionKey || imageSessionStore?.getOrCreateByAssetIds?.(assetIds) || buildImageSessionKey(assetIds);
    const sessionSnapshot = sessionKey ? imageSessionStore?.getSnapshot?.(sessionKey) || null : null;
    const mergedAssetIds = mergeImageSessionAssetIds(
      assetIds,
      sessionSnapshot?.assetIds
    );
    const resource = sessionKey ? imageSessionStore?.getBestResource?.(sessionKey, action) || null : null;
    const preferredImageElement = sessionKey ? imageSessionStore?.getPreferredElement?.(sessionKey, action) || null : null;
    if (preferredImageElement) {
      resolvedImageElement = preferredImageElement;
    }
    return {
      action,
      sessionKey: sessionKey || "",
      assetIds: mergedAssetIds,
      imageElement: resolvedImageElement,
      resource
    };
  }

  // src/userscript/clipboardHook.js
  function isImageMimeType(type) {
    return typeof type === "string" && /^image\//i.test(type);
  }
  function isBlobUrl(url) {
    return typeof url === "string" && /^blob:/i.test(url);
  }
  function hasClipboardImageItems(items) {
    return Array.from(items || []).some((item) => Array.isArray(item?.types) && item.types.some(isImageMimeType));
  }
  async function getFirstClipboardImageBlob(items) {
    for (const item of Array.from(items || [])) {
      const types = Array.isArray(item?.types) ? item.types.filter(isImageMimeType) : [];
      for (const type of types) {
        if (typeof item?.getType !== "function") {
          continue;
        }
        const blob = await item.getType(type);
        if (blob instanceof Blob) {
          return blob;
        }
      }
    }
    return null;
  }
  function isGeminiClipboardActionContext(actionContext) {
    if (!actionContext || typeof actionContext !== "object") {
      return false;
    }
    if (actionContext.action === "clipboard") {
      return true;
    }
    if (typeof actionContext.sessionKey === "string" && actionContext.sessionKey.trim()) {
      return true;
    }
    const assetIds = actionContext.assetIds;
    return Boolean(
      assetIds && typeof assetIds === "object" && (assetIds.responseId || assetIds.draftId || assetIds.conversationId)
    );
  }
  async function notifyActionCriticalFailure(onActionCriticalFailure, payload) {
    if (typeof onActionCriticalFailure !== "function") {
      return;
    }
    try {
      await onActionCriticalFailure(payload);
    } catch {
    }
  }
  async function createBlobFromObjectUrlImage(objectUrl, imageElement, targetWindow = globalThis) {
    const ImageClass = targetWindow?.Image || globalThis.Image;
    const documentRef = imageElement?.ownerDocument || targetWindow?.document || globalThis.document;
    if (typeof ImageClass !== "function" || !documentRef?.createElement) {
      throw new Error("Image decode fallback unavailable");
    }
    const image = new ImageClass();
    image.decoding = "async";
    image.src = objectUrl;
    if (typeof image.decode === "function") {
      await image.decode();
    } else {
      await new Promise((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("Failed to load processed object URL"));
      });
    }
    const width = Number(image.naturalWidth) || Number(image.width) || Number(imageElement?.naturalWidth) || Number(imageElement?.width) || 0;
    const height = Number(image.naturalHeight) || Number(image.height) || Number(imageElement?.naturalHeight) || Number(imageElement?.height) || 0;
    if (width <= 0 || height <= 0) {
      throw new Error("Processed object URL image has no renderable size");
    }
    const canvas = documentRef.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext?.("2d", { willReadFrequently: true });
    if (!context) {
      throw new Error("2D canvas context unavailable");
    }
    context.drawImage(image, 0, 0, width, height);
    return canvasToBlob(canvas, "image/png", {
      unavailableMessage: "Canvas toBlob unavailable",
      nullBlobMessage: "Canvas toBlob returned null"
    });
  }
  async function buildClipboardReplacementItems(items, replacementBlob, ClipboardItemClass) {
    const replacementItems = [];
    let replacedAny = false;
    for (const item of Array.from(items || [])) {
      const types = Array.isArray(item?.types) ? item.types.filter(Boolean) : [];
      if (!types.some(isImageMimeType) || typeof ClipboardItemClass !== "function") {
        replacementItems.push(item);
        continue;
      }
      const replacementData = {};
      for (const type of types) {
        if (isImageMimeType(type)) {
          continue;
        }
        if (typeof item.getType === "function") {
          replacementData[type] = item.getType(type);
        }
      }
      replacementData[replacementBlob.type || "image/png"] = replacementBlob;
      replacementItems.push(new ClipboardItemClass(replacementData));
      replacedAny = true;
    }
    return replacedAny ? replacementItems : items;
  }
  async function processClipboardImageBlobFallback(items, {
    processClipboardImageBlob = null,
    actionContext = null
  } = {}) {
    if (typeof processClipboardImageBlob !== "function") {
      return null;
    }
    const sourceBlob = await getFirstClipboardImageBlob(items);
    if (!(sourceBlob instanceof Blob)) {
      return null;
    }
    const result = await processClipboardImageBlob(sourceBlob, {
      actionContext,
      items
    });
    if (result instanceof Blob) {
      return result;
    }
    return result?.processedBlob instanceof Blob ? result.processedBlob : null;
  }
  async function resolveProcessedClipboardBlob({
    actionContext = null,
    resolveImageElement,
    imageSessionStore = getDefaultImageSessionStore(),
    fetchBlobDirect: fetchBlobDirect2,
    resolveBlobViaImageElement,
    requireFullProcessedResource = false
  }) {
    const sessionContext = resolveImageSessionContext({
      action: "clipboard",
      actionContext,
      resolveImageElement,
      imageSessionStore
    });
    const imageElement = sessionContext?.imageElement || actionContext?.imageElement || null;
    const sessionBlob = sessionContext?.resource?.kind === "processed" && sessionContext.resource.blob instanceof Blob ? sessionContext.resource.blob : null;
    if (sessionBlob) {
      return sessionBlob;
    }
    const processedResource = sessionContext?.resource?.kind === "processed" ? sessionContext.resource : null;
    const processedImageElementObjectUrl = typeof imageElement?.dataset?.gwrWatermarkObjectUrl === "string" ? imageElement.dataset.gwrWatermarkObjectUrl.trim() : "";
    const canReuseProcessedImageElementFallback = Boolean(
      processedImageElementObjectUrl && (!requireFullProcessedResource || !sessionContext?.resource || sessionContext.resource.kind === "preview" || sessionContext.resource.kind === "blob")
    );
    if (requireFullProcessedResource && !processedResource && !canReuseProcessedImageElementFallback) {
      return null;
    }
    const resourceUrl = processedResource && typeof sessionContext.resource.url === "string" ? sessionContext.resource.url.trim() : "";
    const objectUrl = resourceUrl || (canReuseProcessedImageElementFallback ? processedImageElementObjectUrl : "");
    if (!objectUrl) {
      return null;
    }
    if (imageElement && isBlobUrl(objectUrl) && typeof resolveBlobViaImageElement === "function") {
      try {
        return await resolveBlobViaImageElement({
          objectUrl,
          imageElement
        });
      } catch (error) {
        if (!requireFullProcessedResource && typeof fetchBlobDirect2 === "function") {
          return fetchBlobDirect2(objectUrl);
        }
        throw error;
      }
    }
    if (typeof fetchBlobDirect2 !== "function") {
      return null;
    }
    return fetchBlobDirect2(objectUrl);
  }
  function installGeminiClipboardImageHook(targetWindow, {
    provideActionContext = null,
    getActionContext = () => null,
    resolveImageElement = null,
    imageSessionStore = getDefaultImageSessionStore(),
    onActionCriticalFailure = null,
    onProcessedBlobResolved = null,
    processClipboardImageBlob = null,
    fetchBlobDirect: fetchBlobDirect2 = async (url) => {
      const response = await fetch(url);
      return response.blob();
    },
    resolveBlobViaImageElement = ({ objectUrl, imageElement }) => createBlobFromObjectUrlImage(objectUrl, imageElement, targetWindow),
    logger = console
  } = {}) {
    const clipboard = targetWindow?.navigator?.clipboard;
    if (!clipboard || typeof clipboard.write !== "function") {
      return () => {
      };
    }
    const originalWrite = clipboard.write.bind(clipboard);
    const ClipboardItemClass = targetWindow?.ClipboardItem || globalThis.ClipboardItem;
    const resolveActionContextProvider = typeof provideActionContext === "function" ? provideActionContext : createActionContextProvider({ getActionContext });
    const hookedWrite = async function gwrClipboardWriteHook(items) {
      const actionContext = resolveActionContextProvider();
      const containsImageItems = hasClipboardImageItems(items);
      const requiresOriginalGeminiBlob = containsImageItems && isGeminiClipboardActionContext(actionContext);
      let clipboardResolutionError = null;
      try {
        if (!containsImageItems) {
          return originalWrite(items);
        }
        let processedBlob = null;
        try {
          processedBlob = await resolveProcessedClipboardBlob({
            actionContext,
            resolveImageElement,
            imageSessionStore,
            fetchBlobDirect: fetchBlobDirect2,
            resolveBlobViaImageElement,
            requireFullProcessedResource: requiresOriginalGeminiBlob
          });
        } catch (error) {
          clipboardResolutionError = error;
        }
        if (!processedBlob && requiresOriginalGeminiBlob) {
          processedBlob = await processClipboardImageBlobFallback(items, {
            processClipboardImageBlob,
            actionContext
          });
          if (processedBlob && typeof onProcessedBlobResolved === "function") {
            await onProcessedBlobResolved({
              actionContext,
              processedBlob
            });
          }
        }
        if (!processedBlob) {
          if (requiresOriginalGeminiBlob) {
            throw clipboardResolutionError || new Error("Original image is unavailable for clipboard processing");
          }
          return originalWrite(items);
        }
        const replacementItems = await buildClipboardReplacementItems(
          items,
          processedBlob,
          ClipboardItemClass
        );
        return originalWrite(replacementItems);
      } catch (error) {
        logger?.warn?.("[Gemini Watermark Remover] Clipboard image hook failed, falling back:", error);
        if (requiresOriginalGeminiBlob) {
          await notifyActionCriticalFailure(onActionCriticalFailure, {
            error,
            actionContext,
            items
          });
          throw error;
        }
        return originalWrite(items);
      }
    };
    clipboard.write = hookedWrite;
    return () => {
      if (clipboard.write === hookedWrite) {
        clipboard.write = originalWrite;
      }
    };
  }

  // src/userscript/actionContext.js
  function assetIdsMatch2(candidate = null, target = null) {
    if (!candidate || !target) {
      return false;
    }
    if (candidate.draftId && target.draftId) {
      return candidate.draftId === target.draftId;
    }
    return Boolean(
      candidate.responseId && target.responseId && candidate.responseId === target.responseId && candidate.conversationId && target.conversationId && candidate.conversationId === target.conversationId
    );
  }
  function findGeminiImageElementForAssetIds(root, assetIds) {
    if (!root || !assetIds || typeof root.querySelectorAll !== "function") {
      return null;
    }
    let fallbackMatch = null;
    for (const imageElement of root.querySelectorAll(getGeminiImageQuerySelector())) {
      if (!assetIdsMatch2(extractGeminiImageAssetIds(imageElement), assetIds)) {
        continue;
      }
      if (imageElement?.dataset?.gwrWatermarkObjectUrl) {
        return imageElement;
      }
      fallbackMatch ||= imageElement;
    }
    return fallbackMatch;
  }
  function findGeminiImageElementForSourceUrl(root, sourceUrl = "") {
    if (!root || typeof root.querySelectorAll !== "function") {
      return null;
    }
    const normalizedTargetUrl = typeof sourceUrl === "string" ? normalizeGoogleusercontentImageUrl(sourceUrl.trim()) : "";
    if (!normalizedTargetUrl) {
      return null;
    }
    let fallbackMatch = null;
    const unboundBlobCandidates = [];
    for (const imageElement of root.querySelectorAll(getGeminiImageQuerySelector())) {
      const candidateUrl = normalizeGoogleusercontentImageUrl(resolveCandidateImageUrl(imageElement) || "");
      if (!candidateUrl || candidateUrl !== normalizedTargetUrl) {
        const currentSrc = typeof imageElement?.currentSrc === "string" ? imageElement.currentSrc.trim() : "";
        const src = typeof imageElement?.src === "string" ? imageElement.src.trim() : "";
        const hasExplicitSource = typeof imageElement?.dataset?.gwrSourceUrl === "string" && imageElement.dataset.gwrSourceUrl.trim();
        if (!hasExplicitSource && (currentSrc.startsWith("blob:") || src.startsWith("blob:"))) {
          unboundBlobCandidates.push(imageElement);
        }
        continue;
      }
      if (imageElement?.dataset?.gwrWatermarkObjectUrl) {
        return imageElement;
      }
      fallbackMatch ||= imageElement;
    }
    if (!fallbackMatch && unboundBlobCandidates.length === 1) {
      return unboundBlobCandidates[0];
    }
    return fallbackMatch;
  }
  function collectCandidateImagesFromRoot(root) {
    if (!root || typeof root !== "object") {
      return [];
    }
    const candidates = [];
    if (typeof root.tagName === "string" && root.tagName.toUpperCase() === "IMG") {
      candidates.push(root);
    }
    if (typeof root.querySelectorAll === "function") {
      candidates.push(...root.querySelectorAll("img"));
    }
    return candidates.filter(Boolean);
  }
  function findPreferredGeminiImageElement(root, assetIds) {
    const candidates = collectCandidateImagesFromRoot(root);
    if (candidates.length === 0) {
      return null;
    }
    const matchingAssetCandidate = assetIds ? candidates.find((imageElement) => assetIdsMatch2(extractGeminiImageAssetIds(imageElement), assetIds)) : null;
    const processedMatchingAssetCandidate = matchingAssetCandidate?.dataset?.gwrWatermarkObjectUrl ? matchingAssetCandidate : null;
    if (processedMatchingAssetCandidate) {
      return processedMatchingAssetCandidate;
    }
    if (matchingAssetCandidate) {
      return matchingAssetCandidate;
    }
    const processedProcessableCandidate = candidates.find((imageElement) => typeof imageElement?.dataset?.gwrWatermarkObjectUrl === "string" && imageElement.dataset.gwrWatermarkObjectUrl.trim());
    if (processedProcessableCandidate) {
      return processedProcessableCandidate;
    }
    return candidates[0] || null;
  }
  function findNearbyGeminiImageElement(targetWindow, target, assetIds) {
    const buttonLike = typeof target?.closest === "function" ? target.closest('button,[role="button"]') : null;
    const globalAssetMatch = assetIds ? findGeminiImageElementForAssetIds(targetWindow?.document || document, assetIds) : null;
    const candidateRoots = [
      buttonLike?.closest?.("generated-image,.generated-image-container"),
      buttonLike?.closest?.("single-image"),
      buttonLike?.closest?.('expansion-dialog,[role="dialog"],.image-expansion-dialog-panel,.cdk-overlay-pane'),
      buttonLike?.closest?.("[data-test-draft-id]")
    ].filter(Boolean);
    for (const root of candidateRoots) {
      const imageElement = findPreferredGeminiImageElement(root, assetIds);
      if (imageElement?.dataset?.gwrWatermarkObjectUrl) {
        return imageElement;
      }
      if (globalAssetMatch?.dataset?.gwrWatermarkObjectUrl) {
        return globalAssetMatch;
      }
      if (imageElement) {
        return imageElement;
      }
    }
    return globalAssetMatch;
  }
  function createGeminiActionContextResolver({
    targetWindow,
    imageSessionStore = getDefaultImageSessionStore()
  } = {}) {
    function resolveActionContext(target, {
      action = "display"
    } = {}) {
      const initialImageElement = findNearbyGeminiImageElement(targetWindow, target, null);
      const initialContext = resolveImageSessionContext({
        action,
        target,
        imageElement: initialImageElement,
        imageSessionStore
      });
      const preferredImageElement = initialContext?.assetIds ? findNearbyGeminiImageElement(targetWindow, target, initialContext.assetIds) : null;
      if (!preferredImageElement || preferredImageElement === initialImageElement) {
        return initialContext;
      }
      return resolveImageSessionContext({
        action,
        target,
        imageElement: preferredImageElement,
        imageSessionStore
      });
    }
    function resolveImageElement(actionContext = null) {
      if (actionContext?.imageElement) {
        return actionContext.imageElement;
      }
      const assetIds = actionContext?.assetIds || null;
      const target = actionContext?.target || null;
      return findNearbyGeminiImageElement(targetWindow, target, assetIds);
    }
    return {
      resolveActionContext,
      resolveImageElement
    };
  }

  // src/userscript/downloadHook.js
  function buildHookRequestArgs(args, normalizedUrl) {
    const nextArgs = [...args];
    const input = nextArgs[0];
    const init = nextArgs[1];
    if (typeof input === "string") {
      nextArgs[0] = normalizedUrl;
      if (init && typeof init === "object") {
        nextArgs[1] = {
          ...init,
          credentials: "omit"
        };
      }
      return nextArgs;
    }
    if (typeof Request !== "undefined" && input instanceof Request) {
      nextArgs[0] = new Request(new Request(normalizedUrl, input), {
        credentials: "omit"
      });
      if (init && typeof init === "object") {
        nextArgs[1] = {
          ...init,
          credentials: "omit"
        };
      }
      return nextArgs;
    }
    nextArgs[0] = normalizedUrl;
    if (init && typeof init === "object") {
      nextArgs[1] = {
        ...init,
        credentials: "omit"
      };
    }
    return nextArgs;
  }
  function hasHeaderValue(headersLike, headerName) {
    if (!headersLike) return false;
    const normalizedHeaderName = String(headerName || "").toLowerCase();
    if (typeof Headers !== "undefined" && headersLike instanceof Headers) {
      return headersLike.get(normalizedHeaderName) === "1";
    }
    if (Array.isArray(headersLike)) {
      return headersLike.some(([name, value]) => String(name || "").toLowerCase() === normalizedHeaderName && String(value || "") === "1");
    }
    if (typeof headersLike === "object") {
      for (const [name, value] of Object.entries(headersLike)) {
        if (String(name || "").toLowerCase() === normalizedHeaderName && String(value || "") === "1") {
          return true;
        }
      }
    }
    return false;
  }
  function shouldBypassHook(args) {
    const input = args[0];
    const init = args[1];
    if (init?.gwrBypass === true) {
      return true;
    }
    if (input && typeof input === "object" && input.gwrBypass === true) {
      return true;
    }
    if (typeof Request !== "undefined" && input instanceof Request && input.headers?.get("x-gwr-bypass") === "1") {
      return true;
    }
    return hasHeaderValue(init?.headers, "x-gwr-bypass");
  }
  function buildProcessedResponse(response, blob) {
    const headers = new Headers(response.headers);
    if (blob.type) {
      headers.set("content-type", blob.type);
    }
    return new Response(blob, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }
  function buildDirectBlobResponse(blob, mimeType = "") {
    const headers = new Headers();
    const resolvedMimeType = mimeType || blob?.type || "application/octet-stream";
    if (resolvedMimeType) {
      headers.set("content-type", resolvedMimeType);
    }
    return new Response(blob, {
      status: 200,
      statusText: "OK",
      headers
    });
  }
  function isImageResponse(response) {
    const contentType = response?.headers?.get?.("content-type") || "";
    if (!contentType) {
      return true;
    }
    return /^image\//i.test(contentType);
  }
  function serializeResponseHeaders(headers) {
    const entries = {};
    if (!headers || typeof headers.forEach !== "function") {
      return entries;
    }
    headers.forEach((value, key) => {
      entries[key] = value;
    });
    return entries;
  }
  function shouldReuseProcessedDownloadResource(actionContext) {
    return actionContext?.action === "download" && actionContext?.resource?.kind === "processed" && actionContext?.resource?.slot === "full" && actionContext.resource.blob instanceof Blob;
  }
  async function notifyActionCriticalFailure2(onActionCriticalFailure, payload) {
    if (typeof onActionCriticalFailure !== "function") {
      return;
    }
    try {
      await onActionCriticalFailure(payload);
    } catch {
    }
  }
  var DOWNLOAD_ACTION_LABEL_PATTERN = /(download|copy|下载|复制)/i;
  var COPY_ACTION_LABEL_PATTERN = /(copy|复制)/i;
  var EXPLICIT_DOWNLOAD_ACTION_LABEL_PATTERN = /(download|下载)/i;
  var INTENT_EVENT_TYPES = ["click", "keydown"];
  var DEFAULT_INTENT_WINDOW_MS = 5e3;
  var DEFAULT_DOWNLOAD_STICKY_WINDOW_MS = 3e4;
  var GEMINI_DOWNLOAD_RPC_HOST = "gemini.google.com";
  var GEMINI_DOWNLOAD_RPC_PATH = "/_/BardChatUi/data/batchexecute";
  var GEMINI_GOOGLEUSERCONTENT_URL_PATTERN = /https:(?:(?:\\\\\/)|(?:\\\/)|\/){2}[^\s"'\]]*googleusercontent\.com(?:(?:\\\\\/)|(?:\\\/)|\/)[^\s"'\]]+/gi;
  var GEMINI_RESPONSE_ID_PATTERN = /\br_[a-z0-9]+\b/i;
  var GEMINI_DRAFT_ID_PATTERN = /\brc_[a-z0-9]+\b/i;
  var GEMINI_CONVERSATION_ID_PATTERN = /\bc_[a-z0-9]+\b/i;
  var GEMINI_RESPONSE_BINDING_PATTERN = /(?<conversationId>c_[a-z0-9]+)[\s\S]{0,96}?(?<responseId>r_[a-z0-9]+)[\s\S]{0,96}?(?<draftId>rc_[a-z0-9]+)/gi;
  var GEMINI_DRAFT_URL_BLOCK_PATTERN = /(?<draftId>rc_[a-z0-9]+)(?:(?:\\\\")|")?,\[(?:(?:\\\\")|")http:\/\/googleusercontent\.com\/image_generation_content\/\d+(?:(?:\\\\")|")?\][\s\S]{0,2400}?(?<discoveredUrl>https:(?:(?:\\\\\/)|(?:\\\/)|\/){2}[^\s"'\]]*googleusercontent\.com(?:(?:\\\\\/)|(?:\\\/)|\/)[^\s"'\]]+)/gi;
  var GEMINI_XHR_HOOK_STATE = Symbol("gwrGeminiRpcXhrState");
  var GEMINI_XHR_HOOK_LISTENER = Symbol("gwrGeminiRpcXhrListener");
  function normalizeActionLabel(value) {
    return typeof value === "string" ? value.trim() : "";
  }
  function extractIntentCandidateUrl(candidate) {
    if (typeof candidate === "string") {
      return candidate.trim();
    }
    if (!candidate || typeof candidate !== "object") {
      return "";
    }
    if (typeof candidate.normalizedUrl === "string" && candidate.normalizedUrl.trim()) {
      return candidate.normalizedUrl.trim();
    }
    if (typeof candidate.url === "string" && candidate.url.trim()) {
      return candidate.url.trim();
    }
    return "";
  }
  function isGeminiDownloadAssetUrl(url) {
    return classifyGeminiAssetUrl(url)?.isDownload === true;
  }
  function collectButtonLikeLabels(element) {
    if (!element || typeof element !== "object") {
      return [];
    }
    const button = typeof element.closest === "function" ? element.closest('button,[role="button"]') : null;
    if (!button || typeof button !== "object") {
      return [];
    }
    return [
      button.getAttribute?.("aria-label") || "",
      button.getAttribute?.("title") || "",
      button.innerText || "",
      button.textContent || ""
    ].map(normalizeActionLabel).filter(Boolean);
  }
  function isGeminiDownloadActionTarget(target) {
    return collectButtonLikeLabels(target).some((label) => DOWNLOAD_ACTION_LABEL_PATTERN.test(label));
  }
  function resolveGeminiActionKind(target) {
    const labels = collectButtonLikeLabels(target);
    if (labels.some((label) => COPY_ACTION_LABEL_PATTERN.test(label))) {
      return "clipboard";
    }
    if (labels.some((label) => EXPLICIT_DOWNLOAD_ACTION_LABEL_PATTERN.test(label))) {
      return "download";
    }
    return "";
  }
  function createGeminiDownloadIntentGate({
    targetWindow = globalThis,
    now = () => Date.now(),
    windowMs = DEFAULT_INTENT_WINDOW_MS,
    downloadWindowMs = DEFAULT_DOWNLOAD_STICKY_WINDOW_MS,
    resolveActionContext = null
  } = {}) {
    let armedUntil = 0;
    let downloadStickyUntil = 0;
    let recentActionContext = null;
    let recentIntentTarget = null;
    function cloneActionContext(actionContext = null) {
      return actionContext && typeof actionContext === "object" ? { ...actionContext } : null;
    }
    function arm(actionContext = null, target = null) {
      armedUntil = Math.max(armedUntil, now() + windowMs);
      recentActionContext = cloneActionContext(actionContext);
      recentIntentTarget = target || recentIntentTarget || null;
      const resolvedActionKind = actionContext?.action || resolveGeminiActionKind(target) || "";
      if (resolvedActionKind === "download") {
        downloadStickyUntil = Math.max(
          downloadStickyUntil,
          now() + Math.max(windowMs, downloadWindowMs)
        );
        return;
      }
      downloadStickyUntil = 0;
    }
    function hasStickyDownloadIntent(candidate = null) {
      if (now() > downloadStickyUntil) {
        return false;
      }
      return isGeminiDownloadAssetUrl(extractIntentCandidateUrl(candidate));
    }
    function hasRecentIntent(candidate = null) {
      return now() <= armedUntil || hasStickyDownloadIntent(candidate);
    }
    function getRecentActionContext(candidate = null) {
      if (!hasRecentIntent(candidate)) {
        return null;
      }
      if (recentIntentTarget && typeof resolveActionContext === "function") {
        const refreshedActionContext = cloneActionContext(
          resolveActionContext(recentIntentTarget, null)
        );
        if (refreshedActionContext) {
          recentActionContext = refreshedActionContext;
          return refreshedActionContext;
        }
      }
      return recentActionContext;
    }
    function release(candidate = null) {
      if (candidate == null || isGeminiDownloadAssetUrl(extractIntentCandidateUrl(candidate))) {
        armedUntil = 0;
        downloadStickyUntil = 0;
        recentActionContext = null;
        recentIntentTarget = null;
      }
    }
    function handleEvent(event) {
      if (!event || typeof event !== "object") {
        return;
      }
      if (event.type === "keydown") {
        const key = typeof event.key === "string" ? event.key : "";
        if (key && key !== "Enter" && key !== " ") {
          return;
        }
      }
      if (isGeminiDownloadActionTarget(event.target)) {
        const actionContext = typeof resolveActionContext === "function" ? resolveActionContext(event.target, event) : null;
        arm(actionContext, event.target);
      }
    }
    for (const eventType of INTENT_EVENT_TYPES) {
      targetWindow?.addEventListener?.(eventType, handleEvent, true);
    }
    return {
      arm,
      hasRecentIntent,
      getRecentActionContext,
      release,
      handleEvent,
      dispose() {
        for (const eventType of INTENT_EVENT_TYPES) {
          targetWindow?.removeEventListener?.(eventType, handleEvent, true);
        }
      }
    };
  }
  function isGeminiBatchExecuteUrl(url) {
    if (typeof url !== "string" || url.length === 0) {
      return false;
    }
    try {
      const parsed = new URL(url);
      return parsed.hostname === GEMINI_DOWNLOAD_RPC_HOST && parsed.pathname === GEMINI_DOWNLOAD_RPC_PATH;
    } catch {
      return false;
    }
  }
  function decodeEscapedRpcUrl(rawUrl) {
    let decodedUrl = String(rawUrl || "").trim();
    if (!decodedUrl) {
      return "";
    }
    decodedUrl = decodedUrl.replace(/\\u003d/gi, "=").replace(/\\u0026/gi, "&").replace(/\\u002f/gi, "/").replace(/\\u003f/gi, "?").replace(/\\u003a/gi, ":");
    let previous = "";
    while (decodedUrl !== previous) {
      previous = decodedUrl;
      decodedUrl = decodedUrl.replace(/\\\\\//g, "/").replace(/\\\//g, "/");
    }
    return decodedUrl.replace(/[\\"]+$/g, "").trim();
  }
  function decodeRpcRequestBodyText(rawText) {
    let decodedText = String(rawText || "").trim();
    if (!decodedText) {
      return "";
    }
    let previous = "";
    let attempts = 0;
    while (decodedText !== previous && attempts < 3) {
      previous = decodedText;
      attempts += 1;
      try {
        decodedText = decodeURIComponent(decodedText.replace(/\+/g, "%20"));
      } catch {
        break;
      }
    }
    return decodedText;
  }
  function matchGeminiAssetIds(text) {
    if (typeof text !== "string" || text.length === 0) {
      return null;
    }
    const responseId = text.match(GEMINI_RESPONSE_ID_PATTERN)?.[0] || null;
    const draftId = text.match(GEMINI_DRAFT_ID_PATTERN)?.[0] || null;
    const conversationId = text.match(GEMINI_CONVERSATION_ID_PATTERN)?.[0] || null;
    if (!responseId && !draftId && !conversationId) {
      return null;
    }
    return {
      responseId,
      draftId,
      conversationId
    };
  }
  function extractGeminiAssetIdsFromRpcRequestBody(body) {
    const candidateTexts = [];
    if (typeof body === "string") {
      candidateTexts.push(body);
      try {
        const searchParams = new URLSearchParams(body);
        const requestPayload = searchParams.get("f.req");
        if (requestPayload) {
          candidateTexts.push(requestPayload);
        }
      } catch {
      }
    } else if (body instanceof URLSearchParams) {
      candidateTexts.push(body.toString());
      const requestPayload = body.get("f.req");
      if (requestPayload) {
        candidateTexts.push(requestPayload);
      }
    } else {
      return null;
    }
    for (const candidateText of candidateTexts) {
      const assetIds = matchGeminiAssetIds(candidateText) || matchGeminiAssetIds(decodeRpcRequestBodyText(candidateText));
      if (assetIds) {
        return assetIds;
      }
    }
    return null;
  }
  async function extractGeminiAssetIdsFromRpcRequestArgs(args) {
    const input = args[0];
    const init = args[1];
    const initBodyAssetIds = extractGeminiAssetIdsFromRpcRequestBody(init?.body);
    if (initBodyAssetIds) {
      return initBodyAssetIds;
    }
    if (typeof Request !== "undefined" && input instanceof Request) {
      try {
        const requestText = await input.clone().text();
        return extractGeminiAssetIdsFromRpcRequestBody(requestText);
      } catch {
        return null;
      }
    }
    return null;
  }
  function extractGeminiOriginalAssetUrlsFromResponseText(responseText) {
    if (typeof responseText !== "string" || responseText.length === 0) {
      return [];
    }
    const discoveredUrls = /* @__PURE__ */ new Set();
    for (const match of responseText.matchAll(GEMINI_GOOGLEUSERCONTENT_URL_PATTERN)) {
      const candidateUrl = decodeEscapedRpcUrl(match[0]);
      const normalizedUrl = normalizeGoogleusercontentImageUrl(candidateUrl);
      if (!isGeminiOriginalAssetUrl(normalizedUrl)) {
        continue;
      }
      discoveredUrls.add(normalizedUrl);
    }
    return Array.from(discoveredUrls);
  }
  function extractGeminiGeneratedAssetUrlsFromResponseText(responseText) {
    if (typeof responseText !== "string" || responseText.length === 0) {
      return [];
    }
    const discoveredUrls = /* @__PURE__ */ new Set();
    for (const match of responseText.matchAll(GEMINI_GOOGLEUSERCONTENT_URL_PATTERN)) {
      const candidateUrl = decodeEscapedRpcUrl(match[0]);
      const normalizedUrl = normalizeGoogleusercontentImageUrl(candidateUrl);
      if (!isGeminiGeneratedAssetUrl(normalizedUrl)) {
        continue;
      }
      discoveredUrls.add(normalizedUrl);
    }
    return Array.from(discoveredUrls);
  }
  function parseGeminiHistoryPayloadsFromResponseText(responseText) {
    if (typeof responseText !== "string" || responseText.length === 0) {
      return [];
    }
    const payloads = [];
    for (const line of responseText.split(/\r?\n/)) {
      const trimmedLine = line.trim();
      if (!trimmedLine.startsWith("[[")) {
        continue;
      }
      let parsedLine = null;
      try {
        parsedLine = JSON.parse(trimmedLine);
      } catch {
        continue;
      }
      if (!Array.isArray(parsedLine)) {
        continue;
      }
      for (const entry of parsedLine) {
        const rpcId = Array.isArray(entry) ? entry[1] : "";
        const innerPayloadText = Array.isArray(entry) ? entry[2] : "";
        if (rpcId !== "hNvQHb" || typeof innerPayloadText !== "string" || innerPayloadText.length === 0) {
          continue;
        }
        try {
          const innerPayload = JSON.parse(innerPayloadText);
          if (Array.isArray(innerPayload)) {
            payloads.push(innerPayload);
          }
        } catch {
        }
      }
    }
    return payloads;
  }
  function isGeminiResponseTuple(value) {
    return Array.isArray(value) && value.length >= 2 && typeof value[0] === "string" && value[0].startsWith("c_") && typeof value[1] === "string" && value[1].startsWith("r_");
  }
  function collectGeminiResponseSequence(node, sequence = [], seen = /* @__PURE__ */ new Map(), state = {
    order: 0
  }) {
    if (!Array.isArray(node)) {
      return sequence;
    }
    if (isGeminiResponseTuple(node)) {
      const conversationId = node[0];
      const responseId = node[1];
      const draftId = typeof node[2] === "string" && node[2].startsWith("rc_") ? node[2] : null;
      const responseKey = `${conversationId}|${responseId}`;
      const tupleOrder = state.order;
      state.order += 1;
      const existing = seen.get(responseKey);
      if (existing) {
        if (!existing.draftId && draftId) {
          existing.draftId = draftId;
          existing.firstDraftOrder = tupleOrder;
        }
        return sequence;
      }
      const entry = {
        conversationId,
        responseId,
        draftId,
        firstOrder: tupleOrder,
        firstDraftOrder: draftId ? tupleOrder : Number.POSITIVE_INFINITY
      };
      seen.set(responseKey, entry);
      sequence.push(entry);
      return sequence;
    }
    for (const item of node) {
      collectGeminiResponseSequence(item, sequence, seen, state);
    }
    return sequence;
  }
  function collectGeminiGeneratedUrlsFromParsedNode(node, urls = /* @__PURE__ */ new Set()) {
    if (typeof node === "string") {
      const normalizedUrl = normalizeGoogleusercontentImageUrl(decodeEscapedRpcUrl(node));
      if (isGeminiGeneratedAssetUrl(normalizedUrl)) {
        urls.add(normalizedUrl);
      }
      return urls;
    }
    if (!Array.isArray(node)) {
      if (node && typeof node === "object") {
        for (const value of Object.values(node)) {
          collectGeminiGeneratedUrlsFromParsedNode(value, urls);
        }
      }
      return urls;
    }
    for (const item of node) {
      collectGeminiGeneratedUrlsFromParsedNode(item, urls);
    }
    return urls;
  }
  function collectGeminiDraftBlocksFromParsedNode(node, blocks = []) {
    if (!Array.isArray(node)) {
      return blocks;
    }
    if (typeof node[0] === "string" && node[0].startsWith("rc_")) {
      const discoveredUrls = Array.from(collectGeminiGeneratedUrlsFromParsedNode(node));
      if (discoveredUrls.length > 0) {
        blocks.push({
          draftId: node[0],
          discoveredUrls
        });
      }
      return blocks;
    }
    for (const item of node) {
      collectGeminiDraftBlocksFromParsedNode(item, blocks);
    }
    return blocks;
  }
  function collectGeminiDraftIdsFromParsedNode(node, draftIds = []) {
    if (!Array.isArray(node)) {
      return draftIds;
    }
    if (typeof node[0] === "string" && node[0].startsWith("rc_")) {
      draftIds.push(node[0]);
    }
    for (const item of node) {
      collectGeminiDraftIdsFromParsedNode(item, draftIds);
    }
    return draftIds;
  }
  function extractGeminiAssetBindingsFromParsedHistorySegments(node, bindings = [], seen = /* @__PURE__ */ new Set()) {
    if (!Array.isArray(node)) {
      return bindings;
    }
    const immediateResponses = node.filter(isGeminiResponseTuple);
    const discoveredUrls = Array.from(collectGeminiGeneratedUrlsFromParsedNode(node));
    const draftIds = collectGeminiDraftIdsFromParsedNode(node);
    if (immediateResponses.length > 0 && discoveredUrls.length > 0 && draftIds.length > 0) {
      const leadingResponse = immediateResponses[0];
      const responseDraftId = typeof leadingResponse[2] === "string" && leadingResponse[2].startsWith("rc_") ? leadingResponse[2] : null;
      const resolvedDraftId = draftIds[draftIds.length - 1] || responseDraftId || null;
      const conversationId = leadingResponse[0];
      const responseId = leadingResponse[1];
      for (const discoveredUrl of discoveredUrls) {
        const bindingKey = `${conversationId || ""}|${responseId || ""}|${resolvedDraftId || ""}|${discoveredUrl}`;
        if (seen.has(bindingKey)) {
          continue;
        }
        seen.add(bindingKey);
        bindings.push({
          discoveredUrl,
          assetIds: {
            responseId,
            draftId: resolvedDraftId,
            conversationId
          }
        });
      }
      return bindings;
    }
    for (const child of node) {
      extractGeminiAssetBindingsFromParsedHistorySegments(child, bindings, seen);
    }
    return bindings;
  }
  function extractGeminiAssetBindingsFromParsedHistoryNode(historyNode) {
    if (!Array.isArray(historyNode)) {
      return [];
    }
    const responseSequence = collectGeminiResponseSequence(historyNode).slice().sort((left, right) => {
      const leftOrder = Number.isFinite(left.firstDraftOrder) ? left.firstDraftOrder : left.firstOrder;
      const rightOrder = Number.isFinite(right.firstDraftOrder) ? right.firstDraftOrder : right.firstOrder;
      return leftOrder - rightOrder;
    });
    const draftBlocks = collectGeminiDraftBlocksFromParsedNode(historyNode);
    if (responseSequence.length > 0 && draftBlocks.length > 0) {
      const remainingResponseEntries = [...responseSequence];
      const responseEntriesByDraftId = /* @__PURE__ */ new Map();
      for (const responseEntry of responseSequence) {
        if (!responseEntry.draftId) {
          continue;
        }
        const existingEntries = responseEntriesByDraftId.get(responseEntry.draftId);
        if (existingEntries) {
          existingEntries.push(responseEntry);
        } else {
          responseEntriesByDraftId.set(responseEntry.draftId, [responseEntry]);
        }
      }
      const bindings = [];
      for (const draftBlock of draftBlocks) {
        const directDraftMatches = draftBlock.draftId ? responseEntriesByDraftId.get(draftBlock.draftId) || [] : [];
        const responseEntry = directDraftMatches.shift() || remainingResponseEntries.shift();
        if (!responseEntry) {
          continue;
        }
        const matchedResponseIndex = remainingResponseEntries.indexOf(responseEntry);
        if (matchedResponseIndex >= 0) {
          remainingResponseEntries.splice(matchedResponseIndex, 1);
        }
        const resolvedDraftId = responseSequence.length === 1 && draftBlocks.length === 1 && responseEntry.draftId ? responseEntry.draftId : draftBlock.draftId || responseEntry.draftId || null;
        for (const discoveredUrl of draftBlock.discoveredUrls) {
          bindings.push({
            discoveredUrl,
            assetIds: {
              responseId: responseEntry.responseId,
              draftId: resolvedDraftId,
              conversationId: responseEntry.conversationId
            }
          });
        }
      }
      if (bindings.length > 0) {
        return bindings;
      }
    }
    return extractGeminiAssetBindingsFromParsedHistorySegments(historyNode);
  }
  function collectGeminiResponseBindingAnchors(responseText) {
    if (typeof responseText !== "string" || responseText.length === 0) {
      return [];
    }
    const anchors = [];
    for (const match of responseText.matchAll(GEMINI_RESPONSE_BINDING_PATTERN)) {
      const conversationId = match.groups?.conversationId || null;
      const responseId = match.groups?.responseId || null;
      const draftId = match.groups?.draftId || null;
      if (!conversationId && !responseId && !draftId) {
        continue;
      }
      anchors.push({
        index: match.index ?? 0,
        assetIds: {
          responseId,
          draftId,
          conversationId
        }
      });
    }
    return anchors;
  }
  function collectGeminiDraftUrlBlocks(responseText) {
    if (typeof responseText !== "string" || responseText.length === 0) {
      return [];
    }
    const blocks = [];
    for (const match of responseText.matchAll(GEMINI_DRAFT_URL_BLOCK_PATTERN)) {
      const draftId = match.groups?.draftId || null;
      const discoveredUrl = normalizeGoogleusercontentImageUrl(
        decodeEscapedRpcUrl(match.groups?.discoveredUrl || "")
      );
      if (!draftId || !isGeminiGeneratedAssetUrl(discoveredUrl)) {
        continue;
      }
      blocks.push({
        index: match.index ?? 0,
        draftId,
        discoveredUrl
      });
    }
    return blocks;
  }
  function extractGeminiAssetBindingsFromResponseText(responseText) {
    if (typeof responseText !== "string" || responseText.length === 0) {
      return [];
    }
    const structuredBindings = [];
    const seenStructuredBindings = /* @__PURE__ */ new Set();
    for (const historyPayload of parseGeminiHistoryPayloadsFromResponseText(responseText)) {
      for (const historyNode of historyPayload) {
        for (const binding of extractGeminiAssetBindingsFromParsedHistoryNode(historyNode)) {
          const bindingKey = `${binding.assetIds.conversationId || ""}|${binding.assetIds.responseId || ""}|${binding.assetIds.draftId || ""}|${binding.discoveredUrl}`;
          if (seenStructuredBindings.has(bindingKey)) {
            continue;
          }
          seenStructuredBindings.add(bindingKey);
          structuredBindings.push(binding);
        }
      }
    }
    if (structuredBindings.length > 0) {
      return structuredBindings;
    }
    const anchors = collectGeminiResponseBindingAnchors(responseText);
    if (anchors.length === 0) {
      return [];
    }
    const bindings = [];
    const seenBindings = /* @__PURE__ */ new Set();
    const draftUrlBlocks = collectGeminiDraftUrlBlocks(responseText);
    for (const block of draftUrlBlocks) {
      const matchingAnchor = [...anchors].reverse().find((anchor) => anchor.index < block.index && anchor.assetIds.draftId === block.draftId);
      if (!matchingAnchor) {
        continue;
      }
      const bindingKey = `${matchingAnchor.assetIds.conversationId || ""}|${matchingAnchor.assetIds.responseId || ""}|${matchingAnchor.assetIds.draftId || ""}|${block.discoveredUrl}`;
      if (seenBindings.has(bindingKey)) {
        continue;
      }
      seenBindings.add(bindingKey);
      bindings.push({
        discoveredUrl: block.discoveredUrl,
        assetIds: {
          ...matchingAnchor.assetIds
        }
      });
    }
    if (bindings.length > 0) {
      return bindings;
    }
    for (let index = 0; index < anchors.length; index += 1) {
      const anchor = anchors[index];
      const nextAnchor = anchors[index + 1];
      const segment = responseText.slice(anchor.index, nextAnchor?.index ?? responseText.length);
      const discoveredUrls = extractGeminiGeneratedAssetUrlsFromResponseText(segment);
      for (const discoveredUrl of discoveredUrls) {
        const bindingKey = `${anchor.assetIds.conversationId || ""}|${anchor.assetIds.responseId || ""}|${anchor.assetIds.draftId || ""}|${discoveredUrl}`;
        if (seenBindings.has(bindingKey)) {
          continue;
        }
        seenBindings.add(bindingKey);
        bindings.push({
          discoveredUrl,
          assetIds: {
            ...anchor.assetIds
          }
        });
      }
    }
    return bindings;
  }
  function mergeGeminiActionContext(actionContext, assetIds) {
    const baseActionContext = actionContext && typeof actionContext === "object" ? { ...actionContext } : {};
    const mergedAssetIds = {
      ...baseActionContext.assetIds && typeof baseActionContext.assetIds === "object" ? baseActionContext.assetIds : {},
      ...assetIds && typeof assetIds === "object" ? assetIds : {}
    };
    if (!mergedAssetIds.responseId && !mergedAssetIds.draftId && !mergedAssetIds.conversationId) {
      return Object.keys(baseActionContext).length > 0 ? baseActionContext : null;
    }
    return {
      ...baseActionContext,
      assetIds: mergedAssetIds
    };
  }
  async function notifyGeminiOriginalAssetsFromRpcPayload({
    rpcUrl,
    requestAssetIds = null,
    responseText = "",
    provideActionContext = () => null,
    onOriginalAssetDiscovered = null
  } = {}) {
    const actionContext = provideActionContext({ rpcUrl });
    const resolvedActionContext = mergeGeminiActionContext(
      actionContext,
      requestAssetIds
    );
    if (typeof onOriginalAssetDiscovered !== "function") {
      return;
    }
    const responseBindings = extractGeminiAssetBindingsFromResponseText(responseText);
    if (responseBindings.length > 0) {
      for (const binding of responseBindings) {
        const mergedActionContext = mergeGeminiActionContext(
          resolvedActionContext,
          binding.assetIds
        );
        await onOriginalAssetDiscovered(appendCompatibleActionContext({
          rpcUrl,
          discoveredUrl: binding.discoveredUrl
        }, mergedActionContext));
      }
      return;
    }
    if (!resolvedActionContext) {
      return;
    }
    const discoveredUrls = extractGeminiOriginalAssetUrlsFromResponseText(responseText);
    for (const discoveredUrl of discoveredUrls) {
      await onOriginalAssetDiscovered(appendCompatibleActionContext({
        rpcUrl,
        discoveredUrl
      }, resolvedActionContext));
    }
  }
  function createGeminiDownloadRpcFetchHook({
    originalFetch,
    provideActionContext = null,
    getActionContext = () => null,
    onOriginalAssetDiscovered = null,
    logger = console
  }) {
    if (typeof originalFetch !== "function") {
      throw new TypeError("originalFetch must be a function");
    }
    const resolveActionContextProvider = typeof provideActionContext === "function" ? provideActionContext : createActionContextProvider({ getActionContext });
    return async function geminiDownloadRpcFetchHook(...args) {
      if (shouldBypassHook(args)) {
        return originalFetch(...args);
      }
      const input = args[0];
      const rpcUrl = typeof input === "string" ? input : input?.url;
      if (!isGeminiBatchExecuteUrl(rpcUrl)) {
        return originalFetch(...args);
      }
      const response = await originalFetch(...args);
      if (!response?.ok || typeof response.clone !== "function") {
        return response;
      }
      try {
        const requestAssetIds = await extractGeminiAssetIdsFromRpcRequestArgs(args);
        const responseText = await response.clone().text();
        await notifyGeminiOriginalAssetsFromRpcPayload({
          rpcUrl,
          requestAssetIds,
          responseText,
          provideActionContext: () => resolveActionContextProvider({ args, rpcUrl }),
          onOriginalAssetDiscovered
        });
      } catch (error) {
        logger?.warn?.("[Gemini Watermark Remover] Download RPC hook processing failed:", error);
      }
      return response;
    };
  }
  function installGeminiDownloadRpcXmlHttpRequestHook(targetWindow, {
    provideActionContext = null,
    getActionContext = () => null,
    onOriginalAssetDiscovered = null,
    logger = console
  } = {}) {
    if (!targetWindow || typeof targetWindow !== "object") {
      throw new TypeError("targetWindow must be an object");
    }
    const XMLHttpRequestCtor = targetWindow.XMLHttpRequest;
    const prototype = XMLHttpRequestCtor?.prototype;
    if (typeof XMLHttpRequestCtor !== "function" || !prototype || typeof prototype.open !== "function" || typeof prototype.send !== "function") {
      return null;
    }
    const originalOpen = prototype.open;
    const originalSend = prototype.send;
    const resolveActionContextProvider = typeof provideActionContext === "function" ? provideActionContext : createActionContextProvider({ getActionContext });
    prototype.open = function gwrGeminiRpcOpen(method, url, ...rest) {
      this[GEMINI_XHR_HOOK_STATE] = {
        rpcUrl: typeof url === "string" ? url : String(url || ""),
        requestBody: null
      };
      return originalOpen.call(this, method, url, ...rest);
    };
    prototype.send = function gwrGeminiRpcSend(body) {
      const state = this[GEMINI_XHR_HOOK_STATE] || {
        rpcUrl: "",
        requestBody: null
      };
      state.requestBody = body;
      this[GEMINI_XHR_HOOK_STATE] = state;
      if (!this[GEMINI_XHR_HOOK_LISTENER] && typeof this.addEventListener === "function") {
        const handleLoadEnd = () => {
          const currentState = this[GEMINI_XHR_HOOK_STATE];
          const rpcUrl = currentState?.rpcUrl || "";
          if (!isGeminiBatchExecuteUrl(rpcUrl)) {
            return;
          }
          if (typeof this.status === "number" && (this.status < 200 || this.status >= 300)) {
            return;
          }
          if (this.responseType && this.responseType !== "text") {
            return;
          }
          const responseText = typeof this.responseText === "string" ? this.responseText : typeof this.response === "string" ? this.response : "";
          if (!responseText) {
            return;
          }
          void notifyGeminiOriginalAssetsFromRpcPayload({
            rpcUrl,
            requestAssetIds: extractGeminiAssetIdsFromRpcRequestBody(currentState?.requestBody),
            responseText,
            provideActionContext: resolveActionContextProvider,
            onOriginalAssetDiscovered
          }).catch((error) => {
            logger?.warn?.("[Gemini Watermark Remover] Download RPC XHR hook processing failed:", error);
          });
        };
        this[GEMINI_XHR_HOOK_LISTENER] = handleLoadEnd;
        this.addEventListener("loadend", handleLoadEnd);
      }
      return originalSend.call(this, body);
    };
    return {
      dispose() {
        prototype.open = originalOpen;
        prototype.send = originalSend;
      }
    };
  }
  function createGeminiDownloadFetchHook({
    originalFetch,
    isTargetUrl,
    normalizeUrl,
    processBlob,
    provideActionContext = null,
    getActionContext = () => null,
    onOriginalAssetDiscovered = null,
    onProcessedBlobResolved = null,
    onActionCriticalFailure = null,
    shouldProcessRequest = () => true,
    failOpenOnProcessingError = false,
    logger = console,
    cache = /* @__PURE__ */ new Map()
  }) {
    if (typeof originalFetch !== "function") {
      throw new TypeError("originalFetch must be a function");
    }
    if (typeof isTargetUrl !== "function") {
      throw new TypeError("isTargetUrl must be a function");
    }
    if (typeof normalizeUrl !== "function") {
      throw new TypeError("normalizeUrl must be a function");
    }
    if (typeof processBlob !== "function") {
      throw new TypeError("processBlob must be a function");
    }
    if (typeof shouldProcessRequest !== "function") {
      throw new TypeError("shouldProcessRequest must be a function");
    }
    const resolveActionContextProvider = typeof provideActionContext === "function" ? provideActionContext : createActionContextProvider({ getActionContext });
    return async function geminiDownloadFetchHook(...args) {
      if (shouldBypassHook(args)) {
        return originalFetch(...args);
      }
      const input = args[0];
      const url = typeof input === "string" ? input : input?.url;
      if (!isTargetUrl(url)) {
        return originalFetch(...args);
      }
      if (!shouldProcessRequest({ args, url })) {
        return originalFetch(...args);
      }
      const normalizedUrl = normalizeUrl(url);
      const resolvedActionContext = resolveActionContextProvider({ args, url, normalizedUrl });
      if (shouldReuseProcessedDownloadResource(resolvedActionContext)) {
        return buildDirectBlobResponse(
          resolvedActionContext.resource.blob,
          resolvedActionContext.resource.mimeType || ""
        );
      }
      const hookArgs = buildHookRequestArgs(args, normalizedUrl);
      const response = await originalFetch(...hookArgs);
      if (!response?.ok) {
        return response;
      }
      if (!isImageResponse(response)) {
        return response;
      }
      const fallbackResponse = failOpenOnProcessingError && typeof response.clone === "function" ? response.clone() : null;
      try {
        let pendingBlob = cache.get(normalizedUrl);
        if (!pendingBlob) {
          pendingBlob = response.blob().then(async (blob) => {
            const processingContext = {
              url,
              normalizedUrl,
              responseStatus: response.status,
              responseStatusText: response.statusText,
              responseHeaders: serializeResponseHeaders(response.headers)
            };
            if (resolvedActionContext != null) {
              processingContext.actionContext = resolvedActionContext;
            }
            if (typeof onOriginalAssetDiscovered === "function") {
              await onOriginalAssetDiscovered(
                appendCompatibleActionContext(processingContext, resolvedActionContext)
              );
            }
            return processBlob(blob, processingContext);
          }).finally(() => {
            if (cache.get(normalizedUrl) === pendingBlob) {
              cache.delete(normalizedUrl);
            }
          });
          cache.set(normalizedUrl, pendingBlob);
        }
        const processedBlob = await pendingBlob;
        if (typeof onProcessedBlobResolved === "function") {
          await onProcessedBlobResolved(appendCompatibleActionContext({
            url,
            normalizedUrl,
            processedBlob,
            responseStatus: response.status,
            responseStatusText: response.statusText,
            responseHeaders: serializeResponseHeaders(response.headers)
          }, resolvedActionContext));
        }
        return buildProcessedResponse(response, processedBlob);
      } catch (error) {
        logger?.warn?.("[Gemini Watermark Remover] Download hook processing failed:", error);
        if (failOpenOnProcessingError && fallbackResponse) {
          return fallbackResponse;
        }
        await notifyActionCriticalFailure2(onActionCriticalFailure, appendCompatibleActionContext({
          error,
          url,
          normalizedUrl
        }, resolvedActionContext));
        throw error;
      }
    };
  }
  function installGeminiDownloadHook(targetWindow, options) {
    if (!targetWindow || typeof targetWindow !== "object") {
      throw new TypeError("targetWindow must be an object");
    }
    const intentGate = options?.intentGate || createGeminiDownloadIntentGate({
      targetWindow,
      resolveActionContext: options?.resolveActionContext
    });
    const originalFetch = typeof options?.originalFetch === "function" ? options.originalFetch : targetWindow.fetch;
    const onProcessedBlobResolved = async (payload) => {
      await options?.onProcessedBlobResolved?.(payload);
      if (payload?.actionContext?.action === "download") {
        intentGate.release();
      }
    };
    const onActionCriticalFailure = async (payload) => {
      await options?.onActionCriticalFailure?.(payload);
      if (payload?.actionContext?.action === "download") {
        intentGate.release();
      }
    };
    const hook = createGeminiDownloadFetchHook({
      ...options,
      getActionContext: ({ url = "", normalizedUrl = "" } = {}) => getActionContextFromIntentGate(
        intentGate,
        { normalizedUrl, url }
      ),
      onProcessedBlobResolved,
      onActionCriticalFailure,
      shouldProcessRequest: options?.shouldProcessRequest || (({ url = "", normalizedUrl = "" } = {}) => intentGate.hasRecentIntent({ normalizedUrl, url })),
      originalFetch
    });
    targetWindow.fetch = hook;
    return hook;
  }

  // src/userscript/crossOriginFetch.js
  function parseMimeTypeFromResponseHeaders(responseHeaders) {
    if (typeof responseHeaders !== "string" || responseHeaders.length === 0) {
      return "";
    }
    const lines = responseHeaders.split(/\r?\n/);
    for (const line of lines) {
      const separatorIndex = line.indexOf(":");
      if (separatorIndex <= 0) continue;
      const name = line.slice(0, separatorIndex).trim().toLowerCase();
      if (name !== "content-type") continue;
      return line.slice(separatorIndex + 1).trim().split(";")[0].trim().toLowerCase();
    }
    return "";
  }
  async function fetchBlobWithStandardFetch(fetchImpl, url) {
    const response = await fetchImpl(url, {
      credentials: "omit",
      redirect: "follow"
    });
    if (!response?.ok) {
      throw new Error(`Failed to fetch image: ${response?.status || 0}`);
    }
    return response.blob();
  }
  async function fetchBlobWithUserscriptRequest(gmRequest, url) {
    return new Promise((resolve, reject) => {
      gmRequest({
        method: "GET",
        url,
        responseType: "arraybuffer",
        onload: (response) => {
          const status = Number(response?.status) || 0;
          if (status < 200 || status >= 300) {
            reject(new Error(`Failed to fetch image: ${status}`));
            return;
          }
          const mimeType = parseMimeTypeFromResponseHeaders(response?.responseHeaders) || "image/png";
          resolve(new Blob([response.response], { type: mimeType }));
        },
        onerror: () => {
          reject(new Error("Failed to fetch image"));
        },
        ontimeout: () => {
          reject(new Error("Failed to fetch image: timeout"));
        }
      });
    });
  }
  function isCrossOriginGoogleusercontentUrl(url) {
    try {
      const parsedUrl = new URL(String(url || ""));
      return /^https?:$/i.test(parsedUrl.protocol) && /(^|\.)googleusercontent\.com$/i.test(parsedUrl.hostname);
    } catch {
      return false;
    }
  }
  function createUserscriptBlobFetcher({
    gmRequest = globalThis.GM_xmlhttpRequest,
    fallbackFetch = globalThis.fetch?.bind(globalThis) || null
  } = {}) {
    return async function fetchPreviewBlob(url) {
      if (typeof gmRequest === "function") {
        return fetchBlobWithUserscriptRequest(gmRequest, url);
      }
      if (isCrossOriginGoogleusercontentUrl(url)) {
        throw new Error("Cross-origin preview fetch requires GM_xmlhttpRequest");
      }
      if (typeof fallbackFetch === "function") {
        return fetchBlobWithStandardFetch(fallbackFetch, url);
      }
      throw new Error("Failed to fetch image");
    };
  }

  // src/userscript/bridgeShared.js
  function buildBlobBridgeResult(processedBlob, processedMeta = null) {
    return {
      processedBlob,
      processedMeta
    };
  }
  async function blobBridgeResultToPayload(result, { invalidBlobMessage = "Bridge processor must return a Blob" } = {}) {
    const normalizedResult = result instanceof Blob ? buildBlobBridgeResult(result, null) : buildBlobBridgeResult(result?.processedBlob, result?.processedMeta ?? null);
    const processedBlob = normalizedResult.processedBlob;
    if (!(processedBlob instanceof Blob)) {
      throw new Error(invalidBlobMessage);
    }
    const processedBuffer = await processedBlob.arrayBuffer();
    return {
      processedBuffer,
      mimeType: processedBlob.type || "image/png",
      meta: normalizedResult.processedMeta ?? null
    };
  }
  function createBlobBridgeResultFromResponse(result = {}) {
    return {
      processedBlob: new Blob([result.processedBuffer], {
        type: result.mimeType || "image/png"
      }),
      processedMeta: result.meta ?? null
    };
  }
  function createBridgeRequestId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
  function installWindowMessageBridge({
    targetWindow = globalThis.window || null,
    bridgeFlag,
    createHandler
  } = {}) {
    if (!targetWindow || typeof targetWindow.addEventListener !== "function") {
      return null;
    }
    if (!bridgeFlag) {
      throw new Error("bridgeFlag is required");
    }
    if (targetWindow[bridgeFlag]) {
      return targetWindow[bridgeFlag];
    }
    if (typeof createHandler !== "function") {
      throw new Error("createHandler must be a function");
    }
    const handler = createHandler();
    const listener = (event) => {
      void handler(event);
    };
    targetWindow.addEventListener("message", listener);
    targetWindow[bridgeFlag] = {
      handler,
      dispose() {
        targetWindow.removeEventListener?.("message", listener);
        delete targetWindow[bridgeFlag];
      }
    };
    return targetWindow[bridgeFlag];
  }

  // src/userscript/pageProcessBridge.js
  var PAGE_PROCESS_REQUEST = "gwr:page-process-request";
  var PAGE_PROCESS_RESPONSE = "gwr:page-process-response";
  function isAllowedMessageSource(eventSource, targetWindow) {
    if (!targetWindow || !eventSource) {
      return true;
    }
    if (eventSource === targetWindow) {
      return true;
    }
    try {
      if (eventSource.window === targetWindow || eventSource.self === targetWindow) {
        return true;
      }
    } catch {
    }
    try {
      if (targetWindow.window === eventSource || targetWindow.self === eventSource) {
        return true;
      }
    } catch {
    }
    return false;
  }
  function sanitizeSerializableAssetIds(assetIds = null) {
    if (!assetIds || typeof assetIds !== "object") {
      return null;
    }
    const sanitized = {};
    for (const key of ["responseId", "draftId", "conversationId"]) {
      if (typeof assetIds[key] === "string" && assetIds[key].trim()) {
        sanitized[key] = assetIds[key].trim();
      }
    }
    return Object.keys(sanitized).length > 0 ? sanitized : null;
  }
  function sanitizeSerializableResource(resource = null) {
    if (!resource || typeof resource !== "object") {
      return null;
    }
    const sanitized = {};
    for (const key of ["kind", "url", "mimeType", "source", "slot"]) {
      if (typeof resource[key] === "string" && resource[key].trim()) {
        sanitized[key] = resource[key].trim();
      }
    }
    if (resource.processedMeta != null) {
      sanitized.processedMeta = resource.processedMeta;
    }
    return Object.keys(sanitized).length > 0 ? sanitized : null;
  }
  function sanitizeSerializableActionContext(actionContext = null) {
    if (!actionContext || typeof actionContext !== "object") {
      return null;
    }
    const sanitized = {};
    if (typeof actionContext.action === "string" && actionContext.action.trim()) {
      sanitized.action = actionContext.action.trim();
    }
    if (typeof actionContext.sessionKey === "string" && actionContext.sessionKey.trim()) {
      sanitized.sessionKey = actionContext.sessionKey.trim();
    }
    const assetIds = sanitizeSerializableAssetIds(actionContext.assetIds);
    if (assetIds) {
      sanitized.assetIds = assetIds;
    }
    const resource = sanitizeSerializableResource(actionContext.resource);
    if (resource) {
      sanitized.resource = resource;
    }
    return Object.keys(sanitized).length > 0 ? sanitized : null;
  }
  function sanitizePageProcessOptions(options = {}) {
    if (!options || typeof options !== "object") {
      return {};
    }
    const sanitized = { ...options };
    const actionContext = sanitizeSerializableActionContext(options.actionContext);
    delete sanitized.actionContext;
    if (actionContext) {
      sanitized.actionContext = actionContext;
    }
    return sanitized;
  }
  function createPageProcessBridgeClient({
    targetWindow = globalThis.window || null,
    timeoutMs = 12e4,
    fallbackProcessWatermarkBlob,
    fallbackRemoveWatermarkFromBlob,
    logger = console
  } = {}) {
    async function request(action, blob, options, fallback) {
      if (!(blob instanceof Blob)) {
        throw new TypeError("blob must be a Blob");
      }
      if (!targetWindow || typeof targetWindow.addEventListener !== "function" || typeof targetWindow.removeEventListener !== "function" || typeof targetWindow.postMessage !== "function") {
        return fallback(blob, options);
      }
      const inputBuffer = await blob.arrayBuffer();
      const requestId = createBridgeRequestId("gwr-page-bridge");
      const sanitizedOptions = sanitizePageProcessOptions(options);
      try {
        return await new Promise((resolve, reject) => {
          const cleanup = () => {
            targetWindow.removeEventListener("message", handleMessage);
            globalThis.clearTimeout(timeoutId);
          };
          const handleMessage = (event) => {
            if (!isAllowedMessageSource(event?.source, targetWindow)) {
              return;
            }
            if (!event?.data || event.data.type !== PAGE_PROCESS_RESPONSE) {
              return;
            }
            if (event.data.requestId !== requestId) {
              return;
            }
            cleanup();
            if (event.data.ok === false) {
              reject(new Error(normalizeErrorMessage(event.data.error, "Page bridge failed")));
              return;
            }
            resolve(createBlobBridgeResultFromResponse(event.data.result));
          };
          const timeoutId = globalThis.setTimeout(() => {
            cleanup();
            reject(new Error(`Page bridge timed out: ${action}`));
          }, timeoutMs);
          targetWindow.addEventListener("message", handleMessage);
          targetWindow.postMessage({
            type: PAGE_PROCESS_REQUEST,
            requestId,
            action,
            inputBuffer,
            mimeType: blob.type || "image/png",
            options: sanitizedOptions
          }, "*", [inputBuffer]);
        });
      } catch (error) {
        logger?.warn?.("[Gemini Watermark Remover] Page bridge fallback:", error);
        return fallback(blob, options);
      }
    }
    return {
      async processWatermarkBlob(blob, options = {}) {
        if (typeof fallbackProcessWatermarkBlob !== "function") {
          throw new Error("fallbackProcessWatermarkBlob must be a function");
        }
        return request("process-watermark-blob", blob, options, fallbackProcessWatermarkBlob);
      },
      async removeWatermarkFromBlob(blob, options = {}) {
        if (typeof fallbackRemoveWatermarkFromBlob !== "function") {
          throw new Error("fallbackRemoveWatermarkFromBlob must be a function");
        }
        const result = await request("remove-watermark-blob", blob, options, async (inputBlob, inputOptions) => {
          const processedBlob = await fallbackRemoveWatermarkFromBlob(inputBlob, inputOptions);
          return buildBlobBridgeResult(processedBlob, null);
        });
        return result.processedBlob;
      }
    };
  }

  // src/userscript/historyBindingBootstrap.js
  var GEMINI_HISTORY_RPC_ID = "hNvQHb";
  var GEMINI_HISTORY_PAGE_SIZE = 10;
  function normalizeConversationRouteSegment(segment = "") {
    const normalizedSegment = String(segment || "").trim().replace(/^\/+|\/+$/g, "");
    if (!normalizedSegment || normalizedSegment === "app") {
      return "";
    }
    if (normalizedSegment.startsWith("c_")) {
      return normalizedSegment;
    }
    return `c_${normalizedSegment}`;
  }
  function extractGeminiConversationIdFromPath(pathname = "") {
    const normalizedPath = String(pathname || "").trim();
    if (!normalizedPath) {
      return "";
    }
    const segments = normalizedPath.split("/").filter(Boolean);
    const appIndex = segments.indexOf("app");
    if (appIndex < 0) {
      return "";
    }
    return normalizeConversationRouteSegment(segments[appIndex + 1] || "");
  }
  function getGeminiBootstrapRpcConfig(targetWindow = globalThis.window || null) {
    const bootstrapData = targetWindow?.WIZ_global_data;
    if (!bootstrapData || typeof bootstrapData !== "object") {
      return null;
    }
    const at = typeof bootstrapData.SNlM0e === "string" ? bootstrapData.SNlM0e.trim() : "";
    const buildLabel = typeof bootstrapData.cfb2h === "string" ? bootstrapData.cfb2h.trim() : "";
    const sessionId = typeof bootstrapData.FdrFJe === "string" ? bootstrapData.FdrFJe.trim() : "";
    const endpointBase = typeof bootstrapData.eptZe === "string" ? bootstrapData.eptZe.trim() : "";
    if (!at || !buildLabel || !sessionId || !endpointBase) {
      return null;
    }
    return {
      at,
      buildLabel,
      sessionId,
      endpointBase
    };
  }
  function buildGeminiConversationHistoryRequest({
    origin = "https://gemini.google.com",
    sourcePath = "/app",
    hl = "en",
    reqId = 1e5,
    conversationId = "",
    rpcConfig = null,
    pageSize = GEMINI_HISTORY_PAGE_SIZE
  } = {}) {
    if (!conversationId || !rpcConfig) {
      return null;
    }
    const endpointBase = String(rpcConfig.endpointBase || "").trim();
    const endpointPath = endpointBase.endsWith("/") ? `${endpointBase}data/batchexecute` : `${endpointBase}/data/batchexecute`;
    const url = new URL(endpointPath, origin);
    url.searchParams.set("rpcids", GEMINI_HISTORY_RPC_ID);
    url.searchParams.set("source-path", sourcePath || "/app");
    url.searchParams.set("bl", rpcConfig.buildLabel);
    url.searchParams.set("f.sid", rpcConfig.sessionId);
    url.searchParams.set("hl", hl || "en");
    url.searchParams.set("_reqid", String(reqId));
    url.searchParams.set("rt", "c");
    const payload = [[[
      GEMINI_HISTORY_RPC_ID,
      JSON.stringify([conversationId, pageSize, null, 1, [0], [4], null, 1]),
      null,
      "generic"
    ]]];
    return {
      url: url.toString(),
      init: {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "content-type": "application/x-www-form-urlencoded;charset=UTF-8"
        },
        body: `f.req=${encodeURIComponent(JSON.stringify(payload))}&at=${encodeURIComponent(rpcConfig.at)}&`
      }
    };
  }
  var historyReqCounter = 0;
  function nextHistoryReqId() {
    historyReqCounter = (historyReqCounter + 1e5) % 9e5;
    return 1e5 + historyReqCounter;
  }
  async function requestGeminiConversationHistoryBindings({
    targetWindow = globalThis.window || null,
    fetchImpl = null,
    onResponseText = null,
    logger = console
  } = {}) {
    if (!targetWindow || typeof targetWindow !== "object") {
      return false;
    }
    const conversationId = extractGeminiConversationIdFromPath(targetWindow.location?.pathname || "");
    if (!conversationId) {
      return false;
    }
    const rpcConfig = getGeminiBootstrapRpcConfig(targetWindow);
    if (!rpcConfig) {
      return false;
    }
    const request = buildGeminiConversationHistoryRequest({
      origin: targetWindow.location?.origin || "https://gemini.google.com",
      sourcePath: targetWindow.location?.pathname || "/app",
      hl: targetWindow.document?.documentElement?.lang || targetWindow.navigator?.language || "en",
      reqId: nextHistoryReqId(),
      conversationId,
      rpcConfig
    });
    if (!request) {
      return false;
    }
    const effectiveFetch = typeof fetchImpl === "function" ? fetchImpl : targetWindow.fetch?.bind(targetWindow);
    if (typeof effectiveFetch !== "function") {
      return false;
    }
    try {
      const response = await effectiveFetch(request.url, request.init);
      if (typeof onResponseText === "function" && response) {
        const responseText = typeof response.clone === "function" ? await response.clone().text() : await response.text();
        await onResponseText(responseText, {
          request,
          response
        });
      }
      return true;
    } catch (error) {
      logger?.warn?.("[Gemini Watermark Remover] Conversation history bootstrap failed:", error);
      return false;
    }
  }

  // src/userscript/processBridge.js
  var USERSCRIPT_PROCESS_REQUEST = "gwr:userscript-process-request";
  var USERSCRIPT_PROCESS_RESPONSE = "gwr:userscript-process-response";
  var USERSCRIPT_PROCESS_BRIDGE_FLAG = "__gwrUserscriptProcessBridgeInstalled__";
  function createUserscriptProcessBridgeServer({
    targetWindow = globalThis.window || null,
    processWatermarkBlob: processWatermarkBlob2,
    removeWatermarkFromBlob: removeWatermarkFromBlob2,
    logger = console
  } = {}) {
    return async function handleUserscriptProcessBridge(event) {
      if (!event?.data || event.data.type !== USERSCRIPT_PROCESS_REQUEST) {
        return;
      }
      if (targetWindow && event.source && event.source !== targetWindow) {
        return;
      }
      if (!targetWindow || typeof targetWindow.postMessage !== "function") {
        return;
      }
      const requestId = typeof event.data.requestId === "string" ? event.data.requestId : "";
      const action = typeof event.data.action === "string" ? event.data.action : "";
      if (!requestId || !action) {
        return;
      }
      try {
        const inputBlob = new Blob([event.data.inputBuffer], {
          type: event.data.mimeType || "image/png"
        });
        let result;
        if (action === "process-watermark-blob") {
          if (typeof processWatermarkBlob2 !== "function") {
            throw new Error("processWatermarkBlob bridge handler unavailable");
          }
          result = await processWatermarkBlob2(inputBlob, event.data.options || {});
        } else if (action === "remove-watermark-blob") {
          if (typeof removeWatermarkFromBlob2 !== "function") {
            throw new Error("removeWatermarkFromBlob bridge handler unavailable");
          }
          result = await removeWatermarkFromBlob2(inputBlob, event.data.options || {});
        } else {
          throw new Error(`Unknown bridge action: ${action}`);
        }
        const payload = await blobBridgeResultToPayload(result, {
          invalidBlobMessage: "Bridge processor must return a Blob"
        });
        targetWindow.postMessage({
          type: USERSCRIPT_PROCESS_RESPONSE,
          requestId,
          ok: true,
          action,
          result: payload
        }, "*", [payload.processedBuffer]);
      } catch (error) {
        logger?.warn?.("[Gemini Watermark Remover] Userscript bridge request failed:", error);
        targetWindow.postMessage({
          type: USERSCRIPT_PROCESS_RESPONSE,
          requestId,
          ok: false,
          action,
          error: normalizeErrorMessage(error, "Userscript bridge failed")
        }, "*");
      }
    };
  }
  function installUserscriptProcessBridge(options = {}) {
    const {
      targetWindow = globalThis.window || null
    } = options;
    return installWindowMessageBridge({
      targetWindow,
      bridgeFlag: USERSCRIPT_PROCESS_BRIDGE_FLAG,
      createHandler() {
        return createUserscriptProcessBridgeServer({
          ...options,
          targetWindow
        });
      }
    });
  }

  // src/userscript/trustedTypes.js
  var USERSCRIPT_TRUSTED_TYPES_POLICY = "gemini-watermark-remover";
  function getUserscriptTrustedTypesPolicy(env = globalThis) {
    const trustedTypesApi = env?.trustedTypes;
    if (!trustedTypesApi || typeof trustedTypesApi.createPolicy !== "function") {
      return null;
    }
    try {
      const existingPolicy = typeof trustedTypesApi.getPolicy === "function" ? trustedTypesApi.getPolicy(USERSCRIPT_TRUSTED_TYPES_POLICY) : null;
      return existingPolicy || trustedTypesApi.createPolicy(
        USERSCRIPT_TRUSTED_TYPES_POLICY,
        {
          createScript: (value) => value,
          createScriptURL: (value) => value
        }
      );
    } catch {
      return null;
    }
  }
  function toTrustedScript(script, env = globalThis) {
    const policy = getUserscriptTrustedTypesPolicy(env);
    if (!policy) return script;
    if (typeof policy.createScript !== "function") return null;
    try {
      return policy.createScript(script);
    } catch {
      return null;
    }
  }
  function toTrustedScriptUrl(url, env = globalThis) {
    const policy = getUserscriptTrustedTypesPolicy(env);
    if (!policy) return url;
    if (typeof policy.createScriptURL !== "function") return null;
    try {
      return policy.createScriptURL(url);
    } catch {
      return null;
    }
  }
  function toWorkerScriptUrl(url, env = globalThis) {
    return toTrustedScriptUrl(url, env);
  }

  // src/userscript/pageProcessorRuntime.js
  var PAGE_PROCESSOR_SCRIPT_FLAG = "__gwrPageProcessorScriptInstalled__";
  var PAGE_PROCESS_RUNTIME_FLAG = "__gwrPageProcessRuntimeInstalled__";
  var PAGE_PROCESSOR_SCRIPT_TIMEOUT_MS = 5e3;
  function getExistingScriptNonce(documentRef) {
    const existingScript = documentRef?.querySelector?.("script[nonce]");
    const nonce = existingScript?.nonce || existingScript?.getAttribute?.("nonce") || "";
    return typeof nonce === "string" && nonce.length > 0 ? nonce : "";
  }
  function applyScriptNonce(script, nonce) {
    if (!script || !nonce) {
      return;
    }
    script.nonce = nonce;
    script.setAttribute?.("nonce", nonce);
  }
  function createScriptElement(documentRef, nonce) {
    const script = documentRef.createElement("script");
    applyScriptNonce(script, nonce);
    return script;
  }
  function appendRuntimeScript(documentRef, script) {
    const parent = documentRef.head || documentRef.documentElement || documentRef.body;
    parent?.appendChild(script);
  }
  async function injectInlineRuntimeScript({
    targetWindow,
    documentRef,
    scriptCode,
    nonce
  }) {
    const script = createScriptElement(documentRef, nonce);
    const trustedScript = toTrustedScript(scriptCode, targetWindow);
    if (!trustedScript) {
      throw new Error("Trusted Types script injection unavailable");
    }
    script.textContent = trustedScript;
    appendRuntimeScript(documentRef, script);
    script.remove();
    return targetWindow[PAGE_PROCESS_RUNTIME_FLAG] || null;
  }
  async function injectBlobRuntimeScript({
    targetWindow,
    documentRef,
    scriptCode,
    nonce
  }) {
    const script = createScriptElement(documentRef, nonce);
    const blobUrl = URL.createObjectURL(new Blob([scriptCode], {
      type: "text/javascript"
    }));
    const trustedScriptUrl = toTrustedScriptUrl(blobUrl, targetWindow);
    if (!trustedScriptUrl) {
      URL.revokeObjectURL(blobUrl);
      throw new Error("Trusted Types script URL injection unavailable");
    }
    try {
      await new Promise((resolve, reject) => {
        const cleanup = () => {
          targetWindow.clearTimeout?.(timeoutId);
          script.onload = null;
          script.onerror = null;
        };
        const timeoutId = targetWindow.setTimeout?.(() => {
          cleanup();
          reject(new Error("Page runtime blob injection timed out"));
        }, PAGE_PROCESSOR_SCRIPT_TIMEOUT_MS);
        script.onload = () => {
          cleanup();
          resolve();
        };
        script.onerror = () => {
          cleanup();
          reject(new Error("Page runtime blob injection failed"));
        };
        script.src = trustedScriptUrl;
        appendRuntimeScript(documentRef, script);
      });
    } finally {
      script.remove();
      URL.revokeObjectURL(blobUrl);
    }
    return targetWindow[PAGE_PROCESS_RUNTIME_FLAG] || null;
  }
  async function installInjectedPageProcessorRuntime({
    targetWindow = globalThis.window || null,
    scriptCode = "",
    logger = console
  } = {}) {
    if (!targetWindow || typeof scriptCode !== "string" || scriptCode.length === 0) {
      return null;
    }
    if (targetWindow[PAGE_PROCESS_RUNTIME_FLAG]) {
      return targetWindow[PAGE_PROCESS_RUNTIME_FLAG];
    }
    if (targetWindow[PAGE_PROCESSOR_SCRIPT_FLAG]) {
      return targetWindow[PAGE_PROCESSOR_SCRIPT_FLAG];
    }
    const documentRef = targetWindow.document;
    if (!documentRef || typeof documentRef.createElement !== "function") {
      return null;
    }
    const nonce = getExistingScriptNonce(documentRef);
    try {
      const inlineRuntime = await injectInlineRuntimeScript({
        targetWindow,
        documentRef,
        scriptCode,
        nonce
      });
      if (inlineRuntime) {
        targetWindow[PAGE_PROCESSOR_SCRIPT_FLAG] = inlineRuntime;
        return inlineRuntime;
      }
      logger?.info?.("[Gemini Watermark Remover] Page runtime inline injection did not register, retrying with blob script");
      const blobRuntime = await injectBlobRuntimeScript({
        targetWindow,
        documentRef,
        scriptCode,
        nonce
      });
      if (blobRuntime) {
        targetWindow[PAGE_PROCESSOR_SCRIPT_FLAG] = blobRuntime;
        return blobRuntime;
      }
    } catch (error) {
      logger?.warn?.("[Gemini Watermark Remover] Page runtime injection failed:", error);
      return null;
    }
    if (!targetWindow[PAGE_PROCESS_RUNTIME_FLAG]) {
      logger?.warn?.("[Gemini Watermark Remover] Page runtime injection did not register a bridge");
      return null;
    }
    targetWindow[PAGE_PROCESSOR_SCRIPT_FLAG] = targetWindow[PAGE_PROCESS_RUNTIME_FLAG];
    return targetWindow[PAGE_PROCESSOR_SCRIPT_FLAG];
  }

  // src/userscript/runtimeFlags.js
  var INLINE_WORKER_DEFAULT_ENABLED = true ? false : false;
  var FORCE_INLINE_WORKER_STORAGE_KEY = "__gwr_force_inline_worker__";
  var DEBUG_TIMINGS_STORAGE_KEY = "__gwr_debug_timings__";
  function isTruthyFlagValue(value) {
    return value === true || value === "1" || value === "true";
  }
  function readStorageFlag(env, storageKey) {
    try {
      const value = env?.localStorage?.getItem?.(storageKey);
      return isTruthyFlagValue(value);
    } catch {
      return false;
    }
  }
  function readForceInlineWorkerFlag(env) {
    try {
      return isTruthyFlagValue(env?.__GWR_FORCE_INLINE_WORKER__);
    } catch {
      return false;
    }
  }
  function shouldUseInlineWorker(workerCode, env = globalThis) {
    const windowEnv = env?.window;
    const forceEnable = readForceInlineWorkerFlag(env) || readForceInlineWorkerFlag(windowEnv) || readStorageFlag(env, FORCE_INLINE_WORKER_STORAGE_KEY) || readStorageFlag(windowEnv, FORCE_INLINE_WORKER_STORAGE_KEY);
    if (!INLINE_WORKER_DEFAULT_ENABLED && !forceEnable) return false;
    if (typeof workerCode !== "string" || workerCode.length === 0) return false;
    return typeof env?.Worker !== "undefined" && typeof env?.Blob !== "undefined";
  }
  function isTimingDebugEnabled(env = globalThis) {
    const windowEnv = env?.window;
    return isTruthyFlagValue(env?.__GWR_DEBUG_TIMINGS__) || isTruthyFlagValue(windowEnv?.__GWR_DEBUG_TIMINGS__) || readStorageFlag(env, DEBUG_TIMINGS_STORAGE_KEY) || readStorageFlag(windowEnv, DEBUG_TIMINGS_STORAGE_KEY);
  }

  // src/userscript/processingRuntime.js
  var DEFAULT_INLINE_WORKER_TIMEOUT_MS = 12e4;
  var DEFAULT_WORKER_PING_TIMEOUT_MS = 3e3;
  function toError(errorLike, fallback = "Inline worker error") {
    if (errorLike instanceof Error) return errorLike;
    if (typeof errorLike === "string" && errorLike.length > 0) return new Error(errorLike);
    if (errorLike && typeof errorLike.message === "string" && errorLike.message.length > 0) {
      return new Error(errorLike.message);
    }
    return new Error(fallback);
  }
  function nowMs3() {
    if (typeof globalThis.performance?.now === "function") {
      return globalThis.performance.now();
    }
    return Date.now();
  }
  var InlineWorkerClient = class {
    constructor(workerCode) {
      const blob = new Blob([workerCode], { type: "text/javascript" });
      this.workerUrl = URL.createObjectURL(blob);
      const workerScriptUrl = toWorkerScriptUrl(this.workerUrl);
      if (!workerScriptUrl) {
        URL.revokeObjectURL(this.workerUrl);
        this.workerUrl = null;
        throw new Error("Trusted Types policy unavailable for inline worker");
      }
      try {
        this.worker = new Worker(workerScriptUrl);
      } catch (error) {
        URL.revokeObjectURL(this.workerUrl);
        this.workerUrl = null;
        throw error;
      }
      this.pending = /* @__PURE__ */ new Map();
      this.requestId = 0;
      this.handleMessage = this.handleMessage.bind(this);
      this.handleError = this.handleError.bind(this);
      this.worker.addEventListener("message", this.handleMessage);
      this.worker.addEventListener("error", this.handleError);
    }
    dispose() {
      this.worker.removeEventListener("message", this.handleMessage);
      this.worker.removeEventListener("error", this.handleError);
      this.worker.terminate();
      if (this.workerUrl) {
        URL.revokeObjectURL(this.workerUrl);
        this.workerUrl = null;
      }
      const error = new Error("Inline worker disposed");
      for (const pending of this.pending.values()) {
        clearTimeout(pending.timeoutId);
        pending.reject(error);
      }
      this.pending.clear();
    }
    handleMessage(event) {
      const payload = event?.data;
      if (!payload || typeof payload.id === "undefined") return;
      const pending = this.pending.get(payload.id);
      if (!pending) return;
      this.pending.delete(payload.id);
      clearTimeout(pending.timeoutId);
      if (payload.ok) {
        pending.resolve(payload.result);
        return;
      }
      pending.reject(new Error(payload.error?.message || "Inline worker request failed"));
    }
    handleError(event) {
      const error = new Error(event?.message || "Inline worker crashed");
      for (const pending of this.pending.values()) {
        clearTimeout(pending.timeoutId);
        pending.reject(error);
      }
      this.pending.clear();
    }
    request(type, payload, transferList = [], timeoutMs = DEFAULT_INLINE_WORKER_TIMEOUT_MS) {
      const id = ++this.requestId;
      return new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
          this.pending.delete(id);
          reject(new Error(`Inline worker request timed out: ${type}`));
        }, timeoutMs);
        this.pending.set(id, { resolve, reject, timeoutId });
        try {
          this.worker.postMessage({ id, type, ...payload }, transferList);
        } catch (error) {
          clearTimeout(timeoutId);
          this.pending.delete(id);
          reject(toError(error));
        }
      });
    }
    async ping(timeoutMs = DEFAULT_WORKER_PING_TIMEOUT_MS) {
      await this.request("ping", {}, [], timeoutMs);
    }
    async processWatermarkBlob(blob, options = {}) {
      const inputBuffer = await blob.arrayBuffer();
      const result = await this.request(
        "process-image",
        { inputBuffer, mimeType: blob.type || "image/png", options },
        [inputBuffer]
      );
      return {
        processedBlob: new Blob([result.processedBuffer], { type: result.mimeType || "image/png" }),
        processedMeta: result.meta || null
      };
    }
  };
  function createUserscriptProcessingRuntime({
    workerCode = "",
    env = globalThis,
    logger = console
  } = {}) {
    let workerClient = null;
    const timingDebugEnabled = isTimingDebugEnabled(env);
    function normalizeProcessingOptions2(options = {}) {
      const { maxPasses: _ignoredMaxPasses, ...normalizedOptions } = options && typeof options === "object" ? options : {};
      return {
        adaptiveMode: "always",
        ...normalizedOptions
      };
    }
    const getEngine = createCachedEngineGetter();
    const processRenderableToCanvas = createCachedCanvasProcessor({
      getEngine
    });
    function disableInlineWorker(reason) {
      if (!workerClient) return;
      logger?.warn?.("[Gemini Watermark Remover] Disable worker path:", reason);
      workerClient.dispose();
      workerClient = null;
    }
    function emitTiming(stage, payload = {}) {
      if (!timingDebugEnabled) return;
      logger?.info?.(`[Gemini Watermark Remover] timing ${stage}`, payload);
    }
    async function processBlobOnMainThread(blob, options = {}) {
      const startedAt = nowMs3();
      const engineWaitStartedAt = nowMs3();
      await getEngine();
      const engineWaitMs = nowMs3() - engineWaitStartedAt;
      const decodeStartedAt = nowMs3();
      const img = await loadImageElementFromBlob(blob);
      const decodeMs = nowMs3() - decodeStartedAt;
      const removeStartedAt = nowMs3();
      const canvas = await processRenderableToCanvas(img, {
        ...options,
        debugTimings: timingDebugEnabled
      });
      const removeWatermarkMs = nowMs3() - removeStartedAt;
      const encodeStartedAt = nowMs3();
      const processedBlob = await canvasToBlob(canvas);
      const encodeMs = nowMs3() - encodeStartedAt;
      const totalMs = nowMs3() - startedAt;
      const engineStageTimings = canvas?.__watermarkTiming ?? null;
      const processorTimings = engineStageTimings?.processor ?? null;
      const selectionDebug = canvas?.__watermarkMeta?.selectionDebug ?? null;
      emitTiming("process-blob-main-thread", {
        sourceBlobType: blob?.type || "",
        sourceBlobSize: blob?.size || 0,
        imageWidth: img?.width || 0,
        imageHeight: img?.height || 0,
        engineWaitMs,
        decodeMs,
        removeWatermarkMs,
        encodeMs,
        totalMs,
        adaptiveMode: options?.adaptiveMode || "",
        engineStageTimings,
        engineDrawMs: engineStageTimings?.drawMs ?? null,
        engineGetImageDataMs: engineStageTimings?.getImageDataMs ?? null,
        engineProcessWatermarkImageDataMs: engineStageTimings?.processWatermarkImageDataMs ?? null,
        enginePutImageDataMs: engineStageTimings?.putImageDataMs ?? null,
        processorInitialSelectionMs: processorTimings?.initialSelectionMs ?? null,
        processorFirstPassMetricsMs: processorTimings?.firstPassMetricsMs ?? null,
        processorExtraPassMs: processorTimings?.extraPassMs ?? null,
        processorFinalMetricsMs: processorTimings?.finalMetricsMs ?? null,
        processorRecalibrationMs: processorTimings?.recalibrationMs ?? null,
        processorSubpixelRefinementMs: processorTimings?.subpixelRefinementMs ?? null,
        processorPreviewEdgeCleanupMs: processorTimings?.previewEdgeCleanupMs ?? null,
        processorTotalMs: processorTimings?.totalMs ?? null,
        selectionDebug
      });
      return {
        processedBlob,
        processedMeta: canvas.__watermarkMeta || null
      };
    }
    async function processBlobWithBestPath(blob, options = {}) {
      const normalizedOptions = normalizeProcessingOptions2(options);
      if (workerClient) {
        try {
          return await workerClient.processWatermarkBlob(blob, normalizedOptions);
        } catch (error) {
          logger?.warn?.("[Gemini Watermark Remover] Worker path failed, fallback to main thread:", error);
          disableInlineWorker(error);
        }
      }
      return processBlobOnMainThread(blob, normalizedOptions);
    }
    const runtime = {
      async initialize() {
        if (!shouldUseInlineWorker(workerCode, env)) {
          return false;
        }
        try {
          workerClient = new InlineWorkerClient(workerCode);
          await workerClient.ping();
          logger?.log?.("[Gemini Watermark Remover] Worker acceleration enabled");
          return true;
        } catch (workerError) {
          workerClient?.dispose();
          workerClient = null;
          logger?.warn?.("[Gemini Watermark Remover] Worker initialization failed, using main thread:", workerError);
          return false;
        }
      },
      dispose(reason) {
        disableInlineWorker(reason);
      },
      async processWatermarkBlob(blob, options = {}) {
        return processBlobWithBestPath(blob, options);
      },
      async removeWatermarkFromBlob(blob, options = {}) {
        return (await runtime.processWatermarkBlob(blob, normalizeProcessingOptions2(options))).processedBlob;
      }
    };
    return runtime;
  }

  // src/userscript/userNotice.js
  var GWR_ORIGINAL_ASSET_REFRESH_MESSAGE = "\u65E0\u6CD5\u83B7\u53D6\u539F\u56FE\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u540E\u91CD\u8BD5";
  function showUserNotice(targetWindow = globalThis, message = "") {
    const normalizedMessage = typeof message === "string" ? message.trim() : "";
    if (!normalizedMessage) {
      return false;
    }
    try {
      if (typeof targetWindow?.alert === "function") {
        targetWindow.alert(normalizedMessage);
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }

  // src/userscript/index.js
  var USERSCRIPT_WORKER_CODE = true ? '(()=>{var WB={48:2304,96:9216,"96-20260520":9216},Yg={48:"gYAAPIGAgDuBgIA7AAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAIGAgDuBgIA7gYCAOwAAAAAAAAAAgYCAOwAAAADj4uI+4eDgPoGAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA7gYAAPIGAgDuBgIA7gYAAPMHAQDyBgIA7gYCAO4GAgDuBgIA7gYAAPIGAgDvBwEA8gYAAPIGAgDuBgIA7AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAAAAAAAAAAAAAAAAAIGAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAO4WEBD6BgAA/gYAAP4GAAD4AAAAAgYAAPAAAAACBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8wcBAPIGAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAO4GAADyBgAA8gYCAOwAAAAAAAAAAgYAAPIGAgDsAAAAAAAAAAIGAgDsAAAAAgYCAO5GQkD6BgAA/gYAAP5GQkD4AAAAAgYCAOwAAAACBgIA7gYCAO4GAgDuBgAA8gYAAPAAAAACBgAA8wcBAPMHAQDyBgIA7gYCAO4GAADyBgAA8gYAAPMHAQDyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADwAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYCAO4GAgDsAAAAAgYCAO+Hg4D6BgAA/gYAAP/Hw8D4AAAAAgYCAO4GAgDuBgIA7gYAAPIGAgDuBgAA8wcBAPIGAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAADyBgAA8gYAAPIGAgDuBgIA7gYCAO4GAADyBgAA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDuBgIA7AAAAAAAAAACBgIA7AAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAgYAAPoGAAD+BgAA/gYAAP4GAAD+BgAA+AAAAAAAAAACBgIA7gYAAPAAAAACBgAA8gYAAPIGAgDuBgIA7gYCAOwAAAADBwEA8wcBAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7AAAAAIGAADwAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7gYCAOwAAAAAAAAAAgYCAOwAAAAAAAAAAAAAAAAAAAACBgIA7AAAAAAAAAACBgIA7oaCgPoGAAD+BgAA/gYAAP4GAAD/BwMA+AAAAAAAAAACBgIA7AAAAAIGAgDuBgAA8gYAAPAAAAACBgIA7gYCAO4GAgDuBgAA8wcBAPMHAQDzBwEA8gYCAO4GAgDsAAAAAAAAAAIGAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAwcBAPIGAgDuBgIA7gYCAOwAAAAAAAAAAgYCAO4GAgDuBgIA7gYAAPIGAADwAAAAAAAAAAIGAADyJiIg9gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYCAPQAAAACBgIA7AAAAAAAAAAAAAAAAgYCAO4GAADyBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7AAAAAAAAAAAAAAAAAAAAAIGAADwAAAAAgYCAO4GAADyBgIA7gYCAOwAAAAAAAAAAgYCAO8HAQDyBgIA7gYCAO4GAgDsAAAAAgYCAO4GAgDuhoKA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/o6KiPoGAgDuBgAA8AAAAAIGAgDuBgIA7gYCAO8HAQDyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPAAAAAAAAAAAgYCAO4GAADyBgIA7gYAAPIGAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgAA8gYCAO4GAADyBgAA8gYCAO4mIiD2BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD6BgAA8gYCAO4GAADwAAAAAgYCAO4GAADyBgIA7wcBAPIGAADyBgAA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgIA7gYCAO4GAADyBgAA8gYCAOwAAAAAAAAAAgYCAO4GAgDuBgIA7AAAAAIGAADyBgIA7AAAAAIGAgDuBgIA7AAAAAIGAgDsAAAAAgYCAOwAAAACBgIA7gYCAO+Hg4D6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP8HAwD6BgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDvBwEA8wcBAPMHAQDyBgAA8wcBAPIGAADyBgIA7gYCAO4GAADyBgAA8gYAAPIGAgDsAAAAAAAAAAIGAgDuBgAA8AAAAAIGAgDuBgIA7AAAAAAAAAAAAAAAAgYAAPIGAgDuBgIA7gYAAPAAAAACBgIA7gYCAPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4GA+AAAAAAAAAACBgAA8gYAAPMHAQDyBgIA7gYAAPIGAADyBgIA7gYAAPIGAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7AAAAAAAAAACBgIA7AAAAAAAAAACBgIA7gYCAO8HAQDwAAAAAgYCAO4GAADwAAAAAgYAAPAAAAACBgAA8gYCAOwAAAACBgIA9gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/x8PA+wcDAPYGAgDuBgAA8wcBAPIGAADyBgAA8gYAAPIGAADwAAAAAgYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYAAPIGAgDuBgIA7gYCAOwAAAACBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7AAAAAMHAQDyBgAA8gYCAO4GAgD3h4OA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/4eDgPoGAAD2BgIA7gYCAOwAAAACBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAgDuBgAA8gYCAOwAAAACBgIA7AAAAAAAAAACBgIA7AAAAAIGAgDsAAAAAgYCAOwAAAACBgIA7gYCAO4GAgDuBgIA7gYCAO9PS0j6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP8HAwD6BgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAgDuBgAA8gYCAO4GAgDuBgIA7AAAAAAAAAACBgIA7AAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAgYAAPIGAgDuBgIA7o6KiPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+hoKA+gYCAOwAAAACBgIA7gYCAO4GAgDvBwEA8gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYAAPIGAgDuBgIA7AAAAAAAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAIGAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDuhoKA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/oaCgPgAAAACBgIA7gYCAO4GAgDvBwEA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7AAAAAIGAADwAAAAAgYCAO4GAgDsAAAAAAAAAAIGAgDsAAAAAAAAAAAAAAACBgIA7gYAAPcHAwD6BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP9HQ0D6BgIA9gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7wcBAPIGAgDzBwEA8gYAAPAAAAACBgIA7gYCAOwAAAACBgIA7gYCAOwAAAACBgIA7gYCAO4GAgDuBgIA7AAAAAAAAAADBwMA94eDgPoGAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4OA+iYiIPYGAgDyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAgDuBgAA8gYAAPIGAgDuBgIA7gYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAIGAgDsAAAAAAAAAAOHgYD7x8PA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4WEhD6BgIA7gYCAO4GAADzBwEA8gYAAPMHAQDzBwEA8gYCAO4GAgDsAAAAAgYAAPIGAgDsAAAAAgYCAOwAAAAAAAAAAgYAAPIGAgDuBgAA+wcDAPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4OA+gYCAPYGAADzBwEA8gYAAPIGAADyBgAA8gYAAPIGAgDuBgIA7AAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYCAPaOioj6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP6GgoD6BgIA9gYAAPIGAgDuBgAA8gYAAPIGAgDuBgIA7AAAAAIGAgDsAAAAAgYCAO4WEBD7BwMA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/oaCgPoGAAD6BgIA7gYAAPIGAgDuBgIA7AAAAAIGAAD6RkJA+8fDwPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4OA+kZCQPoGAAD6BgIA84eDgPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/j4uI+4eDgPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4OA+gYCAO4GAAD6RkJA+4eDgPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/x8PA+kZCQPoGAAD6BgIA7gYCAO8HAQDwAAAAAgYCAO4GAAD6hoKA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/wcDAPoGAAD6BgAA8gYAAPIGAgDuBgIA7AAAAAIGAgDuBgIA7AAAAAAAAAACBgAA8gYCAPaOioj6BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP6Oioj6JiIg9gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAADyBgIA7gYCAOwAAAAAAAAAAgYCAO4GAADyBgIA94eDgPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/BwMA+gYAAPoGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgD6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/8/LyPuXkZD6BgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDsAAAAAgYCAOwAAAACBgIA7AAAAAAAAAAAAAAAAgYAAPAAAAACBgIA94+LiPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4OA+wcDAPYGAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDsAAAAAgYCAOwAAAACBgIA7AAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYCAPdHQ0D6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP8HAwD6BgAA9gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADyBgIA7gYCAO4GAgDsAAAAAAAAAAAAAAAAAAAAAgYCAO4GAgDuhoKA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/oaCgPsHAQDzBwEA8gYAAPIGAgDuBgAA8gYAAPIGAgDuBgIA7wcBAPMHAQDyBgAA8gYAAPIGAgDsAAAAAgYCAO4GAgDsAAAAAgYCAO4GAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAAAAAACBgIA7gYCAO4GAADyBgIA7oaCgPoGAAD+BgAA/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+hoKA+gYCAO4GAgDyBgIA8gYAAPIGAADyBgAA8gYAAPIGAgDuBgIA7wcBAPMHAQDyBgIA7gYAAPIGAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgAA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYCAO8PCwj6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP9HQ0D6BgAA8gYAAPMHAQDzBwEA8gYCAOwAAAACBgIA7gYAAPIGAADyBgAA8wcBAPMHAQDyBgIA7gYCAO8HAQDzBwEA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAPMHAQDyBgAA8wcBAPIGAADzBwEA8gYCAO4GAgDuBgIA7gYCAO6GgID3j4uI+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/4eDgPoGAgD2BgAA8wcBAPMHAQDzBwEA8gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYCAPMHAQDwAAAAAgYCAO8HAQDzBwEA8gYAAPIGAADyBgAA8gYCAO4GAADyBgAA8AAAAAAAAAACBgAA8wcBAPIGAADzBwEA8gYAAPIGAADwAAAAAgYCAO4GAADzJyMg98fDwPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYCAPQAAAACBgAA8gYAAPAAAAAAAAAAAgYCAO4GAgDuBgAA8wcBAPIGAADyBgIA7AAAAAAAAAACBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYAAPMHAQDyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAADyBgAA8gYAAPIGAADyBgIA7gYCAO4GAADyBgAA84eBgPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgIA+gYCAO4GAgDvBwEA8gYAAPIGAgDsAAAAAgYCAO4GAgDvBwEA8wcBAPIGAgDuBgAA8gYCAOwAAAAAAAAAAAAAAAIGAgDuBgIA7gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7AAAAAIGAgDuBgAA8gYAAPIGAADyBgAA8AAAAAMHAwD6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP+Hg4D6BgIA7gYCAO4GAgDuBgAA8gYAAPAAAAACBgAA8gYCAO4GAgDuBgAA8gYCAO4GAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPMHAQDyBgAA8gYCAO4GAAD6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAgD2BgIA7gYCAOwAAAACBgAA8gYAAPIGAgDuBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPAAAAAAAAAAAgYCAOwAAAACBgAA8gYAAPIGAADyBgIA7gYCAOwAAAAChoKA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/oaCgPoGAgDuBgIA7gYCAO4GAgDuBgAA8wcBAPAAAAACBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPAAAAACBgIA7gYCAO4GAADyBgAA8gYAAPIGAgDuBgIA7AAAAAIGAgDuBgIA9gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYCAPYGAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDsAAAAAw8LCPoKBAT+CgQE/gYAAP4GAAD+hoKA+gYCAO4GAADyBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDsAAAAAgYAAPIGAADyBgIA7AAAAAIGAgDuBgIA7gYAAPMHAQDyBgIA7gYAAPoKBAT+BgAA/gYAAP4GAAD+BgAA+gYCAO4GAADyBgAA8AAAAAIGAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAgDuBgIA7gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYAAPAAAAAAAAAAAgYAAPIGAADyBgIA7gYCAO/Py8j6BgAA/gYAAP+Hg4D6BgIA7gYCAO4GAADzBwEA8gYCAO4GAgDuBgAA8gYAAPAAAAAAAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAgDsAAAAAgYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgIA7gYCAO5OSkj6BgAA/gYAAP5OSkj6BgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYCAO4GAADyBgIA7AAAAAIGAgDvBwEA8wcBAPIGAgDsAAAAAgYCAO4GAgDuBgAA8gYAAPIGAAD6BgAA/gYAAP4WEBD6BgIA7gYCAO4GAADyBgAA8gYAAPIGAADwAAAAAgYCAOwAAAACBgIA7gYAAPIGAADyBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgIA7AAAAAIGAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA7gYCAOwAAAADBwEA8gYAAPIGAgDvh4OA+4eDgPoGAgDuBgIA7gYCAO4GAADyBgAA8gYAAPIGAADyBgIA7AAAAAIGAgDsAAAAAgYAAPIGAADyBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7",96:"gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDwAAAAAwcBAPMHAQDyBgIA8wcBAPIGAADyhoKA8gYAAPIGAADyBgAA8AAAAAIGAADyBgIA7gYCAO4GAgDuBgIA7wcBAPIGAADzBwEA8gYCAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPIGAADwAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPOXkZD7z8vI+4+LiPu3sbD6BgIA7wcBAPAAAAACBgAA8gYCAO4GAADyBgIA8gYCAPIGAADyBgIA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYAAPIGAgDyBgIA8gYCAPIGAADzBwEA8gYCAO8HAQDyBgAA8gYAAPIGAgDuBgAA8wcBAPMHAQDyBgAA8wcBAPMHAQDyBgIA8wcBAPMHAQDyBgIA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8oaCgPIGAgDyBgIA8wcBAPIGAgDyBgAA8wcBAPIGAgDvBwEA8wcBAPIGAgDyBgAA8gYAAPMHAQDzBwEA8gYCAO4GAADyBgIA8wcBAPIGAADyBgAA8gYCAO4GAgDsAAAAAgYCAOwAAAAAAAAAAgYAAPIGAADzBwEA8wcBAPIGAgDvBwEA8wcBAPIGAADzBwEA8oaCgPMHAQDzBwEA8gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAAAAAACBgAA8gYCAPYGAAD+BgAA/goEBP4KBAT+RkBA9gYAAPAAAAACBgIA7gYAAPIGAADyBgAA8wcBAPMHAQDyBgAA8gYAAPIGAADzBwEA8gYCAPMHAQDzBwEA8gYCAO4GAgDuBgAA8gYAAPIGAADyBgIA7gYAAPAAAAACBgAA8AAAAAIGAgDuBgIA7gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYAAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcDAPKGgoDyBgIA8oaCgPIGAgDyhoKA8gYCAOwAAAACBgAA8gYCAO4GAADyBgIA8wcBAPIGAADwAAAAAgYCAO4GAgDvBwEA8gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYCAOwAAAACBgIA7gYCAOwAAAACBgIA7gYCAO4GAgDsAAAAAgYCAO4GAADyBgAA8gYAAPMHAQDzBwEA8gYCAPMHAQDzBwEA8AAAAAIGAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO4GAADyBgAA8paQkPoGAAD+BgAA/goEBP4GAAD/FxEQ+AAAAAAAAAACBgIA7gYAAPIGAgDsAAAAAAAAAAIGAgDuBgIA7gYAAPKGgoDyBgIA8wcBAPIGAgDyBgIA8gYAAPAAAAACBgIA7gYAAPIGAADzBwEA8gYCAPIGAgDyBgAA8wcBAPKGgoDzBwEA8gYAAPIGAADyBgIA8gYCAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYCAPMHAQDyBgAA8gYCAPMHAQDyBgIA8gYCAPMHAQDzBwEA8AAAAAIGAgDuBgIA7gYAAPIGAADyhoKA8gYAAPMHAQDwAAAAAgYCAO4GAADyBgAA8AAAAAAAAAAAAAAAAgYAAPIGAADyBgIA7AAAAAIGAgDsAAAAAgYCAO4GAgDsAAAAAgYCAO4GAADyBgIA7gYCAOwAAAACBgIA7gYCAPMHAQDyBgAA8gYCAPIGAgDuBgAA8AAAAAIGAgDsAAAAAAAAAAAAAAACBgIA7gYAAPIGAADzBwEA8paSkPoGAAD+BgAA/goEBP4KBAT+hoKA+gYCAO4GAgDuBgIA7gYCAO4GAgDsAAAAAAAAAAIGAgDuBgAA8gYCAPIGAgDzBwEA8gYAAPMHAQDyBgIA8gYCAPIGAADyBgAA8wcBAPIGAADzBwEA8gYCAPIGAgDyBgIA8gYCAPMHAQDyBgIA8gYAAPMHAQDyBgIA8oaCgPIGAgDyBgAA8gYCAO8HAQDzBwEA8oaCgPIGAgDzBwEA8gYCAPMHAQDyhoKA8gYCAPMHAQDzBwEA8AAAAAAAAAACBgIA7wcBAPKGgoDyBgIA8gYCAPMHAQDyBgIA7gYAAPIGAgDuBgIA7AAAAAAAAAADBwEA8gYCAO8HAQDzBwEA8AAAAAIGAADyBgIA7gYCAOwAAAACBgAA8AAAAAIGAgDsAAAAAAAAAAAAAAACBgAA8gYCAPMHAQDyBgAA8gYAAPMHAQDyBgAA8gYAAPIGAgDuBgIA8wcBAPAAAAACBgIA7AAAAAIGAgDvBwEA85eTkPoGAAD+BgAA/gYAAP4GAAD/z8vI+gYAAPMHAQDyBgIA7gYAAPMHAQDyBgIA7gYAAPMHAQDzBwEA8gYCAPIGAgDyBgIA8wcBAPIGAgDyBgIA8wcBAPIGAADyBgIA7gYCAO8HAQDyBgIA8oaCgPIGAgDyBgIA8gYCAPIGAgDyBgIA8gYCAPMHAQDzBwEA8wcBAPIGAgDsAAAAAwcBAPIGAADzBwEA8gYCAPMHAQDzBwEA8gYAAPKGgoDyBgIA8oaCgPIGAgDzBwEA8gYCAOwAAAADBwEA8wcBAPMHAQDyBgIA8gYCAPIGAgDzBwEA8gYAAPIGAgDyBgIA8AAAAAIGAgDuBgIA7gYCAO4GAADzBwEA8gYAAPIGAgDsAAAAAgYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7AAAAAIGAgDuBgAA8gYCAPIGAgDyBgIA8gYCAPIGAgDuBgIA8oaCgPIGAADyBgIA8AAAAAIGAADyBgIA8gYAAPIGAADyFhAQ+goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/iYgIPoGAADyBgAA8gYAAPMHAQDzBwEA8gYAAPIGAgDuBgAA8wcBAPIGAgDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAADyBgAA8gYCAO8HAQDzBwEA8wcBAPIGAgDyBgIA8gYCAPKGgoDzBwEA8gYAAPMHAQDyBgIA8gYCAPIGAADyBgIA7wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDzBwEA8gYCAPMHAQDzBwEA8gYCAO4GAADyBgIA7gYCAO4GAgDyBgIA8wcBAPMHAQDyBgIA8wcBAPAAAAACBgIA7AAAAAIGAADyBgAA8gYCAO4GAgDvBwEA8gYCAO4GAgDuBgAA8wcBAPMHAQDzBwEA8wcBAPIGAADwAAAAAgYCAO4GAADzBwEA8gYAAPIGAADyBgAA8wcBAPIGAADyBgIA7gYCAPIGAADyBgIA7gYAAPIGAgDuBgAA8gYAAPIGAADylpKQ+goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/k5KSPoGAADyBgAA8gYAAPIGAADyBgIA8wcBAPIGAADyBgIA7gYAAPIGAADzBwEA8wcBAPKGgoDzBwEA8gYCAPIGAADyBgAA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgAA8gYAAPMHAQDzBwEA8wcBAPIGAADzBwEA8gYAAPMHAQDzBwMA8oaCgPIGAgDyBgIA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8gYCAO8HAQDyBgAA8gYAAPMHAQDzBwEA8gYAAPIGAgDyBgIA8gYAAPIGAADyBgIA7gYAAPMHAQDyBgIA8gYCAO4GAgDsAAAAAgYAAPMHAQDzBwEA8wcBAPIGAgDuBgAA8wcBAPAAAAACBgAA8gYAAPIGAADyBgAA8gYCAO4GAgDvBwEA8gYCAO4GAgDuBgIA7AAAAAIGAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDvj4uI+goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/8/LyPoGAADyBgAA8gYAAPIGAADyBgIA8wcBAPMHAQDyBgIA8wcBAPIGAADzBwEA8gYAAPMHAQDzBwEA8gYCAO4GAADyBgAA8gYAAPIGAADyBgIA7wcBAPIGAgDzBwEA8wcBAPIGAgDyBgAA8gYCAO8HAQDzBwEA8gYAAPMHAQDyBgIA8wcBAPIGAgDzBwEA8oaCgPKGgoDyBgIA8gYCAPIGAgDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAgDuBgAA8gYCAPMHAQDyBgIA7wcBAPIGAADzBwEA8gYAAPIGAADyBgIA8gYCAO4GAgDuBgAA8wcBAPIGAgDyBgIA7gYAAPIGAADyBgAA8gYAAPAAAAACBgAA8gYAAPIGAADzBwEA8gYAAPMHAQDyBgIA8wcBAPIGAADyBgIA7gYCAO4GAgDuBgAA8gYCAO4GAgDzBwEA8wcBAPKmoKD6BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4WEBD7BwEA8gYAAPIGAgDvBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADzBwEA8gYAAPIGAgDuBgIA7gYCAO4GAgDvBwEA8wcBAPIGAADyBgIA8gYAAPIGAgDsAAAAAgYCAO4GAgDuBgIA8wcBAPMHAQDyBgIA8wcBAPIGAADyBgIA8oaCgPIGAgDyBgAA8gYAAPIGAgDyBgIA8oaCgPIGAgDyBgIA8gYCAO8HAQDyBgIA7gYCAOwAAAACBgIA7wcBAPIGAADyBgIA7wcBAPIGAgDuBgAA8gYAAPMHAQDyBgAA8gYAAPIGAgDuBgAA8wcBAPIGAgDyBgAA8wcBAPAAAAACBgIA7AAAAAIGAADyBgAA8gYAAPIGAADyBgAA8gYAAPIGAADzBwEA8wcBAPIGAgDuBgIA7AAAAAIGAgDuBgIA7gYCAO4GAADzBwEA8wcBAPLOysj6CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP8PCwj6BgAA8AAAAAIGAgDvBwEA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgAA8gYAAPMHAQDyBgAA8gYCAO4GAgDsAAAAAgYAAPIGAADzBwEA8gYAAPMHAQDyBgAA8gYCAPAAAAACBgIA7gYAAPIGAADzBwEA8gYCAPIGAgDyBgIA8gYCAPIGAgDyhoKA8gYCAPIGAADyBgIA8wcBAPMHAQDzBwEA8wcDAPIGAgDyBgIA8wcBAPIGAADyBgIA8wcBAPIGAgDuBgIA7gYCAO4GAgDvBwEA8wcBAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYAAPMHAQDzBwEA8gYAAPIGAgDyBgIA7gYCAO4GAgDuBgIA7gYCAO8HAQDyBgAA8gYCAPIGAADyBgAA8gYCAO4GAgDzBwEA8wcBAPIGAgDuBgIA7AAAAAIGAgDsAAAAAgYCAO4GAADyBgIA8iYiIPYGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+JiIg9gYCAO4GAADyBgAA8gYAAPMHAQDyBgIA7gYAAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYCAO8HAQDyBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgAA8gYAAPIGAADyBgIA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYCAPIGAgDzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADzBwEA8wcBAPIGAADzBwEA8wcBAPIGAgDuBgIA7gYCAO4GAgDuBgAA8wcBAPIGAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPMHAQDzBwEA8gYAAPIGAADyBgIA7wcBAPIGAgDsAAAAAgYAAPIGAgDzBwEA8wcBAPIGAADyBgAA8wcBAPMHAQDyBgAA8wcBAPIGAgDuBgAA8gYCAO4GAgDuBgIA7gYCAO4GAADzBwEA8oaCgPoGAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD+FhIQ+gYAAPIGAADyBgIA7AAAAAIGAADyBgIA8wcBAPIGAgDyBgAA8gYAAPIGAADyBgAA8gYCAO4GAADyBgIA7gYCAO8HAQDyBgAA8gYAAPMHAQDwAAAAAgYAAPIGAgDuBgIA8gYCAPIGAgDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDyBgIA7wcBAPIGAgDvBwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDyhoKA8gYCAO4GAgDuBgIA7gYAAPAAAAACBgIA7gYAAPIGAADyBgAA8AAAAAAAAAACBgIA7gYAAPMHAQDwAAAAAgYAAPIGAgDuBgAA8gYCAOwAAAADBwEA8wcBAPMHAQDwAAAAAAAAAAIGAgDvBwEA8gYAAPMHAQDzBwEA8wcBAPIGAADwAAAAAgYCAO4GAADyBgIA7gYAAPAAAAAAAAAAAgYAAPAAAAACJiIg9goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD/z8vI+gYAAPYGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYCAOwAAAADBwEA8gYAAPIGAgDuBgAA8gYCAO4GAgDzBwEA8wcBAPIGAADyBgIA7gYAAPIGAgDuBgIA8wcBAPIGAADyBgAA8gYAAPMHAQDzBwEA8gYAAPIGAgDyBgIA8gYCAPMHAQDyBgIA8gYCAPMHAwDzBwEA8wcBAPMHAQDzBwEA8gYCAO4GAADwAAAAAgYAAPIGAgDsAAAAAgYAAPMHAQDyBgAA8gYCAOwAAAACBgAA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYCAO4GAADyBgAA8wcBAPAAAAAAAAAAAgYCAO4GAADzBwEA8gYAAPMHAQDyBgAA8wcBAPMHAQDyBgAA8gYCAO4GAgDuBgIA7AAAAAIGAADyBgIA7gYAAPMHAQDyDgoI+gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/g4KCPoGAADyBgAA8gYAAPIGAgDuBgIA8gYCAPIGAgDyBgAA8gYCAO4GAgDuBgAA8wcBAPIGAgDuBgIA7gYAAPIGAgDzBwEA8gYCAPMHAQDyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAADzBwEA8wcBAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAADyBgIA8gYCAPKGgoDyBgIA8wcBAPMHAQDzBwEA8gYAAPIGAgDuBgIA7gYCAO8HAQDyBgIA8gYCAO4GAgDuBgIA7gYAAPIGAgDuBgAA8wcBAPIGAgDyBgAA8gYCAO4GAADyBgAA8gYAAPIGAgDvBwEA8gYCAPAAAAAAAAAAAgYCAO4GAADzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDwAAAAAgYCAOwAAAACBgIA7AAAAAAAAAACBgIA8gYCAPJGQkD3j4uI+goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+BgAA/8/LyPpGQED2BgAA8oaCgPIGAgDyBgIA8wcBAPIGAADyBgIA8gYCAPIGAADzBwEA8gYAAPIGAgDyBgIA7wcBAPIGAgDyBgIA8gYCAPIGAADyBgAA8gYAAPIGAADzBwEA8wcBAPMHAQDyBgIA8gYCAPMHAQDzBwEA8gYCAPIGAgDyhoKA8gYCAPKGgoDzBwMA8gYCAPIGAADyBgIA8gYCAPMHAQDzBwEA8gYAAPMHAQDyBgAA8gYAAPMHAQDyhoKA8wcBAPIGAgDuBgAA8gYCAO4GAgDsAAAAAgYAAPIGAgDuBgAA8gYCAO8HAQDzBwEA8gYAAPIGAADzBwEA8gYAAPIGAADyBgIA7gYAAPIGAADzBwEA8gYCAO4GAADyBgIA8gYCAPMHAQDyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAADzBwEA8gYCAPKWkpD6CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP4OCAj+BgAA/goEBP4KBAT+CgQE/goEBP4WEhD7BwEA8gYCAO8HAQDyBgIA8gYAAPMHAQDzBwMA8wcBAPIGAADyBgIA7gYCAO4GAADzBwEA8gYCAPMHAQDyBgIA8gYCAPIGAADyBgAA8gYCAO8HAQDzBwEA8wcBAPIGAgDzBwEA8gYCAPMHAQDyBgIA8oaCgPMHAwDzBwEA8gYCAPIGAADyhoKA8wcBAPIGAgDzBwEA8oaCgPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8oaCgPMHAQDyBgAA8gYAAPAAAAACBgIA7gYAAPIGAgDuBgIA8gYCAPMHAQDzBwEA8gYAAPMHAQDyBgIA7gYAAPIGAgDvBwEA8wcBAPIGAADzBwEA8gYAAPIGAgDvBwEA8gYCAPKGgoDyBgAA8wcBAPIGAADzBwEA8gYCAO4GAADzBwEA8kZCQPYKBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP/Py8j6JiIg9wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgAA8gYCAO4GAgDyBgAA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgIA7gYAAPIGAADzBwEA8gYCAPIGAADyBgIA7wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDyBgIA7gYAAPMHAQDzBwEA8wcBAPKGgoDyBgIA8wcBAPIGAgDyBgAA8gYAAPIGAgDuBgIA7gYAAPIGAgDuBgIA8gYCAPIGAgDyBgIA8AAAAAIGAADzBwEA8wcBAPIGAADzBwEA8gYCAO4GAADyBgIA7gYCAO4GAADzBwEA8gYCAOwAAAACBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgAA8paSkPoKBAT+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+zsrI+gYCAPIGAADyBgAA8gYAAPMHAQDzBwEA8gYAAPIGAADyBgAA8gYCAO8HAQDyBgIA8gYCAOwAAAADBwEA8gYCAO4GAgDuBgAA8wcBAPMHAQDyBgIA8gYCAPMHAQDyBgAA8wcBAPIGAADzBwEA8gYCAPMHAQDyBgIA8oaCgPMHAQDzBwEA8wcBAPIGAADzBwEA8gYCAPMHAQDyBgIA8gYAAPMHAQDyBgIA8wcBAPIGAADyBgAA8wcBAPMHAQDyBgIA8gYAAPIGAgDuBgIA7AAAAAIGAADzBwEA8oaCgPIGAgDzBwEA8gYCAO8HAQDyBgIA7gYCAO4GAADzBwEA8gYCAPIGAADyBgIA8gYCAPMHAQDyBgAA8gYCAPIGAgDzBwEA8gYCAPKGgoDyBgIA8gYCAPMHAQDylpCQ+gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4SDAz+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/iYgIPoGAgDuBgIA7gYAAPIGAgDyBgAA8gYCAO4GAADyBgAA8AAAAAIGAADyBgAA8gYAAPIGAADyBgAA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPIGAADyBgAA8gYAAPIGAgDzBwEA8gYAAPMHAQDyBgAA8wcBAPIGAgDyBgAA8gYAAPIGAgDyBgIA8gYAAPIGAgDzBwEA8gYAAPMHAQDyhoKA8oaCgPIGAgDyBgAA8gYCAOwAAAADBwEA8gYCAPIGAgDzBwEA8gYCAO4GAADyBgAA8gYCAO4GAADzBwEA8gYAAPIGAADyBgIA7gYCAPIGAADyBgAA8AAAAAIGAADzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzj4uI+goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/g4ICP4GAAD+CgQE/gYAAP4GAAD+CgQE/4+LiPpGQED3BwEA8wcBAPMHAQDyBgAA8gYAAPIGAgDuBgIA7gYCAO4GAADzBwEA8wcBAPIGAADyBgAA8wcBAPIGAADzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAADyBgAA8wcBAPIGAADzBwEA8oaCgPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDzBwEA8gYAAPIGAgDvBwEA8gYCAO4GAADyBgAA8gYAAPMHAQDyBgIA7gYAAPIGAADyBgAA8wcBAPMHAQDyBgAA8gYAAPMHAQDwAAAAAgYAAPMHAQDyBgIA8wcBAPMHAQDyBgIA8wcBAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDvBwEA8gYCAPIWEhD6BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP5OSkj6BgAA8wcBAPMHAQDyBgAA8gYCAPIGAgDuBgIA7gYCAO4GAgDvBwEA8wcBAPIGAADzBwEA8gYAAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAO4GAgDyBgIA8gYCAPIGAADyBgIA8oaCgPIGAgDyBgAA8wcBAPIGAgDuBgAA8gYAAPIGAADyBgAA8oaCgPIGAADyBgAA8gYCAPIGAgDyBgAA8wcBAPIGAADzBwEA8gYCAO4GAADyBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYAAPMHAQDyBgIA7gYAAPIGAgDuBgIA7gYAAPMHAQDzBwEA8gYAAPIGAgDzBwEA8gYAAPIGAADyBgAA8gYCAO4GAgDuBgAA8AAAAAMHAQDyBgIA82djYPYKBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+DggI/goEBP4GAAD+FhAQ+wcBAPMHAQDyBgIA8gYCAPIGAADyBgIA7wcBAPMHAQDzBwEA8gYCAPMHAQDyBgIA8gYCAPMHAQDyBgAA8gYCAPMHAQDzBwEA8wcBAPMHAQDyhoKA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgAA8gYAAPIGAgDyBgIA8gYCAPIGAgDyBgAA8wcBAPMHAQDyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDsAAAAAAAAAAAAAAAChoKA8gYCAPIGAADyBgAA8gYAAPIGAgDvBwEA8wcBAPMHAQDyBgAA8gYCAPMHAQDyBgIA7gYCAO4GAADzBwEA8oaCgPMHAQDwAAAAAgYCAO4GAADyJiIg95eTkPoKBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD/j4uI+sbAwPYGAgDyhoKA8oaCgPMHAQDyBgAA8AAAAAIGAADzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8oaCgPIGAADzBwEA8gYAAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADyBgIA7wcBAPMHAQDwAAAAAAAAAAAAAAACBgIA7AAAAAAAAAAAAAAAAgYCAOwAAAAAAAAAAAAAAAIGAgDvBwEA8gYCAPIGAADyBgIA7gYAAPIGAADyBgAA8wcBAPIGAADzBwEA8gYCAPMHAQDzBwEA8gYAAPIGAADzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAADyjoqI+gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/s7KyPsHAQDzBwEA8gYCAPMHAQDzBwEA8gYAAPIGAADzBwEA8gYCAPIGAADyBgIA8wcBAPKGgoDyBgIA8wcBAPIGAgDyhoKA8oaCgPMHAQDyBgAA8gYCAPMHAQDzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAgDyBgIA8wcBAPIGAADyBgIA7gYAAPMHAQDyBgAA8wcBAPMHAQDwAAAAAAAAAAAAAAACBgIA7wcBAPMHAQDyBgIA7gYAAPIGAgDuBgIA7AAAAAAAAAACBgIA7gYAAPAAAAACBgAA8wcBAPIGAADyBgAA8gYCAO4GAADzBwEA8wcBAPMHAQDyBgIA7gYAAPIGAADyBgAA8wcBAPIGAgDuBgIA8wcBAPIWEhD6CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+DggI/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP+XkZD6BgAA8gYCAO4GAgDyBgIA8gYCAO8HAQDyBgIA8gYAAPMHAQDyBgIA7gYCAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyhoKA8gYAAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADwAAAAAgYAAPIGAgDuBgIA7AAAAAAAAAACBgIA7gYAAPIGAADzBwEA8gYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAgYCAO4GAgDsAAAAAwcBAPMHAQDyBgAA8gYAAPIGAADzBwEA8gYCAPIGAgDyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8jYwMPoKBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4OCAj+CgQE/gYAAP4GAAD+BgAA+gYCAO4GAgDyBgIA8gYAAPIGAADyBgIA8gYCAO4GAADyhoKA8wcBAPIGAgDyBgIA8gYCAO4GAgDyBgIA8gYCAPIGAgDyBgAA8oaCgPIGAgDzBwEA8gYCAPKGgoDzBwEA8gYCAPIGAgDyBgIA8wcBAPMHAQDyBgIA7wcBAPIGAgDuBgAA8gYCAO4GAADyBgIA7gYCAO4GAADyBgAA8gYAAPMHAQDyBgIA8wcBAPIGAgDsAAAAAgYCAO4GAgDuBgAA8gYCAO4GAADzBwEA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8wcBAPIGAADzBwEA8gYAAPIGAgDsAAAAAwcBAPIGAADyJiIg98/LyPoKBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD/x8PA+kZCQPYGAADyBgIA8gYAAPIGAADyBgAA8gYAAPIGAgDuBgAA8gYCAPIGAgDyBgAA8gYAAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAADzBwEA8gYCAO8HAQDzBwEA8gYAAPIGAgDzBwEA8wcBAPKGgoDzBwEA8gYAAPIGAADwAAAAAgYCAO4GAADyBgAA8wcBAPMHAQDyBgAA8gYAAPIGAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAADzBwEA8gYAAPIGAADyBgIA7gYAAPIGAgDvBwEA8wcBAPMHAQDwAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgD3h4OA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/4+LiPomIiD3BwEA8gYCAO4GAgDuBgIA8wcBAPIGAADyBgAA8gYCAO8HAQDyBgIA7gYAAPMHAQDyBgIA8oaCgPMHAQDzBwEA8gYCAPIGAADyBgIA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgAA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADyBgIA7gYCAO4GAADyBgIA8gYAAPMHAQDyBgAA8gYCAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAgDzBwEA8wcBAPIGAADwAAAAAgYCAO8HAQDyBgIA7wcBAPIGAgDsAAAAAgYCAO4GAADzBwEA8kZCQPePi4j6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP+Pi4j6BgIA9gYCAO4GAgDuhoKA8wcBAPIGAADyBgAA8gYAAPMHAQDyBgAA8gYAAPMHAQDyhoKA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAADyBgAA8wcBAPIGAgDyhoKA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAADyBgAA8gYAAPMHAQDyhoKA8wcBAPMHAQDzBwEA8wcBAPIGAgDuBgIA7gYCAO4GAADyBgAA8gYAAPIGAADyBgAA8wcBAPMHAQDwAAAAAgYAAPIGAADyBgAA8gYCAO4GAADyBgIA7gYAAPIGAADyxsDA94+LiPoKBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+DggI/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT/T0tI+gYAAPcHAQDyBgAA8gYCAPIGAgDsAAAAAgYCAO8HAQDyBgAA8gYAAPIGAADyBgIA8wcBAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDuBgIA7gYAAPMHAQDyBgAA8gYCAPMHAQDyBgAA8gYCAO8HAQDwAAAAAgYCAO4GAADyBgAA8gYAAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYCAOwAAAACBgAA8gYCAO4GAgDuBgAA8gYAAPJmYmD3V1NQ+gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/g4ICP4GAAD+BgAA/gYAAP4GAAD+CgQE/g4ICP4KBAT+CgQE/4+LiPqGgoD2BgIA8wcDAPIGAADyBgAA8gYCAO4GAADzBwEA8gYCAPMHAQDyBgIA7gYCAPIGAgDyBgAA8gYAAPIGAADzBwEA8wcBAPIGAgDzBwEA8gYCAPIGAgDyhoKA8oaCgPMHAQDzBwEA8gYCAPIGAgDuBgAA8wcBAPMHAQDyBgAA8gYCAO8HAQDzBwEA8gYAAPIGAgDuBgIA7wcBAPIGAADyBgAA8gYAAPMHAQDyBgAA8gYCAO8HAQDzBwEA8gYCAO8HAQDyBgIA7wcBAPIGAADzBwEA8gYAAPIGAADyBgIA7kZCQPeXk5D6CgQE/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4GAAD+CgQE/gYAAP4KBAT+CgQE/goEBP4OCAj+DggI/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4OCAj+BgAA/gYAAP+Pi4j6JiIg9gYAAPAAAAAAAAAAAwcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgAA8wcBAPIGAgDyBgIA8gYCAPMHAQDyBgIA8gYCAPIGAgDzBwEA8wcBAPIGAADzBwEA8gYCAPMHAQDwAAAAAgYAAPMHAQDzBwEA8gYCAO4GAgDuBgIA7wcBAPIGAADyBgIA7gYAAPIGAgDzBwEA8gYAAPIGAgDuBgIA7gYCAO4GAADzBwEA8gYCAPIGAADyBgAA8gYAAPIGAADyRkJA95eTkPoKBAT+CgQE/g4ICP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD/j4uI+gYCAPYGAgDuBgIA7gYCAO4GAADzBwEA8oaCgPMHAQDzBwEA8wcBAPKGgoDyBgAA8gYAAPMHAQDyBgAA8wcBAPIGAgDyBgAA8wcBAPIGAgDyBgIA8wcBAPIGAgDyBgIA8gYCAPIGAADyBgAA8gYCAPIGAgDyBgIA7AAAAAMHAQDzBwEA8gYCAO4GAgDuBgIA7gYCAPMHAQDyBgAA8wcBAPMHAQDyBgIA8wcBAPIGAgDuBgIA7AAAAAIGAADyBgAA8oaCgPMHAQDyBgIA7gYCAO4mICD7z8vI+gYAAP4KBAT+CgQE/g4ICP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/8fDwPoWEBD6BgIA7gYCAO4GAgDuBgAA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA7gYAAPIGAADzBwEA8gYCAPIGAgDyBgAA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYAAPIGAADzBwEA8wcDAPKGgoDwAAAAAgYAAPMHAQDzBwEA8gYCAO4GAgDuBgAA8gYAAPIGAADyBgAA8wcBAPMHAQDzBwEA8wcBAPIGAgDuBgIA7gYCAO4GAADyBgIA8wcBAPMHAQDyBgIA75eRkPoKBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgIA+gYAAPIGAADzBwEA8wcBAPIGAgDuBgIA8wcBAPIGAADyBgAA8gYCAPIGAgDyBgIA8gYCAPIGAgDyBgIA8gYCAPIGAgDyBgIA8wcBAPMHAQDyBgAA8wcBAPMHAwDyhoKA8gYCAPMHAQDwAAAAAgYCAO4GAgDyBgIA8gYAAPIGAADyBgIA7gYCAPIGAADyBgIA7wcBAPMHAQDyBgAA8wcBAPIGAADyBgIA7gYCAO4GAADyBgAA8wcBAPIGAAD2xsLA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/goEBP4KBAT+DggI/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/o6KiPpGQkD3BwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDyBgIA8gYCAPIGAgDyBgIA8gYCAPIGAgDzBwEA8wcBAPIGAgDyhoKA8wcBAPMHAQDzBwEA8gYCAPIGAgDyhoKA8gYAAPMHAQDyBgIA7gYCAO4GAgDuBgAA8gYAAPMHAQDyBgIA7gYCAO8HAQDyBgAA8gYAAPMHAQDzBwEA8wcBAPMHAQDyBgAA8AAAAAIGAADzBwEA8iYgIPuHg4D6BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP+Pi4j7R0NA9wcBAPIGAgDuBgIA8gYAAPIGAADyBgIA8wcBAPMHAQDzBwEA8gYAAPIGAADzBwEA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYCAO4GAADyBgIA7gYCAOwAAAACBgAA8wcBAPMHAQDyBgIA7gYAAPIGAgDyhoKA8gYCAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYAAPIGAAD2TkpI+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+DggI/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/hYSEPsHAQDyBgAA8gYCAO4GAADyBgIA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgIA8wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgIA7gYCAPKGgoDzBwEA8gYCAOwAAAADBwEA8gYAAPMHAQDyBgAA8wcBAPMHAQDyBgIA8wcBAPIGAgDzBwEA8gYCAPIGAgDzBwEA8iYgIPuPi4j6BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP+Xk5D6pqCg+gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDzBwEA8wcBAPIGAgDyBgAA8gYAAPIGAADyBgAA8wcBAPIGAgDyBgAA8gYAAPIGAgDuBgAA8gYCAO8HAQDzBwEA8wcBAPMHAQDyhoKA8gYAAPIGAADyBgIA8wcBAPImIiD2zsrI+gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/g4ICP4KBAT+DggI/g4ICP4KBAT+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/paSkPomIiD3BwEA8wcBAPIGAgDzBwEA8gYCAPIGAgDzBwEA8wcBAPIGAgDzBwEA8wcBAPMHAQDyBgAA8wcBAPIGAADzBwEA8wcDAPIGAgDzBwEA8gYCAPIGAgDuBgAA8gYAAPMHAQDyBgAA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA9g4KCPvPy8j6CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4OCAj+CgQE/goEBP4KBAT+lpKQ+kZCQPYGAADyhoKA8gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPIGAgDzBwEA8gYCAPIGAADyBgAA8gYCAPMHAQDyBgAA8wcBAPIGAADyBgAA8kZAQPYWEhD7z8vI+gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+DggI/goEBP4KBAT+CgQE/4+LiPoWEhD6ZmJg9gYCAPKGgoDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDyhoKA8wcBAPMHAQDyBgIA7AAAAAIGAADzBwEA8gYAAPIGAADyBgIA7gYAAPIGAgD2FhIQ+8/LyPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/o6KiPomIiD2BgAA8gYCAPIGAADyBgIA8gYAAPIGAADyBgAA8gYAAPIGAADzBwEA8gYAAPIGAADyBgIA7wcBAPMHAQDyBgIA8gYAAPIGAADyFhAQ+w8LCPoGAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4SDAz+BgAA/g4ICP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+xsLA+paQkPsHAQDzBwEA8gYCAO4GAgDyBgAA8wcBAPMHAQDzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAgDuBgAA+kZCQPvPy8j6BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/g4ICP+Pi4j6joqI+kZAQPoGAgDyBgIA8wcBAPMHAQDyBgIA8wcBAPKGgID3FxEQ+o6KiPvPy8j6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4OCAj+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/g4ICP4OCAj+CgQE/gYAAP4GAAD+CgQE/g4ICP4OCAj+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+DggI/goEBP+Xk5D6lpKQ+rawsPpGQkD2BgAA86ehoPoKBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/g4ICP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD/p6Gg+4+LiPoKBAT+CgQE/goEBP4OCAj+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP4GAAD+CgQE/g4ICP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+DggI/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+DggI/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT/z8vI+8/LyPoKBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT/l5OQ+6ehoPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/g4ICP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/g4ICP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT/t7Gw+wcBAPKmoqD2hoCA+paSkPuPi4j6BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/goEBP/X09D6joqI+xcREPpGQED2BgAA8wcBAPIGAgDzBwEA8wcBAPIGAADyFhAQ+oaCgPuPi4j6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP/Py8j6VlJQ+iYgIPoGAgDzBwEA8gYAAPIGAgDuBgAA8wcBAPIGAgDyBgAA8gYCAO4GAADyBgIA7gYAAPIGAADylpCQ+tbS0PoGAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+DggI/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT/DwsI+iYgIPoGAgDyhoKA8wcBAPMHAQDyBgIA7gYAAPIGAADyBgIA7gYCAPIGAgDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAADyBgIA8wcBAPIGAgD2joqI+gYAAP4GAAD+BgAA/g4ICP4OCAj+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4OCAj+CgQE/goEBP4KBAT+CgQE/g4ICP4OCAj+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD/z8vI+hYSEPpmYmD3BwEA8wcBAPMHAwDzBwMA8wcBAPMHAQDyBgAA8gYCAPIGAADyBgAA8gYCAPMHAQDzBwEA8wcBAPKGgoDyBgIA8gYCAPMHAQDyBgIA8gYCAPIGAADyBgAA8kZCQPYWEhD7j4uI+goEBP4KBAT+CgQE/gYAAP4KBAT+DggI/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT+CgQE/g4ICP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/8/LyPoOCgj6RkBA9gYAAPIGAADyBgAA8gYCAPIGAgDyhoKA8wcBAPIGAADyBgIA8wcBAPIGAgDuBgAA8gYCAPIGAADzBwEA8gYCAPKGgoDyBgIA8gYAAPMHAQDyhoKA8oaCgPIGAADzBwEA8gYAAPIGAgDyBgIA9o6KiPoKBAT+BgAA/gYAAP4KBAT+DggI/g4ICP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP/X09D6FhIQ+oaAgPYGAgDyBgAA8gYAAPIGAADyBgAA8gYAAPIGAgDyhoKA8gYCAPMHAQDyBgIA8wcBAPIGAADyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgAA8gYCAPIGAgDzBwEA8oaCgPIGAgDyBgAA8gYAAPIGAADwAAAAAgYAAPImIiD2npqY+gYAAP4KBAT+DggI/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/gYAAP4OCAj+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/s7KyPpGQkD2BgIA8wcBAPMHAQDyBgAA8gYCAPIGAgDyBgIA8wcBAPIGAgDyBgIA8gYCAPMHAQDzBwEA8gYAAPMHAQDyBgIA8wcBAPMHAQDyBgAA8wcBAPIGAADyBgAA8wcBAPIGAgDzBwEA8gYCAPIGAgDuBgIA7gYCAO4GAADwAAAAAgYCAO8HAQDzBwEA8oaAgPuHg4D6BgAA/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+DggI/goEBP4KBAT+DggI/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP+Xk5D6JiAg+gYCAPMHAQDzBwEA8wcBAPIGAgDzBwEA8wcBAPIGAADzBwEA8wcBAPIGAgDyBgIA8wcBAPMHAQDyBgIA7gYAAPMHAQDzBwEA8wcBAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDzBwEA8gYCAPKGgoDyBgIA8wcBAPIGAADyBgIA7gYAAPIGAADyBgAA8AAAAAIGAADyDgoI+gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+DggI/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/lZSUPrGwMD3BwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPKGgoDzBwEA8gYCAO8HAQDyBgIA7gYAAPIGAgDuBgAA8gYCAPIGAgDzBwEA8gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDwAAAAAgYAAPAAAAACBgAA8gYCAO4GAgDsAAAAAwcDAPePi4j6CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/g4ICP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP+Pi4j6JiAg+wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPKGgoDyBgIA8wcBAPMHAQDyBgIA7gYCAO4GAgDuBgIA7wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAADyBgAA8wcBAPIGAADwAAAAAgYCAO8HAQDyBgAA8AAAAAAAAAADBwEA8gYCAO4mIiD2joqI+goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+DggI/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/s7KyPqGgID3BwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPKGgoDyBgIA8wcBAPMHAQDyBgAA8wcBAPIGAADyBgAA8wcBAPIGAgDyBgIA8gYCAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDyBgIA7gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA8gYAAPIGAgDuBgIA8hYSEPoKBAT+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4OCAj+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT/l5GQ+wcBAPMHAQDzBwEA8wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyhoKA8wcBAPIGAADyBgIA7gYAAPIGAgDuBgAA8wcBAPMHAQDzBwEA8gYAAPMHAQDzBwEA8oaCgPIGAgDzBwEA8gYCAPIGAgDzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAgDzBwEA8gYAAPMHAQDyBgIA7wcBAPIGAgDuBgAA8gYAAPImICD7z8vI+goEBP4GAAD+CgQE/goEBP4OCAj+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/8fDwPomICD7BwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPKGgoDyBgIA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPMHAQDzBwEA8gYCAPIGAgDzBwEA8oaCgPIGAgDyBgIA8gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgIA7wcBAPIGAADzBwEA8gYCAPMHAQDyZmJg94+LiPoGAAD+CgQE/goEBP4GAAD+CgQE/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD/j4uI+iYiIPcHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8oaCgPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8oaCgPMHAQDzBwEA8wcBAPIGAgDzBwEA8gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYCAO8HAQDzBwEA8wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDyBgIA8kZCQPePi4j6CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP+Pi4j6RkJA9gYAAPIGAADzBwEA8gYAAPIGAADzBwEA8wcBAPMHAQDyBgIA8oaCgPMHAQDyBgIA8oaCgPIGAgDyBgIA8oaCgPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPIGAADyBgIA8gYAAPIGAADyBgIA7gYCAPIGAgDyBgAA8wcBAPMHAQDyBgIA8wcBAPIGAgDyhoKA8oaCgPMHAQDyBgIA8wcBAPIGAADzBwEA8gYAAPIGAgDuBgIA8gYCAPIGAgDyBgIA8wcBAPIGAgDyBgIA8gYAAPMHAQDzBwEA8wcBAPJGQkD3j4uI+goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/g4ICP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP4OCAj+CgQE/g4ICP4OCAj+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/09LSPpGQkD3BwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPMHAQDyBgIA8gYCAPIGAgDyBgIA8gYCAPMHAQDzBwEA8gYAAPIGAgDyBgIA8gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDyBgIA8oaCgPMHAQDyBgIA8wcBAPIGAgDuBgAA8gYAAPMHAQDyBgIA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgIA8gYCAPIGAADyhoCA909LSPoKBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4OCAj+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT/j4uI+sbAwPYGAgDyBgIA7wcBAPMHAQDyBgAA8gYAAPMHAQDwAAAAAgYAAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPIGAADzBwEA8wcBAPIGAgDyhoKA8gYAAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYCAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgIA8gYAAPIGAgDyBgAA8gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDuBgAA8wcBAPMHAQDzBwEA8mZiYPeXk5D6CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/gYAAP4KBAT+DggI/g4ICP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP+Pi4j6RkJA9gYCAPIGAADzBwEA8gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAADzBwEA8gYCAPMHAQDyBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDyBgIA8wcBAPIGAADzBwEA8gYAAPIGAADyBgAA8wcBAPIGAgDzBwEA8wcBAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAADyBgAA8gYCAO8HAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPMHAQDzBwEA8wcBAPIGAgDyBgIA7wcBAPMHAQDzBwEA8wcBAPJGQkD3j4uI+g4ICP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/goEBP4KBAT+DggI/goEBP4KBAT+CgQE/gYAAP4GAAD+DggI/4+LiPpGQkD2BgAA8gYAAPIGAgDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADyhoKA8gYCAPMHAQDyBgIA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPMHAQDyBgIA8wcBAPIGAADyBgAA8wcBAPIGAgDyBgIA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYCAPIGAADyBgIA7gYCAO4GAgDuBgAA8gYAAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8oaCgPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDyJiIg98/LyPoKBAT+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP4KBAT/19PQ+kZCQPYGAgDzBwEA8wcBAPMHAQDyBgAA8wcBAPIGAADyBgIA8wcBAPIGAgDzBwEA8gYCAPMHAQDyBgIA8gYAAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPKGgoDyhoKA8oaCgPMHAQDyBgIA8wcBAPIGAgDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDzBwEA8gYCAPIGAADyBgIA8wcBAPIGAADyBgAA8gYAAPMHAQDyBgAA8gYAAPIGAADyBgIA7gYCAO4GAADzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDyhoKA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPMHAQDyBgIA7hYQEPoKBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+CgQE/gYAAP4KBAT+NjAw+oaCgPKGgoDzBwEA8wcBAPMHAQDzBwEA8gYCAO4GAgDyBgAA8wcBAPKGgoDyBgAA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYAAPMHAQDyBgIA7gYAAPIGAgDuBgAA8gYAAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDyhoKA8oaCgPMHAQDyBgIA8gYCAPIGAgDyBgAA8wcBAPIGAADyBgAA8gYAAPOXkZD6BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4OCgj6BgIA8oaCgPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYAAPKGgoDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAwDyBgAA8wcBAPIGAADzBwEA8gYAAPIGAADyBgAA8gYAAPMHAQDyBgAA8wcBAPMHAQDyhoKA8oaCgPKGgoDyBgIA8gYCAPIGAADzBwEA8wcBAPMHAQDyBgAA8AAAAAIGAADyBgAA8gYCAO8HAQDyzsrI+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/g4ICP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/oaCgPoGAgDuBgAA8gYCAO4GAgDzBwEA8wcBAPMHAQDyBgAA8gYCAO4GAADyBgAA8gYCAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYCAPMHAQDzBwEA8gYCAPMHAQDyBgAA8gYCAPIGAADyBgAA8gYCAPIGAgDyBgIA8wcBAPIGAADzBwEA8wcBAPIGAgDuhoKA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYAAPMHAQDwAAAAAwcBAPMHAQDyBgAA8gYCAPIGAgDyhoKA8oaCgPKGgoDyBgIA8wcBAPIGAgDyBgIA8wcBAPMHAQDyBgIA8gYAAPMHAQDyBgIA7gYAAPMHAQDyBgAA94eDgPoGAAD+BgAA/gYAAP4GAAD+CgQE/g4ICP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD/j4uI+kZCQPYGAADyBgIA7wcBAPMHAQDyBgIA8oaCgPMHAQDyBgIA7wcBAPIGAgDzBwEA8gYAAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPMHAQDyBgIA8wcBAPIGAgDyBgAA8wcBAPMHAQDyBgIA8wcBAPIGAgDvBwEA8gYAAPIGAADzBwEA8gYCAO4GAADyBgIA7gYCAPMHAQDyBgIA8gYAAPMHAQDzBwEA8wcBAPMHAQDyBgIA7wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgIA8gYCAPIGAADzBwEA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgAA8gYAAPoGAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT/R0NA9gYCAPIGAgDzBwEA8gYCAPIGAgDzBwEA8wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAgDyhoKA8gYCAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgAA8gYCAPMHAQDyBgAA8gYAAPMHAQDyBgAA8wcBAPIGAgDyBgAA8gYCAO4GAgDuBgAA8gYCAO4GAADzBwEA8wcBAPIGAgDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAADyBgAA8gYAAPIGAgDzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPJOSkj6BgAA/gYAAP4KBAT+DggI/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4WEhD6BgAA8gYCAPIGAgDzBwEA8gYAAPMHAQDyBgIA8wcBAPIGAgDyBgIA8gYCAPIGAgDyBgIA8gYAAPIGAgDyBgIA7gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYAAPIGAADzBwEA8wcBAPIGAADzBwEA8gYAAPIGAgDuBgAA8gYAAPMHAQDyBgIA7wcBAPIGAADzBwEA8wcBAPMHAQDyBgAA8wcBAPIGAADyBgIA8gYAAPMHAQDyBgAA8gYAAPIGAgDyBgAA8wcBAPMHAQDyBgIA8gYCAPMHAQDyBgAA8oaCgPIGAADyBgIA7wcBAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAO5GQED3j4uI+gYAAP4OCAj+CgQE/goEBP4OCAj+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/5eTkPoGAgDzBwEA8oaCgPIGAgDzBwEA8wcBAPMHAQDyhoKA8gYCAPIGAADzBwEA8oaCgPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYAAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAADzBwEA8wcBAPIGAgDyhoKA8wcBAPMHAQDyBgIA8gYAAPIGAgDyBgAA8oaCgPIGAADzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDyBgIA8wcBAPIGAgDzBwEA8gYAAPIGAgDzBwEA8wcBAPMHAQDyBgIA8gYCAPIGAgDzBwEA8gYCAPIGAgDyBgAA8gYAAPIGAADyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDzBwEA8gYAAPIGAADyJiAg+goEBP4KBAT+DggI/goEBP4OCAj+CgQE/g4ICP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/qagoPoGAADyBgAA8gYAAPIGAADyBgIA8gYCAPIGAADyBgIA8gYCAO8HAQDyBgAA8wcBAPIGAADyBgAA8gYCAPIGAADyBgIA7gYAAPIGAADyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPMHAQDyBgAA8wcBAPIGAADyBgAA8gYAAPMHAQDyBgIA8wcBAPIGAgDyBgIA7wcBAPKGgoDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPIGAgDvBwEA8gYAAPIGAgDvBwEA8gYCAPKGgoDyBgIA8gYCAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDyBgIA8gYAAPIGAADzBwEA8wcBAPAAAAACBgAA8gYCAO4GAADyBgIA7s7KyPoGAAD+BgAA/gYAAP4GAAD+CgQE/g4ICP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+lpKQ+gYCAPMHAQDzBwEA8wcBAPKGgoDyBgIA8gYCAPMHAQDzBwEA8gYCAPMHAQDzBwEA8gYCAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYCAPIGAADyBgAA8gYAAPIGAgDvBwEA8gYCAPMHAQDzBwEA8gYCAPIGAgDzBwEA8gYAAPIGAADyBgAA8wcBAPKGgoDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDyBgIA8gYCAPIGAADyBgAA8gYCAO4GAADyBgIA8wcBAPIGAgDyhoKA8gYCAPIGAADzBwEA8gYCAPMHAQDyBgIA8wcBAPIGAADzBwEA8oaCgPIGAgDyBgIA8gYAAPIGAADzBwEA8wcBAPIGAgDzBwEA8gYAAPIGAADyBgAA8iYiIPfHw8D6BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/g4ICP4OCAj+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+JiIg9wcBAPMHAQDzBwEA8gYCAO4GAgDyBgAA8wcBAPMHAQDyhoKA8wcBAPMHAQDyBgAA8gYCAPMHAQDyhoKA8wcBAPIGAADzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDyBgIA8gYCAPIGAgDyBgAA8gYCAO4GAgDvBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAgDyBgIA8gYCAPIGAADzBwEA8gYCAPIGAgDzBwEA8oaCgPMHAQDzBwEA8gYCAPIGAgDzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAgDyBgAA8wcBAPIGAADyBgAA8gYCAO8HAQDzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIOCgj6BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+DggI/goEBP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP6WkpD6BgIA8gYCAPIGAgDzBwEA8wcBAPKGgoDzBwEA8wcBAPIGAADzBwEA8gYAAPMHAQDyBgAA8wcBAPIGAgDuBgAA8gYAAPIGAADzBwEA8wcBAPIGAADzBwEA8oaCgPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgIA8gYCAPIGAADyBgIA8wcBAPIGAgDyBgAA8gYCAPIGAADyBgAA8AAAAAIGAADyBgAA8wcBAPIGAADyBgIA8gYAAPIGAADzBwEA8wcBAPIGAADyBgIA8wcBAPMHAQDzBwEA8wcBAPKGgoDyBgIA8wcBAPIGAgDyBgIA8gYCAPJGQED3z8vI+gYAAP4GAAD+DggI/goEBP4GAAD+CgQE/g4ICP4KBAT+CgQE/goEBP4KBAT+CgQE/4+LiPpmYmD3BwEA8wcBAPKGgoDyBgIA8gYCAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPIGAgDyBgAA8gYAAPKGgoDzBwEA8gYCAPKGgoDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8gYCAPIGAADzBwEA8wcBAPIGAgDzBwEA8gYAAPMHAQDzBwEA8gYAAPMHAQDyBgIA7gYAAPIGAADyBgAA8AAAAAMHAQDzBwEA8wcBAPAAAAACBgAA8gYAAPIGAADyBgAA8gYAAPIGAgDuBgAA8gYAAPMHAQDzBwEA8gYCAPIGAgDyBgIA8gYCAPIGAgDzBwEA8wcBAPIGAADyDgoI+goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/g4KCPsHAQDyhoKA8oaCgPIGAgDzBwEA8gYCAPMHAQDyBgAA8gYAAPMHAQDzBwEA8gYAAPKGgoDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPMHAQDyBgIA8wcBAPIGAgDuBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8oaCgPIGAADyBgAA8gYAAPIGAgDuBgIA7gYCAO8HAQDyBgIA7gYCAO4GAADyBgAA8wcBAPMHAQDyBgIA7wcBAPMHAQDyBgIA8gYAAPIGAgDuBgAA8gYAAPMHAQDzBwEA8gYCAPIGAgDyBgIA8oaCgPIGAgDzBwEA8gYCAPIGAADyhoCA98/LyPoKBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/mZiYPYGAADyBgIA8oaCgPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAADzBwEA8gYCAPIGAgDzBwEA8oaCgPIGAgDvBwEA8gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYCAPIGAgDzBwEA8gYCAPIGAADzBwEA8wcBAPMHAQDyBgIA8gYAAPMHAQDzBwEA8gYCAPIGAADyBgAA8wcBAPMHAQDzBwEA8gYAAPIGAgDzBwEA8wcBAPMHAQDyBgIA8gYAAPIGAADyBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgIA8gYAAPIGAgDuBgIA7wcBAPMHAQDyBgAA8gYAAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYAAPIGAADzBwEA8wcBAPIGAgDyBgIA8gYCAPIGAgDzBwEA8wcBAPIGAADyBgAA8hYSEPoKBAT+BgAA/goEBP4GAAD+CgQE/goEBP4GAAD+CgQE/gYAAP4KBAT+lpKQ+gYCAPIGAgDzBwEA8gYCAPMHAQDzBwEA8gYCAPIGAgDyBgIA8wcBAPIGAADzBwEA8gYAAPIGAgDuBgIA7wcBAPIGAgDuBgAA8gYCAPIGAADyBgAA8gYCAPMHAQDyBgIA8wcBAPIGAgDyBgIA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyhoKA8wcBAPMHAQDzBwEA8wcBAPIGAgDuBgAA8gYCAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPIGAgDzBwMA8wcBAPMHAQDzBwEA8AAAAAIGAADzBwEA8AAAAAIGAADyBgIA8gYAAPIGAgDvBwEA8oaCgPIGAgDyBgAA8wcBAPIGAADwAAAAAgYAAPMHAQDyBgAA8gYCAO4GAADzBwEA8wcBAPIGAgDyBgIA8gYCAPIGAgDzBwEA8gYAAPIGAADyBgAA8kZCQPYKBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+RkJA9wcBAPIGAgDyBgIA8gYCAPKGgoDzBwEA8wcBAPKGgoDzBwEA8wcBAPMHAQDyBgIA7gYCAO4GAADyBgIA8gYAAPIGAADyBgIA7gYCAO4GAgDyBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDyBgIA8gYCAPMHAQDyBgIA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPMHAQDyBgAA8wcBAPMHAQDyBgAA8gYCAO8HAQDzBwEA8wcBAPMHAQDzBwEA8gYCAO4GAgDvBwEA8gYAAPIGAADyBgAA8gYCAO4GAADzBwEA8wcBAPIGAADyBgAA8wcBAPMHAQDyBgIA7gYCAO8HAQDyBgAA8AAAAAIGAADyBgAA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPMPCwj6BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP7Oysj6BgIA8wcBAPIGAgDyBgIA8gYCAPIGAgDyBgIA8oaCgPKGgoDyBgIA8gYCAPIGAgDvBwEA8gYAAPMHAQDyBgAA8gYAAPIGAgDvBwEA8gYAAPMHAQDzBwEA8gYAAPMHAQDzBwEA8gYCAPIGAgDyBgAA8wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDuBgAA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYAAPIGAADyBgAA8wcBAPIGAgDuBgAA8gYAAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAgDuBgAA8gYCAO4GAADzBwEA8gYAAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYAAPIGAAD6BgAA/gYAAP4KBAT+CgQE/goEBP4OCAj+BgAA/goEBP6WkJD7BwEA8wcBAPIGAADyBgAA8gYCAPKGgoDyBgIA7wcBAPMHAQDzBwEA8wcBAPKGgoDyBgIA8gYCAO4GAADwAAAAAgYCAO4GAADzBwEA8gYAAPIGAgDwAAAAAgYAAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgIA8oaCgPMHAQDyBgAA8gYAAPMHAQDzBwEA8gYAAPIGAgDuBgAA8wcBAPIGAgDuBgAA8gYAAPIGAADyBgAA8gYAAPIGAADzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYAAPIGAADyBgIA8wcBAPIGAgDyBgIA8gYCAPIGAgDzBwEA8wcBAPIGAADyhoKA8wcBAPMHAQDzz8vI+goEBP4KBAT+CgQE/goEBP4OCAj+CgQE/4+LiPoGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPKGgoDyBgIA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgAA8gYCAO4GAADzBwEA8wcBAPIGAADyBgAA8wcBAPIGAADzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAADyBgAA8gYAAPIGAgDvBwEA8gYAAPIGAADyBgAA8wcBAPKGgoDyBgAA8gYCAPIGAgDyhoKA8oaCgPIGAgDzBwEA8gYCAPMHAQDzBwEA8gYAAPIGAADyBgAA8wcBAPAAAAADBwEA8wcBAPIGAgDuBgIA7gYAAPIGAgDyBgAA8wcBAPIGAADyBgIA7gYAAPMHAQDyBgIA7gYCAO4GAgDvBwEA8wcBAPMHAQDyBgIA8gYCAPIGAgDzBwEA8oaCgPMHAQDzBwEA8wcBAPIGAADyVlJQ+goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/paSkPoGAgDyBgIA8wcBAPMHAQDyhoKA8gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAgDyBgIA8gYAAPIGAADyBgAA8gYCAPIGAADzBwEA8gYAAPIGAgDvBwEA8oaCgPIGAgDyBgIA8gYAAPIGAADzBwEA8gYCAPIGAgDzBwEA8gYCAPIGAgDyBgAA8oaCgPIGAADzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYCAPIGAgDzBwEA8gYCAPMHAQDzBwEA8gYCAPIGAgDyBgIA8gYCAPMHAQDzBwEA8gYAAPMHAQDyBgIA7gYAAPIGAgDuBgAA8gYAAPIGAADzBwEA8gYAAPIGAADyBgIA8wcBAPIGAADwAAAAAgYAAPIGAADyBgAA8gYAAPIGAADyBgIA7wcBAPIGAgDyBgIA8gYAAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDyJiAg+goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/iYgIPoGAADyBgIA8gYAAPMHAQDyBgIA8wcBAPIGAgDyBgIA8gYCAPIGAgDzBwEA8gYAAPIGAADzBwEA8gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYAAPMHAQDyBgAA8wcBAPIGAADyBgAA8gYCAO4GAADyhoKA8gYCAO4GAgDsAAAAAgYCAO4GAgDuBgIA7gYAAPAAAAACBgAA8gYCAO4GAgDvBwEA8gYCAPIGAADyBgAA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgIA8gYCAPIGAgDyBgIA8gYCAPMHAQDyhoKA8wcBAPIGAgDyBgAA8wcBAPMHAQDyBgAA8AAAAAIGAgDuBgIA8wcBAPAAAAACBgAA8wcBAPIGAgDuBgAA8gYAAPIGAADzBwEA8gYAAPIGAADyBgAA8gYCAO4GAADyBgIA8gYCAO8HAQDyBgAA8wcBAPMHAQDyBgAA8wcBAPMHAQDyBgAA88/LyPoGAAD+CgQE/goEBP4KBAT/j4uI+gYAAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPKGgoDyBgIA8gYCAPIGAgDyBgIA7gYCAO8HAQDyBgAA8gYAAPIGAADyBgIA7gYAAPIGAgDsAAAAAAAAAAMHAQDyBgAA8gYAAPIGAgDuBgAA8gYAAPIGAADyBgAA8wcBAPIGAgDuBgIA7gYAAPMHAQDwAAAAAgYAAPIGAgDuBgIA7gYAAPMHAQDzBwEA8gYAAPMHAQDyBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPKGgoDyBgAA8wcBAPIGAADyBgAA8gYAAPMHAQDyBgAA8gYAAPIGAADyBgIA7wcBAPIGAgDzBwEA8gYAAPAAAAACBgAA8gYAAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDyBgAA8paSkPoKBAT+CgQE/goEBP4KBAT+hoKA+gYAAPMHAQDyhoKA8gYCAPIGAADyBgIA8gYCAPMHAQDyBgIA8oaCgPIGAADyBgAA8gYAAPMHAQDzBwEA8oaCgPIGAgDyBgIA7gYCAPIGAADyBgAA8wcBAPIGAgDyhoKA8wcBAPIGAADyhoKA8gYAAPIGAADyBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYAAPIGAADzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAADzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADzBwEA8gYAAPIGAADzBwEA8gYAAPMHAQDyBgIA8gYAAPIGAgDyBgIA8wcBAPMHAQDwAAAAAgYCAO8HAQDyBgAA8gYCAOwAAAACBgAA8gYAAPIGAADyBgAA8gYAAPIGAgDvBwEA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgIA7wcBAPMHAQDzBwEA8gYAAPMHAQDyBgIA8wcBAPMHAQDzBwEA8xcREPoKBAT+CgQE/goEBP4KBAT+pqCg+wcBAPIGAgDyBgIA8wcBAPIGAADzBwEA8gYCAPIGAgDyBgIA8wcBAPMHAQDyBgIA8gYCAPIGAADyBgAA8gYCAPMHAQDyBgIA7wcBAPIGAADyBgAA8wcBAPIGAADzBwEA8wcBAPIGAgDuBgAA8gYCAO4GAADyBgAA8gYAAPIGAgDuBgAA8gYAAPIGAgDuBgAA8gYAAPIGAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgAA8gYAAPMHAQDzBwEA8gYAAPIGAADyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDzBwEA8wcBAPIGAADzBwEA8gYCAO4GAADzBwEA8gYAAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPMHAQDzBwEA8wcBAPIGAADyBgAA8kZAQPYGAAD+CgQE/goEBP4KBAT+JiIg9gYCAPIGAgDyBgIA8wcBAPIGAgDyBgAA8gYCAPMHAQDyBgAA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAADyBgIA7gYAAPMHAQDyBgIA7gYCAO4GAgDsAAAAAgYCAO4GAADyBgAA8wcBAPIGAADyBgAA8gYCAO4GAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgIA7gYAAPIGAgDyBgIA7gYAAPAAAAACBgAA8wcBAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAgDzBwEA8wcBAPKGgoDyBgAA8wcBAPIGAADzBwEA8AAAAAIGAADyBgIA7gYAAPMHAQDyBgAA8gYAAPIGAADyBgAA8wcBAPIGAADzBwEA8gYCAPIGAADyBgIA7wcBAPIGAgDyBgIA8gYAAPMHAQDyBgIA8gYCAPMHAQDyBgIA8wcBAPMHAQDyBgAA8wcBAPOXkZD7h4OA+8/LyPunoaD7BwEA8gYCAPIGAgDzBwEA8gYAAPIGAgDvBwEA8wcBAPIGAADyBgIA8wcBAPIGAADyBgIA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYAAPIGAgDvBwEA8wcBAPIGAgDuBgAA8gYAAPIGAgDuBgAA8wcBAPIGAgDyBgIA7gYCAO4GAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDuBgIA7gYCAPMHAQDyBgIA7gYAAPIGAADyBgAA8","96-20260520":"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m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPp2cnD6fnp4+o6KiPqmoqD6pqKg+q6qqPqOioj6Pjo4+7exsPtHQUD6dnBw+6ejoPcHAwD3x8HA9gYAAPcHAQDyBgIA70dBQPamoqD3p6Og9paQkPs3MTD7Z2Fg+6ehoPoOCgj6NjIw+m5qaPqOioj6npqY+p6amPqWkpD6hoKA+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPp2cnD6fnp4+paSkPqWkpD6pqKg+q6qqPqempj6bmpo+jYyMPoWEhD7p6Gg+1dRUPs3MTD6lpCQ+2djYPZGQkD3BwEA9vbw8PtHQUD7x8HA+iYiIPpeWlj6XlpY+lZSUPpeWlj6ZmJg+m5qaPpuamj6dnJw+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+nZycPp2cnD6bmpo+mZiYPpeWlj6XlpY+mZiYPpmYmD6FhIQ+4eBgPsHAQD6pqCg+/fx8Po2MjD6dnJw+sbCwPrm4uD63trY+sbCwPquqqj6npqY+o6KiPp+enj6fnp4+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp+enj6joqI+p6amPquqqj6xsLA+ubi4Prm4uD6xsLA+nZycPomIiD719HQ++fh4PouKij6bmpo+sbCwPrm4uD63trY+sbCwPquqqj6pqKg+o6KiPp+enj6dnJw+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPp2cnD6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6dnJw+nZycPp+enj6joqI+p6amPq2srD6zsrI+t7a2Prm4uD6xsLA+nZycPo2MjD79/Hw+qagoPsXERD7d3Fw+h4aGPpmYmD6ZmJg+lZSUPpeWlj6ZmJg+nZycPpuamj6dnJw+nZycPp2cnD6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPp2cnD6dnJw+nZycPpuamj6bmpo+mZiYPpmYmD6XlpY+l5aWPpeWlj6HhoY+7exsPtXUVD69vDw+wcBAPZGQkD3Z2Ng9paQkPs3MTD7Z2Fg+6ehoPoWEhD6NjIw+m5qaPqWkpD6pqKg+qaioPqWkpD6joqI+n56ePp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6dnJw+oaCgPqOioj6pqKg+p6amPqOioj6bmpo+jYyMPoOCgj7p6Gg+1dRUPsnISD6lpCQ+6ejoPaGgoD3h4GA9gYCAO8HAQDzh4OA88fBwPcnIyD3p6Og9nZwcPtHQUD7t7Gw+j46OPqGgoD6pqKg+qaioPqmoqD6joqI+n56ePp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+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"},xA=new Map;function VB(A){if(typeof Buffer<"u")return Uint8Array.from(Buffer.from(A,"base64"));if(typeof atob<"u"){let g=atob(A),B=new Uint8Array(g.length);for(let D=0;D<g.length;D++)B[D]=g.charCodeAt(D);return B}throw new Error("No base64 decoder available in current runtime")}function vA(A){let g=String(A);if(!(g in Yg))return null;if(!xA.has(g)){let B=VB(Yg[g]),D=WB[g],P=new Float32Array(B.buffer,B.byteOffset,D);xA.set(g,new Float32Array(P))}return new Float32Array(xA.get(g))}var XB=.011764705882352941,$B=.002,AD=.99,gD=255;function gA(A,g,B,D={}){let{x:P,y:o,width:e,height:n}=B,t=Number.isFinite(D.alphaGain)&&D.alphaGain>0?D.alphaGain:1;for(let I=0;I<n;I++)for(let Y=0;Y<e;Y++){let r=((o+I)*A.width+(P+Y))*4,G=I*e+Y,C=g[G];if(Math.max(0,C-XB)*t<$B)continue;let a=Math.min(C*t,AD),s=1-a;for(let u=0;u<3;u++){let i=(A.data[r+u]-a*gD)/s;A.data[r+u]=Math.max(0,Math.min(255,Math.round(i)))}}}var BD=Object.freeze({"0.5k":Object.freeze({logoSize:48,marginRight:32,marginBottom:32}),"1k":Object.freeze({logoSize:96,marginRight:64,marginBottom:64}),"2k":Object.freeze({logoSize:96,marginRight:64,marginBottom:64}),"4k":Object.freeze({logoSize:96,marginRight:64,marginBottom:64}),"2k-new-margin":Object.freeze({logoSize:96,marginRight:192,marginBottom:192,alphaVariant:"20260520"})}),DD=Object.freeze({logoSize:48,marginRight:32,marginBottom:32}),PD=Object.freeze({logoSize:96,marginRight:64,marginBottom:64}),oD=Object.freeze({logoSize:48,marginRight:96,marginBottom:96}),eD=Object.freeze({"1408x768":Object.freeze([Object.freeze({logoSize:46,marginRight:32,marginBottom:32,fixedVariant:!0})])});function CA(A,g,B){return B.map(([D,P,o])=>({modelFamily:A,resolutionTier:g,aspectRatio:D,width:P,height:o}))}var Cg=Object.freeze([...CA("gemini-3.x-image","0.5k",[["1:1",512,512],["1:4",256,1024],["1:8",192,1536],["2:3",424,632],["3:2",632,424],["3:4",448,600],["4:1",1024,256],["4:3",600,448],["4:5",464,576],["5:4",576,464],["8:1",1536,192],["9:16",384,688],["16:9",688,384],["21:9",792,168]]),...CA("gemini-3.x-image","1k",[["1:1",1024,1024],["1:4",512,2048],["1:8",384,3072],["2:3",848,1264],["3:2",1264,848],["3:4",896,1200],["4:1",2048,512],["4:3",1200,896],["4:5",928,1152],["5:4",1152,928],["8:1",3072,384],["9:16",768,1376],["16:9",1376,768],["16:9",1408,768],["21:9",1584,672]]),...CA("gemini-3.x-image","2k",[["1:1",2048,2048],["1:4",1024,4096],["1:8",768,6144],["2:3",1696,2528],["3:2",2528,1696],["3:4",1792,2400],["4:1",4096,1024],["4:3",2400,1792],["4:5",1856,2304],["5:4",2304,1856],["8:1",6144,768],["9:16",1536,2752],["16:9",2752,1536],["21:9",3168,1344]]),...CA("gemini-3.x-image","2k-new-margin",[["16:9",2816,1536]]),...CA("gemini-3.x-image","4k",[["1:1",4096,4096],["1:4",2048,8192],["1:8",1536,12288],["2:3",3392,5056],["3:2",5056,3392],["3:4",3584,4800],["4:1",8192,2048],["4:3",4800,3584],["4:5",3712,4608],["5:4",4608,3712],["8:1",12288,1536],["9:16",3072,5504],["16:9",5504,3072],["21:9",6336,2688]]),...CA("gemini-2.5-flash-image","1k",[["1:1",1024,1024],["2:3",832,1248],["3:2",1248,832],["3:4",864,1184],["4:3",1184,864],["4:5",896,1152],["5:4",1152,896],["9:16",768,1344],["16:9",1344,768],["21:9",1536,672]])]),kA=new Map;for(let A of Cg){let g=`${A.width}x${A.height}`;kA.has(g)||kA.set(g,A)}function uA(A){let g=Number(A);if(!Number.isFinite(g))return null;let B=Math.round(g);return B>0?B:null}function nD(A,g,B){return Math.max(g,Math.min(B,A))}function ug(A){return A?.modelFamily==="gemini-3.x-image"&&A.resolutionTier==="1k"?DD:BD[A.resolutionTier]??null}function aD(A){return A?.modelFamily==="gemini-3.x-image"&&A.resolutionTier==="1k"?[PD]:[]}function tD(A){return`${A.logoSize}:${A.marginRight}:${A.marginBottom}:${A.alphaVariant??"default"}`}function BA(A,g={}){return{config:A,metadata:{family:g.family??"catalog",sourcePriority:g.sourcePriority??9,evidenceGate:g.evidenceGate??"required",modelFamily:g.modelFamily??null,resolutionTier:g.resolutionTier??null,aspectRatio:g.aspectRatio??null,source:g.source??null}}}function sg(A,g,B){if(!A||A.logoSize!==96||A.marginRight===192&&A.marginBottom===192)return null;let D={logoSize:96,marginRight:192,marginBottom:192,alphaVariant:"20260520"},P=g-D.marginRight-D.logoSize,o=B-D.marginBottom-D.logoSize;return P>=0&&o>=0?D:null}function ID(A,g,B){return!A||A.logoSize!==96||Math.min(g,B)<1024?null:sg(A,g,B)}function FA(A,g,B,{allowAnyBase:D=!1}={}){if(!D&&(!A||A.logoSize!==48)||A?.marginRight===96&&A?.marginBottom===96)return null;let P={...oD},o=g-P.marginRight-P.logoSize,e=B-P.marginBottom-P.logoSize;return o>=0&&e>=0?P:null}function tA(A,g){let B=uA(A),D=uA(g);return!B||!D?null:kA.get(`${B}x${D}`)??null}function ZA(A,g){let B=tA(A,g);return B?ug(B):null}function GD(A,g){return tA(A,g)!==null}function cD(A,g){let B=uA(A),D=uA(g);if(!B||!D)return[];let P=eD[`${B}x${D}`];return Array.isArray(P)?P.map(o=>({...o})):[]}function rD(A,g){return cD(A,g).map(B=>BA(B,{family:"fixed-size-variant",sourcePriority:5,evidenceGate:"required",source:"known-fixed-size"}))}function mg(A,g,B={}){return Eg(A,g,B).map(D=>D.config)}function Eg(A,g,{maxRelativeAspectRatioDelta:B=.02,maxScaleMismatchRatio:D=.12,minLogoSize:P=24,maxLogoSize:o=192,limit:e=3}={}){let n=uA(A),t=uA(g);if(!n||!t)return[];let I=ZA(n,t);if(I){let c=tA(n,t),a=[BA({...I},{family:"exact-official-current",sourcePriority:0,evidenceGate:"standard",modelFamily:c?.modelFamily??null,resolutionTier:c?.resolutionTier??null,aspectRatio:c?.aspectRatio??null,source:"official-size"})];if(c?.modelFamily==="gemini-3.x-image"&&c.resolutionTier==="1k"){let s=FA(I,n,t);s&&a.push(BA(s,{family:"known-current-variant",sourcePriority:1,evidenceGate:"required",modelFamily:c.modelFamily,resolutionTier:c.resolutionTier,aspectRatio:c.aspectRatio,source:"202606-large-margin"}))}for(let s of aD(c))a.push(BA({...s},{family:"exact-official-legacy",sourcePriority:2,evidenceGate:"required",modelFamily:c?.modelFamily??null,resolutionTier:c?.resolutionTier??null,aspectRatio:c?.aspectRatio??null,source:"legacy-96px"}));if(!(c?.modelFamily==="gemini-3.x-image"&&c.resolutionTier==="1k")){let s=sg(I,n,t);s&&a.push(BA(s,{family:"confirmed-exception",sourcePriority:3,evidenceGate:"required",modelFamily:c?.modelFamily??null,resolutionTier:c?.resolutionTier??null,aspectRatio:c?.aspectRatio??null,source:"20260520-2816x1536"}))}return a}let Y=n/t,r=Cg.map(c=>{let a=ug(c);if(!a)return null;let s=n/c.width,u=t/c.height,E=(s+u)/2,i=c.width/c.height,m=Math.abs(Y-i)/i,p=Math.abs(s-u)/Math.max(s,u);if(m>B||p>D)return null;let y={logoSize:nD(Math.round(a.logoSize*E),P,o),marginRight:Math.max(8,Math.round(a.marginRight*s)),marginBottom:Math.max(8,Math.round(a.marginBottom*u))},O=n-y.marginRight-y.logoSize,d=t-y.marginBottom-y.logoSize;return O<0||d<0?null:{config:y,metadata:{family:"near-official-projected",sourcePriority:4,evidenceGate:"required",modelFamily:c.modelFamily,resolutionTier:c.resolutionTier,aspectRatio:c.aspectRatio,source:`${c.width}x${c.height}`},score:m*100+p*20+Math.abs(Math.log2(Math.max(E,1e-6)))}}).filter(Boolean).sort((c,a)=>c.score-a.score),G=[],C=new Set;for(let c of r){let a=`${c.config.logoSize}:${c.config.marginRight}:${c.config.marginBottom}`;if(!C.has(a)&&(C.add(a),G.push(BA(c.config,c.metadata)),G.length>=e))break}return G}function wg(A,g,B){return JA(A,g,B).map(D=>D.config)}function JA(A,g,B){let D=[];B&&D.push(BA(B,{family:"default-standard",sourcePriority:0,evidenceGate:"standard",source:"default-config"})),D.push(...rD(A,g)),D.push(...Eg(A,g));let P=FA(B,A,g);if(P&&D.push(BA(P,{family:"known-current-variant",sourcePriority:1,evidenceGate:"required",source:"default-large-margin"})),!GD(A,g)){let n=ID(B,A,g);n&&D.push(BA(n,{family:"known-new-margin-variant",sourcePriority:2,evidenceGate:"required",source:"unknown-size-new-margin"}));let t=FA(B,A,g,{allowAnyBase:!0});t&&D.push(BA(t,{family:"known-current-variant",sourcePriority:1,evidenceGate:"required",source:"unknown-size-large-margin"}))}let o=[],e=new Set;for(let n of D){let t=n?.config;if(!t)continue;let I=tD(t);e.has(I)||(e.add(I),o.push(n))}return o}var iD=.35,Og=1e-8,k=(A,g,B)=>Math.max(g,Math.min(B,A));function pg(A){let g=0;for(let P=0;P<A.length;P++)g+=A[P];let B=g/A.length,D=0;for(let P=0;P<A.length;P++){let o=A[P]-B;D+=o*o}return{mean:B,variance:D/A.length}}function TA(A,g){if(A.length!==g.length||A.length===0)return 0;let B=pg(A),D=pg(g),P=Math.sqrt(B.variance*D.variance)*A.length;if(P<Og)return 0;let o=0;for(let e=0;e<A.length;e++)o+=(A[e]-B.mean)*(g[e]-D.mean);return o/P}function lg(A,g,B,D,P){let o=new Float32Array(P*P);for(let e=0;e<P;e++){let n=(D+e)*g+B,t=e*P;for(let I=0;I<P;I++)o[t+I]=A[n+I]}return o}function fg(A,g){let{width:B,height:D,data:P}=A,o=g.size??Math.min(g.width,g.height);if(!o||o<=0)return new Float32Array(0);if(g.x<0||g.y<0||g.x+o>B||g.y+o>D)return new Float32Array(0);let e=new Float32Array(o*o);for(let n=0;n<o;n++)for(let t=0;t<o;t++){let I=((g.y+n)*B+(g.x+t))*4;e[n*o+t]=(.2126*P[I]+.7152*P[I+1]+.0722*P[I+2])/255}return e}function YD(A){let{width:g,height:B,data:D}=A,P=new Float32Array(g*B);for(let o=0;o<P.length;o++){let e=o*4;P[o]=(.2126*D[e]+.7152*D[e+1]+.0722*D[e+2])/255}return P}function _A(A,g,B){let D=new Float32Array(g*B);for(let P=1;P<B-1;P++)for(let o=1;o<g-1;o++){let e=P*g+o,n=-A[e-g-1]-2*A[e-1]-A[e+g-1]+A[e-g+1]+2*A[e+1]+A[e+g+1],t=-A[e-g-1]-2*A[e-g]-A[e-g+1]+A[e+g-1]+2*A[e+g]+A[e+g+1];D[e]=Math.sqrt(n*n+t*t)}return D}function yg(A,g,B,D,P){let o=0,e=0,n=0;for(let Y=0;Y<P;Y++){let r=(D+Y)*g+B;for(let G=0;G<P;G++){let C=A[r+G];o+=C,e+=C*C,n++}}if(n===0)return 0;let t=o/n,I=Math.max(0,e/n-t*t);return Math.sqrt(I)}function CD(A,g){return _A(A,g,g)}function UA({gray:A,grad:g,width:B,height:D},P,o,e){let{x:n,y:t,size:I}=e;if(n<0||t<0||n+I>B||t+I>D)return null;let Y=lg(A,B,n,t,I),r=lg(g,B,n,t,I),G=TA(Y,P),C=TA(r,o),c=0;if(t>8){let s=Math.max(0,t-I),u=Math.min(I,t-s);if(u>8){let E=yg(A,B,n,t,I),i=yg(A,B,n,s,u);i>Og&&(c=k(1-E/i,0,1))}}let a=Math.max(0,G)*.5+Math.max(0,C)*.3+c*.2;return{confidence:k(a,0,1),spatialScore:G,gradientScore:C,varianceScore:c}}function uD(A,g){let B=new Set;for(let D=A;D<=g;D+=8)B.add(D);return 48>=A&&48<=g&&B.add(48),96>=A&&96<=g&&B.add(96),[...B].sort((D,P)=>D-P)}function sD(A,g,B){return wg(A,g,B)}function WA(A,g,B){if(A.has(B))return A.get(B);let D=B===96?g:nA(g,96,B),P=CD(D,B),o={alpha:D,grad:P};return A.set(B,o),o}function SA(A,g,{dx:B=0,dy:D=0,scale:P=1}={}){if(g<=0)return new Float32Array(0);if(!Number.isFinite(B)||!Number.isFinite(D)||!Number.isFinite(P)||P<=0)return new Float32Array(0);if(B===0&&D===0&&P===1)return new Float32Array(A);let o=(t,I)=>{let Y=Math.floor(t),r=Math.floor(I),G=t-Y,C=I-r,c=k(Y,0,g-1),a=k(r,0,g-1),s=k(Y+1,0,g-1),u=k(r+1,0,g-1),E=A[a*g+c],i=A[a*g+s],m=A[u*g+c],p=A[u*g+s],y=E+(i-E)*G,O=m+(p-m)*G;return y+(O-y)*C},e=new Float32Array(g*g),n=(g-1)/2;for(let t=0;t<g;t++)for(let I=0;I<g;I++){let Y=(I-n)/P+n+B,r=(t-n)/P+n+D;e[t*g+I]=o(Y,r)}return e}function nA(A,g,B){if(B<=0)return new Float32Array(0);if(g===B)return new Float32Array(A);let D=new Float32Array(B*B),P=(g-1)/Math.max(1,B-1);for(let o=0;o<B;o++){let e=o*P,n=Math.floor(e),t=Math.min(g-1,n+1),I=e-n;for(let Y=0;Y<B;Y++){let r=Y*P,G=Math.floor(r),C=Math.min(g-1,G+1),c=r-G,a=A[n*g+G],s=A[n*g+C],u=A[t*g+G],E=A[t*g+C],i=a+(s-a)*c,m=u+(E-u)*c;D[o*B+Y]=i+(m-i)*I}}return D}function K({imageData:A,alphaMap:g,region:B}){let D=fg(A,B);return D.length===0||D.length!==g.length?0:TA(D,g)}function x({imageData:A,alphaMap:g,region:B}){let D=fg(A,B);if(D.length===0||D.length!==g.length)return 0;let P=B.size??Math.min(B.width,B.height);if(!P||P<=2)return 0;let o=_A(D,P,P),e=_A(g,P,P);return TA(o,e)}function dg({processedImageData:A,alphaMap:g,position:B,residualThreshold:D=.22,originalImageData:P=null,originalSpatialMismatchThreshold:o=0}){return!!(K({imageData:A,alphaMap:g,region:{x:B.x,y:B.y,size:B.width??B.size}})>=D||P&&K({imageData:P,alphaMap:g,region:{x:B.x,y:B.y,size:B.width??B.size}})<=o)}function Qg({imageData:A,alpha96:g,defaultConfig:B,threshold:D=iD}){let{width:P,height:o}=A,e=YD(A),n=_A(e,P,o),t={gray:e,grad:n,width:P,height:o},I=new Map,r=sD(P,o,B).map(l=>{let Q=l.logoSize,T={size:Q,x:P-l.marginRight-Q,y:o-l.marginBottom-Q};if(T.x<0||T.y<0||T.x+Q>P||T.y+Q>o)return null;let h=WA(I,g,Q),H=UA(t,h.alpha,h.grad,T);return H?{...T,...H}:null}).filter(Boolean),G=r.reduce((l,Q)=>!l||Q.confidence>l.confidence?Q:l,null);if(G&&G.confidence>=D+.08)return{found:!0,confidence:G.confidence,spatialScore:G.spatialScore,gradientScore:G.gradientScore,varianceScore:G.varianceScore,region:{x:G.x,y:G.y,size:G.size}};let C=B.logoSize,c=k(Math.round(C*.65),24,144),a=k(Math.min(Math.round(C*2.8),Math.floor(Math.min(P,o)*.4)),c,192),s=uD(c,a),u=Math.max(32,Math.round(C*.75)),E=k(B.marginRight-u,8,P-c-1),i=k(B.marginRight+u,E,P-c-1),m=k(B.marginBottom-u,8,o-c-1),p=k(B.marginBottom+u,m,o-c-1),y=[],O=l=>{y.push(l),y.sort((Q,T)=>T.adjustedScore-Q.adjustedScore),y.length>5&&(y.length=5)};for(let l of r)O({size:l.size,x:l.x,y:l.y,adjustedScore:l.confidence*Math.min(1,Math.sqrt(l.size/96))});for(let l of s){let Q=WA(I,g,l);for(let T=E;T<=i;T+=8){let h=P-T-l;if(!(h<0))for(let H=m;H<=p;H+=8){let f=o-H-l;if(f<0)continue;let _=UA(t,Q.alpha,Q.grad,{x:h,y:f,size:l});if(!_)continue;let b=_.confidence*Math.min(1,Math.sqrt(l/96));b<.08||O({size:l,x:h,y:f,adjustedScore:b})}}}let d=G??{x:P-B.marginRight-B.logoSize,y:o-B.marginBottom-B.logoSize,size:B.logoSize,confidence:0,spatialScore:0,gradientScore:0,varianceScore:0};for(let l of y){let Q=k(l.size-10,c,a),T=k(l.size+10,c,a);for(let h=Q;h<=T;h+=2){let H=WA(I,g,h);for(let f=l.x-8;f<=l.x+8;f+=2)if(!(f<0||f+h>P))for(let _=l.y-8;_<=l.y+8;_+=2){if(_<0||_+h>o)continue;let b=UA(t,H.alpha,H.grad,{x:f,y:_,size:h});b&&b.confidence>d.confidence&&(d={x:f,y:_,size:h,...b})}}}return{found:d.confidence>=D,confidence:d.confidence,spatialScore:d.spatialScore,gradientScore:d.gradientScore,varianceScore:d.varianceScore,region:{x:d.x,y:d.y,size:d.size}}}var VA=5,Mg=1,mD=.8,ED=1.5,wD=.5,pD=.2,lD=.12,yD=.35,OD=.01,fD=3,dD=1/255,XA=5,$A=0,QD=.99,MD=.004,hD=.5;function hg(A){let g=0;for(let P=0;P<A.length;P++)g+=A[P];let B=A.length>0?g/A.length:0,D=0;for(let P=0;P<A.length;P++){let o=A[P]-B;D+=o*o}return{mean:B,variance:A.length>0?D/A.length:0}}function RA(A,g){if(A.length!==g.length||A.length===0)return 0;let B=hg(A),D=hg(g),P=Math.sqrt(B.variance*D.variance)*A.length;if(P<1e-8)return 0;let o=0;for(let e=0;e<A.length;e++)o+=(A[e]-B.mean)*(g[e]-D.mean);return o/P}function Ag(A,g,B){let D=new Float32Array(g*B);for(let P=1;P<B-1;P++)for(let o=1;o<g-1;o++){let e=P*g+o,n=-A[e-g-1]-2*A[e-1]-A[e+g-1]+A[e-g+1]+2*A[e+1]+A[e+g+1],t=-A[e-g-1]-2*A[e-g]-A[e-g+1]+A[e+g-1]+2*A[e+g]+A[e+g+1];D[e]=Math.sqrt(n*n+t*t)}return D}function Tg(A){return typeof ImageData<"u"&&A instanceof ImageData?new ImageData(new Uint8ClampedArray(A.data),A.width,A.height):{width:A.width,height:A.height,data:new Uint8ClampedArray(A.data)}}function S(A,g){let B=0,D=0;for(let P=0;P<g.height;P++)for(let o=0;o<g.width;o++){let e=((g.y+P)*A.width+(g.x+o))*4,n=A.data[e],t=A.data[e+1],I=A.data[e+2];n<=VA&&t<=VA&&I<=VA&&B++,D++}return D>0?B/D:0}function _g(A,g){let B=0,D=0,P=0;for(let n=0;n<g.height;n++)for(let t=0;t<g.width;t++){let I=((g.y+n)*A.width+(g.x+t))*4,Y=.2126*A.data[I]+.7152*A.data[I+1]+.0722*A.data[I+2];B+=Y,D+=Y*Y,P++}let o=P>0?B/P:0,e=P>0?Math.max(0,D/P-o*o):0;return{meanLum:o,stdLum:Math.sqrt(e)}}function Sg(A,g){return _g(A,g)}function HA({imageData:A,position:g,alphaMap:B,minAlpha:D=lD,maxAlpha:P=yD,outsideAlphaMax:o=OD,outerMargin:e=fD}){let n=0,t=0,I=0,Y=0,r=0,G=0;for(let i=-e;i<g.height+e;i++)for(let m=-e;m<g.width+e;m++){let p=g.x+m,y=g.y+i;if(p<0||y<0||p>=A.width||y>=A.height)continue;let O=(y*A.width+p)*4,d=.2126*A.data[O]+.7152*A.data[O+1]+.0722*A.data[O+2],l=i>=0&&m>=0&&i<g.height&&m<g.width,Q=l?B[i*g.width+m]:0;if(l&&Q>=D&&Q<=P){n+=d,t+=d*d,I++;continue}(!l||Q<=o)&&(Y+=d,r+=d*d,G++)}let C=I>0?n/I:0,c=G>0?Y/G:0,a=I>0?Math.sqrt(Math.max(0,t/I-C*C)):0,s=G>0?Math.sqrt(Math.max(0,r/G-c*c)):0,u=C-c,E=u/Math.max(1,s);return{bandCount:I,outerCount:G,bandMeanLum:C,outerMeanLum:c,bandStdLum:a,outerStdLum:s,deltaLum:u,positiveDeltaLum:Math.max(0,u),visibility:E}}function bA({originalImageData:A,candidateImageData:g,alphaMap:B,position:D,alphaGain:P=1}){if(!A||!g||!B||!D)return null;let o=D.width*D.height;if(o<=0)return null;let e=new Float32Array(o),n=new Float32Array(o),t=new Float32Array(o),I=new Float32Array(o),Y=0,r=0,G=0,C=0,c=0;for(let y=0;y<D.height;y++)for(let O=0;O<D.width;O++){let d=y*D.width+O,l=((D.y+y)*A.width+D.x+O)*4,Q=A.data[l],T=A.data[l+1],h=A.data[l+2],H=g.data[l],f=g.data[l+1],_=g.data[l+2],b=.2126*Q+.7152*T+.0722*h,w=.2126*H+.7152*f+.0722*_,M=(b-w)/255,N=Math.min(QD,Math.max(0,B[d]*P));e[d]=Math.max(0,M),n[d]=M,t[d]=w/255,I[d]=N,M<-dD&&Y++,(H<=$A&&Q>XA||f<=$A&&T>XA||_<=$A&&h>XA)&&r++;for(let[eA,aA]of[[Q,H],[T,f],[h,_]]){let pA=aA*(1-N)+255*N,hA=Math.abs(pA-eA)/255;G+=hA,C+=hA*Math.max(.02,N),c++}}let a=Ag(I,D.width,D.height),s=Ag(e,D.width,D.height),u=Ag(t,D.width,D.height),E=sA(g,B,D),i=HA({imageData:g,position:D,alphaMap:B}),m=r/o,p=Math.abs(E.spatialScore)*.25+Math.max(0,E.gradientScore)+Math.max(0,-i.deltaLum)*MD+m*hD;return{spatialScore:E.spatialScore,gradientScore:E.gradientScore,recomposeError:G/Math.max(1,c),weightedRecomposeError:C/Math.max(1,c),diffTemplateCorrelation:RA(e,I),signedDiffTemplateCorrelation:RA(n,I),diffGradientCorrelation:RA(s,a),candidateGradientCorrelation:RA(u,a),negativeDiffRatio:Y/o,newlyClippedRatio:m,halo:i,visualArtifactCost:p}}function TD(A,g){let B=A.y-A.height;return B<0?null:{x:A.x,y:B,width:A.width,height:A.height}}function Rg({originalImageData:A,referenceImageData:g,candidateTextureStats:B,position:D}){let P=g??A,o=P?TD(D,P):null,e=o?_g(P,o):null,n=e&&B?Math.max(0,e.meanLum-B.meanLum-Mg)/Math.max(1,e.meanLum):0,t=e&&B?Math.max(0,e.stdLum*mD-B.stdLum)/Math.max(1,e.stdLum):0,I=e&&B?Math.max(0,e.meanLum-B.meanLum-Mg)/Math.max(1,e.stdLum):0,Y=n>0,r=t>0,G=Y&&I>=ED,C=Y&&r&&n>=wD&&t>=pD;return{referenceTextureStats:e,candidateTextureStats:B,darknessPenalty:n,flatnessPenalty:t,darknessVisibility:I,texturePenalty:n*2+t*2,tooDark:Y,tooFlat:r,visibleDarkHole:G,hardReject:C||G}}function sA(A,g,B){return{spatialScore:K({imageData:A,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),gradientScore:x({imageData:A,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}})}}function mA(A){return typeof A=="number"&&Number.isFinite(A)?A:null}function Hg({spatialScore:A,gradientScore:g}){let B=mA(A),D=mA(g);return B===null||D===null?{tier:"insufficient"}:B>=.3&&D>=.12||B>=.295&&D>=.45?{tier:"direct-match"}:B>0||D>0?{tier:"needs-validation"}:{tier:"insufficient"}}function bg(A){if(!A||A.found!==!0)return{tier:"insufficient"};let g=mA(A.confidence),B=mA(A.spatialScore),D=mA(A.gradientScore),P=mA(A?.region?.size);return g===null||B===null||D===null||P===null?{tier:"insufficient"}:g>=.5&&B>=.45&&D>=.12&&P>=40&&P<=192?{tier:"direct-match"}:P>=40&&P<=192&&D>=.12&&(g>0||B>0)?{tier:"needs-validation"}:{tier:"insufficient"}}function IA({spatialScore:A,gradientScore:g}){return Hg({spatialScore:A,gradientScore:g}).tier==="direct-match"}function yA(A){return bg(A).tier==="direct-match"}function U(A){return typeof A=="number"&&Number.isFinite(A)?A:null}function jg({spatial:A,gradient:g}={}){let B=U(A)??0,D=U(g)??0,P="none";return B>=.3&&D>=.12||D>=.45?P="strong":B>=.15||D>=.08?P="medium":(B>=.05||D>=.03)&&(P="weak"),{tier:P,spatial:A??null,gradient:g??null,score:B+Math.max(0,D)*.8}}function _D(A){return A==="strong"?3:A==="medium"?2:A==="weak"?1:0}function qg({processedSpatial:A,processedGradient:g,suppressionGain:B=null,artifactCost:D=0,clearedSpatialResidual:P=.04,clearedGradientResidual:o=.12}={}){let e=U(A),n=U(g),t=Math.abs(e??0),I=Math.max(0,n??0),Y=U(D)??0;return{cleared:t<=P&&I<=o,spatial:e,gradient:n,spatialResidual:t,gradientResidual:I,suppressionGain:U(B),artifactCost:Y,score:t+I*.6+Y*.25}}function zg({hardReject:A=!1,nearBlackIncrease:g=0,texturePenalty:B=0,newlyClippedRatio:D=0,halo:P=null}={}){let o=U(g)??0,e=U(B)??0,n=U(D)??0,t=[];return A===!0&&t.push("hard-reject"),o>.05&&t.push("near-black"),e>.25&&t.push("texture"),n>.03&&t.push("clipping"),{safe:t.length===0,penalty:Math.max(0,o)*3+e+n*8,reason:t.length>0?t.join(","):null,nearBlackIncrease:g??null,texturePenalty:B??null,newlyClippedRatio:D??null,halo:P}}function Kg({sourcePriority:A=9,originalEvidenceTier:g="none",damageSafe:B=!1,residualScore:D=0,alphaPriorityIndex:P=99,damagePenalty:o=0}={}){return[A,-_D(g),B?0:1,Number((U(D)??0).toFixed(6)),P,Number((U(o)??0).toFixed(6))]}function Ng(A,g){let B=Math.max(A?.length??0,g?.length??0);for(let D=0;D<B;D++){let P=A?.[D]??0,o=g?.[D]??0;if(P!==o)return P-o}return 0}function Lg({sourcePriority:A=9,originalEvidence:g=null,residual:B=null,damage:D=null,maxSourcePriority:P=3,minSuppressionGain:o=.25}={}){let e=U(A)??9,n=U(B?.suppressionGain)??0;return e<=P&&g?.tier==="strong"&&B?.cleared===!0&&n>=o&&D?.safe===!0}var SD=.05,RD=.08,PB=.22,HD=.04,bD=.25,oB=.22,jD=.08,qD=.45,zD=.12,KD=.12,ND=.2,LD=.25,xD=.18,vD=.05,kD=.35,FD=.8,ZD=.2,JD=.22,UD=.12,WD=.65,VD=.3,XD=.02,$D=.02,AP=.03,gP=.25,BP=.4,eB=.3,DP=.22,PP=.18,oP=.25,eP=.1,nP=.1,aP=.05,tP=.12,IP=.55,GP=.6,nB=.12,aB=.08,cP=.12,rP=.12,iP=.12,YP=.005,CP=.6,uP=.45,sP=.55,mP=.35,EP=.18,wP=.7,pP=.05,lP=.9,yP=.7,OP=.08,fP=.1,dP=.7,QP=.01,MP=.9,hP=.7,TP=.7,_P=.32,SP=.7,RP=.6,HP=.4,tB=[-.5,-.25,0,.25,.5],IB=[.99,1,1.01],xg=[-12,-8,-4,0,4,8,12],bP=[-2,-1,0,1,2],jP=[-12,-10,-8,-6,-4,-2,2,4,6,8,10,12],qP=[-3,-2,-1,0,1,2,3,4],vg=[-4,-3,-2,-1,0,1,2,3,4],zP=.7,KP=.3,NP=.45,LP=.55,kg=24,xP=1.05,vP=.55,Fg=16,Zg=8,kP=2,Jg=2,Ug=8,FP=.2,gg=[-1,0,1],ZP=[-1,-.5,0,.5,1],JP=[.985,1,1.015],UP=.22,WP=.24,VP=Object.freeze([.6,1,1.15,1.3,.45,.7,.85,.55]),XP=Object.freeze([.25,.3,.35,.4]),GB=Object.freeze([.55,.7,.85]),$P=.35,Ao=.18,go=.08,Bo=.02,Do=.22,Po=.36,oo=.17,eo=.12,Wg=.08,Pg=.01,no=.55,ao=.4,to=.25,Io=.36,Go=.24,co=.1,ro=.8,io=.8,Yo=.35,Co=.18,uo=.7,so=.05,mo=.5,Eo=.35,wo=.6,Vg=.08,po=.32,lo=.12,Xg=Object.freeze({x:0,y:0});function cA(...A){let g={};for(let B of A)!B||typeof B!="object"||Object.assign(g,B);return Object.keys(g).length>0?g:null}function yo({source:A="",provenance:g=null}={}){let B=Number(g?.catalogSourcePriority);return Number.isFinite(B)?B:g?.localShift===!0?6:g?.sizeJitter===!0?7:g?.previewAnchor===!0||String(A).includes("preview-anchor")?8:g?.adaptive===!0||A==="adaptive"?9:String(A).startsWith("standard+catalog")?3:String(A).startsWith("standard")?0:9}function Oo(A){let g=VP.findIndex(B=>Math.abs(B-A)<1e-4);return g>=0?g:99}function fo(A,g,B){return!A||!g||g.fixedVariant===!0||tA(A.width,A.height)?!1:g.logoSize<48||g.logoSize<=48&&g.marginRight<32&&g.marginBottom<32}function $g({originalImageData:A,config:g,position:B,alpha48:D,alpha96:P,alpha96Variants:o=null,getAlphaMap:e,resolveAlphaMap:n=null,includeCatalogVariants:t=!0}){let I=t?JA(A.width,A.height,g):[{config:g,metadata:null}],Y=[];for(let r of I){let G=r.config,C=G===g?B:{x:A.width-G.marginRight-G.logoSize,y:A.height-G.marginBottom-G.logoSize,width:G.logoSize,height:G.logoSize};if(C.x<0||C.y<0||C.x+C.width>A.width||C.y+C.height>A.height)continue;let c=ho(G,{alpha48:D,alpha96:P,alpha96Variants:o,getAlphaMap:e,resolveAlphaMap:n});if(!c)continue;let a=fo(A,G,g);Y.push({config:G,position:C,alphaMap:c,source:a?"standard+preview-anchor":G===g?"standard":"standard+catalog",provenance:cA(G===g?null:{catalogVariant:!0},G.fixedVariant===!0?{fixedVariant:!0}:null,a?{previewAnchor:!0}:null,G.alphaVariant?{alphaVariant:G.alphaVariant}:null,r.metadata?{catalogFamily:r.metadata.family,catalogSourcePriority:r.metadata.sourcePriority,catalogEvidenceGate:r.metadata.evidenceGate}:null)})}return Y}function Bg(A,{directMatch:g=!1}={}){return A?g?"direct-match":A.source?.includes("validated")||A.accepted?"validated-match":"safe-removal":"insufficient"}function OA(A){return A?Math.abs(A.processedSpatialScore)>oB||Math.max(0,A.processedGradientScore)>jD:!0}function Qo(A){if(!A)return!0;if(!DA(A)||A?.provenance?.catalogVariant===!0)return!1;let g=Number(A.originalGradientScore);return Number.isFinite(g)?g<zD:!1}function Mo(A,g){return A?Number(A.position?.width)>=72&&Number(g?.height)>Number(g?.width)*1.25&&(Math.abs(A.processedSpatialScore)>xD||Math.max(0,A.processedGradientScore)>vD):!0}function fA(A,{alpha48:g,alpha96:B,getAlphaMap:D}={}){if(A===48)return g;if(A===96)return B;let P=typeof D=="function"?D(A):null;return P||(B?nA(B,96,A):null)}function ho(A,{alpha48:g,alpha96:B,alpha96Variants:D=null,getAlphaMap:P,resolveAlphaMap:o=null}={}){return A?A.alphaVariant&&A.logoSize===96&&D?D[A.alphaVariant]??null:typeof o=="function"?o(A.logoSize):fA(A.logoSize,{alpha48:g,alpha96:B,getAlphaMap:P}):null}function To({alpha48:A,alpha96:g,getAlphaMap:B}){let D=new Map;return P=>{if(D.has(P))return D.get(P);let o=fA(P,{alpha48:A,alpha96:g,getAlphaMap:B});return D.set(P,o),o}}function _o(A){return A?Math.abs(A.processedSpatialScore)>UP||Math.max(0,A.processedGradientScore)>WP:!0}function cB(A){if(!A?.accepted)return!1;let g=Number(A.processedSpatialScore);return Number.isFinite(g)?Math.abs(g)<=qD:!1}function So(A){return A?.accepted?Math.abs(A.processedSpatialScore)<=oB&&Math.max(0,A.processedGradientScore)<=KD:!1}function rB(A){let g=Array.isArray(A)&&A.length>0?A:[1],B=[],D=new Set;for(let P of g){if(!Number.isFinite(P)||P<=0)continue;let o=P.toFixed(4);D.has(o)||(D.add(o),B.push(P))}return D.has("1.0000")||B.push(1),B}function dA(A){return A?.config?.logoSize===48&&A.config.marginRight===96&&A.config.marginBottom===96}function Ro(A,g){let B=dA(A)?[...XP,IP]:GB;return rB([...g,...B])}function AB(A,g){return!g?.accepted||g.alphaGain>=1?!1:dA(A)?g.originalSpatialScore>=ro&&g.originalGradientScore>=io&&Math.abs(g.processedSpatialScore)<=Yo&&Math.max(0,g.processedGradientScore)<=Co&&g.improvement>=uo&&g.nearBlackIncrease<=so||(g.originalSpatialScore>=ao||g.originalGradientScore>=to)&&Math.abs(g.processedSpatialScore)<=Io&&Math.max(0,g.processedGradientScore)<=Go&&g.improvement>=Wg&&g.nearBlackIncrease<=Pg&&g.texturePenalty<=co&&g.hardReject!==!0?!0:(g.originalSpatialScore>=oo||g.originalGradientScore>=eo||g.originalSpatialScore>=nB&&g.originalGradientScore>=aB)&&Math.abs(g.processedSpatialScore)<=Do&&Math.max(0,g.processedGradientScore)<=Po&&g.improvement>=Wg&&g.nearBlackIncrease<=Pg&&g.texturePenalty<=no:g.hardReject===!0?!1:g.originalEvidence?.tier==="strong"&&Math.abs(g.processedSpatialScore)<=$P&&Math.max(0,g.processedGradientScore)<=Ao&&g.improvement>=go&&g.nearBlackIncrease<=Bo&&g.texturePenalty<=.25}function Ho(A,g){return!PA(A)||!PA(g)||A.alphaGain>=1||g.alphaGain>=1||g.alphaGain>wo||g.originalGradientScore<mo||g.originalSpatialScore>Eo||g.texturePenalty>Vg||A.texturePenalty>Vg||Math.abs(g.processedSpatialScore)>po||g.nearBlackIncrease>Pg?!1:Math.max(0,A.processedGradientScore)-Math.max(0,g.processedGradientScore)>=lo}function bo(A,g,B){return B?.accepted?!g||dA(A)&&Ho(g,B)?B:F(g,B,.002):g}function jo({originalImageData:A,seed:g,alphaPriorityGains:B}){let D=Ro(g,B),P=null,o=null,e=null,n=null;for(let t of D){let I=W({originalImageData:A,alphaMap:g.alphaMap,position:g.position,source:t===1?g.source:`${g.source}+gain`,config:g.config,baselineNearBlackRatio:S(A,g.position),alphaGain:t,provenance:g.provenance,includeImageData:!1});if(I){if((t===1||!P)&&(P=I),t<1){dA(g)&&So(I)&&AB(g,I)&&(e=F(e,I,.002)),AB(g,I)&&(n=bo(g,n,I));continue}I.accepted&&(o=F(o,I,.002))}}return dA(g)?e??n??o??P:e??o??n??P}function W({originalImageData:A,alphaMap:g,position:B,source:D,config:P,baselineNearBlackRatio:o,adaptiveConfidence:e=null,alphaGain:n=1,provenance:t=null,includeImageData:I=!0,sourcePriority:Y=null,alphaPriorityIndex:r=null}){if(!g||!B)return null;let G=sA(A,g,B),C=qo({originalImageData:A,alphaMap:g,position:B,alphaGain:n}),c={x:Xg.x,y:Xg.y,width:B.width,height:B.height},a=sA(C,g,c),s=S(C,c),u=s-o,E=G.spatialScore-a.spatialScore,i=a.gradientScore-G.gradientScore,m=Rg({originalImageData:A,referenceImageData:A,candidateTextureStats:Sg(C,c),position:B}),p=m.texturePenalty,y=G.gradientScore-a.gradientScore,O=DA({source:D})&&n===1&&G.spatialScore>=MP&&G.gradientScore>=hP&&Math.abs(a.spatialScore)<=TP&&a.gradientScore<=_P&&E>=SP&&y>=RP&&u<=HP,d=u<=SD||O||D==="standard"&&G.spatialScore>=DP&&G.gradientScore>=PP&&E>=oP&&Math.abs(a.spatialScore)<=eP&&y>=nP,l=m.hardReject!==!0||DA({source:D})&&G.spatialScore>=lP&&G.gradientScore>=yP&&Math.abs(a.spatialScore)<=OP&&a.gradientScore<=fP&&E>=dP&&u<=QP,Q=m.hardReject===!0&&PA({config:P,provenance:t})&&n<=GP&&G.spatialScore>=nB&&G.gradientScore>=aB&&Math.abs(a.spatialScore)<=cP&&a.gradientScore<=rP&&E>=iP&&u<=YP,T=m.hardReject===!0&&PA({config:P,provenance:t})&&n<=CP&&G.spatialScore>=uP&&G.gradientScore>=sP&&Math.abs(a.spatialScore)<=mP&&a.gradientScore<=EP&&E>=wP&&u<=pP,H=(!DA({source:D})||G.spatialScore>=aP||G.gradientScore>=tP)&&(l||Q||T)&&d&&E>=RD&&(Math.abs(a.spatialScore)<=PB||i<=HD),f=cA(t),_=Number.isFinite(Y)?Y:yo({source:D,provenance:f}),b=Number.isFinite(r)?r:Oo(n),w=jg({spatial:G.spatialScore,gradient:G.gradientScore}),M=qg({processedSpatial:a.spatialScore,processedGradient:a.gradientScore,suppressionGain:E}),N=zg({hardReject:m.hardReject,nearBlackIncrease:u,texturePenalty:p}),eA=Kg({sourcePriority:_,originalEvidenceTier:w.tier,damageSafe:N.safe,residualScore:M.score,alphaPriorityIndex:b,damagePenalty:N.penalty}),aA=Lg({sourcePriority:_,originalEvidence:w,residual:M,damage:N});return{accepted:H,source:D,config:P,position:B,alphaMap:g,adaptiveConfidence:e,alphaGain:n,sourcePriority:_,alphaPriorityIndex:b,rankingKey:eA,earlyAccept:aA,provenance:f,imageData:I?iB(A,g,B,n):null,originalSpatialScore:G.spatialScore,originalGradientScore:G.gradientScore,processedSpatialScore:a.spatialScore,processedGradientScore:a.gradientScore,improvement:E,nearBlackRatio:s,nearBlackIncrease:u,gradientIncrease:i,tooDark:m.tooDark,tooFlat:m.tooFlat,hardReject:m.hardReject,texturePenalty:p,originalEvidence:w,residual:M,damage:N,validationCost:Math.abs(a.spatialScore)+Math.max(0,a.gradientScore)*.6+Math.max(0,u)*3+p}}function gB(A){let g=A.filter(B=>B?.accepted);return g.length===0?null:(g.sort((B,D)=>B.validationCost!==D.validationCost?B.validationCost-D.validationCost:D.improvement-B.improvement),g[0])}function qo({originalImageData:A,alphaMap:g,position:B,alphaGain:D}){let P={width:B.width,height:B.height,data:new Uint8ClampedArray(B.width*B.height*4)};for(let o=0;o<B.height;o++){let e=((B.y+o)*A.width+B.x)*4,n=e+B.width*4,t=o*B.width*4;P.data.set(A.data.subarray(e,n),t)}return gA(P,g,{x:0,y:0,width:B.width,height:B.height},{alphaGain:D}),P}function iB(A,g,B,D){let P=Tg(A);return gA(P,g,B,{alphaGain:D}),P}function EA(A,g){return!A||A.imageData?A:{...A,imageData:iB(g,A.alphaMap,A.position,A.alphaGain??1)}}function zo(A,g){if(!A||!g)return!1;let B=A.config,D=g.config,P=A.position,o=g.position;return!B||!D||!P||!o?!1:B.logoSize===D.logoSize&&B.marginRight===D.marginRight&&B.marginBottom===D.marginBottom&&P.x===o.x&&P.y===o.y&&P.width===o.width&&P.height===o.height}function Ko(A,g){return!zo(A,g)||A?.provenance?.previewAnchor===!0||g?.provenance?.previewAnchor===!0||!Array.isArray(A?.rankingKey)||!Array.isArray(g?.rankingKey)?null:Ng(g.rankingKey,A.rankingKey)}function F(A,g,B=.005){if(!g?.accepted)return A;if(!A)return g;if(vo(A,g))return A;if(sB(g,A))return g;if(Jo(A,g))return A;if(BB(A,g))return g;if(BB(g,A))return A;let D=Ko(A,g);if(D!==null){if(D<0)return g;if(D>0)return A}return g.validationCost<A.validationCost-B||Math.abs(g.validationCost-A.validationCost)<=B&&g.improvement>A.improvement+.01?g:A}function DA(A){return typeof A?.source=="string"&&A.source.startsWith("standard")}function No(A){return DA(A)&&(A?.provenance?.localShift===!0||A?.provenance?.sizeJitter===!0||A?.provenance?.previewAnchor===!0||String(A?.source||"").includes("+warp"))}function Lo(A){return DA(A)&&A?.provenance?.localShift!==!0&&A?.provenance?.sizeJitter!==!0&&A?.provenance?.previewAnchor!==!0}function xo(A){let g=Number(A?.originalSpatialScore),B=Number(A?.originalGradientScore);return!Number.isFinite(g)||!Number.isFinite(B)?!1:B>=ZD&&g>=JD||B>=kD||g>=FD}function QA(A){return IA({spatialScore:A?.originalSpatialScore,gradientScore:A?.originalGradientScore})}function YB(A,g){let B=Number(A?.originalSpatialScore),D=Number(A?.originalGradientScore),P=Number(g?.originalSpatialScore),o=Number(g?.originalGradientScore);return!Number.isFinite(B)||!Number.isFinite(D)||!Number.isFinite(P)||!Number.isFinite(o)?!1:B>=P+ND&&D>=o+LD}function CB(A){return A?.provenance?.catalogVariant===!0}function PA(A){return CB(A)&&A?.config?.logoSize===48&&A.config.marginRight===96&&A.config.marginBottom===96}function uB(A){return A?.provenance?.previewAnchor===!0}function sB(A,g){if(!PA(A)||g?.provenance?.localShift===!0||g?.provenance?.sizeJitter===!0)return!1;let B=QA(A),D=QA(g);return B&&!D?!0:B&&D&&uB(g)&&YB(A,g)}function vo(A,g){if(!PA(A)||!uB(g))return!1;let B=QA(A),D=QA(g);return B&&!D?!0:B&&D&&YB(A,g)}function ko(A){let g=Number(A?.originalSpatialScore),B=Number(A?.originalGradientScore);return!Number.isFinite(g)||!Number.isFinite(B)?!1:B<UD||g<WD}function Fo(A,g){let B=Number(A?.processedGradientScore),D=Number(g?.processedGradientScore);return!Number.isFinite(B)||!Number.isFinite(D)?!1:Math.max(0,B)<=$D&&Math.max(0,D)>=AP}function Zo(A,g){let B=Number(A?.processedSpatialScore),D=Number(A?.processedGradientScore),P=Number(A?.improvement),o=Number(g?.processedGradientScore);return!Number.isFinite(B)||!Number.isFinite(D)||!Number.isFinite(P)||!Number.isFinite(o)?!1:Math.abs(B)<=BP&&P>=eB&&o>=D+gP}function og(A,g){if(!Lo(A)||!No(g))return!1;let B=Number(A.validationCost)-Number(g.validationCost);return Number.isFinite(B)?xo(A)&&ko(g)&&B<VD||Fo(A,g)||Zo(A,g):!1}function Jo(A,g){return A?.provenance?.localShift===!0||!DA(g)?!1:og(A,g)}function Uo(A,g){return A?.provenance?.localShift!==!0||!DA(A)||!DA(g)||!g?.accepted?!1:og(g,A)}function mB(A){return A?Math.max(0,Number(A.processedGradientScore))<=XD:!1}function Wo(A,g){if(!g||g.logoSize!==48)return!1;let B=Number(A?.width),D=Number(A?.height);return!Number.isFinite(B)||!Number.isFinite(D)||B<384||B>1536||D<384||D>1536||Math.max(B,D)<512?!1:tA(B,D)===null}function BB(A,g){if(g?.provenance?.previewAnchor!==!0||!A||A?.provenance?.previewAnchor===!0)return!1;let B=Number(A.originalSpatialScore),D=Number(A.originalGradientScore),P=Number(g.originalSpatialScore),o=Number(g.originalGradientScore);if(!Number.isFinite(B)||!Number.isFinite(D)||!Number.isFinite(P)||!Number.isFinite(o))return!1;let e=IA({spatialScore:B,gradientScore:D});return IA({spatialScore:P,gradientScore:o})&&!e?!0:o>=D+.2&&P>=B+.05}function Vo({originalImageData:A,alphaMap:g,position:B,baselineSpatialScore:D,baselineGradientScore:P,shiftCandidates:o=tB,scaleCandidates:e=IB}){let n=B.width;if(!n||n<=8)return null;let t={spatialScore:D,gradientScore:P,shift:{dx:0,dy:0,scale:1},alphaMap:g};for(let r of e)for(let G of o)for(let C of o){if(C===0&&G===0&&r===1)continue;let c=SA(g,n,{dx:C,dy:G,scale:r}),a=K({imageData:A,alphaMap:c,region:{x:B.x,y:B.y,size:n}}),s=x({imageData:A,alphaMap:c,region:{x:B.x,y:B.y,size:n}}),u=Math.max(0,a)*.7+Math.max(0,s)*.3,E=Math.max(0,t.spatialScore)*.7+Math.max(0,t.gradientScore)*.3;u>E+.01&&(t={spatialScore:a,gradientScore:s,shift:{dx:C,dy:G,scale:r},alphaMap:c})}let I=t.spatialScore>=D+.01,Y=t.gradientScore>=P+.01;return I||Y?t:null}function Xo({originalImageData:A,candidateSeeds:g,adaptiveConfidence:B=null}){if(!Array.isArray(g)||g.length===0)return null;let D=null;for(let P of g)if(!mB(P))for(let o of xg)for(let e of xg){if(e===0&&o===0)continue;let n={x:P.position.x+e,y:P.position.y+o,width:P.position.width,height:P.position.height};if(n.x<0||n.y<0||n.x+n.width>A.width||n.y+n.height>A.height)continue;let t=W({originalImageData:A,alphaMap:P.alphaMap,position:n,source:`${P.source}+local`,config:P.config,baselineNearBlackRatio:S(A,n),adaptiveConfidence:B,provenance:cA(P.provenance,{localShift:!0}),includeImageData:!1});t?.accepted&&(D=F(D,t,.002))}return D}function $o({originalImageData:A,candidateSeeds:g,alpha48:B,alpha96:D,getAlphaMap:P,resolveAlphaMap:o=null,adaptiveConfidence:e=null}){if(!Array.isArray(g)||g.length===0)return null;let n=null;for(let t of g)for(let I of jP){let Y=t.position.width+I;if(Y<=24||Y===t.position.width)continue;let r={x:A.width-t.config.marginRight-Y,y:A.height-t.config.marginBottom-Y,width:Y,height:Y};if(r.x<0||r.y<0||r.x+r.width>A.width||r.y+r.height>A.height)continue;let G=typeof o=="function"?o(Y):fA(Y,{alpha48:B,alpha96:D,getAlphaMap:P});if(!G)continue;let C=W({originalImageData:A,alphaMap:G,position:r,source:`${t.source}+size`,config:{logoSize:Y,marginRight:t.config.marginRight,marginBottom:t.config.marginBottom},baselineNearBlackRatio:S(A,r),adaptiveConfidence:e,provenance:cA(t.provenance,{sizeJitter:!0}),includeImageData:!1});C?.accepted&&(n=F(n,C,.002))}return n}function Ae({originalImageData:A,seedCandidate:g,adaptiveConfidence:B=null,shiftCandidates:D=bP}){if(!g?.alphaMap||!g?.position||mB(g))return null;let P=null;for(let o of D)for(let e of D){if(e===0&&o===0)continue;let n={x:g.position.x+e,y:g.position.y+o,width:g.position.width,height:g.position.height};if(n.x<0||n.y<0||n.x+n.width>A.width||n.y+n.height>A.height)continue;let t=W({originalImageData:A,alphaMap:g.alphaMap,position:n,source:`${g.source}+local`,config:g.config,baselineNearBlackRatio:S(A,n),adaptiveConfidence:B,provenance:cA(g.provenance,{localShift:!0}),includeImageData:!1});t?.accepted&&(P=F(P,t,.002))}return P}function ge({originalImageData:A,seedCandidate:g,adaptiveConfidence:B=null,alphaGainCandidates:D=[]}){if(!g?.alphaMap||!g?.position)return null;let P=null;for(let o of D){if(!Number.isFinite(o)||o<=0||o===1)continue;let e=W({originalImageData:A,alphaMap:g.alphaMap,position:g.position,source:`${g.source}+gain`,config:g.config,baselineNearBlackRatio:S(A,g.position),adaptiveConfidence:B,alphaGain:o,provenance:g.provenance,includeImageData:!1});e?.accepted&&(o<1&&(e.improvement<eB||Math.abs(e.processedSpatialScore)>PB)||(P=F(P,e,.002)))}return P}function Dg({originalImageData:A,standardTrials:g,alphaGainCandidates:B}){let D=null;for(let P of g)if(PA(P)&&QA(P))for(let o of B){if(!Number.isFinite(o)||o<=0||o>=1)continue;let e=W({originalImageData:A,alphaMap:P.alphaMap,position:P.position,source:`${P.source}+validated+gain`,config:P.config,baselineNearBlackRatio:S(A,P.position),alphaGain:o,provenance:P.provenance,includeImageData:!1});e?.accepted&&(D=F(D,e,.002))}return D}function Be({seed:A,sizeDelta:g,marginRightDelta:B,marginBottomDelta:D,originalScores:P}){return P.spatialScore>=zP&&P.gradientScore>=KP?!0:A?.provenance?.sampleDerivedRescueSeed===!0&&g===0&&B===0&&D===0&&P.spatialScore>=NP&&P.gradientScore>=LP}function jA({originalImageData:A,candidateSeeds:g,resolveAlphaMap:B,alphaGainCandidates:D}){let P=null,o=[...Array.isArray(g)?g:[]];if(!o.some(e=>e?.provenance?.sampleDerivedRescueSeed===!0)){let e={x:A.width-96-48,y:A.height-96-48,width:48,height:48};e.x>=0&&e.y>=0&&e.x+e.width<=A.width&&e.y+e.height<=A.height&&o.push({config:{logoSize:48,marginRight:96,marginBottom:96},position:e,alphaMap:B(48),source:"standard+catalog",provenance:{catalogVariant:!0,sampleDerivedRescueSeed:!0}})}for(let e of o){if(e?.config?.logoSize!==48)continue;let n=e?.provenance?.sampleDerivedRescueSeed!==!0&&PA(e);for(let t of qP){if(n&&t!==0)continue;let I=e.config.logoSize+t;if(I<40||I>56)continue;let Y=B(I);if(Y)for(let r of vg){if(n&&r!==0)continue;let G=e.config.marginRight+r;if(!(G<0))for(let C of vg){if(n&&C!==0)continue;let c=e.config.marginBottom+C;if(c<0)continue;let a={x:A.width-G-I,y:A.height-c-I,width:I,height:I};if(a.x<0||a.y<0||a.x+a.width>A.width||a.y+a.height>A.height)continue;let s=sA(A,Y,a);if(Be({seed:e,sizeDelta:t,marginRightDelta:r,marginBottomDelta:C,originalScores:s}))for(let u of D){if(!Number.isFinite(u)||u<=0)continue;let E=W({originalImageData:A,alphaMap:Y,position:a,source:u===1?`${e.source}+fixed-local`:`${e.source}+fixed-local+gain`,config:{logoSize:I,marginRight:G,marginBottom:c},baselineNearBlackRatio:S(A,a),alphaGain:u,provenance:cA(e.provenance,{fixedCoreLocalGeometry:!0,localShift:r!==0||C!==0,sizeJitter:t!==0}),includeImageData:!1});E?.accepted&&cB(E)&&(P=F(P,E,.002))}}}}}return P}function De({originalImageData:A,standardTrials:g,standardTrial:B,baseCandidate:D,baseDecisionTier:P,alphaGainCandidates:o}){let e=D,n=P;for(let t of g){if(!t||t.accepted||t===B&&e)continue;let I=IA({spatialScore:t.originalSpatialScore,gradientScore:t.originalGradientScore});if(!I)continue;let Y=ge({originalImageData:A,seedCandidate:{...t,source:`${t.source}+validated`},adaptiveConfidence:null,alphaGainCandidates:o});Y&&({baseCandidate:e,baseDecisionTier:n}=GA(e,n,Y,{reliableMatch:I,minCostDelta:.002}))}return{baseCandidate:e,baseDecisionTier:n}}function Pe(A){return CB(A)&&A?.config?.logoSize===96&&A.config.marginRight===192&&A.config.marginBottom===192&&A.config.alphaVariant==="20260520"}function oe(A){let{alphaVariant:g,...B}=A??{};return cA(B,{defaultAlphaVariantRescue:!0})}function ee({originalImageData:A,standardTrials:g,alpha96:B,alphaGainCandidates:D}){if(!B)return null;let P=null,o=rB([...D,...GB]);for(let e of g){if(!Pe(e))continue;let n={logoSize:96,marginRight:192,marginBottom:192},t=oe(e.provenance),I=S(A,e.position);for(let Y of o){if(!Number.isFinite(Y)||Y<=0)continue;let r=W({originalImageData:A,alphaMap:B,position:e.position,source:Y===1?`${e.source}+default-alpha`:`${e.source}+default-alpha+gain`,config:n,baselineNearBlackRatio:I,alphaGain:Y,provenance:t,includeImageData:!1});r?.accepted&&(P=F(P,r,.002))}}return P}function ne(A,g){A.push(g),A.sort((B,D)=>D.coarseScore-B.coarseScore),A.length>Ug&&(A.length=Ug)}function ae({originalImageData:A,config:g,alpha48:B,alpha96:D,getAlphaMap:P,resolveAlphaMap:o=null,adaptiveConfidence:e=null}){if(!Wo(A,g))return null;let n=Math.max(kg,Math.round(g.logoSize*vP)),t=Math.max(n,Math.round(g.logoSize*xP)),I=Math.max(8,g.marginRight-Fg),Y=g.marginRight+Zg,r=Math.max(8,g.marginBottom-Fg),G=g.marginBottom+Zg,C=[];for(let a=n;a<=t;a+=kP){let s=typeof o=="function"?o(a):fA(a,{alpha48:B,alpha96:D,getAlphaMap:P});if(s)for(let u=I;u<=Y;u+=Jg){let E=A.width-u-a;if(!(E<0||E+a>A.width))for(let i=r;i<=G;i+=Jg){let m=A.height-i-a;if(m<0||m+a>A.height)continue;let p=K({imageData:A,alphaMap:s,region:{x:E,y:m,size:a}}),y=x({imageData:A,alphaMap:s,region:{x:E,y:m,size:a}}),O=Math.max(0,y)*.6+Math.max(0,p)*.4;O<FP||ne(C,{coarseScore:O,alphaMap:s,position:{x:E,y:m,width:a,height:a},config:{logoSize:a,marginRight:u,marginBottom:i}})}}}let c=null;for(let a of C)for(let s of gg){let u=a.position.width+s;if(u<kg)continue;let E=typeof o=="function"?o(u):fA(u,{alpha48:B,alpha96:D,getAlphaMap:P});if(E)for(let i of gg)for(let m of gg){let p={x:a.position.x+i,y:a.position.y+m,width:u,height:u};if(p.x<0||p.y<0||p.x+p.width>A.width||p.y+p.height>A.height)continue;let y={logoSize:u,marginRight:A.width-p.x-u,marginBottom:A.height-p.y-u},O=W({originalImageData:A,alphaMap:E,position:p,source:"standard+preview-anchor",config:y,baselineNearBlackRatio:S(A,p),adaptiveConfidence:e,provenance:{previewAnchor:!0,previewAnchorLocalRefine:s!==0||i!==0||m!==0},includeImageData:!1});O?.accepted&&(c=F(c,O,.002))}}return c}function DB({originalImageData:A,candidateSeeds:g,alphaPriorityGains:B=[1]}){let D=g.map(t=>jo({originalImageData:A,seed:t,alphaPriorityGains:B})).filter(Boolean),P=D.find(t=>t.source==="standard")??D[0]??null,o=P?.originalSpatialScore??null,e=P?.originalGradientScore??null,n=IA({spatialScore:o,gradientScore:e});return{standardTrials:D,standardTrial:P,standardSpatialScore:o,standardGradientScore:e,hasReliableStandardMatch:n}}function te({originalImageData:A,config:g,position:B,alpha48:D,alpha96:P,alpha96Variants:o,getAlphaMap:e,resolveAlphaMap:n,alphaPriorityGains:t,forceCatalogVariants:I=!1}){let Y=$g({originalImageData:A,config:g,position:B,alpha48:D,alpha96:P,alpha96Variants:o,getAlphaMap:e,resolveAlphaMap:n,includeCatalogVariants:!1}),r=DB({originalImageData:A,candidateSeeds:Y,alphaPriorityGains:t});return(I||!r.hasReliableStandardMatch&&(!r.standardTrial||OA(r.standardTrial)||tA(A.width,A.height)===null&&Qo(r.standardTrial)))&&(Y=$g({originalImageData:A,config:g,position:B,alpha48:D,alpha96:P,alpha96Variants:o,getAlphaMap:e,resolveAlphaMap:n,includeCatalogVariants:!0}),r=DB({originalImageData:A,candidateSeeds:Y,alphaPriorityGains:t})),{standardCandidateSeeds:Y,...r}}function Ie(A,{reliableMatch:g=!1}={}){return A?.accepted?g?{candidate:A,decisionTier:"direct-match"}:{candidate:{...A,source:`${A.source}+validated`},decisionTier:"validated-match"}:null}function GA(A,g,B,{reliableMatch:D=!1,minCostDelta:P=.002}={}){let o=Ie(B,{reliableMatch:D});if(!o)return{baseCandidate:A,baseDecisionTier:g};if(og(A,o.candidate))return{baseCandidate:A,baseDecisionTier:g};if(D&&sB(o.candidate,A))return{baseCandidate:o.candidate,baseDecisionTier:o.decisionTier};let e=A,n=F(A,o.candidate,P);return{baseCandidate:n,baseDecisionTier:n!==e?o.decisionTier:g}}function Ge({originalImageData:A,config:g,alpha96:B,resolveAlphaMap:D,allowAdaptiveSearch:P}){if(!P||!B)return{adaptive:null,adaptiveConfidence:null,adaptiveTrial:null};let o=Qg({imageData:A,alpha96:B,defaultConfig:g}),e=o?.confidence??null;if(!o?.region||!(yA(o)||o.confidence>=bD))return{adaptive:o,adaptiveConfidence:e,adaptiveTrial:null};let n=o.region.size,t={x:o.region.x,y:o.region.y,width:n,height:n},I=D(n);if(!I)throw new Error(`Missing alpha map for adaptive size ${n}`);let Y={logoSize:n,marginRight:A.width-t.x-n,marginBottom:A.height-t.y-n};return{adaptive:o,adaptiveConfidence:e,adaptiveTrial:W({originalImageData:A,alphaMap:I,position:t,source:"adaptive",config:Y,baselineNearBlackRatio:S(A,t),adaptiveConfidence:o.confidence,provenance:{adaptive:!0},includeImageData:!1})}}function ce({originalImageData:A,baseCandidate:g,baseDecisionTier:B,adaptiveConfidence:D,alphaGainCandidates:P,allowTemplateWarp:o=!0}){let e=EA(g,A),n=g.alphaMap,t=g.position,I=g.config,Y=g.source,r=B||Bg(g),G=null,C=g.alphaGain??1,c=o?Vo({originalImageData:A,alphaMap:n,position:t,baselineSpatialScore:e.originalSpatialScore,baselineGradientScore:e.originalGradientScore,shiftCandidates:e.provenance?.previewAnchor===!0?ZP:tB,scaleCandidates:e.provenance?.previewAnchor===!0?JP:IB}):null;if(c){let u=W({originalImageData:A,alphaMap:c.alphaMap,position:t,source:`${Y}+warp`,config:I,baselineNearBlackRatio:S(A,t),adaptiveConfidence:D,provenance:e.provenance,includeImageData:!1}),E=F(e,u);E!==e&&(n=u.alphaMap,Y=E.source,e=EA(E,A),G=c.shift,r=Bg(E,{directMatch:r==="direct-match"}))}let a=e.provenance?.previewAnchor===!0?_o(e):PA(e)&&e.alphaGain<1?!1:OA(e),s=e;if(a)for(let u of P){if(!Number.isFinite(u)||u<=1||e.provenance?.previewAnchor===!0&&t.width<40&&u>1.1)continue;let E=W({originalImageData:A,alphaMap:n,position:t,source:`${Y}+gain`,config:I,baselineNearBlackRatio:S(A,t),adaptiveConfidence:D,alphaGain:u,provenance:e.provenance,includeImageData:!1});s=F(s,E)}return s!==e&&(e=EA(s,A),Y=s.source,C=s.alphaGain,r=Bg(s,{directMatch:r==="direct-match"})),{selectedTrial:EA(e,A),source:Y,alphaMap:n,position:t,config:I,templateWarp:G,alphaGain:C,decisionTier:r}}function EB({originalImageData:A,config:g,position:B,alpha48:D,alpha96:P,getAlphaMap:o,allowAdaptiveSearch:e,allowAutomaticSearch:n=!0,alphaGainCandidates:t,alphaPriorityGains:I=[1],alpha96Variants:Y=null}){let r=To({alpha48:D,alpha96:P,getAlphaMap:o}),G=g.logoSize===96?P:D,{standardCandidateSeeds:C,standardTrials:c,standardTrial:a,standardSpatialScore:s,standardGradientScore:u,hasReliableStandardMatch:E}=te({originalImageData:A,config:g,position:B,alpha48:D,alpha96:P,alpha96Variants:Y,getAlphaMap:o,resolveAlphaMap:r,alphaPriorityGains:I,forceCatalogVariants:!n}),i=null,m="insufficient";E&&a?.accepted?(i=a,m="direct-match"):a?.accepted&&(i={...a,source:`${a.source}+validated`},m="validated-match");let p=null,y=null,O=null;for(let w of c)!w||w===a||({baseCandidate:i,baseDecisionTier:m}=GA(i,m,w,{reliableMatch:IA({spatialScore:w.originalSpatialScore,gradientScore:w.originalGradientScore})}));if({baseCandidate:i,baseDecisionTier:m}=De({originalImageData:A,standardTrials:c,standardTrial:a,baseCandidate:i,baseDecisionTier:m,alphaGainCandidates:t}),!i){let w=ee({originalImageData:A,standardTrials:c,alpha96:P,alphaGainCandidates:t});w&&(i=w,m="validated-match")}if(n){let w=ae({originalImageData:A,config:g,alpha48:D,alpha96:P,getAlphaMap:o,resolveAlphaMap:r,adaptiveConfidence:y});w&&({baseCandidate:i,baseDecisionTier:m}=GA(i,m,w))}if(n&&m!=="direct-match"&&!i?.provenance?.previewAnchor&&OA(i)){let w=$o({originalImageData:A,candidateSeeds:C,alpha48:D,alpha96:P,getAlphaMap:o,resolveAlphaMap:r});w&&({baseCandidate:i,baseDecisionTier:m}=GA(i,m,w))}if(n&&m!=="direct-match"&&i?.provenance?.sizeJitter===!0&&!i?.provenance?.previewAnchor&&DA(i)&&OA(i)){let w=Ae({originalImageData:A,seedCandidate:i,adaptiveConfidence:y});w&&({baseCandidate:i,baseDecisionTier:m}=GA(i,m,w))}if(n&&(!e||!P?!1:i?OA(i)?(i=EA(i,A),dg({processedImageData:i.imageData,alphaMap:i.alphaMap,position:i.position,originalImageData:A,originalSpatialMismatchThreshold:0})):!1:!0)&&({adaptive:p,adaptiveConfidence:y,adaptiveTrial:O}=Ge({originalImageData:A,config:g,alpha96:P,resolveAlphaMap:r,allowAdaptiveSearch:e})),O&&({baseCandidate:i,baseDecisionTier:m}=GA(i,m,O,{reliableMatch:yA(p)})),n&&!i?.provenance?.previewAnchor&&!yA(p)&&Mo(i,A)){let w=Xo({originalImageData:A,candidateSeeds:C,adaptiveConfidence:y});w&&({baseCandidate:i,baseDecisionTier:m}=GA(i,m,w))}if(n&&!i){let w=Dg({originalImageData:A,standardTrials:c,alphaGainCandidates:t});w&&(i=w,m="direct-match")}if(!n&&!i){let w=Dg({originalImageData:A,standardTrials:c,alphaGainCandidates:t});if(w)i=w,m="direct-match";else{let M=jA({originalImageData:A,candidateSeeds:C,resolveAlphaMap:r,alphaGainCandidates:t});M&&(i=M,m="direct-match")}}if(i||(E&&a?.accepted?(i=a,m="direct-match"):yA(p)&&O&&(i=O,m="direct-match")),!i){let w=gB([a,O]);if(w)i={...w,source:`${w.source}+validated`},m="validated-match";else{let M=n?null:jA({originalImageData:A,candidateSeeds:C,resolveAlphaMap:r,alphaGainCandidates:t});if(M)i=M,m="direct-match";else return{selectedTrial:null,source:"skipped",alphaMap:G,position:B,config:g,adaptiveConfidence:y,standardSpatialScore:s,standardGradientScore:u,templateWarp:null,alphaGain:1,decisionTier:"insufficient"}}}if(Uo(i,a)&&(i=a,m=E?"direct-match":"validated-match"),!n&&!cB(i)){let w=Dg({originalImageData:A,standardTrials:c,alphaGainCandidates:t});if(w)i=w,m="direct-match";else{let M=jA({originalImageData:A,candidateSeeds:C,resolveAlphaMap:r,alphaGainCandidates:t});i=M,m=M?"direct-match":"insufficient"}}if(!i){let w=n?gB([a,O]):null;if(w)i={...w,source:`${w.source}+validated`},m="validated-match";else{let M=n?null:jA({originalImageData:A,candidateSeeds:C,resolveAlphaMap:r,alphaGainCandidates:t});if(M)i=M,m="direct-match";else return{selectedTrial:null,source:"skipped",alphaMap:G,position:B,config:g,adaptiveConfidence:y,standardSpatialScore:s,standardGradientScore:u,templateWarp:null,alphaGain:1,decisionTier:"insufficient"}}}let{selectedTrial:l,source:Q,alphaMap:T,position:h,config:H,templateWarp:f,alphaGain:_,decisionTier:b}=ce({originalImageData:A,baseCandidate:i,baseDecisionTier:m,adaptiveConfidence:y,alphaGainCandidates:t,allowTemplateWarp:n});return{selectedTrial:EA(l,A),source:Q,alphaMap:T,position:h,config:H,adaptiveConfidence:y,standardSpatialScore:s,standardGradientScore:u,templateWarp:f,alphaGain:_,decisionTier:b}}function wB(A){if(!A||typeof A!="object")return null;let{logoSize:g,marginRight:B,marginBottom:D}=A;return[g,B,D].every(Number.isFinite)?{logoSize:g,marginRight:B,marginBottom:D}:null}function pB(A){if(!A||typeof A!="object")return null;let{x:g,y:B,width:D,height:P}=A;return[g,B,D,P].every(Number.isFinite)?{x:g,y:B,width:D,height:P}:null}function Z(A){return Number.isFinite(A)?A:null}function re(A){return!A||typeof A!="object"?null:{cleared:A.cleared===!0,spatialResidual:Z(A.spatialResidual),gradientResidual:Z(A.gradientResidual),suppressionGain:Z(A.suppressionGain),artifactCost:Z(A.artifactCost),score:Z(A.score)}}function ie(A){return!A||typeof A!="object"?null:{safe:A.safe===!0,penalty:Z(A.penalty),reason:typeof A.reason=="string"?A.reason:null,nearBlackIncrease:Z(A.nearBlackIncrease),texturePenalty:Z(A.texturePenalty),newlyClippedRatio:Z(A.newlyClippedRatio),halo:A.halo??null}}function Ye(A){return!A||typeof A!="object"?null:{tier:typeof A.tier=="string"?A.tier:"none",spatial:Z(A.spatial),gradient:Z(A.gradient),score:Z(A.score)}}function lB({selectedTrial:A,selectionSource:g=null,initialConfig:B=null,initialPosition:D=null}={}){return A?{candidateSource:typeof g=="string"&&g?g:typeof A.source=="string"?A.source:null,initialConfig:wB(B),initialPosition:pB(D),finalConfig:wB(A.config),finalPosition:pB(A.position),sourcePriority:Z(A.sourcePriority),alphaPriorityIndex:Z(A.alphaPriorityIndex),rankingKey:Array.isArray(A.rankingKey)?[...A.rankingKey]:null,earlyAccept:A.earlyAccept===!0,originalEvidence:Ye(A.originalEvidence),residual:re(A.residual),damage:ie(A.damage),texturePenalty:Number.isFinite(A.texturePenalty)?A.texturePenalty:null,tooDark:A.tooDark===!0,tooFlat:A.tooFlat===!0,hardReject:A.hardReject===!0,usedCatalogVariant:A.provenance?.catalogVariant===!0,usedSizeJitter:A.provenance?.sizeJitter===!0,usedLocalShift:A.provenance?.localShift===!0,usedAdaptive:A.provenance?.adaptive===!0,usedPreviewAnchor:A.provenance?.previewAnchor===!0}:null}function qA(A,g){let B=ZA(A,g);return B?{...B}:A>1024&&g>1024?{logoSize:96,marginRight:64,marginBottom:64}:{logoSize:48,marginRight:32,marginBottom:32}}function wA(A,g,B){let{logoSize:D,marginRight:P,marginBottom:o}=B;return{x:A-P-D,y:g-o-D,width:D,height:D}}function eg(A){return A===96?{logoSize:96,marginRight:64,marginBottom:64}:{logoSize:48,marginRight:32,marginBottom:32}}function Ce(A,g,B){return A?A.logoSize===48?g:A.logoSize===96?B:B?nA(B,96,A.logoSize):null:null}function ue(A,g){return g.x>=0&&g.y>=0&&g.x+g.width<=A.width&&g.y+g.height<=A.height}function yB({imageData:A,defaultConfig:g,alpha48:B,alpha96:D,minSwitchScore:P=.25,minScoreDelta:o=.08}){if(!A||!g||!B||!D)return g;let e=eg(48),n=g.logoSize===96?eg(96):e,t=g.logoSize===96?e:eg(96),I=[n,t];for(let G of mg(A.width,A.height,{limit:1}))I.some(C=>C.logoSize===G.logoSize&&C.marginRight===G.marginRight&&C.marginBottom===G.marginBottom)||I.push(G);let Y=null,r=Number.NEGATIVE_INFINITY;for(let G of I){let C=wA(A.width,A.height,G);if(!ue(A,C))continue;let c=Ce(G,B,D);if(!c)continue;let a=K({imageData:A,alphaMap:c,region:{x:C.x,y:C.y,size:C.width}});if(!Y){Y=G,r=a;continue}a>=P&&a>r+o&&(Y=G,r=a)}return Y??g}var se=.5,me=.18,Ee=.18,rA=.05,we=.42,QB=1.2,MB=[-.25,0,.25],hB=[.99,1,1.01],TB=Object.freeze([{name:"gemini-weak-alpha-202606",alphaGain:.6,standardPriority:!0},{name:"gemini-standard-alpha",alphaGain:1,standardPriority:!0},{name:"gemini-strong-alpha-202606",alphaGain:1.15},{name:"gemini-strong-alpha-high-202606",alphaGain:1.3},{name:"weak-alpha-extra-conservative",alphaGain:.45},{name:"weak-alpha-light",alphaGain:.7},{name:"weak-alpha-mid",alphaGain:.85},{name:"weak-alpha-conservative",alphaGain:.55}]),NA=TB.map(A=>A.alphaGain),MA=!1,pe=Object.freeze([.9,.85,.8,.95,.7,.6]),le=TB.filter(A=>A.standardPriority===!0).map(A=>A.alphaGain),_B=40,ye=.08,Oe=.1,fe=.03,de=.04,Qe=3,Me=.16,he=.005,Te=.01,_e=.02,Se=1.5,ag=4,Re=.18,OB=Object.freeze([{minAlpha:.02,maxAlpha:.45,radius:2,strength:.7,outsideAlphaMax:.05},{minAlpha:.05,maxAlpha:.55,radius:3,strength:.7,outsideAlphaMax:.08},{minAlpha:.1,maxAlpha:.7,radius:3,strength:.8,outsideAlphaMax:.12},{minAlpha:.01,maxAlpha:.35,radius:4,strength:1.4,outsideAlphaMax:.05}]),He=.45,be=Object.freeze([{minAlpha:.01,maxAlpha:.55,radius:2,strength:1.3,outsideAlphaMax:.05,minGradientImprovement:.12,maxSpatialDrift:.18,maxAcceptedSpatial:.18}]),je=52,qe=.3,ze=24,Ke=8,Ne=10,Le=-.25,xe=.35,ve=.08,ke=.08,KA=.02,SB=.04,Fe=.45,Ze=.05,Je=.04,Ue=.08,We=.6,Ve=.45,Xe=-.12,$e=.12;var An=56,gn=.03,Bn=.03,Dn=32,Pn=.15,on=.04,en=.08,nn=.08,an=.2;function j(){return typeof globalThis.performance?.now=="function"?globalThis.performance.now():Date.now()}function oA(A){return typeof ImageData<"u"&&A instanceof ImageData?new ImageData(new Uint8ClampedArray(A.data),A.width,A.height):{width:A.width,height:A.height,data:new Uint8ClampedArray(A.data)}}function tn(A){if(!A)return null;let{x:g,y:B,width:D,height:P}=A;return[g,B,D,P].every(o=>Number.isFinite(o))?{x:g,y:B,width:D,height:P}:null}function In(A){if(!A)return null;let{logoSize:g,marginRight:B,marginBottom:D}=A;return[g,B,D].every(P=>Number.isFinite(P))?{logoSize:g,marginRight:B,marginBottom:D}:null}function fB({position:A=null,config:g=null,adaptiveConfidence:B=null,originalSpatialScore:D=null,originalGradientScore:P=null,processedSpatialScore:o=null,processedGradientScore:e=null,suppressionGain:n=null,templateWarp:t=null,alphaGain:I=1,passCount:Y=0,attemptedPassCount:r=0,passStopReason:G=null,passes:C=null,source:c="standard",decisionTier:a=null,applied:s=!0,skipReason:u=null,subpixelShift:E=null,selectionDebug:i=null,alphaAdjustmentStages:m=null}={}){let p=tn(A);return{applied:s,skipReason:s?null:u,size:p?p.width:null,position:p,config:In(g),detection:{adaptiveConfidence:B,originalSpatialScore:D,originalGradientScore:P,processedSpatialScore:o,processedGradientScore:e,suppressionGain:n},templateWarp:t??null,alphaGain:I,passCount:Y,attemptedPassCount:r,passStopReason:G,passes:Array.isArray(C)?C:null,source:c,decisionTier:a,subpixelShift:E??null,selectionDebug:i,alphaAdjustmentStages:Array.isArray(m)?m:null}}function Gn({originalScore:A,processedScore:g,suppressionGain:B}){return A>=.6&&g>=se&&B<=me}function cn({originalSpatialScore:A,originalGradientScore:g,firstPassSpatialScore:B,firstPassGradientScore:D}){return Math.abs(B)<=.25?!0:A>=0&&B<0&&D<=nn&&g-D>=an}function rn({sourceImageData:A,alphaMap:g,position:B,alphaGain:D,originalNearBlackRatio:P,baselineSpatialScore:o,baselineGradientScore:e,baselineShift:n,minGain:t=QB,shiftCandidates:I=MB,scaleCandidates:Y=hB,minGradientImprovement:r=.04,maxSpatialDrift:G=.08}){let C=B.width;if(!C||C<=8||D<t)return null;let c=Math.min(1,P+rA),a=[D],s=Math.max(1,Number((D-.01).toFixed(2))),u=Number((D+.01).toFixed(2));s!==D&&a.push(s),u!==D&&a.push(u);let E=n?.dx??0,i=n?.dy??0,m=n?.scale??1,p=null;for(let d of Y){let l=Number((m*d).toFixed(4));for(let Q of I){let T=i+Q;for(let h of I){let H=E+h,f=SA(g,C,{dx:H,dy:T,scale:l});for(let _ of a){let b=oA(A);gA(b,f,B,{alphaGain:_});let w=S(b,B);if(w>c)continue;let M=K({imageData:b,alphaMap:f,region:{x:B.x,y:B.y,size:C}}),N=x({imageData:b,alphaMap:f,region:{x:B.x,y:B.y,size:C}}),eA=Math.abs(M)*.6+Math.max(0,N);(!p||eA<p.cost)&&(p={imageData:b,alphaMap:f,alphaGain:_,shift:{dx:H,dy:T,scale:l},spatialScore:M,gradientScore:N,nearBlackRatio:w,cost:eA})}}}}if(!p)return null;let y=p.gradientScore<=e-r,O=Math.abs(p.spatialScore)<=Math.abs(o)+G;return!y||!O?null:p}function Yn({sourceImageData:A,alphaMap:g,position:B,originalSpatialScore:D,processedSpatialScore:P,originalNearBlackRatio:o}){let e=P,n=1,t=null,I=Math.min(1,o+rA);for(let r of NA){let G=oA(A);if(gA(G,g,B,{alphaGain:r}),S(G,B)>I)continue;let c=K({imageData:G,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}});c<e&&(e=c,n=r,t=G)}let Y=P-e;return!t||Y<Ee?null:{imageData:t,alphaGain:n,processedSpatialScore:e,suppressionGain:D-e}}function Cn({originalImageData:A,alphaMap:g,position:B,currentSpatialScore:D,currentGradientScore:P,currentAlphaGain:o,originalSpatialScore:e,originalNearBlackRatio:n}){if(D>Le||P<xe)return null;let t=Math.min(1,n+rA),I=null,Y=C=>{let c=oA(A);gA(c,g,B,{alphaGain:C});let a=S(c,B);if(a>t)return null;let s=K({imageData:c,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),u=x({imageData:c,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),E=bA({originalImageData:A,candidateImageData:c,alphaMap:g,position:B,alphaGain:C}),i=Math.abs(D)-Math.abs(s),m=P-u;if(i<ve||m<ke)return null;let p=E?.visualArtifactCost??Math.abs(s)+Math.max(0,u)*.8+a*2;return{imageData:c,alphaGain:C,spatialScore:s,gradientScore:u,nearBlackRatio:a,suppressionGain:e-s,cost:p}};for(let C of NA){if(C>=o)continue;let c=Y(C);c&&(!I||c.cost<I.cost)&&(I=c)}if(!I)return null;let r=new Set,G=Math.round(SB/KA);for(let C=-G;C<=G;C++){let c=Number((I.alphaGain+C*KA).toFixed(2));c<=0||c>=o||r.add(c)}for(let C of r){if(C===I.alphaGain)continue;let c=Y(C);c&&c.cost<I.cost&&(I=c)}return I}function un({originalImageData:A,alphaMap:g,position:B,currentSpatialScore:D,currentGradientScore:P,currentAlphaGain:o,originalSpatialScore:e,originalNearBlackRatio:n}){if(o>=1||e<Fe||D<Ze)return null;let t=Math.min(1,n+rA),I=null,Y=Math.round(SB/KA);for(let r=1;r<=Y;r++){let G=Number((o+r*KA).toFixed(2));if(G>=1)continue;let C=oA(A);gA(C,g,B,{alphaGain:G});let c=S(C,B);if(c>t)continue;let a=K({imageData:C,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),s=x({imageData:C,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),u=bA({originalImageData:A,candidateImageData:C,alphaMap:g,position:B,alphaGain:G}),E=Math.abs(D)-Math.abs(a),i=s-P;if(E<Je||i>Ue)continue;let m=u?u.visualArtifactCost+Math.max(0,i)*.25:Math.abs(a)+Math.max(0,i)*.25+c*2;(!I||m<I.cost)&&(I={imageData:C,alphaGain:G,spatialScore:a,gradientScore:s,nearBlackRatio:c,suppressionGain:e-a,cost:m})}return I}function sn({originalImageData:A,alphaMap:g,position:B,source:D,currentSpatialScore:P,currentGradientScore:o,currentAlphaGain:e,originalSpatialScore:n,originalGradientScore:t,originalNearBlackRatio:I}){if(typeof D!="string"||!D.includes("catalog")||e<1||n<We||t<Ve||P>Xe)return null;let Y=Math.min(1,I+rA),r=null;for(let G of pe){if(G>=e)continue;let C=oA(A);gA(C,g,B,{alphaGain:G});let c=S(C,B);if(c>Y)continue;let a=K({imageData:C,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),s=x({imageData:C,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),u=bA({originalImageData:A,candidateImageData:C,alphaMap:g,position:B,alphaGain:G}),E=Math.abs(P)-Math.abs(a),i=s-o;if(E<=0||i>$e)continue;let m=u?.visualArtifactCost??Math.abs(a)*.25+Math.max(0,s)+c*2;(!r||m<r.cost)&&(r={imageData:C,alphaGain:G,spatialScore:a,gradientScore:s,nearBlackRatio:c,suppressionGain:n-a,cost:m})}return r}function mn({source:A,position:g,baselineSpatialScore:B,baselineGradientScore:D,baselinePositiveHalo:P}){return typeof A=="string"&&A.includes("preview-anchor")&&g?.width>=24&&g?.width<=_B&&(Math.abs(B)<=ye||P>=ag&&Math.abs(B)<=Re)&&D>=Oe}function En(A,g){return A?.provenance?.previewAnchor===!0&&g?.width>=24&&g?.width<=_B}function wn({sourceImageData:A,alphaMap:g,position:B,minAlpha:D,maxAlpha:P,radius:o,strength:e,outsideAlphaMax:n}){let t=oA(A),{width:I,height:Y,data:r}=A,G=B.width,C=Math.max(P,1e-6);for(let c=0;c<G;c++)for(let a=0;a<G;a++){let s=g[c*G+a];if(s<D||s>P)continue;let u=0,E=0,i=0,m=0;for(let O=-o;O<=o;O++)for(let d=-o;d<=o;d++){if(d===0&&O===0)continue;let l=c+O,Q=a+d,T=B.x+Q,h=B.y+l;if(T<0||h<0||T>=I||h>=Y)continue;let H=0;if(l>=0&&Q>=0&&l<G&&Q<G&&(H=g[l*G+Q]),H>n)continue;let _=1/(Math.sqrt(d*d+O*O)||1),b=(h*I+T)*4;u+=r[b]*_,E+=r[b+1]*_,i+=r[b+2]*_,m+=_}if(m<=0)continue;let p=Math.max(0,Math.min(1,e*s/C)),y=((B.y+c)*I+(B.x+a))*4;t.data[y]=Math.round(r[y]*(1-p)+u/m*p),t.data[y+1]=Math.round(r[y+1]*(1-p)+E/m*p),t.data[y+2]=Math.round(r[y+2]*(1-p)+i/m*p)}return t}function pn(A,g,B){let D=Math.max(0,A.x-B),P=Math.max(0,A.y-B),o=Math.min(g.width,A.x+A.width+B),e=Math.min(g.height,A.y+A.height+B);return{x:D,y:P,width:o-D,height:e-P}}function ln(A,g,B=10){let D=0,P=0,o=0,e=Math.max(0,g.x-B),n=Math.max(0,g.y-B),t=Math.min(A.width,g.x+g.width+B),I=Math.min(A.height,g.y+g.height+B);for(let r=n;r<I;r++)for(let G=e;G<t;G++){if(G>=g.x&&G<g.x+g.width&&r>=g.y&&r<g.y+g.height)continue;let c=(r*A.width+G)*4,a=.2126*A.data[c]+.7152*A.data[c+1]+.0722*A.data[c+2];D+=a,P+=a*a,o++}if(o<=0)return Number.POSITIVE_INFINITY;let Y=D/o;return Math.sqrt(Math.max(0,P/o-Y*Y))}function ng(A){return Math.max(0,Math.min(255,Math.round(A)))}function zA(A,{xFrom:g,xTo:B,yFrom:D,yTo:P}){let o=0,e=0,n=0,t=0,I=Math.max(0,g),Y=Math.min(A.width-1,B),r=Math.max(0,D),G=Math.min(A.height-1,P);for(let C=r;C<=G;C++)for(let c=I;c<=Y;c++){let a=(C*A.width+c)*4;o+=A.data[a],e+=A.data[a+1],n+=A.data[a+2],t++}return t<=0?[0,0,0]:[o/t,e/t,n/t]}function dB(A,g,B){return[A[0]*(1-B)+g[0]*B,A[1]*(1-B)+g[1]*B,A[2]*(1-B)+g[2]*B]}function yn({imageData:A,position:g}){let B=pn(g,A,Ke),D=oA(A),P=Ne,o=[],e=[],n=[],t=[];for(let I=0;I<B.height;I++){let Y=B.y+I;o.push(zA(A,{xFrom:B.x-P,xTo:B.x-1,yFrom:Y-1,yTo:Y+1})),e.push(zA(A,{xFrom:B.x+B.width,xTo:B.x+B.width+P-1,yFrom:Y-1,yTo:Y+1}))}for(let I=0;I<B.width;I++){let Y=B.x+I;n.push(zA(A,{xFrom:Y-1,xTo:Y+1,yFrom:B.y-P,yTo:B.y-1})),t.push(zA(A,{xFrom:Y-1,xTo:Y+1,yFrom:B.y+B.height,yTo:B.y+B.height+P-1}))}for(let I=0;I<B.height;I++){let Y=B.height<=1?.5:I/(B.height-1);for(let r=0;r<B.width;r++){let G=B.width<=1?.5:r/(B.width-1),C=dB(o[I],e[I],G),c=dB(n[r],t[r],Y),a=((B.y+I)*D.width+B.x+r)*4;D.data[a]=ng((C[0]+c[0])*.5),D.data[a+1]=ng((C[1]+c[1])*.5),D.data[a+2]=ng((C[2]+c[2])*.5)}}return{imageData:D,expandedPosition:B}}function On({enabled:A=!0,source:g,position:B,baselineSpatialScore:D,borderStd:P}){return A===!0&&typeof g=="string"&&g.includes("preview-anchor")&&B?.width>=24&&B?.width<=je&&D>=qe&&P<=ze}function fn({originalImageData:A,source:g,position:B,originalGradientScore:D,currentSpatialScore:P,currentGradientScore:o,getAlphaMap:e}){if(typeof g!="string"||!g.includes("preview-anchor")||!g.includes("edge-cleanup")||B?.width>Dn||D>Pn||P<on||o>en||typeof e!="function")return null;let n=null,t=[B.width+4,B.width+6,B.width+8].filter(r=>r<=An),I=[-8,-6,-4,-2,0],Y=NA.filter(r=>r<1);for(let r of t){let G=e(r);if(G)for(let C of I)for(let c of I){let a={x:B.x+c,y:B.y+C,width:r,height:r};if(!(a.x<0||a.y<0||a.x+r>A.width||a.y+r>A.height))for(let s of Y){let u=K({imageData:A,alphaMap:G,region:{x:a.x,y:a.y,size:r}}),E=x({imageData:A,alphaMap:G,region:{x:a.x,y:a.y,size:r}}),i=oA(A);gA(i,G,a,{alphaGain:s});let m=K({imageData:i,alphaMap:G,region:{x:a.x,y:a.y,size:r}}),p=x({imageData:i,alphaMap:G,region:{x:a.x,y:a.y,size:r}}),y=Math.abs(P)-Math.abs(m),O=o-p;if(y<gn||O<Bn)continue;let d=S(i,a),l=Math.abs(m)+Math.max(0,p)*.8+d*2;(!n||l<n.cost)&&(n={imageData:i,alphaMap:G,alphaGain:s,position:a,originalSpatialScore:u,originalGradientScore:E,spatialScore:m,gradientScore:p,nearBlackRatio:d,cost:l})}}}return n}function dn({sourceImageData:A,alphaMap:g,position:B,source:D,baselineSpatialScore:P,baselineGradientScore:o,minGradientImprovement:e=fe,maxSpatialDrift:n=de,allowAggressivePresets:t=!1}){let Y=HA({imageData:A,position:B,alphaMap:g}).positiveDeltaLum;if(!mn({source:D,position:B,baselineSpatialScore:P,baselineGradientScore:o,baselinePositiveHalo:Y}))return null;let r=S(A,B),G=Math.min(1,r+rA),C=o<=Me?he:Y>=ag?Te:e,c=t&&o>=He&&Math.abs(P)<=.05?[...OB,...be]:OB,a=null;for(let s of c){let u=wn({sourceImageData:A,alphaMap:g,position:B,...s});if(S(u,B)>G)continue;let i=K({imageData:u,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),m=x({imageData:u,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),p=HA({imageData:u,position:B,alphaMap:g}),y=s.minGradientImprovement??C,O=s.maxSpatialDrift??n,d=s.maxAcceptedSpatial??.22,l=m<=o-y,Q=Math.abs(i)<=Math.abs(P)+O,T=Math.abs(i)<=d,h=p.positiveDeltaLum,H=Y<ag||h<=Y-Se;if(!l||!Q||!T||!H)continue;let f=Math.abs(i)*.6+Math.max(0,m)+h*_e;(!a||f<a.cost)&&(a={imageData:u,spatialScore:i,gradientScore:m,halo:p,cost:f})}return a}function RB(A,g={}){let B=j(),D=g.debugTimings===!0,P=D?{}:null,o=g.adaptiveMode||"auto",e=o!=="never"&&o!=="off",n=oA(A),{alpha48:t,alpha96:I}=g,Y=NA,r=le;if(!t||!I)throw new Error("processWatermarkImageData requires alpha48 and alpha96");let G=qA(n.width,n.height),C=yB({imageData:n,defaultConfig:G,alpha48:t,alpha96:I}),c=C,a=wA(n.width,n.height,c),s=c.logoSize===96?I:t,u="standard",E=null,i=1,m=null,p=null,y=null,O=0,d=0,l=null,Q=null,T=[],h=({stage:J,fromAlphaGain:z,toAlphaGain:L,beforeSpatialScore:iA,beforeGradientScore:YA,afterSpatialScore:lA,afterGradientScore:cg,suppressionGain:rg=null,cost:ig=null})=>{!J||!Number.isFinite(z)||!Number.isFinite(L)||Math.abs(z-L)<1e-4||T.push({stage:J,fromAlphaGain:z,toAlphaGain:L,beforeSpatialScore:Number.isFinite(iA)?iA:null,beforeGradientScore:Number.isFinite(YA)?YA:null,afterSpatialScore:Number.isFinite(lA)?lA:null,afterGradientScore:Number.isFinite(cg)?cg:null,suppressionGain:Number.isFinite(rg)?rg:null,cost:Number.isFinite(ig)?ig:null})},H=j(),f=EB({originalImageData:n,config:c,position:a,alpha48:t,alpha96:I,alpha96Variants:g.alpha96Variants??null,getAlphaMap:g.getAlphaMap,allowAdaptiveSearch:e,allowAutomaticSearch:!1,alphaGainCandidates:Y,alphaPriorityGains:r});if(D&&(P.initialSelectionMs=j()-H),!f.selectedTrial)return D&&(P.totalMs=j()-B),{imageData:n,meta:fB({adaptiveConfidence:f.adaptiveConfidence,originalSpatialScore:f.standardSpatialScore,originalGradientScore:f.standardGradientScore,processedSpatialScore:f.standardSpatialScore,processedGradientScore:f.standardGradientScore,suppressionGain:0,alphaGain:1,source:"skipped",decisionTier:f.decisionTier??"insufficient",applied:!1,skipReason:"no-watermark-detected",selectionDebug:null}),debugTimings:P};a=f.position,s=f.alphaMap,c=f.config,u=f.source,E=f.adaptiveConfidence,p=f.templateWarp,i=f.alphaGain,y=f.decisionTier;let _=f.selectedTrial,b=En(_,a),w=_.imageData,M=_.originalSpatialScore,N=_.originalGradientScore,eA=j(),aA=K({imageData:w,alphaMap:s,region:{x:a.x,y:a.y,size:a.width}}),pA=x({imageData:w,alphaMap:s,region:{x:a.x,y:a.y,size:a.width}}),hA=S(w,a),bB={index:1,beforeSpatialScore:M,beforeGradientScore:N,afterSpatialScore:aA,afterGradientScore:pA,improvement:Math.abs(M)-Math.abs(aA),gradientDelta:pA-N,nearBlackRatio:hA};D&&(P.firstPassMetricsMs=j()-eA);let jB=cn({originalSpatialScore:M,originalGradientScore:N,firstPassSpatialScore:aA,firstPassGradientScore:pA});D&&(P.extraPassMs=0),O=1,d=1,l=jB?"residual-low":"single-pass",Q=[bB];let qB=j(),zB=K({imageData:w,alphaMap:s,region:{x:a.x,y:a.y,size:a.width}}),KB=x({imageData:w,alphaMap:s,region:{x:a.x,y:a.y,size:a.width}});D&&(P.finalMetricsMs=j()-qB);let R=zB,q=KB,AA=M-R,NB=j();if(Gn({originalScore:M,processedScore:R,suppressionGain:AA})){let J=S(w,a),z=Yn({sourceImageData:w,alphaMap:s,position:a,originalSpatialScore:M,processedSpatialScore:R,originalNearBlackRatio:J});if(z){let L=i,iA=R,YA=q,lA=x({imageData:z.imageData,alphaMap:s,region:{x:a.x,y:a.y,size:a.width}});h({stage:"recalibration",fromAlphaGain:L,toAlphaGain:z.alphaGain,beforeSpatialScore:iA,beforeGradientScore:YA,afterSpatialScore:z.processedSpatialScore,afterGradientScore:lA,suppressionGain:z.suppressionGain}),w=z.imageData,i=z.alphaGain,R=z.processedSpatialScore,q=lA,AA=z.suppressionGain,u=u==="adaptive"?"adaptive+gain":`${u}+gain`}}D&&(P.recalibrationMs=j()-NB);let LB=j(),V=Cn({originalImageData:n,alphaMap:s,position:a,currentSpatialScore:R,currentGradientScore:q,currentAlphaGain:i,originalSpatialScore:M,originalNearBlackRatio:S(n,a)});V&&(h({stage:"over-subtraction-recalibration",fromAlphaGain:i,toAlphaGain:V.alphaGain,beforeSpatialScore:R,beforeGradientScore:q,afterSpatialScore:V.spatialScore,afterGradientScore:V.gradientScore,suppressionGain:V.suppressionGain,cost:V.cost}),w=V.imageData,i=V.alphaGain,R=V.spatialScore,q=V.gradientScore,AA=V.suppressionGain,u=u.includes("+gain")?u:`${u}+gain`),D&&(P.overSubtractionRecalibrationMs=j()-LB);let xB=j(),X=sn({originalImageData:n,alphaMap:s,position:a,source:u,currentSpatialScore:R,currentGradientScore:q,currentAlphaGain:i,originalSpatialScore:M,originalGradientScore:N,originalNearBlackRatio:S(n,a)});X&&(h({stage:"dark-catalog-fine-alpha",fromAlphaGain:i,toAlphaGain:X.alphaGain,beforeSpatialScore:R,beforeGradientScore:q,afterSpatialScore:X.spatialScore,afterGradientScore:X.gradientScore,suppressionGain:X.suppressionGain,cost:X.cost}),w=X.imageData,i=X.alphaGain,R=X.spatialScore,q=X.gradientScore,AA=X.suppressionGain,u=u.includes("+fine-alpha")?u:`${u}+fine-alpha`),D&&(P.darkCatalogFineTuneMs=j()-xB);let vB=j(),$=un({originalImageData:n,alphaMap:s,position:a,currentSpatialScore:R,currentGradientScore:q,currentAlphaGain:i,originalSpatialScore:M,originalNearBlackRatio:S(n,a)});$&&(h({stage:"weak-positive-residual-fine-alpha",fromAlphaGain:i,toAlphaGain:$.alphaGain,beforeSpatialScore:R,beforeGradientScore:q,afterSpatialScore:$.spatialScore,afterGradientScore:$.gradientScore,suppressionGain:$.suppressionGain,cost:$.cost}),w=$.imageData,i=$.alphaGain,R=$.spatialScore,q=$.gradientScore,AA=$.suppressionGain,u=u.includes("+fine-alpha")?u:`${u}+fine-alpha`),D&&(P.weakAlphaFineTuneMs=j()-vB);let kB=j(),FB=MA?ln(w,a):0;if(On({enabled:MA,source:u,position:a,baselineSpatialScore:R,borderStd:FB})){let J=yn({imageData:w,position:a}),z=K({imageData:J.imageData,alphaMap:s,region:{x:a.x,y:a.y,size:a.width}}),L=x({imageData:J.imageData,alphaMap:s,region:{x:a.x,y:a.y,size:a.width}}),iA=S(J.imageData,a),YA=S(w,a);Math.abs(z)<=Math.abs(R)&&iA<=YA+rA&&(w=J.imageData,R=z,q=L,AA=M-R,u=`${u}+background-cleanup`)}D&&(P.previewBackgroundCleanupMs=j()-kB);let Ig=0,ZB=()=>{let J=j(),z=dn({sourceImageData:w,alphaMap:s,position:a,source:u,baselineSpatialScore:R,baselineGradientScore:q,allowAggressivePresets:b});return Ig+=j()-J,z?(w=z.imageData,R=z.spatialScore,q=z.gradientScore,AA=M-R,u=`${u}+edge-cleanup`,!0):!1},JB=j();if(MA&&!b&&R<=.3&&q>=we){let J=S(w,a),L=rn({sourceImageData:w,alphaMap:s,position:a,alphaGain:i,originalNearBlackRatio:J,baselineSpatialScore:R,baselineGradientScore:q,baselineShift:p??{dx:0,dy:0,scale:1},minGain:QB,shiftCandidates:MB,scaleCandidates:hB,minGradientImprovement:.04,maxSpatialDrift:.08});L&&(h({stage:"subpixel-outline-refinement",fromAlphaGain:i,toAlphaGain:L.alphaGain,beforeSpatialScore:R,beforeGradientScore:q,afterSpatialScore:L.spatialScore,afterGradientScore:L.gradientScore,cost:L.cost}),w=L.imageData,s=L.alphaMap,i=L.alphaGain,R=L.spatialScore,q=L.gradientScore,AA=M-R,u=`${u}+subpixel`,m=L.shift)}D&&(P.subpixelRefinementMs=j()-JB);let Gg=0;for(;MA&&Gg<Qe&&ZB();)Gg++;let UB=j(),v=MA?fn({originalImageData:n,source:u,position:a,originalGradientScore:N,currentSpatialScore:R,currentGradientScore:q,getAlphaMap:g.getAlphaMap}):null;return v&&(h({stage:"small-preview-refinement",fromAlphaGain:i,toAlphaGain:v.alphaGain,beforeSpatialScore:R,beforeGradientScore:q,afterSpatialScore:v.spatialScore,afterGradientScore:v.gradientScore,suppressionGain:v.suppressionGain,cost:v.cost}),w=v.imageData,s=v.alphaMap,a=v.position,c={logoSize:a.width,marginRight:n.width-a.x-a.width,marginBottom:n.height-a.y-a.height},i=v.alphaGain,M=v.originalSpatialScore,N=v.originalGradientScore,R=v.spatialScore,q=v.gradientScore,AA=M-R,u=`${u}+small-preview-refine`),D&&(P.previewEdgeCleanupMs=Ig,P.smallPreviewRefinementMs=j()-UB,P.totalMs=j()-B),{imageData:w,meta:fB({position:a,config:c,adaptiveConfidence:E,originalSpatialScore:M,originalGradientScore:N,processedSpatialScore:R,processedGradientScore:q,suppressionGain:AA,templateWarp:p,alphaGain:i,passCount:O,attemptedPassCount:d,passStopReason:l,passes:Q,source:u,decisionTier:y,applied:!0,subpixelShift:m,alphaAdjustmentStages:T,selectionDebug:lB({selectedTrial:_,selectionSource:f.source,initialConfig:C,initialPosition:wA(n.width,n.height,C)})}),debugTimings:P}}function Qn(A,g){if(typeof OffscreenCanvas<"u")return new OffscreenCanvas(A,g);if(typeof document<"u"){let B=document.createElement("canvas");return B.width=A,B.height=g,B}throw new Error("Canvas runtime not available")}function Mn(A){let g=A.getContext("2d",{willReadFrequently:!0});if(!g)throw new Error("Failed to get 2D canvas context");return g}var LA=class A{constructor(){this.alphaMaps={}}static async create(){return new A}async getAlphaMap(g){if(g==="96-20260520"){if(this.alphaMaps[g])return this.alphaMaps[g];let D=vA(g);if(!D)throw new Error(`Missing embedded alpha map for size ${g}`);return this.alphaMaps[g]=D,D}if(g!==48&&g!==96){if(this.alphaMaps[g])return this.alphaMaps[g];let D=await this.getAlphaMap(96),P=nA(D,96,g);return this.alphaMaps[g]=P,P}if(this.alphaMaps[g])return this.alphaMaps[g];let B=vA(g);if(!B)throw new Error(`Missing embedded alpha map for size ${g}`);return this.alphaMaps[g]=B,B}async removeWatermarkFromImage(g,B={}){let D=()=>typeof globalThis.performance?.now=="function"?globalThis.performance.now():Date.now(),P=Qn(g.width,g.height),o=Mn(P),e=D();o.drawImage(g,0,0);let n=D()-e,t=D(),I=o.getImageData(0,0,P.width,P.height),Y=D()-t,r=await this.getAlphaMap(48),G=await this.getAlphaMap(96),C=await this.getAlphaMap("96-20260520"),c=D(),a=RB(I,{alpha48:r,alpha96:G,alpha96Variants:{20260520:C},adaptiveMode:B.adaptiveMode,debugTimings:B.debugTimings===!0,getAlphaMap:i=>this.alphaMaps[i]||nA(G,96,i)}),s=D()-c,u=D();o.putImageData(a.imageData,0,0);let E=D()-u;return P.__watermarkMeta=a.meta,P.__watermarkTiming={drawMs:n,getImageDataMs:Y,processWatermarkImageDataMs:s,putImageDataMs:E,processor:a.debugTimings??null},P}getWatermarkInfo(g,B){let D=qA(g,B),P=wA(g,B,D);return{size:D.logoSize,position:P,config:D}}};async function HB(A,g="image/png",{unavailableMessage:B="Canvas blob export API is unavailable",nullBlobMessage:D="Failed to encode image blob"}={}){if(typeof A?.convertToBlob=="function")return await A.convertToBlob({type:g});if(typeof A?.toBlob=="function")return await new Promise((P,o)=>{A.toBlob(e=>{e?P(e):o(new Error(D))},g)});throw new Error(B)}var tg=null;function hn(){return tg||(tg=LA.create()),tg}function Tn(A){return A?{message:A.message||String(A),stack:A.stack||null}:{message:"Unknown error"}}self.addEventListener("message",async A=>{let g=A.data;if(!g||typeof g.type!="string")return;if(g.type==="ping"){self.postMessage({id:g.id,ok:!0,result:{ready:!0}});return}if(g.type!=="process-image")return;let{id:B,inputBuffer:D,mimeType:P,options:o}=g;try{let e=await hn(),n=new Blob([D],{type:P||"image/png"}),t=await createImageBitmap(n),I=await e.removeWatermarkFromImage(t,o||{});typeof t.close=="function"&&t.close();let r=await(await HB(I,"image/png",{nullBlobMessage:"Failed to encode PNG blob"})).arrayBuffer();self.postMessage({id:B,ok:!0,result:{processedBuffer:r,mimeType:"image/png",meta:I.__watermarkMeta||null}},[r])}catch(e){self.postMessage({id:B,ok:!1,error:Tn(e)})}});})();\n' : "";
  var USERSCRIPT_PAGE_PROCESSOR_CODE = true ? '(()=>{async function sg(A,g="image/png",{unavailableMessage:B="Canvas blob export API is unavailable",nullBlobMessage:o="Failed to encode image blob"}={}){if(typeof A?.convertToBlob=="function")return await A.convertToBlob({type:g});if(typeof A?.toBlob=="function")return await new Promise((e,D)=>{A.toBlob(P=>{P?e(P):D(new Error(o))},g)});throw new Error(B)}var to={48:2304,96:9216,"96-20260520":9216},mg={48:"gYAAPIGAgDuBgIA7AAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAIGAgDuBgIA7gYCAOwAAAAAAAAAAgYCAOwAAAADj4uI+4eDgPoGAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA7gYAAPIGAgDuBgIA7gYAAPMHAQDyBgIA7gYCAO4GAgDuBgIA7gYAAPIGAgDvBwEA8gYAAPIGAgDuBgIA7AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAAAAAAAAAAAAAAAAAIGAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAO4WEBD6BgAA/gYAAP4GAAD4AAAAAgYAAPAAAAACBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8wcBAPIGAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAO4GAADyBgAA8gYCAOwAAAAAAAAAAgYAAPIGAgDsAAAAAAAAAAIGAgDsAAAAAgYCAO5GQkD6BgAA/gYAAP5GQkD4AAAAAgYCAOwAAAACBgIA7gYCAO4GAgDuBgAA8gYAAPAAAAACBgAA8wcBAPMHAQDyBgIA7gYCAO4GAADyBgAA8gYAAPMHAQDyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADwAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYCAO4GAgDsAAAAAgYCAO+Hg4D6BgAA/gYAAP/Hw8D4AAAAAgYCAO4GAgDuBgIA7gYAAPIGAgDuBgAA8wcBAPIGAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAADyBgAA8gYAAPIGAgDuBgIA7gYCAO4GAADyBgAA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDuBgIA7AAAAAAAAAACBgIA7AAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAgYAAPoGAAD+BgAA/gYAAP4GAAD+BgAA+AAAAAAAAAACBgIA7gYAAPAAAAACBgAA8gYAAPIGAgDuBgIA7gYCAOwAAAADBwEA8wcBAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7AAAAAIGAADwAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7gYCAOwAAAAAAAAAAgYCAOwAAAAAAAAAAAAAAAAAAAACBgIA7AAAAAAAAAACBgIA7oaCgPoGAAD+BgAA/gYAAP4GAAD/BwMA+AAAAAAAAAACBgIA7AAAAAIGAgDuBgAA8gYAAPAAAAACBgIA7gYCAO4GAgDuBgAA8wcBAPMHAQDzBwEA8gYCAO4GAgDsAAAAAAAAAAIGAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAwcBAPIGAgDuBgIA7gYCAOwAAAAAAAAAAgYCAO4GAgDuBgIA7gYAAPIGAADwAAAAAAAAAAIGAADyJiIg9gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYCAPQAAAACBgIA7AAAAAAAAAAAAAAAAgYCAO4GAADyBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7AAAAAAAAAAAAAAAAAAAAAIGAADwAAAAAgYCAO4GAADyBgIA7gYCAOwAAAAAAAAAAgYCAO8HAQDyBgIA7gYCAO4GAgDsAAAAAgYCAO4GAgDuhoKA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/o6KiPoGAgDuBgAA8AAAAAIGAgDuBgIA7gYCAO8HAQDyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPAAAAAAAAAAAgYCAO4GAADyBgIA7gYAAPIGAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgAA8gYCAO4GAADyBgAA8gYCAO4mIiD2BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD6BgAA8gYCAO4GAADwAAAAAgYCAO4GAADyBgIA7wcBAPIGAADyBgAA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgIA7gYCAO4GAADyBgAA8gYCAOwAAAAAAAAAAgYCAO4GAgDuBgIA7AAAAAIGAADyBgIA7AAAAAIGAgDuBgIA7AAAAAIGAgDsAAAAAgYCAOwAAAACBgIA7gYCAO+Hg4D6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP8HAwD6BgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDvBwEA8wcBAPMHAQDyBgAA8wcBAPIGAADyBgIA7gYCAO4GAADyBgAA8gYAAPIGAgDsAAAAAAAAAAIGAgDuBgAA8AAAAAIGAgDuBgIA7AAAAAAAAAAAAAAAAgYAAPIGAgDuBgIA7gYAAPAAAAACBgIA7gYCAPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4GA+AAAAAAAAAACBgAA8gYAAPMHAQDyBgIA7gYAAPIGAADyBgIA7gYAAPIGAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7AAAAAAAAAACBgIA7AAAAAAAAAACBgIA7gYCAO8HAQDwAAAAAgYCAO4GAADwAAAAAgYAAPAAAAACBgAA8gYCAOwAAAACBgIA9gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/x8PA+wcDAPYGAgDuBgAA8wcBAPIGAADyBgAA8gYAAPIGAADwAAAAAgYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYAAPIGAgDuBgIA7gYCAOwAAAACBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7AAAAAMHAQDyBgAA8gYCAO4GAgD3h4OA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/4eDgPoGAAD2BgIA7gYCAOwAAAACBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAgDuBgAA8gYCAOwAAAACBgIA7AAAAAAAAAACBgIA7AAAAAIGAgDsAAAAAgYCAOwAAAACBgIA7gYCAO4GAgDuBgIA7gYCAO9PS0j6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP8HAwD6BgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAgDuBgAA8gYCAO4GAgDuBgIA7AAAAAAAAAACBgIA7AAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAgYAAPIGAgDuBgIA7o6KiPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+hoKA+gYCAOwAAAACBgIA7gYCAO4GAgDvBwEA8gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYAAPIGAgDuBgIA7AAAAAAAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAIGAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDuhoKA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/oaCgPgAAAACBgIA7gYCAO4GAgDvBwEA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7AAAAAIGAADwAAAAAgYCAO4GAgDsAAAAAAAAAAIGAgDsAAAAAAAAAAAAAAACBgIA7gYAAPcHAwD6BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP9HQ0D6BgIA9gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7wcBAPIGAgDzBwEA8gYAAPAAAAACBgIA7gYCAOwAAAACBgIA7gYCAOwAAAACBgIA7gYCAO4GAgDuBgIA7AAAAAAAAAADBwMA94eDgPoGAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4OA+iYiIPYGAgDyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAgDuBgAA8gYAAPIGAgDuBgIA7gYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAIGAgDsAAAAAAAAAAOHgYD7x8PA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4WEhD6BgIA7gYCAO4GAADzBwEA8gYAAPMHAQDzBwEA8gYCAO4GAgDsAAAAAgYAAPIGAgDsAAAAAgYCAOwAAAAAAAAAAgYAAPIGAgDuBgAA+wcDAPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4OA+gYCAPYGAADzBwEA8gYAAPIGAADyBgAA8gYAAPIGAgDuBgIA7AAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYCAPaOioj6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP6GgoD6BgIA9gYAAPIGAgDuBgAA8gYAAPIGAgDuBgIA7AAAAAIGAgDsAAAAAgYCAO4WEBD7BwMA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/oaCgPoGAAD6BgIA7gYAAPIGAgDuBgIA7AAAAAIGAAD6RkJA+8fDwPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4OA+kZCQPoGAAD6BgIA84eDgPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/j4uI+4eDgPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4OA+gYCAO4GAAD6RkJA+4eDgPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/x8PA+kZCQPoGAAD6BgIA7gYCAO8HAQDwAAAAAgYCAO4GAAD6hoKA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/wcDAPoGAAD6BgAA8gYAAPIGAgDuBgIA7AAAAAIGAgDuBgIA7AAAAAAAAAACBgAA8gYCAPaOioj6BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP6Oioj6JiIg9gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAADyBgIA7gYCAOwAAAAAAAAAAgYCAO4GAADyBgIA94eDgPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/BwMA+gYAAPoGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgD6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/8/LyPuXkZD6BgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDsAAAAAgYCAOwAAAACBgIA7AAAAAAAAAAAAAAAAgYAAPAAAAACBgIA94+LiPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD/h4OA+wcDAPYGAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDsAAAAAgYCAOwAAAACBgIA7AAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYCAPdHQ0D6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP8HAwD6BgAA9gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADyBgIA7gYCAO4GAgDsAAAAAAAAAAAAAAAAAAAAAgYCAO4GAgDuhoKA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/oaCgPsHAQDzBwEA8gYAAPIGAgDuBgAA8gYAAPIGAgDuBgIA7wcBAPMHAQDyBgAA8gYAAPIGAgDsAAAAAgYCAO4GAgDsAAAAAgYCAO4GAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAAAAAACBgIA7gYCAO4GAADyBgIA7oaCgPoGAAD+BgAA/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+hoKA+gYCAO4GAgDyBgIA8gYAAPIGAADyBgAA8gYAAPIGAgDuBgIA7wcBAPMHAQDyBgIA7gYAAPIGAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgAA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYCAO8PCwj6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP9HQ0D6BgAA8gYAAPMHAQDzBwEA8gYCAOwAAAACBgIA7gYAAPIGAADyBgAA8wcBAPMHAQDyBgIA7gYCAO8HAQDzBwEA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAPMHAQDyBgAA8wcBAPIGAADzBwEA8gYCAO4GAgDuBgIA7gYCAO6GgID3j4uI+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/4eDgPoGAgD2BgAA8wcBAPMHAQDzBwEA8gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYCAPMHAQDwAAAAAgYCAO8HAQDzBwEA8gYAAPIGAADyBgAA8gYCAO4GAADyBgAA8AAAAAAAAAACBgAA8wcBAPIGAADzBwEA8gYAAPIGAADwAAAAAgYCAO4GAADzJyMg98fDwPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYCAPQAAAACBgAA8gYAAPAAAAAAAAAAAgYCAO4GAgDuBgAA8wcBAPIGAADyBgIA7AAAAAAAAAACBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYAAPMHAQDyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAADyBgAA8gYAAPIGAADyBgIA7gYCAO4GAADyBgAA84eBgPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgIA+gYCAO4GAgDvBwEA8gYAAPIGAgDsAAAAAgYCAO4GAgDvBwEA8wcBAPIGAgDuBgAA8gYCAOwAAAAAAAAAAAAAAAIGAgDuBgIA7gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7AAAAAIGAgDuBgAA8gYAAPIGAADyBgAA8AAAAAMHAwD6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP+Hg4D6BgIA7gYCAO4GAgDuBgAA8gYAAPAAAAACBgAA8gYCAO4GAgDuBgAA8gYCAO4GAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPMHAQDyBgAA8gYCAO4GAAD6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAgD2BgIA7gYCAOwAAAACBgAA8gYAAPIGAgDuBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPAAAAAAAAAAAgYCAOwAAAACBgAA8gYAAPIGAADyBgIA7gYCAOwAAAAChoKA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/oaCgPoGAgDuBgIA7gYCAO4GAgDuBgAA8wcBAPAAAAACBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPAAAAACBgIA7gYCAO4GAADyBgAA8gYAAPIGAgDuBgIA7AAAAAIGAgDuBgIA9gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYCAPYGAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDsAAAAAw8LCPoKBAT+CgQE/gYAAP4GAAD+hoKA+gYCAO4GAADyBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDsAAAAAgYAAPIGAADyBgIA7AAAAAIGAgDuBgIA7gYAAPMHAQDyBgIA7gYAAPoKBAT+BgAA/gYAAP4GAAD+BgAA+gYCAO4GAADyBgAA8AAAAAIGAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAgDuBgIA7gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYAAPAAAAAAAAAAAgYAAPIGAADyBgIA7gYCAO/Py8j6BgAA/gYAAP+Hg4D6BgIA7gYCAO4GAADzBwEA8gYCAO4GAgDuBgAA8gYAAPAAAAAAAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAgDsAAAAAgYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADyBgIA7gYCAO5OSkj6BgAA/gYAAP5OSkj6BgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYCAO4GAADyBgIA7AAAAAIGAgDvBwEA8wcBAPIGAgDsAAAAAgYCAO4GAgDuBgAA8gYAAPIGAAD6BgAA/gYAAP4WEBD6BgIA7gYCAO4GAADyBgAA8gYAAPIGAADwAAAAAgYCAOwAAAACBgIA7gYAAPIGAADyBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgIA7AAAAAIGAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA7gYCAOwAAAADBwEA8gYAAPIGAgDvh4OA+4eDgPoGAgDuBgIA7gYCAO4GAADyBgAA8gYAAPIGAADyBgIA7AAAAAIGAgDsAAAAAgYAAPIGAADyBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7",96:"gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDwAAAAAwcBAPMHAQDyBgIA8wcBAPIGAADyhoKA8gYAAPIGAADyBgAA8AAAAAIGAADyBgIA7gYCAO4GAgDuBgIA7wcBAPIGAADzBwEA8gYCAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPIGAADwAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPOXkZD7z8vI+4+LiPu3sbD6BgIA7wcBAPAAAAACBgAA8gYCAO4GAADyBgIA8gYCAPIGAADyBgIA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYAAPIGAgDyBgIA8gYCAPIGAADzBwEA8gYCAO8HAQDyBgAA8gYAAPIGAgDuBgAA8wcBAPMHAQDyBgAA8wcBAPMHAQDyBgIA8wcBAPMHAQDyBgIA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8oaCgPIGAgDyBgIA8wcBAPIGAgDyBgAA8wcBAPIGAgDvBwEA8wcBAPIGAgDyBgAA8gYAAPMHAQDzBwEA8gYCAO4GAADyBgIA8wcBAPIGAADyBgAA8gYCAO4GAgDsAAAAAgYCAOwAAAAAAAAAAgYAAPIGAADzBwEA8wcBAPIGAgDvBwEA8wcBAPIGAADzBwEA8oaCgPMHAQDzBwEA8gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAAAAAACBgAA8gYCAPYGAAD+BgAA/goEBP4KBAT+RkBA9gYAAPAAAAACBgIA7gYAAPIGAADyBgAA8wcBAPMHAQDyBgAA8gYAAPIGAADzBwEA8gYCAPMHAQDzBwEA8gYCAO4GAgDuBgAA8gYAAPIGAADyBgIA7gYAAPAAAAACBgAA8AAAAAIGAgDuBgIA7gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYAAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcDAPKGgoDyBgIA8oaCgPIGAgDyhoKA8gYCAOwAAAACBgAA8gYCAO4GAADyBgIA8wcBAPIGAADwAAAAAgYCAO4GAgDvBwEA8gYCAO4GAgDuBgIA7gYCAO4GAADyBgAA8gYCAOwAAAACBgIA7gYCAOwAAAACBgIA7gYCAO4GAgDsAAAAAgYCAO4GAADyBgAA8gYAAPMHAQDzBwEA8gYCAPMHAQDzBwEA8AAAAAIGAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO4GAADyBgAA8paQkPoGAAD+BgAA/goEBP4GAAD/FxEQ+AAAAAAAAAACBgIA7gYAAPIGAgDsAAAAAAAAAAIGAgDuBgIA7gYAAPKGgoDyBgIA8wcBAPIGAgDyBgIA8gYAAPAAAAACBgIA7gYAAPIGAADzBwEA8gYCAPIGAgDyBgAA8wcBAPKGgoDzBwEA8gYAAPIGAADyBgIA8gYCAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYCAPMHAQDyBgAA8gYCAPMHAQDyBgIA8gYCAPMHAQDzBwEA8AAAAAIGAgDuBgIA7gYAAPIGAADyhoKA8gYAAPMHAQDwAAAAAgYCAO4GAADyBgAA8AAAAAAAAAAAAAAAAgYAAPIGAADyBgIA7AAAAAIGAgDsAAAAAgYCAO4GAgDsAAAAAgYCAO4GAADyBgIA7gYCAOwAAAACBgIA7gYCAPMHAQDyBgAA8gYCAPIGAgDuBgAA8AAAAAIGAgDsAAAAAAAAAAAAAAACBgIA7gYAAPIGAADzBwEA8paSkPoGAAD+BgAA/goEBP4KBAT+hoKA+gYCAO4GAgDuBgIA7gYCAO4GAgDsAAAAAAAAAAIGAgDuBgAA8gYCAPIGAgDzBwEA8gYAAPMHAQDyBgIA8gYCAPIGAADyBgAA8wcBAPIGAADzBwEA8gYCAPIGAgDyBgIA8gYCAPMHAQDyBgIA8gYAAPMHAQDyBgIA8oaCgPIGAgDyBgAA8gYCAO8HAQDzBwEA8oaCgPIGAgDzBwEA8gYCAPMHAQDyhoKA8gYCAPMHAQDzBwEA8AAAAAAAAAACBgIA7wcBAPKGgoDyBgIA8gYCAPMHAQDyBgIA7gYAAPIGAgDuBgIA7AAAAAAAAAADBwEA8gYCAO8HAQDzBwEA8AAAAAIGAADyBgIA7gYCAOwAAAACBgAA8AAAAAIGAgDsAAAAAAAAAAAAAAACBgAA8gYCAPMHAQDyBgAA8gYAAPMHAQDyBgAA8gYAAPIGAgDuBgIA8wcBAPAAAAACBgIA7AAAAAIGAgDvBwEA85eTkPoGAAD+BgAA/gYAAP4GAAD/z8vI+gYAAPMHAQDyBgIA7gYAAPMHAQDyBgIA7gYAAPMHAQDzBwEA8gYCAPIGAgDyBgIA8wcBAPIGAgDyBgIA8wcBAPIGAADyBgIA7gYCAO8HAQDyBgIA8oaCgPIGAgDyBgIA8gYCAPIGAgDyBgIA8gYCAPMHAQDzBwEA8wcBAPIGAgDsAAAAAwcBAPIGAADzBwEA8gYCAPMHAQDzBwEA8gYAAPKGgoDyBgIA8oaCgPIGAgDzBwEA8gYCAOwAAAADBwEA8wcBAPMHAQDyBgIA8gYCAPIGAgDzBwEA8gYAAPIGAgDyBgIA8AAAAAIGAgDuBgIA7gYCAO4GAADzBwEA8gYAAPIGAgDsAAAAAgYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7AAAAAIGAgDuBgAA8gYCAPIGAgDyBgIA8gYCAPIGAgDuBgIA8oaCgPIGAADyBgIA8AAAAAIGAADyBgIA8gYAAPIGAADyFhAQ+goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/iYgIPoGAADyBgAA8gYAAPMHAQDzBwEA8gYAAPIGAgDuBgAA8wcBAPIGAgDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAADyBgAA8gYCAO8HAQDzBwEA8wcBAPIGAgDyBgIA8gYCAPKGgoDzBwEA8gYAAPMHAQDyBgIA8gYCAPIGAADyBgIA7wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDzBwEA8gYCAPMHAQDzBwEA8gYCAO4GAADyBgIA7gYCAO4GAgDyBgIA8wcBAPMHAQDyBgIA8wcBAPAAAAACBgIA7AAAAAIGAADyBgAA8gYCAO4GAgDvBwEA8gYCAO4GAgDuBgAA8wcBAPMHAQDzBwEA8wcBAPIGAADwAAAAAgYCAO4GAADzBwEA8gYAAPIGAADyBgAA8wcBAPIGAADyBgIA7gYCAPIGAADyBgIA7gYAAPIGAgDuBgAA8gYAAPIGAADylpKQ+goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/k5KSPoGAADyBgAA8gYAAPIGAADyBgIA8wcBAPIGAADyBgIA7gYAAPIGAADzBwEA8wcBAPKGgoDzBwEA8gYCAPIGAADyBgAA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgAA8gYAAPMHAQDzBwEA8wcBAPIGAADzBwEA8gYAAPMHAQDzBwMA8oaCgPIGAgDyBgIA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8gYCAO8HAQDyBgAA8gYAAPMHAQDzBwEA8gYAAPIGAgDyBgIA8gYAAPIGAADyBgIA7gYAAPMHAQDyBgIA8gYCAO4GAgDsAAAAAgYAAPMHAQDzBwEA8wcBAPIGAgDuBgAA8wcBAPAAAAACBgAA8gYAAPIGAADyBgAA8gYCAO4GAgDvBwEA8gYCAO4GAgDuBgIA7AAAAAIGAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDvj4uI+goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/8/LyPoGAADyBgAA8gYAAPIGAADyBgIA8wcBAPMHAQDyBgIA8wcBAPIGAADzBwEA8gYAAPMHAQDzBwEA8gYCAO4GAADyBgAA8gYAAPIGAADyBgIA7wcBAPIGAgDzBwEA8wcBAPIGAgDyBgAA8gYCAO8HAQDzBwEA8gYAAPMHAQDyBgIA8wcBAPIGAgDzBwEA8oaCgPKGgoDyBgIA8gYCAPIGAgDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAgDuBgAA8gYCAPMHAQDyBgIA7wcBAPIGAADzBwEA8gYAAPIGAADyBgIA8gYCAO4GAgDuBgAA8wcBAPIGAgDyBgIA7gYAAPIGAADyBgAA8gYAAPAAAAACBgAA8gYAAPIGAADzBwEA8gYAAPMHAQDyBgIA8wcBAPIGAADyBgIA7gYCAO4GAgDuBgAA8gYCAO4GAgDzBwEA8wcBAPKmoKD6BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4WEBD7BwEA8gYAAPIGAgDvBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADzBwEA8gYAAPIGAgDuBgIA7gYCAO4GAgDvBwEA8wcBAPIGAADyBgIA8gYAAPIGAgDsAAAAAgYCAO4GAgDuBgIA8wcBAPMHAQDyBgIA8wcBAPIGAADyBgIA8oaCgPIGAgDyBgAA8gYAAPIGAgDyBgIA8oaCgPIGAgDyBgIA8gYCAO8HAQDyBgIA7gYCAOwAAAACBgIA7wcBAPIGAADyBgIA7wcBAPIGAgDuBgAA8gYAAPMHAQDyBgAA8gYAAPIGAgDuBgAA8wcBAPIGAgDyBgAA8wcBAPAAAAACBgIA7AAAAAIGAADyBgAA8gYAAPIGAADyBgAA8gYAAPIGAADzBwEA8wcBAPIGAgDuBgIA7AAAAAIGAgDuBgIA7gYCAO4GAADzBwEA8wcBAPLOysj6CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP8PCwj6BgAA8AAAAAIGAgDvBwEA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgAA8gYAAPMHAQDyBgAA8gYCAO4GAgDsAAAAAgYAAPIGAADzBwEA8gYAAPMHAQDyBgAA8gYCAPAAAAACBgIA7gYAAPIGAADzBwEA8gYCAPIGAgDyBgIA8gYCAPIGAgDyhoKA8gYCAPIGAADyBgIA8wcBAPMHAQDzBwEA8wcDAPIGAgDyBgIA8wcBAPIGAADyBgIA8wcBAPIGAgDuBgIA7gYCAO4GAgDvBwEA8wcBAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYAAPMHAQDzBwEA8gYAAPIGAgDyBgIA7gYCAO4GAgDuBgIA7gYCAO8HAQDyBgAA8gYCAPIGAADyBgAA8gYCAO4GAgDzBwEA8wcBAPIGAgDuBgIA7AAAAAIGAgDsAAAAAgYCAO4GAADyBgIA8iYiIPYGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+JiIg9gYCAO4GAADyBgAA8gYAAPMHAQDyBgIA7gYAAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYCAO8HAQDyBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgAA8gYAAPIGAADyBgIA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYCAPIGAgDzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADzBwEA8wcBAPIGAADzBwEA8wcBAPIGAgDuBgIA7gYCAO4GAgDuBgAA8wcBAPIGAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPMHAQDzBwEA8gYAAPIGAADyBgIA7wcBAPIGAgDsAAAAAgYAAPIGAgDzBwEA8wcBAPIGAADyBgAA8wcBAPMHAQDyBgAA8wcBAPIGAgDuBgAA8gYCAO4GAgDuBgIA7gYCAO4GAADzBwEA8oaCgPoGAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD+FhIQ+gYAAPIGAADyBgIA7AAAAAIGAADyBgIA8wcBAPIGAgDyBgAA8gYAAPIGAADyBgAA8gYCAO4GAADyBgIA7gYCAO8HAQDyBgAA8gYAAPMHAQDwAAAAAgYAAPIGAgDuBgIA8gYCAPIGAgDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDyBgIA7wcBAPIGAgDvBwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDyhoKA8gYCAO4GAgDuBgIA7gYAAPAAAAACBgIA7gYAAPIGAADyBgAA8AAAAAAAAAACBgIA7gYAAPMHAQDwAAAAAgYAAPIGAgDuBgAA8gYCAOwAAAADBwEA8wcBAPMHAQDwAAAAAAAAAAIGAgDvBwEA8gYAAPMHAQDzBwEA8wcBAPIGAADwAAAAAgYCAO4GAADyBgIA7gYAAPAAAAAAAAAAAgYAAPAAAAACJiIg9goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD/z8vI+gYAAPYGAgDuBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYCAOwAAAADBwEA8gYAAPIGAgDuBgAA8gYCAO4GAgDzBwEA8wcBAPIGAADyBgIA7gYAAPIGAgDuBgIA8wcBAPIGAADyBgAA8gYAAPMHAQDzBwEA8gYAAPIGAgDyBgIA8gYCAPMHAQDyBgIA8gYCAPMHAwDzBwEA8wcBAPMHAQDzBwEA8gYCAO4GAADwAAAAAgYAAPIGAgDsAAAAAgYAAPMHAQDyBgAA8gYCAOwAAAACBgAA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYCAO4GAADyBgAA8wcBAPAAAAAAAAAAAgYCAO4GAADzBwEA8gYAAPMHAQDyBgAA8wcBAPMHAQDyBgAA8gYCAO4GAgDuBgIA7AAAAAIGAADyBgIA7gYAAPMHAQDyDgoI+gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/g4KCPoGAADyBgAA8gYAAPIGAgDuBgIA8gYCAPIGAgDyBgAA8gYCAO4GAgDuBgAA8wcBAPIGAgDuBgIA7gYAAPIGAgDzBwEA8gYCAPMHAQDyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAADzBwEA8wcBAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAADyBgIA8gYCAPKGgoDyBgIA8wcBAPMHAQDzBwEA8gYAAPIGAgDuBgIA7gYCAO8HAQDyBgIA8gYCAO4GAgDuBgIA7gYAAPIGAgDuBgAA8wcBAPIGAgDyBgAA8gYCAO4GAADyBgAA8gYAAPIGAgDvBwEA8gYCAPAAAAAAAAAAAgYCAO4GAADzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDwAAAAAgYCAOwAAAACBgIA7AAAAAAAAAACBgIA8gYCAPJGQkD3j4uI+goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+BgAA/8/LyPpGQED2BgAA8oaCgPIGAgDyBgIA8wcBAPIGAADyBgIA8gYCAPIGAADzBwEA8gYAAPIGAgDyBgIA7wcBAPIGAgDyBgIA8gYCAPIGAADyBgAA8gYAAPIGAADzBwEA8wcBAPMHAQDyBgIA8gYCAPMHAQDzBwEA8gYCAPIGAgDyhoKA8gYCAPKGgoDzBwMA8gYCAPIGAADyBgIA8gYCAPMHAQDzBwEA8gYAAPMHAQDyBgAA8gYAAPMHAQDyhoKA8wcBAPIGAgDuBgAA8gYCAO4GAgDsAAAAAgYAAPIGAgDuBgAA8gYCAO8HAQDzBwEA8gYAAPIGAADzBwEA8gYAAPIGAADyBgIA7gYAAPIGAADzBwEA8gYCAO4GAADyBgIA8gYCAPMHAQDyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAADzBwEA8gYCAPKWkpD6CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP4OCAj+BgAA/goEBP4KBAT+CgQE/goEBP4WEhD7BwEA8gYCAO8HAQDyBgIA8gYAAPMHAQDzBwMA8wcBAPIGAADyBgIA7gYCAO4GAADzBwEA8gYCAPMHAQDyBgIA8gYCAPIGAADyBgAA8gYCAO8HAQDzBwEA8wcBAPIGAgDzBwEA8gYCAPMHAQDyBgIA8oaCgPMHAwDzBwEA8gYCAPIGAADyhoKA8wcBAPIGAgDzBwEA8oaCgPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8oaCgPMHAQDyBgAA8gYAAPAAAAACBgIA7gYAAPIGAgDuBgIA8gYCAPMHAQDzBwEA8gYAAPMHAQDyBgIA7gYAAPIGAgDvBwEA8wcBAPIGAADzBwEA8gYAAPIGAgDvBwEA8gYCAPKGgoDyBgAA8wcBAPIGAADzBwEA8gYCAO4GAADzBwEA8kZCQPYKBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP/Py8j6JiIg9wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgAA8gYCAO4GAgDyBgAA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgIA7gYAAPIGAADzBwEA8gYCAPIGAADyBgIA7wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDyBgIA7gYAAPMHAQDzBwEA8wcBAPKGgoDyBgIA8wcBAPIGAgDyBgAA8gYAAPIGAgDuBgIA7gYAAPIGAgDuBgIA8gYCAPIGAgDyBgIA8AAAAAIGAADzBwEA8wcBAPIGAADzBwEA8gYCAO4GAADyBgIA7gYCAO4GAADzBwEA8gYCAOwAAAACBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgAA8paSkPoKBAT+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+zsrI+gYCAPIGAADyBgAA8gYAAPMHAQDzBwEA8gYAAPIGAADyBgAA8gYCAO8HAQDyBgIA8gYCAOwAAAADBwEA8gYCAO4GAgDuBgAA8wcBAPMHAQDyBgIA8gYCAPMHAQDyBgAA8wcBAPIGAADzBwEA8gYCAPMHAQDyBgIA8oaCgPMHAQDzBwEA8wcBAPIGAADzBwEA8gYCAPMHAQDyBgIA8gYAAPMHAQDyBgIA8wcBAPIGAADyBgAA8wcBAPMHAQDyBgIA8gYAAPIGAgDuBgIA7AAAAAIGAADzBwEA8oaCgPIGAgDzBwEA8gYCAO8HAQDyBgIA7gYCAO4GAADzBwEA8gYCAPIGAADyBgIA8gYCAPMHAQDyBgAA8gYCAPIGAgDzBwEA8gYCAPKGgoDyBgIA8gYCAPMHAQDylpCQ+gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4SDAz+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/iYgIPoGAgDuBgIA7gYAAPIGAgDyBgAA8gYCAO4GAADyBgAA8AAAAAIGAADyBgAA8gYAAPIGAADyBgAA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPIGAADyBgAA8gYAAPIGAgDzBwEA8gYAAPMHAQDyBgAA8wcBAPIGAgDyBgAA8gYAAPIGAgDyBgIA8gYAAPIGAgDzBwEA8gYAAPMHAQDyhoKA8oaCgPIGAgDyBgAA8gYCAOwAAAADBwEA8gYCAPIGAgDzBwEA8gYCAO4GAADyBgAA8gYCAO4GAADzBwEA8gYAAPIGAADyBgIA7gYCAPIGAADyBgAA8AAAAAIGAADzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzj4uI+goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/g4ICP4GAAD+CgQE/gYAAP4GAAD+CgQE/4+LiPpGQED3BwEA8wcBAPMHAQDyBgAA8gYAAPIGAgDuBgIA7gYCAO4GAADzBwEA8wcBAPIGAADyBgAA8wcBAPIGAADzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAADyBgAA8wcBAPIGAADzBwEA8oaCgPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDzBwEA8gYAAPIGAgDvBwEA8gYCAO4GAADyBgAA8gYAAPMHAQDyBgIA7gYAAPIGAADyBgAA8wcBAPMHAQDyBgAA8gYAAPMHAQDwAAAAAgYAAPMHAQDyBgIA8wcBAPMHAQDyBgIA8wcBAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYCAO4GAgDvBwEA8gYCAPIWEhD6BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP5OSkj6BgAA8wcBAPMHAQDyBgAA8gYCAPIGAgDuBgIA7gYCAO4GAgDvBwEA8wcBAPIGAADzBwEA8gYAAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAO4GAgDyBgIA8gYCAPIGAADyBgIA8oaCgPIGAgDyBgAA8wcBAPIGAgDuBgAA8gYAAPIGAADyBgAA8oaCgPIGAADyBgAA8gYCAPIGAgDyBgAA8wcBAPIGAADzBwEA8gYCAO4GAADyBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYAAPMHAQDyBgIA7gYAAPIGAgDuBgIA7gYAAPMHAQDzBwEA8gYAAPIGAgDzBwEA8gYAAPIGAADyBgAA8gYCAO4GAgDuBgAA8AAAAAMHAQDyBgIA82djYPYKBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+DggI/goEBP4GAAD+FhAQ+wcBAPMHAQDyBgIA8gYCAPIGAADyBgIA7wcBAPMHAQDzBwEA8gYCAPMHAQDyBgIA8gYCAPMHAQDyBgAA8gYCAPMHAQDzBwEA8wcBAPMHAQDyhoKA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgAA8gYAAPIGAgDyBgIA8gYCAPIGAgDyBgAA8wcBAPMHAQDyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDsAAAAAAAAAAAAAAAChoKA8gYCAPIGAADyBgAA8gYAAPIGAgDvBwEA8wcBAPMHAQDyBgAA8gYCAPMHAQDyBgIA7gYCAO4GAADzBwEA8oaCgPMHAQDwAAAAAgYCAO4GAADyJiIg95eTkPoKBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD/j4uI+sbAwPYGAgDyhoKA8oaCgPMHAQDyBgAA8AAAAAIGAADzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8oaCgPIGAADzBwEA8gYAAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADyBgIA7wcBAPMHAQDwAAAAAAAAAAAAAAACBgIA7AAAAAAAAAAAAAAAAgYCAOwAAAAAAAAAAAAAAAIGAgDvBwEA8gYCAPIGAADyBgIA7gYAAPIGAADyBgAA8wcBAPIGAADzBwEA8gYCAPMHAQDzBwEA8gYAAPIGAADzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAADyjoqI+gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/s7KyPsHAQDzBwEA8gYCAPMHAQDzBwEA8gYAAPIGAADzBwEA8gYCAPIGAADyBgIA8wcBAPKGgoDyBgIA8wcBAPIGAgDyhoKA8oaCgPMHAQDyBgAA8gYCAPMHAQDzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAgDyBgIA8wcBAPIGAADyBgIA7gYAAPMHAQDyBgAA8wcBAPMHAQDwAAAAAAAAAAAAAAACBgIA7wcBAPMHAQDyBgIA7gYAAPIGAgDuBgIA7AAAAAAAAAACBgIA7gYAAPAAAAACBgAA8wcBAPIGAADyBgAA8gYCAO4GAADzBwEA8wcBAPMHAQDyBgIA7gYAAPIGAADyBgAA8wcBAPIGAgDuBgIA8wcBAPIWEhD6CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+DggI/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP+XkZD6BgAA8gYCAO4GAgDyBgIA8gYCAO8HAQDyBgIA8gYAAPMHAQDyBgIA7gYCAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyhoKA8gYAAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADwAAAAAgYAAPIGAgDuBgIA7AAAAAAAAAACBgIA7gYAAPIGAADzBwEA8gYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAgYCAO4GAgDsAAAAAwcBAPMHAQDyBgAA8gYAAPIGAADzBwEA8gYCAPIGAgDyBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8jYwMPoKBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4OCAj+CgQE/gYAAP4GAAD+BgAA+gYCAO4GAgDyBgIA8gYAAPIGAADyBgIA8gYCAO4GAADyhoKA8wcBAPIGAgDyBgIA8gYCAO4GAgDyBgIA8gYCAPIGAgDyBgAA8oaCgPIGAgDzBwEA8gYCAPKGgoDzBwEA8gYCAPIGAgDyBgIA8wcBAPMHAQDyBgIA7wcBAPIGAgDuBgAA8gYCAO4GAADyBgIA7gYCAO4GAADyBgAA8gYAAPMHAQDyBgIA8wcBAPIGAgDsAAAAAgYCAO4GAgDuBgAA8gYCAO4GAADzBwEA8gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8wcBAPIGAADzBwEA8gYAAPIGAgDsAAAAAwcBAPIGAADyJiIg98/LyPoKBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD/x8PA+kZCQPYGAADyBgIA8gYAAPIGAADyBgAA8gYAAPIGAgDuBgAA8gYCAPIGAgDyBgAA8gYAAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAADzBwEA8gYCAO8HAQDzBwEA8gYAAPIGAgDzBwEA8wcBAPKGgoDzBwEA8gYAAPIGAADwAAAAAgYCAO4GAADyBgAA8wcBAPMHAQDyBgAA8gYAAPIGAgDuBgAA8gYAAPIGAgDuBgIA7gYCAO4GAADzBwEA8gYAAPIGAADyBgIA7gYAAPIGAgDvBwEA8wcBAPMHAQDwAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgD3h4OA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/4+LiPomIiD3BwEA8gYCAO4GAgDuBgIA8wcBAPIGAADyBgAA8gYCAO8HAQDyBgIA7gYAAPMHAQDyBgIA8oaCgPMHAQDzBwEA8gYCAPIGAADyBgIA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgAA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADyBgIA7gYCAO4GAADyBgIA8gYAAPMHAQDyBgAA8gYCAPIGAADyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAgDzBwEA8wcBAPIGAADwAAAAAgYCAO8HAQDyBgIA7wcBAPIGAgDsAAAAAgYCAO4GAADzBwEA8kZCQPePi4j6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP+Pi4j6BgIA9gYCAO4GAgDuhoKA8wcBAPIGAADyBgAA8gYAAPMHAQDyBgAA8gYAAPMHAQDyhoKA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAADyBgAA8wcBAPIGAgDyhoKA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAADyBgAA8gYAAPMHAQDyhoKA8wcBAPMHAQDzBwEA8wcBAPIGAgDuBgIA7gYCAO4GAADyBgAA8gYAAPIGAADyBgAA8wcBAPMHAQDwAAAAAgYAAPIGAADyBgAA8gYCAO4GAADyBgIA7gYAAPIGAADyxsDA94+LiPoKBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+DggI/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT/T0tI+gYAAPcHAQDyBgAA8gYCAPIGAgDsAAAAAgYCAO8HAQDyBgAA8gYAAPIGAADyBgIA8wcBAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDuBgIA7gYAAPMHAQDyBgAA8gYCAPMHAQDyBgAA8gYCAO8HAQDwAAAAAgYCAO4GAADyBgAA8gYAAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYCAOwAAAACBgAA8gYCAO4GAgDuBgAA8gYAAPJmYmD3V1NQ+gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/g4ICP4GAAD+BgAA/gYAAP4GAAD+CgQE/g4ICP4KBAT+CgQE/4+LiPqGgoD2BgIA8wcDAPIGAADyBgAA8gYCAO4GAADzBwEA8gYCAPMHAQDyBgIA7gYCAPIGAgDyBgAA8gYAAPIGAADzBwEA8wcBAPIGAgDzBwEA8gYCAPIGAgDyhoKA8oaCgPMHAQDzBwEA8gYCAPIGAgDuBgAA8wcBAPMHAQDyBgAA8gYCAO8HAQDzBwEA8gYAAPIGAgDuBgIA7wcBAPIGAADyBgAA8gYAAPMHAQDyBgAA8gYCAO8HAQDzBwEA8gYCAO8HAQDyBgIA7wcBAPIGAADzBwEA8gYAAPIGAADyBgIA7kZCQPeXk5D6CgQE/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4GAAD+CgQE/gYAAP4KBAT+CgQE/goEBP4OCAj+DggI/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4OCAj+BgAA/gYAAP+Pi4j6JiIg9gYAAPAAAAAAAAAAAwcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgAA8wcBAPIGAgDyBgIA8gYCAPMHAQDyBgIA8gYCAPIGAgDzBwEA8wcBAPIGAADzBwEA8gYCAPMHAQDwAAAAAgYAAPMHAQDzBwEA8gYCAO4GAgDuBgIA7wcBAPIGAADyBgIA7gYAAPIGAgDzBwEA8gYAAPIGAgDuBgIA7gYCAO4GAADzBwEA8gYCAPIGAADyBgAA8gYAAPIGAADyRkJA95eTkPoKBAT+CgQE/g4ICP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD/j4uI+gYCAPYGAgDuBgIA7gYCAO4GAADzBwEA8oaCgPMHAQDzBwEA8wcBAPKGgoDyBgAA8gYAAPMHAQDyBgAA8wcBAPIGAgDyBgAA8wcBAPIGAgDyBgIA8wcBAPIGAgDyBgIA8gYCAPIGAADyBgAA8gYCAPIGAgDyBgIA7AAAAAMHAQDzBwEA8gYCAO4GAgDuBgIA7gYCAPMHAQDyBgAA8wcBAPMHAQDyBgIA8wcBAPIGAgDuBgIA7AAAAAIGAADyBgAA8oaCgPMHAQDyBgIA7gYCAO4mICD7z8vI+gYAAP4KBAT+CgQE/g4ICP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/8fDwPoWEBD6BgIA7gYCAO4GAgDuBgAA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA7gYAAPIGAADzBwEA8gYCAPIGAgDyBgAA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYAAPIGAADzBwEA8wcDAPKGgoDwAAAAAgYAAPMHAQDzBwEA8gYCAO4GAgDuBgAA8gYAAPIGAADyBgAA8wcBAPMHAQDzBwEA8wcBAPIGAgDuBgIA7gYCAO4GAADyBgIA8wcBAPMHAQDyBgIA75eRkPoKBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgIA+gYAAPIGAADzBwEA8wcBAPIGAgDuBgIA8wcBAPIGAADyBgAA8gYCAPIGAgDyBgIA8gYCAPIGAgDyBgIA8gYCAPIGAgDyBgIA8wcBAPMHAQDyBgAA8wcBAPMHAwDyhoKA8gYCAPMHAQDwAAAAAgYCAO4GAgDyBgIA8gYAAPIGAADyBgIA7gYCAPIGAADyBgIA7wcBAPMHAQDyBgAA8wcBAPIGAADyBgIA7gYCAO4GAADyBgAA8wcBAPIGAAD2xsLA+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/goEBP4KBAT+DggI/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/o6KiPpGQkD3BwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDyBgIA8gYCAPIGAgDyBgIA8gYCAPIGAgDzBwEA8wcBAPIGAgDyhoKA8wcBAPMHAQDzBwEA8gYCAPIGAgDyhoKA8gYAAPMHAQDyBgIA7gYCAO4GAgDuBgAA8gYAAPMHAQDyBgIA7gYCAO8HAQDyBgAA8gYAAPMHAQDzBwEA8wcBAPMHAQDyBgAA8AAAAAIGAADzBwEA8iYgIPuHg4D6BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP+Pi4j7R0NA9wcBAPIGAgDuBgIA8gYAAPIGAADyBgIA8wcBAPMHAQDzBwEA8gYAAPIGAADzBwEA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYCAO4GAADyBgIA7gYCAOwAAAACBgAA8wcBAPMHAQDyBgIA7gYAAPIGAgDyhoKA8gYCAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYAAPIGAAD2TkpI+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+DggI/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/hYSEPsHAQDyBgAA8gYCAO4GAADyBgIA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgIA8wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgIA7gYCAPKGgoDzBwEA8gYCAOwAAAADBwEA8gYAAPMHAQDyBgAA8wcBAPMHAQDyBgIA8wcBAPIGAgDzBwEA8gYCAPIGAgDzBwEA8iYgIPuPi4j6BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP+Xk5D6pqCg+gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDzBwEA8wcBAPIGAgDyBgAA8gYAAPIGAADyBgAA8wcBAPIGAgDyBgAA8gYAAPIGAgDuBgAA8gYCAO8HAQDzBwEA8wcBAPMHAQDyhoKA8gYAAPIGAADyBgIA8wcBAPImIiD2zsrI+gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/g4ICP4KBAT+DggI/g4ICP4KBAT+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/paSkPomIiD3BwEA8wcBAPIGAgDzBwEA8gYCAPIGAgDzBwEA8wcBAPIGAgDzBwEA8wcBAPMHAQDyBgAA8wcBAPIGAADzBwEA8wcDAPIGAgDzBwEA8gYCAPIGAgDuBgAA8gYAAPMHAQDyBgAA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA9g4KCPvPy8j6CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4OCAj+CgQE/goEBP4KBAT+lpKQ+kZCQPYGAADyhoKA8gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPIGAgDzBwEA8gYCAPIGAADyBgAA8gYCAPMHAQDyBgAA8wcBAPIGAADyBgAA8kZAQPYWEhD7z8vI+gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+DggI/goEBP4KBAT+CgQE/4+LiPoWEhD6ZmJg9gYCAPKGgoDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDyhoKA8wcBAPMHAQDyBgIA7AAAAAIGAADzBwEA8gYAAPIGAADyBgIA7gYAAPIGAgD2FhIQ+8/LyPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/o6KiPomIiD2BgAA8gYCAPIGAADyBgIA8gYAAPIGAADyBgAA8gYAAPIGAADzBwEA8gYAAPIGAADyBgIA7wcBAPMHAQDyBgIA8gYAAPIGAADyFhAQ+w8LCPoGAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4SDAz+BgAA/g4ICP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+xsLA+paQkPsHAQDzBwEA8gYCAO4GAgDyBgAA8wcBAPMHAQDzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAgDuBgAA+kZCQPvPy8j6BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/g4ICP+Pi4j6joqI+kZAQPoGAgDyBgIA8wcBAPMHAQDyBgIA8wcBAPKGgID3FxEQ+o6KiPvPy8j6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4OCAj+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/g4ICP4OCAj+CgQE/gYAAP4GAAD+CgQE/g4ICP4OCAj+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+DggI/goEBP+Xk5D6lpKQ+rawsPpGQkD2BgAA86ehoPoKBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/g4ICP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD/p6Gg+4+LiPoKBAT+CgQE/goEBP4OCAj+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP4GAAD+CgQE/g4ICP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+DggI/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+DggI/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT/z8vI+8/LyPoKBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT/l5OQ+6ehoPoGAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/g4ICP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/g4ICP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT/t7Gw+wcBAPKmoqD2hoCA+paSkPuPi4j6BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/goEBP/X09D6joqI+xcREPpGQED2BgAA8wcBAPIGAgDzBwEA8wcBAPIGAADyFhAQ+oaCgPuPi4j6BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP/Py8j6VlJQ+iYgIPoGAgDzBwEA8gYAAPIGAgDuBgAA8wcBAPIGAgDyBgAA8gYCAO4GAADyBgIA7gYAAPIGAADylpCQ+tbS0PoGAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+DggI/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT/DwsI+iYgIPoGAgDyhoKA8wcBAPMHAQDyBgIA7gYAAPIGAADyBgIA7gYCAPIGAgDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAADyBgIA8wcBAPIGAgD2joqI+gYAAP4GAAD+BgAA/g4ICP4OCAj+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4OCAj+CgQE/goEBP4KBAT+CgQE/g4ICP4OCAj+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD/z8vI+hYSEPpmYmD3BwEA8wcBAPMHAwDzBwMA8wcBAPMHAQDyBgAA8gYCAPIGAADyBgAA8gYCAPMHAQDzBwEA8wcBAPKGgoDyBgIA8gYCAPMHAQDyBgIA8gYCAPIGAADyBgAA8kZCQPYWEhD7j4uI+goEBP4KBAT+CgQE/gYAAP4KBAT+DggI/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT+CgQE/g4ICP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/8/LyPoOCgj6RkBA9gYAAPIGAADyBgAA8gYCAPIGAgDyhoKA8wcBAPIGAADyBgIA8wcBAPIGAgDuBgAA8gYCAPIGAADzBwEA8gYCAPKGgoDyBgIA8gYAAPMHAQDyhoKA8oaCgPIGAADzBwEA8gYAAPIGAgDyBgIA9o6KiPoKBAT+BgAA/gYAAP4KBAT+DggI/g4ICP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP/X09D6FhIQ+oaAgPYGAgDyBgAA8gYAAPIGAADyBgAA8gYAAPIGAgDyhoKA8gYCAPMHAQDyBgIA8wcBAPIGAADyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgAA8gYCAPIGAgDzBwEA8oaCgPIGAgDyBgAA8gYAAPIGAADwAAAAAgYAAPImIiD2npqY+gYAAP4KBAT+DggI/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/gYAAP4OCAj+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/s7KyPpGQkD2BgIA8wcBAPMHAQDyBgAA8gYCAPIGAgDyBgIA8wcBAPIGAgDyBgIA8gYCAPMHAQDzBwEA8gYAAPMHAQDyBgIA8wcBAPMHAQDyBgAA8wcBAPIGAADyBgAA8wcBAPIGAgDzBwEA8gYCAPIGAgDuBgIA7gYCAO4GAADwAAAAAgYCAO8HAQDzBwEA8oaAgPuHg4D6BgAA/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+DggI/goEBP4KBAT+DggI/goEBP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP+Xk5D6JiAg+gYCAPMHAQDzBwEA8wcBAPIGAgDzBwEA8wcBAPIGAADzBwEA8wcBAPIGAgDyBgIA8wcBAPMHAQDyBgIA7gYAAPMHAQDzBwEA8wcBAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDzBwEA8gYCAPKGgoDyBgIA8wcBAPIGAADyBgIA7gYAAPIGAADyBgAA8AAAAAIGAADyDgoI+gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4KBAT+BgAA/gYAAP4KBAT+DggI/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/lZSUPrGwMD3BwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPKGgoDzBwEA8gYCAO8HAQDyBgIA7gYAAPIGAgDuBgAA8gYCAPIGAgDzBwEA8gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDwAAAAAgYAAPAAAAACBgAA8gYCAO4GAgDsAAAAAwcDAPePi4j6CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/g4ICP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP+Pi4j6JiAg+wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPKGgoDyBgIA8wcBAPMHAQDyBgIA7gYCAO4GAgDuBgIA7wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAADyBgAA8wcBAPIGAADwAAAAAgYCAO8HAQDyBgAA8AAAAAAAAAADBwEA8gYCAO4mIiD2joqI+goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP4GAAD+DggI/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/s7KyPqGgID3BwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPKGgoDyBgIA8wcBAPMHAQDyBgAA8wcBAPIGAADyBgAA8wcBAPIGAgDyBgIA8gYCAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDyBgIA7gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA8gYAAPIGAgDuBgIA8hYSEPoKBAT+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4OCAj+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT/l5GQ+wcBAPMHAQDzBwEA8wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyhoKA8wcBAPIGAADyBgIA7gYAAPIGAgDuBgAA8wcBAPMHAQDzBwEA8gYAAPMHAQDzBwEA8oaCgPIGAgDzBwEA8gYCAPIGAgDzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAgDzBwEA8gYAAPMHAQDyBgIA7wcBAPIGAgDuBgAA8gYAAPImICD7z8vI+goEBP4GAAD+CgQE/goEBP4OCAj+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/8fDwPomICD7BwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPKGgoDyBgIA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPMHAQDzBwEA8gYCAPIGAgDzBwEA8oaCgPIGAgDyBgIA8gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgIA7wcBAPIGAADzBwEA8gYCAPMHAQDyZmJg94+LiPoGAAD+CgQE/goEBP4GAAD+CgQE/gYAAP4KBAT+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD/j4uI+iYiIPcHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8oaCgPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8oaCgPMHAQDzBwEA8wcBAPIGAgDzBwEA8gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYCAO8HAQDzBwEA8wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDyBgIA8kZCQPePi4j6CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/gYAAP4KBAT+BgAA/gYAAP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP+Pi4j6RkJA9gYAAPIGAADzBwEA8gYAAPIGAADzBwEA8wcBAPMHAQDyBgIA8oaCgPMHAQDyBgIA8oaCgPIGAgDyBgIA8oaCgPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPIGAADyBgIA8gYAAPIGAADyBgIA7gYCAPIGAgDyBgAA8wcBAPMHAQDyBgIA8wcBAPIGAgDyhoKA8oaCgPMHAQDyBgIA8wcBAPIGAADzBwEA8gYAAPIGAgDuBgIA8gYCAPIGAgDyBgIA8wcBAPIGAgDyBgIA8gYAAPMHAQDzBwEA8wcBAPJGQkD3j4uI+goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/g4ICP4GAAD+BgAA/gYAAP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP4OCAj+CgQE/g4ICP4OCAj+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/09LSPpGQkD3BwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPMHAQDyBgIA8gYCAPIGAgDyBgIA8gYCAPMHAQDzBwEA8gYAAPIGAgDyBgIA8gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDyBgIA8oaCgPMHAQDyBgIA8wcBAPIGAgDuBgAA8gYAAPMHAQDyBgIA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgIA8gYCAPIGAADyhoCA909LSPoKBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4OCAj+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+CgQE/gYAAP4KBAT/j4uI+sbAwPYGAgDyBgIA7wcBAPMHAQDyBgAA8gYAAPMHAQDwAAAAAgYAAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPIGAADzBwEA8wcBAPIGAgDyhoKA8gYAAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYCAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgIA8gYAAPIGAgDyBgAA8gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDuBgAA8wcBAPMHAQDzBwEA8mZiYPeXk5D6CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/gYAAP4GAAD+CgQE/gYAAP4KBAT+DggI/g4ICP4GAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP+Pi4j6RkJA9gYCAPIGAADzBwEA8gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAADzBwEA8gYCAPMHAQDyBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDyBgIA8wcBAPIGAADzBwEA8gYAAPIGAADyBgAA8wcBAPIGAgDzBwEA8wcBAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAADyBgAA8gYCAO8HAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPMHAQDzBwEA8wcBAPIGAgDyBgIA7wcBAPMHAQDzBwEA8wcBAPJGQkD3j4uI+g4ICP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4KBAT+BgAA/goEBP4KBAT+DggI/goEBP4KBAT+CgQE/gYAAP4GAAD+DggI/4+LiPpGQkD2BgAA8gYAAPIGAgDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADyhoKA8gYCAPMHAQDyBgIA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPMHAQDyBgIA8wcBAPIGAADyBgAA8wcBAPIGAgDyBgIA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYCAPIGAADyBgIA7gYCAO4GAgDuBgAA8gYAAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8oaCgPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDyJiIg98/LyPoKBAT+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP4KBAT/19PQ+kZCQPYGAgDzBwEA8wcBAPMHAQDyBgAA8wcBAPIGAADyBgIA8wcBAPIGAgDzBwEA8gYCAPMHAQDyBgIA8gYAAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPKGgoDyhoKA8oaCgPMHAQDyBgIA8wcBAPIGAgDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDzBwEA8gYCAPIGAADyBgIA8wcBAPIGAADyBgAA8gYAAPMHAQDyBgAA8gYAAPIGAADyBgIA7gYCAO4GAADzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAgDyhoKA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPMHAQDyBgIA7hYQEPoKBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4GAAD+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/goEBP4KBAT+DggI/goEBP4KBAT+CgQE/gYAAP4KBAT+NjAw+oaCgPKGgoDzBwEA8wcBAPMHAQDzBwEA8gYCAO4GAgDyBgAA8wcBAPKGgoDyBgAA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYAAPMHAQDyBgIA7gYAAPIGAgDuBgAA8gYAAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPIGAgDyhoKA8oaCgPMHAQDyBgIA8gYCAPIGAgDyBgAA8wcBAPIGAADyBgAA8gYAAPOXkZD6BgAA/gYAAP4GAAD+CgQE/gYAAP4GAAD+CgQE/goEBP4GAAD+BgAA/gYAAP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4OCgj6BgIA8oaCgPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYAAPKGgoDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAwDyBgAA8wcBAPIGAADzBwEA8gYAAPIGAADyBgAA8gYAAPMHAQDyBgAA8wcBAPMHAQDyhoKA8oaCgPKGgoDyBgIA8gYCAPIGAADzBwEA8wcBAPMHAQDyBgAA8AAAAAIGAADyBgAA8gYCAO8HAQDyzsrI+gYAAP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/gYAAP4KBAT+CgQE/g4ICP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+BgAA/oaCgPoGAgDuBgAA8gYCAO4GAgDzBwEA8wcBAPMHAQDyBgAA8gYCAO4GAADyBgAA8gYCAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYCAPMHAQDzBwEA8gYCAPMHAQDyBgAA8gYCAPIGAADyBgAA8gYCAPIGAgDyBgIA8wcBAPIGAADzBwEA8wcBAPIGAgDuhoKA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYAAPMHAQDwAAAAAwcBAPMHAQDyBgAA8gYCAPIGAgDyhoKA8oaCgPKGgoDyBgIA8wcBAPIGAgDyBgIA8wcBAPMHAQDyBgIA8gYAAPMHAQDyBgIA7gYAAPMHAQDyBgAA94eDgPoGAAD+BgAA/gYAAP4GAAD+CgQE/g4ICP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4GAAD+BgAA/gYAAP4GAAD/j4uI+kZCQPYGAADyBgIA7wcBAPMHAQDyBgIA8oaCgPMHAQDyBgIA7wcBAPIGAgDzBwEA8gYAAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPMHAQDyBgIA8wcBAPIGAgDyBgAA8wcBAPMHAQDyBgIA8wcBAPIGAgDvBwEA8gYAAPIGAADzBwEA8gYCAO4GAADyBgIA7gYCAPMHAQDyBgIA8gYAAPMHAQDzBwEA8wcBAPMHAQDyBgIA7wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgIA8gYCAPIGAADzBwEA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgAA8gYAAPoGAAD+BgAA/gYAAP4KBAT+CgQE/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+BgAA/goEBP4KBAT+BgAA/goEBP4GAAD+BgAA/goEBP4KBAT/R0NA9gYCAPIGAgDzBwEA8gYCAPIGAgDzBwEA8wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAgDyhoKA8gYCAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgAA8gYCAPMHAQDyBgAA8gYAAPMHAQDyBgAA8wcBAPIGAgDyBgAA8gYCAO4GAgDuBgAA8gYCAO4GAADzBwEA8wcBAPIGAgDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAADyBgAA8gYAAPIGAgDzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPJOSkj6BgAA/gYAAP4KBAT+DggI/gYAAP4KBAT+CgQE/goEBP4GAAD+BgAA/goEBP4KBAT+CgQE/goEBP4GAAD+BgAA/gYAAP4GAAD+BgAA/goEBP4WEhD6BgAA8gYCAPIGAgDzBwEA8gYAAPMHAQDyBgIA8wcBAPIGAgDyBgIA8gYCAPIGAgDyBgIA8gYAAPIGAgDyBgIA7gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYAAPIGAADzBwEA8wcBAPIGAADzBwEA8gYAAPIGAgDuBgAA8gYAAPMHAQDyBgIA7wcBAPIGAADzBwEA8wcBAPMHAQDyBgAA8wcBAPIGAADyBgIA8gYAAPMHAQDyBgAA8gYAAPIGAgDyBgAA8wcBAPMHAQDyBgIA8gYCAPMHAQDyBgAA8oaCgPIGAADyBgIA7wcBAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAO5GQED3j4uI+gYAAP4OCAj+CgQE/goEBP4OCAj+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+BgAA/gYAAP4GAAD+CgQE/5eTkPoGAgDzBwEA8oaCgPIGAgDzBwEA8wcBAPMHAQDyhoKA8gYCAPIGAADzBwEA8oaCgPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYAAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAADzBwEA8wcBAPIGAgDyhoKA8wcBAPMHAQDyBgIA8gYAAPIGAgDyBgAA8oaCgPIGAADzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDyBgIA8wcBAPIGAgDzBwEA8gYAAPIGAgDzBwEA8wcBAPMHAQDyBgIA8gYCAPIGAgDzBwEA8gYCAPIGAgDyBgAA8gYAAPIGAADyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDzBwEA8gYAAPIGAADyJiAg+goEBP4KBAT+DggI/goEBP4OCAj+CgQE/g4ICP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+CgQE/qagoPoGAADyBgAA8gYAAPIGAADyBgIA8gYCAPIGAADyBgIA8gYCAO8HAQDyBgAA8wcBAPIGAADyBgAA8gYCAPIGAADyBgIA7gYAAPIGAADyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPMHAQDyBgAA8wcBAPIGAADyBgAA8gYAAPMHAQDyBgIA8wcBAPIGAgDyBgIA7wcBAPKGgoDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPIGAgDvBwEA8gYAAPIGAgDvBwEA8gYCAPKGgoDyBgIA8gYCAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDyBgIA8gYAAPIGAADzBwEA8wcBAPAAAAACBgAA8gYCAO4GAADyBgIA7s7KyPoGAAD+BgAA/gYAAP4GAAD+CgQE/g4ICP4GAAD+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/gYAAP4KBAT+lpKQ+gYCAPMHAQDzBwEA8wcBAPKGgoDyBgIA8gYCAPMHAQDzBwEA8gYCAPMHAQDzBwEA8gYCAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYCAPIGAADyBgAA8gYAAPIGAgDvBwEA8gYCAPMHAQDzBwEA8gYCAPIGAgDzBwEA8gYAAPIGAADyBgAA8wcBAPKGgoDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAgDyBgIA8gYCAPIGAADyBgAA8gYCAO4GAADyBgIA8wcBAPIGAgDyhoKA8gYCAPIGAADzBwEA8gYCAPMHAQDyBgIA8wcBAPIGAADzBwEA8oaCgPIGAgDyBgIA8gYAAPIGAADzBwEA8wcBAPIGAgDzBwEA8gYAAPIGAADyBgAA8iYiIPfHw8D6BgAA/gYAAP4GAAD+BgAA/goEBP4KBAT+CgQE/g4ICP4OCAj+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+JiIg9wcBAPMHAQDzBwEA8gYCAO4GAgDyBgAA8wcBAPMHAQDyhoKA8wcBAPMHAQDyBgAA8gYCAPMHAQDyhoKA8wcBAPIGAADzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDyBgIA8gYCAPIGAgDyBgAA8gYCAO4GAgDvBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAgDyBgIA8gYCAPIGAADzBwEA8gYCAPIGAgDzBwEA8oaCgPMHAQDzBwEA8gYCAPIGAgDzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAgDyBgAA8wcBAPIGAADyBgAA8gYCAO8HAQDzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIOCgj6BgAA/gYAAP4GAAD+BgAA/gYAAP4KBAT+DggI/goEBP4KBAT+CgQE/goEBP4OCAj+CgQE/goEBP6WkpD6BgIA8gYCAPIGAgDzBwEA8wcBAPKGgoDzBwEA8wcBAPIGAADzBwEA8gYAAPMHAQDyBgAA8wcBAPIGAgDuBgAA8gYAAPIGAADzBwEA8wcBAPIGAADzBwEA8oaCgPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDyBgIA8gYCAPIGAADyBgIA8wcBAPIGAgDyBgAA8gYCAPIGAADyBgAA8AAAAAIGAADyBgAA8wcBAPIGAADyBgIA8gYAAPIGAADzBwEA8wcBAPIGAADyBgIA8wcBAPMHAQDzBwEA8wcBAPKGgoDyBgIA8wcBAPIGAgDyBgIA8gYCAPJGQED3z8vI+gYAAP4GAAD+DggI/goEBP4GAAD+CgQE/g4ICP4KBAT+CgQE/goEBP4KBAT+CgQE/4+LiPpmYmD3BwEA8wcBAPKGgoDyBgIA8gYCAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPIGAgDyBgAA8gYAAPKGgoDzBwEA8gYCAPKGgoDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8gYCAPIGAADzBwEA8wcBAPIGAgDzBwEA8gYAAPMHAQDzBwEA8gYAAPMHAQDyBgIA7gYAAPIGAADyBgAA8AAAAAMHAQDzBwEA8wcBAPAAAAACBgAA8gYAAPIGAADyBgAA8gYAAPIGAgDuBgAA8gYAAPMHAQDzBwEA8gYCAPIGAgDyBgIA8gYCAPIGAgDzBwEA8wcBAPIGAADyDgoI+goEBP4KBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/goEBP4KBAT+CgQE/g4KCPsHAQDyhoKA8oaCgPIGAgDzBwEA8gYCAPMHAQDyBgAA8gYAAPMHAQDzBwEA8gYAAPKGgoDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDyBgIA8wcBAPMHAQDyBgIA8wcBAPIGAgDuBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8oaCgPIGAADyBgAA8gYAAPIGAgDuBgIA7gYCAO8HAQDyBgIA7gYCAO4GAADyBgAA8wcBAPMHAQDyBgIA7wcBAPMHAQDyBgIA8gYAAPIGAgDuBgAA8gYAAPMHAQDzBwEA8gYCAPIGAgDyBgIA8oaCgPIGAgDzBwEA8gYCAPIGAADyhoCA98/LyPoKBAT+CgQE/goEBP4GAAD+CgQE/goEBP4KBAT+BgAA/gYAAP4KBAT+CgQE/mZiYPYGAADyBgIA8oaCgPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAADzBwEA8gYCAPIGAgDzBwEA8oaCgPIGAgDvBwEA8gYCAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYCAPIGAgDzBwEA8gYCAPIGAADzBwEA8wcBAPMHAQDyBgIA8gYAAPMHAQDzBwEA8gYCAPIGAADyBgAA8wcBAPMHAQDzBwEA8gYAAPIGAgDzBwEA8wcBAPMHAQDyBgIA8gYAAPIGAADyBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgIA8gYAAPIGAgDuBgIA7wcBAPMHAQDyBgAA8gYAAPMHAQDzBwEA8gYCAPIGAADyBgAA8gYAAPIGAADzBwEA8wcBAPIGAgDyBgIA8gYCAPIGAgDzBwEA8wcBAPIGAADyBgAA8hYSEPoKBAT+BgAA/goEBP4GAAD+CgQE/goEBP4GAAD+CgQE/gYAAP4KBAT+lpKQ+gYCAPIGAgDzBwEA8gYCAPMHAQDzBwEA8gYCAPIGAgDyBgIA8wcBAPIGAADzBwEA8gYAAPIGAgDuBgIA7wcBAPIGAgDuBgAA8gYCAPIGAADyBgAA8gYCAPMHAQDyBgIA8wcBAPIGAgDyBgIA8wcBAPIGAgDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyhoKA8wcBAPMHAQDzBwEA8wcBAPIGAgDuBgAA8gYCAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPIGAgDzBwMA8wcBAPMHAQDzBwEA8AAAAAIGAADzBwEA8AAAAAIGAADyBgIA8gYAAPIGAgDvBwEA8oaCgPIGAgDyBgAA8wcBAPIGAADwAAAAAgYAAPMHAQDyBgAA8gYCAO4GAADzBwEA8wcBAPIGAgDyBgIA8gYCAPIGAgDzBwEA8gYAAPIGAADyBgAA8kZCQPYKBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/goEBP4KBAT+RkJA9wcBAPIGAgDyBgIA8gYCAPKGgoDzBwEA8wcBAPKGgoDzBwEA8wcBAPMHAQDyBgIA7gYCAO4GAADyBgIA8gYAAPIGAADyBgIA7gYCAO4GAgDyBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDyBgIA8wcBAPIGAgDyBgIA8gYCAPMHAQDyBgIA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPMHAQDyBgAA8wcBAPMHAQDyBgAA8gYCAO8HAQDzBwEA8wcBAPMHAQDzBwEA8gYCAO4GAgDvBwEA8gYAAPIGAADyBgAA8gYCAO4GAADzBwEA8wcBAPIGAADyBgAA8wcBAPMHAQDyBgIA7gYCAO8HAQDyBgAA8AAAAAIGAADyBgAA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYAAPMPCwj6BgAA/gYAAP4KBAT+CgQE/goEBP4KBAT+BgAA/goEBP7Oysj6BgIA8wcBAPIGAgDyBgIA8gYCAPIGAgDyBgIA8oaCgPKGgoDyBgIA8gYCAPIGAgDvBwEA8gYAAPMHAQDyBgAA8gYAAPIGAgDvBwEA8gYAAPMHAQDzBwEA8gYAAPMHAQDzBwEA8gYCAPIGAgDyBgAA8wcBAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDuBgAA8wcBAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYAAPIGAADyBgAA8wcBAPIGAgDuBgAA8gYAAPMHAQDyBgIA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAgDuBgAA8gYCAO4GAADzBwEA8gYAAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDyBgIA8gYAAPIGAAD6BgAA/gYAAP4KBAT+CgQE/goEBP4OCAj+BgAA/goEBP6WkJD7BwEA8wcBAPIGAADyBgAA8gYCAPKGgoDyBgIA7wcBAPMHAQDzBwEA8wcBAPKGgoDyBgIA8gYCAO4GAADwAAAAAgYCAO4GAADzBwEA8gYAAPIGAgDwAAAAAgYAAPMHAQDyBgIA8wcBAPMHAQDzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgIA8oaCgPMHAQDyBgAA8gYAAPMHAQDzBwEA8gYAAPIGAgDuBgAA8wcBAPIGAgDuBgAA8gYAAPIGAADyBgAA8gYAAPIGAADzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYAAPIGAADyBgIA8wcBAPIGAgDyBgIA8gYCAPIGAgDzBwEA8wcBAPIGAADyhoKA8wcBAPMHAQDzz8vI+goEBP4KBAT+CgQE/goEBP4OCAj+CgQE/4+LiPoGAgDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDzBwEA8wcBAPKGgoDyBgIA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgAA8gYCAO4GAADzBwEA8wcBAPIGAADyBgAA8wcBAPIGAADzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAADyBgAA8wcBAPIGAADyBgAA8gYAAPIGAgDvBwEA8gYAAPIGAADyBgAA8wcBAPKGgoDyBgAA8gYCAPIGAgDyhoKA8oaCgPIGAgDzBwEA8gYCAPMHAQDzBwEA8gYAAPIGAADyBgAA8wcBAPAAAAADBwEA8wcBAPIGAgDuBgIA7gYAAPIGAgDyBgAA8wcBAPIGAADyBgIA7gYAAPMHAQDyBgIA7gYCAO4GAgDvBwEA8wcBAPMHAQDyBgIA8gYCAPIGAgDzBwEA8oaCgPMHAQDzBwEA8wcBAPIGAADyVlJQ+goEBP4KBAT+CgQE/goEBP4KBAT+CgQE/paSkPoGAgDyBgIA8wcBAPMHAQDyhoKA8gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8gYAAPIGAgDyBgIA8gYAAPIGAADyBgAA8gYCAPIGAADzBwEA8gYAAPIGAgDvBwEA8oaCgPIGAgDyBgIA8gYAAPIGAADzBwEA8gYCAPIGAgDzBwEA8gYCAPIGAgDyBgAA8oaCgPIGAADzBwEA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYCAPIGAgDzBwEA8gYCAPMHAQDzBwEA8gYCAPIGAgDyBgIA8gYCAPMHAQDzBwEA8gYAAPMHAQDyBgIA7gYAAPIGAgDuBgAA8gYAAPIGAADzBwEA8gYAAPIGAADyBgIA8wcBAPIGAADwAAAAAgYAAPIGAADyBgAA8gYAAPIGAADyBgIA7wcBAPIGAgDyBgIA8gYAAPIGAADzBwEA8gYAAPMHAQDzBwEA8wcBAPMHAQDyJiAg+goEBP4KBAT+CgQE/gYAAP4KBAT+BgAA/iYgIPoGAADyBgIA8gYAAPMHAQDyBgIA8wcBAPIGAgDyBgIA8gYCAPIGAgDzBwEA8gYAAPIGAADzBwEA8gYCAO4GAgDuBgIA7gYAAPIGAADyBgAA8gYAAPMHAQDyBgAA8wcBAPIGAADyBgAA8gYCAO4GAADyhoKA8gYCAO4GAgDsAAAAAgYCAO4GAgDuBgIA7gYAAPAAAAACBgAA8gYCAO4GAgDvBwEA8gYCAPIGAADyBgAA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgIA8gYCAPIGAgDyBgIA8gYCAPMHAQDyhoKA8wcBAPIGAgDyBgAA8wcBAPMHAQDyBgAA8AAAAAIGAgDuBgIA8wcBAPAAAAACBgAA8wcBAPIGAgDuBgAA8gYAAPIGAADzBwEA8gYAAPIGAADyBgAA8gYCAO4GAADyBgIA8gYCAO8HAQDyBgAA8wcBAPMHAQDyBgAA8wcBAPMHAQDyBgAA88/LyPoGAAD+CgQE/goEBP4KBAT/j4uI+gYAAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPKGgoDyBgIA8gYCAPIGAgDyBgIA7gYCAO8HAQDyBgAA8gYAAPIGAADyBgIA7gYAAPIGAgDsAAAAAAAAAAMHAQDyBgAA8gYAAPIGAgDuBgAA8gYAAPIGAADyBgAA8wcBAPIGAgDuBgIA7gYAAPMHAQDwAAAAAgYAAPIGAgDuBgIA7gYAAPMHAQDzBwEA8gYAAPMHAQDyBgAA8gYCAPIGAgDzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDyBgAA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgAA8gYAAPKGgoDyBgAA8wcBAPIGAADyBgAA8gYAAPMHAQDyBgAA8gYAAPIGAADyBgIA7wcBAPIGAgDzBwEA8gYAAPAAAAACBgAA8gYAAPMHAQDzBwEA8wcBAPMHAQDyBgIA8wcBAPMHAQDyBgAA8paSkPoKBAT+CgQE/goEBP4KBAT+hoKA+gYAAPMHAQDyhoKA8gYCAPIGAADyBgIA8gYCAPMHAQDyBgIA8oaCgPIGAADyBgAA8gYAAPMHAQDzBwEA8oaCgPIGAgDyBgIA7gYCAPIGAADyBgAA8wcBAPIGAgDyhoKA8wcBAPIGAADyhoKA8gYAAPIGAADyBgIA7gYAAPIGAADyBgAA8gYAAPIGAADyBgAA8gYAAPIGAADzBwEA8gYAAPMHAQDyBgAA8gYAAPIGAADzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAADzBwEA8gYAAPIGAADzBwEA8gYAAPMHAQDyBgIA8gYAAPIGAgDyBgIA8wcBAPMHAQDwAAAAAgYCAO8HAQDyBgAA8gYCAOwAAAACBgAA8gYAAPIGAADyBgAA8gYAAPIGAgDvBwEA8wcBAPMHAQDzBwEA8gYAAPIGAADyBgIA7wcBAPMHAQDzBwEA8gYAAPMHAQDyBgIA8wcBAPMHAQDzBwEA8xcREPoKBAT+CgQE/goEBP4KBAT+pqCg+wcBAPIGAgDyBgIA8wcBAPIGAADzBwEA8gYCAPIGAgDyBgIA8wcBAPMHAQDyBgIA8gYCAPIGAADyBgAA8gYCAPMHAQDyBgIA7wcBAPIGAADyBgAA8wcBAPIGAADzBwEA8wcBAPIGAgDuBgAA8gYCAO4GAADyBgAA8gYAAPIGAgDuBgAA8gYAAPIGAgDuBgAA8gYAAPIGAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDuBgAA8gYAAPMHAQDzBwEA8gYAAPIGAADyBgIA8wcBAPMHAQDzBwEA8wcBAPIGAgDzBwEA8gYCAPMHAQDzBwEA8wcBAPIGAgDzBwEA8wcBAPIGAADzBwEA8gYCAO4GAADzBwEA8gYAAPIGAADzBwEA8wcBAPMHAQDzBwEA8wcBAPMHAQDzBwEA8gYCAPMHAQDzBwEA8wcBAPMHAQDyBgIA8gYCAPMHAQDzBwEA8wcBAPIGAADyBgAA8kZAQPYGAAD+CgQE/goEBP4KBAT+JiIg9gYCAPIGAgDyBgIA8wcBAPIGAgDyBgAA8gYCAPMHAQDyBgAA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgAA8gYAAPIGAADyBgIA7gYAAPMHAQDyBgIA7gYCAO4GAgDsAAAAAgYCAO4GAADyBgAA8wcBAPIGAADyBgAA8gYCAO4GAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAADyBgIA7gYAAPIGAgDyBgIA7gYAAPAAAAACBgAA8wcBAPMHAQDzBwEA8wcBAPIGAADzBwEA8wcBAPIGAgDyBgAA8wcBAPIGAgDzBwEA8wcBAPKGgoDyBgAA8wcBAPIGAADzBwEA8AAAAAIGAADyBgIA7gYAAPMHAQDyBgAA8gYAAPIGAADyBgAA8wcBAPIGAADzBwEA8gYCAPIGAADyBgIA7wcBAPIGAgDyBgIA8gYAAPMHAQDyBgIA8gYCAPMHAQDyBgIA8wcBAPMHAQDyBgAA8wcBAPOXkZD7h4OA+8/LyPunoaD7BwEA8gYCAPIGAgDzBwEA8gYAAPIGAgDvBwEA8wcBAPIGAADyBgIA8wcBAPIGAADyBgIA8wcBAPMHAQDyBgAA8gYAAPIGAADyBgAA8gYAAPIGAgDvBwEA8wcBAPIGAgDuBgAA8gYAAPIGAgDuBgAA8wcBAPIGAgDyBgIA7gYCAO4GAADzBwEA8wcBAPMHAQDzBwEA8wcBAPIGAgDuBgIA7gYCAPMHAQDyBgIA7gYAAPIGAADyBgAA8","96-20260520":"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m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPp2cnD6fnp4+o6KiPqmoqD6pqKg+q6qqPqOioj6Pjo4+7exsPtHQUD6dnBw+6ejoPcHAwD3x8HA9gYAAPcHAQDyBgIA70dBQPamoqD3p6Og9paQkPs3MTD7Z2Fg+6ehoPoOCgj6NjIw+m5qaPqOioj6npqY+p6amPqWkpD6hoKA+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPp2cnD6fnp4+paSkPqWkpD6pqKg+q6qqPqempj6bmpo+jYyMPoWEhD7p6Gg+1dRUPs3MTD6lpCQ+2djYPZGQkD3BwEA9vbw8PtHQUD7x8HA+iYiIPpeWlj6XlpY+lZSUPpeWlj6ZmJg+m5qaPpuamj6dnJw+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+nZycPp2cnD6bmpo+mZiYPpeWlj6XlpY+mZiYPpmYmD6FhIQ+4eBgPsHAQD6pqCg+/fx8Po2MjD6dnJw+sbCwPrm4uD63trY+sbCwPquqqj6npqY+o6KiPp+enj6fnp4+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp+enj6joqI+p6amPquqqj6xsLA+ubi4Prm4uD6xsLA+nZycPomIiD719HQ++fh4PouKij6bmpo+sbCwPrm4uD63trY+sbCwPquqqj6pqKg+o6KiPp+enj6dnJw+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPp2cnD6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6dnJw+nZycPp+enj6joqI+p6amPq2srD6zsrI+t7a2Prm4uD6xsLA+nZycPo2MjD79/Hw+qagoPsXERD7d3Fw+h4aGPpmYmD6ZmJg+lZSUPpeWlj6ZmJg+nZycPpuamj6dnJw+nZycPp2cnD6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPp2cnD6dnJw+nZycPpuamj6bmpo+mZiYPpmYmD6XlpY+l5aWPpeWlj6HhoY+7exsPtXUVD69vDw+wcBAPZGQkD3Z2Ng9paQkPs3MTD7Z2Fg+6ehoPoWEhD6NjIw+m5qaPqWkpD6pqKg+qaioPqWkpD6joqI+n56ePp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6dnJw+oaCgPqOioj6pqKg+p6amPqOioj6bmpo+jYyMPoOCgj7p6Gg+1dRUPsnISD6lpCQ+6ejoPaGgoD3h4GA9gYCAO8HAQDzh4OA88fBwPcnIyD3p6Og9nZwcPtHQUD7t7Gw+j46OPqGgoD6pqKg+qaioPqmoqD6joqI+n56ePp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+oaCgPqWkpD6pqKg+paSkPqGgoD6Pjo4+7exsPtHQUD6dnBw+6ejoPcnIyD3h4GA94eDgPMHAQDyBgIA7AAAAAAAAAACBgIA7AAAAAIGAADyBgIA80dBQPbm4uD3h4OA9oaAgPsnISD7x8HA+jYyMPo+Ojj6RkJA+nZycPp2cnD6hoKA+n56ePp2cnD6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp+enj6hoKA+n56ePp2cnD6dnJw+l5aWPpOSkj6Pjo4+/fx8PtXUVD6hoCA+4eDgPbGwsD3R0FA9oaCgPIGAgDuBgAA8gYAAPAAAAACBgIA7AAAAAIGAgDuBgAA8AAAAAIGAgDuBgAA8wcBAPKGgoDzBwMA80dBQPbm4uD2JiAg+xcREPuHgYD6DgoI+nZycPqempj6vrq4+p6amPqGgoD6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6bmpo+m5qaPpuamj6fnp4+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+n56ePpuamj6bmpo+m5qaPpuamj6bmpo+nZycPqWkpD6pqKg+q6qqPquqqj6lpKQ+k5KSPoGAgD7d3Fw+oaAgPsnIyD3R0FA9wcDAPMHAwDzBwEA8gYAAPAAAAACBgAA8gYAAPAAAAACBgIA7gYCAO4GAADwAAAAAgYCAO4GAADyBgIA7AAAAAAAAAACBgIA7gYCAO8HAQDzh4OA8ubi4PYmICD7JyEg+h4aGPpWUlD6npqY+p6amPp+enj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+n56ePpuamj6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6bmpo+m5qaPpuamj6bmpo+nZycPp+enj6joqI+oaCgPpuamj6VlJQ+7exsPrW0ND6FhAQ+4eBgPaGgoDyBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAIGAADyBgIA7gYAAPIGAADyBgIA7gYCAO4GAADyBgAA8AAAAAIGAgDsAAAAAgYCAO4GAADyBgIA7wcBAPJGQED2JiIg9hYQEPrm4OD7x8HA+jYyMPpeWlj6npqY+paSkPqGgoD6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPqGgoD6joqI+oaCgPpWUlD6NjIw+/fx8Ps3MTD6ZmBg+sbCwPYGAgD2hoCA9AAAAAAAAAAAAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7gYCAO4GAADyBgIA7gYCAOwAAAACBgIA7AAAAAAAAAACBgAA8gYAAPIGAADyBgIA7AAAAAIGAADyBgIA8sbAwPZmYmD2ZmBg+4eBgPpGQkD6vrq4+sbCwPqempj6fnp4+n56ePp2cnD6ZmJg+m5qaPpuamj6dnJw+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+mZiYPpuamj6dnJw+n56ePqmoqD6pqKg+paSkPo2MjD7t7Gw+sbAwPsnIyD2BgIA9oaCgPIGAADyBgAA8AAAAAAAAAAAAAAAAAAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYAAPIGAADwAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPAAAAACBgIA7AAAAAIGAgDuBgIA7AAAAAIGAADyxsDA9+fj4PcXERD6Lioo+lZSUPpeWlj6bmpo+n56ePp+enj6dnJw+m5qaPpuamj6dnJw+nZycPpuamj6fnp4+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6dnJw+nZycPpeWlj6NjIw+/fx8PrW0ND6NjAw+kZCQPYGAADyBgIA7gYAAPAAAAAAAAAAAAAAAAIGAgDuBgIA7AAAAAIGAADyBgAA8AAAAAAAAAAAAAAAAgYCAO4GAgDsAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8AAAAAIGAgDuBgAA8gYCAOwAAAAAAAAAAAAAAAAAAAACBgIA7gYCAOwAAAAAAAAAA4eDgPPHwcD35+Pg9wcBAPvn4eD6VlJQ+oaCgPqempj6lpKQ+n56ePpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6fnp4+o6KiPqempj6joqI+m5qaPoGAgD65uDg+6ejoPdHQUD2RkBA9gYCAPAAAAAAAAAAAgYCAO4GAgDuBgIA7AAAAAAAAAACBgIA7AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACBgIA7AAAAAAAAAAAAAAAAgYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8gYCAOwAAAACBgIA7gYCAO4GAgDuBgIA7gYCAOwAAAAAAAAAAgYCAO4GAgDuBgAA9sbCwPbm4OD6FhIQ+mZiYPqmoqD6npqY+oaCgPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6fnp4+p6amPqmoqD6dnJw+j46OPsnISD7BwMA9gYAAPYGAgDuBgIA7gYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7AAAAAAAAAACBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDuBgIA7AAAAAIGAgDuBgIA7gYAAPIGAADyBgIA7AAAAAIGAADyBgAA8gYCAO4GAgDuBgAA8gYAAPIGAgDsAAAAAgYAAPIGAgDuBgIA7gYCAOwAAAACBgAA8AAAAAAAAAACBgAA8gYCAPImIiD2trCw+4eBgPo2MjD6dnJw+nZycPqOioj6hoKA+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+nZycPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPp2cnD6bmpo+n56ePp+enj6fnp4+n56ePo+Ojj7p6Gg+vbw8PqGgoD3BwEA8AAAAAIGAADyBgAA8AAAAAIGAADwAAAAAAAAAAAAAAAAAAAAAgYAAPIGAgDsAAAAAgYCAOwAAAACBgIA7AAAAAAAAAACBgAA8gYAAPAAAAACBgIA7gYAAPIGAADyBgIA7gYCAO4GAADyBgAA8AAAAAIGAgDuBgIA7gYAAPIGAgDuBgIA7gYCAO4GAADwAAAAAgYCAOwAAAACBgIA7gYCAO4GAgDuBgIA7gYAAPIGAgDyZmJg9jYwMPt3cXD6Pjo4+n56ePquqqj6pqKg+nZycPpuamj6bmpo+nZycPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+m5qaPp+enj6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6bmpo+m5qaPpuamj6fnp4+paSkPqmoqD6hoKA+j46OPt3cXD6NjAw+oaCgPaGgoDwAAAAAAAAAAIGAgDuBgAA8gYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAgYAAPIGAADwAAAAAgYCAOwAAAACBgIA7gYCAOwAAAACBgIA7gYAAPAAAAACBgIA7gYCAO4GAADwAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPAAAAACBgIA7AAAAAIGAgDuBgIA7gYAAPAAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAOwAAAACBgIA8kZAQPYWEBD7V1FQ+iYiIPqWkpD6lpKQ+nZycPp2cnD6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+paSkPqWkpD6Lioo+1dRUPoWEBD6hoCA9gYCAPAAAAAAAAAAAAAAAAAAAAACBgIA7gYCAO4GAgDuBgIA7AAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO4GAADwAAAAAgYCAO4GAgDuBgIA7gYAAPMHAQDyBgIA7gYCAOwAAAACBgIA7AAAAAIGAgDuBgAA8gYAAPIGAgDuBgIA7AAAAAIGAgDsAAAAAgYAAPIGAgDsAAAAAAAAAAAAAAAAAAAAAgYCAOwAAAACBgIA7gYCAO5GQED3h4OA9sbAwPoOCgj6VlJQ+n56ePqWkpD6joqI+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+oaCgPqWkpD6fnp4+l5aWPoWEhD6xsDA+2djYPZGQED2BgIA7AAAAAAAAAACBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7AAAAAAAAAAAAAAAAgYCAOwAAAAAAAAAAgYCAO4GAADwAAAAAgYCAOwAAAACBgIA7gYAAPIGAADwAAAAAgYCAO4GAADyBgAA8AAAAAAAAAACBgAA8gYAAPIGAgDuBgIA7gYCAO4GAADwAAAAAAAAAAIGAADyBgAA8gYCAO4GAgDuBgAA8gYAAPAAAAAAAAAAAgYAAPIGAgDyhoCA9wcDAPcHAQD6FhIQ+oaCgPquqqj6npqY+nZycPpuamj6dnJw+nZycPp2cnD6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+paSkPq+urj6joqI+hYSEPsHAQD7BwMA9oaAgPcHAQDwAAAAAgYAAPIGAADwAAAAAgYCAOwAAAACBgIA7AAAAAAAAAACBgAA8wcBAPAAAAACBgIA7AAAAAIGAgDsAAAAAAAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAgYCAOwAAAAAAAAAAgYAAPIGAADyBgIA7gYCAO4GAADyBgAA8gYCAOwAAAACBgAA8gYAAPIGAgDuBgIA7gYCAO4GAADwAAAAAgYCAO4GAgDuBgAA8gYCAO4GAgDuBgIA7gYAAPIGAgDsAAAAAgYAAPIGAgDsAAAAAgYAAPMHAwD2xsDA+g4KCPqOioj6hoKA+n56ePp+enj6bmpo+m5qaPp2cnD6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6dnJw+m5qaPp2cnD6dnJw+n56ePqOioj6FhIQ+sbAwPsHAwD3BwEA8AAAAAAAAAAAAAAAAgYCAO4GAADwAAAAAgYAAPAAAAACBgIA7gYCAOwAAAACBgAA8gYAAPIGAgDuBgAA8AAAAAIGAADyBgIA7AAAAAIGAgDuBgAA8gYCAO4GAgDsAAAAAgYCAO4GAgDsAAAAAAAAAAIGAgDuBgAA8gYAAPAAAAAAAAAAAgYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7AAAAAAAAAACBgIA7gYCAOwAAAACBgIA7gYCAO4GAADwAAAAAAAAAAIGAgDuBgIA7AAAAAIGAgDuBgIA7gYCAO+Hg4DzBwMA9sbAwPoWEhD6XlpY+paSkPqempj6hoKA+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+n56ePqWkpD6lpKQ+lZSUPoWEhD6xsDA+ubi4PcHAwDwAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAgYCAO4GAgDuBgIA7AAAAAAAAAACBgIA7gYCAOwAAAACBgIA7gYCAO4GAgDsAAAAAgYCAO4GAgDuBgIA7AAAAAAAAAACBgIA7gYAAPAAAAACBgIA7AAAAAIGAgDuBgIA7gYCAOwAAAACBgIA7AAAAAAAAAACBgIA7gYCAOwAAAACBgIA7AAAAAIGAgDuBgIA7gYCAO4GAADyBgIA7gYCAOwAAAAAAAAAAgYCAO4GAADzBwMA8ubi4PcHAQD6FhIQ+paSkPqmoqD6hoKA+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+n56ePqempj6lpKQ+hYSEPsHAQD65uLg94eDgPIGAADwAAAAAAAAAAIGAgDuBgIA7AAAAAAAAAAAAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7AAAAAAAAAACBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDuBgIA7gYCAO4GAgDsAAAAAAAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYAAPIGAgDsAAAAAgYCAO4GAgDuBgAA8AAAAAAAAAACBgAA8gYAAPAAAAACBgIA7AAAAAAAAAAAAAAAAAAAAAIGAgDuBgIA7gYAAPMHAwD2xsDA+i4qKPp2cnD6bmpo+o6KiPqGgoD6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6fnp4+m5qaPpuamj6bmpo+m5qaPp+enj6hoKA+nZycPqGgoD6JiIg+sbAwPrGwsD2BgAA8AAAAAAAAAADBwEA8gYAAPAAAAACBgAA8AAAAAAAAAAAAAAAAAAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAAAAAAIGAgDsAAAAAgYAAPIGAADwAAAAAgYCAOwAAAACBgIA7AAAAAAAAAACBgAA8gYAAPAAAAACBgIA7gYCAO4GAADyBgIA7AAAAAIGAgDuBgAA8gYCAO4GAgDuBgIA7gYCAOwAAAAAAAAAAgYAAPIGAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgIA7gYCAOwAAAACBgIA7gYCAO4GAgDuBgIA7AAAAAIGAADyBgAA8AAAAAKGgID3h4OA92dhYPo2MjD6dnJw+q6qqPqempj6dnJw+mZiYPpuamj6bmpo+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6dnJw+m5qaPpuamj6ZmJg+nZycPqWkpD6pqKg+n56ePpGQkD7V1FQ+2djYPZGQED2BgIA7gYCAOwAAAACBgIA7gYAAPAAAAAAAAAAAAAAAAAAAAACBgAA8AAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAgYCAO4GAADwAAAAAgYCAO4GAADwAAAAAAAAAAAAAAACBgIA7gYCAOwAAAACBgAA8gYAAPAAAAACBgIA7gYCAO4GAgDuBgAA8gYAAPAAAAACBgIA7gYCAO4GAgDuBgAA8gYAAPAAAAACBgIA7AAAAAIGAgDuBgAA8gYCAO4GAgDuBgAA8gYCAO4GAgDsAAAAAgYCAO4GAgDuBgAA8gYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7gYAAPMHAQDyhoCA9hYQEPt3cXD6NjIw+qaioPqempj6dnJw+m5qaPpuamj6dnJw+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+nZycPpuamj6bmpo+nZycPqempj6pqKg+j46OPt3cXD6FhAQ+kZAQPcHAQDyBgIA7gYAAPAAAAAAAAAAAgYCAO4GAgDuBgIA7AAAAAIGAgDsAAAAAAAAAAAAAAACBgIA7gYCAO4GAgDsAAAAAgYCAOwAAAAAAAAAAAAAAAIGAgDuBgIA7gYCAOwAAAAAAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDuBgIA7AAAAAAAAAACBgAA8gYAAPIGAgDuBgAA8AAAAAIGAgDuBgAA8gYCAO4GAgDuBgIA7AAAAAIGAgDsAAAAAgYCAO4GAADyBgIA7gYCAO4GAgDsAAAAAAAAAAAAAAACBgAA8AAAAAAAAAACBgAA8AAAAAAAAAACBgAA8AAAAAIGAgDuBgAA8oaAgPZGQED7p6Gg+n56ePqOioj6dnJw+nZycPp+enj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6dnJw+nZycPpuamj6bmpo+nZycPp2cnD6dnJw+m5qaPqGgoD6bmpo+4eBgPo2MDD6hoCA9gYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7AAAAAAAAAACBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDuBgIA7AAAAAAAAAAAAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7gYCAO4GAADwAAAAAgYCAOwAAAAAAAAAAAAAAAAAAAACBgAA8gYAAPAAAAACBgAA8AAAAAIGAgDsAAAAAAAAAAIGAADyBgAA8gYCAO4GAADwAAAAAAAAAAAAAAAAAAAAAgYAAPIGAADyBgIA7gYCAOwAAAACBgIA7AAAAAAAAAACBgIA7gYCAPKGgoD29vDw+j46OPpuamj6dnJw+oaCgPp+enj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPp2cnD6hoKA+oaCgPpeWlj6HhoY+sbAwPpmYmD3BwEA8AAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYAAPIGAADwAAAAAgYCAOwAAAAAAAAAAAAAAAAAAAACBgAA8gYAAPAAAAACBgIA7AAAAAAAAAAAAAAAAAAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7AAAAAAAAAACBgAA8gYAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAgYCAO4GAADyBgIA7gYCAO4GAADwAAAAAgYCAO4GAgDuBgIA7gYCAOwAAAACBgIA7gYCAO4GAgDyhoKA9zcxMPoOCgj6XlpY+paSkPqOioj6dnJw+m5qaPpuamj6bmpo+nZycPpuamj6bmpo+nZycPp2cnD6bmpo+m5qaPpuamj6bmpo+m5qaPqGgoD6rqqo+mZiYPv38fD69vDw+kZCQPYGAgDwAAAAAAAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAgYCAO4GAgDsAAAAAgYAAPMHAQDwAAAAAgYCAOwAAAACBgIA7gYCAOwAAAACBgIA7gYAAPAAAAACBgIA7gYCAO4GAgDsAAAAAAAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAgYCAO4GAADwAAAAAAAAAAIGAgDuBgIA7gYCAOwAAAACBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYCAO4GAADyBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDsAAAAAgYAAPAAAAACBgIA7gYAAPIGAADwAAAAAgYCAO4GAgDuBgAA8gYCAO4GAgDsAAAAAAAAAAAAAAADBwEA8wcDAPcHAQD6Pjo4+q6qqPqOioj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPqWkpD6xsLA+lZSUPsHAQD6xsLA9wcBAPIGAgDuBgIA7AAAAAAAAAACBgAA8gYCAO4GAgDsAAAAAgYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7AAAAAAAAAACBgIA7gYCAOwAAAAAAAAAAgYCAO4GAgDuBgIA7AAAAAAAAAAAAAAAAgYCAOwAAAACBgIA7gYCAO4GAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDuBgIA7AAAAAAAAAACBgIA7gYAAPIGAADyBgIA7gYCAO4GAADyBgAA8AAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7gYAAPIGAgDsAAAAAgYCAO4GAADyBgAA8gYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7gYAAPeno6D2BgIA+paSkPp+enj6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPqWkpD6vrq4+iYiIPoGAAD6BgAA9AAAAAIGAgDuBgIA7AAAAAAAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAAAAAACBgIA7gYCAOwAAAAAAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7AAAAAAAAAACBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDuBgIA7AAAAAIGAgDsAAAAAAAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAgYCAOwAAAAAAAAAAgYAAPIGAADwAAAAAgYCAOwAAAAAAAAAAAAAAAAAAAACBgAA8gYAAPAAAAACBgIA7gYCAO4GAADwAAAAAgYAAPIGAADzBwEA8AAAAAIGAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO+HgYD29vDw+j46OPpWUlD6fnp4+oaCgPp2cnD6dnJw+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPp+enj6joqI+n56ePpmYmD6RkJA+xcREPtHQUD2BgIA7gYAAPIGAADwAAAAAAAAAAAAAAACBgIA7AAAAAAAAAACBgAA8gYAAPAAAAACBgAA8AAAAAIGAgDsAAAAAAAAAAMHAQDyBgAA8AAAAAIGAgDsAAAAAgYCAOwAAAAAAAAAAgYAAPIGAADwAAAAAgYCAOwAAAACBgIA7AAAAAAAAAACBgAA8gYAAPAAAAACBgIA7AAAAAAAAAACBgIA7AAAAAIGAADyBgAA8gYCAO4GAgDsAAAAAgYCAO4GAgDsAAAAAgYAAPIGAADyBgIA7gYCAO4GAgDuBgIA7gYCAOwAAAACBgIA7gYAAPIGAgDuBgIA7gYAAPIGAADyBgIA7AAAAAIGAgDuBgAA8gYCAO4GAgDuBgIA7gYAAPAAAAACBgIA7gYAAPKGgID2NjAw+8fBwPo+Ojj6joqI+p6amPp+enj6bmpo+nZycPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPqGgoD6rqqo+p6amPo2MjD7h4GA++fj4PeHg4DwAAAAAgYAAPIGAADwAAAAAAAAAAAAAAACBgIA7gYCAOwAAAACBgIA7gYAAPAAAAACBgIA7AAAAAIGAgDuBgIA7AAAAAIGAgDuBgAA8gYCAO4GAgDsAAAAAgYCAO4GAgDsAAAAAgYAAPIGAADwAAAAAgYCAOwAAAACBgIA7gYCAOwAAAACBgIA7gYAAPIGAgDuBgAA8AAAAAIGAgDsAAAAAgYCAOwAAAACBgIA7gYAAPIGAgDsAAAAAgYAAPIGAgDuBgIA7AAAAAIGAgDsAAAAAgYCAOwAAAACBgIA7wcBAPIGAgDuBgIA7gYCAOwAAAACBgIA7gYAAPMHAQDwAAAAAgYCAOwAAAACBgIA7gYAAPIGAgDsAAAAAAAAAAIGAgDuBgIA7gYCAO4GAgDyZmJg9sbAwPvn4eD6joqI+q6qqPp+enj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6bmpo+m5qaPqGgoD6trKw+o6KiPvHwcD6RkBA+oaAgPYGAgDsAAAAAAAAAAIGAgDuBgIA7AAAAAAAAAACBgIA7gYCAOwAAAAAAAAAAgYCAO4GAgDuBgIA7AAAAAIGAADyBgIA7gYCAOwAAAACBgIA7gYCAO4GAgDsAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDuBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7AAAAAAAAAACBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYCAO4GAgDuBgIA7gYAAPIGAgDsAAAAAgYCAOwAAAAAAAAAAgYAAPIGAADyBgIA7gYCAOwAAAACBgIA7gYAAPMHAQDyBgIA7gYCAO4GAADyBgAA8AAAAAIGAgDuBgIA7AAAAAIGAADyBgAA8AAAAAAAAAACBgAA8ycjIPcnISD6bmpo+q6qqPp+enj6bmpo+m5qaPpuamj6bmpo+m5qaPpuamj6fnp4+nZycPp2cnD6npqY+l5aWPrW0ND6ZmJg9AAAAAIGAgDuBgIA7AAAAAAAAAAAAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7gYCAOwAAAACBgIA7gYCAOwAAAACBgIA7AAAAAIGAgDuBgIA7AAAAAIGAgDuBgIA7AAAAAAAAAAAAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAgYCAOwAAAACBgIA7gYAAPIGAADwAAAAAgYCAOwAAAACBgIA7AAAAAAAAAACBgAA8gYAAPAAAAACBgIA7AAAAAAAAAAAAAAAAAAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYAAPIGAADwAAAAAgYCAOwAAAAAAAAAAAAAAAAAAAACBgAA8gYAAPAAAAACBgIA7AAAAAAAAAAAAAAAA4eBgPaGgID6XlpY+paSkPp2cnD6dnJw+nZycPpuamj6bmpo+nZycPp+enj6fnp4+n56ePpmYmD6dnJw+h4aGPoWEBD7BwEA9gYAAPAAAAACBgIA7AAAAAIGAgDsAAAAAAAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYAAPIGAADwAAAAAgYAAPAAAAACBgIA7AAAAAAAAAACBgAA8gYAAPAAAAACBgIA7AAAAAIGAgDsAAAAAAAAAAIGAADyBgAA8gYCAO4GAADwAAAAAgYAAPAAAAAAAAAAAgYAAPMHAQDwAAAAAgYCAOwAAAACBgIA7gYCAOwAAAACBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDuBgIA7gYCAO4GAADyBgAA8AAAAAIGAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO4GAADwAAAAAgYCAOwAAAACBgIA7gYCAOwAAAACBgAA8gYAAPAAAAAAAAAAAAAAAAIGAgDuBgIA7oaCgPMHAwD3x8HA+kZCQPpeWlj6hoKA+oaCgPp2cnD6bmpo+nZycPp2cnD6joqI+o6KiPpOSkj6DgoI+xcREPoGAgD2hoKA8gYAAPAAAAACBgIA7AAAAAIGAgDuBgIA7AAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAgYCAO4GAgDsAAAAAgYAAPIGAADwAAAAAAAAAAAAAAACBgIA7gYCAO4GAgDuBgAA8gYAAPIGAgDuBgIA7AAAAAIGAgDuBgIA7AAAAAIGAADyBgAA8gYCAO4GAADwAAAAAgYCAO4GAgDsAAAAAAAAAAIGAADyBgIA7gYCAO4GAgDuBgAA8AAAAAIGAgDuBgIA7gYCAO4GAgDuBgIA7AAAAAIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgIA7gYAAPAAAAACBgIA7gYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYCAO4GAgDsAAAAAgYCAO4GAgDuBgIA7AAAAAAAAAAAAAAAAgYAAPPHwcD25uDg+gYCAPpWUlD6lpKQ+paSkPpuamj6bmpo+m5qaPp2cnD6lpKQ+qaioPo+Ojj7h4GA+iYgIPoGAAD2BgAA8gYCAO4GAgDuBgIA7gYCAO4GAADyBgIA7AAAAAAAAAACBgIA7gYCAO4GAgDsAAAAAgYCAO4GAgDuBgIA7AAAAAIGAgDuBgIA7gYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAgYCAO4GAgDuBgIA7AAAAAIGAgDuBgIA7gYAAPAAAAACBgIA7gYCAO4GAgDsAAAAAgYCAO4GAgDuBgIA7AAAAAIGAgDsAAAAAgYCAO4GAADyBgAA8gYCAO4GAgDuBgIA7gYCAOwAAAACBgIA7AAAAAAAAAACBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDuBgAA8gYAAPIGAgDuBgIA7AAAAAAAAAAAAAAAAgYCAO4GAADyBgIA7gYCAO4GAADwAAAAAAAAAAAAAAACBgAA8gYCAOwAAAACBgIA7gYAAPJGQED2FhAQ+3dxcPo+Ojj6rqqo+p6amPp2cnD6bmpo+m5qaPp2cnD6pqKg+q6qqPo2MjD69vDw+ubi4PYGAADyBgIA7gYCAOwAAAACBgIA7gYCAO4GAgDsAAAAAgYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDuBgIA7AAAAAAAAAAAAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDuBgIA7AAAAAAAAAACBgAA8AAAAAAAAAACBgIA7AAAAAIGAADwAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgDsAAAAAAAAAAIGAADzBwEA8gYCAO4GAgDsAAAAAAAAAAAAAAAAAAAAAgYAAPIGAADwAAAAAgYCAO4GAgDuBgIA7AAAAAAAAAACBgAA8gYAAPAAAAACBgIA7AAAAAAAAAAAAAAAAAAAAAIGAADyBgIA7gYCAO4GAgDsAAAAAAAAAAAAAAAAAAAAAgYAAPIGAADwAAAAAgYCAOwAAAADR0FA9nZwcPvn4eD6pqKg+qaioPpuamj6dnJw+nZycPp2cnD6pqKg+p6amPvX0dD6VlBQ+4eDgPIGAgDuBgIA7gYCAOwAAAAAAAAAAgYAAPIGAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACBgAA8gYAAPAAAAACBgIA7AAAAAAAAAACBgIA7AAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAwcBAPIGAADwAAAAAgYCAOwAAAAAAAAAAAAAAAAAAAACBgAA8gYAAPAAAAACBgIA7AAAAAIGAgDuBgIA7AAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAgYCAO4GAgDsAAAAAgYAAPIGAADyBgIA7gYCAO4GAgDuBgAA8gYCAOwAAAACBgIA7gYAAPAAAAACBgIA7gYCAO4GAgDsAAAAAAAAAAIGAADyBgAA8gYCAO4GAgDsAAAAAgYCAO4GAgDsAAAAAgYAAPIGAADwAAAAAgYCAOwAAAACBgIA8ubi4PdHQUD6joqI+paSkPpuamj6fnp4+n56ePp2cnD6lpKQ+oaCgPtHQUD7BwMA9wcBAPIGAgDuBgAA8gYCAO4GAgDsAAAAAgYAAPIGAADwAAAAAgYCAOwAAAACBgIA7gYCAOwAAAACBgIA7gYAAPAAAAAAAAAAAAAAAAIGAgDuBgIA7AAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7gYAAPIGAADwAAAAAgYCAOwAAAACBgIA7AAAAAAAAAACBgAA8gYAAPIGAgDuBgIA7AAAAAAAAAAAAAAAAAAAAAAAAAACBgIA7gYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7AAAAAIGAgDuBgIA7gYCAO4GAgDuBgAA8AAAAAAAAAACBgIA7gYCAO4GAADyBgIA7AAAAAIGAADwAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7AAAAAIGAgDuBgIA7gYCAOwAAAACBgIA70dBQPaGgID6RkJA+nZycPpmYmD6joqI+o6KiPp2cnD6bmpo+j46OPqGgID7BwEA9gYCAO4GAgDuBgIA7gYAAPAAAAACBgIA7AAAAAIGAgDuBgIA7gYCAOwAAAACBgIA7AAAAAAAAAACBgIA7gYCAO4GAgDuBgIA7AAAAAIGAgDsAAAAAAAAAAAAAAACBgIA7gYCAO4GAADyBgIA7gYAAPAAAAACBgIA7gYCAO4GAADyBgIA7gYCAOwAAAAAAAAAAAAAAAAAAAACBgAA8gYAAPIGAgDuBgIA7gYCAO4GAgDuBgIA7gYCAOwAAAACBgIA7AAAAAIGAgDuBgIA7AAAAAIGAgDuBgIA7AAAAAIGAgDsAAAAAgYCAO4GAADyBgAA8gYCAO4GAgDuBgAA8AAAAAIGAgDsAAAAAgYAAPIGAADyBgIA7gYCAOwAAAACBgIA7AAAAAIGAgDuBgIA7gYCAO4GAgDuBgIA7AAAAAIGAgDsAAAAAgYCAO4GAgDsAAAAAwcDAPOHg4D3x8HA+j46OPpmYmD6npqY+qaioPpuamj6NjIw+8fBwPuHg4D3BwMA8AAAAAIGAgDuBgAA8gYCAO4GAgDuBgIA7AAAAAAAAAAAAAAAAgYCAO4GAgDsAAAAAgYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7AAAAAAAAAACBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDuBgIA7gYAAPIGAgDuBgIA7AAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7gYCAO4GAgDuBgAA8gYAAPAAAAACBgIA7gYAAPIGAADyBgIA7gYCAOwAAAACBgIA7AAAAAAAAAACBgAA8gYAAPIGAgDuBgIA7AAAAAIGAgDsAAAAAAAAAAIGAADyBgAA8gYCAO4GAADzBwEA8gYAAPAAAAAAAAAAAgYAAPMHAQDyBgIA7gYAAPIGAgDuBgAA8AAAAAIGAgDuBgAA8gYAAPIGAgDuBgIA7gYAAPIGAADwAAAAAAAAAAIGAADyBgIA7wcDAPLm4uD3R0FA+h4aGPpeWlj6rqqo+raysPpmYmD6FhIQ+0dBQPsHAwD3BwMA8AAAAAAAAAACBgAA8wcBAPAAAAACBgIA7AAAAAIGAgDsAAAAAAAAAAIGAADyBgAA8AAAAAIGAgDuBgIA7gYCAOwAAAAAAAAAAgYAAPIGAADyBgIA7gYCAOwAAAACBgIA7AAAAAAAAAACBgAA8gYAAPIGAgDuBgAA8gYCAO4GAgDsAAAAAAAAAAIGAADyBgIA8gYCAO4GAgDsAAAAAgYCAOwAAAAAAAAAAgYCAO4GAADwAAAAAgYCAOwAAAACBgIA7gYCAOwAAAACBgAA8gYAAPIGAgDuBgAA8AAAAAIGAgDuBgIA7gYCAO4GAADyBgAA8AAAAAIGAgDuBgAA8gYAAPIGAgDsAAAAAgYAAPIGAADwAAAAAgYCAO4GAADzBwEA8gYCAOwAAAACBgIA7gYAAPAAAAACBgIA7gYCAO4GAADyBgIA7AAAAAIGAADyBgIA7wcBAPNHQUD2dnBw+6ehoPpWUlD6xsLA+sbCwPpeWlj7p6Gg+nZwcPtHQUD3BwEA8AAAAAAAAAACBgAA8gYAAPAAAAACBgIA7AAAAAIGAgDuBgIA7AAAAAIGAgDuBgAA8AAAAAIGAgDsAAAAAgYCAO4GAgDsAAAAAgYAAPIGAADwAAAAAgYCAOwAAAACBgIA7gYCAOwAAAADBwEA8gYAAPAAAAACBgAA8gYCAO4GAADyBgIA7AAAAAIGAADyBgAA8gYCAO4GAgDsAAAAAgYAAPIGAgDsAAAAAAAAAAIGAgDuBgAA8gYCAOwAAAACBgIA7AAAAAAAAAAAAAAAAgYCAO4GAgDuBgIA7AAAAAIGAgDuBgAA8gYCAO4GAgDsAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDuBgIA7AAAAAIGAgDuBgAA8gYCAO4GAgDsAAAAAgYCAO4GAgDuBgIA7gYCAOwAAAAAAAAAAgYCAOwAAAAAAAAAAAAAAAIGAgDzp6Og92dhYPpeWlj63trY+t7a2PpmYmD7V1FQ+6ejoPYGAgDwAAAAAAAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7AAAAAAAAAAAAAAAAgYCAOwAAAACBgIA7gYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7AAAAAAAAAACBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDvBwEA8gYAAPIGAgDuBgIA7AAAAAIGAgDuBgIA7gYCAO4GAADyBgAA8gYCAO4GAgDuBgIA7gYAAPIGAgDuBgIA7AAAAAAAAAACBgIA7gYCAOwAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7gYCAO4GAgDuBgIA7gYCAO4GAADwAAAAAAAAAAIGAgDuBgIA7gYCAO4GAgDuBgIA7AAAAAAAAAAAAAAAAgYCAO4GAADyBgAA8gYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7gYCAOwAAAACBgIA7gYCAO4GAgDsAAAAAAAAAAIGAgDvJyMg9zcxMPpeWlj65uLg+u7q6PpmYmD7NzEw+wcDAPYGAgDsAAAAAgYCAO4GAgDuBgAA8AAAAAAAAAACBgIA7gYCAOwAAAACBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDuBgIA7AAAAAAAAAAAAAAAAgYCAO4GAgDsAAAAAgYCAO4GAgDuBgAA8gYCAOwAAAACBgIA7AAAAAIGAgDuBgAA8gYCAO4GAADyBgIA7AAAAAIGAgDuBgAA8gYAAPIGAgDuBgIA7AAAAAAAAAACBgIA7AAAAAIGAgDuBgAA8AAAAAIGAADwAAAAAgYCAOwAAAAAAAAAAgYAAPIGAADwAAAAAgYCAO4GAADyBgIA7AAAAAAAAAACBgAA8gYCAO4GAgDuBgIA7AAAAAIGAgDsAAAAAAAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAgYAAPAAAAAAAAAAAgYAAPIGAADwAAAAAgYCAOwAAAACBgIA7gYCAOwAAAADx8HA9qagoPoeGhj6xsLA+sbCwPoeGhj6hoCA+4eBgPYGAADyBgAA8AAAAAIGAgDsAAAAAgYCAO4GAgDsAAAAAgYAAPIGAgDsAAAAAgYCAOwAAAAAAAAAAAAAAAAAAAACBgAA8gYAAPIGAgDuBgIA7AAAAAAAAAAAAAAAAAAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAAAAAAAAAAAAAAAAAgYAAPIGAADyBgIA7gYCAO4GAADyBgAA8AAAAAAAAAACBgAA8wcBAPAAAAACBgIA7AAAAAIGAgDuBgIA7AAAAAIGAADzBwEA8AAAAAIGAgDsAAAAAgYCAO4GAgDsAAAAAgYAAPIGAADyBgIA7gYCAO4GAgDuBgAA8gYCAOwAAAACBgAA8gYAAPAAAAACBgIA7AAAAAIGAgDuBgIA7AAAAAIGAADyBgAA8AAAAAIGAgDsAAAAAgYCAO4GAgDsAAAAAgYCAO4GAADwAAAAAgYCAOwAAAACBgIA7gYCAOwAAAACBgAA98fDwPe3sbD6dnJw+m5qaPuHgYD7Z2Ng94eDgPIGAADyBgAA8AAAAAIGAgDsAAAAAgYCAO4GAgDsAAAAAgYAAPIGAADwAAAAAgYCAOwAAAACBgIA7AAAAAAAAAACBgAA8gYAAPAAAAACBgIA7AAAAAIGAgDuBgIA7AAAAAIGAADyBgAA8AAAAAIGAADwAAAAAgYCAO4GAgDuBgIA7gYAAPIGAADwAAAAAgYCAO4GAADyBgIA7gYCAO4GAgDuBgIA7gYAAPAAAAACBgIA7AAAAAAAAAACBgIA7gYCAOwAAAACBgIA7gYCAO4GAgDuBgIA7AAAAAIGAADyBgIA7AAAAAIGAgDuBgIA7gYCAO4GAgDuBgAA8AAAAAAAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7AAAAAAAAAACBgIA7gYAAPIGAgDsAAAAAgYCAO4GAADyBgIA7AAAAAIGAgDuBgIA7gYCAO4GAgDuBgAA8gYCAOwAAAADBwEA8qaioPdXUVD6NjIw+iYiIPsXERD6RkJA9gYCAPAAAAACBgIA7gYCAO4GAgDuBgIA7gYAAPIGAgDsAAAAAAAAAAIGAgDuBgIA7gYAAPAAAAAAAAAAAgYCAOwAAAAAAAAAAgYCAO4GAgDuBgIA7AAAAAAAAAACBgIA7gYCAOwAAAACBgIA7gYCAO4GAADwAAAAAgYCAO4GAgDuBgIA7AAAAAIGAgDuBgIA7gYCAO4GAgDuBgAA8AAAAAIGAgDsAAAAAgYCAO4GAgDuBgIA7AAAAAAAAAACBgIA7gYCAOwAAAAAAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDsAAAAAAAAAAIGAgDsAAAAAgYCAO4GAADyBgAA8gYCAO4GAgDsAAAAAgYAAPAAAAACBgIA7AAAAAAAAAACBgIA7gYCAOwAAAACBgIA7AAAAAIGAgDuBgIA7AAAAAIGAADyBgAA8AAAAAAAAAAAAAAAAgYAAPIGAADyBgIA7gYAAPIGAgDsAAAAA4eBgPb28PD79/Hw++fh4PqWkJD7BwEA9AAAAAAAAAACBgIA7AAAAAIGAgDuBgAA8gYAAPIGAgDuBgIA7AAAAAAAAAAAAAAAAgYAAPAAAAAAAAAAAgYCAO4GAgDsAAAAAAAAAAAAAAACBgIA7AAAAAAAAAACBgIA7gYCAOwAAAACBgIA7gYCAO4GAADwAAAAAgYCAO4GAgDuBgIA7AAAAAIGAgDsAAAAAgYCAO4GAADyBgIA7gYCAO4GAgDsAAAAAgYCAOwAAAACBgIA7"},vA=new Map;function ao(A){if(typeof Buffer<"u")return Uint8Array.from(Buffer.from(A,"base64"));if(typeof atob<"u"){let g=atob(A),B=new Uint8Array(g.length);for(let o=0;o<g.length;o++)B[o]=g.charCodeAt(o);return B}throw new Error("No base64 decoder available in current runtime")}function kA(A){let g=String(A);if(!(g in mg))return null;if(!vA.has(g)){let B=ao(mg[g]),o=to[g],e=new Float32Array(B.buffer,B.byteOffset,o);vA.set(g,new Float32Array(e))}return new Float32Array(vA.get(g))}var Io=.011764705882352941,Go=.002,ro=.99,co=255;function gA(A,g,B,o={}){let{x:e,y:D,width:P,height:n}=B,t=Number.isFinite(o.alphaGain)&&o.alphaGain>0?o.alphaGain:1;for(let I=0;I<n;I++)for(let i=0;i<P;i++){let c=((D+I)*A.width+(e+i))*4,G=I*P+i,C=g[G];if(Math.max(0,C-Io)*t<Go)continue;let a=Math.min(C*t,ro),s=1-a;for(let u=0;u<3;u++){let Y=(A.data[c+u]-a*co)/s;A.data[c+u]=Math.max(0,Math.min(255,Math.round(Y)))}}}var io=Object.freeze({"0.5k":Object.freeze({logoSize:48,marginRight:32,marginBottom:32}),"1k":Object.freeze({logoSize:96,marginRight:64,marginBottom:64}),"2k":Object.freeze({logoSize:96,marginRight:64,marginBottom:64}),"4k":Object.freeze({logoSize:96,marginRight:64,marginBottom:64}),"2k-new-margin":Object.freeze({logoSize:96,marginRight:192,marginBottom:192,alphaVariant:"20260520"})}),Yo=Object.freeze({logoSize:48,marginRight:32,marginBottom:32}),Co=Object.freeze({logoSize:96,marginRight:64,marginBottom:64}),uo=Object.freeze({logoSize:48,marginRight:96,marginBottom:96}),so=Object.freeze({"1408x768":Object.freeze([Object.freeze({logoSize:46,marginRight:32,marginBottom:32,fixedVariant:!0})])});function CA(A,g,B){return B.map(([o,e,D])=>({modelFamily:A,resolutionTier:g,aspectRatio:o,width:e,height:D}))}var Eg=Object.freeze([...CA("gemini-3.x-image","0.5k",[["1:1",512,512],["1:4",256,1024],["1:8",192,1536],["2:3",424,632],["3:2",632,424],["3:4",448,600],["4:1",1024,256],["4:3",600,448],["4:5",464,576],["5:4",576,464],["8:1",1536,192],["9:16",384,688],["16:9",688,384],["21:9",792,168]]),...CA("gemini-3.x-image","1k",[["1:1",1024,1024],["1:4",512,2048],["1:8",384,3072],["2:3",848,1264],["3:2",1264,848],["3:4",896,1200],["4:1",2048,512],["4:3",1200,896],["4:5",928,1152],["5:4",1152,928],["8:1",3072,384],["9:16",768,1376],["16:9",1376,768],["16:9",1408,768],["21:9",1584,672]]),...CA("gemini-3.x-image","2k",[["1:1",2048,2048],["1:4",1024,4096],["1:8",768,6144],["2:3",1696,2528],["3:2",2528,1696],["3:4",1792,2400],["4:1",4096,1024],["4:3",2400,1792],["4:5",1856,2304],["5:4",2304,1856],["8:1",6144,768],["9:16",1536,2752],["16:9",2752,1536],["21:9",3168,1344]]),...CA("gemini-3.x-image","2k-new-margin",[["16:9",2816,1536]]),...CA("gemini-3.x-image","4k",[["1:1",4096,4096],["1:4",2048,8192],["1:8",1536,12288],["2:3",3392,5056],["3:2",5056,3392],["3:4",3584,4800],["4:1",8192,2048],["4:3",4800,3584],["4:5",3712,4608],["5:4",4608,3712],["8:1",12288,1536],["9:16",3072,5504],["16:9",5504,3072],["21:9",6336,2688]]),...CA("gemini-2.5-flash-image","1k",[["1:1",1024,1024],["2:3",832,1248],["3:2",1248,832],["3:4",864,1184],["4:3",1184,864],["4:5",896,1152],["5:4",1152,896],["9:16",768,1344],["16:9",1344,768],["21:9",1536,672]])]),FA=new Map;for(let A of Eg){let g=`${A.width}x${A.height}`;FA.has(g)||FA.set(g,A)}function uA(A){let g=Number(A);if(!Number.isFinite(g))return null;let B=Math.round(g);return B>0?B:null}function mo(A,g,B){return Math.max(g,Math.min(B,A))}function wg(A){return A?.modelFamily==="gemini-3.x-image"&&A.resolutionTier==="1k"?Yo:io[A.resolutionTier]??null}function Eo(A){return A?.modelFamily==="gemini-3.x-image"&&A.resolutionTier==="1k"?[Co]:[]}function wo(A){return`${A.logoSize}:${A.marginRight}:${A.marginBottom}:${A.alphaVariant??"default"}`}function BA(A,g={}){return{config:A,metadata:{family:g.family??"catalog",sourcePriority:g.sourcePriority??9,evidenceGate:g.evidenceGate??"required",modelFamily:g.modelFamily??null,resolutionTier:g.resolutionTier??null,aspectRatio:g.aspectRatio??null,source:g.source??null}}}function pg(A,g,B){if(!A||A.logoSize!==96||A.marginRight===192&&A.marginBottom===192)return null;let o={logoSize:96,marginRight:192,marginBottom:192,alphaVariant:"20260520"},e=g-o.marginRight-o.logoSize,D=B-o.marginBottom-o.logoSize;return e>=0&&D>=0?o:null}function po(A,g,B){return!A||A.logoSize!==96||Math.min(g,B)<1024?null:pg(A,g,B)}function ZA(A,g,B,{allowAnyBase:o=!1}={}){if(!o&&(!A||A.logoSize!==48)||A?.marginRight===96&&A?.marginBottom===96)return null;let e={...uo},D=g-e.marginRight-e.logoSize,P=B-e.marginBottom-e.logoSize;return D>=0&&P>=0?e:null}function aA(A,g){let B=uA(A),o=uA(g);return!B||!o?null:FA.get(`${B}x${o}`)??null}function JA(A,g){let B=aA(A,g);return B?wg(B):null}function lo(A,g){return aA(A,g)!==null}function yo(A,g){let B=uA(A),o=uA(g);if(!B||!o)return[];let e=so[`${B}x${o}`];return Array.isArray(e)?e.map(D=>({...D})):[]}function Oo(A,g){return yo(A,g).map(B=>BA(B,{family:"fixed-size-variant",sourcePriority:5,evidenceGate:"required",source:"known-fixed-size"}))}function lg(A,g,B={}){return yg(A,g,B).map(o=>o.config)}function yg(A,g,{maxRelativeAspectRatioDelta:B=.02,maxScaleMismatchRatio:o=.12,minLogoSize:e=24,maxLogoSize:D=192,limit:P=3}={}){let n=uA(A),t=uA(g);if(!n||!t)return[];let I=JA(n,t);if(I){let r=aA(n,t),a=[BA({...I},{family:"exact-official-current",sourcePriority:0,evidenceGate:"standard",modelFamily:r?.modelFamily??null,resolutionTier:r?.resolutionTier??null,aspectRatio:r?.aspectRatio??null,source:"official-size"})];if(r?.modelFamily==="gemini-3.x-image"&&r.resolutionTier==="1k"){let s=ZA(I,n,t);s&&a.push(BA(s,{family:"known-current-variant",sourcePriority:1,evidenceGate:"required",modelFamily:r.modelFamily,resolutionTier:r.resolutionTier,aspectRatio:r.aspectRatio,source:"202606-large-margin"}))}for(let s of Eo(r))a.push(BA({...s},{family:"exact-official-legacy",sourcePriority:2,evidenceGate:"required",modelFamily:r?.modelFamily??null,resolutionTier:r?.resolutionTier??null,aspectRatio:r?.aspectRatio??null,source:"legacy-96px"}));if(!(r?.modelFamily==="gemini-3.x-image"&&r.resolutionTier==="1k")){let s=pg(I,n,t);s&&a.push(BA(s,{family:"confirmed-exception",sourcePriority:3,evidenceGate:"required",modelFamily:r?.modelFamily??null,resolutionTier:r?.resolutionTier??null,aspectRatio:r?.aspectRatio??null,source:"20260520-2816x1536"}))}return a}let i=n/t,c=Eg.map(r=>{let a=wg(r);if(!a)return null;let s=n/r.width,u=t/r.height,E=(s+u)/2,Y=r.width/r.height,m=Math.abs(i-Y)/Y,p=Math.abs(s-u)/Math.max(s,u);if(m>B||p>o)return null;let y={logoSize:mo(Math.round(a.logoSize*E),e,D),marginRight:Math.max(8,Math.round(a.marginRight*s)),marginBottom:Math.max(8,Math.round(a.marginBottom*u))},O=n-y.marginRight-y.logoSize,d=t-y.marginBottom-y.logoSize;return O<0||d<0?null:{config:y,metadata:{family:"near-official-projected",sourcePriority:4,evidenceGate:"required",modelFamily:r.modelFamily,resolutionTier:r.resolutionTier,aspectRatio:r.aspectRatio,source:`${r.width}x${r.height}`},score:m*100+p*20+Math.abs(Math.log2(Math.max(E,1e-6)))}}).filter(Boolean).sort((r,a)=>r.score-a.score),G=[],C=new Set;for(let r of c){let a=`${r.config.logoSize}:${r.config.marginRight}:${r.config.marginBottom}`;if(!C.has(a)&&(C.add(a),G.push(BA(r.config,r.metadata)),G.length>=P))break}return G}function Og(A,g,B){return UA(A,g,B).map(o=>o.config)}function UA(A,g,B){let o=[];B&&o.push(BA(B,{family:"default-standard",sourcePriority:0,evidenceGate:"standard",source:"default-config"})),o.push(...Oo(A,g)),o.push(...yg(A,g));let e=ZA(B,A,g);if(e&&o.push(BA(e,{family:"known-current-variant",sourcePriority:1,evidenceGate:"required",source:"default-large-margin"})),!lo(A,g)){let n=po(B,A,g);n&&o.push(BA(n,{family:"known-new-margin-variant",sourcePriority:2,evidenceGate:"required",source:"unknown-size-new-margin"}));let t=ZA(B,A,g,{allowAnyBase:!0});t&&o.push(BA(t,{family:"known-current-variant",sourcePriority:1,evidenceGate:"required",source:"unknown-size-large-margin"}))}let D=[],P=new Set;for(let n of o){let t=n?.config;if(!t)continue;let I=wo(t);P.has(I)||(P.add(I),D.push(n))}return D}var fo=.35,Qg=1e-8,k=(A,g,B)=>Math.max(g,Math.min(B,A));function fg(A){let g=0;for(let e=0;e<A.length;e++)g+=A[e];let B=g/A.length,o=0;for(let e=0;e<A.length;e++){let D=A[e]-B;o+=D*D}return{mean:B,variance:o/A.length}}function SA(A,g){if(A.length!==g.length||A.length===0)return 0;let B=fg(A),o=fg(g),e=Math.sqrt(B.variance*o.variance)*A.length;if(e<Qg)return 0;let D=0;for(let P=0;P<A.length;P++)D+=(A[P]-B.mean)*(g[P]-o.mean);return D/e}function dg(A,g,B,o,e){let D=new Float32Array(e*e);for(let P=0;P<e;P++){let n=(o+P)*g+B,t=P*e;for(let I=0;I<e;I++)D[t+I]=A[n+I]}return D}function hg(A,g){let{width:B,height:o,data:e}=A,D=g.size??Math.min(g.width,g.height);if(!D||D<=0)return new Float32Array(0);if(g.x<0||g.y<0||g.x+D>B||g.y+D>o)return new Float32Array(0);let P=new Float32Array(D*D);for(let n=0;n<D;n++)for(let t=0;t<D;t++){let I=((g.y+n)*B+(g.x+t))*4;P[n*D+t]=(.2126*e[I]+.7152*e[I+1]+.0722*e[I+2])/255}return P}function Mo(A){let{width:g,height:B,data:o}=A,e=new Float32Array(g*B);for(let D=0;D<e.length;D++){let P=D*4;e[D]=(.2126*o[P]+.7152*o[P+1]+.0722*o[P+2])/255}return e}function RA(A,g,B){let o=new Float32Array(g*B);for(let e=1;e<B-1;e++)for(let D=1;D<g-1;D++){let P=e*g+D,n=-A[P-g-1]-2*A[P-1]-A[P+g-1]+A[P-g+1]+2*A[P+1]+A[P+g+1],t=-A[P-g-1]-2*A[P-g]-A[P-g+1]+A[P+g-1]+2*A[P+g]+A[P+g+1];o[P]=Math.sqrt(n*n+t*t)}return o}function Mg(A,g,B,o,e){let D=0,P=0,n=0;for(let i=0;i<e;i++){let c=(o+i)*g+B;for(let G=0;G<e;G++){let C=A[c+G];D+=C,P+=C*C,n++}}if(n===0)return 0;let t=D/n,I=Math.max(0,P/n-t*t);return Math.sqrt(I)}function Qo(A,g){return RA(A,g,g)}function WA({gray:A,grad:g,width:B,height:o},e,D,P){let{x:n,y:t,size:I}=P;if(n<0||t<0||n+I>B||t+I>o)return null;let i=dg(A,B,n,t,I),c=dg(g,B,n,t,I),G=SA(i,e),C=SA(c,D),r=0;if(t>8){let s=Math.max(0,t-I),u=Math.min(I,t-s);if(u>8){let E=Mg(A,B,n,t,I),Y=Mg(A,B,n,s,u);Y>Qg&&(r=k(1-E/Y,0,1))}}let a=Math.max(0,G)*.5+Math.max(0,C)*.3+r*.2;return{confidence:k(a,0,1),spatialScore:G,gradientScore:C,varianceScore:r}}function ho(A,g){let B=new Set;for(let o=A;o<=g;o+=8)B.add(o);return 48>=A&&48<=g&&B.add(48),96>=A&&96<=g&&B.add(96),[...B].sort((o,e)=>o-e)}function To(A,g,B){return Og(A,g,B)}function VA(A,g,B){if(A.has(B))return A.get(B);let o=B===96?g:nA(g,96,B),e=Qo(o,B),D={alpha:o,grad:e};return A.set(B,D),D}function bA(A,g,{dx:B=0,dy:o=0,scale:e=1}={}){if(g<=0)return new Float32Array(0);if(!Number.isFinite(B)||!Number.isFinite(o)||!Number.isFinite(e)||e<=0)return new Float32Array(0);if(B===0&&o===0&&e===1)return new Float32Array(A);let D=(t,I)=>{let i=Math.floor(t),c=Math.floor(I),G=t-i,C=I-c,r=k(i,0,g-1),a=k(c,0,g-1),s=k(i+1,0,g-1),u=k(c+1,0,g-1),E=A[a*g+r],Y=A[a*g+s],m=A[u*g+r],p=A[u*g+s],y=E+(Y-E)*G,O=m+(p-m)*G;return y+(O-y)*C},P=new Float32Array(g*g),n=(g-1)/2;for(let t=0;t<g;t++)for(let I=0;I<g;I++){let i=(I-n)/e+n+B,c=(t-n)/e+n+o;P[t*g+I]=D(i,c)}return P}function nA(A,g,B){if(B<=0)return new Float32Array(0);if(g===B)return new Float32Array(A);let o=new Float32Array(B*B),e=(g-1)/Math.max(1,B-1);for(let D=0;D<B;D++){let P=D*e,n=Math.floor(P),t=Math.min(g-1,n+1),I=P-n;for(let i=0;i<B;i++){let c=i*e,G=Math.floor(c),C=Math.min(g-1,G+1),r=c-G,a=A[n*g+G],s=A[n*g+C],u=A[t*g+G],E=A[t*g+C],Y=a+(s-a)*r,m=u+(E-u)*r;o[D*B+i]=Y+(m-Y)*I}}return o}function K({imageData:A,alphaMap:g,region:B}){let o=hg(A,B);return o.length===0||o.length!==g.length?0:SA(o,g)}function L({imageData:A,alphaMap:g,region:B}){let o=hg(A,B);if(o.length===0||o.length!==g.length)return 0;let e=B.size??Math.min(B.width,B.height);if(!e||e<=2)return 0;let D=RA(o,e,e),P=RA(g,e,e);return SA(D,P)}function Tg({processedImageData:A,alphaMap:g,position:B,residualThreshold:o=.22,originalImageData:e=null,originalSpatialMismatchThreshold:D=0}){return!!(K({imageData:A,alphaMap:g,region:{x:B.x,y:B.y,size:B.width??B.size}})>=o||e&&K({imageData:e,alphaMap:g,region:{x:B.x,y:B.y,size:B.width??B.size}})<=D)}function _g({imageData:A,alpha96:g,defaultConfig:B,threshold:o=fo}){let{width:e,height:D}=A,P=Mo(A),n=RA(P,e,D),t={gray:P,grad:n,width:e,height:D},I=new Map,c=To(e,D,B).map(l=>{let M=l.logoSize,T={size:M,x:e-l.marginRight-M,y:D-l.marginBottom-M};if(T.x<0||T.y<0||T.x+M>e||T.y+M>D)return null;let h=VA(I,g,M),b=WA(t,h.alpha,h.grad,T);return b?{...T,...b}:null}).filter(Boolean),G=c.reduce((l,M)=>!l||M.confidence>l.confidence?M:l,null);if(G&&G.confidence>=o+.08)return{found:!0,confidence:G.confidence,spatialScore:G.spatialScore,gradientScore:G.gradientScore,varianceScore:G.varianceScore,region:{x:G.x,y:G.y,size:G.size}};let C=B.logoSize,r=k(Math.round(C*.65),24,144),a=k(Math.min(Math.round(C*2.8),Math.floor(Math.min(e,D)*.4)),r,192),s=ho(r,a),u=Math.max(32,Math.round(C*.75)),E=k(B.marginRight-u,8,e-r-1),Y=k(B.marginRight+u,E,e-r-1),m=k(B.marginBottom-u,8,D-r-1),p=k(B.marginBottom+u,m,D-r-1),y=[],O=l=>{y.push(l),y.sort((M,T)=>T.adjustedScore-M.adjustedScore),y.length>5&&(y.length=5)};for(let l of c)O({size:l.size,x:l.x,y:l.y,adjustedScore:l.confidence*Math.min(1,Math.sqrt(l.size/96))});for(let l of s){let M=VA(I,g,l);for(let T=E;T<=Y;T+=8){let h=e-T-l;if(!(h<0))for(let b=m;b<=p;b+=8){let f=D-b-l;if(f<0)continue;let _=WA(t,M.alpha,M.grad,{x:h,y:f,size:l});if(!_)continue;let H=_.confidence*Math.min(1,Math.sqrt(l/96));H<.08||O({size:l,x:h,y:f,adjustedScore:H})}}}let d=G??{x:e-B.marginRight-B.logoSize,y:D-B.marginBottom-B.logoSize,size:B.logoSize,confidence:0,spatialScore:0,gradientScore:0,varianceScore:0};for(let l of y){let M=k(l.size-10,r,a),T=k(l.size+10,r,a);for(let h=M;h<=T;h+=2){let b=VA(I,g,h);for(let f=l.x-8;f<=l.x+8;f+=2)if(!(f<0||f+h>e))for(let _=l.y-8;_<=l.y+8;_+=2){if(_<0||_+h>D)continue;let H=WA(t,b.alpha,b.grad,{x:f,y:_,size:h});H&&H.confidence>d.confidence&&(d={x:f,y:_,size:h,...H})}}}return{found:d.confidence>=o,confidence:d.confidence,spatialScore:d.spatialScore,gradientScore:d.gradientScore,varianceScore:d.varianceScore,region:{x:d.x,y:d.y,size:d.size}}}var XA=5,Sg=1,_o=.8,So=1.5,Ro=.5,bo=.2,Ho=.12,jo=.35,qo=.01,zo=3,Ko=1/255,$A=5,Ag=0,No=.99,xo=.004,Lo=.5;function Rg(A){let g=0;for(let e=0;e<A.length;e++)g+=A[e];let B=A.length>0?g/A.length:0,o=0;for(let e=0;e<A.length;e++){let D=A[e]-B;o+=D*D}return{mean:B,variance:A.length>0?o/A.length:0}}function HA(A,g){if(A.length!==g.length||A.length===0)return 0;let B=Rg(A),o=Rg(g),e=Math.sqrt(B.variance*o.variance)*A.length;if(e<1e-8)return 0;let D=0;for(let P=0;P<A.length;P++)D+=(A[P]-B.mean)*(g[P]-o.mean);return D/e}function gg(A,g,B){let o=new Float32Array(g*B);for(let e=1;e<B-1;e++)for(let D=1;D<g-1;D++){let P=e*g+D,n=-A[P-g-1]-2*A[P-1]-A[P+g-1]+A[P-g+1]+2*A[P+1]+A[P+g+1],t=-A[P-g-1]-2*A[P-g]-A[P-g+1]+A[P+g-1]+2*A[P+g]+A[P+g+1];o[P]=Math.sqrt(n*n+t*t)}return o}function bg(A){return typeof ImageData<"u"&&A instanceof ImageData?new ImageData(new Uint8ClampedArray(A.data),A.width,A.height):{width:A.width,height:A.height,data:new Uint8ClampedArray(A.data)}}function S(A,g){let B=0,o=0;for(let e=0;e<g.height;e++)for(let D=0;D<g.width;D++){let P=((g.y+e)*A.width+(g.x+D))*4,n=A.data[P],t=A.data[P+1],I=A.data[P+2];n<=XA&&t<=XA&&I<=XA&&B++,o++}return o>0?B/o:0}function Hg(A,g){let B=0,o=0,e=0;for(let n=0;n<g.height;n++)for(let t=0;t<g.width;t++){let I=((g.y+n)*A.width+(g.x+t))*4,i=.2126*A.data[I]+.7152*A.data[I+1]+.0722*A.data[I+2];B+=i,o+=i*i,e++}let D=e>0?B/e:0,P=e>0?Math.max(0,o/e-D*D):0;return{meanLum:D,stdLum:Math.sqrt(P)}}function jg(A,g){return Hg(A,g)}function jA({imageData:A,position:g,alphaMap:B,minAlpha:o=Ho,maxAlpha:e=jo,outsideAlphaMax:D=qo,outerMargin:P=zo}){let n=0,t=0,I=0,i=0,c=0,G=0;for(let Y=-P;Y<g.height+P;Y++)for(let m=-P;m<g.width+P;m++){let p=g.x+m,y=g.y+Y;if(p<0||y<0||p>=A.width||y>=A.height)continue;let O=(y*A.width+p)*4,d=.2126*A.data[O]+.7152*A.data[O+1]+.0722*A.data[O+2],l=Y>=0&&m>=0&&Y<g.height&&m<g.width,M=l?B[Y*g.width+m]:0;if(l&&M>=o&&M<=e){n+=d,t+=d*d,I++;continue}(!l||M<=D)&&(i+=d,c+=d*d,G++)}let C=I>0?n/I:0,r=G>0?i/G:0,a=I>0?Math.sqrt(Math.max(0,t/I-C*C)):0,s=G>0?Math.sqrt(Math.max(0,c/G-r*r)):0,u=C-r,E=u/Math.max(1,s);return{bandCount:I,outerCount:G,bandMeanLum:C,outerMeanLum:r,bandStdLum:a,outerStdLum:s,deltaLum:u,positiveDeltaLum:Math.max(0,u),visibility:E}}function qA({originalImageData:A,candidateImageData:g,alphaMap:B,position:o,alphaGain:e=1}){if(!A||!g||!B||!o)return null;let D=o.width*o.height;if(D<=0)return null;let P=new Float32Array(D),n=new Float32Array(D),t=new Float32Array(D),I=new Float32Array(D),i=0,c=0,G=0,C=0,r=0;for(let y=0;y<o.height;y++)for(let O=0;O<o.width;O++){let d=y*o.width+O,l=((o.y+y)*A.width+o.x+O)*4,M=A.data[l],T=A.data[l+1],h=A.data[l+2],b=g.data[l],f=g.data[l+1],_=g.data[l+2],H=.2126*M+.7152*T+.0722*h,w=.2126*b+.7152*f+.0722*_,Q=(H-w)/255,N=Math.min(No,Math.max(0,B[d]*e));P[d]=Math.max(0,Q),n[d]=Q,t[d]=w/255,I[d]=N,Q<-Ko&&i++,(b<=Ag&&M>$A||f<=Ag&&T>$A||_<=Ag&&h>$A)&&c++;for(let[PA,tA]of[[M,b],[T,f],[h,_]]){let lA=tA*(1-N)+255*N,_A=Math.abs(lA-PA)/255;G+=_A,C+=_A*Math.max(.02,N),r++}}let a=gg(I,o.width,o.height),s=gg(P,o.width,o.height),u=gg(t,o.width,o.height),E=sA(g,B,o),Y=jA({imageData:g,position:o,alphaMap:B}),m=c/D,p=Math.abs(E.spatialScore)*.25+Math.max(0,E.gradientScore)+Math.max(0,-Y.deltaLum)*xo+m*Lo;return{spatialScore:E.spatialScore,gradientScore:E.gradientScore,recomposeError:G/Math.max(1,r),weightedRecomposeError:C/Math.max(1,r),diffTemplateCorrelation:HA(P,I),signedDiffTemplateCorrelation:HA(n,I),diffGradientCorrelation:HA(s,a),candidateGradientCorrelation:HA(u,a),negativeDiffRatio:i/D,newlyClippedRatio:m,halo:Y,visualArtifactCost:p}}function vo(A,g){let B=A.y-A.height;return B<0?null:{x:A.x,y:B,width:A.width,height:A.height}}function qg({originalImageData:A,referenceImageData:g,candidateTextureStats:B,position:o}){let e=g??A,D=e?vo(o,e):null,P=D?Hg(e,D):null,n=P&&B?Math.max(0,P.meanLum-B.meanLum-Sg)/Math.max(1,P.meanLum):0,t=P&&B?Math.max(0,P.stdLum*_o-B.stdLum)/Math.max(1,P.stdLum):0,I=P&&B?Math.max(0,P.meanLum-B.meanLum-Sg)/Math.max(1,P.stdLum):0,i=n>0,c=t>0,G=i&&I>=So,C=i&&c&&n>=Ro&&t>=bo;return{referenceTextureStats:P,candidateTextureStats:B,darknessPenalty:n,flatnessPenalty:t,darknessVisibility:I,texturePenalty:n*2+t*2,tooDark:i,tooFlat:c,visibleDarkHole:G,hardReject:C||G}}function sA(A,g,B){return{spatialScore:K({imageData:A,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),gradientScore:L({imageData:A,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}})}}function mA(A){return typeof A=="number"&&Number.isFinite(A)?A:null}function zg({spatialScore:A,gradientScore:g}){let B=mA(A),o=mA(g);return B===null||o===null?{tier:"insufficient"}:B>=.3&&o>=.12||B>=.295&&o>=.45?{tier:"direct-match"}:B>0||o>0?{tier:"needs-validation"}:{tier:"insufficient"}}function Kg(A){if(!A||A.found!==!0)return{tier:"insufficient"};let g=mA(A.confidence),B=mA(A.spatialScore),o=mA(A.gradientScore),e=mA(A?.region?.size);return g===null||B===null||o===null||e===null?{tier:"insufficient"}:g>=.5&&B>=.45&&o>=.12&&e>=40&&e<=192?{tier:"direct-match"}:e>=40&&e<=192&&o>=.12&&(g>0||B>0)?{tier:"needs-validation"}:{tier:"insufficient"}}function IA({spatialScore:A,gradientScore:g}){return zg({spatialScore:A,gradientScore:g}).tier==="direct-match"}function OA(A){return Kg(A).tier==="direct-match"}function U(A){return typeof A=="number"&&Number.isFinite(A)?A:null}function Ng({spatial:A,gradient:g}={}){let B=U(A)??0,o=U(g)??0,e="none";return B>=.3&&o>=.12||o>=.45?e="strong":B>=.15||o>=.08?e="medium":(B>=.05||o>=.03)&&(e="weak"),{tier:e,spatial:A??null,gradient:g??null,score:B+Math.max(0,o)*.8}}function ko(A){return A==="strong"?3:A==="medium"?2:A==="weak"?1:0}function xg({processedSpatial:A,processedGradient:g,suppressionGain:B=null,artifactCost:o=0,clearedSpatialResidual:e=.04,clearedGradientResidual:D=.12}={}){let P=U(A),n=U(g),t=Math.abs(P??0),I=Math.max(0,n??0),i=U(o)??0;return{cleared:t<=e&&I<=D,spatial:P,gradient:n,spatialResidual:t,gradientResidual:I,suppressionGain:U(B),artifactCost:i,score:t+I*.6+i*.25}}function Lg({hardReject:A=!1,nearBlackIncrease:g=0,texturePenalty:B=0,newlyClippedRatio:o=0,halo:e=null}={}){let D=U(g)??0,P=U(B)??0,n=U(o)??0,t=[];return A===!0&&t.push("hard-reject"),D>.05&&t.push("near-black"),P>.25&&t.push("texture"),n>.03&&t.push("clipping"),{safe:t.length===0,penalty:Math.max(0,D)*3+P+n*8,reason:t.length>0?t.join(","):null,nearBlackIncrease:g??null,texturePenalty:B??null,newlyClippedRatio:o??null,halo:e}}function vg({sourcePriority:A=9,originalEvidenceTier:g="none",damageSafe:B=!1,residualScore:o=0,alphaPriorityIndex:e=99,damagePenalty:D=0}={}){return[A,-ko(g),B?0:1,Number((U(o)??0).toFixed(6)),e,Number((U(D)??0).toFixed(6))]}function kg(A,g){let B=Math.max(A?.length??0,g?.length??0);for(let o=0;o<B;o++){let e=A?.[o]??0,D=g?.[o]??0;if(e!==D)return e-D}return 0}function Fg({sourcePriority:A=9,originalEvidence:g=null,residual:B=null,damage:o=null,maxSourcePriority:e=3,minSuppressionGain:D=.25}={}){let P=U(A)??9,n=U(B?.suppressionGain)??0;return P<=e&&g?.tier==="strong"&&B?.cleared===!0&&n>=D&&o?.safe===!0}var Fo=.05,Zo=.08,tB=.22,Jo=.04,Uo=.25,aB=.22,Wo=.08,Vo=.45,Xo=.12,$o=.12,Ae=.2,ge=.25,Be=.18,oe=.05,ee=.35,De=.8,Pe=.2,ne=.22,te=.12,ae=.65,Ie=.3,Ge=.02,re=.02,ce=.03,ie=.25,Ye=.4,IB=.3,Ce=.22,ue=.18,se=.25,me=.1,Ee=.1,we=.05,pe=.12,le=.55,ye=.6,GB=.12,rB=.08,Oe=.12,fe=.12,de=.12,Me=.005,Qe=.6,he=.45,Te=.55,_e=.35,Se=.18,Re=.7,be=.05,He=.9,je=.7,qe=.08,ze=.1,Ke=.7,Ne=.01,xe=.9,Le=.7,ve=.7,ke=.32,Fe=.7,Ze=.6,Je=.4,cB=[-.5,-.25,0,.25,.5],iB=[.99,1,1.01],Zg=[-12,-8,-4,0,4,8,12],Ue=[-2,-1,0,1,2],We=[-12,-10,-8,-6,-4,-2,2,4,6,8,10,12],Ve=[-3,-2,-1,0,1,2,3,4],Jg=[-4,-3,-2,-1,0,1,2,3,4],Xe=.7,$e=.3,AD=.45,gD=.55,Ug=24,BD=1.05,oD=.55,Wg=16,Vg=8,eD=2,Xg=2,$g=8,DD=.2,Bg=[-1,0,1],PD=[-1,-.5,0,.5,1],nD=[.985,1,1.015],tD=.22,aD=.24,ID=Object.freeze([.6,1,1.15,1.3,.45,.7,.85,.55]),GD=Object.freeze([.25,.3,.35,.4]),YB=Object.freeze([.55,.7,.85]),rD=.35,cD=.18,iD=.08,YD=.02,CD=.22,uD=.36,sD=.17,mD=.12,AB=.08,Dg=.01,ED=.55,wD=.4,pD=.25,lD=.36,yD=.24,OD=.1,fD=.8,dD=.8,MD=.35,QD=.18,hD=.7,TD=.05,_D=.5,SD=.35,RD=.6,gB=.08,bD=.32,HD=.12,BB=Object.freeze({x:0,y:0});function rA(...A){let g={};for(let B of A)!B||typeof B!="object"||Object.assign(g,B);return Object.keys(g).length>0?g:null}function jD({source:A="",provenance:g=null}={}){let B=Number(g?.catalogSourcePriority);return Number.isFinite(B)?B:g?.localShift===!0?6:g?.sizeJitter===!0?7:g?.previewAnchor===!0||String(A).includes("preview-anchor")?8:g?.adaptive===!0||A==="adaptive"?9:String(A).startsWith("standard+catalog")?3:String(A).startsWith("standard")?0:9}function qD(A){let g=ID.findIndex(B=>Math.abs(B-A)<1e-4);return g>=0?g:99}function zD(A,g,B){return!A||!g||g.fixedVariant===!0||aA(A.width,A.height)?!1:g.logoSize<48||g.logoSize<=48&&g.marginRight<32&&g.marginBottom<32}function oB({originalImageData:A,config:g,position:B,alpha48:o,alpha96:e,alpha96Variants:D=null,getAlphaMap:P,resolveAlphaMap:n=null,includeCatalogVariants:t=!0}){let I=t?UA(A.width,A.height,g):[{config:g,metadata:null}],i=[];for(let c of I){let G=c.config,C=G===g?B:{x:A.width-G.marginRight-G.logoSize,y:A.height-G.marginBottom-G.logoSize,width:G.logoSize,height:G.logoSize};if(C.x<0||C.y<0||C.x+C.width>A.width||C.y+C.height>A.height)continue;let r=xD(G,{alpha48:o,alpha96:e,alpha96Variants:D,getAlphaMap:P,resolveAlphaMap:n});if(!r)continue;let a=zD(A,G,g);i.push({config:G,position:C,alphaMap:r,source:a?"standard+preview-anchor":G===g?"standard":"standard+catalog",provenance:rA(G===g?null:{catalogVariant:!0},G.fixedVariant===!0?{fixedVariant:!0}:null,a?{previewAnchor:!0}:null,G.alphaVariant?{alphaVariant:G.alphaVariant}:null,c.metadata?{catalogFamily:c.metadata.family,catalogSourcePriority:c.metadata.sourcePriority,catalogEvidenceGate:c.metadata.evidenceGate}:null)})}return i}function og(A,{directMatch:g=!1}={}){return A?g?"direct-match":A.source?.includes("validated")||A.accepted?"validated-match":"safe-removal":"insufficient"}function fA(A){return A?Math.abs(A.processedSpatialScore)>aB||Math.max(0,A.processedGradientScore)>Wo:!0}function KD(A){if(!A)return!0;if(!oA(A)||A?.provenance?.catalogVariant===!0)return!1;let g=Number(A.originalGradientScore);return Number.isFinite(g)?g<Xo:!1}function ND(A,g){return A?Number(A.position?.width)>=72&&Number(g?.height)>Number(g?.width)*1.25&&(Math.abs(A.processedSpatialScore)>Be||Math.max(0,A.processedGradientScore)>oe):!0}function dA(A,{alpha48:g,alpha96:B,getAlphaMap:o}={}){if(A===48)return g;if(A===96)return B;let e=typeof o=="function"?o(A):null;return e||(B?nA(B,96,A):null)}function xD(A,{alpha48:g,alpha96:B,alpha96Variants:o=null,getAlphaMap:e,resolveAlphaMap:D=null}={}){return A?A.alphaVariant&&A.logoSize===96&&o?o[A.alphaVariant]??null:typeof D=="function"?D(A.logoSize):dA(A.logoSize,{alpha48:g,alpha96:B,getAlphaMap:e}):null}function LD({alpha48:A,alpha96:g,getAlphaMap:B}){let o=new Map;return e=>{if(o.has(e))return o.get(e);let D=dA(e,{alpha48:A,alpha96:g,getAlphaMap:B});return o.set(e,D),D}}function vD(A){return A?Math.abs(A.processedSpatialScore)>tD||Math.max(0,A.processedGradientScore)>aD:!0}function CB(A){if(!A?.accepted)return!1;let g=Number(A.processedSpatialScore);return Number.isFinite(g)?Math.abs(g)<=Vo:!1}function kD(A){return A?.accepted?Math.abs(A.processedSpatialScore)<=aB&&Math.max(0,A.processedGradientScore)<=$o:!1}function uB(A){let g=Array.isArray(A)&&A.length>0?A:[1],B=[],o=new Set;for(let e of g){if(!Number.isFinite(e)||e<=0)continue;let D=e.toFixed(4);o.has(D)||(o.add(D),B.push(e))}return o.has("1.0000")||B.push(1),B}function MA(A){return A?.config?.logoSize===48&&A.config.marginRight===96&&A.config.marginBottom===96}function FD(A,g){let B=MA(A)?[...GD,le]:YB;return uB([...g,...B])}function eB(A,g){return!g?.accepted||g.alphaGain>=1?!1:MA(A)?g.originalSpatialScore>=fD&&g.originalGradientScore>=dD&&Math.abs(g.processedSpatialScore)<=MD&&Math.max(0,g.processedGradientScore)<=QD&&g.improvement>=hD&&g.nearBlackIncrease<=TD||(g.originalSpatialScore>=wD||g.originalGradientScore>=pD)&&Math.abs(g.processedSpatialScore)<=lD&&Math.max(0,g.processedGradientScore)<=yD&&g.improvement>=AB&&g.nearBlackIncrease<=Dg&&g.texturePenalty<=OD&&g.hardReject!==!0?!0:(g.originalSpatialScore>=sD||g.originalGradientScore>=mD||g.originalSpatialScore>=GB&&g.originalGradientScore>=rB)&&Math.abs(g.processedSpatialScore)<=CD&&Math.max(0,g.processedGradientScore)<=uD&&g.improvement>=AB&&g.nearBlackIncrease<=Dg&&g.texturePenalty<=ED:g.hardReject===!0?!1:g.originalEvidence?.tier==="strong"&&Math.abs(g.processedSpatialScore)<=rD&&Math.max(0,g.processedGradientScore)<=cD&&g.improvement>=iD&&g.nearBlackIncrease<=YD&&g.texturePenalty<=.25}function ZD(A,g){return!eA(A)||!eA(g)||A.alphaGain>=1||g.alphaGain>=1||g.alphaGain>RD||g.originalGradientScore<_D||g.originalSpatialScore>SD||g.texturePenalty>gB||A.texturePenalty>gB||Math.abs(g.processedSpatialScore)>bD||g.nearBlackIncrease>Dg?!1:Math.max(0,A.processedGradientScore)-Math.max(0,g.processedGradientScore)>=HD}function JD(A,g,B){return B?.accepted?!g||MA(A)&&ZD(g,B)?B:F(g,B,.002):g}function UD({originalImageData:A,seed:g,alphaPriorityGains:B}){let o=FD(g,B),e=null,D=null,P=null,n=null;for(let t of o){let I=W({originalImageData:A,alphaMap:g.alphaMap,position:g.position,source:t===1?g.source:`${g.source}+gain`,config:g.config,baselineNearBlackRatio:S(A,g.position),alphaGain:t,provenance:g.provenance,includeImageData:!1});if(I){if((t===1||!e)&&(e=I),t<1){MA(g)&&kD(I)&&eB(g,I)&&(P=F(P,I,.002)),eB(g,I)&&(n=JD(g,n,I));continue}I.accepted&&(D=F(D,I,.002))}}return MA(g)?P??n??D??e:P??D??n??e}function W({originalImageData:A,alphaMap:g,position:B,source:o,config:e,baselineNearBlackRatio:D,adaptiveConfidence:P=null,alphaGain:n=1,provenance:t=null,includeImageData:I=!0,sourcePriority:i=null,alphaPriorityIndex:c=null}){if(!g||!B)return null;let G=sA(A,g,B),C=WD({originalImageData:A,alphaMap:g,position:B,alphaGain:n}),r={x:BB.x,y:BB.y,width:B.width,height:B.height},a=sA(C,g,r),s=S(C,r),u=s-D,E=G.spatialScore-a.spatialScore,Y=a.gradientScore-G.gradientScore,m=qg({originalImageData:A,referenceImageData:A,candidateTextureStats:jg(C,r),position:B}),p=m.texturePenalty,y=G.gradientScore-a.gradientScore,O=oA({source:o})&&n===1&&G.spatialScore>=xe&&G.gradientScore>=Le&&Math.abs(a.spatialScore)<=ve&&a.gradientScore<=ke&&E>=Fe&&y>=Ze&&u<=Je,d=u<=Fo||O||o==="standard"&&G.spatialScore>=Ce&&G.gradientScore>=ue&&E>=se&&Math.abs(a.spatialScore)<=me&&y>=Ee,l=m.hardReject!==!0||oA({source:o})&&G.spatialScore>=He&&G.gradientScore>=je&&Math.abs(a.spatialScore)<=qe&&a.gradientScore<=ze&&E>=Ke&&u<=Ne,M=m.hardReject===!0&&eA({config:e,provenance:t})&&n<=ye&&G.spatialScore>=GB&&G.gradientScore>=rB&&Math.abs(a.spatialScore)<=Oe&&a.gradientScore<=fe&&E>=de&&u<=Me,T=m.hardReject===!0&&eA({config:e,provenance:t})&&n<=Qe&&G.spatialScore>=he&&G.gradientScore>=Te&&Math.abs(a.spatialScore)<=_e&&a.gradientScore<=Se&&E>=Re&&u<=be,b=(!oA({source:o})||G.spatialScore>=we||G.gradientScore>=pe)&&(l||M||T)&&d&&E>=Zo&&(Math.abs(a.spatialScore)<=tB||Y<=Jo),f=rA(t),_=Number.isFinite(i)?i:jD({source:o,provenance:f}),H=Number.isFinite(c)?c:qD(n),w=Ng({spatial:G.spatialScore,gradient:G.gradientScore}),Q=xg({processedSpatial:a.spatialScore,processedGradient:a.gradientScore,suppressionGain:E}),N=Lg({hardReject:m.hardReject,nearBlackIncrease:u,texturePenalty:p}),PA=vg({sourcePriority:_,originalEvidenceTier:w.tier,damageSafe:N.safe,residualScore:Q.score,alphaPriorityIndex:H,damagePenalty:N.penalty}),tA=Fg({sourcePriority:_,originalEvidence:w,residual:Q,damage:N});return{accepted:b,source:o,config:e,position:B,alphaMap:g,adaptiveConfidence:P,alphaGain:n,sourcePriority:_,alphaPriorityIndex:H,rankingKey:PA,earlyAccept:tA,provenance:f,imageData:I?sB(A,g,B,n):null,originalSpatialScore:G.spatialScore,originalGradientScore:G.gradientScore,processedSpatialScore:a.spatialScore,processedGradientScore:a.gradientScore,improvement:E,nearBlackRatio:s,nearBlackIncrease:u,gradientIncrease:Y,tooDark:m.tooDark,tooFlat:m.tooFlat,hardReject:m.hardReject,texturePenalty:p,originalEvidence:w,residual:Q,damage:N,validationCost:Math.abs(a.spatialScore)+Math.max(0,a.gradientScore)*.6+Math.max(0,u)*3+p}}function DB(A){let g=A.filter(B=>B?.accepted);return g.length===0?null:(g.sort((B,o)=>B.validationCost!==o.validationCost?B.validationCost-o.validationCost:o.improvement-B.improvement),g[0])}function WD({originalImageData:A,alphaMap:g,position:B,alphaGain:o}){let e={width:B.width,height:B.height,data:new Uint8ClampedArray(B.width*B.height*4)};for(let D=0;D<B.height;D++){let P=((B.y+D)*A.width+B.x)*4,n=P+B.width*4,t=D*B.width*4;e.data.set(A.data.subarray(P,n),t)}return gA(e,g,{x:0,y:0,width:B.width,height:B.height},{alphaGain:o}),e}function sB(A,g,B,o){let e=bg(A);return gA(e,g,B,{alphaGain:o}),e}function EA(A,g){return!A||A.imageData?A:{...A,imageData:sB(g,A.alphaMap,A.position,A.alphaGain??1)}}function VD(A,g){if(!A||!g)return!1;let B=A.config,o=g.config,e=A.position,D=g.position;return!B||!o||!e||!D?!1:B.logoSize===o.logoSize&&B.marginRight===o.marginRight&&B.marginBottom===o.marginBottom&&e.x===D.x&&e.y===D.y&&e.width===D.width&&e.height===D.height}function XD(A,g){return!VD(A,g)||A?.provenance?.previewAnchor===!0||g?.provenance?.previewAnchor===!0||!Array.isArray(A?.rankingKey)||!Array.isArray(g?.rankingKey)?null:kg(g.rankingKey,A.rankingKey)}function F(A,g,B=.005){if(!g?.accepted)return A;if(!A)return g;if(BP(A,g))return A;if(pB(g,A))return g;if(PP(A,g))return A;if(PB(A,g))return g;if(PB(g,A))return A;let o=XD(A,g);if(o!==null){if(o<0)return g;if(o>0)return A}return g.validationCost<A.validationCost-B||Math.abs(g.validationCost-A.validationCost)<=B&&g.improvement>A.improvement+.01?g:A}function oA(A){return typeof A?.source=="string"&&A.source.startsWith("standard")}function $D(A){return oA(A)&&(A?.provenance?.localShift===!0||A?.provenance?.sizeJitter===!0||A?.provenance?.previewAnchor===!0||String(A?.source||"").includes("+warp"))}function AP(A){return oA(A)&&A?.provenance?.localShift!==!0&&A?.provenance?.sizeJitter!==!0&&A?.provenance?.previewAnchor!==!0}function gP(A){let g=Number(A?.originalSpatialScore),B=Number(A?.originalGradientScore);return!Number.isFinite(g)||!Number.isFinite(B)?!1:B>=Pe&&g>=ne||B>=ee||g>=De}function QA(A){return IA({spatialScore:A?.originalSpatialScore,gradientScore:A?.originalGradientScore})}function mB(A,g){let B=Number(A?.originalSpatialScore),o=Number(A?.originalGradientScore),e=Number(g?.originalSpatialScore),D=Number(g?.originalGradientScore);return!Number.isFinite(B)||!Number.isFinite(o)||!Number.isFinite(e)||!Number.isFinite(D)?!1:B>=e+Ae&&o>=D+ge}function EB(A){return A?.provenance?.catalogVariant===!0}function eA(A){return EB(A)&&A?.config?.logoSize===48&&A.config.marginRight===96&&A.config.marginBottom===96}function wB(A){return A?.provenance?.previewAnchor===!0}function pB(A,g){if(!eA(A)||g?.provenance?.localShift===!0||g?.provenance?.sizeJitter===!0)return!1;let B=QA(A),o=QA(g);return B&&!o?!0:B&&o&&wB(g)&&mB(A,g)}function BP(A,g){if(!eA(A)||!wB(g))return!1;let B=QA(A),o=QA(g);return B&&!o?!0:B&&o&&mB(A,g)}function oP(A){let g=Number(A?.originalSpatialScore),B=Number(A?.originalGradientScore);return!Number.isFinite(g)||!Number.isFinite(B)?!1:B<te||g<ae}function eP(A,g){let B=Number(A?.processedGradientScore),o=Number(g?.processedGradientScore);return!Number.isFinite(B)||!Number.isFinite(o)?!1:Math.max(0,B)<=re&&Math.max(0,o)>=ce}function DP(A,g){let B=Number(A?.processedSpatialScore),o=Number(A?.processedGradientScore),e=Number(A?.improvement),D=Number(g?.processedGradientScore);return!Number.isFinite(B)||!Number.isFinite(o)||!Number.isFinite(e)||!Number.isFinite(D)?!1:Math.abs(B)<=Ye&&e>=IB&&D>=o+ie}function Pg(A,g){if(!AP(A)||!$D(g))return!1;let B=Number(A.validationCost)-Number(g.validationCost);return Number.isFinite(B)?gP(A)&&oP(g)&&B<Ie||eP(A,g)||DP(A,g):!1}function PP(A,g){return A?.provenance?.localShift===!0||!oA(g)?!1:Pg(A,g)}function nP(A,g){return A?.provenance?.localShift!==!0||!oA(A)||!oA(g)||!g?.accepted?!1:Pg(g,A)}function lB(A){return A?Math.max(0,Number(A.processedGradientScore))<=Ge:!1}function tP(A,g){if(!g||g.logoSize!==48)return!1;let B=Number(A?.width),o=Number(A?.height);return!Number.isFinite(B)||!Number.isFinite(o)||B<384||B>1536||o<384||o>1536||Math.max(B,o)<512?!1:aA(B,o)===null}function PB(A,g){if(g?.provenance?.previewAnchor!==!0||!A||A?.provenance?.previewAnchor===!0)return!1;let B=Number(A.originalSpatialScore),o=Number(A.originalGradientScore),e=Number(g.originalSpatialScore),D=Number(g.originalGradientScore);if(!Number.isFinite(B)||!Number.isFinite(o)||!Number.isFinite(e)||!Number.isFinite(D))return!1;let P=IA({spatialScore:B,gradientScore:o});return IA({spatialScore:e,gradientScore:D})&&!P?!0:D>=o+.2&&e>=B+.05}function aP({originalImageData:A,alphaMap:g,position:B,baselineSpatialScore:o,baselineGradientScore:e,shiftCandidates:D=cB,scaleCandidates:P=iB}){let n=B.width;if(!n||n<=8)return null;let t={spatialScore:o,gradientScore:e,shift:{dx:0,dy:0,scale:1},alphaMap:g};for(let c of P)for(let G of D)for(let C of D){if(C===0&&G===0&&c===1)continue;let r=bA(g,n,{dx:C,dy:G,scale:c}),a=K({imageData:A,alphaMap:r,region:{x:B.x,y:B.y,size:n}}),s=L({imageData:A,alphaMap:r,region:{x:B.x,y:B.y,size:n}}),u=Math.max(0,a)*.7+Math.max(0,s)*.3,E=Math.max(0,t.spatialScore)*.7+Math.max(0,t.gradientScore)*.3;u>E+.01&&(t={spatialScore:a,gradientScore:s,shift:{dx:C,dy:G,scale:c},alphaMap:r})}let I=t.spatialScore>=o+.01,i=t.gradientScore>=e+.01;return I||i?t:null}function IP({originalImageData:A,candidateSeeds:g,adaptiveConfidence:B=null}){if(!Array.isArray(g)||g.length===0)return null;let o=null;for(let e of g)if(!lB(e))for(let D of Zg)for(let P of Zg){if(P===0&&D===0)continue;let n={x:e.position.x+P,y:e.position.y+D,width:e.position.width,height:e.position.height};if(n.x<0||n.y<0||n.x+n.width>A.width||n.y+n.height>A.height)continue;let t=W({originalImageData:A,alphaMap:e.alphaMap,position:n,source:`${e.source}+local`,config:e.config,baselineNearBlackRatio:S(A,n),adaptiveConfidence:B,provenance:rA(e.provenance,{localShift:!0}),includeImageData:!1});t?.accepted&&(o=F(o,t,.002))}return o}function GP({originalImageData:A,candidateSeeds:g,alpha48:B,alpha96:o,getAlphaMap:e,resolveAlphaMap:D=null,adaptiveConfidence:P=null}){if(!Array.isArray(g)||g.length===0)return null;let n=null;for(let t of g)for(let I of We){let i=t.position.width+I;if(i<=24||i===t.position.width)continue;let c={x:A.width-t.config.marginRight-i,y:A.height-t.config.marginBottom-i,width:i,height:i};if(c.x<0||c.y<0||c.x+c.width>A.width||c.y+c.height>A.height)continue;let G=typeof D=="function"?D(i):dA(i,{alpha48:B,alpha96:o,getAlphaMap:e});if(!G)continue;let C=W({originalImageData:A,alphaMap:G,position:c,source:`${t.source}+size`,config:{logoSize:i,marginRight:t.config.marginRight,marginBottom:t.config.marginBottom},baselineNearBlackRatio:S(A,c),adaptiveConfidence:P,provenance:rA(t.provenance,{sizeJitter:!0}),includeImageData:!1});C?.accepted&&(n=F(n,C,.002))}return n}function rP({originalImageData:A,seedCandidate:g,adaptiveConfidence:B=null,shiftCandidates:o=Ue}){if(!g?.alphaMap||!g?.position||lB(g))return null;let e=null;for(let D of o)for(let P of o){if(P===0&&D===0)continue;let n={x:g.position.x+P,y:g.position.y+D,width:g.position.width,height:g.position.height};if(n.x<0||n.y<0||n.x+n.width>A.width||n.y+n.height>A.height)continue;let t=W({originalImageData:A,alphaMap:g.alphaMap,position:n,source:`${g.source}+local`,config:g.config,baselineNearBlackRatio:S(A,n),adaptiveConfidence:B,provenance:rA(g.provenance,{localShift:!0}),includeImageData:!1});t?.accepted&&(e=F(e,t,.002))}return e}function cP({originalImageData:A,seedCandidate:g,adaptiveConfidence:B=null,alphaGainCandidates:o=[]}){if(!g?.alphaMap||!g?.position)return null;let e=null;for(let D of o){if(!Number.isFinite(D)||D<=0||D===1)continue;let P=W({originalImageData:A,alphaMap:g.alphaMap,position:g.position,source:`${g.source}+gain`,config:g.config,baselineNearBlackRatio:S(A,g.position),adaptiveConfidence:B,alphaGain:D,provenance:g.provenance,includeImageData:!1});P?.accepted&&(D<1&&(P.improvement<IB||Math.abs(P.processedSpatialScore)>tB)||(e=F(e,P,.002)))}return e}function eg({originalImageData:A,standardTrials:g,alphaGainCandidates:B}){let o=null;for(let e of g)if(eA(e)&&QA(e))for(let D of B){if(!Number.isFinite(D)||D<=0||D>=1)continue;let P=W({originalImageData:A,alphaMap:e.alphaMap,position:e.position,source:`${e.source}+validated+gain`,config:e.config,baselineNearBlackRatio:S(A,e.position),alphaGain:D,provenance:e.provenance,includeImageData:!1});P?.accepted&&(o=F(o,P,.002))}return o}function iP({seed:A,sizeDelta:g,marginRightDelta:B,marginBottomDelta:o,originalScores:e}){return e.spatialScore>=Xe&&e.gradientScore>=$e?!0:A?.provenance?.sampleDerivedRescueSeed===!0&&g===0&&B===0&&o===0&&e.spatialScore>=AD&&e.gradientScore>=gD}function zA({originalImageData:A,candidateSeeds:g,resolveAlphaMap:B,alphaGainCandidates:o}){let e=null,D=[...Array.isArray(g)?g:[]];if(!D.some(P=>P?.provenance?.sampleDerivedRescueSeed===!0)){let P={x:A.width-96-48,y:A.height-96-48,width:48,height:48};P.x>=0&&P.y>=0&&P.x+P.width<=A.width&&P.y+P.height<=A.height&&D.push({config:{logoSize:48,marginRight:96,marginBottom:96},position:P,alphaMap:B(48),source:"standard+catalog",provenance:{catalogVariant:!0,sampleDerivedRescueSeed:!0}})}for(let P of D){if(P?.config?.logoSize!==48)continue;let n=P?.provenance?.sampleDerivedRescueSeed!==!0&&eA(P);for(let t of Ve){if(n&&t!==0)continue;let I=P.config.logoSize+t;if(I<40||I>56)continue;let i=B(I);if(i)for(let c of Jg){if(n&&c!==0)continue;let G=P.config.marginRight+c;if(!(G<0))for(let C of Jg){if(n&&C!==0)continue;let r=P.config.marginBottom+C;if(r<0)continue;let a={x:A.width-G-I,y:A.height-r-I,width:I,height:I};if(a.x<0||a.y<0||a.x+a.width>A.width||a.y+a.height>A.height)continue;let s=sA(A,i,a);if(iP({seed:P,sizeDelta:t,marginRightDelta:c,marginBottomDelta:C,originalScores:s}))for(let u of o){if(!Number.isFinite(u)||u<=0)continue;let E=W({originalImageData:A,alphaMap:i,position:a,source:u===1?`${P.source}+fixed-local`:`${P.source}+fixed-local+gain`,config:{logoSize:I,marginRight:G,marginBottom:r},baselineNearBlackRatio:S(A,a),alphaGain:u,provenance:rA(P.provenance,{fixedCoreLocalGeometry:!0,localShift:c!==0||C!==0,sizeJitter:t!==0}),includeImageData:!1});E?.accepted&&CB(E)&&(e=F(e,E,.002))}}}}}return e}function YP({originalImageData:A,standardTrials:g,standardTrial:B,baseCandidate:o,baseDecisionTier:e,alphaGainCandidates:D}){let P=o,n=e;for(let t of g){if(!t||t.accepted||t===B&&P)continue;let I=IA({spatialScore:t.originalSpatialScore,gradientScore:t.originalGradientScore});if(!I)continue;let i=cP({originalImageData:A,seedCandidate:{...t,source:`${t.source}+validated`},adaptiveConfidence:null,alphaGainCandidates:D});i&&({baseCandidate:P,baseDecisionTier:n}=GA(P,n,i,{reliableMatch:I,minCostDelta:.002}))}return{baseCandidate:P,baseDecisionTier:n}}function CP(A){return EB(A)&&A?.config?.logoSize===96&&A.config.marginRight===192&&A.config.marginBottom===192&&A.config.alphaVariant==="20260520"}function uP(A){let{alphaVariant:g,...B}=A??{};return rA(B,{defaultAlphaVariantRescue:!0})}function sP({originalImageData:A,standardTrials:g,alpha96:B,alphaGainCandidates:o}){if(!B)return null;let e=null,D=uB([...o,...YB]);for(let P of g){if(!CP(P))continue;let n={logoSize:96,marginRight:192,marginBottom:192},t=uP(P.provenance),I=S(A,P.position);for(let i of D){if(!Number.isFinite(i)||i<=0)continue;let c=W({originalImageData:A,alphaMap:B,position:P.position,source:i===1?`${P.source}+default-alpha`:`${P.source}+default-alpha+gain`,config:n,baselineNearBlackRatio:I,alphaGain:i,provenance:t,includeImageData:!1});c?.accepted&&(e=F(e,c,.002))}}return e}function mP(A,g){A.push(g),A.sort((B,o)=>o.coarseScore-B.coarseScore),A.length>$g&&(A.length=$g)}function EP({originalImageData:A,config:g,alpha48:B,alpha96:o,getAlphaMap:e,resolveAlphaMap:D=null,adaptiveConfidence:P=null}){if(!tP(A,g))return null;let n=Math.max(Ug,Math.round(g.logoSize*oD)),t=Math.max(n,Math.round(g.logoSize*BD)),I=Math.max(8,g.marginRight-Wg),i=g.marginRight+Vg,c=Math.max(8,g.marginBottom-Wg),G=g.marginBottom+Vg,C=[];for(let a=n;a<=t;a+=eD){let s=typeof D=="function"?D(a):dA(a,{alpha48:B,alpha96:o,getAlphaMap:e});if(s)for(let u=I;u<=i;u+=Xg){let E=A.width-u-a;if(!(E<0||E+a>A.width))for(let Y=c;Y<=G;Y+=Xg){let m=A.height-Y-a;if(m<0||m+a>A.height)continue;let p=K({imageData:A,alphaMap:s,region:{x:E,y:m,size:a}}),y=L({imageData:A,alphaMap:s,region:{x:E,y:m,size:a}}),O=Math.max(0,y)*.6+Math.max(0,p)*.4;O<DD||mP(C,{coarseScore:O,alphaMap:s,position:{x:E,y:m,width:a,height:a},config:{logoSize:a,marginRight:u,marginBottom:Y}})}}}let r=null;for(let a of C)for(let s of Bg){let u=a.position.width+s;if(u<Ug)continue;let E=typeof D=="function"?D(u):dA(u,{alpha48:B,alpha96:o,getAlphaMap:e});if(E)for(let Y of Bg)for(let m of Bg){let p={x:a.position.x+Y,y:a.position.y+m,width:u,height:u};if(p.x<0||p.y<0||p.x+p.width>A.width||p.y+p.height>A.height)continue;let y={logoSize:u,marginRight:A.width-p.x-u,marginBottom:A.height-p.y-u},O=W({originalImageData:A,alphaMap:E,position:p,source:"standard+preview-anchor",config:y,baselineNearBlackRatio:S(A,p),adaptiveConfidence:P,provenance:{previewAnchor:!0,previewAnchorLocalRefine:s!==0||Y!==0||m!==0},includeImageData:!1});O?.accepted&&(r=F(r,O,.002))}}return r}function nB({originalImageData:A,candidateSeeds:g,alphaPriorityGains:B=[1]}){let o=g.map(t=>UD({originalImageData:A,seed:t,alphaPriorityGains:B})).filter(Boolean),e=o.find(t=>t.source==="standard")??o[0]??null,D=e?.originalSpatialScore??null,P=e?.originalGradientScore??null,n=IA({spatialScore:D,gradientScore:P});return{standardTrials:o,standardTrial:e,standardSpatialScore:D,standardGradientScore:P,hasReliableStandardMatch:n}}function wP({originalImageData:A,config:g,position:B,alpha48:o,alpha96:e,alpha96Variants:D,getAlphaMap:P,resolveAlphaMap:n,alphaPriorityGains:t,forceCatalogVariants:I=!1}){let i=oB({originalImageData:A,config:g,position:B,alpha48:o,alpha96:e,alpha96Variants:D,getAlphaMap:P,resolveAlphaMap:n,includeCatalogVariants:!1}),c=nB({originalImageData:A,candidateSeeds:i,alphaPriorityGains:t});return(I||!c.hasReliableStandardMatch&&(!c.standardTrial||fA(c.standardTrial)||aA(A.width,A.height)===null&&KD(c.standardTrial)))&&(i=oB({originalImageData:A,config:g,position:B,alpha48:o,alpha96:e,alpha96Variants:D,getAlphaMap:P,resolveAlphaMap:n,includeCatalogVariants:!0}),c=nB({originalImageData:A,candidateSeeds:i,alphaPriorityGains:t})),{standardCandidateSeeds:i,...c}}function pP(A,{reliableMatch:g=!1}={}){return A?.accepted?g?{candidate:A,decisionTier:"direct-match"}:{candidate:{...A,source:`${A.source}+validated`},decisionTier:"validated-match"}:null}function GA(A,g,B,{reliableMatch:o=!1,minCostDelta:e=.002}={}){let D=pP(B,{reliableMatch:o});if(!D)return{baseCandidate:A,baseDecisionTier:g};if(Pg(A,D.candidate))return{baseCandidate:A,baseDecisionTier:g};if(o&&pB(D.candidate,A))return{baseCandidate:D.candidate,baseDecisionTier:D.decisionTier};let P=A,n=F(A,D.candidate,e);return{baseCandidate:n,baseDecisionTier:n!==P?D.decisionTier:g}}function lP({originalImageData:A,config:g,alpha96:B,resolveAlphaMap:o,allowAdaptiveSearch:e}){if(!e||!B)return{adaptive:null,adaptiveConfidence:null,adaptiveTrial:null};let D=_g({imageData:A,alpha96:B,defaultConfig:g}),P=D?.confidence??null;if(!D?.region||!(OA(D)||D.confidence>=Uo))return{adaptive:D,adaptiveConfidence:P,adaptiveTrial:null};let n=D.region.size,t={x:D.region.x,y:D.region.y,width:n,height:n},I=o(n);if(!I)throw new Error(`Missing alpha map for adaptive size ${n}`);let i={logoSize:n,marginRight:A.width-t.x-n,marginBottom:A.height-t.y-n};return{adaptive:D,adaptiveConfidence:P,adaptiveTrial:W({originalImageData:A,alphaMap:I,position:t,source:"adaptive",config:i,baselineNearBlackRatio:S(A,t),adaptiveConfidence:D.confidence,provenance:{adaptive:!0},includeImageData:!1})}}function yP({originalImageData:A,baseCandidate:g,baseDecisionTier:B,adaptiveConfidence:o,alphaGainCandidates:e,allowTemplateWarp:D=!0}){let P=EA(g,A),n=g.alphaMap,t=g.position,I=g.config,i=g.source,c=B||og(g),G=null,C=g.alphaGain??1,r=D?aP({originalImageData:A,alphaMap:n,position:t,baselineSpatialScore:P.originalSpatialScore,baselineGradientScore:P.originalGradientScore,shiftCandidates:P.provenance?.previewAnchor===!0?PD:cB,scaleCandidates:P.provenance?.previewAnchor===!0?nD:iB}):null;if(r){let u=W({originalImageData:A,alphaMap:r.alphaMap,position:t,source:`${i}+warp`,config:I,baselineNearBlackRatio:S(A,t),adaptiveConfidence:o,provenance:P.provenance,includeImageData:!1}),E=F(P,u);E!==P&&(n=u.alphaMap,i=E.source,P=EA(E,A),G=r.shift,c=og(E,{directMatch:c==="direct-match"}))}let a=P.provenance?.previewAnchor===!0?vD(P):eA(P)&&P.alphaGain<1?!1:fA(P),s=P;if(a)for(let u of e){if(!Number.isFinite(u)||u<=1||P.provenance?.previewAnchor===!0&&t.width<40&&u>1.1)continue;let E=W({originalImageData:A,alphaMap:n,position:t,source:`${i}+gain`,config:I,baselineNearBlackRatio:S(A,t),adaptiveConfidence:o,alphaGain:u,provenance:P.provenance,includeImageData:!1});s=F(s,E)}return s!==P&&(P=EA(s,A),i=s.source,C=s.alphaGain,c=og(s,{directMatch:c==="direct-match"})),{selectedTrial:EA(P,A),source:i,alphaMap:n,position:t,config:I,templateWarp:G,alphaGain:C,decisionTier:c}}function yB({originalImageData:A,config:g,position:B,alpha48:o,alpha96:e,getAlphaMap:D,allowAdaptiveSearch:P,allowAutomaticSearch:n=!0,alphaGainCandidates:t,alphaPriorityGains:I=[1],alpha96Variants:i=null}){let c=LD({alpha48:o,alpha96:e,getAlphaMap:D}),G=g.logoSize===96?e:o,{standardCandidateSeeds:C,standardTrials:r,standardTrial:a,standardSpatialScore:s,standardGradientScore:u,hasReliableStandardMatch:E}=wP({originalImageData:A,config:g,position:B,alpha48:o,alpha96:e,alpha96Variants:i,getAlphaMap:D,resolveAlphaMap:c,alphaPriorityGains:I,forceCatalogVariants:!n}),Y=null,m="insufficient";E&&a?.accepted?(Y=a,m="direct-match"):a?.accepted&&(Y={...a,source:`${a.source}+validated`},m="validated-match");let p=null,y=null,O=null;for(let w of r)!w||w===a||({baseCandidate:Y,baseDecisionTier:m}=GA(Y,m,w,{reliableMatch:IA({spatialScore:w.originalSpatialScore,gradientScore:w.originalGradientScore})}));if({baseCandidate:Y,baseDecisionTier:m}=YP({originalImageData:A,standardTrials:r,standardTrial:a,baseCandidate:Y,baseDecisionTier:m,alphaGainCandidates:t}),!Y){let w=sP({originalImageData:A,standardTrials:r,alpha96:e,alphaGainCandidates:t});w&&(Y=w,m="validated-match")}if(n){let w=EP({originalImageData:A,config:g,alpha48:o,alpha96:e,getAlphaMap:D,resolveAlphaMap:c,adaptiveConfidence:y});w&&({baseCandidate:Y,baseDecisionTier:m}=GA(Y,m,w))}if(n&&m!=="direct-match"&&!Y?.provenance?.previewAnchor&&fA(Y)){let w=GP({originalImageData:A,candidateSeeds:C,alpha48:o,alpha96:e,getAlphaMap:D,resolveAlphaMap:c});w&&({baseCandidate:Y,baseDecisionTier:m}=GA(Y,m,w))}if(n&&m!=="direct-match"&&Y?.provenance?.sizeJitter===!0&&!Y?.provenance?.previewAnchor&&oA(Y)&&fA(Y)){let w=rP({originalImageData:A,seedCandidate:Y,adaptiveConfidence:y});w&&({baseCandidate:Y,baseDecisionTier:m}=GA(Y,m,w))}if(n&&(!P||!e?!1:Y?fA(Y)?(Y=EA(Y,A),Tg({processedImageData:Y.imageData,alphaMap:Y.alphaMap,position:Y.position,originalImageData:A,originalSpatialMismatchThreshold:0})):!1:!0)&&({adaptive:p,adaptiveConfidence:y,adaptiveTrial:O}=lP({originalImageData:A,config:g,alpha96:e,resolveAlphaMap:c,allowAdaptiveSearch:P})),O&&({baseCandidate:Y,baseDecisionTier:m}=GA(Y,m,O,{reliableMatch:OA(p)})),n&&!Y?.provenance?.previewAnchor&&!OA(p)&&ND(Y,A)){let w=IP({originalImageData:A,candidateSeeds:C,adaptiveConfidence:y});w&&({baseCandidate:Y,baseDecisionTier:m}=GA(Y,m,w))}if(n&&!Y){let w=eg({originalImageData:A,standardTrials:r,alphaGainCandidates:t});w&&(Y=w,m="direct-match")}if(!n&&!Y){let w=eg({originalImageData:A,standardTrials:r,alphaGainCandidates:t});if(w)Y=w,m="direct-match";else{let Q=zA({originalImageData:A,candidateSeeds:C,resolveAlphaMap:c,alphaGainCandidates:t});Q&&(Y=Q,m="direct-match")}}if(Y||(E&&a?.accepted?(Y=a,m="direct-match"):OA(p)&&O&&(Y=O,m="direct-match")),!Y){let w=DB([a,O]);if(w)Y={...w,source:`${w.source}+validated`},m="validated-match";else{let Q=n?null:zA({originalImageData:A,candidateSeeds:C,resolveAlphaMap:c,alphaGainCandidates:t});if(Q)Y=Q,m="direct-match";else return{selectedTrial:null,source:"skipped",alphaMap:G,position:B,config:g,adaptiveConfidence:y,standardSpatialScore:s,standardGradientScore:u,templateWarp:null,alphaGain:1,decisionTier:"insufficient"}}}if(nP(Y,a)&&(Y=a,m=E?"direct-match":"validated-match"),!n&&!CB(Y)){let w=eg({originalImageData:A,standardTrials:r,alphaGainCandidates:t});if(w)Y=w,m="direct-match";else{let Q=zA({originalImageData:A,candidateSeeds:C,resolveAlphaMap:c,alphaGainCandidates:t});Y=Q,m=Q?"direct-match":"insufficient"}}if(!Y){let w=n?DB([a,O]):null;if(w)Y={...w,source:`${w.source}+validated`},m="validated-match";else{let Q=n?null:zA({originalImageData:A,candidateSeeds:C,resolveAlphaMap:c,alphaGainCandidates:t});if(Q)Y=Q,m="direct-match";else return{selectedTrial:null,source:"skipped",alphaMap:G,position:B,config:g,adaptiveConfidence:y,standardSpatialScore:s,standardGradientScore:u,templateWarp:null,alphaGain:1,decisionTier:"insufficient"}}}let{selectedTrial:l,source:M,alphaMap:T,position:h,config:b,templateWarp:f,alphaGain:_,decisionTier:H}=yP({originalImageData:A,baseCandidate:Y,baseDecisionTier:m,adaptiveConfidence:y,alphaGainCandidates:t,allowTemplateWarp:n});return{selectedTrial:EA(l,A),source:M,alphaMap:T,position:h,config:b,adaptiveConfidence:y,standardSpatialScore:s,standardGradientScore:u,templateWarp:f,alphaGain:_,decisionTier:H}}function OB(A){if(!A||typeof A!="object")return null;let{logoSize:g,marginRight:B,marginBottom:o}=A;return[g,B,o].every(Number.isFinite)?{logoSize:g,marginRight:B,marginBottom:o}:null}function fB(A){if(!A||typeof A!="object")return null;let{x:g,y:B,width:o,height:e}=A;return[g,B,o,e].every(Number.isFinite)?{x:g,y:B,width:o,height:e}:null}function Z(A){return Number.isFinite(A)?A:null}function OP(A){return!A||typeof A!="object"?null:{cleared:A.cleared===!0,spatialResidual:Z(A.spatialResidual),gradientResidual:Z(A.gradientResidual),suppressionGain:Z(A.suppressionGain),artifactCost:Z(A.artifactCost),score:Z(A.score)}}function fP(A){return!A||typeof A!="object"?null:{safe:A.safe===!0,penalty:Z(A.penalty),reason:typeof A.reason=="string"?A.reason:null,nearBlackIncrease:Z(A.nearBlackIncrease),texturePenalty:Z(A.texturePenalty),newlyClippedRatio:Z(A.newlyClippedRatio),halo:A.halo??null}}function dP(A){return!A||typeof A!="object"?null:{tier:typeof A.tier=="string"?A.tier:"none",spatial:Z(A.spatial),gradient:Z(A.gradient),score:Z(A.score)}}function dB({selectedTrial:A,selectionSource:g=null,initialConfig:B=null,initialPosition:o=null}={}){return A?{candidateSource:typeof g=="string"&&g?g:typeof A.source=="string"?A.source:null,initialConfig:OB(B),initialPosition:fB(o),finalConfig:OB(A.config),finalPosition:fB(A.position),sourcePriority:Z(A.sourcePriority),alphaPriorityIndex:Z(A.alphaPriorityIndex),rankingKey:Array.isArray(A.rankingKey)?[...A.rankingKey]:null,earlyAccept:A.earlyAccept===!0,originalEvidence:dP(A.originalEvidence),residual:OP(A.residual),damage:fP(A.damage),texturePenalty:Number.isFinite(A.texturePenalty)?A.texturePenalty:null,tooDark:A.tooDark===!0,tooFlat:A.tooFlat===!0,hardReject:A.hardReject===!0,usedCatalogVariant:A.provenance?.catalogVariant===!0,usedSizeJitter:A.provenance?.sizeJitter===!0,usedLocalShift:A.provenance?.localShift===!0,usedAdaptive:A.provenance?.adaptive===!0,usedPreviewAnchor:A.provenance?.previewAnchor===!0}:null}function KA(A,g){let B=JA(A,g);return B?{...B}:A>1024&&g>1024?{logoSize:96,marginRight:64,marginBottom:64}:{logoSize:48,marginRight:32,marginBottom:32}}function wA(A,g,B){let{logoSize:o,marginRight:e,marginBottom:D}=B;return{x:A-e-o,y:g-D-o,width:o,height:o}}function ng(A){return A===96?{logoSize:96,marginRight:64,marginBottom:64}:{logoSize:48,marginRight:32,marginBottom:32}}function MP(A,g,B){return A?A.logoSize===48?g:A.logoSize===96?B:B?nA(B,96,A.logoSize):null:null}function QP(A,g){return g.x>=0&&g.y>=0&&g.x+g.width<=A.width&&g.y+g.height<=A.height}function MB({imageData:A,defaultConfig:g,alpha48:B,alpha96:o,minSwitchScore:e=.25,minScoreDelta:D=.08}){if(!A||!g||!B||!o)return g;let P=ng(48),n=g.logoSize===96?ng(96):P,t=g.logoSize===96?P:ng(96),I=[n,t];for(let G of lg(A.width,A.height,{limit:1}))I.some(C=>C.logoSize===G.logoSize&&C.marginRight===G.marginRight&&C.marginBottom===G.marginBottom)||I.push(G);let i=null,c=Number.NEGATIVE_INFINITY;for(let G of I){let C=wA(A.width,A.height,G);if(!QP(A,C))continue;let r=MP(G,B,o);if(!r)continue;let a=K({imageData:A,alphaMap:r,region:{x:C.x,y:C.y,size:C.width}});if(!i){i=G,c=a;continue}a>=e&&a>c+D&&(i=G,c=a)}return i??g}var hP=.5,TP=.18,_P=.18,cA=.05,SP=.42,_B=1.2,SB=[-.25,0,.25],RB=[.99,1,1.01],bB=Object.freeze([{name:"gemini-weak-alpha-202606",alphaGain:.6,standardPriority:!0},{name:"gemini-standard-alpha",alphaGain:1,standardPriority:!0},{name:"gemini-strong-alpha-202606",alphaGain:1.15},{name:"gemini-strong-alpha-high-202606",alphaGain:1.3},{name:"weak-alpha-extra-conservative",alphaGain:.45},{name:"weak-alpha-light",alphaGain:.7},{name:"weak-alpha-mid",alphaGain:.85},{name:"weak-alpha-conservative",alphaGain:.55}]),LA=bB.map(A=>A.alphaGain),hA=!1,RP=Object.freeze([.9,.85,.8,.95,.7,.6]),bP=bB.filter(A=>A.standardPriority===!0).map(A=>A.alphaGain),HB=40,HP=.08,jP=.1,qP=.03,zP=.04,KP=3,NP=.16,xP=.005,LP=.01,vP=.02,kP=1.5,ag=4,FP=.18,QB=Object.freeze([{minAlpha:.02,maxAlpha:.45,radius:2,strength:.7,outsideAlphaMax:.05},{minAlpha:.05,maxAlpha:.55,radius:3,strength:.7,outsideAlphaMax:.08},{minAlpha:.1,maxAlpha:.7,radius:3,strength:.8,outsideAlphaMax:.12},{minAlpha:.01,maxAlpha:.35,radius:4,strength:1.4,outsideAlphaMax:.05}]),ZP=.45,JP=Object.freeze([{minAlpha:.01,maxAlpha:.55,radius:2,strength:1.3,outsideAlphaMax:.05,minGradientImprovement:.12,maxSpatialDrift:.18,maxAcceptedSpatial:.18}]),UP=52,WP=.3,VP=24,XP=8,$P=10,An=-.25,gn=.35,Bn=.08,on=.08,xA=.02,jB=.04,en=.45,Dn=.05,Pn=.04,nn=.08,tn=.6,an=.45,In=-.12,Gn=.12;var rn=56,cn=.03,Yn=.03,Cn=32,un=.15,sn=.04,mn=.08,En=.08,wn=.2;function j(){return typeof globalThis.performance?.now=="function"?globalThis.performance.now():Date.now()}function DA(A){return typeof ImageData<"u"&&A instanceof ImageData?new ImageData(new Uint8ClampedArray(A.data),A.width,A.height):{width:A.width,height:A.height,data:new Uint8ClampedArray(A.data)}}function pn(A){if(!A)return null;let{x:g,y:B,width:o,height:e}=A;return[g,B,o,e].every(D=>Number.isFinite(D))?{x:g,y:B,width:o,height:e}:null}function ln(A){if(!A)return null;let{logoSize:g,marginRight:B,marginBottom:o}=A;return[g,B,o].every(e=>Number.isFinite(e))?{logoSize:g,marginRight:B,marginBottom:o}:null}function hB({position:A=null,config:g=null,adaptiveConfidence:B=null,originalSpatialScore:o=null,originalGradientScore:e=null,processedSpatialScore:D=null,processedGradientScore:P=null,suppressionGain:n=null,templateWarp:t=null,alphaGain:I=1,passCount:i=0,attemptedPassCount:c=0,passStopReason:G=null,passes:C=null,source:r="standard",decisionTier:a=null,applied:s=!0,skipReason:u=null,subpixelShift:E=null,selectionDebug:Y=null,alphaAdjustmentStages:m=null}={}){let p=pn(A);return{applied:s,skipReason:s?null:u,size:p?p.width:null,position:p,config:ln(g),detection:{adaptiveConfidence:B,originalSpatialScore:o,originalGradientScore:e,processedSpatialScore:D,processedGradientScore:P,suppressionGain:n},templateWarp:t??null,alphaGain:I,passCount:i,attemptedPassCount:c,passStopReason:G,passes:Array.isArray(C)?C:null,source:r,decisionTier:a,subpixelShift:E??null,selectionDebug:Y,alphaAdjustmentStages:Array.isArray(m)?m:null}}function yn({originalScore:A,processedScore:g,suppressionGain:B}){return A>=.6&&g>=hP&&B<=TP}function On({originalSpatialScore:A,originalGradientScore:g,firstPassSpatialScore:B,firstPassGradientScore:o}){return Math.abs(B)<=.25?!0:A>=0&&B<0&&o<=En&&g-o>=wn}function fn({sourceImageData:A,alphaMap:g,position:B,alphaGain:o,originalNearBlackRatio:e,baselineSpatialScore:D,baselineGradientScore:P,baselineShift:n,minGain:t=_B,shiftCandidates:I=SB,scaleCandidates:i=RB,minGradientImprovement:c=.04,maxSpatialDrift:G=.08}){let C=B.width;if(!C||C<=8||o<t)return null;let r=Math.min(1,e+cA),a=[o],s=Math.max(1,Number((o-.01).toFixed(2))),u=Number((o+.01).toFixed(2));s!==o&&a.push(s),u!==o&&a.push(u);let E=n?.dx??0,Y=n?.dy??0,m=n?.scale??1,p=null;for(let d of i){let l=Number((m*d).toFixed(4));for(let M of I){let T=Y+M;for(let h of I){let b=E+h,f=bA(g,C,{dx:b,dy:T,scale:l});for(let _ of a){let H=DA(A);gA(H,f,B,{alphaGain:_});let w=S(H,B);if(w>r)continue;let Q=K({imageData:H,alphaMap:f,region:{x:B.x,y:B.y,size:C}}),N=L({imageData:H,alphaMap:f,region:{x:B.x,y:B.y,size:C}}),PA=Math.abs(Q)*.6+Math.max(0,N);(!p||PA<p.cost)&&(p={imageData:H,alphaMap:f,alphaGain:_,shift:{dx:b,dy:T,scale:l},spatialScore:Q,gradientScore:N,nearBlackRatio:w,cost:PA})}}}}if(!p)return null;let y=p.gradientScore<=P-c,O=Math.abs(p.spatialScore)<=Math.abs(D)+G;return!y||!O?null:p}function dn({sourceImageData:A,alphaMap:g,position:B,originalSpatialScore:o,processedSpatialScore:e,originalNearBlackRatio:D}){let P=e,n=1,t=null,I=Math.min(1,D+cA);for(let c of LA){let G=DA(A);if(gA(G,g,B,{alphaGain:c}),S(G,B)>I)continue;let r=K({imageData:G,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}});r<P&&(P=r,n=c,t=G)}let i=e-P;return!t||i<_P?null:{imageData:t,alphaGain:n,processedSpatialScore:P,suppressionGain:o-P}}function Mn({originalImageData:A,alphaMap:g,position:B,currentSpatialScore:o,currentGradientScore:e,currentAlphaGain:D,originalSpatialScore:P,originalNearBlackRatio:n}){if(o>An||e<gn)return null;let t=Math.min(1,n+cA),I=null,i=C=>{let r=DA(A);gA(r,g,B,{alphaGain:C});let a=S(r,B);if(a>t)return null;let s=K({imageData:r,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),u=L({imageData:r,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),E=qA({originalImageData:A,candidateImageData:r,alphaMap:g,position:B,alphaGain:C}),Y=Math.abs(o)-Math.abs(s),m=e-u;if(Y<Bn||m<on)return null;let p=E?.visualArtifactCost??Math.abs(s)+Math.max(0,u)*.8+a*2;return{imageData:r,alphaGain:C,spatialScore:s,gradientScore:u,nearBlackRatio:a,suppressionGain:P-s,cost:p}};for(let C of LA){if(C>=D)continue;let r=i(C);r&&(!I||r.cost<I.cost)&&(I=r)}if(!I)return null;let c=new Set,G=Math.round(jB/xA);for(let C=-G;C<=G;C++){let r=Number((I.alphaGain+C*xA).toFixed(2));r<=0||r>=D||c.add(r)}for(let C of c){if(C===I.alphaGain)continue;let r=i(C);r&&r.cost<I.cost&&(I=r)}return I}function Qn({originalImageData:A,alphaMap:g,position:B,currentSpatialScore:o,currentGradientScore:e,currentAlphaGain:D,originalSpatialScore:P,originalNearBlackRatio:n}){if(D>=1||P<en||o<Dn)return null;let t=Math.min(1,n+cA),I=null,i=Math.round(jB/xA);for(let c=1;c<=i;c++){let G=Number((D+c*xA).toFixed(2));if(G>=1)continue;let C=DA(A);gA(C,g,B,{alphaGain:G});let r=S(C,B);if(r>t)continue;let a=K({imageData:C,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),s=L({imageData:C,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),u=qA({originalImageData:A,candidateImageData:C,alphaMap:g,position:B,alphaGain:G}),E=Math.abs(o)-Math.abs(a),Y=s-e;if(E<Pn||Y>nn)continue;let m=u?u.visualArtifactCost+Math.max(0,Y)*.25:Math.abs(a)+Math.max(0,Y)*.25+r*2;(!I||m<I.cost)&&(I={imageData:C,alphaGain:G,spatialScore:a,gradientScore:s,nearBlackRatio:r,suppressionGain:P-a,cost:m})}return I}function hn({originalImageData:A,alphaMap:g,position:B,source:o,currentSpatialScore:e,currentGradientScore:D,currentAlphaGain:P,originalSpatialScore:n,originalGradientScore:t,originalNearBlackRatio:I}){if(typeof o!="string"||!o.includes("catalog")||P<1||n<tn||t<an||e>In)return null;let i=Math.min(1,I+cA),c=null;for(let G of RP){if(G>=P)continue;let C=DA(A);gA(C,g,B,{alphaGain:G});let r=S(C,B);if(r>i)continue;let a=K({imageData:C,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),s=L({imageData:C,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),u=qA({originalImageData:A,candidateImageData:C,alphaMap:g,position:B,alphaGain:G}),E=Math.abs(e)-Math.abs(a),Y=s-D;if(E<=0||Y>Gn)continue;let m=u?.visualArtifactCost??Math.abs(a)*.25+Math.max(0,s)+r*2;(!c||m<c.cost)&&(c={imageData:C,alphaGain:G,spatialScore:a,gradientScore:s,nearBlackRatio:r,suppressionGain:n-a,cost:m})}return c}function Tn({source:A,position:g,baselineSpatialScore:B,baselineGradientScore:o,baselinePositiveHalo:e}){return typeof A=="string"&&A.includes("preview-anchor")&&g?.width>=24&&g?.width<=HB&&(Math.abs(B)<=HP||e>=ag&&Math.abs(B)<=FP)&&o>=jP}function _n(A,g){return A?.provenance?.previewAnchor===!0&&g?.width>=24&&g?.width<=HB}function Sn({sourceImageData:A,alphaMap:g,position:B,minAlpha:o,maxAlpha:e,radius:D,strength:P,outsideAlphaMax:n}){let t=DA(A),{width:I,height:i,data:c}=A,G=B.width,C=Math.max(e,1e-6);for(let r=0;r<G;r++)for(let a=0;a<G;a++){let s=g[r*G+a];if(s<o||s>e)continue;let u=0,E=0,Y=0,m=0;for(let O=-D;O<=D;O++)for(let d=-D;d<=D;d++){if(d===0&&O===0)continue;let l=r+O,M=a+d,T=B.x+M,h=B.y+l;if(T<0||h<0||T>=I||h>=i)continue;let b=0;if(l>=0&&M>=0&&l<G&&M<G&&(b=g[l*G+M]),b>n)continue;let _=1/(Math.sqrt(d*d+O*O)||1),H=(h*I+T)*4;u+=c[H]*_,E+=c[H+1]*_,Y+=c[H+2]*_,m+=_}if(m<=0)continue;let p=Math.max(0,Math.min(1,P*s/C)),y=((B.y+r)*I+(B.x+a))*4;t.data[y]=Math.round(c[y]*(1-p)+u/m*p),t.data[y+1]=Math.round(c[y+1]*(1-p)+E/m*p),t.data[y+2]=Math.round(c[y+2]*(1-p)+Y/m*p)}return t}function Rn(A,g,B){let o=Math.max(0,A.x-B),e=Math.max(0,A.y-B),D=Math.min(g.width,A.x+A.width+B),P=Math.min(g.height,A.y+A.height+B);return{x:o,y:e,width:D-o,height:P-e}}function bn(A,g,B=10){let o=0,e=0,D=0,P=Math.max(0,g.x-B),n=Math.max(0,g.y-B),t=Math.min(A.width,g.x+g.width+B),I=Math.min(A.height,g.y+g.height+B);for(let c=n;c<I;c++)for(let G=P;G<t;G++){if(G>=g.x&&G<g.x+g.width&&c>=g.y&&c<g.y+g.height)continue;let r=(c*A.width+G)*4,a=.2126*A.data[r]+.7152*A.data[r+1]+.0722*A.data[r+2];o+=a,e+=a*a,D++}if(D<=0)return Number.POSITIVE_INFINITY;let i=o/D;return Math.sqrt(Math.max(0,e/D-i*i))}function tg(A){return Math.max(0,Math.min(255,Math.round(A)))}function NA(A,{xFrom:g,xTo:B,yFrom:o,yTo:e}){let D=0,P=0,n=0,t=0,I=Math.max(0,g),i=Math.min(A.width-1,B),c=Math.max(0,o),G=Math.min(A.height-1,e);for(let C=c;C<=G;C++)for(let r=I;r<=i;r++){let a=(C*A.width+r)*4;D+=A.data[a],P+=A.data[a+1],n+=A.data[a+2],t++}return t<=0?[0,0,0]:[D/t,P/t,n/t]}function TB(A,g,B){return[A[0]*(1-B)+g[0]*B,A[1]*(1-B)+g[1]*B,A[2]*(1-B)+g[2]*B]}function Hn({imageData:A,position:g}){let B=Rn(g,A,XP),o=DA(A),e=$P,D=[],P=[],n=[],t=[];for(let I=0;I<B.height;I++){let i=B.y+I;D.push(NA(A,{xFrom:B.x-e,xTo:B.x-1,yFrom:i-1,yTo:i+1})),P.push(NA(A,{xFrom:B.x+B.width,xTo:B.x+B.width+e-1,yFrom:i-1,yTo:i+1}))}for(let I=0;I<B.width;I++){let i=B.x+I;n.push(NA(A,{xFrom:i-1,xTo:i+1,yFrom:B.y-e,yTo:B.y-1})),t.push(NA(A,{xFrom:i-1,xTo:i+1,yFrom:B.y+B.height,yTo:B.y+B.height+e-1}))}for(let I=0;I<B.height;I++){let i=B.height<=1?.5:I/(B.height-1);for(let c=0;c<B.width;c++){let G=B.width<=1?.5:c/(B.width-1),C=TB(D[I],P[I],G),r=TB(n[c],t[c],i),a=((B.y+I)*o.width+B.x+c)*4;o.data[a]=tg((C[0]+r[0])*.5),o.data[a+1]=tg((C[1]+r[1])*.5),o.data[a+2]=tg((C[2]+r[2])*.5)}}return{imageData:o,expandedPosition:B}}function jn({enabled:A=!0,source:g,position:B,baselineSpatialScore:o,borderStd:e}){return A===!0&&typeof g=="string"&&g.includes("preview-anchor")&&B?.width>=24&&B?.width<=UP&&o>=WP&&e<=VP}function qn({originalImageData:A,source:g,position:B,originalGradientScore:o,currentSpatialScore:e,currentGradientScore:D,getAlphaMap:P}){if(typeof g!="string"||!g.includes("preview-anchor")||!g.includes("edge-cleanup")||B?.width>Cn||o>un||e<sn||D>mn||typeof P!="function")return null;let n=null,t=[B.width+4,B.width+6,B.width+8].filter(c=>c<=rn),I=[-8,-6,-4,-2,0],i=LA.filter(c=>c<1);for(let c of t){let G=P(c);if(G)for(let C of I)for(let r of I){let a={x:B.x+r,y:B.y+C,width:c,height:c};if(!(a.x<0||a.y<0||a.x+c>A.width||a.y+c>A.height))for(let s of i){let u=K({imageData:A,alphaMap:G,region:{x:a.x,y:a.y,size:c}}),E=L({imageData:A,alphaMap:G,region:{x:a.x,y:a.y,size:c}}),Y=DA(A);gA(Y,G,a,{alphaGain:s});let m=K({imageData:Y,alphaMap:G,region:{x:a.x,y:a.y,size:c}}),p=L({imageData:Y,alphaMap:G,region:{x:a.x,y:a.y,size:c}}),y=Math.abs(e)-Math.abs(m),O=D-p;if(y<cn||O<Yn)continue;let d=S(Y,a),l=Math.abs(m)+Math.max(0,p)*.8+d*2;(!n||l<n.cost)&&(n={imageData:Y,alphaMap:G,alphaGain:s,position:a,originalSpatialScore:u,originalGradientScore:E,spatialScore:m,gradientScore:p,nearBlackRatio:d,cost:l})}}}return n}function zn({sourceImageData:A,alphaMap:g,position:B,source:o,baselineSpatialScore:e,baselineGradientScore:D,minGradientImprovement:P=qP,maxSpatialDrift:n=zP,allowAggressivePresets:t=!1}){let i=jA({imageData:A,position:B,alphaMap:g}).positiveDeltaLum;if(!Tn({source:o,position:B,baselineSpatialScore:e,baselineGradientScore:D,baselinePositiveHalo:i}))return null;let c=S(A,B),G=Math.min(1,c+cA),C=D<=NP?xP:i>=ag?LP:P,r=t&&D>=ZP&&Math.abs(e)<=.05?[...QB,...JP]:QB,a=null;for(let s of r){let u=Sn({sourceImageData:A,alphaMap:g,position:B,...s});if(S(u,B)>G)continue;let Y=K({imageData:u,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),m=L({imageData:u,alphaMap:g,region:{x:B.x,y:B.y,size:B.width}}),p=jA({imageData:u,position:B,alphaMap:g}),y=s.minGradientImprovement??C,O=s.maxSpatialDrift??n,d=s.maxAcceptedSpatial??.22,l=m<=D-y,M=Math.abs(Y)<=Math.abs(e)+O,T=Math.abs(Y)<=d,h=p.positiveDeltaLum,b=i<ag||h<=i-kP;if(!l||!M||!T||!b)continue;let f=Math.abs(Y)*.6+Math.max(0,m)+h*vP;(!a||f<a.cost)&&(a={imageData:u,spatialScore:Y,gradientScore:m,halo:p,cost:f})}return a}function qB(A,g={}){let B=j(),o=g.debugTimings===!0,e=o?{}:null,D=g.adaptiveMode||"auto",P=D!=="never"&&D!=="off",n=DA(A),{alpha48:t,alpha96:I}=g,i=LA,c=bP;if(!t||!I)throw new Error("processWatermarkImageData requires alpha48 and alpha96");let G=KA(n.width,n.height),C=MB({imageData:n,defaultConfig:G,alpha48:t,alpha96:I}),r=C,a=wA(n.width,n.height,r),s=r.logoSize===96?I:t,u="standard",E=null,Y=1,m=null,p=null,y=null,O=0,d=0,l=null,M=null,T=[],h=({stage:J,fromAlphaGain:z,toAlphaGain:x,beforeSpatialScore:iA,beforeGradientScore:YA,afterSpatialScore:yA,afterGradientScore:Yg,suppressionGain:Cg=null,cost:ug=null})=>{!J||!Number.isFinite(z)||!Number.isFinite(x)||Math.abs(z-x)<1e-4||T.push({stage:J,fromAlphaGain:z,toAlphaGain:x,beforeSpatialScore:Number.isFinite(iA)?iA:null,beforeGradientScore:Number.isFinite(YA)?YA:null,afterSpatialScore:Number.isFinite(yA)?yA:null,afterGradientScore:Number.isFinite(Yg)?Yg:null,suppressionGain:Number.isFinite(Cg)?Cg:null,cost:Number.isFinite(ug)?ug:null})},b=j(),f=yB({originalImageData:n,config:r,position:a,alpha48:t,alpha96:I,alpha96Variants:g.alpha96Variants??null,getAlphaMap:g.getAlphaMap,allowAdaptiveSearch:P,allowAutomaticSearch:!1,alphaGainCandidates:i,alphaPriorityGains:c});if(o&&(e.initialSelectionMs=j()-b),!f.selectedTrial)return o&&(e.totalMs=j()-B),{imageData:n,meta:hB({adaptiveConfidence:f.adaptiveConfidence,originalSpatialScore:f.standardSpatialScore,originalGradientScore:f.standardGradientScore,processedSpatialScore:f.standardSpatialScore,processedGradientScore:f.standardGradientScore,suppressionGain:0,alphaGain:1,source:"skipped",decisionTier:f.decisionTier??"insufficient",applied:!1,skipReason:"no-watermark-detected",selectionDebug:null}),debugTimings:e};a=f.position,s=f.alphaMap,r=f.config,u=f.source,E=f.adaptiveConfidence,p=f.templateWarp,Y=f.alphaGain,y=f.decisionTier;let _=f.selectedTrial,H=_n(_,a),w=_.imageData,Q=_.originalSpatialScore,N=_.originalGradientScore,PA=j(),tA=K({imageData:w,alphaMap:s,region:{x:a.x,y:a.y,size:a.width}}),lA=L({imageData:w,alphaMap:s,region:{x:a.x,y:a.y,size:a.width}}),_A=S(w,a),JB={index:1,beforeSpatialScore:Q,beforeGradientScore:N,afterSpatialScore:tA,afterGradientScore:lA,improvement:Math.abs(Q)-Math.abs(tA),gradientDelta:lA-N,nearBlackRatio:_A};o&&(e.firstPassMetricsMs=j()-PA);let UB=On({originalSpatialScore:Q,originalGradientScore:N,firstPassSpatialScore:tA,firstPassGradientScore:lA});o&&(e.extraPassMs=0),O=1,d=1,l=UB?"residual-low":"single-pass",M=[JB];let WB=j(),VB=K({imageData:w,alphaMap:s,region:{x:a.x,y:a.y,size:a.width}}),XB=L({imageData:w,alphaMap:s,region:{x:a.x,y:a.y,size:a.width}});o&&(e.finalMetricsMs=j()-WB);let R=VB,q=XB,AA=Q-R,$B=j();if(yn({originalScore:Q,processedScore:R,suppressionGain:AA})){let J=S(w,a),z=dn({sourceImageData:w,alphaMap:s,position:a,originalSpatialScore:Q,processedSpatialScore:R,originalNearBlackRatio:J});if(z){let x=Y,iA=R,YA=q,yA=L({imageData:z.imageData,alphaMap:s,region:{x:a.x,y:a.y,size:a.width}});h({stage:"recalibration",fromAlphaGain:x,toAlphaGain:z.alphaGain,beforeSpatialScore:iA,beforeGradientScore:YA,afterSpatialScore:z.processedSpatialScore,afterGradientScore:yA,suppressionGain:z.suppressionGain}),w=z.imageData,Y=z.alphaGain,R=z.processedSpatialScore,q=yA,AA=z.suppressionGain,u=u==="adaptive"?"adaptive+gain":`${u}+gain`}}o&&(e.recalibrationMs=j()-$B);let Ao=j(),V=Mn({originalImageData:n,alphaMap:s,position:a,currentSpatialScore:R,currentGradientScore:q,currentAlphaGain:Y,originalSpatialScore:Q,originalNearBlackRatio:S(n,a)});V&&(h({stage:"over-subtraction-recalibration",fromAlphaGain:Y,toAlphaGain:V.alphaGain,beforeSpatialScore:R,beforeGradientScore:q,afterSpatialScore:V.spatialScore,afterGradientScore:V.gradientScore,suppressionGain:V.suppressionGain,cost:V.cost}),w=V.imageData,Y=V.alphaGain,R=V.spatialScore,q=V.gradientScore,AA=V.suppressionGain,u=u.includes("+gain")?u:`${u}+gain`),o&&(e.overSubtractionRecalibrationMs=j()-Ao);let go=j(),X=hn({originalImageData:n,alphaMap:s,position:a,source:u,currentSpatialScore:R,currentGradientScore:q,currentAlphaGain:Y,originalSpatialScore:Q,originalGradientScore:N,originalNearBlackRatio:S(n,a)});X&&(h({stage:"dark-catalog-fine-alpha",fromAlphaGain:Y,toAlphaGain:X.alphaGain,beforeSpatialScore:R,beforeGradientScore:q,afterSpatialScore:X.spatialScore,afterGradientScore:X.gradientScore,suppressionGain:X.suppressionGain,cost:X.cost}),w=X.imageData,Y=X.alphaGain,R=X.spatialScore,q=X.gradientScore,AA=X.suppressionGain,u=u.includes("+fine-alpha")?u:`${u}+fine-alpha`),o&&(e.darkCatalogFineTuneMs=j()-go);let Bo=j(),$=Qn({originalImageData:n,alphaMap:s,position:a,currentSpatialScore:R,currentGradientScore:q,currentAlphaGain:Y,originalSpatialScore:Q,originalNearBlackRatio:S(n,a)});$&&(h({stage:"weak-positive-residual-fine-alpha",fromAlphaGain:Y,toAlphaGain:$.alphaGain,beforeSpatialScore:R,beforeGradientScore:q,afterSpatialScore:$.spatialScore,afterGradientScore:$.gradientScore,suppressionGain:$.suppressionGain,cost:$.cost}),w=$.imageData,Y=$.alphaGain,R=$.spatialScore,q=$.gradientScore,AA=$.suppressionGain,u=u.includes("+fine-alpha")?u:`${u}+fine-alpha`),o&&(e.weakAlphaFineTuneMs=j()-Bo);let oo=j(),eo=hA?bn(w,a):0;if(jn({enabled:hA,source:u,position:a,baselineSpatialScore:R,borderStd:eo})){let J=Hn({imageData:w,position:a}),z=K({imageData:J.imageData,alphaMap:s,region:{x:a.x,y:a.y,size:a.width}}),x=L({imageData:J.imageData,alphaMap:s,region:{x:a.x,y:a.y,size:a.width}}),iA=S(J.imageData,a),YA=S(w,a);Math.abs(z)<=Math.abs(R)&&iA<=YA+cA&&(w=J.imageData,R=z,q=x,AA=Q-R,u=`${u}+background-cleanup`)}o&&(e.previewBackgroundCleanupMs=j()-oo);let cg=0,Do=()=>{let J=j(),z=zn({sourceImageData:w,alphaMap:s,position:a,source:u,baselineSpatialScore:R,baselineGradientScore:q,allowAggressivePresets:H});return cg+=j()-J,z?(w=z.imageData,R=z.spatialScore,q=z.gradientScore,AA=Q-R,u=`${u}+edge-cleanup`,!0):!1},Po=j();if(hA&&!H&&R<=.3&&q>=SP){let J=S(w,a),x=fn({sourceImageData:w,alphaMap:s,position:a,alphaGain:Y,originalNearBlackRatio:J,baselineSpatialScore:R,baselineGradientScore:q,baselineShift:p??{dx:0,dy:0,scale:1},minGain:_B,shiftCandidates:SB,scaleCandidates:RB,minGradientImprovement:.04,maxSpatialDrift:.08});x&&(h({stage:"subpixel-outline-refinement",fromAlphaGain:Y,toAlphaGain:x.alphaGain,beforeSpatialScore:R,beforeGradientScore:q,afterSpatialScore:x.spatialScore,afterGradientScore:x.gradientScore,cost:x.cost}),w=x.imageData,s=x.alphaMap,Y=x.alphaGain,R=x.spatialScore,q=x.gradientScore,AA=Q-R,u=`${u}+subpixel`,m=x.shift)}o&&(e.subpixelRefinementMs=j()-Po);let ig=0;for(;hA&&ig<KP&&Do();)ig++;let no=j(),v=hA?qn({originalImageData:n,source:u,position:a,originalGradientScore:N,currentSpatialScore:R,currentGradientScore:q,getAlphaMap:g.getAlphaMap}):null;return v&&(h({stage:"small-preview-refinement",fromAlphaGain:Y,toAlphaGain:v.alphaGain,beforeSpatialScore:R,beforeGradientScore:q,afterSpatialScore:v.spatialScore,afterGradientScore:v.gradientScore,suppressionGain:v.suppressionGain,cost:v.cost}),w=v.imageData,s=v.alphaMap,a=v.position,r={logoSize:a.width,marginRight:n.width-a.x-a.width,marginBottom:n.height-a.y-a.height},Y=v.alphaGain,Q=v.originalSpatialScore,N=v.originalGradientScore,R=v.spatialScore,q=v.gradientScore,AA=Q-R,u=`${u}+small-preview-refine`),o&&(e.previewEdgeCleanupMs=cg,e.smallPreviewRefinementMs=j()-no,e.totalMs=j()-B),{imageData:w,meta:hB({position:a,config:r,adaptiveConfidence:E,originalSpatialScore:Q,originalGradientScore:N,processedSpatialScore:R,processedGradientScore:q,suppressionGain:AA,templateWarp:p,alphaGain:Y,passCount:O,attemptedPassCount:d,passStopReason:l,passes:M,source:u,decisionTier:y,applied:!0,subpixelShift:m,alphaAdjustmentStages:T,selectionDebug:dB({selectedTrial:_,selectionSource:f.source,initialConfig:C,initialPosition:wA(n.width,n.height,C)})}),debugTimings:e}}function Kn(A,g){if(typeof OffscreenCanvas<"u")return new OffscreenCanvas(A,g);if(typeof document<"u"){let B=document.createElement("canvas");return B.width=A,B.height=g,B}throw new Error("Canvas runtime not available")}function Nn(A){let g=A.getContext("2d",{willReadFrequently:!0});if(!g)throw new Error("Failed to get 2D canvas context");return g}var pA=class A{constructor(){this.alphaMaps={}}static async create(){return new A}async getAlphaMap(g){if(g==="96-20260520"){if(this.alphaMaps[g])return this.alphaMaps[g];let o=kA(g);if(!o)throw new Error(`Missing embedded alpha map for size ${g}`);return this.alphaMaps[g]=o,o}if(g!==48&&g!==96){if(this.alphaMaps[g])return this.alphaMaps[g];let o=await this.getAlphaMap(96),e=nA(o,96,g);return this.alphaMaps[g]=e,e}if(this.alphaMaps[g])return this.alphaMaps[g];let B=kA(g);if(!B)throw new Error(`Missing embedded alpha map for size ${g}`);return this.alphaMaps[g]=B,B}async removeWatermarkFromImage(g,B={}){let o=()=>typeof globalThis.performance?.now=="function"?globalThis.performance.now():Date.now(),e=Kn(g.width,g.height),D=Nn(e),P=o();D.drawImage(g,0,0);let n=o()-P,t=o(),I=D.getImageData(0,0,e.width,e.height),i=o()-t,c=await this.getAlphaMap(48),G=await this.getAlphaMap(96),C=await this.getAlphaMap("96-20260520"),r=o(),a=qB(I,{alpha48:c,alpha96:G,alpha96Variants:{20260520:C},adaptiveMode:B.adaptiveMode,debugTimings:B.debugTimings===!0,getAlphaMap:Y=>this.alphaMaps[Y]||nA(G,96,Y)}),s=o()-r,u=o();D.putImageData(a.imageData,0,0);let E=o()-u;return e.__watermarkMeta=a.meta,e.__watermarkTiming={drawMs:n,getImageDataMs:i,processWatermarkImageDataMs:s,putImageDataMs:E,processor:a.debugTimings??null},e}getWatermarkInfo(g,B){let o=KA(g,B),e=wA(g,B,o);return{size:o.logoSize,position:e,config:o}}};function xn(A){return new Promise((g,B)=>{let o=new Image;o.onload=()=>g(o),o.onerror=()=>B(new Error("Failed to decode Gemini image blob")),o.src=A})}async function Ig(A){let g=URL.createObjectURL(A);try{return await xn(g)}finally{URL.revokeObjectURL(g)}}async function Ln(A,g){if(typeof createImageBitmap!="function")throw g;try{return await createImageBitmap(A)}catch{throw g}}async function vn(A){try{return await Ig(A)}catch(g){return await Ln(A,g)}}function zB(A,g){let B=A&&typeof A=="object"?{...A}:null;return g!=null?{...B||{},processorPath:g}:B}function kn(A,g="main-thread"){return{processedBlob:A?.processedBlob||null,processedMeta:zB(A?.processedMeta||null,g)}}function KB(A={}){let{maxPasses:g,...B}=A&&typeof A=="object"?A:{};return{adaptiveMode:"always",...B}}function Fn({createEngine:A=()=>pA.create()}={}){let g=null;return async function(){return g||(g=Promise.resolve(A()).catch(o=>{throw g=null,o})),g}}function Zn({createEngine:A=()=>pA.create(),getEngine:g=null}={}){let B=typeof g=="function"?g:Fn({createEngine:A});return async function(e,D={}){let P=await B(),n=KB(D);return P.removeWatermarkFromImage(e,n)}}function Gg({createEngine:A=()=>pA.create(),encodeCanvas:g=sg,processorPath:B="main-thread"}={}){let o=Zn({createEngine:A});return async function(D,P={}){let n=await o(D,P);return{processedBlob:await g(n),processedMeta:zB(n.__watermarkMeta||null,B)}}}function NB({loadRenderable:A=vn,processRenderable:g=Gg()}={}){return async function(o,e={}){let D=await A(o);return g(D,e)}}function Jn({processMainThread:A=NB(),getWorkerProcessor:g=null,onWorkerError:B=null}={}){return async function(e,D={adaptiveMode:"always"}){let P=KB(D),n=typeof g=="function"?g():null;if(typeof n=="function")try{return await n(e,P)}catch(t){B?.(t)}return kn(await A(e,P),"main-thread")}}var Nt=NB(),xt=Jn();function Un(A){try{return JSON.stringify(A)}catch{return""}}function xB(A,g="Unknown error"){if(A instanceof Error)return A.message||g;if(typeof A=="string")return A.trim()||g;if(A&&typeof A=="object"){if(typeof A.message=="string"&&A.message.trim())return A.message.trim();if(typeof A.error=="string"&&A.error.trim())return A.error.trim();let B=Number.isFinite(A.status)?String(A.status):"",o=typeof A.statusText=="string"?A.statusText.trim():"",e=`${B} ${o}`.trim();if(e)return e;let D=Un(A);if(D&&D!=="{}")return D}return g}function rg(A,g=null){return{processedBlob:A,processedMeta:g}}async function LB(A,{invalidBlobMessage:g="Bridge processor must return a Blob"}={}){let B=A instanceof Blob?rg(A,null):rg(A?.processedBlob,A?.processedMeta??null),o=B.processedBlob;if(!(o instanceof Blob))throw new Error(g);return{processedBuffer:await o.arrayBuffer(),mimeType:o.type||"image/png",meta:B.processedMeta??null}}function vB({targetWindow:A=globalThis.window||null,bridgeFlag:g,createHandler:B}={}){if(!A||typeof A.addEventListener!="function")return null;if(!g)throw new Error("bridgeFlag is required");if(A[g])return A[g];if(typeof B!="function")throw new Error("createHandler must be a function");let o=B(),e=D=>{o(D)};return A.addEventListener("message",e),A[g]={handler:o,dispose(){A.removeEventListener?.("message",e),delete A[g]}},A[g]}var Wn="gwr:page-process-request",kB="gwr:page-process-response",Vn="__gwrPageProcessBridgeInstalled__";function Xn(A,g){if(!g||!A||A===g)return!0;try{if(A.window===g||A.self===g)return!0}catch{}try{if(g.window===A||g.self===A)return!0}catch{}return!1}function $n({targetWindow:A=globalThis.window||null,processWatermarkBlob:g,removeWatermarkFromBlob:B,logger:o=console}={}){return async function(D){if(!D?.data||D.data.type!==Wn||!Xn(D?.source,A)||!A||typeof A.postMessage!="function")return;let P=typeof D.data.requestId=="string"?D.data.requestId:"",n=typeof D.data.action=="string"?D.data.action:"";if(!(!P||!n))try{let t=new Blob([D.data.inputBuffer],{type:D.data.mimeType||"image/png"}),I;if(n==="process-watermark-blob"){if(typeof g!="function")throw new Error("processWatermarkBlob page bridge handler unavailable");I=await g(t,D.data.options||{})}else if(n==="remove-watermark-blob"){if(typeof B!="function")throw new Error("removeWatermarkFromBlob page bridge handler unavailable");I=await B(t,D.data.options||{})}else throw new Error(`Unknown page bridge action: ${n}`);let i=await LB(I,{invalidBlobMessage:"Page bridge processor must return a Blob"});A.postMessage({type:kB,requestId:P,ok:!0,action:n,result:i},"*",[i.processedBuffer])}catch(t){o?.warn?.("[Gemini Watermark Remover] Page bridge request failed:",t),A.postMessage({type:kB,requestId:P,ok:!1,action:n,error:xB(t,"Page bridge failed")},"*")}}}function FB(A={}){let{targetWindow:g=globalThis.window||null}=A;return vB({targetWindow:g,bridgeFlag:Vn,createHandler(){return $n({...A,targetWindow:g})}})}var TA="__gwrPageProcessRuntimeInstalled__";function ZB({targetWindow:A=globalThis.window||null,logger:g=console}={}){if(!A)return null;if(A[TA])return A[TA];let B=Gg({processorPath:null});async function o(P,n={}){let t=await Ig(P),I=await B(t,n);return{processedBlob:I?.processedBlob||null,processedMeta:I?.processedMeta||null}}async function e(P,n={}){return(await o(P,n)).processedBlob}let D=FB({targetWindow:A,processWatermarkBlob:o,removeWatermarkFromBlob:e,logger:g});return A[TA]={bridge:D,processWatermarkBlob:o,removeWatermarkFromBlob:e,dispose(){D?.dispose?.(),delete A[TA]}},A[TA]}ZB({targetWindow:window,logger:console});})();\n' : "";
  function shouldSkipFrame(targetWindow) {
    if (!targetWindow) {
      return false;
    }
    try {
      return targetWindow.top && targetWindow.top !== targetWindow.self;
    } catch {
      return false;
    }
  }
  function isPreviewReplacementEnabled(targetWindow) {
    try {
      return targetWindow?.localStorage?.getItem("__gwr_enable_preview_replacement__") !== "0";
    } catch {
      return true;
    }
  }
  async function initGeminiWatermarkRemoverUserscript() {
    try {
      const targetWindow = typeof window === "object" && window ? window : window;
      if (shouldSkipFrame(targetWindow)) {
        return;
      }
      console.log("[Gemini Watermark Remover] Initializing...");
      const originalPageFetch = typeof window?.fetch === "function" ? window.fetch.bind(window) : null;
      const userscriptRequest = typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : globalThis.GM_xmlhttpRequest;
      const previewBlobFetcher = createUserscriptBlobFetcher({
        gmRequest: userscriptRequest,
        fallbackFetch: originalPageFetch
      });
      const processingRuntime = createUserscriptProcessingRuntime({
        workerCode: USERSCRIPT_WORKER_CODE,
        env: globalThis,
        logger: console
      });
      const imageSessionStore = getDefaultImageSessionStore();
      const actionContextResolver = createGeminiActionContextResolver({
        targetWindow,
        imageSessionStore
      });
      let pageProcessClient = null;
      const processPreviewBlobAtBestPath = async (blob, options = {}) => {
        const result = pageProcessClient?.processWatermarkBlob ? await pageProcessClient.processWatermarkBlob(blob, options) : await processingRuntime.processWatermarkBlob(blob, options);
        return result.processedBlob;
      };
      const processClipboardImageBlobAtBestPath = (blob, options = {}) => pageProcessClient?.processWatermarkBlob ? pageProcessClient.processWatermarkBlob(blob, options) : processingRuntime.processWatermarkBlob(blob, options);
      const removeWatermarkFromBestAvailablePath = (blob, options = {}) => pageProcessClient?.removeWatermarkFromBlob ? pageProcessClient.removeWatermarkFromBlob(blob, options) : processingRuntime.removeWatermarkFromBlob(blob, options);
      const handleOriginalAssetDiscovered = (payload = {}) => {
        const sourceUrl = payload.normalizedUrl || payload.discoveredUrl || "";
        const resolvedActionContext = resolveCompatibleActionContextFromPayload(payload);
        const assetIds = resolvedActionContext?.assetIds;
        if (!assetIds || !sourceUrl) return;
        bindOriginalAssetUrlToImages({
          root: targetWindow.document || document,
          assetIds,
          sourceUrl,
          imageSessionStore
        });
      };
      const handleRpcAssetDiscovered = (payload) => {
        handleOriginalAssetDiscovered({
          ...payload,
          normalizedUrl: payload?.discoveredUrl || ""
        });
      };
      const handleActionCriticalFailure = () => {
        showUserNotice(targetWindow, GWR_ORIGINAL_ASSET_REFRESH_MESSAGE);
      };
      const storeProcessedBlobResolved = (payload = {}, {
        slot = "full",
        processedFrom = "processed"
      } = {}) => {
        const resolvedActionContext = resolveCompatibleActionContextFromPayload(payload);
        const processedBlob = payload?.processedBlob instanceof Blob ? payload.processedBlob : null;
        const sessionKey = (typeof resolvedActionContext?.sessionKey === "string" ? resolvedActionContext.sessionKey.trim() : "") || imageSessionStore.getOrCreateByAssetIds(resolvedActionContext?.assetIds);
        const urlApi = targetWindow?.URL || globalThis.URL;
        if (!processedBlob || !sessionKey || typeof urlApi?.createObjectURL !== "function") {
          return;
        }
        const previousObjectUrl = imageSessionStore.getSnapshot(sessionKey)?.derived?.processedSlots?.[slot]?.objectUrl || "";
        const nextObjectUrl = urlApi.createObjectURL(processedBlob);
        if (previousObjectUrl && previousObjectUrl !== nextObjectUrl && typeof urlApi?.revokeObjectURL === "function") {
          urlApi.revokeObjectURL(previousObjectUrl);
        }
        imageSessionStore.updateProcessedResult(sessionKey, {
          slot,
          objectUrl: nextObjectUrl,
          blob: processedBlob,
          blobType: processedBlob.type || "image/png",
          processedFrom
        });
      };
      const handlePreviewBlobResolved = (payload = {}) => {
        const resolvedActionContext = resolveCompatibleActionContextFromPayload(payload);
        const sessionKey = (typeof resolvedActionContext?.sessionKey === "string" ? resolvedActionContext.sessionKey.trim() : "") || imageSessionStore.getOrCreateByAssetIds(resolvedActionContext?.assetIds);
        if (sessionKey && typeof payload?.normalizedUrl === "string" && payload.normalizedUrl.trim()) {
          imageSessionStore.updateSourceSnapshot?.(sessionKey, {
            sourceUrl: payload.normalizedUrl.trim(),
            isPreviewSource: true
          });
        }
        storeProcessedBlobResolved(payload, {
          slot: "preview",
          processedFrom: "request-preview"
        });
        bindProcessedPreviewResultToImages({
          root: targetWindow.document || document,
          sourceUrl: payload?.normalizedUrl || "",
          processedBlob: payload?.processedBlob || null,
          processedMeta: null,
          processedFrom: "request-preview",
          sessionKey,
          assetIds: resolvedActionContext?.assetIds || null,
          imageSessionStore
        });
      };
      const resolvePreviewRequestActionContext = ({ url = "", normalizedUrl = "" } = {}) => {
        const targetUrl = normalizedUrl || url;
        const imageElement = findGeminiImageElementForSourceUrl(targetWindow.document || document, targetUrl);
        return actionContextResolver.resolveActionContext(imageElement, {
          action: "display"
        });
      };
      const handleProcessedBlobResolved = (payload = {}) => {
        const resolvedActionContext = resolveCompatibleActionContextFromPayload(payload);
        storeProcessedBlobResolved(payload, {
          slot: "full",
          processedFrom: resolvedActionContext?.action === "clipboard" ? "original-clipboard" : "original-download"
        });
      };
      const downloadIntentGate = createGeminiDownloadIntentGate({
        targetWindow,
        resolveActionContext: (target) => {
          const intentAction = resolveGeminiActionKind(target) || "clipboard";
          const sessionContext = actionContextResolver.resolveActionContext(target, {
            action: intentAction
          });
          return {
            action: intentAction,
            target,
            assetIds: sessionContext.assetIds,
            sessionKey: sessionContext.sessionKey,
            resource: sessionContext.resource,
            imageElement: sessionContext.imageElement || actionContextResolver.resolveImageElement({
              target,
              assetIds: sessionContext.assetIds
            })
          };
        }
      });
      const downloadRpcFetch = createGeminiDownloadRpcFetchHook({
        originalFetch: targetWindow.fetch.bind(targetWindow),
        getActionContext: () => downloadIntentGate.getRecentActionContext(),
        onOriginalAssetDiscovered: handleRpcAssetDiscovered,
        logger: console
      });
      const previewFetch = createGeminiDownloadFetchHook({
        originalFetch: downloadRpcFetch,
        isTargetUrl: isGeminiDisplayPreviewAssetUrl,
        normalizeUrl: normalizeGoogleusercontentImageUrl,
        getActionContext: resolvePreviewRequestActionContext,
        processBlob: processPreviewBlobAtBestPath,
        shouldProcessRequest: ({ url = "" } = {}) => isGeminiDisplayPreviewAssetUrl(url),
        failOpenOnProcessingError: true,
        onProcessedBlobResolved: handlePreviewBlobResolved,
        logger: console
      });
      installGeminiDownloadRpcXmlHttpRequestHook(targetWindow, {
        getActionContext: () => downloadIntentGate.getRecentActionContext(),
        onOriginalAssetDiscovered: handleRpcAssetDiscovered,
        logger: console
      });
      installGeminiDownloadHook(targetWindow, {
        originalFetch: previewFetch,
        intentGate: downloadIntentGate,
        isTargetUrl: isGeminiOriginalAssetUrl,
        normalizeUrl: normalizeGoogleusercontentImageUrl,
        processBlob: removeWatermarkFromBestAvailablePath,
        onOriginalAssetDiscovered: handleOriginalAssetDiscovered,
        onProcessedBlobResolved: handleProcessedBlobResolved,
        onActionCriticalFailure: handleActionCriticalFailure,
        logger: console
      });
      const disposeClipboardHook = installGeminiClipboardImageHook(targetWindow, {
        getActionContext: () => downloadIntentGate.getRecentActionContext(),
        imageSessionStore,
        onProcessedBlobResolved: handleProcessedBlobResolved,
        onActionCriticalFailure: handleActionCriticalFailure,
        processClipboardImageBlob: (blob, { actionContext } = {}) => processClipboardImageBlobAtBestPath(blob, { actionContext }),
        resolveImageElement: (actionContext) => actionContextResolver.resolveImageElement(actionContext),
        logger: console
      });
      await requestGeminiConversationHistoryBindings({
        targetWindow,
        fetchImpl: targetWindow.fetch.bind(targetWindow),
        onResponseText: async (responseText, { request }) => {
          for (const binding of extractGeminiAssetBindingsFromResponseText(responseText)) {
            handleRpcAssetDiscovered(appendCompatibleActionContext({
              rpcUrl: request?.url || "",
              discoveredUrl: binding.discoveredUrl
            }, {
              assetIds: binding.assetIds
            }));
          }
        },
        logger: console
      });
      await processingRuntime.initialize();
      await installInjectedPageProcessorRuntime({
        targetWindow,
        scriptCode: USERSCRIPT_PAGE_PROCESSOR_CODE,
        logger: console
      });
      pageProcessClient = createPageProcessBridgeClient({
        targetWindow,
        logger: console,
        fallbackProcessWatermarkBlob: processingRuntime.processWatermarkBlob,
        fallbackRemoveWatermarkFromBlob: processingRuntime.removeWatermarkFromBlob
      });
      installUserscriptProcessBridge({
        targetWindow,
        processWatermarkBlob: processingRuntime.processWatermarkBlob,
        removeWatermarkFromBlob: processingRuntime.removeWatermarkFromBlob,
        logger: console
      });
      const pageImageReplacementController = isPreviewReplacementEnabled(targetWindow) ? installPageImageReplacement({
        imageSessionStore,
        logger: console,
        fetchPreviewBlob: previewBlobFetcher,
        processWatermarkBlobImpl: pageProcessClient.processWatermarkBlob,
        removeWatermarkFromBlobImpl: pageProcessClient.removeWatermarkFromBlob
      }) : null;
      window.addEventListener("beforeunload", () => {
        pageImageReplacementController?.dispose?.();
        disposeClipboardHook();
        downloadIntentGate.dispose();
        processingRuntime.dispose("beforeunload");
      });
      console.log("[Gemini Watermark Remover] Ready");
    } catch (error) {
      console.error("[Gemini Watermark Remover] Initialization failed:", error);
    }
  }
  if (true) {
    void initGeminiWatermarkRemoverUserscript();
  }
})();
