(function () {
  'use strict';
  var batchSize = 24;
  var browser = document.querySelector('[data-species-browser]');
  if (browser) {
    var cards = Array.from(browser.querySelectorAll('[data-species-card]'));
    var search = browser.querySelector('[data-species-search]');
    var category = browser.querySelector('[data-category-filter]');
    var group = browser.querySelector('[data-group-filter]');
    var country = browser.querySelector('[data-country-filter]');
    var state = browser.querySelector('[data-state-filter]');
    var place = browser.querySelector('[data-place-filter]');
    var locations = new Map(cards.map(function (card) {
      return [card, JSON.parse(card.dataset.locations || '[]')];
    }));
    var highlights = browser.querySelector('[data-gallery-highlights]');
    var more = browser.querySelector('[data-species-more]');
    var limit = batchSize;
    function matchesArea(location) {
      return (!country || !country.value || location.country === country.value) &&
        (!state || !state.value || location.state === state.value);
    }
    function locationActive() {
      return Boolean((country && country.value) || (state && state.value) || (place && place.value));
    }
    function fillLocations(control, field, include, allLabel) {
      var selected = control.value;
      var counts = new Map();
      cards.forEach(function (card) {
        // Count albums once even when several of their locations share a state.
        var values = new Set(locations.get(card).filter(include).map(function (location) {
          return location[field];
        }).filter(Boolean));
        values.forEach(function (value) { counts.set(value, (counts.get(value) || 0) + 1); });
      });
      control.replaceChildren();
      function addOption(value, label) {
        var option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        control.appendChild(option);
      }
      addOption('', allLabel);
      Array.from(counts.keys()).sort(function (a, b) { return a.localeCompare(b); }).forEach(function (value) {
        addOption(value, value + ' (' + counts.get(value) + ')');
      });
      control.value = counts.has(selected) ? selected : '';
    }
    function refreshLocations() {
      if (!country || !state || !place) { return; }
      fillLocations(country, 'country', function () { return true; }, 'All countries');
      fillLocations(state, 'state', function (location) {
        return !country.value || location.country === country.value;
      }, 'All states / regions');
      fillLocations(place, 'name', matchesArea, 'All locations');
    }
    function filterSpecies() {
      var query = search.value.trim().toLocaleLowerCase();
      var birdGroupsAvailable = !category.value || category.value === 'Birds';
      browser.querySelector('[data-bird-group-label]').hidden = !birdGroupsAvailable;
      if (!birdGroupsAvailable) { group.value = ''; }
      if (highlights) {
        highlights.hidden = Boolean(query || category.value || group.value || locationActive());
      }
      var matches = cards.filter(function (card) {
        return card.dataset.name.toLocaleLowerCase().includes(query) &&
          (!category.value || card.dataset.category === category.value) &&
          (!group.value || card.dataset.group === group.value) &&
          (!locationActive() || locations.get(card).some(function (location) {
            // Country, state, and place must belong to the same photo location.
            return matchesArea(location) && (!place || !place.value || location.name === place.value);
          }));
      });
      cards.forEach(function (card) { card.hidden = true; });
      matches.slice(0, limit).forEach(function (card) { card.hidden = false; });
      browser.querySelector('[data-species-results]').textContent =
        'Showing ' + Math.min(limit, matches.length) + ' of ' + matches.length + ' albums';
      browser.querySelector('[data-species-empty]').hidden = matches.length !== 0;
      more.hidden = limit >= matches.length;
    }
    [search, category, group, country, state, place].filter(Boolean).forEach(function (control) {
      control.addEventListener(control === search ? 'input' : 'change', function () {
        if (control === country || control === state) { refreshLocations(); }
        limit = batchSize;
        filterSpecies();
      });
    });
    more.addEventListener('click', function () { limit += batchSize; filterSpecies(); });
    // Keep the originating filters and expanded batches for each visited album.
    var controls = [search, category, group, country, state, place];
    browser.querySelectorAll('[data-album-slug]').forEach(function (card) {
      function rememberGallery() {
        try {
          window.sessionStorage.setItem('wildlife-return-' + card.dataset.albumSlug, JSON.stringify({
            target: card.id,
            filters: controls.map(function (control) { return control ? control.value : ''; }),
            limit: limit
          }));
        } catch (error) { /* Gallery links also work when storage is unavailable. */ }
      }
      card.addEventListener('click', rememberGallery);
      card.addEventListener('auxclick', rememberGallery);
    });
    browser.querySelector('.wildlife-filters').hidden = false;
    refreshLocations();
    function restoreGalleryPosition() {
      var returnSlug = new URLSearchParams(window.location.search || '').get('species');
      var returnId = (window.location.hash || '').slice(1);
      if (returnSlug) { returnId = 'species-' + returnSlug; }
      else { returnSlug = returnId.indexOf('species-') === 0 ? returnId.slice(8) : ''; }
      if (!returnSlug) { return; }
      var target = document.getElementById(returnId);
      var saved = null;
      try {
        saved = JSON.parse(window.sessionStorage.getItem('wildlife-return-' + returnSlug));
      } catch (error) { /* Fall back to the species anchor. */ }
      if (saved && Array.isArray(saved.filters)) {
        controls.forEach(function (control, index) {
          if (control) {
            control.value = saved.filters[index] || '';
            if (control === country || control === state) { refreshLocations(); }
          }
        });
        limit = Math.max(batchSize, Number(saved.limit) || batchSize);
        target = document.getElementById(saved.target) || target;
      }
      if (!target || !browser.contains(target)) { return; }

      // Reveal the target before scrolling, including batches not yet expanded.
      // Use its position among filtered matches, not the unfiltered collection.
      limit = cards.length;
      filterSpecies();
      if (target.hidden || (highlights && highlights.hidden && highlights.contains(target))) {
        controls.forEach(function (control) { if (control) control.value = ''; });
        refreshLocations();
        filterSpecies();
      }
      var visibleCards = cards.filter(function (card) { return !card.hidden; });
      var required = Math.ceil((visibleCards.indexOf(target) + 1) / batchSize) * batchSize;
      limit = Math.max(batchSize, required, saved ? Number(saved.limit) || 0 : 0);
      filterSpecies();
      window.requestAnimationFrame(function () {
        target.scrollIntoView({ block: 'center', behavior: 'instant' });
        target.focus({ preventScroll: true });
      });
    }
    filterSpecies();
    restoreGalleryPosition();
    // Fragment navigation and restored pages do not rerun this script. On a
    // fresh load, restore again after images and browser scroll restoration.
    window.addEventListener('pageshow', restoreGalleryPosition);
    window.addEventListener('hashchange', restoreGalleryPosition);

  }

  var album = document.querySelector('[data-species-album]');
  if (!album) { return; }
  var photos = Array.from(album.querySelectorAll('[data-photo]'));
  var photoLimit = batchSize;
  var photoMore = album.querySelector('[data-photos-more]');
  function showPhotos() {
    photos.forEach(function (photo, index) { photo.hidden = index >= photoLimit; });
    album.querySelector('[data-photo-results]').textContent =
      'Showing ' + Math.min(photoLimit, photos.length) + ' of ' + photos.length + ' photographs';
    photoMore.hidden = photoLimit >= photos.length;
  }
  photoMore.addEventListener('click', function () { photoLimit += batchSize; showPhotos(); });
  showPhotos();

  var viewer = album.querySelector('[data-photo-viewer]');
  var viewerImage = viewer.querySelector('[data-viewer-image]');
  var currentIndex = 0;
  var opener = null;
  function displayPhoto(index) {
    currentIndex = index;
    var photo = photos[index];
    var button = photo.querySelector('[data-open-photo]');
    var caption = photo.querySelector('.wildlife-caption').textContent;
    var camera = photo.querySelector('[data-camera-info]');
    viewerImage.src = button.dataset.full;
    viewerImage.alt = button.dataset.alt || caption;
    viewer.querySelector('[data-viewer-caption]').textContent = caption;
    viewer.querySelector('[data-viewer-context]').textContent = photo.querySelector('.wildlife-photo-context').textContent;
    // A clone retains the line break between equipment and exposure settings.
    var cameraTarget = viewer.querySelector('[data-viewer-camera]');
    cameraTarget.replaceChildren();
    if (camera) { cameraTarget.appendChild(camera.cloneNode(true)); }
    viewer.querySelector('[data-viewer-count]').textContent = (index + 1) + ' / ' + photos.length;
    viewer.querySelector('[data-viewer-original]').href = button.dataset.full;
    viewer.querySelector('[data-viewer-previous]').disabled = index === 0;
    viewer.querySelector('[data-viewer-next]').disabled = index === photos.length - 1;
  }
  photos.forEach(function (photo, index) {
    photo.querySelector('[data-open-photo]').addEventListener('click', function (event) {
      if (typeof viewer.showModal !== 'function') {
        window.location.href = event.currentTarget.dataset.full;
        return;
      }
      opener = event.currentTarget;
      displayPhoto(index);
      viewer.showModal();
    });
  });
  viewer.querySelector('[data-viewer-close]').addEventListener('click', function () { viewer.close(); });
  viewer.querySelector('[data-viewer-previous]').addEventListener('click', function () {
    if (currentIndex > 0) { displayPhoto(currentIndex - 1); }
  });
  viewer.querySelector('[data-viewer-next]').addEventListener('click', function () {
    if (currentIndex < photos.length - 1) { displayPhoto(currentIndex + 1); }
  });
  viewer.addEventListener('keydown', function (event) {
    if (event.key === 'ArrowLeft' && currentIndex > 0) { event.preventDefault(); displayPhoto(currentIndex - 1); }
    if (event.key === 'ArrowRight' && currentIndex < photos.length - 1) { event.preventDefault(); displayPhoto(currentIndex + 1); }
  });
  viewer.addEventListener('click', function (event) {
    var bounds = viewer.getBoundingClientRect();
    if (event.target === viewer && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) {
      viewer.close();
    }
  });
  viewer.addEventListener('close', function () {
    viewerImage.removeAttribute('src');
    if (opener) { opener.focus(); }
  });
})();
