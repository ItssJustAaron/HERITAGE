const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('#main-nav');
if (location.hostname.endsWith('.github.io')) {
  document.querySelectorAll('a[href="admin.php"]').forEach(link => {link.hidden = true;});
}
if (menu && nav) {
  menu.addEventListener('click', () => {
    const expanded = menu.getAttribute('aria-expanded') === 'true';
    menu.setAttribute('aria-expanded', String(!expanded));
    nav.classList.toggle('is-open', !expanded);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      menu.setAttribute('aria-expanded', 'false'); nav.classList.remove('is-open'); menu.focus();
    }
  });
}
