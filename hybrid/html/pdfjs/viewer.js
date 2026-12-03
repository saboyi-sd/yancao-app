(function () {
  'use strict';

  var params = new URLSearchParams(window.location.search);
  var fileUrl = params.get('file') || '';
  var documentTitle = params.get('title') || 'PDF文档';
  var titleElement = document.getElementById('document-title');
  var pagesElement = document.getElementById('pages');
  var scrollElement = document.getElementById('scroll-container');
  var loadingElement = document.getElementById('loading');
  var loadingMessageElement = document.getElementById('loading-message');
  var errorElement = document.getElementById('error');
  var errorMessageElement = document.getElementById('error-message');
  var retryButton = document.getElementById('retry');
  var zoomOutButton = document.getElementById('zoom-out');
  var zoomInButton = document.getElementById('zoom-in');
  var zoomLabel = document.getElementById('zoom-label');
  var pageIndicator = document.getElementById('page-indicator');
  var zoomLevels = [0.75, 1, 1.25, 1.5, 2];
  var cacheDatabaseName = 'yancao-pdf-cache-v1';
  var cacheStoreName = 'documents';
  var cacheTtl = 30 * 24 * 60 * 60 * 1000;
  var maxCacheBytes = 50 * 1024 * 1024;
  var zoomIndex = 1;
  var pdfDocument = null;
  var cacheDatabasePromise = null;
  var observer = null;
  var loadSequence = 0;
  var scrollFrame = 0;
  var resizeTimer = 0;
  var lastViewportWidth = window.innerWidth;
  var renderedPages = Object.create(null);

  document.title = documentTitle;
  titleElement.textContent = documentTitle;

  if (!window.pdfjsLib) {
    showError('PDF 阅读组件加载失败，请重新打开页面。');
    return;
  }

  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.js', window.location.href).href;

  if (!fileUrl) {
    showError('没有找到 PDF 文件地址。');
    return;
  }

  retryButton.addEventListener('click', function () {
    loadDocument();
  });

  zoomOutButton.addEventListener('click', function () {
    setZoom(zoomIndex - 1);
  });

  zoomInButton.addEventListener('click', function () {
    setZoom(zoomIndex + 1);
  });

  scrollElement.addEventListener('scroll', schedulePageIndicatorUpdate, { passive: true });
  window.addEventListener('resize', function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      if (Math.abs(window.innerWidth - lastViewportWidth) < 24) {
        return;
      }
      lastViewportWidth = window.innerWidth;
      rebuildPages();
    }, 240);
  });

  loadDocument();

  function loadDocument() {
    var sequence = ++loadSequence;
    showLoading('正在加载文档...');
    destroyCurrentDocument();

    resolveDocumentSource().then(function (documentSource) {
      if (sequence !== loadSequence) {
        return null;
      }
      return pdfjsLib.getDocument(Object.assign({}, documentSource, {
        cMapUrl: new URL('cmaps/', window.location.href).href,
        cMapPacked: true,
        standardFontDataUrl: new URL('standard_fonts/', window.location.href).href
      })).promise;
    }).then(function (document) {
      if (!document) {
        return;
      }

      if (sequence !== loadSequence) {
        document.destroy();
        return;
      }
      pdfDocument = document;
      hideError();
      hideLoading();
      rebuildPages();
    }).catch(function (error) {
      if (sequence !== loadSequence) {
        return;
      }
      console.error('PDF load failed:', error);
      var message = error && error.message ? error.message : '请检查网络和文件地址后重试。';
      showError(message);
    });
  }

  function resolveDocumentSource() {
    return readCachedDocument().then(function (cachedDocument) {
      if (cachedDocument && Date.now() - cachedDocument.cachedAt < cacheTtl) {
        showLoading('正在打开本地文档...');
        return { data: cachedDocument.data };
      }

      showLoading('正在加载文档，首次打开会缓存到本地...');
      return fetchDocumentData().then(function (data) {
        var cacheWrite = data.byteLength <= maxCacheBytes
          ? writeCachedDocument(data).catch(function () {})
          : Promise.resolve();
        return cacheWrite.then(function () {
          return { data: data };
        });
      }).catch(function (error) {
        if (cachedDocument) {
          console.warn('PDF network load failed, using stale cache:', error);
          return { data: cachedDocument.data };
        }
        console.warn('PDF cache unavailable, falling back to PDF.js URL loading:', error);
        return { url: fileUrl };
      });
    });
  }

  function fetchDocumentData() {
    return fetch(fileUrl, { cache: 'force-cache' }).then(function (response) {
      if (!response.ok) {
        throw new Error('HTTP ' + response.status);
      }
      return response.arrayBuffer();
    });
  }

  function openCacheDatabase() {
    if (!('indexedDB' in window)) {
      return Promise.resolve(null);
    }
    if (!cacheDatabasePromise) {
      cacheDatabasePromise = new Promise(function (resolve, reject) {
        var request = window.indexedDB.open(cacheDatabaseName, 1);
        request.onupgradeneeded = function () {
          var database = request.result;
          if (!database.objectStoreNames.contains(cacheStoreName)) {
            database.createObjectStore(cacheStoreName, { keyPath: 'url' });
          }
        };
        request.onsuccess = function () {
          resolve(request.result);
        };
        request.onerror = function () {
          reject(request.error || new Error('IndexedDB open failed'));
        };
      });
    }
    return cacheDatabasePromise;
  }

  function readCachedDocument() {
    return openCacheDatabase().then(function (database) {
      if (!database) {
        return null;
      }
      return new Promise(function (resolve, reject) {
        var transaction = database.transaction(cacheStoreName, 'readonly');
        var request = transaction.objectStore(cacheStoreName).get(fileUrl);
        request.onsuccess = function () {
          resolve(request.result || null);
        };
        request.onerror = function () {
          reject(request.error || new Error('IndexedDB read failed'));
        };
      });
    }).catch(function () {
      return null;
    });
  }

  function writeCachedDocument(data) {
    return openCacheDatabase().then(function (database) {
      if (!database) {
        return;
      }
      return new Promise(function (resolve, reject) {
        var transaction = database.transaction(cacheStoreName, 'readwrite');
        var store = transaction.objectStore(cacheStoreName);
        store.put({
          url: fileUrl,
          data: data,
          size: data.byteLength,
          cachedAt: Date.now()
        });
        cleanupExpiredCache(store);
        transaction.oncomplete = function () {
          resolve();
        };
        transaction.onerror = function () {
          reject(transaction.error || new Error('IndexedDB write failed'));
        };
      });
    });
  }

  function cleanupExpiredCache(store) {
    var request = store.openCursor();
    var expirationTime = Date.now() - cacheTtl;
    request.onsuccess = function () {
      var cursor = request.result;
      if (!cursor) {
        return;
      }
      if (!cursor.value.cachedAt || cursor.value.cachedAt < expirationTime) {
        cursor.delete();
      }
      cursor.continue();
    };
  }

  function destroyCurrentDocument() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    renderedPages = Object.create(null);
    pagesElement.replaceChildren();
    pageIndicator.textContent = '0 / 0';

    if (pdfDocument) {
      var documentToDestroy = pdfDocument;
      pdfDocument = null;
      documentToDestroy.destroy();
    }
  }

  function rebuildPages() {
    if (!pdfDocument) {
      return;
    }

    if (observer) {
      observer.disconnect();
      observer = null;
    }
    renderedPages = Object.create(null);
    pagesElement.replaceChildren();
    pageIndicator.textContent = '1 / ' + pdfDocument.numPages;

    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(handlePageIntersection, {
        root: scrollElement,
        rootMargin: '600px 0px',
        threshold: 0.01
      });
    }

    for (var pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
      var shell = document.createElement('article');
      shell.className = 'page-shell';
      shell.dataset.pageNumber = String(pageNumber);

      var placeholder = document.createElement('div');
      placeholder.className = 'page-placeholder';
      placeholder.textContent = '第 ' + pageNumber + ' 页';
      shell.appendChild(placeholder);
      pagesElement.appendChild(shell);

      if (observer) {
        observer.observe(shell);
      } else {
        renderPage(shell, pageNumber);
      }
    }

    schedulePageIndicatorUpdate();
  }

  function handlePageIntersection(entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) {
        return;
      }
      var shell = entry.target;
      var pageNumber = Number(shell.dataset.pageNumber);
      renderPage(shell, pageNumber);
    });
  }

  function renderPage(shell, pageNumber) {
    if (!pdfDocument || shell.dataset.rendered === 'true' || shell.dataset.rendering === 'true') {
      return;
    }

    shell.dataset.rendering = 'true';

    pdfDocument.getPage(pageNumber).then(function (page) {
      if (!shell.isConnected || !pdfDocument) {
        return;
      }

      var availableWidth = Math.max(240, scrollElement.clientWidth - 24);
      var baseViewport = page.getViewport({ scale: 1 });
      var fitScale = availableWidth / baseViewport.width;
      var cssScale = fitScale * zoomLevels[zoomIndex];
      var cssViewport = page.getViewport({ scale: cssScale });
      var pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      var renderViewport = page.getViewport({ scale: cssScale * pixelRatio });
      var canvas = document.createElement('canvas');
      var context = canvas.getContext('2d', { alpha: false });

      canvas.width = Math.ceil(renderViewport.width);
      canvas.height = Math.ceil(renderViewport.height);
      canvas.style.width = Math.ceil(cssViewport.width) + 'px';
      canvas.style.height = Math.ceil(cssViewport.height) + 'px';
      shell.style.width = Math.ceil(cssViewport.width) + 'px';
      shell.style.height = Math.ceil(cssViewport.height) + 'px';
      shell.appendChild(canvas);

      return page.render({
        canvasContext: context,
        viewport: renderViewport,
        intent: 'display'
      }).promise.then(function () {
        shell.dataset.rendered = 'true';
        shell.classList.add('rendered');
        renderedPages[pageNumber] = true;
        if (observer) {
          observer.unobserve(shell);
        }
      });
    }).catch(function (error) {
      console.error('PDF page render failed:', pageNumber, error);
      shell.classList.add('page-error');
      shell.textContent = '第 ' + pageNumber + ' 页加载失败';
    }).finally(function () {
      delete shell.dataset.rendering;
    });
  }

  function setZoom(nextIndex) {
    var boundedIndex = Math.max(0, Math.min(zoomLevels.length - 1, nextIndex));
    if (boundedIndex === zoomIndex) {
      return;
    }
    zoomIndex = boundedIndex;
    updateZoomControls();
    rebuildPages();
  }

  function updateZoomControls() {
    zoomLabel.textContent = Math.round(zoomLevels[zoomIndex] * 100) + '%';
    zoomOutButton.disabled = zoomIndex === 0;
    zoomInButton.disabled = zoomIndex === zoomLevels.length - 1;
  }

  function schedulePageIndicatorUpdate() {
    if (scrollFrame) {
      return;
    }
    scrollFrame = window.requestAnimationFrame(function () {
      scrollFrame = 0;
      updatePageIndicator();
    });
  }

  function updatePageIndicator() {
    if (!pdfDocument) {
      return;
    }

    var shells = pagesElement.querySelectorAll('.page-shell');
    if (!shells.length) {
      pageIndicator.textContent = '0 / ' + pdfDocument.numPages;
      return;
    }

    var viewportCenter = scrollElement.scrollTop + scrollElement.clientHeight / 2;
    var currentPage = 1;
    var closestDistance = Number.POSITIVE_INFINITY;

    shells.forEach(function (shell) {
      var shellCenter = shell.offsetTop + shell.offsetHeight / 2;
      var distance = Math.abs(shellCenter - viewportCenter);
      if (distance < closestDistance) {
        closestDistance = distance;
        currentPage = Number(shell.dataset.pageNumber);
      }
    });

    pageIndicator.textContent = currentPage + ' / ' + pdfDocument.numPages;
  }

  function showLoading(message) {
    loadingMessageElement.textContent = message || '正在加载文档...';
    loadingElement.classList.remove('hidden');
    errorElement.classList.add('hidden');
  }

  function hideLoading() {
    loadingElement.classList.add('hidden');
  }

  function showError(message) {
    hideLoading();
    errorMessageElement.textContent = message || '请检查网络和文件地址后重试。';
    errorElement.classList.remove('hidden');
  }

  function hideError() {
    errorElement.classList.add('hidden');
  }

  updateZoomControls();
})();
