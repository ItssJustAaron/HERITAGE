const form = document.querySelector('#quote-form');
const status = document.querySelector('#quote-status');
const confirmation = document.querySelector('#quote-confirmation');
const submit = form.querySelector('button[type="submit"]');
let requestId = crypto.randomUUID();

document.querySelectorAll('[data-service]').forEach((link) => {
  link.addEventListener('click', () => {
    form.elements.namedItem('service').value = link.dataset.service;
    requestId = crypto.randomUUID();
  });
});
form.addEventListener('input', () => {
  requestId = crypto.randomUUID();
});
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  submit.disabled = true;
  status.textContent = 'Saving your request…';
  confirmation.hidden = true;
  const data = Object.fromEntries(new FormData(form));
  try {
    const response = await fetch('booking.php', {
      method: 'POST',
      headers: {'content-type':'application/json'},
      body: JSON.stringify({...data,id:requestId})
    });
    const result = await response.json();
    if (response.status === 409) requestId = crypto.randomUUID();
    if (!response.ok) {
      status.textContent = result.error || 'Please try again.';
      return;
    }
    status.textContent = 'Booking request received. The team will contact you to discuss your move.';
    const message = 'Hello Heritage House Removals, I submitted booking request ' + result.reference + '.';
    confirmation.querySelector('a').href = 'https://wa.me/447450171603?text=' + encodeURIComponent(message);
    confirmation.hidden = false;
    form.reset();
    requestId = crypto.randomUUID();
  } catch {
    status.textContent = 'We could not confirm your request. Please try again or call 07450 171 603.';
  } finally {
    submit.disabled = false;
  }
});