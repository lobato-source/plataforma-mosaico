// SPDX-License-Identifier: AGPL-3.0-or-later
const canSearch = new Set(['admin', 'gestao', 'docente', 'rede']);

export function searchEntry(user) {
  if (!canSearch.has(user?.role)) return '';
  return '<a class="search-entry" href="#search" aria-label="Buscar na plataforma" aria-keyshortcuts="Control+K Meta+K"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5" stroke-linecap="round"/></svg><span>Buscar<span class="search-long"> na plataforma</span></span><kbd aria-hidden="true">Ctrl K</kbd></a>';
}

let listeningOn;
let focusRequested = false;

function focusSearch() {
  const field = document.getElementById('global-search');
  if (!field) return;
  field.focus();
}

function shortcut(event) {
  if (event.defaultPrevented || event.isComposing || event.repeat || event.shiftKey || event.altKey ||
      !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
  const link = document.querySelector('a.search-entry');
  if (!link || document.querySelector('dialog[open]') || document.fullscreenElement) return;
  if (event.target?.closest('input:not([type=search]), textarea, [contenteditable=true]')) return;
  event.preventDefault();
  link.click();
}

export function wireSearchEntry() {
  if (listeningOn !== document) {
    listeningOn?.removeEventListener('keydown', shortcut);
    document.addEventListener('keydown', shortcut);
    listeningOn = document;
  }
  const link = document.querySelector('a.search-entry');
  if (!link) {
    focusRequested = false;
    return;
  }
  if (/Mac|iPhone|iPad/i.test(navigator.platform || '')) link.querySelector('kbd').textContent = '⌘ K';
  link.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (location.hash === '#search') {
      event.preventDefault();
      focusSearch();
      return;
    }
    focusRequested = true;
  };
  if (focusRequested) {
    focusRequested = false;
    if (location.hash === '#search') requestAnimationFrame(focusSearch);
  }
}
