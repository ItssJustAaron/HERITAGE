(() => {
  const bookingForm = document.querySelector('#quote-form');
  if (!bookingForm) return;
  for (const name of ['collection', 'delivery']) {
    const input = bookingForm.elements.namedItem(name);
    const list = document.querySelector('#' + name + '-postcodes');
    const status = document.querySelector('#' + name + '-status');
    const map = document.querySelector('#' + name + '-map');
    const button = document.querySelector('[data-location="' + name + '"]');
    let timer, controller, revision = 0;
    const compact = value => value.replace(/\s/g, '').toUpperCase();
    const fullPostcode = value => /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(compact(value));
    function clear() {
      clearTimeout(timer);
      if (controller) controller.abort();
      revision++;
      list.replaceChildren();
      map.hidden = true;
      map.querySelector('iframe').removeAttribute('src');
      map.querySelector('a').removeAttribute('href');
      status.textContent = '';
    }
    async function lookup(exact) {
      const value = input.value.trim();
      if (value.length < 2) return;
      if (controller) controller.abort();
      controller = new AbortController();
      const activeController = controller;
      const request = ++revision;
      const timeout = setTimeout(() => activeController.abort(), 8000);
      status.textContent = exact ? 'Finding postcode…' : 'Searching UK postcodes…';
      try {
        const path = exact
          ? '/' + encodeURIComponent(compact(value))
          : '?query=' + encodeURIComponent(compact(value)) + '&limit=8';
        const response = await fetch('https://api.postcodes.io/postcodes' + path, {signal: activeController.signal, credentials: 'omit'});
        const data = await response.json();
        if (request !== revision) return;
        if (!response.ok || !data.result || (!exact && !data.result.length)) {
          status.textContent = 'No UK postcode found. Check the postcode or enter the location manually.';
          return;
        }
        if (!exact) {
          list.replaceChildren(...data.result.map(place => {
            const option = document.createElement('option');
            option.value = place.postcode;
            option.label = place.admin_district || place.country || '';
            return option;
          }));
          status.textContent = 'Choose a postcode suggestion to show its location.';
          return;
        }
        const place = data.result;
        if (!Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) {
          status.textContent = 'Map unavailable for this postcode. You can still enter the location manually.';
          return;
        }
        input.value = place.postcode;
        input.dispatchEvent(new Event('input', {bubbles: true}));
        // The input listener clears old requests and maps; display only this result.
        const coordinates = place.latitude + ',' + place.longitude;
        map.querySelector('iframe').src = 'https://www.google.com/maps?q=' + encodeURIComponent(coordinates) + '&z=15&output=embed';
        map.querySelector('a').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(coordinates);
        map.hidden = false;
        status.textContent = place.postcode + (place.admin_district ? ' · ' + place.admin_district : '');
        clearTimeout(timer);
      } catch {
        if (request === revision) status.textContent = 'Postcode lookup is unavailable. Enter the location manually and continue your request.';
      } finally {
        clearTimeout(timeout);
      }
    }
    input.addEventListener('input', () => {
      clear();
      const value = input.value.trim();
      if (value.length >= 2 && /^[a-z\d\s]+$/i.test(value)) {
        timer = setTimeout(() => lookup(fullPostcode(value)), 350);
      }
    });
    button.addEventListener('click', () => {
      clear();
      if (fullPostcode(input.value)) lookup(true);
      else status.textContent = 'Enter a full UK postcode, for example SW1A 1AA. Other locations can be entered manually.';
    });
    bookingForm.addEventListener('reset', clear);
  }
})();
