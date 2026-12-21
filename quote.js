(() => {
  const form = document.querySelector('#quote-form');
  if (!form) return;
  const steps = [...form.querySelectorAll('[data-step]')];
  const progress = form.querySelector('.progress');
  const back = form.querySelector('#quote-back');
  const next = form.querySelector('#quote-next');
  const submit = form.querySelector('[type="submit"]');
  const navigation = form.querySelector('.form-navigation');
  const status = form.querySelector('#quote-status');
  const confirmation = form.querySelector('#quote-confirmation');
  const get = name => form.elements.namedItem(name);
  let step = 0, requestId = crypto.randomUUID(), sending = false;
  const staticHosting = location.hostname.endsWith('.github.io');
  const staticNotice = document.createElement('p');
  if (staticHosting) {
    staticNotice.className = 'fine';
    staticNotice.textContent = 'On this website, your completed request opens in WhatsApp. Review it there and press Send to contact the team.';
    form.querySelector('.form-navigation').before(staticNotice);
  }
  const originalDisabled = new Map();
  // Disable other steps so native validation checks only the visible fields.
  form.querySelectorAll('fieldset input, fieldset select, fieldset textarea, fieldset button').forEach(el => originalDisabled.set(el, el.disabled));

  function inventory() {
    return [...form.querySelectorAll('[data-item]')]
      .filter(el => Number(el.value) > 0)
      .map(el => el.dataset.item + ': ' + el.value).join(', ');
  }
  function details() {
    const selected = form.querySelector('[name="move_kind"]:checked');
    const lines = [selected ? 'Move: ' + selected.closest('label').querySelector('strong').textContent : ''];
    for (const name of ['collection', 'delivery']) {
      const address = get(name + '_address').value.trim();
      if (address) lines.push((name === 'collection' ? 'Collection address: ' : 'Delivery address: ') + address);
    }
    if (inventory()) lines.push('Items: ' + inventory());
    lines.push('Collection access: ' + get('collection_access').value);
    lines.push('Delivery access: ' + get('delivery_access').value);
    lines.push('Packing: ' + get('packing').value);
    if (get('details').value.trim()) lines.push('Notes: ' + get('details').value.trim());
    return lines.filter(Boolean).join('\n');
  }
  function review() {
    const selected = form.querySelector('[name="move_kind"]:checked');
    const entries = [
      ['Service', selected ? selected.closest('label').querySelector('strong').textContent : 'Choose a service'],
      ['Collection', [get('collection_address').value, get('collection').value].filter(Boolean).join(', ')],
      ['Delivery', [get('delivery_address').value, get('delivery').value].filter(Boolean).join(', ')],
      ['Preferred date', get('move_date').value || 'Flexible / to be discussed'],
      ['Items', inventory() || 'To be discussed'],
      ['Access', 'Collection: ' + get('collection_access').value + '; delivery: ' + get('delivery_access').value],
      ['Packing', get('packing').value],
      ['Notes', get('details').value || 'None added']
    ];
    const list = form.querySelector('#move-review'); list.replaceChildren();
    for (const [label, value] of entries) {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = label; dd.textContent = value; list.append(dt, dd);
    }
  }
  function show(index, focus = true) {
    step = index;
    steps.forEach((fieldset, i) => {
      fieldset.hidden = i !== index;
      fieldset.querySelectorAll('input, select, textarea, button').forEach(el => {el.disabled = i !== index || originalDisabled.get(el);});
    });
    form.querySelectorAll('[data-progress]').forEach((el, i) => {
      if (i === index) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current');
    });
    back.hidden = index === 0;
    next.hidden = index === steps.length - 1;
    submit.hidden = index !== steps.length - 1;
    if (staticHosting) submit.textContent = 'Prepare WhatsApp request ↗';
    if (index === 3) review();
    status.textContent = '';
    if (focus) {const legend = steps[index].querySelector('legend'); legend.tabIndex = -1; legend.focus();}
  }
  function validate() {
    validatePhone();
    const invalid = [...steps[step].querySelectorAll('input, select, textarea')].find(el => !el.checkValidity());
    if (invalid) {invalid.reportValidity(); return false;}
    return true;
  }
  function validatePhone() {
    const phone = get('phone');
    const digits = phone.value.replace(/\D/g, '');
    phone.setCustomValidity(!phone.value || (/^[+\d ().-]{7,30}$/.test(phone.value) && digits.length >= 7 && digits.length <= 15) ? '' : 'Enter a valid contact number, including the country code if needed.');
  }
  next.addEventListener('click', () => {if (!sending && validate()) show(Math.min(step + 1, 3));});
  back.addEventListener('click', () => {if (!sending) show(Math.max(step - 1, 0));});
  form.querySelector('[data-edit-route]').addEventListener('click', () => show(1));
  form.addEventListener('input', () => {get('phone').setCustomValidity(''); requestId = crypto.randomUUID();});
  form.addEventListener('change', event => {
    if (event.target.name === 'move_kind') get('service').value = event.target.dataset.service;
    requestId = crypto.randomUUID();
  });
  const move = new URLSearchParams(location.search).get('move');
  const chosen = [...form.querySelectorAll('[name="move_kind"]')].find(el => el.value === move);
  if (chosen) {chosen.checked = true; get('service').value = chosen.dataset.service;}
  show(0, false);

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending) return;
    if (step < 3) {if (validate()) show(step + 1); return;}
    validatePhone();
    // Validate every step again, including fields modified programmatically.
    for (let i = 0; i < steps.length; i++) {
      steps[i].querySelectorAll('input, select, textarea').forEach(el => {el.disabled = originalDisabled.get(el);});
      const invalid = [...steps[i].querySelectorAll('input, select, textarea')].find(el => !el.checkValidity());
      if (invalid) {show(i); invalid.reportValidity(); return;}
    }
    const selected = form.querySelector('[name="move_kind"]:checked');
    get('service').value = selected.dataset.service;
    const payload = Object.fromEntries(['name','phone','service','collection','delivery','move_date'].map(name => [name, get(name).value.trim()]));
    payload.id = requestId; payload.details = details();
    if (new TextEncoder().encode(payload.details).length > 2800) {
      show(2); status.textContent = 'Please shorten the notes or address details before sending.'; return;
    }
    if (staticHosting) {
      const message = ['Hello Heritage House Removals, I would like a moving quote.',
        'Name: ' + payload.name, 'Phone: ' + payload.phone,
        'Collection: ' + payload.collection, 'Delivery: ' + payload.delivery,
        'Preferred date: ' + (payload.move_date || 'Flexible'), payload.details].join('\n');
      steps.forEach(el => {el.hidden = true;}); progress.hidden = true; navigation.hidden = true; staticNotice.hidden = true;
      status.textContent = 'Your request is ready to send.';
      confirmation.querySelector('h2').textContent = 'One last step: send it on WhatsApp.';
      confirmation.querySelector('.reference').textContent = 'Your request has not been sent or saved yet.';
      confirmation.querySelector('p:not(.reference)').textContent = 'Open WhatsApp below, review your moving details and press Send. The team will then be able to discuss your quote and availability.';
      const link = confirmation.querySelector('a');
      link.textContent = 'Open WhatsApp & review request ↗';
      link.href = 'https://wa.me/447450171603?text=' + encodeURIComponent(message);
      confirmation.hidden = false; confirmation.tabIndex = -1; confirmation.focus();
      return;
    }
    show(3, false);
    sending = true; submit.disabled = true; back.disabled = true;
    form.querySelector('[data-edit-route]').disabled = true;
    // Keep the submitted values stable until this request finishes.
    steps[3].querySelectorAll('input').forEach(el => {el.readOnly = true;});
    status.textContent = 'Sending your request…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch('booking.php', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(payload), signal:controller.signal});
      const result = await response.json();
      if (response.status === 409) requestId = crypto.randomUUID();
      if (!response.ok) {status.textContent = result.error || 'Please try again.'; return;}
      steps.forEach(el => {el.hidden = true;}); progress.hidden = true; navigation.hidden = true;
      status.textContent = 'Request received.';
      confirmation.querySelector('.reference').textContent = 'Your request reference: ' + result.reference;
      const message = 'Hello Heritage House Removals, I submitted booking request ' + result.reference + '.';
      confirmation.querySelector('a').href = 'https://wa.me/447450171603?text=' + encodeURIComponent(message);
      confirmation.hidden = false;
      confirmation.tabIndex = -1; confirmation.focus();
    } catch {
      status.textContent = 'We could not confirm your request. Try again with the same details, or call 07450 171 603.';
    } finally {
      clearTimeout(timeout); sending = false; submit.disabled = false; back.disabled = false;
      form.querySelector('[data-edit-route]').disabled = false;
      steps[3].querySelectorAll('input').forEach(el => {el.readOnly = false;});
    }
  });
  form.querySelector('#new-request').addEventListener('click', () => {
    form.reset(); requestId = crypto.randomUUID(); confirmation.hidden = true;
    staticNotice.hidden = false;
    progress.hidden = false; navigation.hidden = false; show(0);
  });
})();
