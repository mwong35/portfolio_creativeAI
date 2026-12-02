let choice;
const key = 'student-portfolio-theme';
try {
  choice = localStorage.getItem(key);
} catch {}
if (window.name === key + '-dark' || window.name === key + '-light') {
  choice = window.name.slice(key.length + 1);
}
if (choice !== 'dark' && choice !== 'light') {
  choice = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
document.documentElement.dataset.theme = choice;
document.addEventListener('DOMContentLoaded', () => {
  const guide = document.getElementById('guide');
  document.getElementById('about').onclick = () => guide.showModal();
  const button = document.getElementById('theme');
  function label() {
    const dark = choice === 'dark';
    const label = 'Switch to ' + (dark ? 'light' : 'dark') + ' mode';
    button.textContent = dark ? '☼' : '☾';
    button.title = label;
    button.setAttribute('aria-label', label);
  }
  button.addEventListener('click', () => {
    choice = choice === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = choice;
    if (!window.name || window.name.startsWith(key + '-')) {
      window.name = key + '-' + choice;
    }
    try { localStorage.setItem(key, choice); } catch {}
    label();
  });
  label();
});
